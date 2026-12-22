import { createHash } from "node:crypto";

const option = (name, description, type = 3, required = true) => ({
  name, description, type, required,
});
const sub = (name, description, options = []) => ({
  name, description, type: 1, options,
});
const idOption = option("id", "Resource ID from your notebook");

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
    sub("done", "Mark a resource completed", [idOption]),
    sub("hold", "Move a resource back to pending", [idOption]),
    sub("remove", "Remove a resource", [idOption]),
    sub("remind", "Get a reminder by direct message", [
      idOption,
      { ...option("minutes", "Minutes until the reminder", 4), min_value: 1, max_value: 525600 },
    ]),
    sub("clear", "Remove all completed resources"),
  ],
};

export const SAVE_RESOURCE_COMMAND = { name: "Save Resource", type: 3 };
export const RESOURCE_COMMANDS = [RESOURCE_COMMAND, SAVE_RESOURCE_COMMAND];

const PREFIX = "resource:";
const notebook = (guild, user) => PREFIX + guild + ":" + user + ":";
const resourceId = (url) => createHash("sha256").update(url).digest("hex").slice(0, 12);
const cleanTitle = (title) => title.replace(/[\r\n\t]/g, " ").trim().slice(0, 80);
const escapeTitle = (title) => title.replace(/[\\\x60*_{}\[\]()<>~|]/g, "\\$&");

function normalizeUrl(raw) {
  try {
    const url = new URL(raw);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password ||
        url.href.length > 780) return null;
    return url.href;
  } catch {
    return null;
  }
}

function defaultTitle(url) {
  const parsed = new URL(url);
  const path = parsed.pathname.split("/").filter(Boolean).at(-1);
  let title = path || parsed.hostname;
  try { title = decodeURIComponent(title); } catch {}
  return cleanTitle(path ? title.replace(/[-_]+/g, " ") + " · " + parsed.hostname : title);
}

export function linksFromMessage(message) {
  const links = new Map();
  for (const raw of message.content?.match(/https?:\/\/[^\s<>]+/gi) || []) {
    let candidate = raw.replace(/[.,!?;]+$/, "");
    while (candidate.endsWith(")") &&
        (candidate.match(/\)/g) || []).length > (candidate.match(/\(/g) || []).length) {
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

async function listKeys(state, prefix) {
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

async function putResource(state, key, resource) {
  await state.put(key, JSON.stringify(resource), {
    metadata: { remindAt: resource.remindAt || null },
  });
}

export async function saveResources(state, guild, user, links) {
  const prefix = notebook(guild, user);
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
    await putResource(state, key, {
      id, url, title: cleanTitle(link.title || "") || defaultTitle(url),
      done: false, savedAt: Date.now(), remindAt: null,
    });
    added++;
  }
  if (!added && !duplicates) return "No valid HTTP or HTTPS resource links found.";
  return "Saved " + added + " resource(s). " +
    (duplicates ? duplicates + " already in your notebook. " : "") +
    "Use /resource list to view your notebook.";
}

function resourceLink(resource) {
  return "[" + escapeTitle(resource.title) + "](<" + resource.url + ">)";
}

export async function handleResource(state, guild, user, action, options = {}) {
  const prefix = notebook(guild, user);
  if (action === "add") {
    return { content: await saveResources(state, guild, user, [{ url: options.link?.trim(), title: options.title }]) };
  }
  if (action === "list" || action === "clear") {
    const keys = await listKeys(state, prefix);
    const resources = (await Promise.all(keys.map(async ({ name }) => state.get(name, "json"))))
      .filter(Boolean)
      .sort((a, b) => Number(a.done) - Number(b.done) || a.savedAt - b.savedAt);
    if (action === "clear") {
      const completed = resources.filter((resource) => resource.done);
      await Promise.all(completed.map(({ id }) => state.delete(prefix + id)));
      return { content: "Cleared " + completed.length + " completed resource(s)." };
    }
    if (!resources.length) return { content: "Your notebook is empty. Use /resource add or Save Resource on a message." };
    const pageSize = 5;
    const pages = Math.ceil(resources.length / pageSize);
    const page = Math.max(1, Math.min(options.page || 1, pages));
    const pending = resources.filter((resource) => !resource.done).length;
    return { embeds: [{
      title: "📓 Your Resource Notebook",
      color: 0x5865f2,
      fields: resources.slice((page - 1) * pageSize, page * pageSize).map((resource) => ({
        name: (resource.done ? "✅ Completed" : "⏳ Pending") + " · " + resource.id,
        value: resourceLink(resource) + (resource.remindAt ? "\nReminder <t:" + Math.floor(resource.remindAt / 1000) + ":R>" : "") +
          (resource.reminderFailed ? "\nReminder could not be delivered by DM." : ""),
      })),
      footer: { text: pending + " pending · " + (resources.length - pending) + " completed · Page " + page + "/" + pages },
    }] };
  }
  if (!/^[a-f0-9]{12}$/.test(options.id || "")) {
    return { content: "Use a resource ID from /resource list." };
  }
  const key = prefix + options.id;
  const resource = await state.get(key, "json");
  if (!resource) return { content: "Resource not found in your notebook." };
  if (action === "remove") {
    await state.delete(key);
    return { content: "Removed the resource from your notebook." };
  }
  if (action === "done" || action === "hold") {
    resource.done = action === "done";
    if (resource.done) {
      resource.remindAt = null;
      resource.reminderFailed = false;
    }
    await putResource(state, key, resource);
    return { content: resource.done ? "Marked as completed." : "Moved back to pending." };
  }
  if (action === "remind") {
    if (resource.done) return { content: "Move this resource back to pending first with /resource hold." };
    if (!Number.isInteger(options.minutes) || options.minutes < 1 || options.minutes > 525600) {
      return { content: "Choose a reminder between 1 and 525600 minutes." };
    }
    resource.remindAt = Date.now() + options.minutes * 60000;
    resource.reminderFailed = false;
    await putResource(state, key, resource);
    return { content: "Reminder set for <t:" + Math.floor(resource.remindAt / 1000) + ":F>." };
  }
  return { content: "Unknown resource command." };
}

export async function deliverReminders(state, send) {
  for (const { name, metadata } of await listKeys(state, PREFIX)) {
    if (!metadata?.remindAt || metadata.remindAt > Date.now()) continue;
    const resource = await state.get(name, "json");
    if (!resource || resource.done || !resource.remindAt || resource.remindAt > Date.now()) continue;
    const user = name.split(":")[2];
    let failed = false;
    try {
      await send(user, "🔔 Resource reminder: " + resourceLink(resource));
    } catch (error) {
      console.error("Resource reminder:", error.status || error.code || error.name);
      if (error.status !== 403 && error.code !== 50007) continue;
      failed = true;
    }
    const latest = await state.get(name, "json");
    if (latest && latest.remindAt === resource.remindAt) {
      latest.remindAt = null;
      latest.reminderFailed = failed;
      await putResource(state, name, latest);
    }
  }
}
