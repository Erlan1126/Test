// Writes www/safety.js: the phone's copy of Coach's fixed safety answers, made from the server's own rules
// (server/lib/risk.ts, safety.ts and sources.ts). Never edit www/safety.js by hand.
// Run after any change to those three files:  node scripts/safety-rules.mjs   (tests/safety.test.mjs fails until you do)
import { readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { fileURLToPath } from "node:url";
const lib = new URL("../../server/lib/", import.meta.url);

// iOS 15.0 to 16.3 can't read lookbehind, "(?<!x)", and one such pattern would stop the whole app from opening.
// Each one is written another way here. A new kind stops this script, so it can't slip in.
const REWRITES = [
  ["(?<![a-z0-9])", String.raw`(?:\b|_)`],
  [String.raw`(?<![\d.,])`, String.raw`(?:^|[^\d.,])`],
  ["(?<![a-z])", "(?:^|[^a-z])"],
  [String.raw`.replace(/(?<=\d)[.,](?=\d{3}\b)/g, "")`, String.raw`.replace(/(\d)[.,](?=\d{3}\b)/g, "$1")`],
  [String.raw`.split(/(?<=[.!?;])\s+|\n+/)`, String.raw`.replace(/([.!?;])\s+/g, "$1\n").split(/\n+/)`],
];
export async function build() {
  let rules = stripTypeScriptTypes(readFileSync(new URL("risk.ts", lib), "utf8")).replace(/^export /gm, "");
  for (const [from, to] of REWRITES) rules = rules.replaceAll(from, to);
  if (/\(\?<[=!]/.test(rules)) throw new Error("risk.ts has a new kind of lookbehind. Add a rewrite for it: older iPhones can't read it.");
  const { CRISIS_REPLY, URGENT_REPLY, EATING_REPLY, DOSE_REFUSAL, ES_REPLY } = await import(new URL("safety.ts", lib));
  const { safetySources } = await import(new URL("sources.ts", lib));
  const kinds = ["crisis", "urgent", "eating", "dose"];
  const json = (o) => JSON.stringify(o, null, 1);
  return `// Made by scripts/safety-rules.mjs from the server's safety rules. Don't edit: change server/lib/risk.ts and run it again.
${rules.replace(/[ \t]+$/gm, "").trim()}

const EN = ${json({ crisis: CRISIS_REPLY, urgent: URGENT_REPLY, eating: EATING_REPLY, dose: DOSE_REFUSAL })};
const ES = ${json(ES_REPLY)};
const SOURCES = ${json(Object.fromEntries(kinds.map((k) => [k, safetySources(k)])))};
/** The fixed answer for a message that must never wait for the AI, or null. Decided on the phone: nothing is sent. */
export function safetyReply(message) {
  const safety = riskOf(message);
  return safety && { safety, reply: (writtenInSpanish(message) ? ES : EN)[safety], sources: SOURCES[safety] };
}
`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL("../www/safety.js", import.meta.url), await build());
  console.log("www/safety.js written");
}
