import {createPublicKey, verify} from 'node:crypto';
import {discord, wrapPost} from '../src/core/discord-api.js';
import {REFRESH_COMMAND, selectedFeatures} from '../src/core/refresh.js';
import {
  RESOURCE_COMMAND,
  SAVE_RESOURCE_COMMAND,
  linksFromMessage,
} from '../src/features/resources/index.js';

const JOB_PREFIX = 'refresh:job:';
const EPHEMERAL = 64;
const MAX_ATTEMPTS = 3;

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
              console.error('Resource interaction reply failed:', error.name)),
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
  const path = `/webhooks/${interaction.application_id}/${interaction.token}` +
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

async function queueRefresh(interaction, env) {
  const guildId = interaction.guild_id;
  const userId = interaction.member.user.id;
  try {
    const guild = await discord(env, `/guilds/${guildId}`);
    if (guild.owner_id !== userId) {
      return 'Only the server owner can use /refresh.';
    }
    const {features} = await import('../src/features/index.js');
    const choice = interaction.data.options?.find(
        (option) => option.name === 'feature',
    )?.value;
    const targets = [];
    for (const feature of selectedFeatures(features, choice)) {
      const forum = await discord(env, `/channels/${feature.forumId}`);
      if (forum.guild_id === guildId) {
        targets.push(feature.name);
      }
    }
    if (!targets.length) {
      return 'No matching forum is configured in this server.';
    }
    const key = JOB_PREFIX + interaction.id;
    await env.STATE.put(
        key,
        JSON.stringify({
          guildId,
          targets,
          pending: [],
          phase: 'active',
          before: null,
          checked: 0,
          created: 0,
          failed: 0,
        }),
    );
    return (
      'Refresh queued. Eligible missing posts will be checked in batches. ' +
      'Pull request links will appear in their posts.'
    );
  } catch (error) {
    console.error('refresh command:', error.message);
    return 'Could not queue the refresh. Check the bot logs.';
  }
}

function advanceFeature(job) {
  job.targets.shift();
  job.phase = 'active';
  job.before = null;
  job.pending = [];
  job.attempts = 0;
}

async function loadPage(env, job, forum) {
  if (job.phase === 'active') {
    const {threads} = await discord(
        env,
        `/guilds/${forum.guild_id}/threads/active`,
    );
    job.pending = threads
        .filter((post) => post.parent_id === forum.id)
        .map((post) => post.id);
    job.phase = 'archived';
    return;
  }
  const query = new URLSearchParams({limit: '100'});
  if (job.before) {
    query.set('before', job.before);
  }
  const page = await discord(
      env,
      `/channels/${forum.id}/threads/archived/public?${query}`,
  );
  job.pending = page.threads.map((post) => post.id);
  const next = page.threads.at(-1)?.thread_metadata?.archive_timestamp;
  if (!page.has_more || !next || next === job.before) {
    job.phase = 'done';
  } else {
    job.before = next;
  }
}

// Each cron handles a small batch; the cursor survives Worker restarts.
export async function runRefresh(env, features, botId, budget) {
  const {keys} = await env.STATE.list({prefix: JOB_PREFIX, limit: 1});
  if (!keys.length) {
    return false;
  }
  const key = keys[0].name;
  const job = await env.STATE.get(key, 'json');
  if (!job) {
    return false;
  }
  const feature = features.find((item) => item.name === job.targets[0]);
  if (!feature) {
    advanceFeature(job);
  } else {
    let forum;
    try {
      forum = await discord(env, `/channels/${feature.forumId}`);
    } catch (error) {
      if (error.status !== 404 && error.status !== 403) {
        throw error;
      }
      // An inaccessible forum cannot be refreshed. Do not leave the job
      // at the front of the queue forever, blocking the regular sweep.
      console.error('refresh forum:', feature.name, error.message);
      job.failed++;
    }
    if (!forum || forum.guild_id !== job.guildId) {
      advanceFeature(job);
    } else {
      if (!job.pending.length && job.phase !== 'done') {
        try {
          await loadPage(env, job, forum);
        } catch (error) {
          if (error.status !== 404 && error.status !== 403) {
            throw error;
          }
          console.error('refresh page:', feature.name, error.message);
          job.failed++;
          job.phase = 'done';
        }
      }
      for (
        let processed = 0;
        processed < budget && job.pending.length;
        processed++
      ) {
        const id = job.pending[0];
        let post;
        try {
          post = await discord(env, `/channels/${id}`);
          if (
            post.parent_id === forum.id &&
            (await feature.sync(wrapPost(env, post, forum, botId), false, true))
          ) {
            job.created++;
          }
          job.checked++;
          job.pending.shift();
          job.attempts = 0;
        } catch (error) {
          console.error('refresh:', feature.name, id, error.message);
          job.attempts = (job.attempts || 0) + 1;
          if ((!post && error.status === 404) || job.attempts >= MAX_ATTEMPTS) {
            job.checked++;
            job.failed++;
            job.pending.shift();
            job.attempts = 0;
          }
          break;
        }
      }
      if (!job.pending.length && job.phase === 'done') {
        advanceFeature(job);
      }
    }
  }
  if (job.targets.length) {
    await env.STATE.put(key, JSON.stringify(job));
  } else {
    console.log(
        `Refresh complete: ${job.checked} checked, ${job.created} opened, ` +
        `${job.failed} failed.`,
    );
    await env.STATE.delete(key);
  }
  return true;
}
