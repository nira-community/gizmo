import {RICELANDS_RECORDS, readRecord, recordFile} from '../../core/records.js';

export function riceRecordPath(id) {
  if (!/^\d+$/.test(id)) {
    throw new Error('Invalid Ricelands post ID');
  }
  return `${RICELANDS_RECORDS}/${id}.json`;
}

export function riceFile(id, entry) {
  return recordFile(riceRecordPath(id), entry || {id, removed: true});
}

export async function riceEntry(ref, id) {
  const record = await readRecord(riceRecordPath(id), ref);
  return record && !record.removed ? record : null;
}
