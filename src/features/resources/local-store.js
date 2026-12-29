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

const directory = resolve('.resource-notebooks');
const fileFor = (key) => join(directory, encodeURIComponent(key) + '.json');
export const state = {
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
