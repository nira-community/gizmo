import {configureEnvironment} from '../src/core/config.js';
import {discord, wrapPost} from '../src/core/discord-api.js';
import {handleInteraction, runRefresh} from './refresh.mjs';
export {ResourceGateway} from './resource-gateway.mjs';

const POSTS_PER_RUN = 2;

function tagsOf(post) {
  return [...(post.applied_tags || [])].sort().join();
}

async function runFeature(env, feature, pulls, botId, budget, minute) {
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
  const all = [...posts.keys()].sort();
  const changed = all.filter(
      (id) => posts.get(id) && seen[id] !== tagsOf(posts.get(id)),
  );
  const selected = new Set();
  if (budget > 1 || minute % 2 === 0 || !changed.length) {
    selected.add(
        all[(budget === 1 ? Math.floor(minute / 2) : minute) % all.length],
    );
  }
  if (changed.length && selected.size < budget) {
    selected.add(changed[Math.floor(minute / 2) % changed.length]);
  }
  for (let offset = 0; selected.size < Math.min(budget, all.length); offset++) {
    selected.add(all[(minute + offset) % all.length]);
  }

  let dirty = false;
  for (const id of selected) {
    try {
      const post = posts.get(id) || (await discord(env, `/channels/${id}`));
      if (post.parent_id !== forum.id) {
        continue;
      }
      const tags = tagsOf(post);
      await feature.sync(
          wrapPost(env, post, forum, botId),
          Object.hasOwn(seen, id) && seen[id] !== tags,
      );
      if (seen[id] !== tags) {
        seen[id] = tags;
        dirty = true;
      }
    } catch (error) {
      console.error(feature.name, id, error.message);
    }
  }
  if (dirty) {
    await env.STATE.put(stateKey, JSON.stringify(seen));
  }
}

async function run(env) {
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
  const minute = Math.floor(Date.now() / 60_000);
  const budgets = new Map();
  for (let slot = 0; slot < POSTS_PER_RUN; slot++) {
    const feature = features[(minute * POSTS_PER_RUN + slot) % features.length];
    budgets.set(feature, (budgets.get(feature) || 0) + 1);
  }
  for (const [feature, budget] of budgets) {
    try {
      await runFeature(env, feature, pulls, me.id, budget, minute);
    } catch (error) {
      console.error(feature.name, error.message);
    }
  }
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
    await run(env);
  },
};
