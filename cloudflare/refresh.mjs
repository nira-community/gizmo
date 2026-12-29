import {discord, wrapPost} from '../src/core/discord-api.js';
import {selectedFeatures} from '../src/core/refresh.js';

const JOB_PREFIX = 'refresh:job:';
const MAX_ATTEMPTS = 3;

export async function queueRefresh(interaction, env) {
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
  job.pageAttempts = 0;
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

function retry(job, counter, error, permanent) {
  job[counter] = (job[counter] || 0) + 1;
  console.error(
    'refresh:',
    job.targets[0],
    job.pending[0] || job.phase,
    error.message,
  );
  if (!permanent && job[counter] < MAX_ATTEMPTS) return true;
  job.failed++;
  return false;
}

async function processFeature(env, job, feature, botId, budget) {
  if (!feature) return advanceFeature(job);

  let forum;
  try {
    forum = await discord(env, `/channels/${feature.forumId}`);
    if (forum.guild_id !== job.guildId) return advanceFeature(job);
    if (!job.pending.length && job.phase !== 'done') {
      await loadPage(env, job, forum);
    }
    job.pageAttempts = 0;
  } catch (error) {
    if (!retry(job, 'pageAttempts', error, [403, 404].includes(error.status)))
      advanceFeature(job);
    return;
  }

  for (let i = 0; i < budget && job.pending.length; i++) {
    let post;
    try {
      post = await discord(env, `/channels/${job.pending[0]}`);
      if (
        post.parent_id === forum.id &&
        (await feature.sync(wrapPost(env, post, forum, botId), false, true))
      ) {
        job.created++;
      }
    } catch (error) {
      if (
        retry(
          job,
          'attempts',
          error,
          !post && [403, 404].includes(error.status),
        )
      )
        return;
    }
    job.checked++;
    job.pending.shift();
    job.attempts = 0;
  }
  if (!job.pending.length && job.phase === 'done') advanceFeature(job);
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
  await processFeature(env, job, feature, botId, budget);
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
