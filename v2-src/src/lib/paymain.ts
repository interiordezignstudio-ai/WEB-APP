/* eslint-disable @typescript-eslint/no-explicit-any */
// Main Payments screen — same rules as the studio app's renderPayments / saveVendor / downloadPaymentsCsv.
import { formatINR } from './home';
import { saveStudio, toast, uid } from './save';
import { clientFinance, firstNameOf } from './clients';
import { isFeePay, moneyList, moneySum, moneyTitle, msTokenOf, partyName, vendorById } from './payments';
import { sbTotals } from './sitebills';
import { poTotals, trashArr } from './selections';
import { fmtDay } from './site';

const pad2 = (n: number) => String(n).padStart(2, '0');
const iso = (x: Date) => `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`;
export const PERIODS: [string, string][] = [['month', 'This month'], ['last', 'Last month'], ['fy', 'This FY'], ['all', 'All time'], ['custom', 'Dates…']];
export function payPeriodRange(p: string, from: string, to: string) {
  const d = new Date();
  if (p === 'month') return { from: iso(new Date(d.getFullYear(), d.getMonth(), 1)), to: '', label: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) };
  if (p === 'last') { const s = new Date(d.getFullYear(), d.getMonth() - 1, 1); const e = new Date(d.getFullYear(), d.getMonth(), 0); return { from: iso(s), to: iso(e), label: s.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) }; }
  if (p === 'fy') { const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return { from: `${y}-04-01`, to: `${y + 1}-03-31`, label: `FY ${y}-${String(y + 1).slice(2)}` }; }
  if (p === 'custom') return { from: from || '', to: to || '', label: 'Custom dates' };
  return { from: '', to: '', label: 'All time' };
}
export const inRange = (m: any, r: { from: string; to: string }) => (!r.from || m.date >= r.from) && (!r.to || m.date <= r.to);

const tokenIsDesignFee = (state: any, cid: string) => { const c = (state.clients || []).find((x: any) => x.id === cid); return Boolean(c) && msTokenOf(state, c) > 0; };
const isDesignFeePay = (state: any, m: any) => m.kind === 'Design fee' || (m.kind === 'Token' && tokenIsDesignFee(state, m.clientId));
export const payDirIsIn = (f: string) => ['in', 'fees', 'fee:design', 'fee:pm', 'nofees'].includes(f);
export function payDirMatch(state: any, m: any, f: string) {
  if (!f) return true;
  if (f === 'in' || f === 'out') return m.dir === f;
  if (m.dir !== 'in') return false;
  if (f === 'fees') return isFeePay(state, m);
  if (f === 'fee:design') return isDesignFeePay(state, m);
  if (f === 'fee:pm') return m.kind === 'Project management fee';
  if (f === 'nofees') return !isFeePay(state, m);
  return true;
}
export function paySearchText(state: any, m: any) {
  const v = vendorById(state, m.vendorId); const c = (state.clients || []).find((x: any) => x.id === m.clientId);
  return [partyName(state, m), moneyTitle(state, m), m.note, m.ref, m.mode, m.category, m.poCat, m.kind, m.work, c && c.name, v && v.trade, v && v.type, m.payee].filter(Boolean).join(' ').toLowerCase();
}
export function payMatchesVendorCat(state: any, m: any, vF: string, catF: string) {
  if (vF && m.vendorId !== vF) return false;
  if (!catF) return true;
  if (m.dir !== 'out') return false;
  const i = catF.indexOf(':'); const kind = catF.slice(0, i), val = catF.slice(i + 1);
  const v = vendorById(state, m.vendorId);
  if (kind === 'cat') return m.category === val;
  if (kind === 'type') return Boolean(v && v.type === val);
  if (kind === 'trade') return Boolean(v && String(v.trade || '').toLowerCase() === val.toLowerCase());
  return true;
}
export const clientReceived = (state: any, id: string) => moneySum(moneyList(state, { dir: 'in', clientId: id }));
export const toCollectOf = (state: any, c: any) => Math.max(0, (clientFinance(state, c).contract || 0) - clientReceived(state, c.id));
export const vendorBillsDue = (state: any, vid: string) => (state.siteBills || []).filter((b: any) => b.vendorId === vid).reduce((s: number, b: any) => s + sbTotals(state, b).labourBal, 0);
export const vendorPoDue = (state: any, vid: string) => (state.pos || []).filter((p: any) => p.vendorId === vid && p.status !== 'Cancelled').reduce((s: number, p: any) => s + poTotals(state, p).due, 0);
export function wonNotOnboarded(state: any) {
  const digits = (p: any) => String(p || '').replace(/\D/g, '');
  return (state.leads || []).filter((l: any) => l.stage === 'Closed Won' && !(state.clients || []).some((c: any) => c.id === l.clientId || c.fromLeadId === l.id || (c.name === l.name && (!l.phone || !c.phone || digits(c.phone).slice(-10) === digits(l.phone).slice(-10)))));
}
const staffName = (state: any, email: string) => { const s = (state.staff || []).find((x: any) => x.email === email); return s ? s.name : (email || 'Someone'); };

export function paymentsCsv(state: any, rows: any[]) {
  const head = ['Date', 'Type', 'Party', 'Trade', 'Project', 'For / work', 'Category', 'Mode', 'Reference', 'Amount (Rs)', 'Recorded by', 'Note'];
  const cl = (id: string) => (state.clients || []).find((c: any) => c.id === id);
  const lines = rows.slice().reverse().map(m => [m.date, m.dir === 'in' ? 'Received' : 'Paid out', partyName(state, m), (vendorById(state, m.vendorId) || {}).trade || '', (cl(m.clientId) || {}).name || (m.dir === 'out' ? 'Office / general' : ''), moneyTitle(state, m), m.dir === 'in' ? (m.kind || '') : (m.category || ''), m.mode || '', m.ref || '', m.dir === 'in' ? m.amount : -m.amount, staffName(state, m.by), m.note || '']);
  return [head, ...lines].map(r => r.map(x => `"${String(x == null ? '' : x).replace(/"/g, '""')}"`).join(',')).join('\n');
}
export function downloadCsv(state: any, rows: any[], label: string) {
  const url = URL.createObjectURL(new Blob(['﻿' + paymentsCsv(state, rows)], { type: 'text/csv' }));
  const a = document.createElement('a'); a.href = url; a.download = `Payments_${label.replace(/[^\w-]+/g, '_')}.csv`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  toast(`Downloaded ${rows.length} payments`);
}

// ---- payment WhatsApp: the studio's own "Payment received" / "Payment made" message ----
const DEFAULT_TPL: Record<string, string> = {
  wa_c_received: 'Hi {first_name}, we have received your payment of {amount} on {pay_date} ({pay_mode}). {ref}\nThank you!\n– {staff}, {studio}',
  wa_v_paid: 'Namaste {first_name}, we have paid you {amount} on {pay_date} by {pay_mode} for {work} — {project}. {ref}\nPlease check and confirm.\n– {staff}, {studio}',
};
export function payWaTarget(state: any, m: any) {
  if (m.dir === 'in') { const c = (state.clients || []).find((x: any) => x.id === m.clientId); return c && c.phone ? { kind: 'client', rec: c, name: c.name, phone: c.phone } : null; }
  const v = vendorById(state, m.vendorId); return v && v.phone ? { kind: 'vendor', rec: v, name: v.name, phone: v.phone } : null;
}
export function payWaText(state: any, m: any, me: any) {
  const who = payWaTarget(state, m); if (!who) return '';
  const tplId = m.dir === 'in' ? 'wa_c_received' : 'wa_v_paid';
  const own = Array.isArray(state.waTemplates) ? state.waTemplates.find((t: any) => t.id === tplId) : null;
  const body = own ? own.body : DEFAULT_TPL[tplId];
  const prof = state.studioProfile || {}; const rec = who.rec; const isClient = who.kind === 'client';
  const proj = m.clientId ? (state.clients || []).find((c: any) => c.id === m.clientId) : (isClient ? rec : null);
  const vals: Record<string, string> = {
    '{first_name}': firstNameOf(who.name), '{name}': who.name, '{staff}': me ? firstNameOf(me.name) : '', '{studio}': prof.name || 'our studio', '{studio_address}': prof.address || '',
    '{area}': isClient ? rec.address || '' : '', '{property}': (isClient ? rec.scope || '' : '') || 'home', '{meeting_type}': '', '{meeting_time}': '', '{meeting_place}': '', '{estimate_amount}': '', '{possession}': '',
    '{amount}': formatINR(m.amount), '{pay_date}': fmtDay(m.date), '{pay_mode}': m.mode || '', '{work}': m.work || m.kind || '',
    '{project}': proj ? `${proj.name}${proj.address ? ', ' + String(proj.address).split(',').slice(-2).join(',').trim() : ''}` : '',
    '{ref}': m.ref ? `Ref: ${m.ref}` : '',
    '{designer}': isClient && rec.designOwner ? staffName(state, rec.designOwner) : (isClient ? 'our design team' : ''),
    '{site_person}': isClient && rec.siteOwner ? staffName(state, rec.siteOwner) : (isClient ? 'our site team' : ''),
    '{site_address}': proj ? proj.address || '' : '', '{work_link}': '',
  };
  const blanks: Record<string, string> = { '{possession}': '[possession]', '{meeting_type}': 'meeting', '{meeting_time}': '[day & time]', '{meeting_place}': '[place]', '{estimate_amount}': '[amount]', '{area}': '[area]', '{amount}': '[amount]', '{pay_date}': '[date]', '{work}': '[work]', '{project}': '[project]', '{first_name}': '', '{name}': '' };
  return String(body || '').replace(/\{[a-z_]+\}/g, k => (k in vals ? (vals[k] || (k in blanks ? blanks[k] : '')) : k)).replace(/Hi ,/g, 'Hi,').replace(/Namaste ,/g, 'Namaste,');
}
export function markPayWaSent(id: string) { saveStudio(data => { const m = (data.money || []).find((x: any) => x.id === id); if (!m) return false; m.waSentAt = new Date().toISOString(); }); }

// ---- vendors & labour ----
export const DEFAULT_TRADES = ['Carpenter', 'Electrician', 'Plumber', 'Painter', 'POP / false ceiling', 'Tiler / mason', 'Fabricator', 'Glass & aluminium', 'Ply & laminate supplier', 'Hardware supplier', 'Modular kitchen vendor', 'Granite / marble', 'Helper', 'Transport'];
export const tradeNames = (state: any) => (Array.isArray(state.trades) ? state.trades.map((t: any) => t.name) : DEFAULT_TRADES);
export type VendorDraft = { name: string; phone: string; type: string; trade: string; work: string; bank: string };
export const vendorDraft = (v: any): VendorDraft => ({ name: v ? v.name || '' : '', phone: v ? v.phone || '' : '', type: v ? v.type || 'Labour' : 'Labour', trade: v ? v.trade || '' : '', work: v ? v.work || '' : '', bank: v ? v.bank || '' : '' });
export function saveVendor(id: string | null, d: VendorDraft): string {
  const g = (k: keyof VendorDraft) => String(d[k] || '').trim();
  if (!g('name')) return 'Enter a name';
  const ok = saveStudio(data => {
    if (!Array.isArray(data.vendors)) data.vendors = [];
    let v = id ? data.vendors.find((x: any) => x.id === id) : null;
    if (id && !v) return false;
    if (!v) { v = { id: uid('v'), createdAt: new Date().toISOString() }; data.vendors.push(v); }
    Object.assign(v, { name: g('name'), phone: g('phone'), type: g('type') || 'Labour', trade: g('trade'), work: g('work'), bank: g('bank') });
    const n = v.trade; // like rememberTrade
    if (n) { if (!Array.isArray(data.trades)) data.trades = DEFAULT_TRADES.map((x, i) => ({ id: `trd_${i + 1}`, name: x })); if (!data.trades.some((t: any) => String(t.name).toLowerCase() === n.toLowerCase())) data.trades.push({ id: uid('tr'), name: n }); }
  });
  if (!ok) return 'Could not save. Please try again.';
  toast(`${g('name')} saved`);
  return '';
}
/** Delete a vendor: their payments keep the name (payee), like the studio app. Goes to Trash; Undo puts everything back. */
export function deleteVendor(id: string, me: any) {
  let name = '', tid = '', touched: [string, any][] = [], snap: any = null, at = 0;
  const ok = saveStudio(data => {
    const list = Array.isArray(data.vendors) ? data.vendors : []; const idx = list.findIndex((x: any) => x.id === id); if (idx < 0) return false;
    const v = list[idx]; name = v.name; snap = JSON.parse(JSON.stringify(v)); at = idx;
    touched = (data.money || []).filter((m: any) => m.vendorId === v.id).map((m: any) => [m.id, m.payee]);
    (data.money || []).forEach((m: any) => { if (m.vendorId === v.id) m.payee = v.name; });
    data.vendors = list.filter((x: any) => x !== v);
    tid = trashArr(data, 'vendors', idx, v, `Vendor / labour: ${v.name}`, '👷', '', me);
  });
  if (!ok) { toast('Could not delete. Please try again.'); return; }
  toast(`${name} deleted · kept in Trash for 30 days`, { label: 'Undo', run: () => saveStudio(data => {
    if (!Array.isArray(data.vendors)) data.vendors = [];
    if (!data.vendors.some((x: any) => x.id === id)) data.vendors.splice(Math.min(at, data.vendors.length), 0, snap);
    touched.forEach(([mid, prev]) => { const m = (data.money || []).find((x: any) => x.id === mid); if (m) { if (prev === undefined) delete m.payee; else m.payee = prev; } });
    data.trash = (data.trash || []).filter((x: any) => x.id !== tid);
  }) });
}
