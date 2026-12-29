import {state} from './local-store.js';
import {notebookQueue} from './queue.js';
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

export function registerResourceGateway(client) {
  const enqueue = notebookQueue();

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
      const result = await enqueue(
        interaction.guildId,
        interaction.user.id,
        async () => {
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
        },
      );
      await interaction.editReply({
        ...result,
        allowedMentions: {parse: []},
      });
    } catch (error) {
      console.error('Resource command:', error.name);
      if (interaction.deferred) {
        await interaction
          .editReply('Could not update your notebook. Try again.')
          .catch(() => {});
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
      const result = await enqueue(message.guildId, message.author.id, () =>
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
