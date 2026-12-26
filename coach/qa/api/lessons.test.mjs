// Lessons loop check (docs/sately/LESSONS.md). Every Sately release after 6.3 must say which
// lessons it applied, and the lessons file must stay well formed, so the teams actually learn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const lessons = readFileSync(root + 'docs/sately/LESSONS.md', 'utf8');
const releases = readFileSync(root + 'coach/app/RELEASES.md', 'utf8');

const rows = lessons.split('\n').filter((l) => /^\|\s*L\d+\s*\|/.test(l));
const ids = rows.map((l) => l.split('|')[1].trim());

test('LESSONS.md: ids are unique and every lesson says what changed', () => {
  assert.ok(rows.length > 0, 'no lessons found');
  assert.equal(new Set(ids).size, ids.length, `duplicate lesson ids: ${ids}`);
  for (const r of rows) {
    const c = r.split('|').map((s) => s.trim());
    // | ID | Date | Kind | What happened | What changed | Held | Status |
    assert.equal(c.length, 9, `lesson row needs 7 columns: ${r}`);
    assert.ok(c[5].length > 10, `${c[1]}: "What changed because of it" is empty`);
    assert.match(c[3], /^(QA fail|Slipped|Review|Design|Metric|Process|Audit|Direction|Growth)$/, `${c[1]}: unknown kind "${c[3]}"`);
    assert.match(c[6], /^\d+\+?$/, `${c[1]}: Held must be a number`);
  }
});

test('RELEASES.md: every release after 6.3 starts with "Lessons applied:"', () => {
  const sections = releases.split(/^## /m).slice(1);
  const cut = sections.findIndex((s) => s.startsWith('Sately 6.3 '));
  assert.ok(cut >= 0, 'Sately 6.3 entry not found');
  for (const s of sections.slice(0, cut)) {
    const title = s.split('\n')[0];
    const first = s.split('\n').slice(1).find((l) => l.trim());
    assert.match(first || '', /^Lessons applied:/, `${title}: first line must be "Lessons applied: L4, L9" or "Lessons applied: none new"`);
    const named = first.replace('Lessons applied:', '').match(/L\d+/g) || [];
    if (!named.length) assert.match(first, /none new/, `${title}: name lessons or say "none new"`);
    for (const id of named) assert.ok(ids.includes(id), `${title}: ${id} is not in docs/sately/LESSONS.md`);
  }
});

// ---- Release scoring (audit A1, Dec 14): Held must move at every QA PASS, and promotion must happen. ----
const scoring = (lessons.split(/^## Release scoring/m)[1] || '').split(/^## /m)[0];
const scoreRows = scoring.split('\n').filter((l) => /^\|\s*\d+(\.\d+)*\s*\|/.test(l)).map((l) => {
  const c = l.split('|').map((x) => x.trim());
  const list = (t) => (t.match(/L\d+/g) || []);
  return { release: c[1], pass: c[2], held: list(c[3]), reset: list(c[4]) };
});
const releaseOrder = releases.split(/^## /m).slice(1).map((sec) => {
  const m = sec.match(/^Sately (\d+(?:\.\d+)?) /); const first = sec.split('\n').slice(1).find((l) => l.trim()) || '';
  return m && { release: m[1], applied: first.startsWith('Lessons applied:') ? first.match(/L\d+/g) || [] : null };
}).filter(Boolean); // newest first

test('LESSONS.md: every QA-passed release since 6.4 has a scoring row (the newest may wait)', () => {
  assert.ok(scoreRows.length > 0, 'no "## Release scoring" table in docs/sately/LESSONS.md');
  const cut = releaseOrder.findIndex((r) => r.release === '6.4');
  assert.ok(cut >= 0, 'Sately 6.4 entry not found');
  const mustScore = releaseOrder.slice(1, cut + 1).map((r) => r.release);
  const scored = scoreRows.map((r) => r.release);
  for (const r of mustScore) assert.ok(scored.includes(r), `Sately ${r} passed QA but has no row in "Release scoring": add it with the PASS (audit A1)`);
  for (const row of scoreRows) {
    for (const id of [...row.held, ...row.reset]) assert.ok(ids.includes(id), `scoring ${row.release}: ${id} is not a lesson`);
    const i = releaseOrder.findIndex((r) => r.release === row.release);
    const older = releaseOrder.slice(i + 1).flatMap((r) => r.applied || []);
    const own = (releaseOrder[i]?.applied || []).filter((id) => !older.includes(id));
    for (const id of row.held) assert.ok(!own.includes(id), `scoring ${row.release}: ${id} was first applied in this release, so it starts counting in the next one`);
  }
});

test('LESSONS.md: Held equals the scored releases since the last reset, and 3+ is promoted', () => {
  const order = [...scoreRows].sort((a, b) => releaseOrder.findIndex((r) => r.release === b.release) - releaseOrder.findIndex((r) => r.release === a.release));
  for (const r of rows) {
    const c = r.split('|').map((s) => s.trim());
    const [id, held, status] = [c[1], c[6], c[7]];
    if (held.endsWith('+') || /^(replaced by|retired \(replaced by) L\d+/.test(status)) continue; // promoted before scoring, or folded into a newer lesson
    let n = 0;
    for (const row of order) { if (row.reset.includes(id)) n = 0; else if (row.held.includes(id)) n++; }
    assert.equal(Number(held), n, `${id}: Held says ${held} but "Release scoring" counts ${n}`);
    if (n >= 3) assert.match(status, /^promoted \((sately-release-gate|premium-design-rules)\)/, `${id} held ${n} releases: promote it to a playbook (audit A1)`);
  }
});
