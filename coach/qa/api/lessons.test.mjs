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
    assert.match(c[3], /^(QA fail|Slipped|Review|Design|Metric|Process|Audit)$/, `${c[1]}: unknown kind "${c[3]}"`);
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
