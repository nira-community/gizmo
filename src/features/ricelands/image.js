import {repo} from '../../core/github.js';

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export function getImage(message) {
  const attachments = message?.attachments;
  if (!attachments) {
    return null;
  }
  for (const attachment of attachments.values()) {
    const extension =
      EXTENSIONS[attachment.contentType || attachment.content_type];
    if (
      typeof extension !== 'string' ||
      !Number.isSafeInteger(attachment.size) ||
      attachment.size <= 0 ||
      !/^\d+$/.test(attachment.id) ||
      attachment.size > MAX_IMAGE_BYTES ||
      attachment.spoiler ||
      attachment.filename?.startsWith('SPOILER_') ||
      attachment.name?.startsWith('SPOILER_')
    ) {
      continue;
    }
    if (!URL.canParse(attachment.url)) {
      continue;
    }
    const url = new URL(attachment.url);
    if (
      url.protocol !== 'https:' ||
      url.hostname !== 'cdn.discordapp.com' ||
      !url.pathname.startsWith('/attachments/')
    ) {
      continue;
    }
    return {
      url: url.href,
      path: `assets/ricelands/${attachment.id}.${extension}`,
      type: attachment.contentType || attachment.content_type,
    };
  }
  return null;
}

export async function imageBlob(image) {
  const response = await fetch(image.url, {redirect: 'manual'});
  if (!response.ok) {
    throw new Error(`Discord image download failed: ${response.status}`);
  }
  if (
    Number(response.headers.get('content-length')) > MAX_IMAGE_BYTES ||
    response.headers.get('content-type')?.split(';')[0] !== image.type
  ) {
    throw new Error('Unsupported Discord image');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > MAX_IMAGE_BYTES) throw new Error('Discord image is too large');
    chunks.push(chunk);
  }
  if (!size) throw new Error('Empty Discord image');
  const data = Buffer.concat(chunks, size);
  const blob = await repo('/git/blobs', 'POST', {
    content: data.toString('base64'),
    encoding: 'base64',
  });
  return blob.sha;
}
