import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runRefresh} from '../cloudflare/refresh.mjs';
import worker, {selectPost} from '../cloudflare/worker.mjs';

test('the cron leaves room under the free daily KV list allowance', () => {
  const config = readFileSync(
    new URL('../wrangler.jsonc', import.meta.url),
    'utf8',
  );
  const match = /"crons":\s*\["\*\/(\d+) \* \* \* \*"\]/.exec(config);
  assert.ok(match);
  const interval = Number(match[1]);
  assert.equal(60 % interval, 0);
  assert.equal(1440 / interval, 480);
});

test('post selection rotates all posts and prioritizes tag changes', () => {
  const posts = new Map([
    ['1', {applied_tags: ['old']}],
    ['2', {applied_tags: ['new']}],
    ['3', null], // An archived post with an open PR.
    ['4', {applied_tags: []}],
  ]);
  const seen = {1: 'old', 2: 'old', 4: ''};
  assert.deepEqual(
    [0, 2, 4, 6].map((turn) => selectPost(posts, seen, turn)),
    ['1', '2', '3', '4'],
  );
  assert.equal(selectPost(posts, seen, 1), '2');
  seen['2'] = 'new';
  assert.deepEqual(
    [0, 1, 2, 3].map((turn) => selectPost(posts, seen, turn)),
    ['1', '2', '3', '4'],
  );
});

function refreshState(job) {
  let stored = structuredClone(job);
  return {
    async list() {
      return {keys: stored ? [{name: 'refresh:job:test'}] : []};
    },
    async get() {
      return structuredClone(stored);
    },
    async put(key, value) {
      assert.equal(key, 'refresh:job:test');
      stored = JSON.parse(value);
    },
    async delete() {
      stored = null;
    },
  };
}

test('a deleted forum does not block the entire refresh queue', async (t) => {
  const state = refreshState({
    guildId: 'guild',
    targets: ['preview', 'ricelands'],
    pending: [],
    phase: 'active',
    checked: 0,
    created: 0,
    failed: 0,
  });
  t.mock.method(console, 'error', () => {});
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(null, {status: 404}),
  );
  const env = {STATE: state, DISCORD_TOKEN: 'test-token'};
  const features = [{name: 'preview', forumId: 'forum'}];
  assert.equal(await runRefresh(env, features, 'bot', 1), true);
  const job = await state.get();
  assert.deepEqual(job.targets, ['ricelands']);
  assert.equal(job.failed, 1);
});

test('a deleted post is skipped without repeating the same failed request', async (t) => {
  const state = refreshState({
    guildId: 'guild',
    targets: ['preview'],
    pending: ['deleted', 'next'],
    phase: 'done',
    checked: 0,
    created: 0,
    failed: 0,
  });
  t.mock.method(console, 'error', () => {});
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('/channels/forum')) {
      return Response.json({id: 'forum', guild_id: 'guild'});
    }
    assert.ok(url.endsWith('/channels/deleted'));
    return new Response(null, {status: 404});
  });
  const env = {STATE: state, DISCORD_TOKEN: 'test-token'};
  await runRefresh(env, [{name: 'preview', forumId: 'forum'}], 'bot', 1);
  const job = await state.get();
  assert.deepEqual(job.pending, ['next']);
  assert.equal(job.checked, 1);
  assert.equal(job.failed, 1);
  assert.equal(job.attempts, 0);
});

test('scheduled refresh processes only one post and checks the gateway', async (t) => {
  const state = refreshState({
    guildId: 'guild',
    targets: ['preview'],
    pending: ['first', 'second'],
    phase: 'done',
    checked: 0,
    created: 0,
    failed: 0,
  });
  const paths = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    const path = new URL(url).pathname;
    paths.push(path);
    if (path.endsWith('/users/@me')) {
      return Response.json({id: 'bot'});
    }
    if (path.endsWith('/channels/forum')) {
      return Response.json({
        id: 'forum',
        guild_id: 'guild',
        available_tags: [],
      });
    }
    if (path.endsWith('/channels/first')) {
      return Response.json({id: 'first', parent_id: 'forum', applied_tags: []});
    }
    assert.fail(`Unexpected request: ${url}`);
  });
  let gatewayChecks = 0;
  const env = {
    STATE: state,
    DISCORD_TOKEN: 'test-token',
    FORUM_CHANNEL_ID: 'forum',
    GITHUB_REPO: 'example/website',
    RESOURCE_GATEWAY: {
      idFromName: () => 'gateway',
      get: () => ({
        fetch: async () => {
          gatewayChecks++;
          return Response.json({connected: true});
        },
      }),
    },
  };
  await worker.scheduled({scheduledTime: Date.now()}, env);
  const job = await state.get();
  assert.equal(gatewayChecks, 1);
  assert.equal(paths.length, 3);
  assert.equal(job.checked, 1);
  assert.deepEqual(job.pending, ['second']);
});

test('repeated archive failures release the queue after three attempts', async (t) => {
  const state = refreshState({
    guildId: 'guild',
    targets: ['preview', 'ricelands'],
    pending: [],
    phase: 'archived',
    checked: 0,
    created: 0,
    failed: 0,
  });
  t.mock.method(console, 'error', () => {});
  t.mock.method(globalThis, 'fetch', async (url) =>
    url.endsWith('/channels/forum')
      ? Response.json({id: 'forum', guild_id: 'guild'})
      : new Response(null, {status: 503}),
  );
  const env = {STATE: state, DISCORD_TOKEN: 'test-token'};
  const features = [{name: 'preview', forumId: 'forum'}];
  for (let attempt = 1; attempt <= 3; attempt++) {
    await runRefresh(env, features, 'bot', 1);
    const job = await state.get();
    assert.equal(job.targets[0], attempt < 3 ? 'preview' : 'ricelands');
    assert.equal(job.failed, attempt < 3 ? 0 : 1);
  }
});
