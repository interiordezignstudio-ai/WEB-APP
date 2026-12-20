// Vendors & rates. Strictly additive:
// - vendors: the SAME `state.vendors` records used by Payments / POs / site. Only new optional fields are added
//   (vtype, categories, contactPerson, email, city, gstin, paymentTerms, leadTime, preferred, notes);
//   name, phone, type, trade, work, bank are never removed or renamed.
// - vendorRates: a new top-level list of records with ids, so Drive sync merges it per record like every other list.
//   Old rates are kept inside each record's `history`.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { saveStudio, toast, uid } from './save';
import { trashArr } from './selections';
import { catalog } from './catalog';
import { DEFAULT_TRADES, tradeNames } from './paymain';

export const VTYPES = ['Supplier', 'Service Vendor', 'Contractor', 'Both'];
export const RATE_KINDS = ['Product', 'Service', 'Material + Labour'];
export const RATE_UNITS = ['sq ft', 'rft', 'nos', 'sheet', 'box', 'kg', 'litre', 'day', 'cu ft', 'set', 'trip', 'lump sum'];
export const GST_RATES = [0, 5, 12, 18, 28];

// existing payment type → vendor type (shown when a vendor has no vtype yet)
export const vtypeOf = (v: any) => v.vtype || (v.type === 'Vendor / supplier' ? 'Supplier' : v.type === 'Contractor' ? 'Contractor' : 'Service Vendor');
const payTypeOf = (vt: string) => (vt === 'Contractor' ? 'Contractor' : vt === 'Service Vendor' ? 'Labour' : 'Vendor / supplier');
export const catsOf = (v: any): string[] => (Array.isArray(v.categories) && v.categories.length ? v.categories : v.trade ? [v.trade] : []);
export const vendorsOf = (s: any): any[] => (Array.isArray(s.vendors) ? s.vendors : []);
export const ratesAll = (s: any): any[] => { const ids = new Set(vendorsOf(s).map(v => v.id)); return (Array.isArray(s.vendorRates) ? s.vendorRates : []).filter((r: any) => ids.has(r.vendorId)); };
export const ratesOf = (s: any, vendorId: string) => ratesAll(s).filter(r => r.vendorId === vendorId);
export const allTrades = (s: any) => { const set = new Map<string, string>(); [...tradeNames(s), ...vendorsOf(s).flatMap(catsOf)].forEach(t => { const k = String(t).trim(); if (k && !set.has(k.toLowerCase())) set.set(k.toLowerCase(), k); }); return [...set.values()]; };

const n = (x: any) => Number(x) || 0;
export const baseRate = (r: any) => (r.split ? n(r.mat) + n(r.lab) : n(r.rate));
/** Rate with GST, so labour without GST and items with GST compare fairly. */
export const landed = (r: any) => (r.gstIncl ? baseRate(r) : baseRate(r) * (1 + n(r.gstPct) / 100));
export const itemKey = (r: any) => `${String(r.item || '').trim().toLowerCase()}|${String(r.unit || '').toLowerCase()}`;
/** All vendors' rates for one item, cheapest first. Also the hook for estimates/catalog later. */
export function offersFor(s: any, key: string) { return ratesAll(s).filter(r => itemKey(r) === key).sort((a, b) => landed(a) - landed(b)); }
export function compareRows(s: any) {
  const g = new Map<string, any[]>(); ratesAll(s).forEach(r => { const k = itemKey(r); if (!g.has(k)) g.set(k, []); g.get(k)!.push(r); });
  return [...g.entries()].map(([key, list]) => ({ key, item: list[0].item, unit: list[0].unit, offers: list.sort((a, b) => landed(a) - landed(b)) })).sort((a, b) => b.offers.length - a.offers.length || String(a.item).localeCompare(String(b.item)));
}
export const isLowest = (s: any, r: any) => { const o = offersFor(s, itemKey(r)); return o.length > 1 && o[0].id === r.id; };
export const itemSuggestions = (s: any) => { const m = new Map<string, { name: string; unit: string; catalogId?: string }>(); catalog(s).forEach((c: any) => { if (c && c.name && !m.has(c.name.toLowerCase())) m.set(c.name.toLowerCase(), { name: c.name, unit: c.unit || '', catalogId: c.id }); }); ratesAll(s).forEach(r => { const k = String(r.item).toLowerCase(); if (!m.has(k)) m.set(k, { name: r.item, unit: r.unit }); }); return [...m.values()]; };

// ---- vendor ----
export type VDraft = { name: string; vtype: string; categories: string[]; contactPerson: string; phone: string; email: string; city: string; gstin: string; paymentTerms: string; leadTime: string; preferred: boolean; notes: string };
export const vDraft = (v: any): VDraft => ({ name: v?.name || '', vtype: v ? vtypeOf(v) : 'Supplier', categories: v ? catsOf(v) : [], contactPerson: v?.contactPerson || '', phone: v?.phone || '', email: v?.email || '', city: v?.city || '', gstin: v?.gstin || '', paymentTerms: v?.paymentTerms || '', leadTime: v?.leadTime || '', preferred: Boolean(v?.preferred), notes: v?.notes || '' });
export function saveVendorFull(id: string | null, d: VDraft): string {
  const t = (x: string) => String(x || '').trim();
  if (!t(d.name)) return 'Enter the vendor name';
  const cats = d.categories.map(t).filter(Boolean);
  const ok = saveStudio(data => {
    if (!Array.isArray(data.vendors)) data.vendors = [];
    let v = id ? data.vendors.find((x: any) => x.id === id) : null;
    if (id && !v) return false;
    if (!v) { v = { id: uid('v'), createdAt: new Date().toISOString(), type: payTypeOf(d.vtype), trade: cats[0] || '', work: '', bank: '' }; data.vendors.push(v); }
    Object.assign(v, { name: t(d.name), phone: t(d.phone), vtype: d.vtype, categories: cats, contactPerson: t(d.contactPerson), email: t(d.email), city: t(d.city), gstin: t(d.gstin).toUpperCase(), paymentTerms: t(d.paymentTerms), leadTime: t(d.leadTime), preferred: Boolean(d.preferred), notes: t(d.notes) });
    if (!v.trade && cats[0]) v.trade = cats[0];
    // new trades join the studio's trade list (as Payments does)
    if (cats.length) { if (!Array.isArray(data.trades)) data.trades = DEFAULT_TRADES.map((x, i) => ({ id: `trd_${i + 1}`, name: x })); cats.forEach(c => { if (!data.trades.some((x: any) => String(x.name).toLowerCase() === c.toLowerCase())) data.trades.push({ id: uid('tr'), name: c }); }); }
  });
  if (!ok) return 'Could not save. Please try again.';
  toast(`${t(d.name)} saved`);
  return '';
}
export function togglePreferred(id: string) { saveStudio(data => { const v = (data.vendors || []).find((x: any) => x.id === id); if (!v) return false; v.preferred = !v.preferred; }); }

// ---- rate ----
export type RDraft = { id: string | null; vendorId: string; item: string; catalogId: string; kind: string; spec: string; unit: string; split: boolean; rate: string; mat: string; lab: string; gstPct: string; gstIncl: boolean; moq: string; remarks: string };
export const rDraft = (vendorId: string, r?: any): RDraft => ({ id: r?.id || null, vendorId: r?.vendorId || vendorId, item: r?.item || '', catalogId: r?.catalogId || '', kind: r?.kind || 'Product', spec: r?.spec || '', unit: r?.unit || 'sq ft', split: Boolean(r?.split), rate: r && !r.split ? String(r.rate ?? '') : '', mat: r?.split ? String(r.mat ?? '') : '', lab: r?.split ? String(r.lab ?? '') : '', gstPct: String(r?.gstPct ?? 18), gstIncl: Boolean(r?.gstIncl), moq: r?.moq || '', remarks: r?.remarks || '' });
const today = () => new Date().toISOString().slice(0, 10);
export function saveRate(d: RDraft): string {
  const item = String(d.item || '').trim();
  if (!item) return 'Enter the item or service';
  const num = (x: string) => Math.max(0, Number(String(x).replace(/,/g, '')) || 0);
  const vals = d.split ? { split: true, rate: 0, mat: num(d.mat), lab: num(d.lab) } : { split: false, rate: num(d.rate), mat: 0, lab: 0 };
  if (!(d.split ? vals.mat + vals.lab : vals.rate)) return 'Enter the rate';
  const ok = saveStudio(data => {
    if (!(data.vendors || []).some((v: any) => v.id === d.vendorId)) return false;
    if (!Array.isArray(data.vendorRates)) data.vendorRates = [];
    let r = d.id ? data.vendorRates.find((x: any) => x.id === d.id) : null;
    if (d.id && !r) return false;
    const gstPct = Number(d.gstPct) || 0;
    if (r) {
      const changed = r.split !== vals.split || n(r.rate) !== vals.rate || n(r.mat) !== vals.mat || n(r.lab) !== vals.lab || n(r.gstPct) !== gstPct || Boolean(r.gstIncl) !== d.gstIncl;
      if (changed) { if (!Array.isArray(r.history)) r.history = []; r.history.push({ split: Boolean(r.split), rate: n(r.rate), mat: n(r.mat), lab: n(r.lab), gstPct: n(r.gstPct), gstIncl: Boolean(r.gstIncl), at: r.updatedAt || today() }); r.updatedAt = today(); }
    } else { r = { id: uid('vr'), vendorId: d.vendorId, createdAt: new Date().toISOString(), updatedAt: today(), history: [] }; data.vendorRates.push(r); }
    Object.assign(r, { item, catalogId: d.catalogId || '', kind: d.kind, spec: String(d.spec || '').trim(), unit: d.unit, ...vals, gstPct, gstIncl: d.gstIncl, moq: String(d.moq || '').trim(), remarks: String(d.remarks || '').trim() });
  });
  if (!ok) return 'Could not save. Please try again.';
  toast(`${item} saved`);
  return '';
}
export function deleteRate(id: string, me: any) {
  let tid = '', name = '';
  const ok = saveStudio(data => {
    const list = Array.isArray(data.vendorRates) ? data.vendorRates : []; const idx = list.findIndex((x: any) => x.id === id); if (idx < 0) return false;
    const r = list[idx]; name = r.item; data.vendorRates = list.filter((x: any) => x !== r);
    const v = (data.vendors || []).find((x: any) => x.id === r.vendorId);
    tid = trashArr(data, 'vendorRates', idx, r, `Rate: ${r.item}`, '🏷️', v ? `from ${v.name}` : '', me);
  });
  if (!ok) { toast('Could not delete. Please try again.'); return; }
  toast(`${name} deleted · kept in Trash for 30 days`, { label: 'Undo', run: () => saveStudio(data => {
    const e = (data.trash || []).find((x: any) => x.id === tid); if (!e) return false; const p = e.parts[0];
    if (!Array.isArray(data.vendorRates)) data.vendorRates = [];
    if (!data.vendorRates.some((x: any) => x.id === p.item.id)) data.vendorRates.splice(Math.min(p.idx, data.vendorRates.length), 0, p.item);
    data.trash = data.trash.filter((x: any) => x.id !== tid);
  }) });
}

// ---- CSV ----
const HEAD = ['Vendor', 'Phone', 'Item / service', 'Type', 'Spec / brand', 'Unit', 'Rate', 'Material', 'Labour', 'GST %', 'GST included', 'MOQ', 'Remarks', 'Updated'];
const q = (x: any) => `"${String(x == null ? '' : x).replace(/"/g, '""')}"`;
export function ratesCsv(s: any, rates: any[]) {
  const V = (id: string) => vendorsOf(s).find(v => v.id === id) || {};
  return [HEAD, ...rates.map(r => [V(r.vendorId).name, V(r.vendorId).phone, r.item, r.kind, r.spec, r.unit, r.split ? '' : r.rate, r.split ? r.mat : '', r.split ? r.lab : '', r.gstPct, r.gstIncl ? 'Yes' : 'No', r.moq, r.remarks, r.updatedAt])].map(l => l.map(q).join(',')).join('\n');
}
export function downloadRates(s: any, rates: any[]) {
  const url = URL.createObjectURL(new Blob(['\ufeff' + ratesCsv(s, rates)], { type: 'text/csv' }));
  const a = document.createElement('a'); a.href = url; a.download = `Vendor_rates_${today()}.csv`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  toast(`Downloaded ${rates.length} rates`);
}
export function parseCsv(text: string): string[][] {
  const out: string[][] = []; let row: string[] = [], cell = '', inq = false;
  text = text.replace(/^\ufeff/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inq) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else inq = false; } else cell += c; continue; }
    if (c === '"') inq = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); out.push(row); row = []; cell = ''; } else cell += c;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out.filter(r => r.some(x => x.trim()));
}
/** Import rates: vendors matched by name (new ones are added); a rate with the same vendor, item, spec and unit is updated (old rate kept in history). Nothing is ever deleted. */
export function importRates(text: string): { added: number; updated: number; vendorsAdded: number; skipped: number } | string {
  const rows = parseCsv(text); if (rows.length < 2) return 'The file has no rows';
  const h = rows[0].map(x => x.trim().toLowerCase());
  const col = (name: string) => h.indexOf(name.toLowerCase());
  const ci = { v: col('Vendor'), ph: col('Phone'), it: col('Item / service'), k: col('Type'), sp: col('Spec / brand'), u: col('Unit'), r: col('Rate'), m: col('Material'), l: col('Labour'), g: col('GST %'), gi: col('GST included'), moq: col('MOQ'), rem: col('Remarks') };
  if (ci.v < 0 || ci.it < 0) return 'The file needs the columns “Vendor” and “Item / service” (export once to see the format)';
  const res = { added: 0, updated: 0, vendorsAdded: 0, skipped: 0 };
  const ok = saveStudio(data => {
    if (!Array.isArray(data.vendors)) data.vendors = [];
    if (!Array.isArray(data.vendorRates)) data.vendorRates = [];
    rows.slice(1).forEach(row => {
      const g = (i: number) => (i >= 0 ? String(row[i] || '').trim() : '');
      const num = (i: number) => Math.max(0, Number(g(i).replace(/[₹,\s]/g, '')) || 0);
      const vname = g(ci.v), item = g(ci.it);
      if (!vname || !item) { res.skipped++; return; }
      let v = data.vendors.find((x: any) => String(x.name).trim().toLowerCase() === vname.toLowerCase());
      if (!v) { v = { id: uid('v'), createdAt: new Date().toISOString(), name: vname, phone: g(ci.ph), type: 'Vendor / supplier', trade: '', work: '', bank: '', vtype: 'Supplier', categories: [] }; data.vendors.push(v); res.vendorsAdded++; }
      const mat = num(ci.m), lab = num(ci.l), split = mat + lab > 0;
      const vals = split ? { split: true, rate: 0, mat, lab } : { split: false, rate: num(ci.r), mat: 0, lab: 0 };
      if (!(split ? mat + lab : vals.rate)) { res.skipped++; return; }
      const unit = g(ci.u) || 'nos', spec = g(ci.sp), kind = RATE_KINDS.find(k => k.toLowerCase() === g(ci.k).toLowerCase()) || (split ? 'Material + Labour' : 'Product');
      const gstPct = ci.g >= 0 && g(ci.g) !== '' ? num(ci.g) : 18, gstIncl = /^(y|yes|true|1|incl)/i.test(g(ci.gi));
      const same = data.vendorRates.find((x: any) => x.vendorId === v.id && String(x.item).toLowerCase() === item.toLowerCase() && String(x.spec || '').toLowerCase() === spec.toLowerCase() && String(x.unit).toLowerCase() === unit.toLowerCase());
      if (same) {
        const changed = Boolean(same.split) !== vals.split || n(same.rate) !== vals.rate || n(same.mat) !== vals.mat || n(same.lab) !== vals.lab || n(same.gstPct) !== gstPct || Boolean(same.gstIncl) !== gstIncl;
        if (changed) { if (!Array.isArray(same.history)) same.history = []; same.history.push({ split: Boolean(same.split), rate: n(same.rate), mat: n(same.mat), lab: n(same.lab), gstPct: n(same.gstPct), gstIncl: Boolean(same.gstIncl), at: same.updatedAt || today() }); same.updatedAt = today(); Object.assign(same, vals, { gstPct, gstIncl }); res.updated++; }
        if (g(ci.moq)) same.moq = g(ci.moq); if (g(ci.rem)) same.remarks = g(ci.rem);
      } else { data.vendorRates.push({ id: uid('vr'), vendorId: v.id, createdAt: new Date().toISOString(), updatedAt: today(), history: [], item, catalogId: '', kind, spec, unit, ...vals, gstPct, gstIncl, moq: g(ci.moq), remarks: g(ci.rem) }); res.added++; }
    });
    if (!res.added && !res.updated && !res.vendorsAdded) return false;
  });
  if (!ok && (res.added || res.updated)) return 'Could not save. Please try again.';
  return res;
}
