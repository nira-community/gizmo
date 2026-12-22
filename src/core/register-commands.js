import {discord} from './discord-api.js';
import {REFRESH_COMMAND} from './refresh.js';
import {RESOURCE_COMMANDS} from '../features/resources/index.js';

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
  for (const command of [REFRESH_COMMAND, ...RESOURCE_COMMANDS]) {
    const path = `/applications/${application.id}/guilds/${guildId}/commands`;
    await discord(env, path, command);
    console.log(`Registered ${command.name} in server ${guildId}`);
  }
}
