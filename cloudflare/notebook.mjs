import {
  handleResource,
  listKeys,
  notebookPrefix,
  saveResources,
} from '../src/features/resources/index.js';

export async function notebookCommand(storage, legacy, payload) {
  const {guild, user, action, links, options} = payload;
  const state = await notebookState(storage, legacy, guild, user);
  if (action === 'save') {
    return {content: await saveResources(state, guild, user, links)};
  }
  const response = await handleResource(state, guild, user, action, options);
  if (action === 'clear' && options?.confirm === true) {
    // Also remove stale copies left by older versions of the bot.
    const keys = await listKeys(legacy, notebookPrefix(guild, user));
    await Promise.all(keys.map(({name}) => legacy.delete(name)));
  }
  return response;
}

export async function notebookState(storage, legacy, guild, user) {
  const prefix = notebookPrefix(guild, user);
  const marker = 'migrated:' + prefix;
  // Import once so removed resources cannot reappear from legacy storage.
  if (!(await storage.get(marker))) {
    const keys = await listKeys(legacy, prefix);
    for (const {name} of keys) {
      const resource = await legacy.get(name, 'json');
      if (resource) {
        await storage.put(name, resource);
      }
    }
    await storage.put(marker, true);
  }
  return {
    get: (key) => storage.get(key),
    put: (key, value) => storage.put(key, JSON.parse(value)),
    delete: async (key) => {
      if (await legacy.get(key, 'json')) {
        await legacy.delete(key);
      }
      await storage.delete(key);
    },
    list: async ({prefix}) => ({
      keys: Array.from(await storage.list({prefix}), ([name, value]) => ({
        name,
        value,
      })),
      list_complete: true,
    }),
  };
}
