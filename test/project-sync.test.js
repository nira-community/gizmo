import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {test} from 'node:test';
import {configureEnvironment} from '../src/core/config.js';

test('rejected legacy requests stay closed after the rename', async (t) => {
  const {privateKey} = generateKeyPairSync('rsa', {modulusLength: 2048});
  configureEnvironment({
    GITHUB_APP_ID: '1',
    GITHUB_APP_KEY: privateKey.export({type: 'pkcs8', format: 'pem'}),
    GITHUB_REPO: 'example/website',
    FORUM_CHANNEL_ID: 'forum',
  });

  const project = 'https://github.com/example/project';
  const body = `<!-- nira:${JSON.stringify({add: project, remove: []})} -->`;
  const rejected = {state: 'closed', merged_at: null, body};
  const writes = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const path = new URL(url).pathname;
    if (
      options.method !== 'GET' &&
      path !== '/app/installations/1/access_tokens'
    ) {
      writes.push(path);
      return Response.json({});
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
      return Response.json(query.get('state') === 'all' ? [rejected] : []);
    }
    if (path === '/repos/example/website/git/ref/heads/main') {
      return Response.json({object: {sha: 'base'}});
    }
    if (path.startsWith('/repos/example/website/contents/')) {
      return new Response(null, {status: 404});
    }
    assert.fail(`Unexpected GitHub request: ${path}`);
  });

  const {sync} = await import('../src/features/preview/sync.js');
  await sync({
    id: '123',
    parentId: 'forum',
    guildId: 'guild',
    name: 'Project',
    appliedTags: ['allow'],
    parent: {availableTags: [{id: 'allow', name: 'Allow preview'}]},
    fetchStarterMessage: async () => ({content: project}),
  });

  assert.deepEqual(writes, []);
});
