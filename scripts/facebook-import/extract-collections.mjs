#!/usr/bin/env node
import {
  extractFacebookCandidates,
  groupCounts,
  writeJson,
} from "./common.mjs";

const candidates = await extractFacebookCandidates();
const counts = groupCounts(candidates);

await writeJson("data/facebook-import-cache/candidates.json", {
  generatedAt: new Date().toISOString(),
  counts,
  candidates,
});

console.log("Facebook export candidates:");
console.log(JSON.stringify(counts, null, 2));
console.log("Wrote data/facebook-import-cache/candidates.json");
