import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {test} from 'node:test';
import {configureEnvironment} from '../src/core/config.js';

async function setup(t) {
  const {privateKey} = generateKeyPairSync('rsa', {modulusLength: 2048});
  configureEnvironment({
    GITHUB_APP_ID: '1',
    GITHUB_APP_KEY: privateKey.export({type: 'pkcs8', format: 'pem'}),
    GITHUB_REPO: 'example/website',
    FORUM_CHANNEL_ID: 'forum',
    RICELANDS_FORUM_CHANNEL_ID: 'rice',
  });

  const project = 'https://github.com/example/project';
  const body = `<!-- nira:${JSON.stringify({add: project, remove: []})} -->`;
  const rejected = {state: 'closed', merged_at: null, body};
  const history = [rejected];
  const writes = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const path = new URL(url).pathname;
    if (
      options.method !== 'GET' &&
      path !== '/app/installations/1/access_tokens'
    ) {
      writes.push({path, body: JSON.parse(options.body)});
      return Response.json({
        sha: 'created',
        html_url: 'https://example.org/pr',
      });
    }
    if (path === '/repos/example/website/installation') {
      return Response.json({id: 1});
    }
    if (path === '/app/installations/1/access_tokens') {
      return Response.json({
        token: 'test-token',
        expires_at: new Date(Date.now() + 3600_000).toISOString(),
      });
    }
    if (path === '/repos/example/project') {
      return Response.json({private: false});
    }
    if (path === '/repos/example/website/pulls') {
      const query = new URL(url).searchParams;
      return Response.json(query.get('state') === 'all' ? history : []);
    }
    if (path === '/repos/example/website/git/ref/heads/main') {
      return Response.json({object: {sha: 'base'}});
    }
    if (path === '/repos/example/website/git/commits/base') {
      return Response.json({tree: {sha: 'tree'}});
    }
    if (path.startsWith('/repos/example/website/contents/')) {
      return new Response(null, {status: 404});
    }
    assert.fail(`Unexpected GitHub request: ${path}`);
  });

  const {sync} = await import('../src/features/preview/sync.js');
  const thread = {
    id: '123',
    parentId: 'forum',
    guildId: 'guild',
    name: 'Project',
    appliedTags: ['allow'],
    parent: {availableTags: [{id: 'allow', name: 'Allow preview'}]},
    fetchStarterMessage: async () => ({content: project}),
  };
  return {sync, thread, history, writes};
}

test('rejected legacy requests stay closed after the rename', async (t) => {
  const {sync, thread, writes} = await setup(t);
  await sync(thread);
  assert.deepEqual(writes, []);
});

test('manual refresh respects a moderator rejection', async (t) => {
  const {sync, thread, writes} = await setup(t);
  await sync(thread, false, true);
  assert.deepEqual(writes, []);
});

test('an opt-out cannot withdraw a link owned by another post', async (t) => {
  const {sync, thread, history, writes} = await setup(t);
  history.length = 0;
  thread.parent.availableTags[0].name = 'No preview';
  thread.fetchStarterMessage = () =>
    assert.fail('Opt-out must use merged history');
  await sync(thread, true);
  assert.deepEqual(writes, []);
});

test('conflicting Ricelands tags leave pending requests untouched', async (t) => {
  const {thread, history, writes} = await setup(t);
  const {sync} = await import('../src/features/ricelands/sync.js');
  history.unshift({state: 'open', number: 42});
  thread.parentId = 'rice';
  thread.parent.availableTags.push({id: 'deny', name: 'No preview'});
  thread.appliedTags.push('deny');
  await sync(thread, true);
  assert.deepEqual(writes, []);
});

test('a tag change can resubmit a rejected project with its original date', async (t) => {
  const {thread, sync, writes} = await setup(t);
  thread.archived = true;
  const pr = await sync(thread, true);
  assert.equal(pr.html_url, 'https://example.org/pr');
  const [file] = writes[0].body.tree;
  assert.deepEqual(JSON.parse(file.content), {
    url: 'https://github.com/example/project',
    active: true,
    createdAt: '2015-01-01T00:00:00.000Z',
  });
  assert.equal(writes.at(-1).body.head, 'preview/123');
  assert.equal(writes.at(-1).body.base, 'main');
});
