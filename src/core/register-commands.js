import {discord} from './discord-api.js';
import {REFRESH_COMMAND} from './refresh.js';

const env = process.env;
const application = await discord(env, '/oauth2/applications/@me');
const forumIds = [env.FORUM_CHANNEL_ID, env.RICELANDS_FORUM_CHANNEL_ID]
    .filter(Boolean);
const guilds = new Set();
for (const id of forumIds) {
  const forum = await discord(env, `/channels/${id}`);
  guilds.add(forum.guild_id);
}
for (const guildId of guilds) {
  await discord(env, `/applications/${application.id}/guilds/${guildId}/commands`, REFRESH_COMMAND);
  console.log(`Registered /refresh in server ${guildId}`);
}
