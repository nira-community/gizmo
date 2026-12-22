import {createHash} from 'node:crypto';
import {PROJECT_RECORDS, readRecord, recordFile} from '../../core/records.js';
import {norm} from './list.js';

export function projectRecordPath(url) {
  const hash = createHash('sha256').update(norm(url)).digest('hex');
  return `${PROJECT_RECORDS}/${hash}.json`;
}

export function projectFile(url, active, threadId) {
  const record = {url, active};
  if (active && threadId) {
    const timestamp = Number((BigInt(threadId) >> 22n) + 1420070400000n);
    record.createdAt = new Date(timestamp).toISOString();
  }
  return recordFile(projectRecordPath(url), record);
}

export async function projectExists(ref, url) {
  const record = await readRecord(projectRecordPath(url), ref);
  return record?.active === true;
}
