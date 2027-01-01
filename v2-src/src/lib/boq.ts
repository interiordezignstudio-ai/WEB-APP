/* eslint-disable @typescript-eslint/no-explicit-any */
// BOQ builder — the 3-option estimate (A, B & C). Same data, sync rules and maths as the studio app
// (index.html, "3-VERSION ESTIMATE & BOQ BUILDER"). If something changes there, change it here too.
import { saveStudio, toast, uid } from './save';
import { getDateOffset } from './tasks';
import { scoped } from './access';
import { markDeleted, unmarkDeleted } from './deleted';
import { catalog, catChange, catSeg, catInSeg, tierMult, tierRate, tierSpecs, CATALOG_CATEGORIES, childItems, isParent, kidQty, withFactor } from './catalog';

export const BOQ_UNITS = ['sq ft', 'cu ft', 'rft', 'nos', 'trips', 'lump sum'];
export const KEYS = ['A', 'B', 'C'] as const;
const TIER_DEFAULTS: Record<string, any> = {
  A: { name: 'Essential', title: 'Option A: Essential Laminate', scope: 'Essential 1mm Matte Laminate & BWP Marine Ply Package' },
  B: { name: 'Premium', title: 'Option B: Premium PU & Acrylic', scope: 'Premium High-Gloss Acrylic Kitchen & Matte PU Finish Package' },
  C: { name: 'Luxury', title: 'Option C: Luxury Veneer & Custom', scope: 'Bespoke Natural Veneer, Brass Inlay & Architectural Lighting Package' },
};
export const tierCfg = (state: any, k: string) => Object.assign({}, TIER_DEFAULTS[k], (((state.studioProfile || {}).tiers || {})[k]) || {});
export const boqSeg = (boq: any) => (boq && boq.segment === 'commercial' ? 'commercial' : 'residential');
export const SCOPE_TAGS: [string, string][] = [['Turnkey 3BHK Interior', '+ Turnkey Interior'], ['PU & Veneer Finishes', '+ PU Finish Shutters'], ['Modular Kitchen & Wardrobes', '+ Modular Kitchen'], ['False Ceiling & POP', '+ False Ceiling & POP'], ['Electrical & Lighting', '+ Electrical & Lighting']];

// ---- estimates ----
export function estRecords(state: any, staff: any) {
  const cl = scoped(state, staff).clients; const boqs = state.boqs || {};
  return [
    ...cl.map((c: any) => ({ id: c.id, label: `${c.name} (${c.scope})` })),
    ...cl.filter((c: any) => c.finalBoqId && boqs[c.finalBoqId]).map((c: any) => ({ id: c.finalBoqId, label: `FINAL — ${c.name}` })),
    ...cl.flatMap((c: any) => Object.entries(boqs).filter(([, b]: [string, any]) => b && b.ongoingType && b.clientId === c.id).map(([id, b]: [string, any]) => ({ id, label: `${b.ongoingType === 'extra' ? 'ADDITIONAL WORK' : 'RUNNING'} — ${c.name}` }))),
    ...(state.customEstimates || []).map((e: any) => ({ id: e.id, label: `${e.estimateNo || 'EST'} — ${e.clientName || 'Draft Estimate'}` })),
  ];
}
export const recordLabel = (state: any, r: any) => { const b = (state.boqs || {})[r.id]; return b && b.clientName ? `${b.ongoingType === 'extra' ? '＋ EXTRA · ' : b.ongoingType === 'running' ? '↻ RUNNING · ' : b.isFinal ? '★ FINAL · ' : ''}${b.estimateNo || 'EST'} • ${b.clientName}` : r.label; };
const blankVer = (state: any, k: string, client: any) => ({ title: tierCfg(state, k).title, scopeOfWork: client ? `${client.scope} — ${tierCfg(state, k).scope}` : tierCfg(state, k).scope, includeGst: true, rooms: [{ name: 'Living Room', items: [] as any[] }] });
const nextEstNo = (data: any) => `EST-2026-${String(Object.keys(data.boqs || {}).length + 41).padStart(3, '0')}`;
/** The studio app's ensureBoqForClient: creates the estimate (or upgrades a very old one) inside `data`. */
export function ensureBoq(data: any, id: string) {
  if (!data.boqs || typeof data.boqs !== 'object') data.boqs = {};
  if (!data.boqs[id]) {
    const client = (data.clients || []).find((c: any) => c.id === id);
    data.boqs[id] = { estimateNo: nextEstNo(data), estimateDate: getDateOffset(0), validUntil: getDateOffset(15), clientName: client ? client.name : '', clientContact: client ? client.phone : '', siteAddress: client ? client.address : 'Baner, Pune', activeVersion: 'A', approvedVersion: '',
      versions: { A: blankVer(data, 'A', client), B: blankVer(data, 'B', client), C: blankVer(data, 'C', client) } };
  }
  const boq = data.boqs[id];
  if (!boq.versions) {
    const legacyRooms = boq.rooms || [{ name: 'Living Room', items: [] }]; const legacyScope = boq.scopeOfWork || 'Turnkey Interior Works'; const legacyGst = boq.includeGst !== undefined ? boq.includeGst : true;
    boq.activeVersion = 'A'; boq.approvedVersion = '';
    boq.versions = { A: { title: 'Option A: Essential Laminate', scopeOfWork: legacyScope, includeGst: legacyGst, rooms: JSON.parse(JSON.stringify(legacyRooms)) }, B: { title: 'Option B: Premium PU & Acrylic', scopeOfWork: legacyScope, includeGst: legacyGst, rooms: [{ name: 'Living Room', items: [] }] }, C: { title: 'Option C: Luxury Veneer & Custom', scopeOfWork: legacyScope, includeGst: legacyGst, rooms: [{ name: 'Living Room', items: [] }] } };
  }
  fillOptions(boq);
  migrateKids(boq);
  return boq;
}
/** An estimate saved with an option, its rooms or its items missing (or not a list) gets them filled in, so it opens
 *  instead of stopping the screen. Only adds what is missing — nothing that is there is changed or removed. A missing
 *  option starts as a copy of Option A's rooms, as when a one-option estimate from the older app is upgraded. */
function fillOptions(boq: any) {
  if (!boq.versions || typeof boq.versions !== 'object' || Array.isArray(boq.versions)) return;
  const fixRooms = (v: any) => {
    if (!Array.isArray(v.rooms)) v.rooms = [];
    v.rooms = v.rooms.map((r: any) => (r && typeof r === 'object' ? r : { name: String(r ?? 'Room') }));
    v.rooms.forEach((r: any) => { if (!Array.isArray(r.items)) r.items = []; r.items = r.items.filter((it: any) => it && typeof it === 'object'); if (r.name == null) r.name = 'Room'; });
  };
  KEYS.forEach(k => { const v = boq.versions[k]; if (v && typeof v === 'object' && !Array.isArray(v)) fixRooms(v); });
  const src = KEYS.map(k => boq.versions[k]).find((v: any) => v && typeof v === 'object' && !Array.isArray(v) && v.rooms.length) || { rooms: [{ name: 'Living Room', items: [] }] };
  KEYS.forEach(k => {
    const v = boq.versions[k];
    if (!v || typeof v !== 'object' || Array.isArray(v)) boq.versions[k] = { title: `Option ${k}`, scopeOfWork: src.scopeOfWork || '', includeGst: src.includeGst !== undefined ? src.includeGst : true, rooms: JSON.parse(JSON.stringify(src.rooms)) };
  });
}
/** Parent lines saved with their children inside them ("kids", 1 set at the children's total) become a parent line
 *  with its own calculation followed by the children as their own lines. The room total stays the same: the parent's
 *  own rate starts at 0, the children keep their amounts. */
export function migrateKids(boq: any) {
  Object.values(boq.versions || {}).forEach((v: any) => (v.rooms || []).forEach((room: any) => {
    if (!(room.items || []).some((it: any) => Array.isArray(it.kids))) return;
    room.items = room.items.flatMap((it: any) => {
      if (!Array.isArray(it.kids)) return [it];
      const id = it.id || uid('bi'); const unit = 'sq ft'; const len = Number(it.len) || 0, ht = Number(it.ht) || 0;
      const par = { ...it, id, unit, qty: kidQty(unit, len, ht, 1), rate: 0, materialRate: 0, labourRate: 0 }; delete par.kids;
      const kids = it.kids.map((kd: any) => ({ id: uid('bi'), code: kd.code || '', cid: kd.cid || '', kidOf: id, desc: kd.name || '', specs: kd.specs || '', len: Number(kd.len) || 0, ht: Number(kd.ht) || 0, qty: Number(kd.qty) || 0, unit: kd.unit || 'sq ft', rate: Number(kd.rate) || 0, materialRate: Number(kd.mat) || 0, labourRate: Number(kd.lab) || 0 }));
      return [par, ...kids];
    });
  }));
}
/** Does any option of this estimate still hold parent lines in the old form? */
export const needsKidMigration = (boq: any) => Object.values((boq && boq.versions) || {}).some((v: any) => (v.rooms || []).some((r: any) => (r.items || []).some((it: any) => Array.isArray(it.kids))));
export const runKidMigration = (id: string) => boqChange(id, () => {}, false);
export const activeKey = (boq: any) => (['A', 'B', 'C'].includes(boq.activeVersion) ? boq.activeVersion : 'A');
/** Which estimate is open and its data, for showing — writes nothing. */
export function boqView(state: any, staff: any, search: string) {
  const all = estRecords(state, staff); const q = search.trim().toLowerCase();
  const matched = all.filter(r => { if (!q) return true; const b = (state.boqs || {})[r.id]; return [r.label, b?.clientName, b?.estimateNo, b?.siteAddress, b?.clientContact].filter(Boolean).join(' ').toLowerCase().includes(q); });
  const records = matched.length ? matched : all;
  let id = state.activeBoqClientId;
  if (q && matched.length && !matched.some(r => r.id === id)) id = matched[0].id;
  else if (!records.some(r => r.id === id) && records.length) id = records[0].id;
  const copy = { boqs: { ...(state.boqs || {}) }, clients: state.clients, studioProfile: state.studioProfile } as any;
  if (id && copy.boqs[id]) copy.boqs[id] = JSON.parse(JSON.stringify(copy.boqs[id]));
  const boq = id ? ensureBoq(copy, id) : null;
  if (boq) { boq.activeVersion = activeKey(boq); KEYS.forEach(k => grpNormalize(boq.versions[k])); }
  return { all, matched, records, id, boq };
}

// ---- maths ----
export function itemMatLab(it: any) {
  const qty = Number(it.qty) || 0, rate = Number(it.rate) || 0;
  if (it.labourOnly) return { matTotal: 0, labTotal: qty * rate, matRate: 0, labRate: rate };
  const hasSplit = (Number(it.materialRate) || 0) > 0 || (Number(it.labourRate) || 0) > 0;
  const matRate = hasSplit ? (Number(it.materialRate) || 0) : Math.round(rate * 0.68);
  const labRate = hasSplit ? (Number(it.labourRate) || 0) : Math.max(0, rate - matRate);
  return { matTotal: qty * matRate, labTotal: qty * labRate, matRate, labRate };
}
export type RoomRateView = 'default' | 'combined' | 'split' | 'split-pdf';
export function roomShowsSplit(room: any, defaultSplit: boolean): boolean {
  if (room.rateView === 'combined') return false;
  return room.rateView === 'split' || room.rateView === 'split-pdf' || defaultSplit;
}
export const roomPrintsSplit = (room: any) => room.rateView === 'split-pdf';
export function rateSource(it: any, parts = itemMatLab(it)) {
  if (it.labourOnly) return 'saved';
  const rate = Number(it.rate) || 0;
  const {matRate, labRate} = parts;
  if (rate && !(Number(it.materialRate) > 0 || Number(it.labourRate) > 0)) return 'estimated';
  // Allow one paisa of rounding when a hidden discount is folded into both rates.
  return Math.abs(matRate + labRate - rate) > 0.010001 ? 'mismatch' : 'saved';
}
export function roomRateTotals(room: any) {
  let material = 0, labour = 0, estimated = false, mismatch = false;
  for (const it of room.items || []) {
    const part = itemMatLab(it);
    material += part.matTotal;
    labour += part.labTotal;
    const source = rateSource(it, part);
    if (source === 'estimated') estimated = true;
    if (source === 'mismatch') mismatch = true;
  }
  return {material, labour, estimated, mismatch};
}
export const lineAmt = (it: any) => (Number(it.qty) || 0) * (Number(it.rate) || 0);
export const roomAmt = (r: any) => (r.items || []).reduce((s: number, it: any) => s + lineAmt(it), 0);
export const feesCombinedOn = (v: any) => Boolean(v && v.feesCombined);
export const combinedFeeLabel = (v: any) => String((v && v.feesCombinedLabel) || '').trim() || 'Design & Site Execution Fee';
export function summary(v: any) {
  let subtotal = 0, materialTotal = 0, labourTotal = 0, itemCount = 0;
  (v.rooms || []).forEach((r: any) => (r.items || []).forEach((it: any) => { subtotal += lineAmt(it); const s = itemMatLab(it); materialTotal += s.matTotal; labourTotal += s.labTotal; itemCount += 1; }));
  const designFee = (v.designFeeType || 'pct') === 'fixed' ? Number(v.designFeeVal) || 0 : subtotal * (Number(v.designFeeVal) || 0) / 100;
  const execFee = (v.execFeeType || 'pct') === 'fixed' ? Number(v.execFeeVal) || 0 : subtotal * (Number(v.execFeeVal) || 0) / 100;
  const preDiscount = subtotal + designFee + execFee;
  const discountType = v.discountType === 'fixed' ? 'fixed' : 'pct'; const discountVal = Math.max(0, Number(v.discountVal) || 0); const discountOn = v.discountOn === 'work' ? 'work' : 'total';
  const base = discountOn === 'work' ? subtotal : preDiscount;
  const discount = Math.min(base, discountType === 'fixed' ? discountVal : base * discountVal / 100);
  const taxableTotal = preDiscount - discount;
  const f = discountOn === 'work' ? (subtotal > 0 ? (subtotal - discount) / subtotal : 1) : (preDiscount > 0 ? taxableTotal / preDiscount : 1);
  const gstBasis = v.gstBasis === 'material' ? 'material' : 'full';
  const gstBase = gstBasis === 'material' ? materialTotal * f : taxableTotal;
  const gst = v.includeGst ? gstBase * 0.18 : 0;
  return { subtotal, designFee, execFee, taxableTotal, discount, discountOn, discountFactor: f, discountShown: discount > 0 && v.discountShow !== false, gstBase,
    discountLabel: `${String(v.discountLabel || '').trim() || 'Special discount'}${discount > 0 ? ` (${discountType === 'pct' ? discountVal + '% ' : ''}on ${discountOn === 'work' ? 'BOQ work' : 'estimate'})` : ''}`,
    materialTotal, labourTotal, cgst: gst / 2, sgst: gst / 2, gst, grandTotal: taxableTotal + gst, gstBasis, itemCount };
}

// ---- sections ----
export function grpNormalize(v: any) {
  if (!v || !Array.isArray(v.rooms)) return false;
  const before = v.rooms.map((r: any) => r.name + '§' + (r.group || '')).join(',') + '|' + JSON.stringify(v.groups || []);
  v.groups = Array.isArray(v.groups) ? [...new Set(v.groups.map((x: any) => String(x || '').trim()).filter(Boolean))] : [];
  if (v.curGroup && !v.groups.includes(v.curGroup)) v.curGroup = '';
  v.rooms.forEach((r: any) => { if (r.group === undefined) r.group = v.curGroup || ''; if (r.group && !v.groups.includes(r.group)) v.groups.push(r.group); });
  if (v.groups.length) { const rank = (x: string) => (x ? v.groups.indexOf(x) : -1); const pos = new Map(v.rooms.map((r: any, i: number) => [r, i])); v.rooms.sort((a: any, b: any) => rank(a.group) - rank(b.group) || (pos.get(a) as number) - (pos.get(b) as number)); }
  return before !== v.rooms.map((r: any) => r.name + '§' + (r.group || '')).join(',') + '|' + JSON.stringify(v.groups);
}
/** Rooms with section headings in between (incl. empty sections in their place), like the studio app. */
export function grpLayout(v: any): ({ head: string } | { room: number })[] {
  const out: ({ head: string } | { room: number })[] = [];
  if (!(v.groups || []).length) return (v.rooms || []).map((_: any, i: number) => ({ room: i }));
  let prev: string | null = null; const shown = new Set<string>(); const rk = (x: string) => (x ? v.groups.indexOf(x) : -1);
  const emptyBetween = (a: number, b: number) => v.groups.filter((n: string) => rk(n) > a && rk(n) < b && !shown.has(n) && !(v.rooms || []).some((r: any) => r.group === n));
  v.rooms.forEach((r: any, i: number) => {
    const g = r.group || '';
    if (g !== prev) { emptyBetween(prev === null ? -1 : rk(prev), rk(g)).forEach((n: string) => { out.push({ head: n }); shown.add(n); }); if (g) { out.push({ head: g }); shown.add(g); } prev = g; }
    out.push({ room: i });
  });
  v.groups.filter((n: string) => !shown.has(n)).forEach((n: string) => out.push({ head: n }));
  return out;
}

// ---- A ⇄ B ⇄ C ----
export function syncAll(data: any, boq: any, sourceKey?: string) {
  if (!boq || !boq.versions) return;
  const cat = catalog(data); const seg = boqSeg(boq);
  const srcKey = ['A', 'B', 'C'].includes(sourceKey || '') ? sourceKey as string : (boq.activeVersion || 'A');
  const src = boq.versions[srcKey]; if (!src) return;
  const srcMult = tierMult(data, srcKey);
  grpNormalize(src);
  KEYS.forEach(tk => {
    if (tk === srcKey) return; const tgt = boq.versions[tk]; if (!tgt) return;
    tgt.includeGst = src.includeGst; tgt.gstBasis = src.gstBasis === 'material' ? 'material' : 'full';
    tgt.designFeeType = src.designFeeType || 'pct'; tgt.designFeeVal = Number(src.designFeeVal) || 0; tgt.execFeeType = src.execFeeType || 'pct'; tgt.execFeeVal = Number(src.execFeeVal) || 0;
    tgt.feesCombined = Boolean(src.feesCombined); tgt.feesCombinedLabel = src.feesCombinedLabel || '';
    tgt.discountType = src.discountType === 'fixed' ? 'fixed' : 'pct'; tgt.discountVal = Number(src.discountVal) || 0; tgt.discountShow = src.discountShow !== false; tgt.discountOn = src.discountOn === 'work' ? 'work' : 'total'; tgt.discountLabel = src.discountLabel || '';
    tgt.groups = (src.groups || []).slice(); tgt.curGroup = src.curGroup || '';
    const tMult = tierMult(data, tk); const keepRates = Boolean(boq.ratesSeparate); const usedPrev = new Set<any>();
    const findOwn = (roomSrc: any, rIdx: number, itemSrc: any, iIdx: number) => {
      if (!keepRates) return null;
      const rooms = tgt.rooms || []; const room = rooms.find((r: any) => r.name === roomSrc.name) || rooms[rIdx]; const list = (room && room.items) || [];
      const same = (x: any) => x && !usedPrev.has(x) && (x.code || '') === (itemSrc.code || '') && String(x.desc || '').trim() === String(itemSrc.desc || '').trim();
      let hit = same(list[iIdx]) ? list[iIdx] : list.find(same);
      if (!hit && itemSrc.code && list[iIdx] && !usedPrev.has(list[iIdx]) && list[iIdx].code === itemSrc.code) hit = list[iIdx];
      if (!hit && list[iIdx] && !usedPrev.has(list[iIdx]) && rooms.length === (src.rooms || []).length && list.length === (roomSrc.items || []).length) hit = list[iIdx];
      if (hit) usedPrev.add(hit); return hit || null;
    };
    tgt.rooms = (src.rooms || []).map((roomSrc: any, rIdx: number) => {
      const existing = (tgt.rooms || [])[rIdx]; const idMap: Record<string, string> = {};
      const room = { name: roomSrc.name, group: roomSrc.group || '', ...(roomSrc.rateView ? { rateView: roomSrc.rateView } : {}), items: (roomSrc.items || []).map((itemSrc: any, iIdx: number) => {
        const cm = itemSrc.code ? catSeg(cat.find((c: any) => c.code === itemSrc.code), seg) : null;
        const computedRate = cm ? tierRate(data, cm, tk) : Math.round(((Number(itemSrc.rate) || 0) / srcMult) * tMult);
        const prev = existing && existing.items ? existing.items[iIdx] : null;
        const computedSpecs = cm ? tierSpecs(cm, tk) : prev && prev.specs && prev.specs !== itemSrc.specs ? prev.specs : tierSpecs({ specs: itemSrc.specs || '' }, tk);
        const bMat = (Number(itemSrc.materialRate) || 0) / srcMult, bLab = (Number(itemSrc.labourRate) || 0) / srcMult;
        const mat = cm ? (tk === 'B' && Number(cm.materialRateB) > 0 ? Number(cm.materialRateB) : tk === 'C' && Number(cm.materialRateC) > 0 ? Number(cm.materialRateC) : Math.round((Number(cm.materialRate) || 0) * tMult)) : Math.round(bMat * tMult);
        const lab = cm ? (tk === 'B' && Number(cm.labourRateB) > 0 ? Number(cm.labourRateB) : tk === 'C' && Number(cm.labourRateC) > 0 ? Number(cm.labourRateC) : Math.round((Number(cm.labourRate) || 0) * tMult)) : Math.round(bLab * tMult);
        const own = findOwn(roomSrc, rIdx, itemSrc, iIdx); const keep = own && Boolean(own.labourOnly) === Boolean(itemSrc.labourOnly);
        const out: any = { id: prev && prev.id ? prev.id : uid('bi'), code: itemSrc.code || '', desc: itemSrc.desc, specs: computedSpecs, len: Number(itemSrc.len) || 0, ht: Number(itemSrc.ht) || 0, qty: Number(itemSrc.qty) || 0, unit: itemSrc.unit || 'sq ft',
          materialRate: itemSrc.labourOnly ? 0 : mat, labourRate: lab, rate: itemSrc.labourOnly ? (cm && lab > 0 ? lab : computedRate) : computedRate,
          ...(itemSrc.labourOnly ? { labourOnly: true } : {}),
          ...(itemSrc.coreScope ? { coreScope: true } : {}),
          ...(keep ? { id: own.id || prev?.id || uid('bi'), rate: Number(own.rate) || 0, materialRate: Number(own.materialRate) || 0, labourRate: Number(own.labourRate) || 0 } : {}),
          // lines saved while combo items existed ("1 set" at the total of its parts): keep this option's own total, and the parts data
          ...(itemSrc.partSizes ? (prev && prev.partSizes ? { rate: Number(prev.rate) || 0, materialRate: Number(prev.materialRate) || 0, labourRate: Number(prev.labourRate) || 0, partSizes: true, parts: prev.parts }
            : { rate: Math.round(((Number(itemSrc.rate) || 0) / srcMult) * tMult), materialRate: Math.round(bMat * tMult), labourRate: Math.round(bLab * tMult), partSizes: true, parts: JSON.parse(JSON.stringify(itemSrc.parts || [])) }) : {}),
          ...(Number(itemSrc.factor) > 0 ? { factor: Number(itemSrc.factor), baseQty: Number(itemSrc.baseQty) || 0 } : {}),
          ...(itemSrc.kidOf ? { kidOf: itemSrc.kidOf, ...(itemSrc.cid ? { cid: itemSrc.cid } : {}) } : {}) };
        if (itemSrc.id) idMap[itemSrc.id] = out.id;
        return out;
      }) };
      // child lines point at their parent line in this option
      room.items.forEach((x: any) => { if (x.kidOf) x.kidOf = idMap[x.kidOf] || x.kidOf; });
      return room;
    });
  });
}

// ---- changes ----
type Ctx = { boq: any; v: any; data: any };
/** Change the open estimate (created first if needed, like the studio app); `sync` copies it to the other options. */
export function boqChange(id: string, fn: (c: Ctx) => void | false, sync = true) {
  return saveStudio(data => { const boq = ensureBoq(data, id); boq.activeVersion = activeKey(boq); const v = boq.versions[boq.activeVersion]; if (fn({ boq, v, data }) === false) return false; if (sync) syncAll(data, boq, boq.activeVersion); });
}
const snapRooms = (id: string, label: string) => (state: any) => {
  const b = (state.boqs || {})[id]; if (!b || !b.versions) return;
  const keep = JSON.parse(JSON.stringify(b.versions));
  return { label: 'Undo', run: () => saveStudio(data => { const x = (data.boqs || {})[id]; if (!x) return false; x.versions = keep; }) && toast(label) };
};
export const selectEstimate = (id: string) => saveStudio(data => { data.activeBoqClientId = id; });
export const selectOption = (id: string, k: string) => boqChange(id, ({ boq }) => { boq.activeVersion = k; }, false);
export const setMeta = (id: string, field: string, val: string) => boqChange(id, ({ boq, data }) => { boq[field] = val; const st = (data.customEstimates || []).find((x: any) => x.id === id); if (st) { if (field === 'clientName') st.clientName = val; if (field === 'estimateNo') st.estimateNo = val; } }, false);
export const setVerMeta = (id: string, field: string, val: string) => boqChange(id, ({ v }) => { v[field] = val; }, false);
export const addScopeTag = (id: string, tag: string) => boqChange(id, ({ v }) => { const cur = (v.scopeOfWork || '').trim(); if (cur.includes(tag)) return false; v.scopeOfWork = cur ? `${cur} • ${tag}` : tag; }, false);
export const setFee = (id: string, field: string, val: any) => boqChange(id, ({ v }) => { v[field] = field.endsWith('Val') ? (Number(val) || 0) : val; });
export const setVerFlag = (id: string, field: string, val: any) => boqChange(id, ({ v }) => { v[field] = val; });
export function setSegment(state: any, id: string, seg: string) {
  const b = (state.boqs || {})[id]; if (boqSeg(b) === seg) return;
  const hasItems = !!b && KEYS.some(k => b.versions && b.versions[k] && (b.versions[k].rooms || []).some((r: any) => (r.items || []).some((it: any) => it.code)));
  const lbl = seg === 'commercial' ? 'commercial' : 'residential';
  const reprice = hasItems && window.confirm(`Update item rates to ${lbl} rates?\n\nCatalog items already in this estimate get the ${lbl} rates from your Item Catalog. Choose No to keep the current rates and only change which rates new items use.`);
  let n = 0;
  boqChange(id, ({ boq, data }) => {
    boq.segment = seg;
    if (!reprice) return; const cat = catalog(data);
    KEYS.forEach(k => { const v = boq.versions[k]; if (!v) return; const pk = boq.isFinal ? (boq.finalTier || 'A') : k;
      (v.rooms || []).forEach((r: any) => (r.items || []).forEach((it: any) => { const raw = it.code && cat.find((c: any) => c.code === it.code); if (!raw) return; const ci = catSeg(raw, seg);
        it.rate = tierRate(data, ci, pk); it.materialRate = tierPart(data, ci, pk, 'material'); it.labourRate = tierPart(data, ci, pk, 'labour'); n++; })); });
  }, false);
  toast(reprice ? `${n} line${n === 1 ? '' : 's'} updated to ${lbl} rates` : `This estimate now uses ${lbl} rates`);
}
function tierPart(data: any, ci: any, pk: string, part: 'material' | 'labour') { const k = part + 'Rate'; return pk === 'B' && Number(ci[k + 'B']) > 0 ? Number(ci[k + 'B']) : pk === 'C' && Number(ci[k + 'C']) > 0 ? Number(ci[k + 'C']) : Math.round((Number(ci[k]) || 0) * tierMult(data, pk)); }
export function toggleRateSync(state: any, id: string) {
  const b = (state.boqs || {})[id]; const cur = activeKey(b || {});
  if (!b || !b.ratesSeparate) {
    if (!window.confirm('Stop syncing rates between Options A, B & C?\n\nEach option keeps its own rates — change a rate in one option and the other two stay as they are. New items, quantities, sizes and fees still copy to all three options.')) return;
    boqChange(id, ({ boq }) => { boq.ratesSeparate = true; }, false); toast('Rate sync off — each option keeps its own rates');
  } else {
    if (!window.confirm(`Sync rates again from Option ${cur}?\n\nThe rates in the other two options will be reset to their tier rates worked out from Option ${cur}. Rates you typed in those options will be replaced.`)) return;
    boqChange(id, ({ boq }) => { boq.ratesSeparate = false; }); toast('Rates synced again from Option ' + cur);
  }
}
// Match the displayed room by section, name and occurrence. Work on shallow copies
// for sorting so changing a display preference never reprices, reorders or recreates items.
export function setRoomRateView(id: string, index: number, view: RoomRateView) {
  const ok = boqChange(id, ({boq, v}) => {
    const ordered = (version: any) => {
      const copy = {...version, rooms:(version?.rooms || []).map((room: any) => ({name:room.name, group:room.group, room}))};
      grpNormalize(copy);
      return copy.rooms;
    };
    const rooms = ordered(v);
    const selected = rooms[index];
    if (!selected) return false;
    const matches = (r: any) => r.name === selected.name && r.group === selected.group;
    const occurrence = rooms.slice(0, index).filter(matches).length;
    for (const k of KEYS) {
      const other = boq.versions[k];
      if (!other || (boq.isFinal && other !== v)) continue;
      const match = other === v ? selected : ordered(other).filter(matches)[occurrence];
      if (!match) continue;
      if (view === 'default') delete match.room.rateView;
      else match.room.rateView = view;
    }
  }, false);
  if (!ok) toast('Could not save this room’s rate display. Try again.');
  return ok;
}
export const toggleRateMode = (state: any) => { saveStudio(data => { data.boqSeparateRates = !data.boqSeparateRates; }); toast(!state.boqSeparateRates ? 'Default rates now show material and labour. Room overrides stay in place.' : 'Default rates are combined. Room overrides stay in place.'); };
export function approve(id: string) { let t = ''; boqChange(id, ({ boq }) => { boq.approvedVersion = boq.activeVersion; t = boq.versions[boq.activeVersion].title; }, false); toast(`Approved ${t} for GST Billing!`); }
export function syncFromActive(id: string) { let k = ''; boqChange(id, ({ boq }) => { k = boq.activeVersion; }); toast(`Synced Option ${k} across all 3 options with respective tier rates!`); }
export function clearAllRooms(state: any, id: string) { const u = snapRooms(id, 'Rooms restored')(state); boqChange(id, ({ boq }) => { KEYS.forEach(k => { if (boq.versions[k]) boq.versions[k].rooms = []; }); }, false); toast('Cleared all rooms & items across Options A, B & C', u); }
// rooms
const ROOM_NAMES = ['Living Room', 'Master Bedroom', 'Modular Kitchen', 'Kids Bedroom', 'Guest Bedroom', 'Dining & Foyer'];
export function addRoom(id: string) { let nm = ''; boqChange(id, ({ v }) => { nm = ROOM_NAMES[v.rooms.length % ROOM_NAMES.length] || `Room ${v.rooms.length + 1}`; v.rooms.push({ name: nm, items: [] }); }); toast(`Added "${nm}" across Options A, B & C`); }
export function deleteRoom(state: any, id: string, r: number) { const u = snapRooms(id, 'Room restored')(state); let nm = ''; boqChange(id, ({ v }) => { const x = v.rooms.splice(r, 1)[0]; if (!x) return false; nm = x.name; }); if (nm) toast(`Deleted "${nm}" across Options A, B & C`, u); }
/** Copy a room with all its items, right below it, in Options A, B & C (each option keeps its own rates). */
export function duplicateRoom(id: string, r: number) {
  let nm = ''; const ids: Record<string, string> = {};
  boqChange(id, ({ boq, v }) => {
    const src = v.rooms[r]; if (!src) return false;
    const taken = new Set(v.rooms.map((x: any) => x.name)); let n = 2; nm = `${src.name} (copy)`; while (taken.has(nm)) nm = `${src.name} (copy ${n++})`;
    KEYS.forEach(k => {
      const ver = boq.versions[k]; const room = ver && ver.rooms && ver.rooms[r]; if (!room) return;
      const copy = JSON.parse(JSON.stringify(room)); copy.name = nm;
      if (roomPrintsSplit(copy)) copy.rateView = 'split';
      copy.items = (copy.items || []).map((it: any, i: number) => { const key = it.id || 'i' + i; ids[key] = ids[key] || uid('bi'); return { ...it, id: ids[key] }; });
      copy.items.forEach((it: any) => { if (it.kidOf) { ids[it.kidOf] = ids[it.kidOf] || uid('bi'); it.kidOf = ids[it.kidOf]; } });
      ver.rooms.splice(r + 1, 0, copy);
    });
  }, false);
  if (nm) toast(`Added "${nm}" across Options A, B & C — rename it if you like`);
}
export function moveRoom(id: string, r: number, dir: number) {
  let msg = '';
  boqChange(id, ({ v }) => {
    const t = r + dir; if (t < 0 || t >= v.rooms.length) return false;
    if ((v.groups || []).length && (v.rooms[r].group || '') !== (v.rooms[t].group || '')) { const g = v.rooms[t].group || ''; v.rooms[r].group = g; grpNormalize(v); msg = g ? `Moved into ${g}` : 'Moved out of the section'; return; }
    const [rm] = v.rooms.splice(r, 1); v.rooms.splice(t, 0, rm);
  });
  if (msg) toast(msg);
}
export const renameRoom = (id: string, r: number, name: string) => boqChange(id, ({ v }) => { if (!v.rooms[r]) return false; v.rooms[r].name = name; });
export function setRoomGroup(id: string, r: number, g: string) { let nm = ''; boqChange(id, ({ v }) => { const x = v.rooms[r]; if (!x) return false; x.group = g; nm = x.name; grpNormalize(v); }); toast(`“${nm}” moved${g ? ` to ${g}` : ' out of sections'}`); }
// sections
export function addSection(id: string) {
  let name = '';
  boqChange(id, ({ v }) => { grpNormalize(v); const sugg = ['Ground Floor', 'First Floor', 'Second Floor', 'Terrace', 'Common Areas', 'Services']; name = sugg.find(x => !v.groups.includes(x)) || ''; let n = v.groups.length + 1; while (!name || v.groups.includes(name)) name = `Section ${n++}`;
    if (!v.groups.length && (v.rooms || []).length) v.rooms.forEach((r: any) => { r.group = name; }); v.groups.push(name); v.curGroup = name; });
  toast(`Section “${name}” added — type a new name. New rooms go into it.`); return name;
}
export function sectionHere(id: string, k: number) { let g = ''; boqChange(id, ({ v }) => { v.curGroup = v.groups[k] || ''; g = v.curGroup; }, false); toast(`New rooms go into “${g}” — tap + Add Room`); }
export const moveSection = (id: string, k: number, dir: number) => boqChange(id, ({ v }) => { const j = k + dir; if (j < 0 || j >= v.groups.length) return false; [v.groups[k], v.groups[j]] = [v.groups[j], v.groups[k]]; grpNormalize(v); });
export function deleteSection(state: any, id: string, k: number, v0: any) {
  const name = v0.groups[k]; const n = v0.rooms.filter((r: any) => r.group === name).length;
  if (n && !window.confirm(`Remove the section heading “${name}”?\n\nIts ${n} room${n > 1 ? 's stay' : ' stays'} in the estimate, just without this heading.`)) return;
  boqChange(id, ({ v }) => { v.rooms.forEach((r: any) => { if (r.group === name) r.group = ''; }); v.groups.splice(k, 1); if (v.curGroup === name) v.curGroup = ''; grpNormalize(v); });
  toast('Section heading removed');
}
export function renameSection(id: string, k: number, v0: any, raw: string) {
  const old = v0.groups[k]; const nv = raw.trim(); if (!nv || nv === old) return false;
  if (v0.groups.includes(nv)) { toast('That section already exists'); return false; }
  boqChange(id, ({ v }) => { v.groups[k] = nv; v.rooms.forEach((r: any) => { if (r.group === old) r.group = nv; }); if (v.curGroup === old) v.curGroup = nv; }); return true;
}
// items
export function addCatalogItem(id: string, catId: string, r: number) {
  let name = '';
  boqChange(id, ({ boq, v, data }) => {
    const raw = catalog(data).find((c: any) => c.id === catId); if (!raw) return false;
    const ci = catSeg(raw, boqSeg(boq)); if (!v.rooms || !v.rooms.length) v.rooms = [{ name: 'Living Room', items: [] }];
    const pk = boq.isFinal ? (boq.finalTier || 'A') : boq.activeVersion; const rIdx = Math.min(Math.max(0, Number(r) || 0), v.rooms.length - 1);
    const len = Number(ci.defaultLen) || 0, ht = Number(ci.defaultHt) || 0;
    const qty = ci.unit === 'sq ft' && len > 0 && ht > 0 ? Number((len * ht).toFixed(2)) : (Number(ci.defaultQty) || 1);
    const mat = tierPart(data, ci, pk, 'material'), lab = tierPart(data, ci, pk, 'labour');
    const line: any = { id: uid('bi'), code: ci.code || '', desc: ci.name, specs: tierSpecs(ci, pk), len, ht, qty, unit: ci.unit, materialRate: ci.labourOnly ? 0 : mat, labourRate: lab, rate: ci.labourOnly && lab > 0 ? lab : tierRate(data, ci, pk), ...(ci.labourOnly ? { labourOnly: true } : {}) };
    if (Number(raw.factor) > 0) { line.factor = Number(raw.factor); line.baseQty = qty; line.qty = withFactor(qty, line.factor); }
    v.rooms[rIdx].items.push(line);
    // a parent item (e.g. single bed → headboard): each child comes in as its own line under it, at its own size and rate
    if (isParent(raw)) childItems(catalog(data), raw.children).forEach((c: any) => { const x = catSeg(c, boqSeg(boq)); const l = Number(x.defaultLen) || 0, h = Number(x.defaultHt) || 0;
      v.rooms[rIdx].items.push({ id: uid('bi'), code: x.code || '', cid: c.id, kidOf: line.id, desc: x.name, specs: tierSpecs(x, pk), len: l, ht: h, qty: withFactor(kidQty(x.unit, l, h, Number(x.defaultQty) || 1), x.factor), ...(Number(x.factor) > 0 ? { factor: Number(x.factor), baseQty: kidQty(x.unit, l, h, Number(x.defaultQty) || 1) } : {}), unit: x.unit, materialRate: x.labourOnly ? 0 : tierPart(data, x, pk, 'material'), labourRate: tierPart(data, x, pk, 'labour'), rate: x.labourOnly && tierPart(data, x, pk, 'labour') > 0 ? tierPart(data, x, pk, 'labour') : tierRate(data, x, pk), ...(x.labourOnly ? { labourOnly: true } : {}) }); });
    data.activeBoqClientId = id; name = ci.name;
  });
  if (name) toast(`Added “${name}” → rates & specs synced across Options A, B & C`);
}
export type Inline = { desc: string; specs: string; len: string; ht: string; unit: string; rate: string; mat: string; lab: string; customSplit?: boolean };
export const blankInline = (): Inline => ({ desc: '', specs: '', len: '1', ht: '1', unit: 'sq ft', rate: '48500', mat: '33000', lab: '15500' });
export function addInline(id: string, r: number, f: Inline, split: boolean) {
  const desc = f.desc.trim(); if (!desc) { toast('Enter a scope item title first'); return false; }
  const len = Number(f.len) || 0, ht = Number(f.ht) || 0, unit = f.unit || 'sq ft', rv = Number(f.rate) || 0;
  // Preserve any manually entered allocation if the room is folded back to a combined rate before Add.
  const useParts = split || f.customSplit;
  const mat = useParts ? Number(f.mat) || 0 : Math.round(rv * 0.68); const lab = useParts ? Number(f.lab) || 0 : Math.max(0, rv - mat);
  const rate = rv || mat + lab; const qty = unit === 'sq ft' ? Number((len * ht).toFixed(2)) : (len || 1);
  boqChange(id, ({ v }) => { if (!v.rooms[r]) return false; v.rooms[r].items.push({ id: uid('bi'), code: 'CUSTOM', desc, specs: f.specs.trim(), len, ht, qty, unit, materialRate: mat, labourRate: lab, rate }); });
  toast('Item added to this estimate (Options A, B & C) — not saved to the Item Catalog'); return true;
}
export const setItemText = (id: string, r: number, i: number, k: 'desc' | 'specs', val: string) => boqChange(id, ({ v }) => { const it = v.rooms[r]?.items[i]; if (!it) return false; it[k] = val; }, k === 'desc');
export function setItemNum(id: string, r: number, i: number, field: string, raw: string) {
  const val = Number(raw) || 0;
  return boqChange(id, ({ v }) => {
    const it = v.rooms[r]?.items[i]; if (!it) return false;
    if (Number(it.factor) > 0 && (field === 'qty' || field === 'len' || field === 'ht')) { // qty = base (e.g. carpet area) × multiplier
      if (field === 'qty') it.baseQty = val; else { it[field] = val; if (it.unit === 'sq ft' && Number(it.len) > 0 && Number(it.ht) > 0) it.baseQty = Number((Number(it.len) * Number(it.ht)).toFixed(2)); }
      it.qty = withFactor(Number(it.baseQty) || 0, it.factor); return;
    }
    it[field] = val;
    if ((field === 'len' || field === 'ht') && it.unit === 'sq ft') it.qty = Number(((Number(it.len) || 0) * (Number(it.ht) || 0)).toFixed(2));
    else if (field === 'materialRate' || field === 'labourRate') { if (it.labourOnly) it.materialRate = 0; it.rate = (Number(it.materialRate) || 0) + (Number(it.labourRate) || 0); }
    else if (field === 'rate') { if (it.labourOnly) { it.materialRate = 0; it.labourRate = val; } else { it.materialRate = Math.round(val * 0.68); it.labourRate = Math.max(0, val - it.materialRate); } }
  });
}
/** Set or clear a line's quantity multiplier (e.g. paint: carpet area × 1.5). */
export function setItemFactor(id: string, r: number, i: number, raw: string) {
  const f = Number(raw) || 0;
  return boqChange(id, ({ v }) => {
    const it = v.rooms[r]?.items[i]; if (!it) return false;
    if (f > 0 && f !== 1) { if (!(Number(it.factor) > 0)) it.baseQty = Number(it.qty) || 0; it.factor = f; it.qty = withFactor(Number(it.baseQty) || 0, f); }
    else if (Number(it.factor) > 0) { it.qty = Number(it.baseQty) || 0; delete it.factor; delete it.baseQty; }
    else return false;
  });
}
export function setItemUnit(id: string, r: number, i: number, unit: string) {
  boqChange(id, ({ v }) => { const it = v.rooms[r]?.items[i]; if (!it) return false; it.unit = unit;
    if (unit === 'sq ft' && Number(it.len) > 0 && Number(it.ht) > 0) { it.qty = Number((Number(it.len) * Number(it.ht)).toFixed(2)); if (Number(it.factor) > 0) { it.baseQty = it.qty; it.qty = withFactor(it.qty, it.factor); } } else if (unit === 'lump sum') it.qty = 1; else if (unit === 'trips' && !(Number(it.qty) > 0)) it.qty = 1; });
  toast(`Unit: ${unit}${unit === 'trips' ? ' — enter the number of trips in Qty' : ''}`);
}
export function toggleLabour(id: string, r: number, i: number) {
  let msg = '';
  boqChange(id, ({ v }) => {
    const it = v.rooms[r]?.items[i]; if (!it) return false;
    if (!it.labourOnly) { const s = itemMatLab(it); it.fullRate = Number(it.rate) || 0; it.fullMat = s.matRate; it.labourOnly = true; it.materialRate = 0; it.labourRate = s.labRate || Number(it.rate) || 0; it.rate = it.labourRate; msg = `Labour only · rate ₹${Number(it.rate).toLocaleString('en-IN')} per ${it.unit || 'unit'} — change it if needed`; }
    else { delete it.labourOnly; const lab = Number(it.labourRate) || 0; it.materialRate = Number(it.fullMat) || Math.max(0, (Number(it.fullRate) || 0) - lab); it.rate = it.materialRate + lab; delete it.fullRate; delete it.fullMat; msg = 'Material and labour charged again'; }
  });
  toast(msg);
}
export const moveItem = (id: string, r: number, i: number, dir: number) => boqChange(id, ({ v }) => {
  const room = v.rooms[r]; if (!room || !room.items[i]) return false;
  // a parent moves with its child lines; a child moves among its parent's children
  const items = room.items; const isKidOf = (x: any, p: any) => x && x.kidOf && p && x.kidOf === p.id;
  if (items[i].kidOf) { const t = i + dir; if (!items[t] || items[t].kidOf !== items[i].kidOf) return false; const [it] = items.splice(i, 1); items.splice(t, 0, it); return; }
  const blocks: any[][] = []; items.forEach((x: any) => { const last = blocks[blocks.length - 1]; if (last && isKidOf(x, last[0])) last.push(x); else blocks.push([x]); });
  const b = blocks.findIndex(bl => bl[0] === items[i]); const t = b + dir; if (b < 0 || t < 0 || t >= blocks.length) return false;
  [blocks[b], blocks[t]] = [blocks[t], blocks[b]]; room.items = blocks.flat();
});
export function deleteItem(state: any, id: string, r: number, i: number) { const u = snapRooms(id, 'Item restored')(state); if (boqChange(id, ({ v }) => { const room = v.rooms[r]; if (!room || !room.items[i]) return false; const pid = room.items[i].id; room.items.splice(i, 1); if (pid) room.items = room.items.filter((x: any) => x.kidOf !== pid); })) toast('Line item removed across Options A, B & C', u); }
// whole estimates
export function newEstimate(state: any) {
  const newId = uid('est'); let no = '';
  saveStudio(data => { if (!data.customEstimates) data.customEstimates = []; if (!data.boqs) data.boqs = {}; no = nextEstNo(data);
    data.customEstimates.unshift({ id: newId, estimateNo: no, clientName: 'New Client Estimate' });
    data.boqs[newId] = { estimateNo: no, estimateDate: getDateOffset(0), validUntil: getDateOffset(15), clientName: '', clientContact: '', siteAddress: 'Baner, Pune', activeVersion: 'A', approvedVersion: '', versions: { A: blankVer(state, 'A', null), B: blankVer(state, 'B', null), C: blankVer(state, 'C', null) } };
    data.activeBoqClientId = newId; });
  toast(`Created ${no} with Options A, B & C!`);
}
/** The estimate made for a lead (Leads → Make BOQ), else the one picked when the estimate was sent. '' when none. */
export function leadEstimateId(state: any, lead: any): string {
  const boqs = state.boqs || {};
  const own = (state.customEstimates || []).find((e: any) => e && e.leadId === lead.id && boqs[e.id]);
  if (own) return own.id;
  const sent = lead.estimate && lead.estimate.estId;
  return sent && boqs[sent] ? sent : '';
}
/** Leads → Make BOQ: a new estimate filled in from the lead (name, phone, site, property), opened in the builder. */
export function newLeadEstimate(lead: any): string {
  const newId = uid('est'); let no = '';
  const ok = saveStudio(data => {
    if (!data.customEstimates) data.customEstimates = []; if (!data.boqs) data.boqs = {}; no = nextEstNo(data);
    const like = { scope: `${lead.property || 'Home'} Interior` };
    data.customEstimates.unshift({ id: newId, estimateNo: no, clientName: lead.name || 'New Client Estimate', leadId: lead.id });
    data.boqs[newId] = { estimateNo: no, estimateDate: getDateOffset(0), validUntil: getDateOffset(15), clientName: lead.name || '', clientContact: lead.phone || '', siteAddress: lead.location || 'Baner, Pune', leadId: lead.id, activeVersion: 'A', approvedVersion: '', versions: { A: blankVer(data, 'A', like), B: blankVer(data, 'B', like), C: blankVer(data, 'C', like) } };
    data.activeBoqClientId = newId;
  });
  if (!ok) return '';
  toast(`Created ${no} for ${lead.name} with Options A, B & C`);
  return newId;
}
export function duplicateEstimate(id: string) {
  const newId = uid('est'); let no = '';
  saveStudio(data => { if (!data.customEstimates) data.customEstimates = []; const src = ensureBoq(data, id); no = nextEstNo(data); const name = src.clientName ? `${src.clientName} (Copy)` : 'Copied Client Estimate';
    data.customEstimates.unshift({ id: newId, estimateNo: no, clientName: name });
    const c = JSON.parse(JSON.stringify(src)); delete c._mt; c.estimateNo = no; c.estimateDate = getDateOffset(0); c.clientName = name; c.approvedVersion = '';
    for (const k of KEYS) for (const room of c.versions[k]?.rooms || []) {
      if (roomPrintsSplit(room)) room.rateView = 'split';
    }
    data.boqs[newId] = c; data.activeBoqClientId = newId; });
  toast(`Duplicated as ${no}`);
}
/** The question asked before Delete estimate. */
export function deleteEstimateQuestion(state: any, id: string) {
  const b = ensureBoq({ boqs: { ...(state.boqs || {}) }, clients: state.clients, studioProfile: state.studioProfile }, id);
  const standalone = (state.customEstimates || []).some((x: any) => x && x.id === id);
  const label = `${b.estimateNo || 'Estimate'} (${b.clientName || 'Client'})`;
  return standalone ? `Are you sure you want to permanently delete ${label} and all 3 options (A, B & C)?` : `Are you sure you want to clear the estimate ${label}? All rooms and items in options A, B & C are removed. The estimate stays with the client, empty.`;
}
/** `sure`: already confirmed in the app's own window, so don't ask again. */
export function deleteEstimate(state: any, staff: any, id: string, sure = false) {
  try { deleteEstimateNow(state, staff, id, sure); } catch (err) {
    console.error(err); toast(`Could not delete this estimate (${(err as Error)?.message || err}). Please take a screenshot of this message.`);
  }
}
function deleteEstimateNow(state: any, staff: any, id: string, sure: boolean) {
  const standalone = (state.customEstimates || []).some((x: any) => x && x.id === id);
  if (!sure && !window.confirm(deleteEstimateQuestion(state, id))) return;
  const before = state.boqs && state.boqs[id] ? JSON.parse(JSON.stringify(state.boqs[id])) : null;
  let trId = '';
  const saved = saveStudio(data => {
    const old = (data.boqs || {})[id]; if (data.boqs) delete data.boqs[id];
    if (standalone) {
      const idx = (data.customEstimates || []).findIndex((x: any) => x && x.id === id); const est = data.customEstimates[idx];
      data.customEstimates.splice(idx, 1);
      trId = uid('tr'); const keep = (Array.isArray(data.trash) ? data.trash : []).filter((e: any) => e && Date.now() - new Date(e.at).getTime() <= 30 * 86400000);
      const parts: any[] = []; if (old) parts.push({ t: 'map', key: 'boqs', mk: id, value: old }); parts.push({ t: 'arr', key: 'customEstimates', idx, item: est });
      data.trash = [{ id: trId, at: new Date().toISOString(), by: staff.email || '', label: 'Custom Estimate: (no name)', icon: '🗂️', extra: 1, where: '', parts }, ...keep];
      markDeleted(data, id);
      const rem = estRecords(data, staff);
      if (rem.length) data.activeBoqClientId = rem[0].id;
      else { const fid = uid('est'); data.customEstimates.push({ id: fid, estimateNo: 'EST-2026-041', clientName: 'New Client Estimate' }); data.activeBoqClientId = fid; ensureBoq(data, fid); }
    } else ensureBoq(data, id);
  });
  if (!saved) { toast('Could not delete: this device could not save. Its storage may be full. Try again, or delete it on the laptop.'); return; }
  toast(standalone ? 'Estimate deleted' : 'Estimate cleared', { label: 'Undo', run: () => { saveStudio(data => { if (!data.boqs) data.boqs = {}; unmarkDeleted(data, id); if (before) data.boqs[id] = before; if (standalone && !(data.customEstimates || []).some((x: any) => x && x.id === id)) { const tr = (data.trash || []).find((e: any) => e && e.id === trId); const p = tr && tr.parts.find((x: any) => x.t === 'arr'); if (p) data.customEstimates.splice(Math.min(p.idx, data.customEstimates.length), 0, p.item); } data.trash = (data.trash || []).filter((e: any) => !e || e.id !== trId); data.activeBoqClientId = id; }); toast('Estimate restored'); } });
}
export function saveRevision(id: string, labelIn: string, noteIn: string, staff: any) {
  const label = labelIn.trim() || 'V1', note = noteIn.trim() || 'Client update'; let no = '';
  boqChange(id, ({ boq }) => {
    if (!Array.isArray(boq.revisions)) boq.revisions = [];
    const base = (boq.estimateNo || 'EST-2026-041').replace(/-(?:Rev|V)\d+$/i, ''); boq.estimateNo = `${base}-${label.replace(/\s+/g, '')}`; boq.currentRevision = label; no = boq.estimateNo;
    const now = new Date(); const savedAt = now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) + ', ' + now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    boq.revisions.unshift({ id: uid('rev'), label, note, savedAt, savedBy: `${staff.name} (${staff.email})`, totals: { A: summary(boq.versions.A).grandTotal, B: summary(boq.versions.B).grandTotal, C: summary(boq.versions.C).grandTotal }, snapshot: { estimateNo: boq.estimateNo, versions: JSON.parse(JSON.stringify(boq.versions)) } });
  }, false);
  toast(`Saved snapshot ${label} (${no})`);
}
export { CATALOG_CATEGORIES, catInSeg, catSeg, tierRate, tierSpecs, catChange };
/** "↩ Restore" a saved version (the studio app's data-restore-revision). */
export function restoreRevision(id: string, revId: string) {
  let rev: any = null;
  boqChange(id, ({ boq }) => { rev = (boq.revisions || []).find((r: any) => r.id === revId); if (!rev || !rev.snapshot) return false; boq.versions = JSON.parse(JSON.stringify(rev.snapshot.versions)); boq.estimateNo = rev.snapshot.estimateNo || boq.estimateNo; boq.currentRevision = rev.label; }, false);
  if (rev) toast(`Restored ${rev.label} (${rev.note})`);
}
export function deleteRevision(id: string, revId: string) {
  boqChange(id, ({ boq }) => { boq.revisions = (boq.revisions || []).filter((r: any) => r.id !== revId); }, false);
  toast('Revision snapshot deleted');
}
