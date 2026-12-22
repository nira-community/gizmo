import { createHash } from "node:crypto";
import { config } from "../../core/config.js";
import { listPulls, pushFiles, repo } from "../../core/github.js";
import { branchHasRecords, readFile } from "../../core/records.js";
import { say } from "../../core/reply.js";
import { getImage, imageBlob } from "./image.js";
import { riceEntry, riceFile } from "./records.js";

const OWNER = config.repo.split("/")[0];
const BOT_CLOSED = "<!-- bot-closed -->";

async function closePending(thread, pr) {
  if (pr) {
    await repo(`/pulls/${pr.number}`, "PATCH", {
      state: "closed",
      body: `${pr.body || ""}\n${BOT_CLOSED}`,
    });
    await say(thread, `Cancelled the pending request: ${pr.html_url}`);
  }
}

export async function sync(thread, tagsChanged = false, addOnly = false) {
  if (thread.parentId !== config.ricelandsForumId) {
    return;
  }
  const tags = thread.parent.availableTags
    .filter((tag) => thread.appliedTags.includes(tag.id))
    .map((tag) => tag.name);
  const labels = tags.map((tag) => tag.toLowerCase());
  const excluded =
    labels.includes("no preview") ||
    (config.ricelandsRequirePreviewTag && !labels.includes("allow preview"));
  if (addOnly && excluded) {
    return;
  }
  const branch = `ricelands/${thread.id}`;
  const pulls = await listPulls({
    state: "all",
    head: `${OWNER}:${branch}`,
    base: config.baseBranch,
    sort: "created",
    direction: "desc",
  });
  const open = pulls.find((pr) => pr.state === "open");
  if (addOnly && open) {
    return;
  }
  const ref = await repo(`/git/ref/heads/${config.baseBranch}`);
  const baseSha = ref.object.sha;
  const existing = await riceEntry(baseSha, thread.id);
  if (addOnly && existing) {
    return;
  }
  const first = excluded
    ? null
    : await thread.fetchStarterMessage({ force: true });
  const image = getImage(first);
  if (addOnly && (!image || !first?.author || first.author.bot)) {
    return;
  }
  const entry =
    image && first?.author && !first.author.bot
      ? {
          id: thread.id,
          title: thread.name,
          author:
            first.author.globalName ||
            first.author.global_name ||
            first.author.username,
          tags: tags
            .filter(
              (tag) =>
                !["allow preview", "no preview"].includes(tag.toLowerCase()),
            )
            .sort(),
          image: image.path,
          post: `https://discord.com/channels/${thread.guildId}/${thread.id}`,
          createdAt: new Date(
            Number((BigInt(thread.id) >> 22n) + 1420070400000n),
          ).toISOString(),
        }
      : null;

  if (JSON.stringify(entry) === JSON.stringify(existing || null)) {
    await closePending(thread, open);
    return;
  }

  const fingerprint = createHash("sha256")
    .update(JSON.stringify(entry))
    .digest("hex");
  const marker = `<!-- ricelands:${fingerprint} -->`;
  const last = pulls[0];
  if (
    !addOnly &&
    !tagsChanged &&
    last?.state === "closed" &&
    !last.merged_at &&
    !last.body?.includes(BOT_CLOSED) &&
    last.body?.includes(marker)
  ) {
    return;
  }
  const files = [riceFile(thread.id, entry)];
  if (open?.body?.includes(marker) &&
      await branchHasRecords(files, open.head.sha)) {
    return;
  }
  if (
    existing?.image &&
    existing.image !== entry?.image &&
    /^assets\/ricelands\/\d+\.(png|jpg|webp|gif)$/.test(existing.image)
  ) {
    files.push({
      path: `www/${existing.image}`,
      mode: "100644",
      type: "blob",
      sha: null,
    });
  }
  if (entry && existing?.image !== entry.image) {
    const previous = open && await readFile(`www/${entry.image}`, open.head.sha, true);
    files.push({
      path: `www/${entry.image}`,
      mode: "100644",
      type: "blob",
      sha: previous?.sha || await imageBlob(image),
    });
  }
  const action = entry ? (existing ? "Update" : "Add") : "Remove";
  const title = `${action} Ricelands post: ${thread.name}`.slice(0, 200);
  const body = [
    `Discord post: https://discord.com/channels/${thread.guildId}/${thread.id}`,
    "Review the screenshot and attribution before merging.",
    marker,
  ].join("\n");
  await pushFiles(branch, baseSha, files, title, open?.head.sha);
  if (open) {
    await repo(`/pulls/${open.number}`, "PATCH", { title, body });
  } else {
    const pr = await repo("/pulls", "POST", {
      title,
      body,
      head: branch,
      base: config.baseBranch,
    });
    await say(thread, `Sent to the moderators for approval: ${pr.html_url}`);
    return pr;
  }
}
