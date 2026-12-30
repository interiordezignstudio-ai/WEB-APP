import assert from 'node:assert/strict';
import {markDeleted, unmarkDeleted, dropDeleted} from '../src/lib/deleted';

(globalThis as any).window = {};
require('../../engine/ids-engine.js');
const E = (globalThis as any).window.IDSEngine;
const copy = (o: any) => JSON.parse(JSON.stringify(o));

const drive = {customEstimates: [{id: 'est_1', estimateNo: 'EST-2026-042'}], boqs: {c_1: {a: 1}, est_1: {estimateNo: 'EST-2026-042'}}};
// this device deletes est_1 (as deleteEstimate does)
const here: any = copy(drive); here.customEstimates = []; delete here.boqs.est_1; markDeleted(here, 'est_1');
const sync = (base: string, local: any, remote: any) => { const m = E.mergeCloudData(base, copy(local), copy(remote), false); dropDeleted(m); return m; };
const gone = (m: any, why: string) => { assert.equal(m.customEstimates.length, 0, why); assert.equal(m.boqs.est_1, undefined, why); assert.ok(m.boqs.c_1, why); };

gone(sync(JSON.stringify(drive), here, drive), 'normal sync');
gone(sync('', here, drive), 'this device lost its last-synced copy');
const edited = copy(drive); edited.boqs.est_1.estimateNo = 'EST-2026-042-V2';
gone(sync(JSON.stringify(drive), here, edited), 'another device changed it after the last sync');
// another device, which still has est_1 and lost its last-synced copy, syncs after this device uploaded
const uploaded = sync(JSON.stringify(drive), here, drive);
gone(sync('', drive, uploaded), 'other device without its last-synced copy');

// Undo / Restore: the estimate is kept again by sync
const back: any = copy(uploaded); back.customEstimates = copy(drive.customEstimates); back.boqs.est_1 = copy(drive.boqs.est_1); unmarkDeleted(back, 'est_1');
const m = sync(JSON.stringify(uploaded), back, uploaded);
assert.equal(m.customEstimates.length, 1); assert.ok(m.boqs.est_1);

// old marks are dropped after 90 days; one estimate is listed once
const d: any = {deletedEstimates: [{id: 'old', at: new Date(Date.now() - 91 * 86400000).toISOString()}, {id: 'x', at: new Date().toISOString()}]};
markDeleted(d, 'x'); assert.deepEqual(d.deletedEstimates.map((e: any) => e.id), ['x']);
console.log('Deleted estimates stay deleted through Google Drive sync checks passed');
