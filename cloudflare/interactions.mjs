import {createPublicKey, verify} from 'node:crypto';
import {queueRefresh} from './refresh.mjs';
import {REFRESH_COMMAND} from '../src/core/refresh.js';
import {
  RESOURCE_COMMAND,
  SAVE_RESOURCE_COMMAND,
  linksFromMessage,
} from '../src/features/resources/index.js';

const EPHEMERAL = 64;

function reply(content) {
  return Response.json({type: 4, data: {content, flags: EPHEMERAL}});
}

function validSignature(request, publicKey, body) {
  const signature = request.headers.get('X-Signature-Ed25519');
  const timestamp = request.headers.get('X-Signature-Timestamp');
  if (
    !/^[0-9a-f]{64}$/i.test(publicKey || '') ||
    !/^[0-9a-f]{128}$/i.test(signature || '') ||
    !/^\d+$/.test(timestamp || '') ||
    Math.abs(Date.now() / 1000 - Number(timestamp)) > 300
  ) {
    return false;
  }
  const key = createPublicKey({
    key: Buffer.concat([
      Buffer.from('302a300506032b6570032100', 'hex'),
      Buffer.from(publicKey, 'hex'),
    ]),
    format: 'der',
    type: 'spki',
  });
  return verify(
    null,
    Buffer.concat([Buffer.from(timestamp), body]),
    key,
    Buffer.from(signature, 'hex'),
  );
}

export async function handleInteraction(request, env, ctx) {
  if (
    request.method !== 'POST' ||
    new URL(request.url).pathname !== '/interactions'
  ) {
    return new Response('Not found', {status: 404});
  }
  const body = Buffer.from(await request.arrayBuffer());
  if (!validSignature(request, env.DISCORD_PUBLIC_KEY, body)) {
    return new Response('Invalid signature', {status: 401});
  }
  let interaction;
  try {
    interaction = JSON.parse(body.toString('utf8'));
  } catch {
    return new Response('Invalid interaction', {status: 400});
  }
  if (interaction.type === 1) {
    return Response.json({type: 1});
  }
  if (
    interaction.type === 2 &&
    [RESOURCE_COMMAND.name, SAVE_RESOURCE_COMMAND.name].includes(
      interaction.data?.name,
    )
  ) {
    if (!interaction.guild_id || !interaction.member?.user?.id) {
      return reply('Use this command in a server.');
    }
    ctx.waitUntil(
      resourceInteraction(interaction, env)
        .catch((error) => {
          console.error('Resource command:', error.name);
          return {content: 'Could not update your notebook. Try again.'};
        })
        .then((result) => editInteractionReply(interaction, result))
        .catch((error) =>
          console.error('Resource interaction reply failed:', error.name),
        ),
    );
    return Response.json({type: 5, data: {flags: EPHEMERAL}});
  }
  if (
    interaction.type !== 2 ||
    interaction.data?.name !== REFRESH_COMMAND.name
  ) {
    return reply('Unknown command.');
  }
  const guildId = interaction.guild_id;
  const userId = interaction.member?.user?.id;
  if (!guildId || !userId) {
    return reply('Only the server owner can use /refresh.');
  }
  ctx.waitUntil(
    queueRefresh(interaction, env)
      .then((content) => editInteractionReply(interaction, content))
      .catch((error) =>
        console.error('Refresh interaction reply failed:', error.name),
      ),
  );
  return Response.json({type: 5, data: {flags: EPHEMERAL}});
}

async function resourceInteraction(interaction, env) {
  const {guild_id: guild, member, data} = interaction;
  const user = member.user.id;
  let payload;
  if (data.name === SAVE_RESOURCE_COMMAND.name) {
    const message = data.resolved?.messages?.[data.target_id];
    payload = {
      guild,
      user,
      action: 'save',
      links: linksFromMessage(message || {}),
    };
  } else {
    const sub = data.options?.[0];
    const options = Object.fromEntries(
      sub?.options?.map(({name, value}) => [name, value]) || [],
    );
    payload = {guild, user, action: sub?.name, options};
  }
  const gateway = env.RESOURCE_GATEWAY.get(
    env.RESOURCE_GATEWAY.idFromName('discord'),
  );
  const response = await gateway.fetch('https://gateway.internal/notebook', {
    method: 'POST',
    body: JSON.stringify(payload),
    headers: {'Content-Type': 'application/json'},
  });
  if (!response.ok) {
    throw new Error('Resource notebook request failed');
  }
  return response.json();
}

async function editInteractionReply(interaction, result) {
  const path =
    `/webhooks/${interaction.application_id}/${interaction.token}` +
    '/messages/@original';
  const response = await fetch(`https://discord.com/api/v10${path}`, {
    method: 'PATCH',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      ...(typeof result === 'string' ? {content: result} : result),
      allowed_mentions: {parse: []},
    }),
  });
  if (!response.ok) {
    console.error('Interaction reply failed:', response.status);
  }
}
