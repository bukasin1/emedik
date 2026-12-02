#!/usr/bin/env node
/* global process, console */
// Renames the app everywhere in one step.
//   pnpm rebrand <slug> "<Display Name>"      e.g. pnpm rebrand medikal "Medikal"
// Code reads the name from packages/shared/src/brand.json. This script updates that file
// plus the config and docs that cannot import it (README, CI, Docker, Render, env example).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const brandFile = path.join(root, 'packages/shared/src/brand.json');
const TEXT_FILES = [
  'README.md',
  'package.json',
  'render.yaml',
  'docker-compose.yml',
  'Dockerfile',
  '.github/workflows/ci.yml',
  'apps/api/.env.example',
];

const [slug, name] = process.argv.slice(2);
if (!slug || !/^[a-z][a-z0-9]*$/.test(slug)) {
  console.error('Usage: pnpm rebrand <slug> "<Display Name>"  (slug: lowercase letters/digits)');
  process.exit(1);
}
const brand = JSON.parse(fs.readFileSync(brandFile, 'utf8'));
const next = { ...brand, slug, name: name ?? slug[0].toUpperCase() + slug.slice(1) };

// Whole-word matches only; a leading "-" is skipped so links like "week8-eMedik" stay intact.
const word = (s) =>
  new RegExp(`(?<![A-Za-z0-9-])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9])`, 'g');
const changed = [];
for (const rel of TEXT_FILES) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) continue;
  const before = fs.readFileSync(file, 'utf8');
  const after = before.replace(word(brand.name), next.name).replace(word(brand.slug), next.slug);
  if (after !== before) {
    fs.writeFileSync(file, after);
    changed.push(rel);
  }
}
fs.writeFileSync(brandFile, `${JSON.stringify(next, null, 2)}\n`);
changed.unshift('packages/shared/src/brand.json');

console.log(`Renamed ${brand.name} (${brand.slug}) to ${next.name} (${next.slug}). Updated:`);
for (const rel of changed) console.log(`  ${rel}`);
console.log(
  '\nAlso: rename the GitHub repo and Render service, update DATABASE_URL in apps/api/.env' +
    ' (or create the new database), and regenerate docs/screenshots.',
);
