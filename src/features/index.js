import { preview } from "./preview/index.js";
import { ricelands } from "./ricelands/index.js";

export const features = [preview, ricelands].filter(
  (feature) => feature.forumId,
);

export function tagsOf(thread) {
  return [...(thread.appliedTags || [])].sort().join();
}

export function pendingThreadId(feature, pr, repoName) {
  if (
    pr.head.repo?.full_name !== repoName ||
    !pr.head.ref.startsWith(feature.branchPrefix)
  ) {
    return null;
  }
  const id = pr.head.ref.slice(feature.branchPrefix.length);
  return /^\d+$/.test(id) ? id : null;
}
