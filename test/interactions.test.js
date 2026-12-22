import assert from 'node:assert/strict';
import {generateKeyPairSync, sign} from 'node:crypto';
import {test} from 'node:test';
import {handleInteraction} from '../cloudflare/refresh.mjs';

test('the Worker accepts signed Discord pings and rejects unsigned requests',
    async () => {
      const {publicKey, privateKey} = generateKeyPairSync('ed25519');
      const encoded = publicKey.export({type: 'spki', format: 'der'});
      const rawKey = encoded.subarray(-32);
      const env = {DISCORD_PUBLIC_KEY: rawKey.toString('hex')};
      const url = 'https://example.com/interactions';
      const body = JSON.stringify({type: 1});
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
      const response = await handleInteraction(request, env, {});
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {type: 1});

      const unsigned = new Request(url, {method: 'POST', body});
      assert.equal((await handleInteraction(unsigned, env, {})).status, 401);
    });
