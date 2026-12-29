import {Events, MessageFlags, Routes} from 'discord.js';
import {config} from './config.js';
import {listPulls} from './github.js';
import {features, pendingThreadId, tagsOf} from '../features/index.js';
import {REFRESH_COMMAND, selectedFeatures} from './refresh.js';
import {RESOURCE_COMMANDS} from '../features/resources/index.js';
import {registerResourceGateway} from '../features/resources/gateway.js';

const SWEEP_INTERVAL_MS = 5 * 60_000;

async function forumThreads(forum, archives) {
  const {threads: active} = await forum.threads.fetchActive();
  const threads = new Map(active);
  if (!archives) return threads;

  let before;
  do {
    const page = await forum.threads.fetchArchived({
      type: 'public',
      limit: 100,
      before,
    });
    for (const [id, thread] of page.threads) threads.set(id, thread);
    const next = page.threads.last()?.archivedAt;
    if (!page.hasMore || !next || next.getTime() === before?.getTime()) break;
    before = next;
  } while (archives === 'all');
  return threads;
}

export function registerFeatures(client) {
  registerResourceGateway(client);
  const byForum = new Map(
    features.map((feature) => [feature.forumId, feature]),
  );
  let queue = Promise.resolve();
  let sweeping = false;
  let refreshing = false;

  function enqueue(thread, tagsChanged = false, addOnly = false) {
    const feature = byForum.get(thread.parentId);
    if (!feature) {
      return;
    }
    const task = queue.then(() => feature.sync(thread, tagsChanged, addOnly));
    queue = task.catch((error) => {
      console.error(feature.name, thread.id, error.message);
    });
    return task;
  }

  client.on(Events.ThreadCreate, (thread) => {
    if (byForum.has(thread.parentId)) {
      setTimeout(() => enqueue(thread), 3000);
    }
  });
  client.on(Events.ThreadUpdate, (before, thread) => {
    const tagsChanged = tagsOf(before) !== tagsOf(thread);
    if (tagsChanged || before.name !== thread.name) {
      enqueue(thread, tagsChanged);
    }
  });
  client.on(Events.MessageUpdate, (_, message) => {
    if (message.id === message.channelId && message.channel?.isThread()) {
      enqueue(message.channel);
    }
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (
      !interaction.isChatInputCommand() ||
      interaction.commandName !== REFRESH_COMMAND.name
    ) {
      return;
    }
    if (
      !interaction.inGuild() ||
      interaction.user.id !== interaction.guild?.ownerId
    ) {
      await interaction
        .reply({
          content: 'Only the server owner can use /refresh.',
          flags: MessageFlags.Ephemeral,
        })
        .catch((error) => console.error('refresh reply:', error.message));
      return;
    }
    if (refreshing) {
      await interaction
        .reply({
          content: 'A refresh is already running.',
          flags: MessageFlags.Ephemeral,
        })
        .catch((error) => console.error('refresh reply:', error.message));
      return;
    }
    refreshing = true;
    try {
      await interaction.deferReply({flags: MessageFlags.Ephemeral});
      const choice = interaction.options.getString('feature', true);
      const targets = selectedFeatures(features, choice);
      let checked = 0;
      let created = 0;
      let failed = 0;
      for (const feature of targets) {
        const forum = await client.channels.fetch(feature.forumId);
        if (forum.guildId !== interaction.guildId) {
          continue;
        }
        const threads = await forumThreads(forum, 'all');
        for (const thread of threads.values()) {
          checked++;
          try {
            if (await enqueue(thread, false, true)) {
              created++;
            }
          } catch {
            failed++;
          }
        }
      }
      await interaction.editReply(
        `Refresh finished: ${checked} posts checked, ` +
          `${created} pull requests created, ${failed} errors.`,
      );
    } catch (error) {
      console.error('refresh:', error.message);
      if (interaction.deferred) {
        await interaction
          .editReply('Refresh failed. Check the bot logs.')
          .catch(() => {});
      }
    } finally {
      refreshing = false;
    }
  });

  async function sweep() {
    if (sweeping) {
      return;
    }
    sweeping = true;
    try {
      const pulls = await listPulls({state: 'open', base: config.baseBranch});
      for (const feature of features) {
        try {
          const forum = await client.channels.fetch(feature.forumId);
          const threads = await forumThreads(
            forum,
            feature.includeArchived ? 'recent' : null,
          );
          for (const pr of pulls) {
            const id = pendingThreadId(feature, pr, config.repo);
            if (id && !threads.has(id)) {
              const thread = await client.channels.fetch(id).catch(() => null);
              if (thread?.isThread()) {
                threads.set(id, thread);
              }
            }
          }
          for (const thread of threads.values()) {
            enqueue(thread);
          }
        } catch (error) {
          console.error(feature.name, 'sweep:', error.message);
        }
      }
      await queue;
    } catch (error) {
      console.error('sweep:', error.message);
    } finally {
      sweeping = false;
    }
  }

  client.once(Events.ClientReady, () => {
    const register = async () => {
      const guilds = new Set();
      for (const feature of features) {
        const forum = await client.channels.fetch(feature.forumId);
        guilds.add(forum.guildId);
      }
      for (const id of guilds) {
        await client.rest.post(
          Routes.applicationGuildCommands(client.user.id, id),
          {body: REFRESH_COMMAND},
        );
      }
      for (const id of client.guilds.cache.keys()) {
        for (const command of RESOURCE_COMMANDS) {
          await client.rest.post(
            Routes.applicationGuildCommands(client.user.id, id),
            {body: command},
          );
        }
      }
    };
    register().catch((error) =>
      console.error('command registration:', error.message),
    );
    sweep();
    setInterval(sweep, SWEEP_INTERVAL_MS);
  });
}
