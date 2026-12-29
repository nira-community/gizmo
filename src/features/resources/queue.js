import {notebookPrefix} from './index.js';

// Keep writes ordered within a notebook without blocking unrelated members.
export function notebookQueue() {
  const tails = new Map();
  return function enqueue(guild, user, task) {
    const key = notebookPrefix(guild, user);
    const previous = tails.get(key) ?? Promise.resolve();
    const result = previous.then(task);
    function release() {
      if (tails.get(key) === tail) tails.delete(key);
    }
    const tail = result.then(release, release);
    tails.set(key, tail);
    return result;
  };
}
