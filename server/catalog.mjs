import { readFileSync } from "node:fs";

// Generated from the installed SDP packs and the same NKAS roster used by /inventory.
export const catalog = JSON.parse(
  readFileSync(new URL("../data/catalog.json", import.meta.url), "utf8"),
);
