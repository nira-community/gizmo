import { config } from "../../core/config.js";
import { sync } from "./sync.js";

export const ricelands = {
  name: "ricelands",
  forumId: config.ricelandsForumId,
  branchPrefix: "ricelands/",
  includeArchived: true,
  sync,
};
