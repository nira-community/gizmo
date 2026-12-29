import assert from 'node:assert/strict';
import {test} from 'node:test';
import {getImage, imageBlob} from '../src/features/ricelands/image.js';

const attachment = {
  id: '123',
  url: 'https://cdn.discordapp.com/attachments/1/123/file.png',
  size: 512,
  content_type: 'image/png',
};

test('image selection skips invalid attachments and spoilers', () => {
  const attachments = [
    {...attachment, content_type: 'constructor'},
    {...attachment, size: 8388609},
    {...attachment, filename: 'SPOILER_file.png'},
    {...attachment, url: 'https://example.org/attachments/file.png'},
    {...attachment, id: '456'},
  ];
  const image = getImage({attachments});
  assert.equal(image.path, 'assets/ricelands/456.png');
});

test('image download stops when streamed data exceeds the limit', async (t) => {
  let cancelled = false;
  const stream = new ReadableStream({
    pull(controller) {
      controller.enqueue(new Uint8Array(1024 * 1024));
    },
    cancel() {
      cancelled = true;
    },
  });
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(stream, {headers: {'content-type': 'image/png'}}),
  );
  await assert.rejects(
    imageBlob(getImage({attachments: [attachment]})),
    /too large/,
  );
  assert.equal(cancelled, true);
});
