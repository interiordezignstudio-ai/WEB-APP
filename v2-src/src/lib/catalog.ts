/* eslint-disable @typescript-eslint/no-explicit-any */
// Item catalog — same items, rates and rules as the studio app's Item Catalog.
import { saveStudio, toast, uid } from './save';
import { engine } from './studio';
import { trashArr } from './selections';
import { STARTER_CATALOG } from './catalogStarter';

export const CATALOG_CATEGORIES = ['Carpentry & Wardrobes', 'PU & Veneer Finishes', 'Modular Kitchen', 'False Ceiling & POP', 'Electrical & Lighting', 'Civil & Tiling', 'Painting & Wallpapers'];
export const CAT_UNITS = ['sq ft', 'cu ft', 'rft', 'nos', 'trips', 'lump sum'];
export const SEG_RATE_KEYS = ['baseCost', 'materialRate', 'labourRate', 'sellingRate', 'materialRateB', 'labourRateB', 'rateB', 'materialRateC', 'labourRateC', 'rateC'];
export const SEG_LABEL: Record<string, string> = { residential: 'Residential', commercial: 'Commercial' };
const TIER_DEFAULT_PCT: Record<string, number> = { A: 0, B: 20, C: 45 };
export function tierPct(state: any, k: string) { if (k === 'A') return 0; const saved = (((state.studioProfile || {}).tiers || {})[k] || {}); const pct = saved.pct !== undefined ? saved.pct : TIER_DEFAULT_PCT[k]; return Math.round((Number(pct) || 0) * 10) / 10; }
export const tierMult = (state: any, k: string) => 1 + tierPct(state, k) / 100;
export const catSeg = (item: any, seg: string) => (seg === 'commercial' && item && item.com ? { ...item, ...item.com } : item);
export const catInSeg = (item: any, seg: string) => { const sg = (item && item.segment) || 'both'; return sg === 'both' || sg === seg; };
export const hasComRates = (item: any) => Boolean(item && item.com && SEG_RATE_KEYS.some(k => Number(item.com[k]) > 0));
export function tierRate(state: any, ci: any, k: string) {
  if (k === 'B' && Number(ci.rateB) > 0) return Math.round(Number(ci.rateB));
  if (k === 'C' && Number(ci.rateC) > 0) return Math.round(Number(ci.rateC));
  return Math.round((Number(ci.sellingRate) || 0) * tierMult(state, k));
}
function upgradeSpec(base: string, k: string) {
  const clean = String(base || '').trim();
  if (!clean || k === 'A') return clean;
  if (k === 'B') return clean.replace(/1mm matte (?:exterior )?laminate/gi, '1.5mm High-Gloss Acrylic / Matte PU Duco finish').replace(/matte laminate/gi, 'Matte PU Duco / High-Gloss Acrylic finish').replace(/suede headboard/gi, 'quilted velvet headboard with PU side trims');
  return clean.replace(/1mm matte (?:exterior )?laminate/gi, '4mm Natural Teak/Oak Veneer with Satin PU & PVD Brass inlay').replace(/matte laminate/gi, 'Natural Burma Teak Veneer with Satin PU & Brass inlay').replace(/Hettich/gi, 'Blum Legrabox / Hettich').replace(/suede headboard/gi, 'bespoke Italian leatherette tufted headboard with brass inlays');
}
export function tierSpecs(ci: any, k: string) {
  if (k === 'B' && String(ci.specsB || '').trim()) return String(ci.specsB).trim();
  if (k === 'C' && String(ci.specsC || '').trim()) return String(ci.specsC).trim();
  return upgradeSpec(ci.specs || '', k);
}
// The studio app keeps the catalog in its own storage key as well as in the main data, prefers that copy
// when it starts, and writes both on every save. The new app does exactly the same.
function readUniversal(): any[] | null {
  const E = engine(); if (!E) return null;
  try { const raw = localStorage.getItem(E.UNIVERSAL_CATALOG_KEY); const a = raw ? JSON.parse(raw) : null; return Array.isArray(a) ? a : null; } catch { return null; }
}
export function catalog(s: any): any[] { const u = readUniversal(); if (u && u.length) return u; return Array.isArray(s.catalog) ? s.catalog : []; }
/** Save a catalog change: same as saveStudio, then the catalog's own key is written too (as the studio app does). */
export function catChange(fn: (data: any) => void | false): boolean {
  const ok = saveStudio(data => { data.catalog = catalog(data); return fn(data); });
  if (!ok) return false;
  const E = engine();
  try { const main = JSON.parse(localStorage.getItem(E.STORAGE_KEY) || '{}'); if (Array.isArray(main.catalog)) localStorage.setItem(E.UNIVERSAL_CATALOG_KEY, JSON.stringify(main.catalog)); } catch { /* the main data is saved; the studio app rewrites this key on its next save */ }
  return true;
}
function nextCode(list: any[]) { const nums = list.map(c => Number(String(c.code || '').replace(/\D/g, '')) || 0); return `CAT-${Math.max(100, ...nums) + 1}`; }

export type Rates = Record<string, string>;
export type PartDim = { len: string; ht: string; qty: string };
export type CatDraft = { parts: string[]; partDims: Record<string, PartDim>; ownToo: boolean; id: string; code: string; segment: string; category: string; name: string; specs: string; specsB: string; specsC: string; unit: string; labourOnly: boolean; qty: string; len: string; ht: string; active: string; rates: { residential: Rates; commercial: Rates | null } };
const s0 = (v: any) => (Number(v) ? String(v) : '');
const ratesOf = (o: any): Rates => ({ baseCost: String(Number(o.baseCost) || 0), materialRate: String(Number(o.materialRate) || 0), labourRate: String(Number(o.labourRate) || 0), sellingRate: String(Number(o.sellingRate) || 0), materialRateB: s0(o.materialRateB), labourRateB: s0(o.labourRateB), rateB: s0(o.rateB), materialRateC: s0(o.materialRateC), labourRateC: s0(o.labourRateC), rateC: s0(o.rateC) });
/** Rates as numbers, with the same fill-ins the studio app applies. */
export function readRates(r: Rates) {
  const o: any = {}; SEG_RATE_KEYS.forEach(k => { o[k] = Number(r[k]) || 0; });
  if (!o.sellingRate) o.sellingRate = o.materialRate + o.labourRate;
  if (!o.rateB && o.materialRateB + o.labourRateB > 0) o.rateB = o.materialRateB + o.labourRateB;
  if (!o.rateC && o.materialRateC + o.labourRateC > 0) o.rateC = o.materialRateC + o.labourRateC;
  return o;
}
const writeRates = (o: any): Rates => Object.fromEntries(SEG_RATE_KEYS.map(k => { const v = Number(o[k]) || 0; return [k, v ? String(v) : /B$|C$/.test(k) ? '' : '0']; }));
export function catDraft(item: any, viewSeg: string): CatDraft {
  const own = item && item.own; // a combo with its own rate too: its own part (e.g. the bed box)
  const base = own ? ratesOf(own) : item ? ratesOf(item) : { baseCost: '1200', materialRate: '1250', labourRate: '550', sellingRate: '1800', materialRateB: '', labourRateB: '', rateB: '', materialRateC: '', labourRateC: '', rateC: '' };
  const res = writeRates(readRates(base));
  return {
    parts: item && Array.isArray(item.parts) ? item.parts.slice() : [], ownToo: Boolean(own),
    partDims: item && Array.isArray(item.parts) ? Object.fromEntries(item.parts.map((pid: string) => { const o = (item.partDims || {})[pid];
      // combos saved before parts had their own sizes start at the combo's size
      return [pid, o ? { len: String(o.len || 0), ht: String(o.ht || 0), qty: String(o.qty || 1) } : { len: String(item.defaultLen || 0), ht: String(item.defaultHt || 0), qty: String(item.defaultQty || 1) }]; })) : {},
    id: item ? item.id : '', code: item ? item.code : '', segment: (item && item.segment) || (viewSeg === 'commercial' && !item ? 'commercial' : 'both'),
    category: item ? item.category : CATALOG_CATEGORIES[0], name: item ? item.name : '', specs: own ? own.specs || '' : item ? item.specs || '' : '', specsB: own ? own.specsB || '' : item ? item.specsB || '' : '', specsC: own ? own.specsC || '' : item ? item.specsC || '' : '',
    unit: item ? item.unit : 'sq ft', labourOnly: Boolean(item && item.labourOnly), qty: String(own ? own.qty || 1 : item ? item.defaultQty || 1 : 1), len: String(own ? own.len || 0 : item ? item.defaultLen || 0 : 7), ht: String(own ? own.ht || 0 : item ? item.defaultHt || 0 : 7),
    active: viewSeg === 'commercial' ? 'commercial' : 'residential',
    rates: { residential: res, commercial: (own ? hasComRates(own) : item && hasComRates(item)) ? writeRates(readRates({ ...base, ...(own || item).com })) : null },
  };
}
/** Rates shown in the window for a segment — commercial starts as a copy of residential. */
export const ratesFor = (d: CatDraft, seg: string) => (seg === 'commercial' ? d.rates.commercial || writeRates(readRates(d.rates.residential)) : d.rates.residential);
export function autofillBC(state: any, r: Rates): Rates {
  const matA = Number(r.materialRate) || 0, labA = Number(r.labourRate) || 0, totA = Number(r.sellingRate) || matA + labA;
  const out = { ...r };
  (['B', 'C'] as const).forEach(k => { const m = tierMult(state, k); const mat = Math.round(matA * m), lab = Math.round(labA * m); out['materialRate' + k] = mat ? String(mat) : ''; out['labourRate' + k] = lab ? String(lab) : ''; out['rate' + k] = String(mat || lab ? mat + lab : Math.round(totA * m)); });
  return out;
}
// ---- combo items: an item made of other catalog items (e.g. wardrobe = carcass + shutters) ----
// Each part keeps its own rates in the catalog; the combo's rates and specifications are worked out from its parts
// and saved on the combo like any other item, so estimates (and the studio app) use it as a normal item.
export const isCombo = (it: any) => Boolean(it && Array.isArray(it.parts) && it.parts.length);
export function comboParts(list: any[], ids: string[]) { return (ids || []).map(id => list.find(x => x.id === id)).filter(x => x && !isCombo(x)); }
/** One option's numbers for a combo: total, and material / labour when every part has them. */
export function comboTier(state: any, parts: any[], seg: string, k: string) {
  const ps = parts.map(p => catSeg(p, seg)); const sfx = k === 'A' ? '' : k;
  const sum = (f: (p: any) => number) => ps.reduce((t, p) => t + (Number(f(p)) || 0), 0);
  const split = k === 'A' || ps.every(p => Number(p['materialRate' + sfx]) > 0 || Number(p['labourRate' + sfx]) > 0);
  return { total: sum(p => tierRate(state, p, k)), mat: split ? sum(p => p['materialRate' + sfx]) : 0, lab: split ? sum(p => p['labourRate' + sfx]) : 0, each: ps.map(p => ({ name: p.name, rate: tierRate(state, p, k) })) };
}
/** The parts of a combo as an estimate line keeps them, for one option: name, specifications and rate. */
export function comboLineParts(state: any, c: any, list: any[], seg: string, k: string) {
  const parts = comboParts(list, c && c.parts); if (!parts.length) return undefined;
  const tp = (x: any, f: string) => (k !== 'A' && Number(x[f + k]) > 0 ? Number(x[f + k]) : Math.round((Number(x[f]) || 0) * tierMult(state, k)));
  const own = c.own ? [{ ...c.own, id: c.id, name: c.name, unit: c.unit, labourOnly: c.labourOnly, own: true }] : [];
  return [...own, ...parts].map((p: any) => { const x = catSeg(p, seg); return { cid: p.id, ...(p.own ? { own: true } : {}), name: p.name, specs: tierSpecs(x, k), rate: tierRate(state, x, k), unit: x.unit || 'sq ft', mat: x.labourOnly ? 0 : tp(x, 'materialRate'), lab: tp(x, 'labourRate') }; });
}
/** Fill a combo's rates and specifications from its parts (the parts' rates as they are now). */
export function comboFill(state: any, c: any, list: any[]) {
  const parts0 = comboParts(list, c.parts); if (!parts0.length) return;
  const parts = c.own ? [{ ...c.own, name: c.name, unit: c.unit }, ...parts0] : parts0;
  const rates = (seg: string) => {
    const o: any = { baseCost: parts.reduce((t, p) => t + (Number(catSeg(p, seg).baseCost) || 0), 0) };
    (['A', 'B', 'C'] as const).forEach(k => { const t = comboTier(state, parts, seg, k); const sfx = k === 'A' ? '' : k; o['materialRate' + sfx] = t.mat; o['labourRate' + sfx] = t.lab; o[k === 'A' ? 'sellingRate' : 'rate' + k] = t.total; });
    return o;
  };
  Object.assign(c, rates('residential'));
  if (parts.some(hasComRates)) c.com = rates('commercial'); else delete c.com;
  (['A', 'B', 'C'] as const).forEach(k => {
    const t = comboTier(state, parts, 'residential', k);
    void t;
    const lines = parts.map(p => { const sp = tierSpecs(p, k); return sp ? `${p.name}: ${sp}` : ''; }).filter(Boolean);
    c[k === 'A' ? 'specs' : 'specs' + k] = lines.join('\n');
  });
}
export function saveCatItem(d: CatDraft): string {
  const name = d.name.trim(); if (!name) return 'Add the item title';
  const unit = d.unit || 'sq ft';
  const len = Number(d.len) || 0, ht = Number(d.ht) || 0;
  const qty = unit === 'sq ft' && len > 0 && ht > 0 ? Number((len * ht).toFixed(2)) : Number(d.qty) || 1;
  const res = readRates(d.rates.residential);
  let com: any = d.rates.commercial ? readRates(d.rates.commercial) : null;
  if (com && SEG_RATE_KEYS.every(k => (Number(com[k]) || 0) === (Number(res[k]) || 0))) com = null;
  let saved = '';
  const ok = catChange(data => {
    const payload: any = {
      id: d.id || uid('cat'), code: d.code.trim() || nextCode(data.catalog), category: d.category || CATALOG_CATEGORIES[0], name,
      specs: d.specs.trim(), specsB: d.specsB.trim(), specsC: d.specsC.trim(), unit, defaultLen: len, defaultHt: ht, defaultQty: qty,
      baseCost: 0, materialRate: 0, labourRate: 0, sellingRate: 0, materialRateB: 0, labourRateB: 0, rateB: 0, materialRateC: 0, labourRateC: 0, rateC: 0,
      labourOnly: d.labourOnly, segment: d.segment || 'both',
    };
    Object.assign(payload, res);
    if (com) payload.com = com;
    const parts = (d.parts || []).filter(id => id !== payload.id);
    if (parts.length) {
      payload.parts = parts;
      // its own rate too (e.g. the bed box, with the headboard as a part)
      if (d.ownToo) { payload.own = { ...res, ...(com ? { com } : {}), specs: payload.specs, specsB: payload.specsB, specsC: payload.specsC, len, ht, qty }; delete payload.com; }
      comboFill(data, payload, data.catalog);
      // each part's own default size (e.g. carcass 6.3 × 3.3, shutters 6.3 × 3.5)
      payload.partDims = Object.fromEntries(parts.map(pid => { const pd = (d.partDims || {})[pid] || { len: d.len, ht: d.ht, qty: d.qty }; const part = data.catalog.find((x: any) => x.id === pid);
        const l = Number(pd.len) || 0, h = Number(pd.ht) || 0, sq = ((part && part.unit) || 'sq ft') === 'sq ft' && l > 0 && h > 0;
        return [pid, { len: l, ht: h, qty: sq ? Number((l * h).toFixed(2)) : Number(pd.qty) || 1 }]; }));
      if (payload.own) payload.partDims[payload.id] = { len, ht, qty };
    }
    if (d.id) { const i = data.catalog.findIndex((c: any) => c.id === d.id); if (i < 0) return false; data.catalog[i] = payload; } else data.catalog.push(payload);
    // combos made with this item follow its new rates
    data.catalog.forEach((c: any) => { if (isCombo(c) && c.parts.includes(payload.id)) comboFill(data, c, data.catalog); });
    saved = payload.name;
  });
  if (!ok) return 'Could not save. Please try again.';
  toast(`Saved “${saved}” to Master Catalog`);
  return '';
}
export function dupCatItem(id: string) {
  let name = '';
  catChange(data => { const orig = data.catalog.find((c: any) => c.id === id); if (!orig) return false; const copy = JSON.parse(JSON.stringify(orig)); delete copy._mt; copy.id = uid('cat'); copy.code = nextCode(data.catalog); copy.name = `${orig.name} (Copy)`; data.catalog.push(copy); name = copy.name; });
  if (name) toast(`Duplicated as “${name}”`);
}
export function deleteCatItem(id: string, me: any) {
  let snap: any = null, at = -1, tid = '';
  if (!catChange(data => { const l = data.catalog; at = l.findIndex((c: any) => c.id === id); if (at < 0) return false; snap = l[at]; data.catalog = l.filter((c: any) => c.id !== id); tid = trashArr(data, 'catalog', at, snap, `Catalog item: ${snap.name}`, '📦', '', me); })) return;
  toast('Item removed from Master Catalog', { label: 'Undo', run: () => catChange(data => { if (!data.catalog.some((c: any) => c.id === id)) data.catalog.splice(Math.min(at, data.catalog.length), 0, snap); data.trash = (data.trash || []).filter((x: any) => x.id !== tid); }) });
}
function normStarter(item: any) {
  const rate = Number(item.sellingRate) || 0; const mat = Math.round(rate * 0.68);
  return { specs: '', specsB: '', specsC: '', materialRate: mat, labourRate: Math.max(0, rate - mat), materialRateB: 0, labourRateB: 0, rateB: 0, materialRateC: 0, labourRateC: 0, rateC: 0, ...item };
}
export function loadStarter() {
  let added = 0;
  catChange(data => {
    const names = new Set(data.catalog.map((c: any) => String(c.name || '').trim().toLowerCase()));
    const ids = new Set(data.catalog.map((c: any) => c.id));
    STARTER_CATALOG.map(x => normStarter(JSON.parse(JSON.stringify(x)))).forEach(item => { if (names.has(item.name.trim().toLowerCase())) return; if (ids.has(item.id)) item.id = uid('cat'); data.catalog.push(item); added++; });
    if (!added) return false;
  });
  toast(added > 0 ? `Added ${added} Pune starter item${added === 1 ? '' : 's'} to your catalog` : 'All Pune starter items are already in your catalog');
}
