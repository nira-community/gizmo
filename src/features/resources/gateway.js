import {
  mkdir,
  readFile,
  writeFile,
  rename,
  readdir,
  unlink,
} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {Events, MessageFlags} from 'discord.js';
import {
  RESOURCE_COMMAND,
  SAVE_RESOURCE_COMMAND,
  handleResource,
  linksFromMessage,
  saveResources,
  isResourceMention,
  saveMentionedResources,
} from './index.js';

const directory = resolve('.resource-notebooks');
const fileFor = (key) => join(directory, encodeURIComponent(key) + '.json');
const state = {
  async get(key) {
    try {
      return JSON.parse(await readFile(fileFor(key), 'utf8')).value;
    } catch (error) {
      if (error.code === 'ENOENT') {
        return null;
      }
      throw error;
    }
  },
  async put(key, value) {
    await mkdir(directory, {recursive: true});
    const file = fileFor(key);
    const temporary = file + '.' + randomUUID() + '.tmp';
    try {
      await writeFile(temporary, JSON.stringify({value: JSON.parse(value)}));
      await rename(temporary, file);
    } catch (error) {
      // A failed write or rename must not leave temporary notebook files.
      await unlink(temporary).catch(() => {});
      throw error;
    }
  },
  async delete(key) {
    await unlink(fileFor(key)).catch((error) => {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    });
  },
  async list({prefix}) {
    const files = await readdir(directory).catch((error) => {
      if (error.code === 'ENOENT') {
        return [];
      }
      throw error;
    });
    const keys = [];
    for (const file of files) {
      if (!file.endsWith('.json')) {
        continue;
      }
      const name = decodeURIComponent(file.slice(0, -5));
      if (!name.startsWith(prefix)) {
        continue;
      }
      keys.push({name});
    }
    return {keys, list_complete: true};
  },
};

export function registerResourceGateway(client) {
  let queue = Promise.resolve();
  function enqueue(task) {
    const result = queue.then(task);
    queue = result.catch((error) =>
      console.error('Resource notebook:', error.name),
    );
    return result;
  }

  client.on(Events.InteractionCreate, async (interaction) => {
    const slash =
      interaction.isChatInputCommand() &&
      interaction.commandName === RESOURCE_COMMAND.name;
    const message =
      interaction.isMessageContextMenuCommand() &&
      interaction.commandName === SAVE_RESOURCE_COMMAND.name;
    if (!interaction.inGuild() || (!slash && !message)) {
      return;
    }
    try {
      await interaction.deferReply({flags: MessageFlags.Ephemeral});
      const result = await enqueue(async () => {
        if (message) {
          return {
            content: await saveResources(
                state,
                interaction.guildId,
                interaction.user.id,
                linksFromMessage(interaction.targetMessage),
            ),
          };
        }
        const options = Object.fromEntries(
            interaction.options.data[0].options?.map(({name, value}) => [
              name,
              value,
            ]) || [],
        );
        return handleResource(
            state,
            interaction.guildId,
            interaction.user.id,
            interaction.options.getSubcommand(),
            options,
        );
      });
      await interaction.editReply({
        ...result,
        allowedMentions: {parse: []},
      });
    } catch (error) {
      console.error('Resource command:', error.name);
      if (interaction.deferred) {
        await interaction.editReply(
            'Could not update your notebook. Try again.',
        );
      }
    }
  });

  client.on(Events.MessageCreate, async (message) => {
    if (!message.inGuild() || message.author.bot) {
      return;
    }
    if (!isResourceMention(message, client.user.id)) {
      return;
    }
    try {
      const getReference = message.reference?.messageId
        ? () => message.fetchReference()
        : null;
      const result = await enqueue(() =>
        saveMentionedResources(
            state,
            message.guildId,
            message.author.id,
            message,
            getReference,
        ),
      );
      await message.reply({
        content: result,
        allowedMentions: {repliedUser: false, parse: []},
      });
    } catch (error) {
      console.error('Resource message:', error.name);
      await message
          .reply({
            content: 'Could not save the resource. Try using /resource add.',
            allowedMentions: {repliedUser: false, parse: []},
          })
          .catch(() => {});
    }
  });
}
