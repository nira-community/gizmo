import {config} from './config.js';
import {listPulls, pushFiles, repo} from './github.js';
import {branchHasRecords} from './records.js';
import {say} from './reply.js';

const BOT_CLOSED = '<!-- bot-closed -->';
const ALLOW = 'allow preview';
const DENY = 'no preview';

export function previewTags(thread) {
  const names = thread.parent.availableTags
    .filter((tag) => thread.appliedTags.includes(tag.id))
    .map((tag) => tag.name);
  const labels = names.map((name) => name.toLowerCase());
  return {
    allowed: labels.includes(ALLOW),
    denied: labels.includes(DENY),
    categories: names.filter(
      (name) => ![ALLOW, DENY].includes(name.toLowerCase()),
    ),
  };
}

export function postUrl(thread) {
  return `https://discord.com/channels/${thread.guildId}/${thread.id}`;
}

export function createdAt(id) {
  return new Date(Number((BigInt(id) >> 22n) + 1420070400000n)).toISOString();
}

export async function submission(branch) {
  const pulls = await listPulls({
    state: 'all',
    head: `${config.repo.split('/')[0]}:${branch}`,
    base: config.baseBranch,
    sort: 'created',
    direction: 'desc',
  });
  return {branch, pulls, open: pulls.find((pr) => pr.state === 'open')};
}

export async function baseCommit() {
  const ref = await repo(`/git/ref/heads/${config.baseBranch}`);
  return ref.object.sha;
}

export async function cancelPending(thread, open) {
  if (!open) return;
  await repo(`/pulls/${open.number}`, 'PATCH', {
    state: 'closed',
    body: `${open.body || ''}\n${BOT_CLOSED}`,
  });
  await say(thread, `Cancelled the pending request: ${open.html_url}`);
}

// Only a tag change or a different submission overrides a moderator rejection.
export async function shouldSkip({open, pulls}, tagsChanged, matches, files) {
  if (open) {
    return matches(open) && branchHasRecords(files, open.head.sha);
  }
  const last = pulls[0];
  return (
    !tagsChanged &&
    last?.state === 'closed' &&
    !last.merged_at &&
    !last.body?.includes(BOT_CLOSED) &&
    matches(last)
  );
}

export async function publish(
  thread,
  {branch, open},
  baseSha,
  files,
  title,
  body,
) {
  await pushFiles(branch, baseSha, files, title, open?.head.sha);
  if (open) {
    await repo(`/pulls/${open.number}`, 'PATCH', {title, body});
    return;
  }
  const pr = await repo('/pulls', 'POST', {
    title,
    body,
    head: branch,
    base: config.baseBranch,
  });
  await say(thread, `Sent to the moderators for approval: ${pr.html_url}`);
  return pr;
}
