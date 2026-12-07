#!/usr/bin/env node
// Builds an East Bay ARI page with the unchanged page builder.
// proposals/_template/build.mjs reads its standings from ari/_tools/release.mjs (San Francisco) and its page data from
// _private/<page path>/prospect.json. For an East Bay page this script stages a copy of the builder and its template in a
// temporary folder, puts ari/_tools/east-bay-release.mjs there as release.mjs, puts the page data there as prospect.json,
// runs the builder, and copies the finished index.html back. No shared file is edited.
// Usage: node ari/_tools/build-east-bay.mjs ari/otis-white-jr
//   page data: _private/ari/<slug>/page.json (the downloaded prospect record stays at _private/ari/<slug>/prospect.json)
import { mkdtempSync, mkdirSync, copyFileSync, rmSync, existsSync, realpathSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = resolve(process.argv[2] || '');
const page = relative(root, dir);
if (!page.startsWith('ari/') || page.includes('..')) throw new Error('usage: node ari/_tools/build-east-bay.mjs ari/<slug>');
const data = join(root, '_private', page, 'page.json');
if (!existsSync(data)) throw new Error(`no page data at ${relative(root, data)}`);

const tmp = realpathSync(mkdtempSync(join(tmpdir(), 'ari-east-bay-'))); // real path: the builder compares it with its own resolved location
const put = (from, to) => { mkdirSync(dirname(join(tmp, to)), { recursive: true }); copyFileSync(from, join(tmp, to)); };
try {
  put(join(root, 'proposals/_template/build.mjs'), 'proposals/_template/build.mjs');
  put(join(root, 'proposals/_template/template.html'), 'proposals/_template/template.html');
  put(join(root, 'ari/_tools/east-bay-release.mjs'), 'ari/_tools/release.mjs');
  put(join(root, 'ari/_data/east-bay.json'), 'ari/_data/east-bay.json');
  put(data, join('_private', page, 'prospect.json'));
  mkdirSync(join(tmp, page), { recursive: true });
  execFileSync(process.execPath, [join(tmp, 'proposals/_template/build.mjs'), join(tmp, page)], { stdio: 'inherit' });
  mkdirSync(dir, { recursive: true });
  copyFileSync(join(tmp, page, 'index.html'), join(dir, 'index.html'));
  console.log(`copied to ${relative(root, join(dir, 'index.html'))}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
