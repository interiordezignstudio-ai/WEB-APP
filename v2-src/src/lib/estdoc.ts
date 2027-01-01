/* eslint-disable @typescript-eslint/no-explicit-any */
// Estimate documents — port of the studio app's buildBoqPreviewHtml (one option), buildThreeVersionComparisonHtml
// (3 options) and buildEstimateAppendixHtml (specifications & terms), drawn by the shared document maker.
import { formatINR } from './home';
import { bankRowsFor } from './backup';
import { pfData, refLink } from './portfolio';
import { tierPct } from './catalog';
import { getDateOffset } from './tasks';
import { lineAmt, roomPrintsSplit, roomRateTotals, itemMatLab, rateSource, boqChange, ensureBoq, syncAll, combinedFeeLabel, feesCombinedOn, roomAmt, summary, tierCfg, KEYS } from './boq';
import { saveStudio, toast } from './save';
import { DEFAULT_TIER_SPECS, DEFAULT_TIER_TERMS, processFromText, processSteps, processSvg, processToText } from './estdefaults';
export { processSteps, processSvg, processToText, processFromText };
import type { Spec, SpecBlock, SpecCol } from './docspec';

type Kind = 'specs' | 'terms';
type Row = { type: 'heading'; text: string } | { type: 'row'; label: string; text: string };

// ---- specifications & terms ----
export function parseAppendixText(text: string): Row[] {
  return String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(line => {
    if (/^#{1,3}\s+/.test(line)) return { type: 'heading', text: line.replace(/^#{1,3}\s+/, '') } as Row;
    const clean = line.replace(/^(\d+[.)]|[-•*])\s+/, '');
    const i = clean.indexOf(':');
    if (i > 0 && i <= 48) return { type: 'row', label: clean.slice(0, i).trim(), text: clean.slice(i + 1).trim() } as Row;
    return { type: 'row', label: '', text: clean } as Row;
  });
}
export function studioTierTemplate(state: any, kind: Kind, tier: string): string {
  const prof = state.studioProfile || {};
  const saved = prof[`${kind}Templates`];
  if (saved && typeof saved[tier] === 'string') return saved[tier];
  if (tier === 'A' && typeof prof[`${kind}Template`] === 'string') return prof[`${kind}Template`];
  return ((kind === 'specs' ? DEFAULT_TIER_SPECS : DEFAULT_TIER_TERMS) as any)[tier] || '';
}
export function tierAppendixText(state: any, boq: any, kind: Kind, tier: string) {
  const ver = boq && boq.versions ? boq.versions[tier] : null;
  if (ver && typeof ver[`${kind}Text`] === 'string') return { text: ver[`${kind}Text`] as string, custom: true };
  if (tier === 'A' && boq && typeof boq[`${kind}Text`] === 'string') return { text: boq[`${kind}Text`] as string, custom: true };
  return { text: studioTierTemplate(state, kind, tier), custom: false };
}
function mergeTierRows(state: any, boq: any, kind: Kind) {
  const order: string[] = []; const map = new Map<string, any>();
  KEYS.forEach(t => {
    let lastHeading = '';
    parseAppendixText(tierAppendixText(state, boq, kind, t).text).forEach((r, idx) => {
      if (r.type === 'heading') { lastHeading = r.text; const key = 'h:' + r.text.toLowerCase(); if (!map.has(key)) { map.set(key, { type: 'heading', text: r.text }); order.push(key); } return; }
      const key = r.label ? 'r:' + lastHeading.toLowerCase() + '|' + r.label.toLowerCase() : 'n:' + t + idx;
      if (!map.has(key)) { map.set(key, { type: 'row', label: r.label, byTier: {} }); order.push(key); }
      map.get(key).byTier[t] = r.text;
    });
  });
  return order.map(k => { const e = map.get(k); if (e.type === 'row') { const vals = KEYS.map(t => e.byTier[t] || ''); e.same = vals.every(v => v === vals[0]); } return e; });
}
function appendixBlocks(state: any, boq: any, mode: string): SpecBlock[] {
  const cmp = mode === 'compare'; const tier = cmp ? 'A' : mode;
  const showSpecs = boq.showSpecs !== false, showTerms = boq.showTerms !== false, showSign = boq.showSign !== false;
  const tierTitle = (t: string) => (boq.versions && boq.versions[t] && boq.versions[t].title) || `Option ${t}`;
  const note = cmp ? undefined : tierTitle(tier);
  const out: SpecBlock[] = [];
  if (showSpecs) {
    const title = 'Material Specifications & Craftsmanship Benchmark';
    if (cmp) {
      const rows = mergeTierRows(state, boq, 'specs');
      if (rows.length) out.push({ type: 'kv', title, heads: KEYS.map(tierTitle), rows: rows.map((r: any) => r.type === 'heading' ? { h: r.text } : { l: r.label, cells: r.same ? [r.byTier.A || ''] : KEYS.map(t => r.byTier[t] || '') }) });
    } else {
      const rows = parseAppendixText(tierAppendixText(state, boq, 'specs', tier).text);
      if (rows.length) out.push({ type: 'kv', title, note, rows: rows.map(r => r.type === 'heading' ? { h: r.text } : { l: r.label, cells: [r.text] }) });
    }
  }
  if (showTerms) {
    const title = 'Notes & Terms of Agreement';
    if (cmp) {
      const rows = mergeTierRows(state, boq, 'terms');
      if (rows.length) out.push({ type: 'terms', title, rows: rows.map((r: any) => r.type === 'heading' ? { h: r.text } : r.same ? { l: r.label, t: r.byTier.A || '' } : { l: r.label, by: KEYS.filter(t => r.byTier[t]).map(t => [t, r.byTier[t]] as [string, string]) }) });
    } else {
      const rows = parseAppendixText(tierAppendixText(state, boq, 'terms', tier).text);
      if (rows.length) out.push({ type: 'terms', title, note, rows: rows.map(r => r.type === 'heading' ? { h: r.text } : { l: r.label, t: r.text }) });
    }
  }
  if (showSign && (showSpecs || showTerms)) {
    const studio = (state.studioProfile && state.studioProfile.name) || 'Interior Dezign Studio';
    out.push({ type: 'signs', boxes: [['For the Studio', `${studio} — Authorised Signatory`], ['Accepted by the Client', boq.clientName || 'Client']], note: `By signing, the client confirms they have read and agree to the specifications, notes and terms above${cmp ? ' for the option they select' : ''}.` });
  }
  return out;
}

// ---- what the PDF shows (labour-only lines marked, a hidden discount folded into the rates) ----
function pdfVersionDiscount(v: any) {
  const sm = summary(v);
  if (!(sm.discount > 0) || v.discountShow !== false) return v;
  const f = sm.discountFactor; const c = JSON.parse(JSON.stringify(v));
  (c.rooms || []).forEach((r: any) => (r.items || []).forEach((it: any) => {
    it.rate = Math.round((Number(it.rate) || 0) * f * 100) / 100;
    ['materialRate', 'labourRate'].forEach(k => { if (Number(it[k])) it[k] = Math.round(Number(it[k]) * f * 100) / 100; });
  }));
  const ff = sm.discountOn === 'work' ? 1 : f;
  if (sm.designFee > 0) { c.designFeeType = 'fixed'; c.designFeeVal = Math.round(sm.designFee * ff * 100) / 100; }
  if (sm.execFee > 0) { c.execFeeType = 'fixed'; c.execFeeVal = Math.round(sm.execFee * ff * 100) / 100; }
  c.discountVal = 0;
  return c;
}
export function pdfVersion(v: any) {
  if (!v) return v;
  if ((v.rooms || []).some((r: any) => (r.items || []).some((it: any) => it.labourOnly))) {
    const m = JSON.parse(JSON.stringify(v));
    m.rooms.forEach((r: any) => (r.items || []).forEach((it: any) => { if (it.labourOnly && !/labour only/i.test(it.desc || '')) it.desc = `${it.desc || ''} (Labour only)`.trim(); }));
    return pdfVersionDiscount(m);
  }
  return pdfVersionDiscount(v);
}
const displayBoq = (boq: any) => { const vs: any = {}; Object.keys(boq.versions || {}).forEach(k => { vs[k] = pdfVersion(boq.versions[k]); }); return { ...boq, versions: vs }; };
const n2 = (v: any) => Number((Number(v) || 0).toFixed(2));
const pctOf = (t: any) => (t || 'pct') !== 'fixed';
function feeLines(ver: any, sm: any): [string, number][] {
  if (feesCombinedOn(ver)) {
    const tot = (sm.designFee || 0) + (sm.execFee || 0); if (!(tot > 0)) return [];
    const tag = pctOf(ver.designFeeType) && pctOf(ver.execFeeType) ? ` (${n2(n2(ver.designFeeVal) + n2(ver.execFeeVal))}%)` : '';
    return [[combinedFeeLabel(ver) + tag, tot]];
  }
  const out: [string, number][] = [];
  if (sm.designFee > 0) out.push([`Design Fee${pctOf(ver.designFeeType) ? ` (${n2(ver.designFeeVal)}%)` : ''}`, sm.designFee]);
  if (sm.execFee > 0) out.push([`Site Execution Fee${pctOf(ver.execFeeType) ? ` (${n2(ver.execFeeVal)}%)` : ''}`, sm.execFee]);
  return out;
}
const refTiers = (state: any) => { const have = new Set(pfData(state).items.filter((x: any) => x.tier).map((x: any) => x.tier)); return KEYS.filter(k => have.has(k)); };
function refBlock(state: any, keys: string[]): SpecBlock[] {
  const ks = keys.filter(k => (refTiers(state) as string[]).includes(k)); if (!ks.length) return [];
  return [{ type: 'links', items: ks.map(k => { const t = tierCfg(state, k); return { kicker: `SEE HOW OPTION ${k} LOOKS`, title: t.name, sub: ks.length === 1 ? t.scope : undefined, url: refLink(k) }; }) }];
}
const processBlock = (state: any, boq: any): SpecBlock[] => { if (boq.showProcess === false) return []; const st = processSteps(state); return st.length ? [{ type: 'svg', svg: processSvg(st) }] : []; };
const clientOf = (state: any, id: string) => (state.clients || []).find((c: any) => c.id === id);
export const boqDocTitle = (boq: any) => (boq && boq.ongoingType === 'extra' ? 'ADDITIONAL WORK' : boq && boq.ongoingType === 'running' ? 'RUNNING ESTIMATE & BOQ' : boq && boq.isFinal ? 'FINAL ESTIMATE & BOQ' : 'INTERIOR ESTIMATE & BOQ');

// PDF figures that add up: every printed amount is whole rupees, and each printed total is the sum of the printed
// figures above it. The Grand Total is the app's own (unchanged); any rupee left over shows as a "Round off" line.
const pLine = (it: any) => Math.round(lineAmt(it));
const pRoom = (r: any) => (r.items || []).reduce((s: number, it: any) => s + pLine(it), 0);
const signINR = (n: number) => (n < 0 ? '− ' : '+ ') + formatINR(Math.abs(n));
/** The printed figures of one option: lines and fees as printed (`sm`, the PDF's copy, where a hidden discount is
 *  folded into the rates); GST and the Grand Total from the app's own summary (`app`), so they match the payments. */
function printed(v: any, sm: any, app: any) {
  const sub = (v.rooms || []).reduce((s: number, r: any) => s + pRoom(r), 0);
  const fees = feeLines(v, sm).map(([l, a]) => [l, Math.round(a)] as [string, number]);
  const disc = sm.discountShown ? Math.round(sm.discount) : 0;
  const before = sub + fees.reduce((s, [, a]) => s + a, 0) - disc;
  const cgst = v.includeGst ? Math.round(app.cgst) : 0, sgst = v.includeGst ? Math.round(app.sgst) : 0;
  const grand = Math.round(app.grandTotal);
  return { sub, fees, disc, before, cgst, sgst, gst: cgst + sgst, grand, roundOff: grand - (before + cgst + sgst) };
}

/** One option of an estimate (the studio app's "Preview this option" / "Export PDF"). */
export function estimateSpec(state: any, id: string, boq: any, allowBreakdown = true): Spec {
  const client = clientOf(state, id); const k = boq.activeVersion || 'A';
  const v = pdfVersion(boq.versions[k]); const sm = summary(v);
  const name = boq.clientName || (client && client.name) || 'Valued Client';
  const contact = boq.clientContact || (client && client.phone) || '';
  const estNo = `${boq.estimateNo || 'EST-2026-041'} (Option ${k})`;
  const blocks: SpecBlock[] = [];
  const groups = (v.groups || []).length > 0;
  v.rooms.forEach((r: any, i: number) => {
    if (groups && r.group && (i === 0 || (v.rooms[i - 1].group || '') !== r.group)) blocks.push({ type: 'heading', band: true, text: r.group, right: `Section Total: ${formatINR(v.rooms.filter((x: any) => (x.group || '') === r.group).reduce((s: number, x: any) => s + pRoom(x), 0))}` });
    blocks.push({ type: 'heading', text: r.name, right: `Room Sub-Total: ${formatINR(pRoom(r))}` });
    // Opt in per room. Both layouts keep the same 186 mm printable width.
    const split = allowBreakdown && roomPrintsSplit(r);
    const cols: SpecCol[] = split ? [
      {label:'#',w:7}, {label:'Scope & specifications',w:49}, {label:'Dim (ft)',w:17,align:'right'},
      {label:'Qty',w:12,align:'right'}, {label:'Unit',w:12},
      {label:'Material',w:22,align:'right'}, {label:'Labour',w:21,align:'right'},
      {label:'Rate (₹)',w:21,align:'right'}, {label:'Amount (₹)',w:25,align:'right'}
    ] : [{ label: '#', w: 8 }, { label: 'Scope Description & Specifications', w: 76 }, { label: 'Dim (ft)', w: 19, align: 'right' }, { label: 'Qty', w: 15, align: 'right' }, { label: 'Unit', w: 16 }, { label: 'Rate (₹)', w: 25, align: 'right' }, { label: 'Amount (₹)', w: 27, align: 'right' }];
    let no = 0;
    const rows = (r.items || []).map((it: any) => {
      const kid = Boolean(it.kidOf) && (r.items || []).some((x: any) => x.id === it.kidOf);
      if (!kid) no++;
      const sub = it.specs ? ['Specifications: ' + it.specs] : [];
      const rates: string[] = [];
      if (split) {
        const source = rateSource(it);
        if (source === 'mismatch') {
          rates.push('—', '—');
          sub.push('Combined rate only');
        } else {
          const parts = itemMatLab(it);
          rates.push(formatINR(parts.matRate), formatINR(parts.labRate));
          if (source === 'estimated') sub.push('Estimated split');
        }
      }
      return { ...(kid ? {fill:'#FAFAF9'} : {}), cells:[
        kid ? '' : String(no), {main:(kid ? '↳ ' : '') + (it.desc || ''), sub:sub.join('\n')},
        it.len && it.ht && !(Number(it.factor) > 0) ? `${it.len} × ${it.ht}` : '—',
        String(it.qty ?? ''), it.unit || '', ...rates, formatINR(it.rate) + (it.labourOnly ? '\nLABOUR ONLY' : ''),
        formatINR(pLine(it))
      ] };
    });
    blocks.push({type:'table',cols,rows});
  });
  const pf = printed(v, sm, summary(boq.versions[k]));
  const tot: [string, string, any?][] = [['BOQ Work Sub-Total', formatINR(pf.sub)]];
  pf.fees.forEach(([l, a]) => tot.push([l, formatINR(a)]));
  if (sm.discountShown) tot.push([sm.discountLabel, `− ${formatINR(pf.disc)}`, { color: '#0F7457' }]);
  if (sm.designFee > 0 || sm.execFee > 0 || sm.discountShown) tot.push(['Total Before GST', formatINR(pf.before)]);
  if (v.includeGst && sm.gstBasis === 'material') tot.push(['GST charged on material value', formatINR(summary(boq.versions[k]).gstBase)]);
  if (v.includeGst) { tot.push(['CGST (9%)', formatINR(pf.cgst)]); tot.push(['SGST (9%)', formatINR(pf.sgst)]); }
  if (pf.roundOff) tot.push(['Round off', signINR(pf.roundOff)]);
  tot.push(['Grand Total', formatINR(pf.grand), { bold: true, fill: '#F8E9DF', color: '#A44A22' }]);
  blocks.push({ type: 'totals', rows: tot });
  if (v.rooms.some((r: any) => (r.items || []).some((x: any) => x.labourOnly))) blocks.push({ type: 'text', color: '#1D6A96', text: 'Lines marked LABOUR ONLY: the rate is for labour only — the material is supplied by the client.' });
  blocks.push(...refBlock(state, [k]), { type: 'bank', rows: bankRowsFor(state, 'estimate') }, ...processBlock(state, boq), ...appendixBlocks(state, boq, k));
  return {
    title: boqDocTitle(boq), docTitle: `${boq.estimateNo} (Option ${k}) — ${name}`,
    filename: `${boq.estimateNo || 'EST'}_Option_${k}_${name.replace(/\s+/g, '_')}`,
    info: { leftLabel: 'Prepared For (Client)', leftName: name, leftSub: contact ? `Contact: ${contact}` : '', rightLabel: 'Estimate & Option Details',
      rightLines: [v.title || `Option ${k}`, `Estimate No: ${estNo}`, `Date: ${boq.estimateDate || getDateOffset(0)}${boq.validUntil ? ` · Valid Until: ${boq.validUntil}` : ''}`],
      rows: [['Project / Site Address', boq.siteAddress || (client && client.address) || 'Pune, Maharashtra'], [`Scope of Work (${v.title || 'Option ' + k})`, v.scopeOfWork || 'Turnkey Interior Works']] },
    blocks, footer: true,
  };
}

/** All three options side by side (the studio app's "3-option comparison"). */
export function comparisonSpec(state: any, id: string, boq0: any, allowBreakdown = true): Spec {
  const boq = displayBoq(boq0); const client = clientOf(state, id);
  const name = boq.clientName || (client && client.name) || 'Valued Client';
  const addr = boq.siteAddress || (client && client.address) || 'Pune, Maharashtra';
  // A repeated room name must not borrow another room's disclosure setting.
  const rooms = new Map<string, {name:string; group:string; byTier:Record<string,any>}>();
  for (const k of KEYS) {
    const seen = new Map<string,number>();
    for (const room of boq.versions[k].rooms || []) {
      const group = room.group || '';
      const key = JSON.stringify([group,room.name]);
      const ordinal = (seen.get(key) || 0) + 1;
      seen.set(key,ordinal);
      const id = key + ':' + ordinal;
      if (!rooms.has(id)) rooms.set(id,{name:room.name,group,byTier:{}});
      rooms.get(id)!.byTier[k] = room;
    }
  }
  const sums: any = { A: summary(boq.versions.A), B: summary(boq.versions.B), C: summary(boq.versions.C) };
  const apps: any = { A: summary(boq0.versions.A), B: summary(boq0.versions.B), C: summary(boq0.versions.C) };
  const pfs: any = { A: printed(boq.versions.A, sums.A, apps.A), B: printed(boq.versions.B, sums.B, apps.B), C: printed(boq.versions.C, sums.C, apps.C) };
  const v = boq.versions.A; const any = (f: (s: any) => number) => KEYS.some(k => f(sums[k]) > 0);
  const fees: [string, (k: string) => number][] = feesCombinedOn(v) ? (any(x => x.designFee + x.execFee) ? [[combinedFeeLabel(v), k => sums[k].designFee + sums[k].execFee]] : [])
    : [any(x => x.designFee) ? ['Design Fee', (k: string) => sums[k].designFee] : null, any(x => x.execFee) ? ['Site Execution Fee', (k: string) => sums[k].execFee] : null].filter(Boolean) as any;
  const row = (l: string, f: (k: string) => any, o: any = {}) => ({ ...o, cells: [{ main: l }, ...KEYS.map(f)] });
  const cmpOff = (k: string) => pfs[k].grand - (pfs[k].sub + fees.reduce((s, [, a]) => s + Math.round(a(k)), 0) - (sums[k].discountShown ? pfs[k].disc : 0) + pfs[k].gst);
  const rows: any[] = [
    row('Finish Tier', k => boq.versions[k].title || `Option ${k}`, { bold: true }),
    row('Scope & Finish Tier', k => boq.versions[k].scopeOfWork || '—'),
    ...Array.from(rooms.values(), ({name,group,byTier}) => row(group ? group+' · '+name : name, k => {
      const rm = byTier[k];
      if (!rm) return '—';
      let sub = `${rm.items.length} ${rm.items.length === 1 ? "item" : "items"}`;
      if (allowBreakdown && roomPrintsSplit(rm)) {
        const parts = roomRateTotals(rm);
        if (!parts.mismatch) sub += '\nMaterial '+formatINR(parts.material)+'\nLabour '+formatINR(parts.labour)+(parts.estimated?'\nEstimated split':'');
      }
      return {main:formatINR(pRoom(rm)), sub};
    })),
    row('BOQ Work Sub-Total', k => ({ main: formatINR(pfs[k].sub) }), { fill: '#FAF9F6' }),
    ...fees.map(([l, a]) => row(l, k => formatINR(Math.round(a(k))))),
    ...(KEYS.some(k => sums[k].discountShown) ? [row('Discount', k => (sums[k].discountShown ? '− ' + formatINR(pfs[k].disc) : '—'))] : []),
    row(sums.A.gstBasis === 'material' ? 'GST (18% on material)' : 'GST (18%)', k => formatINR(pfs[k].gst)),
    ...(KEYS.some(k => cmpOff(k)) ? [row('Round off', k => (cmpOff(k) ? signINR(cmpOff(k)) : '—'))] : []),
    row('Grand Total (Incl. GST)', k => ({ main: formatINR(pfs[k].grand) }), { fill: '#F8E9DF' }),
  ];
  return {
    title: '3-OPTION ESTIMATE COMPARISON PROPOSAL', docTitle: `3-Option Comparison — ${name}`,
    filename: `${boq.estimateNo}_3_Option_Comparison_${name.replace(/\s+/g, '_')}`,
    info: { leftLabel: 'Prepared For', leftName: name, leftSub: `Site: ${addr}`, rightLabel: 'Proposal Reference', rightLines: [`Estimate No: ${boq.estimateNo}`, `Date: ${boq.estimateDate}${boq.validUntil ? ` · Valid Until: ${boq.validUntil}` : ''}`] },
    blocks: [
      { type: 'table', cols: [{ label: 'Comparison Parameter', w: 45 }, { label: 'Option A', w: 46 }, { label: 'Option B', w: 47 }, { label: 'Option C', w: 48 }], rows },
      ...refBlock(state, ['A', 'B', 'C']), { type: 'bank', rows: bankRowsFor(state, 'estimate') }, ...processBlock(state, boq), ...appendixBlocks(state, boq, 'compare'),
    ],
    footer: true,
  };
}

// ---- the specifications & terms editor (studio app: boq-appendix-card) ----
/** Typing in the box: this option of this estimate gets its own text. */
export const setAppendixText = (id: string, kind: Kind, text: string) => boqChange(id, ({ boq, v }) => { v[`${kind}Text`] = text; if (boq.activeVersion === 'A') delete boq[`${kind}Text`]; }, false);
export function saveAppendixDefault(id: string, kind: Kind, text: string) {
  let tier = 'A';
  boqChange(id, ({ boq, v, data }) => { tier = boq.activeVersion; if (!data.studioProfile) data.studioProfile = {}; const store = data.studioProfile[`${kind}Templates`] = data.studioProfile[`${kind}Templates`] || {}; store[tier] = text; delete v[`${kind}Text`]; if (tier === 'A') delete boq[`${kind}Text`]; }, false);
  toast(`Saved as Option ${tier} studio default — used on every estimate's Option ${tier}`);
}
export function resetAppendix(state: any, id: string, boq: any, kind: Kind) {
  const tier = boq.activeVersion || 'A';
  if (tierAppendixText(state, boq, kind, tier).custom && !window.confirm(`Replace Option ${tier}'s text in this estimate with your Option ${tier} studio default?`)) return;
  boqChange(id, ({ boq: b, v }) => { delete v[`${kind}Text`]; if (tier === 'A') delete b[`${kind}Text`]; }, false);
  toast(`Reset to Option ${tier} default`);
}
export function setAppendixFlag(id: string, key: 'showSpecs' | 'showTerms' | 'showSign' | 'showProcess', on: boolean) {
  boqChange(id, ({ boq }) => { boq[key] = on; }, false);
  toast(on ? 'Will be printed on the estimate' : 'Hidden from the estimate');
}
/** "Save steps" — the same steps on every estimate. */
export function saveProcess(text: string) {
  const steps = processFromText(text);
  if (steps.length < 3) { toast('Add at least 3 steps — one block per step, with an empty line between steps'); return false; }
  saveStudio(d => { if (!d.studioProfile) d.studioProfile = {}; d.studioProfile.process = steps; });
  toast(`Saved ${steps.length} steps — used on every estimate`); return true;
}
export function resetProcess() {
  if (!window.confirm('Use the standard 6 steps instead of your own?')) return false;
  saveStudio(d => { if (d.studioProfile) delete d.studioProfile.process; });
  toast('Standard steps restored'); return true;
}

// ---- Option A / B / C settings (studio defaults for every estimate) ----
export const TIER_START: Record<string, { name: string; title: string; scope: string; pct: number }> = {
  A: { name: 'Essential', title: 'Option A: Essential Laminate', scope: 'Essential 1mm Matte Laminate & BWP Marine Ply Package', pct: 0 },
  B: { name: 'Premium', title: 'Option B: Premium PU & Acrylic', scope: 'Premium High-Gloss Acrylic Kitchen & Matte PU Finish Package', pct: 20 },
  C: { name: 'Luxury', title: 'Option C: Luxury Veneer & Custom', scope: 'Bespoke Natural Veneer, Brass Inlay & Architectural Lighting Package', pct: 45 },
};
export type TierDraft = { name: string; title: string; scope: string; pct: number | string; specs: string; terms: string };
export function tierDrafts(state: any): Record<string, TierDraft> {
  const d: Record<string, TierDraft> = {};
  KEYS.forEach(k => { const t = tierCfg(state, k); d[k] = { name: t.name, title: t.title, scope: t.scope, pct: tierPct(state, k), specs: studioTierTemplate(state, 'specs', k), terms: studioTierTemplate(state, 'terms', k) }; });
  return d;
}
export const tierStarter = (k: string): TierDraft => ({ ...TIER_START[k], specs: (DEFAULT_TIER_SPECS as any)[k], terms: (DEFAULT_TIER_TERMS as any)[k] });
/** "Save defaults" / "Save & apply to <estimate>" (applyId). */
export function saveTierSettings(state: any, d: Record<string, TierDraft>, applyId: string | null) {
  const prevPct = { B: tierPct(state, 'B'), C: tierPct(state, 'C') }; let estNo = '';
  saveStudio(data => {
    const sp = data.studioProfile || (data.studioProfile = {});
    sp.tiers = sp.tiers || {}; sp.specsTemplates = sp.specsTemplates || {}; sp.termsTemplates = sp.termsTemplates || {};
    KEYS.forEach(k => {
      const x = d[k];
      sp.tiers[k] = { name: String(x.name || '').trim() || TIER_START[k].name, title: String(x.title || '').trim() || TIER_START[k].title, scope: String(x.scope || '').trim(), pct: k === 'A' ? 0 : Math.max(-90, Number(x.pct) || 0) };
      sp.specsTemplates[k] = x.specs; sp.termsTemplates[k] = x.terms;
    });
    if (applyId) {
      const boq = ensureBoq(data, applyId); estNo = boq.estimateNo || 'this estimate';
      KEYS.forEach(k => { const v = boq.versions && boq.versions[k]; if (!v) return; const t = tierCfg(data, k); v.title = t.title; if (t.scope) v.scopeOfWork = t.scope; delete v.specsText; delete v.termsText; });
      if (typeof boq.specsText === 'string' || typeof boq.termsText === 'string') { delete boq.specsText; delete boq.termsText; }
      if (!boq.isFinal && (prevPct.B !== tierPct(data, 'B') || prevPct.C !== tierPct(data, 'C'))) syncAll(data, boq, 'A');
    }
  });
  toast(applyId ? `Saved and applied to ${estNo}` : 'Option A, B & C defaults saved');
}

// ---- the whole project in one PDF: main estimate, then each additional-work estimate, then a summary ----
/** The client's main estimate as the PDF shows it: the approved final estimate, else the approved (or open) option. */
function projectMain(state: any, clientId: string): { boq: any; approved: boolean; label: string } | null {
  const boqs = state.boqs || {}; const c = clientOf(state, clientId); if (!c) return null;
  const fin = c.finalBoqId && boqs[c.finalBoqId] && boqs[c.finalBoqId].versions ? boqs[c.finalBoqId] : null;
  if (fin && fin.finalStatus === 'Approved') return { boq: { ...fin, activeVersion: 'A' }, approved: true, label: 'Final estimate' };
  const src = boqs[clientId]; if (!src || !src.versions) return null;
  const k = src.approvedVersion && src.versions[src.approvedVersion] ? src.approvedVersion : (src.activeVersion || 'A');
  return { boq: { ...src, activeVersion: k }, approved: Boolean(src.approvedVersion), label: `Main estimate · Option ${k}` };
}
/** The client's additional-work estimates, oldest first (the same list as estflow's ongoingOf, without importing it). */
const projectExtras = (state: any, clientId: string) => Object.entries(state.boqs || {})
  .filter(([, b]: [string, any]) => b && b.ongoingType === 'extra' && b.clientId === clientId && b.versions && b.versions.A)
  .map(([id, b]: [string, any]) => ({ id, b }))
  .sort((x, y) => String(x.b.made || '').localeCompare(String(y.b.made || '')));
export const hasProjectPdf = (state: any, clientId: string) => Boolean(clientId && projectMain(state, clientId) && projectExtras(state, clientId).length);

export function projectSpec(state: any, clientId: string, allowBreakdown = true): Spec {
  const main = projectMain(state, clientId)!; const extras = projectExtras(state, clientId);
  const client = clientOf(state, clientId); const mb = main.boq;
  const name = mb.clientName || (client && client.name) || 'Valued Client';
  const contact = mb.clientContact || (client && client.phone) || '';
  const parts = [{ id: clientId, boq: mb, approved: main.approved, label: main.label },
    ...extras.map(({ id, b }) => ({ id, boq: { ...b, activeVersion: 'A' }, approved: b.finalStatus === 'Approved', label: b.versions.A.title || 'Additional work' }))];
  const blocks: SpecBlock[] = [];
  const rows: [string, string, number][] = [];
  parts.forEach((p, i) => {
    const status = p.approved ? 'Approved' : 'Awaiting approval';
    const title = `${i + 1}. ${p.label}`;
    blocks.push({ type: 'heading', band: true, text: title, right: `${p.boq.estimateNo || ''}${p.boq.estimateDate ? ' · ' + p.boq.estimateDate : ''} · ${status}` });
    // the rooms, items and totals of this part, exactly as its own PDF prints them
    const own = estimateSpec(state, p.id, p.boq, allowBreakdown).blocks;
    const end = own.findIndex(b => b.type === 'totals');
    own.slice(0, end + 1).forEach(b => blocks.push(b.type === 'totals'
      ? { type: 'totals', rows: b.rows.map(r => r[0] === 'Grand Total' ? [`Total · ${p.label}`, r[1], r[2]] as [string, string, any?] : r) }
      : b));
    const note = own[end + 1]; if (note && note.type === 'text' && /LABOUR ONLY/.test(note.text)) blocks.push(note);
    rows.push([title.replace(/^\d+\. /, ''), status, Math.round(summary(p.boq.versions[p.boq.activeVersion]).grandTotal)]);
  });
  const approvedTotal = rows.filter(r => r[1] === 'Approved').reduce((s, r) => s + r[2], 0);
  const allTotal = rows.reduce((s, r) => s + r[2], 0);
  blocks.push({ type: 'heading', band: true, text: 'Project summary', right: 'All amounts include GST where charged' });
  blocks.push({ type: 'table', cols: [{ label: '#', w: 8 }, { label: 'Part of the project', w: 100 }, { label: 'Status', w: 40 }, { label: 'Amount (₹)', w: 38, align: 'right' }],
    rows: rows.map((r, i) => ({ cells: [String(i + 1), r[0], r[1], formatINR(r[2])] })) });
  const tot: [string, string, any?][] = [['Approved total', formatINR(approvedTotal), allTotal === approvedTotal ? { bold: true, fill: '#F8E9DF', color: '#A44A22' } : undefined]];
  if (allTotal !== approvedTotal) tot.push(['Total including work awaiting approval', formatINR(allTotal), { bold: true, fill: '#F8E9DF', color: '#A44A22' }]);
  blocks.push({ type: 'totals', rows: tot });
  const k = mb.activeVersion;
  blocks.push({ type: 'bank', rows: bankRowsFor(state, 'estimate') }, ...processBlock(state, mb), ...appendixBlocks(state, mb, k));
  const today = getDateOffset(0);
  return {
    title: 'COMPLETE PROJECT ESTIMATE', docTitle: `${mb.estimateNo} Complete project — ${name}`,
    filename: `${mb.estimateNo || 'EST'}_Complete_Project_${name.replace(/\s+/g, '_')}`,
    info: { leftLabel: 'Prepared For (Client)', leftName: name, leftSub: contact ? `Contact: ${contact}` : '', rightLabel: 'Project Estimate Details',
      rightLines: [`Main estimate + ${extras.length} additional-work estimate${extras.length === 1 ? '' : 's'}`, `Estimate No: ${mb.estimateNo || ''}`, `Date: ${today}`],
      rows: [['Project / Site Address', mb.siteAddress || (client && client.address) || 'Pune, Maharashtra'], ['Scope of Work', (mb.versions[k] && mb.versions[k].scopeOfWork) || 'Turnkey Interior Works']] },
    blocks, footer: true,
  };
}
