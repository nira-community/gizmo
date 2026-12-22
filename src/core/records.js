import {repo} from './github.js';

export const PROJECT_RECORDS = 'www/data/projects';
export const RICELANDS_RECORDS = 'www/data/ricelands';

export async function readFile(path, ref, optional = false) {
  try {
    const query = new URLSearchParams({ref});
    return await repo(`/contents/${path}?${query}`);
  } catch (error) {
    if (optional && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function readText(path, ref, optional = false) {
  const file = await readFile(path, ref, optional);
  if (!file) {
    return null;
  }
  if (file.encoding !== 'base64' || typeof file.content !== 'string') {
    throw new Error(`Could not read ${path}`);
  }
  return Buffer.from(file.content, 'base64').toString('utf8');
}

export async function readRecord(path, ref) {
  const source = await readText(path, ref, true);
  return source === null ? null : JSON.parse(source);
}

export function recordFile(path, record) {
  return {
    path,
    mode: '100644',
    type: 'blob',
    content: `${JSON.stringify(record, null, 2)}\n`,
  };
}

export async function branchHasRecords(files, ref) {
  for (const file of files) {
    if ((await readText(file.path, ref, true)) !== file.content) {
      return false;
    }
  }
  return true;
}
