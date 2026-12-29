import assert from 'node:assert/strict';
import {test} from 'node:test';
import {ResourceGateway} from '../cloudflare/resource-gateway.mjs';
import {
  handleResource,
  notebookPrefix,
  saveResources,
} from '../src/features/resources/index.js';

function memoryState() {
  const entries = new Map();
  return {
    async get(key) {
      return entries.get(key);
    },
    async put(key, value) {
      entries.set(key, JSON.parse(value));
    },
    async delete(key) {
      entries.delete(key);
    },
    async list({prefix}) {
      const keys = [...entries.keys()].filter((key) => key.startsWith(prefix));
      return {keys: keys.map((name) => ({name})), list_complete: true};
    },
  };
}

function memoryStorage() {
  const entries = new Map();
  return {
    async get(key) {
      return entries.get(key);
    },
    async put(key, value) {
      entries.set(key, value);
    },
    async delete(key) {
      entries.delete(key);
    },
    async list({prefix}) {
      return new Map([...entries].filter(([key]) => key.startsWith(prefix)));
    },
  };
}

async function gatewayCommand(gateway, user, action, options) {
  const response = await gateway.fetch(
    new Request('https://gateway.internal/notebook', {
      method: 'POST',
      body: JSON.stringify({guild: 'guild', user, action, options}),
    }),
  );
  return response.json();
}

test('private notebooks reject duplicates and invalid URLs', async () => {
  const state = memoryState();
  const links = [{url: 'https://example.com/guide', title: 'Guide'}];
  assert.match(await saveResources(state, 'guild', 'member', links), /Saved 1/);
  assert.match(
    await saveResources(state, 'guild', 'member', links),
    /1 already/,
  );
  assert.match(
    await saveResources(state, 'guild', 'member', [
      {url: 'javascript:alert(1)'},
    ]),
    /No valid/,
  );

  const list = await handleResource(state, 'guild', 'member', 'list');
  const field = list.embeds[0].fields[0];
  assert.equal(list.embeds[0].fields.length, 1);
  assert.match(field.value, /Guide/);
  assert.match(field.name, /ID: [a-f0-9]{4}$/);

  const other = await handleResource(state, 'guild', 'other', 'list');
  const otherGuild = await handleResource(state, 'another', 'member', 'list');
  assert.match(other.content, /empty/);
  assert.match(otherGuild.content, /empty/);

  const id = field.name.split('ID: ')[1];
  assert.match(
    (
      await handleResource(state, 'guild', 'member', 'clear', {
        confirm: false,
      })
    ).content,
    /kept/,
  );
  assert.match(
    (
      await handleResource(state, 'guild', 'member', 'remove', {
        id: id.toUpperCase(),
      })
    ).content,
    /Removed/,
  );
  assert.match(
    (await handleResource(state, 'guild', 'member', 'list')).content,
    /empty/,
  );
});

test('short IDs remain unambiguous across notebook pages', async () => {
  const state = memoryState();
  const prefix = notebookPrefix('guild', 'member');
  const ids = [
    'abcd12345678',
    '111100000001',
    '222200000002',
    '333300000003',
    '444400000004',
    'abcd23456789',
  ];
  for (const [index, id] of ids.entries()) {
    await state.put(
      prefix + id,
      JSON.stringify({
        id,
        url: `https://example.com/${index}`,
        title: `Resource ${index + 1}`,
        savedAt: index,
      }),
    );
  }
  const first = await handleResource(state, 'guild', 'member', 'list');
  const second = await handleResource(state, 'guild', 'member', 'list', {
    page: 2,
  });
  assert.match(first.embeds[0].fields[0].name, /abcd1$/);
  assert.match(second.embeds[0].fields[0].name, /abcd2$/);
  assert.match(
    (
      await handleResource(state, 'guild', 'member', 'remove', {
        id: 'abcd',
      })
    ).content,
    /multiple/,
  );
  assert.match(
    (
      await handleResource(state, 'guild', 'member', 'remove', {
        id: ids[0],
      })
    ).content,
    /Removed/,
  );
  assert.match(
    (
      await handleResource(state, 'guild', 'member', 'clear', {
        confirm: true,
      })
    ).content,
    /Cleared 5/,
  );
});

test('tagged replies save for the member who tags Gizmo', async (t) => {
  const pending = [];
  const storage = memoryStorage();
  const replies = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.match(url, /\/channels\/channel\/messages$/);
    replies.push(JSON.parse(options.body));
    return Response.json({});
  });
  const gateway = new ResourceGateway(
    {
      storage,
      waitUntil: (promise) => pending.push(promise),
    },
    {STATE: memoryState(), DISCORD_TOKEN: 'test-token'},
  );
  gateway.botId = '123';
  gateway.dispatch('MESSAGE_CREATE', {
    guild_id: 'guild',
    author: {id: 'tagger'},
    content: '<@123>',
    channel_id: 'channel',
    id: 'reply',
    message_reference: {message_id: 'original', channel_id: 'channel'},
    referenced_message: {
      author: {id: 'author'},
      content: 'https://example.com/tutorial',
      embeds: [{url: 'https://example.com/tutorial', title: 'Tutorial'}],
    },
  });
  await Promise.all(pending);
  assert.match(replies[0].content, /Saved 1/);

  const tagger = await gatewayCommand(gateway, 'tagger', 'list');
  assert.match(tagger.embeds[0].fields[0].value, /Tutorial/);
  assert.match(
    (await gatewayCommand(gateway, 'author', 'list')).content,
    /empty/,
  );
});

test('notebook deletion removes legacy copies only for the requesting member', async () => {
  const storage = memoryStorage();
  const legacy = memoryState();
  const gateway = new ResourceGateway({storage}, {STATE: legacy});
  const prefix = notebookPrefix('guild', 'member');
  const otherPrefix = notebookPrefix('guild', 'other');
  const resource = {
    id: 'abcd12345678',
    url: 'https://example.com/old',
    title: 'Old resource',
    savedAt: 1,
  };
  await legacy.put(prefix + resource.id, JSON.stringify(resource));
  await legacy.put(otherPrefix + resource.id, JSON.stringify(resource));

  const list = await gatewayCommand(gateway, 'member', 'list');
  assert.match(list.embeds[0].fields[0].value, /Old resource/);

  const removed = await gatewayCommand(gateway, 'member', 'remove', {
    id: 'abcd',
  });
  assert.match(removed.content, /Removed/);
  assert.equal(await legacy.get(prefix + resource.id), undefined);

  // Simulate a legacy copy left by a deletion before the cleanup fix.
  await legacy.put(prefix + resource.id, JSON.stringify(resource));
  await gatewayCommand(gateway, 'member', 'clear', {confirm: false});
  assert.ok(await legacy.get(prefix + resource.id));
  await gatewayCommand(gateway, 'member', 'clear', {confirm: true});
  assert.equal(await legacy.get(prefix + resource.id), undefined);
  assert.ok(await legacy.get(otherPrefix + resource.id));
  assert.match(
    (await gatewayCommand(gateway, 'member', 'list')).content,
    /empty/,
  );
});

test('concurrent notebook commands preserve isolation and deduplicate resources', async () => {
  const storage = memoryStorage();
  const gateway = new ResourceGateway({storage}, {STATE: memoryState()});
  const users = ['member-1', 'member-2', 'member-3', 'member-4'];
  const resources = Array.from({length: 50}, (_, index) => ({
    link: `https://example.com/resource/${index}`,
  }));

  const submissions = users.flatMap((user) =>
    resources.flatMap((options) => [
      gatewayCommand(gateway, user, 'add', options),
      gatewayCommand(gateway, user, 'add', options),
    ]),
  );
  const results = await Promise.all(submissions);
  const saved = results.filter(({content}) => /Saved 1 resource/.test(content));
  const duplicates = results.filter(({content}) =>
    /1 already in your notebook/.test(content),
  );
  assert.equal(results.length, 400);
  assert.equal(saved.length, 200);
  assert.equal(duplicates.length, 200);

  for (const user of users) {
    const entries = await storage.list({prefix: notebookPrefix('guild', user)});
    assert.equal(entries.size, 50);
    assert.deepEqual(
      new Set([...entries.values()].map(({url}) => url)),
      new Set(resources.map(({link}) => link)),
    );
    const list = await gatewayCommand(gateway, user, 'list', {page: 10});
    assert.equal(list.embeds[0].fields.length, 5);
    assert.match(list.embeds[0].footer.text, /50 saved · Page 10\/10/);
  }

  await gatewayCommand(gateway, users[0], 'clear', {confirm: true});
  const cleared = await gatewayCommand(gateway, users[0], 'list');
  assert.match(cleared.content, /empty/);
  for (const user of users.slice(1)) {
    const entries = await storage.list({prefix: notebookPrefix('guild', user)});
    assert.equal(entries.size, 50);
  }
});

test('listing a notebook reuses stored values without individual reads', async (t) => {
  const storage = memoryStorage();
  const gateway = new ResourceGateway({storage}, {STATE: memoryState()});
  await gatewayCommand(gateway, 'user', 'add', {link: 'https://example.org'});
  const get = t.mock.method(storage, 'get');
  const page = await gatewayCommand(gateway, 'user', 'list');
  assert.equal(page.embeds[0].fields.length, 1);
  assert.deepEqual(
    get.mock.calls.map((call) => call.arguments[0]),
    ['migrated:resource:guild:user:'],
  );
});

test('a stalled or failed notebook does not block other members', async () => {
  const {notebookQueue} = await import('../src/features/resources/queue.js');
  const enqueue = notebookQueue();
  const gate = Promise.withResolvers();
  const first = enqueue('guild', 'first', () => gate.promise);
  const order = [];
  const next = enqueue('guild', 'first', () => order.push('next'));
  const other = enqueue('guild', 'second', () => order.push('other'));
  await other;
  assert.deepEqual(order, ['other']);
  gate.reject(new Error('write failed'));
  await assert.rejects(first, /write failed/);
  await next;
  assert.deepEqual(order, ['other', 'next']);
});
