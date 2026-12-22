import { sign } from "node:crypto";
import { config } from "./config.js";

const API_URL = "https://api.github.com";
const TOKEN_REFRESH_MS = 60_000;
let cachedToken;
let tokenRequest;

async function request(path, token, method = "GET", body) {
  const response = await fetch(API_URL + path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "nira-preview-bot",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    throw Object.assign(new Error(`${method} ${path}: ${response.status}`), {
      status: response.status,
    });
  }
  return response.status === 204 ? null : response.json();
}

async function createToken() {
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const header = encode({ alg: "RS256", typ: "JWT" });
  const claims = encode({ iat: now - 60, exp: now + 540, iss: config.appId });
  const data = `${header}.${claims}`;
  const signature = sign(
    "RSA-SHA256",
    Buffer.from(data),
    config.appKey,
  ).toString("base64url");
  const jwt = `${data}.${signature}`;
  const { id } = await request(`/repos/${config.repo}/installation`, jwt);
  const result = await request(
    `/app/installations/${id}/access_tokens`,
    jwt,
    "POST",
  );
  cachedToken = { value: result.token, expires: Date.parse(result.expires_at) };
  return cachedToken.value;
}

async function appToken() {
  if (cachedToken && Date.now() < cachedToken.expires - TOKEN_REFRESH_MS) {
    return cachedToken.value;
  }
  tokenRequest ??= createToken().finally(() => {
    tokenRequest = undefined;
  });
  return tokenRequest;
}

async function github(path, method, body) {
  return request(path, await appToken(), method, body);
}

export function repo(path, method, body) {
  return github(`/repos/${config.repo}${path}`, method, body);
}

export async function isPublic(url) {
  const [, owner, name] = new URL(url).pathname.split("/");
  try {
    const project = await github(`/repos/${owner}/${name}`);
    return project.private === false;
  } catch (error) {
    if (error.status === 404) {
      return false;
    }
    throw error;
  }
}

/** Fetches all matching pull requests, newest first. */
export async function listPulls(filters) {
  const params = new URLSearchParams({ ...filters, per_page: "100" });
  const pulls = [];
  for (let page = 1; ; page++) {
    params.set("page", String(page));
    const batch = await repo(`/pulls?${params}`);
    pulls.push(...batch);
    if (batch.length < 100) {
      return pulls;
    }
  }
}

export async function pushFiles(branch, baseSha, files, message, expectedHead) {
  const tree = await repo("/git/trees", "POST", {
    base_tree: (await repo(`/git/commits/${baseSha}`)).tree.sha,
    tree: files,
  });
  const commit = await repo("/git/commits", "POST", {
    message,
    tree: tree.sha,
    parents: [baseSha],
  });
  if (expectedHead) {
    const ref = await repo(`/git/ref/heads/${branch}`);
    if (ref.object.sha !== expectedHead) {
      throw new Error(`Branch ${branch} changed during update; retry later`);
    }
  }
  try {
    await repo(`/git/refs/heads/${branch}`, "PATCH", {
      sha: commit.sha,
      force: true,
    });
  } catch (error) {
    if (error.status !== 422 && error.status !== 404) {
      throw error;
    }
    await repo("/git/refs", "POST", {
      ref: `refs/heads/${branch}`,
      sha: commit.sha,
    });
  }
}
