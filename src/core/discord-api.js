const API_URL = 'https://discord.com/api/v10';

export async function discord(env, path, body) {
  const token = env.DISCORD_TOKEN?.trim();
  if (!token) {
    throw new Error('Missing DISCORD_TOKEN binding');
  }
  const response = await fetch(API_URL + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: `Bot ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'DiscordBot (https://github.com/nira-community, 1.0)',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const message =
      response.status === 401
        ? 'Discord rejected DISCORD_TOKEN (401). Check the deployed bot token.'
        : `Discord ${path}: ${response.status}`;
    throw Object.assign(new Error(message), {status: response.status});
  }
  return response.json();
}

/** Adapts a REST forum post to the interface used by discord.js features. */
export function wrapPost(env, post, forum, botId) {
  const path = `/channels/${post.id}/messages`;
  return {
    id: post.id,
    name: post.name,
    guildId: forum.guild_id,
    parentId: post.parent_id,
    appliedTags: post.applied_tags || [],
    archived: post.thread_metadata?.archived,
    locked: post.thread_metadata?.locked,
    parent: {availableTags: forum.available_tags},
    client: {user: {id: botId}},
    messages: {fetch: () => discord(env, `${path}?limit=50`)},
    fetchStarterMessage: () => discord(env, `${path}/${post.id}`),
    send: ({content, flags, allowedMentions}) =>
      discord(env, path, {
        content,
        flags,
        allowed_mentions: allowedMentions,
      }),
  };
}
