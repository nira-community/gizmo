import { Client, Events, GatewayIntentBits, Partials } from "discord.js";
import { config } from "./core/config.js";
import { registerFeatures } from "./core/discord.js";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Message, Partials.Channel],
});

client.once(Events.ClientReady, () => {
  console.log(`Logged in as ${client.user.tag}`);
});
registerFeatures(client);
await client.login(config.discordToken);
