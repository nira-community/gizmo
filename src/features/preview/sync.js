import {config} from '../../core/config.js';
import {isPublic, listPulls, pushFiles, repo} from '../../core/github.js';
import {branchHasRecords} from '../../core/records.js';
import {say} from '../../core/reply.js';
import {findLink, norm} from './list.js';
import {projectExists, projectFile} from './records.js';

const OWNER = config.repo.split('/')[0];
const BOT_CLOSED = '<!-- bot-closed -->';

function marker(change) {
  return `<!-- gizmo:${JSON.stringify(change)} -->`;
}

function readMarker(pr) {
  const match = /<!-- (?:gizmo|nira):(.*?) -->/.exec(pr?.body || '');
  if (!match) {
    return null;
  }
  try {
    const change = JSON.parse(match[1]);
    if (Array.isArray(change?.remove) && change.remove.every((url) =>
      typeof url === 'string' && findLink(url) !== null) &&
      (change.add === null || typeof change.add === 'string' &&
        findLink(change.add) !== null)) {
      return change;
    }
  } catch {
    // Ignore malformed metadata in historical pull requests.
  }
  return null;
}

// Support historical pull requests created before the bot was renamed.
function matchesChange(pr, change) {
  const previous = readMarker(pr);
  return previous !== null && previous.add === change.add &&
      JSON.stringify(previous.remove) === JSON.stringify(change.remove);
}

function ownedLinks(pulls) {
  const owned = new Map();
  const merged = pulls.filter((pr) => pr.merged_at)
      .sort((a, b) => Date.parse(a.merged_at) - Date.parse(b.merged_at));
  for (const pr of merged) {
    const change = readMarker(pr);
    if (change) {
      for (const url of change.remove) {
        owned.delete(norm(url));
      }
      if (change.add) {
        owned.set(norm(change.add), change.add);
      }
    }
  }
  return [...owned.values()];
}

export async function sync(thread, tagsChanged = false, addOnly = false) {
  if (thread.parentId !== config.forumId) {
    return;
  }
  const tags = thread.parent.availableTags
      .filter((tag) => thread.appliedTags.includes(tag.id))
      .map((tag) => tag.name.toLowerCase());
  const allowed = tags.includes('allow preview');
  const denied = tags.includes('no preview');
  if (addOnly && (!allowed || denied)) {
    return;
  }
  if (allowed && denied) {
    return;
  }

  let link = null;
  let optOut = null;
  if (allowed || denied) {
    const first = await thread.fetchStarterMessage({force: true});
    const project = findLink(first?.content);
    if (denied) {
      optOut = project;
    } else if (!project) {
      if (addOnly) {
        return;
      }
      await say(thread, 'You haven\'t added a GitHub repo link. Add it to ' +
          'your first message, or use the `No preview` tag instead.');
    } else if (addOnly || await isPublic(project)) {
      link = project;
    } else {
      await say(thread, 'I can\'t open that repo. Check the link and make ' +
          'sure it\'s public.');
    }
  }

  const branch = `preview/${thread.id}`;
  const pulls = await listPulls({
    state: 'all',
    head: `${OWNER}:${branch}`,
    base: config.baseBranch,
    sort: 'created',
    direction: 'desc',
  });
  const open = pulls.find((pr) => pr.state === 'open');
  if (addOnly && (open || !link)) {
    return;
  }
  const owned = ownedLinks(pulls);
  if (!open && !owned.length && !link && !optOut) {
    return;
  }

  const ref = await repo(`/git/ref/heads/${config.baseBranch}`);
  const baseSha = ref.object.sha;
  const listed = new Map();
  const previousLinks = addOnly || (allowed && !link) ? [] : owned;
  const candidates = [link, optOut, ...previousLinks];
  for (const url of candidates.filter(Boolean)) {
    const key = norm(url);
    if (!listed.has(key)) {
      listed.set(key, await projectExists(baseSha, url));
    }
  }
  if (addOnly && listed.get(norm(link))) {
    return;
  }
  // Preserve existing listings while an allowed post has an invalid link.
  const remove = previousLinks.filter((url) =>
    (!link || norm(url) !== norm(link)) && listed.get(norm(url)));
  if (optOut && listed.get(norm(optOut)) &&
      !remove.some((url) => norm(url) === norm(optOut))) {
    remove.push(optOut);
  }
  const add = link && !listed.get(norm(link)) ? link : null;
  if (add && !open) {
    const pending = await listPulls({state: 'open', base: config.baseBranch});
    const requested = pending.some((pr) => {
      const change = readMarker(pr);
      return pr.head.repo?.full_name === config.repo &&
          pr.head.ref.startsWith('preview/') && change?.add &&
          norm(change.add) === norm(add);
    });
    if (requested) {
      return;
    }
    if (addOnly && !await isPublic(add)) {
      return;
    }
  }

  if (!add && !remove.length) {
    if (open) {
      await repo(`/pulls/${open.number}`, 'PATCH', {
        state: 'closed',
        body: `${open.body || ''}\n${BOT_CLOSED}`,
      });
      await say(thread, `Cancelled the pending request: ${open.html_url}`);
    }
    return;
  }

  const change = {add, remove};
  const metadata = marker(change);
  const body = [
    `Discord post: https://discord.com/channels/${thread.guildId}/${thread.id}`,
    ...(add ? [`Add: ${add}`] : []),
    ...remove.map((url) => `Remove: ${url}`),
    metadata,
  ].join('\n');

  // Respect a moderator's rejection until the member changes tags.
  const last = pulls[0];
  if (!addOnly && !tagsChanged && last?.state === 'closed' && !last.merged_at &&
      !last.body?.includes(BOT_CLOSED) && matchesChange(last, change)) {
    return;
  }

  const files = remove.map((url) => projectFile(url, false));
  if (add) {
    files.push(projectFile(add, true, thread.id));
  }
  if (matchesChange(open, change) &&
      await branchHasRecords(files, open.head.sha)) {
    return;
  }

  const title = `${add ? 'Add' : 'Remove'} project: ${thread.name}`
      .slice(0, 200);
  await pushFiles(branch, baseSha, files, title, open?.head.sha);
  if (open) {
    await repo(`/pulls/${open.number}`, 'PATCH', {title, body});
  } else {
    const pr = await repo('/pulls', 'POST', {
      title, body, head: branch, base: config.baseBranch,
    });
    await say(thread, `Sent to the moderators for approval: ${pr.html_url}`);
    return pr;
  }
}
