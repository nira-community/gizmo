import {configureEnvironment} from '../src/core/config.js';
import {discord, wrapPost} from '../src/core/discord-api.js';
import {handleInteraction} from './interactions.mjs';
import {runRefresh} from './refresh.mjs';
export {ResourceGateway} from './resource-gateway.mjs';

// At most 480 scheduled runs (and KV job-list operations) per UTC day.
const SYNC_INTERVAL_MS = 3 * 60_000;
const POSTS_PER_RUN = 1;

function tagsOf(post) {
  return [...(post.applied_tags || [])].sort().join();
}

export function selectPost(posts, seen, turn) {
  const all = [...posts.keys()].sort();
  const changed = all.filter(
    (id) => posts.get(id) && seen[id] !== tagsOf(posts.get(id)),
  );
  if (!changed.length) {
    return all[turn % all.length];
  }
  // Alternate changed posts with a complete sweep, even when a feature is
  // only scheduled on every second cron tick.
  const index = Math.floor(turn / 2);
  if (turn % 2 === 1) {
    return changed[index % changed.length];
  }
  return all[index % all.length];
}

async function runFeature(env, feature, pulls, botId, turn) {
  const {pendingThreadId} = await import('../src/features/index.js');
  const forum = await discord(env, `/channels/${feature.forumId}`);
  const {threads} = await discord(
    env,
    `/guilds/${forum.guild_id}/threads/active`,
  );
  const posts = new Map(
    threads
      .filter((post) => post.parent_id === forum.id)
      .map((post) => [post.id, post]),
  );
  if (feature.includeArchived) {
    const path = `/channels/${forum.id}/threads/archived/public?limit=100`;
    const {threads: archived} = await discord(env, path);
    for (const post of archived) {
      posts.set(post.id, post);
    }
  }
  for (const pr of pulls) {
    const id = pendingThreadId(feature, pr, env.GITHUB_REPO);
    if (id && !posts.has(id)) {
      posts.set(id, null);
    }
  }
  if (!posts.size) {
    return;
  }

  const stateKey = feature.name === 'preview' ? 'tags' : `${feature.name}:tags`;
  const seen = (await env.STATE.get(stateKey, 'json')) || {};
  const id = selectPost(posts, seen, turn);
  const post = posts.get(id) || (await discord(env, `/channels/${id}`));
  if (post.parent_id !== forum.id) {
    return;
  }
  const tags = tagsOf(post);
  await feature.sync(
    wrapPost(env, post, forum, botId),
    Object.hasOwn(seen, id) && seen[id] !== tags,
  );
  if (seen[id] !== tags) {
    seen[id] = tags;
    await env.STATE.put(stateKey, JSON.stringify(seen));
  }
}

async function run(env, scheduledTime) {
  const {features} = await import('../src/features/index.js');
  const {listPulls} = await import('../src/core/github.js');
  if (!features.length) {
    return;
  }
  const me = await discord(env, '/users/@me');
  if (await runRefresh(env, features, me.id, POSTS_PER_RUN)) {
    return;
  }
  const pulls = await listPulls({
    state: 'open',
    base: env.BASE_BRANCH || 'main',
  });
  const tick = Math.floor(scheduledTime / SYNC_INTERVAL_MS);
  const feature = features[tick % features.length];
  await runFeature(
    env,
    feature,
    pulls,
    me.id,
    Math.floor(tick / features.length),
  );
}

export default {
  async fetch(request, env, ctx) {
    configureEnvironment(env);
    return handleInteraction(request, env, ctx);
  },
  async scheduled(event, env) {
    configureEnvironment(env);
    try {
      const gateway = env.RESOURCE_GATEWAY.get(
        env.RESOURCE_GATEWAY.idFromName('discord'),
      );
      const response = await gateway.fetch('https://gateway.internal/connect');
      if (!response.ok) {
        console.error('Resource gateway startup:', response.status);
      }
    } catch (error) {
      console.error('Resource gateway startup:', error.name);
    }
    await run(env, event.scheduledTime);
  },
};
