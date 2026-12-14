// Builds the app's Meta lead import code into sync/sync-helper.gs (between the @@IDS-META-MERGE markers).
// Run from v2-src: node helper/build.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const js = execFileSync('node_modules/.bin/esbuild', ['helper/meta-merge.ts', '--bundle', '--format=iife', '--global-name=IDSMeta', '--platform=neutral', '--target=es2019', '--alias:react=./helper/react-stub.ts', '--minify', '--log-level=error']).toString().trim();
const gs = '../sync/sync-helper.gs'; const s = readFileSync(gs, 'utf8');
const a = '// @@IDS-META-MERGE-START\n', b = '// @@IDS-META-MERGE-END';
const i = s.indexOf(a), j = s.indexOf(b);
if (i < 0 || j < i) throw new Error('markers not found in sync-helper.gs');
writeFileSync(gs, s.slice(0, i + a.length) + js + '\n' + s.slice(j));
console.log('sync-helper.gs: Meta import code', js.length, 'bytes');
