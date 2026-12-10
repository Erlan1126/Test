// The pacing model with a town identity (logic/identity.ts): the simulated player picks the
// direction at City Hall 3 and the specialties at City Hall 5 and 7, as soon as they're offered.
//   npx vite-node scripts/identity-sim.ts [identity|none] [spec5] [spec7] [days=5]
// Prints one line: the minute each City Hall level was reached, as JSON (index = level).
import { simulate } from "./pacing-model";
import { chooseIdentity, chooseSpec, identityDue, type IdentityId } from "../src/logic/identity";

const argv = (globalThis as { process?: { argv: string[] } }).process?.argv ?? [];
const id = (argv[2] ?? "none") as IdentityId | "none", s5 = argv[3] ?? "", s7 = argv[4] ?? "", days = Number(argv[5] ?? 5);
const r = simulate({
  days, quiet: true, snapEvery: 1,
  snap: (s, _min, now) => {
    if (id === "none") return;
    for (let due = identityDue(s); due; due = identityDue(s)) {
      if (due.kind === "dir") { if (chooseIdentity(s, id, now) !== "ok") break; }
      else if (!chooseSpec(s, due.slot, due.slot === 0 ? s5 : s7)) break;
    }
  },
});
console.log(JSON.stringify({ id, s5, s7, hall: r.hall.map(m => (m === undefined ? null : Math.round(m))) }));
