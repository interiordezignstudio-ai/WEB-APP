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

// the Web Push sender (helper/webpush.ts), between the @@IDS-PUSH markers
const push = execFileSync('node_modules/.bin/esbuild', ['helper/webpush.ts', '--bundle', '--format=iife', '--global-name=IDSPush', '--platform=neutral', '--target=es2020', '--minify', '--log-level=error']).toString().trim();
const s2 = readFileSync(gs, 'utf8'); const pa = '// @@IDS-PUSH-START\n', pb = '// @@IDS-PUSH-END';
const pi = s2.indexOf(pa), pj = s2.indexOf(pb);
if (pi < 0 || pj < pi) throw new Error('push markers not found in sync-helper.gs');
writeFileSync(gs, s2.slice(0, pi + pa.length) + push + '\n' + s2.slice(pj));
console.log('sync-helper.gs: Web Push code', push.length, 'bytes');
