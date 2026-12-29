import {createHash} from 'node:crypto';
import {config} from '../../core/config.js';
import {
  baseCommit,
  cancelPending,
  createdAt,
  postUrl,
  previewTags,
  publish,
  shouldSkip,
  submission,
} from '../../core/submissions.js';
import {readFile} from '../../core/records.js';
import {getImage, imageBlob} from './image.js';
import {riceEntry, riceFile} from './records.js';

export async function sync(thread, tagsChanged = false, addOnly = false) {
  if (thread.parentId !== config.ricelandsForumId) {
    return;
  }
  const {allowed, denied, categories} = previewTags(thread);
  if (allowed && denied) return;
  const excluded = denied || (config.ricelandsRequirePreviewTag && !allowed);
  if (addOnly && excluded) return;
  const request = await submission(`ricelands/${thread.id}`);
  const {open} = request;
  if (addOnly && open) {
    return;
  }
  const baseSha = await baseCommit();
  const existing = await riceEntry(baseSha, thread.id);
  if (addOnly && existing) {
    return;
  }
  const first = excluded
    ? null
    : await thread.fetchStarterMessage({force: true});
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
          tags: categories.sort(),
          image: image.path,
          post: postUrl(thread),
          createdAt: createdAt(thread.id),
        }
      : null;

  if (JSON.stringify(entry) === JSON.stringify(existing || null)) {
    await cancelPending(thread, open);
    return;
  }

  const fingerprint = createHash('sha256')
    .update(JSON.stringify(entry))
    .digest('hex');
  const marker = `<!-- ricelands:${fingerprint} -->`;
  const files = [riceFile(thread.id, entry)];
  const matches = (pr) => pr.body?.includes(marker);
  if (await shouldSkip(request, tagsChanged, matches, files)) return;
  if (
    existing?.image &&
    existing.image !== entry?.image &&
    /^assets\/ricelands\/\d+\.(png|jpg|webp|gif)$/.test(existing.image)
  ) {
    files.push({
      path: `www/${existing.image}`,
      mode: '100644',
      type: 'blob',
      sha: null,
    });
  }
  if (entry && existing?.image !== entry.image) {
    const previous =
      open && (await readFile(`www/${entry.image}`, open.head.sha, true));
    files.push({
      path: `www/${entry.image}`,
      mode: '100644',
      type: 'blob',
      sha: previous?.sha || (await imageBlob(image)),
    });
  }
  const action = entry ? (existing ? 'Update' : 'Add') : 'Remove';
  const title = `${action} Ricelands post: ${thread.name}`.slice(0, 200);
  const body = [
    `Discord post: ${postUrl(thread)}`,
    'Review the screenshot and attribution before merging.',
    marker,
  ].join('\n');
  return publish(thread, request, baseSha, files, title, body);
}
