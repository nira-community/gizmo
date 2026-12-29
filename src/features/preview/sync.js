import {config} from '../../core/config.js';
import {isPublic, listPulls} from '../../core/github.js';
import {
  baseCommit,
  cancelPending,
  postUrl,
  previewTags,
  publish,
  shouldSkip,
  submission,
} from '../../core/submissions.js';
import {say} from '../../core/reply.js';
import {findLink, norm} from './list.js';
import {projectExists, projectFile} from './records.js';

function marker(change) {
  return `<!-- gizmo:${JSON.stringify(change)} -->`;
}

function validLink(url) {
  return typeof url === 'string' && findLink(url) === url;
}

function readMarker(pr) {
  const match = /<!-- (?:gizmo|nira):(.*?) -->/.exec(pr?.body || '');
  if (!match) {
    return null;
  }
  try {
    const change = JSON.parse(match[1]);
    if (
      Array.isArray(change?.remove) &&
      change.remove.every(validLink) &&
      (change.add === null || validLink(change.add))
    ) {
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
  return (
    previous !== null &&
    previous.add === change.add &&
    JSON.stringify(previous.remove) === JSON.stringify(change.remove)
  );
}

function ownedLinks(pulls) {
  const owned = new Map();
  const merged = pulls
    .filter((pr) => pr.merged_at)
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
  const {allowed, denied} = previewTags(thread);
  if ((allowed && denied) || (addOnly && !allowed)) return;

  let link = null;
  if (allowed) {
    const first = await thread.fetchStarterMessage({force: true});
    const project = findLink(first?.content);
    if (!project) {
      if (addOnly) {
        return;
      }
      await say(
        thread,
        "You haven't added a GitHub repo link. Add it to " +
          'your first message, or use the `No preview` tag instead.',
      );
    } else if (addOnly || (await isPublic(project))) {
      link = project;
    } else {
      await say(
        thread,
        "I can't open that repo. Check the link and make " +
          "sure it's public.",
      );
    }
  }

  const request = await submission(`preview/${thread.id}`);
  const {open, pulls} = request;
  if (addOnly && open) return;

  // A post can only withdraw links from its own merged requests.
  // Preserve existing entries while an allowed post has an invalid link.
  const owned = addOnly || (allowed && !link) ? [] : ownedLinks(pulls);
  if (!owned.length && !link) return cancelPending(thread, open);

  const baseSha = await baseCommit();
  const key = link && norm(link);
  const remove = [];
  for (const url of owned) {
    if (norm(url) !== key && (await projectExists(baseSha, url))) {
      remove.push(url);
    }
  }
  const add = link && !(await projectExists(baseSha, link)) ? link : null;
  if (!add && !remove.length) return cancelPending(thread, open);

  const change = {add, remove};
  const files = remove.map((url) => projectFile(url, false));
  if (add) files.push(projectFile(add, true, thread.id));
  const matches = (pr) => matchesChange(pr, change);
  if (await shouldSkip(request, tagsChanged, matches, files)) return;

  if (add && !open) {
    const pending = await listPulls({state: 'open', base: config.baseBranch});
    const requested = pending.some((pr) => {
      const change = readMarker(pr);
      return (
        pr.head.repo?.full_name === config.repo &&
        pr.head.ref.startsWith('preview/') &&
        change?.add &&
        norm(change.add) === norm(add)
      );
    });
    if (requested) {
      return;
    }
    if (addOnly && !(await isPublic(add))) {
      return;
    }
  }

  const body = [
    `Discord post: ${postUrl(thread)}`,
    ...(add ? [`Add: ${add}`] : []),
    ...remove.map((url) => `Remove: ${url}`),
    marker(change),
  ].join('\n');

  const title = `${add ? 'Add' : 'Remove'} project: ${thread.name}`.slice(
    0,
    200,
  );
  return publish(thread, request, baseSha, files, title, body);
}
