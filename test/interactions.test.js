import assert from 'node:assert/strict';
import {generateKeyPairSync, sign} from 'node:crypto';
import {test} from 'node:test';
import {handleInteraction} from '../cloudflare/interactions.mjs';

function signedInteraction(interaction) {
  const {publicKey, privateKey} = generateKeyPairSync('ed25519');
  const encoded = publicKey.export({type: 'spki', format: 'der'});
  const rawKey = encoded.subarray(-32);
  const env = {DISCORD_PUBLIC_KEY: rawKey.toString('hex')};
  const url = 'https://example.com/interactions';
  const body = JSON.stringify(interaction);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = sign(null, Buffer.from(timestamp + body), privateKey);

  const request = new Request(url, {
    method: 'POST',
    headers: {
      'X-Signature-Ed25519': signature.toString('hex'),
      'X-Signature-Timestamp': timestamp,
    },
    body,
  });
  return {request, env};
}

test('the Worker accepts signed Discord pings and rejects unsigned requests', async () => {
  const {request, env} = signedInteraction({type: 1});
  const response = await handleInteraction(request, env, {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {type: 1});

  const unsigned = new Request('https://example.com/interactions', {
    method: 'POST',
    body: JSON.stringify({type: 1}),
  });
  assert.equal((await handleInteraction(unsigned, env, {})).status, 401);
});

test('a failed Discord reply is handled after a resource command', async (t) => {
  const {request, env} = signedInteraction({
    type: 2,
    guild_id: 'guild',
    member: {user: {id: 'member'}},
    application_id: 'app',
    token: 'test',
    data: {name: 'resource', options: [{name: 'list'}]},
  });
  env.RESOURCE_GATEWAY = {
    idFromName: () => 'gateway',
    get: () => ({fetch: async () => Response.json({content: 'Notebook'})}),
  };
  const errors = [];
  const pending = [];
  t.mock.method(console, 'error', (...args) => errors.push(args));
  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('Network unavailable');
  });

  const response = await handleInteraction(request, env, {
    waitUntil: (promise) => pending.push(promise),
  });
  assert.deepEqual(await response.json(), {type: 5, data: {flags: 64}});
  await Promise.all(pending);
  assert.match(errors[0][0], /reply failed/);
});
