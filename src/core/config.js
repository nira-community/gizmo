import { readFileSync } from "node:fs";

let environment = process.env;

export function configureEnvironment(bindings) {
  environment = bindings;
}

function required(name) {
  const value = environment[name];
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
}

export const config = {
  get discordToken() {
    return required("DISCORD_TOKEN");
  },
  get appId() {
    return required("GITHUB_APP_ID");
  },
  get appKey() {
    return (
      environment.GITHUB_APP_KEY ||
      readFileSync(required("GITHUB_APP_KEY_FILE"), "utf8")
    );
  },
  get forumId() {
    return required("FORUM_CHANNEL_ID");
  },
  get ricelandsForumId() {
    return environment.RICELANDS_FORUM_CHANNEL_ID || "";
  },
  get ricelandsRequirePreviewTag() {
    return environment.RICELANDS_REQUIRE_PREVIEW_TAG !== "false";
  },
  get repo() {
    return required("GITHUB_REPO");
  },
  get baseBranch() {
    return environment.BASE_BRANCH || "main";
  },
};
