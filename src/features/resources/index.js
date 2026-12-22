import {createHash} from 'node:crypto';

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
const idOption = option('id', 'Short resource ID from /resource list');

export const RESOURCE_COMMAND = {
  name: 'resource',
  description: 'Manage your personal resource notebook',
  type: 1,
  options: [
    sub('add', 'Save a resource link', [
      option('link', 'Resource URL'),
      option('title', 'Optional resource title', 3, false),
    ]),
    sub('list', 'List your saved resources', [
      {...option('page', 'Page number', 4, false), min_value: 1},
    ]),
    sub('remove', 'Remove a resource', [idOption]),
    sub('clear', 'Clear your resource notebook', [
      option('confirm', 'Confirm removal of every saved resource', 5),
    ]),
  ],
};

export const SAVE_RESOURCE_COMMAND = {name: 'Save Resource', type: 3};
export const RESOURCE_COMMANDS = [RESOURCE_COMMAND, SAVE_RESOURCE_COMMAND];

const PREFIX = 'resource:';
const PAGE_SIZE = 5;
const MAX_URL_LENGTH = 780;
const MAX_TITLE_LENGTH = 80;
const MIN_ID_LENGTH = 4;

/** Returns the storage prefix for one member's notebook in one server. */
export const notebookPrefix = (guild, user) =>
  `${PREFIX}${guild}:${user}:`;
const resourceId = (url) =>
  createHash('sha256').update(url).digest('hex').slice(0, 12);
const cleanTitle = (title) =>
  title
      .replace(/[\r\n\t]/g, ' ')
      .trim()
      .slice(0, MAX_TITLE_LENGTH);
const escapeTitle = (title) => title.replace(/[\\\x60*_{}\[\]()<>~|]/g, '\\$&');

function normalizeUrl(raw) {
  try {
    const url = new URL(raw);
    if (
      !['https:', 'http:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.href.length > MAX_URL_LENGTH
    ) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

function defaultTitle(url) {
  const parsed = new URL(url);
  const path = parsed.pathname.split('/').filter(Boolean).at(-1);
  let title = path || parsed.hostname;
  try {
    title = decodeURIComponent(title);
  } catch {
    // Preserve the original path when it contains invalid URL escapes.
  }
  return cleanTitle(
      path ? title.replace(/[-_]+/g, ' ') + ' · ' + parsed.hostname : title,
  );
}

/** Extracts links and any available Discord embed titles. */
export function linksFromMessage(message) {
  const links = new Map();
  for (const raw of message.content?.match(/https?:\/\/[^\s<>]+/gi) || []) {
    let candidate = raw.replace(/[.,!?;]+$/, '');
    while (
      candidate.endsWith(')') &&
      (candidate.match(/\)/g) || []).length >
        (candidate.match(/\(/g) || []).length
    ) {
      candidate = candidate.slice(0, -1);
    }
    const url = normalizeUrl(candidate);
    if (url) {
      links.set(url, '');
    }
  }
  for (const embed of message.embeds || []) {
    const url = normalizeUrl(embed.url || '');
    if (url) {
      links.set(url, embed.title || links.get(url) || '');
    }
  }
  return [...links].map(([url, title]) => ({url, title}));
}

export function isResourceMention(message, botId) {
  const content = message.content || '';
  return content.includes(`<@${botId}>`) || content.includes(`<@!${botId}>`);
}

/** Saves a tagged message and its referenced links for the tagging member. */
export async function saveMentionedResources(
    state,
    guild,
    author,
    message,
    getReference,
) {
  const links = linksFromMessage(message);
  if (getReference) {
    links.push(...linksFromMessage(await getReference()));
  }
  return saveResources(state, guild, author, links);
}

/** Collects all matching storage keys, including paginated legacy KV keys. */
export async function listKeys(state, prefix) {
  const keys = [];
  let cursor;
  do {
    const page = await state.list({prefix, cursor});
    keys.push(...page.keys);
    if (page.list_complete) {
      break;
    }
    cursor = page.cursor;
  } while (cursor);
  return keys;
}

/** Adds links to a member's notebook, retaining existing entries. */
export async function saveResources(state, guild, user, links) {
  const prefix = notebookPrefix(guild, user);
  let added = 0;
  let duplicates = 0;
  for (const link of links) {
    const url = normalizeUrl(link.url);
    if (!url) {
      continue;
    }
    const id = resourceId(url);
    const key = prefix + id;
    if (await state.get(key, 'json')) {
      duplicates++;
      continue;
    }
    await state.put(
        key,
        JSON.stringify({
          id,
          url,
          title: cleanTitle(link.title || '') || defaultTitle(url),
          savedAt: Date.now(),
        }),
    );
    added++;
  }
  if (!added && !duplicates) {
    return 'No valid HTTP or HTTPS resource links found.';
  }
  const existing = duplicates ? `${duplicates} already in your notebook. ` : '';
  return `Saved ${added} resource(s). ${existing}` +
      'Use /resource list to view your notebook.';
}

function resourceLink(resource) {
  return `[${escapeTitle(resource.title)}](<${resource.url}>)`;
}

function shortId(id, ids) {
  let length = MIN_ID_LENGTH;
  while (
    length < id.length &&
    ids.some((other) => other !== id && other.startsWith(id.slice(0, length)))
  ) {
    length++;
  }
  return id.slice(0, length);
}

async function listResources(state, prefix, requestedPage) {
  const keys = await listKeys(state, prefix);
  const records = await Promise.all(
      keys.map(({name}) => state.get(name, 'json')));
  const resources = records.filter(Boolean)
      .sort((a, b) => a.savedAt - b.savedAt);
  if (!resources.length) {
    return {
      content: 'Your notebook is empty. ' +
          'Use /resource add or Save Resource on a message.',
    };
  }
  const pages = Math.ceil(resources.length / PAGE_SIZE);
  const page = Math.max(1, Math.min(requestedPage || 1, pages));
  const start = (page - 1) * PAGE_SIZE;
  const ids = resources.map((resource) => resource.id);
  const fields = resources.slice(start, start + PAGE_SIZE)
      .map((resource, index) => ({
        name: `${start + index + 1}. ID: ${shortId(resource.id, ids)}`,
        value: resourceLink(resource),
      }));
  return {embeds: [{
    title: '📓 Your Resource Notebook',
    color: 0x5865f2,
    fields,
    footer: {text: `${resources.length} saved · Page ${page}/${pages}`},
  }]};
}

async function removeResource(state, prefix, rawId) {
  const id = rawId?.trim().toLowerCase() || '';
  if (!/^[a-f0-9]{4,12}$/.test(id)) {
    return {content: 'Use a resource ID from /resource list.'};
  }
  const matches = await listKeys(state, prefix + id);
  if (!matches.length) {
    return {content: 'Resource not found in your notebook.'};
  }
  if (matches.length > 1) {
    return {
      content: 'That ID matches multiple resources. ' +
          'Use the longer ID from /resource list.',
    };
  }
  await state.delete(matches[0].name);
  return {content: 'Removed the resource from your notebook.'};
}

/** Handles the shared notebook commands for the Worker and local bot. */
export async function handleResource(state, guild, user, action, options = {}) {
  const prefix = notebookPrefix(guild, user);
  switch (action) {
    case 'add':
      return {content: await saveResources(state, guild, user, [
        {url: options.link?.trim(), title: options.title},
      ])};
    case 'list':
      return listResources(state, prefix, options.page);
    case 'remove':
      return removeResource(state, prefix, options.id);
    case 'clear': {
      if (options.confirm !== true) {
        return {content: 'Your notebook was kept. ' +
            'Set confirm to true to clear it.'};
      }
      const keys = await listKeys(state, prefix);
      await Promise.all(keys.map(({name}) => state.delete(name)));
      return {content: `Cleared ${keys.length} saved resource(s).`};
    }
    default:
      return {content: 'Unknown resource command.'};
  }
}
