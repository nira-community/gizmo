import { createHash } from "node:crypto";

const option = (name, description, type = 3, required = true) => ({
  name,
  description,
  type,
  required,
});
const sub = (name, description, options = []) => ({
  name,
  description,
  type: 1,
  options,
});
const idOption = option("id", "Short resource ID from /resource list");

export const RESOURCE_COMMAND = {
  name: "resource",
  description: "Manage your personal resource notebook",
  type: 1,
  options: [
    sub("add", "Save a resource link", [
      option("link", "Resource URL"),
      option("title", "Optional resource title", 3, false),
    ]),
    sub("list", "List your saved resources", [
      { ...option("page", "Page number", 4, false), min_value: 1 },
    ]),
    sub("remove", "Remove a resource", [idOption]),
    sub("clear", "Clear your resource notebook", [
      option("confirm", "Confirm removal of every saved resource", 5),
    ]),
  ],
};

export const SAVE_RESOURCE_COMMAND = { name: "Save Resource", type: 3 };
export const RESOURCE_COMMANDS = [RESOURCE_COMMAND, SAVE_RESOURCE_COMMAND];

const PREFIX = "resource:";
export const notebookPrefix = (guild, user) =>
  PREFIX + guild + ":" + user + ":";
const resourceId = (url) =>
  createHash("sha256").update(url).digest("hex").slice(0, 12);
const cleanTitle = (title) =>
  title
    .replace(/[\r\n\t]/g, " ")
    .trim()
    .slice(0, 80);
const escapeTitle = (title) => title.replace(/[\\\x60*_{}\[\]()<>~|]/g, "\\$&");

function normalizeUrl(raw) {
  try {
    const url = new URL(raw);
    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.href.length > 780
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}

function defaultTitle(url) {
  const parsed = new URL(url);
  const path = parsed.pathname.split("/").filter(Boolean).at(-1);
  let title = path || parsed.hostname;
  try {
    title = decodeURIComponent(title);
  } catch {}
  return cleanTitle(
    path ? title.replace(/[-_]+/g, " ") + " · " + parsed.hostname : title,
  );
}

export function linksFromMessage(message) {
  const links = new Map();
  for (const raw of message.content?.match(/https?:\/\/[^\s<>]+/gi) || []) {
    let candidate = raw.replace(/[.,!?;]+$/, "");
    while (
      candidate.endsWith(")") &&
      (candidate.match(/\)/g) || []).length >
        (candidate.match(/\(/g) || []).length
    ) {
      candidate = candidate.slice(0, -1);
    }
    const url = normalizeUrl(candidate);
    if (url) links.set(url, "");
  }
  for (const embed of message.embeds || []) {
    const url = normalizeUrl(embed.url || "");
    if (url) links.set(url, embed.title || links.get(url) || "");
  }
  return [...links].map(([url, title]) => ({ url, title }));
}

export function isResourceMention(message, botId) {
  return new RegExp("<@!?" + botId + ">", "i").test(message.content || "");
}

export async function saveMentionedResources(
  state,
  guild,
  author,
  message,
  getReference,
) {
  const links = linksFromMessage(message);
  if (getReference) links.push(...linksFromMessage(await getReference()));
  return saveResources(state, guild, author, links);
}

export async function listKeys(state, prefix) {
  const keys = [];
  let cursor;
  do {
    const page = await state.list({ prefix, cursor });
    keys.push(...page.keys);
    if (page.list_complete) break;
    cursor = page.cursor;
  } while (cursor);
  return keys;
}

export async function saveResources(state, guild, user, links) {
  const prefix = notebookPrefix(guild, user);
  let added = 0;
  let duplicates = 0;
  for (const link of links) {
    const url = normalizeUrl(link.url);
    if (!url) continue;
    const id = resourceId(url);
    const key = prefix + id;
    if (await state.get(key, "json")) {
      duplicates++;
      continue;
    }
    await state.put(
      key,
      JSON.stringify({
        id,
        url,
        title: cleanTitle(link.title || "") || defaultTitle(url),
        savedAt: Date.now(),
      }),
    );
    added++;
  }
  if (!added && !duplicates)
    return "No valid HTTP or HTTPS resource links found.";
  return (
    "Saved " +
    added +
    " resource(s). " +
    (duplicates ? duplicates + " already in your notebook. " : "") +
    "Use /resource list to view your notebook."
  );
}

function resourceLink(resource) {
  return "[" + escapeTitle(resource.title) + "](<" + resource.url + ">)";
}

function shortId(id, ids) {
  let length = 4;
  while (
    length < id.length &&
    ids.some((other) => other !== id && other.startsWith(id.slice(0, length)))
  ) {
    length++;
  }
  return id.slice(0, length);
}

export async function handleResource(state, guild, user, action, options = {}) {
  const prefix = notebookPrefix(guild, user);
  if (action === "add") {
    return {
      content: await saveResources(state, guild, user, [
        { url: options.link?.trim(), title: options.title },
      ]),
    };
  }
  if (action === "list" || action === "clear") {
    if (action === "clear" && options.confirm !== true) {
      return {
        content: "Your notebook was kept. Set confirm to true to clear it.",
      };
    }
    const keys = await listKeys(state, prefix);
    if (action === "clear") {
      await Promise.all(keys.map(({ name }) => state.delete(name)));
      return { content: "Cleared " + keys.length + " saved resource(s)." };
    }
    const resources = (
      await Promise.all(keys.map(async ({ name }) => state.get(name, "json")))
    )
      .filter(Boolean)
      .sort((a, b) => a.savedAt - b.savedAt);
    if (!resources.length)
      return {
        content:
          "Your notebook is empty. Use /resource add or Save Resource on a message.",
      };
    const pageSize = 5;
    const pages = Math.ceil(resources.length / pageSize);
    const page = Math.max(1, Math.min(options.page || 1, pages));
    const ids = resources.map((resource) => resource.id);
    return {
      embeds: [
        {
          title: "📓 Your Resource Notebook",
          color: 0x5865f2,
          fields: resources
            .slice((page - 1) * pageSize, page * pageSize)
            .map((resource, index) => ({
              name:
                String((page - 1) * pageSize + index + 1) +
                ". ID: " +
                shortId(resource.id, ids),
              value: resourceLink(resource),
            })),
          footer: {
            text: resources.length + " saved · Page " + page + "/" + pages,
          },
        },
      ],
    };
  }
  const id = options.id?.trim().toLowerCase() || "";
  if (!/^[a-f0-9]{4,12}$/.test(id)) {
    return { content: "Use a resource ID from /resource list." };
  }
  if (action === "remove") {
    const matches = await listKeys(state, prefix + id);
    if (!matches.length)
      return { content: "Resource not found in your notebook." };
    if (matches.length > 1)
      return {
        content:
          "That ID matches multiple resources. Use the longer ID from /resource list.",
      };
    await state.delete(matches[0].name);
    return { content: "Removed the resource from your notebook." };
  }
  return { content: "Unknown resource command." };
}
