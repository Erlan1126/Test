#!/usr/bin/env node
// Checks the team system docs so the lessons loop can't quietly rot.
//   - every playbook has SKILL.md with front matter whose name matches its folder and a description
//   - every lessons table row has a unique ID, a real change ("noted"/"tbd" don't count),
//     a Held value (number or "3+") and a known status
//   - KNOWLEDGE.md IDs are unique
//   - relative links in docs/teams and docs/playbooks point to files that exist
// Usage: node scripts/teams/check-docs.mjs   (exit 1 on any problem)
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';

const root = resolve(dirname(new URL(import.meta.url).pathname), '..', '..');
const problems = [];
const fail = (file, msg) => problems.push(`${file.replace(root + '/', '')}: ${msg}`);
const read = (p) => readFileSync(p, 'utf8');

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.md') ? [p] : [];
  });
}

// 1. Playbooks
const pbDir = join(root, 'docs/playbooks');
for (const name of readdirSync(pbDir)) {
  const dir = join(pbDir, name);
  if (!statSync(dir).isDirectory()) continue;
  const skill = join(dir, 'SKILL.md');
  if (!existsSync(skill)) { fail(dir, 'missing SKILL.md'); continue; }
  const m = read(skill).match(/^---\n([\s\S]*?)\n---/);
  if (!m) { fail(skill, 'missing front matter'); continue; }
  const fm = Object.fromEntries(m[1].split('\n').map((l) => l.split(/:\s(.+)/).slice(0, 2)));
  if (fm.name !== name) fail(skill, `front matter name "${fm.name}" should be "${name}"`);
  if (!fm.description || fm.description.length < 20) fail(skill, 'description missing or too short');
  if (fm.description && fm.description.length > 1024) fail(skill, 'description over 1024 characters');
  if (read(skill).split('\n').length > 500) fail(skill, 'over 500 lines; move detail to a reference file');
}

// 2. Lessons tables
const STATUSES = new Set(['active', 'promote next', 'promoted', 'retired']);
const lessonFiles = [
  ...walk(join(root, 'docs/teams/lessons')),
  join(root, 'docs/sately/LESSONS.md'),
].filter(existsSync);
for (const file of lessonFiles) {
  const seen = new Set();
  for (const line of read(file).split('\n')) {
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    if (cells.length < 7 || !/^[A-Z]{1,3}\d+$/.test(cells[0])) continue;
    const [id, , , what, change, held, status] = cells;
    if (seen.has(id)) fail(file, `duplicate lesson ID ${id}`);
    seen.add(id);
    if (!what) fail(file, `${id}: "What happened" is empty`);
    if (!change || /^(noted|tbd|todo|-)\.?$/i.test(change)) fail(file, `${id}: needs a real change (a test, rule, script or decision)`);
    if (!/^(\d+|3\+)$/.test(held)) fail(file, `${id}: Held must be a number or 3+, got "${held}"`);
    const st = status.replace(/\s*\(.*\)$/, '');
    if (!STATUSES.has(st)) fail(file, `${id}: unknown status "${status}"`);
  }
}

// 3. Knowledge IDs
const kFile = join(root, 'docs/teams/KNOWLEDGE.md');
if (existsSync(kFile)) {
  const seen = new Set();
  for (const line of read(kFile).split('\n')) {
    const id = line.match(/^\|\s*(K\d+)\s*\|/)?.[1];
    if (!id) continue;
    if (seen.has(id)) fail(kFile, `duplicate ID ${id}`);
    seen.add(id);
  }
}

// 4. Relative links
for (const file of [...walk(join(root, 'docs/teams')), ...walk(pbDir)]) {
  for (const [, target] of read(file).matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(https?:|mailto:|#)/.test(target)) continue;
    const path = resolve(dirname(file), target.split('#')[0]);
    if (!existsSync(path)) fail(file, `broken link ${target}`);
  }
}

if (problems.length) {
  console.error(`Team docs check: ${problems.length} problem(s)\n- ` + problems.join('\n- '));
  process.exit(1);
}
console.log(`Team docs check: OK (${lessonFiles.length} lessons file(s), playbooks and links checked)`);
