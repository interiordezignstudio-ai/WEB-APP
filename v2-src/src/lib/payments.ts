// Client payments, ported from the studio app (index.html: msList, milestoneStatus, moneyList, savePay…).
// Same records in `money` and `vendors`, same fields, same milestone matching (by name, without the %).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { formatINR } from './home';
import { saveStudio, toast, uid } from './save';
import { convertLead } from './onboard';
import { getDateOffset } from './clients';

export const PAY_MODES = ['UPI', 'Bank transfer', 'Cash', 'Cheque', 'Card'];
export const IN_KINDS = ['Token', 'Advance', 'Milestone', 'Design fee', 'Project management fee', 'Site bill', 'Final payment', 'Other'];
export const OUT_CATS = ['Labour', 'Material', 'Contractor', 'Transport', 'Site expense', 'Design / consultant', 'Other'];
export const VENDOR_TYPES = ['Labour', 'Contractor', 'Vendor / supplier'];
const FEE_KINDS = ['Design fee', 'Project management fee'];
const MS_DEFAULTS = [
  { id: 'ms1', name: 'Booking & Design Advance', pct: 30 },
  { id: 'ms2', name: 'Carcass & Material Dispatch', pct: 40 },
  { id: 'ms3', name: 'Laminate / PU & Finishing', pct: 20 },
  { id: 'ms4', name: 'Final Handover & Snag Clearance', pct: 10 },
];
export const fmtPct = (n: any) => String(Math.round((Number(n) || 0) * 100) / 100);
export const msName = (label: any) => String(label || '').replace(/^\s*\d+(\.\d+)?\s*%\s*/, '').trim().toLowerCase();

const msDefaultRaw = (state: any) => { const d = state.studioProfile && state.studioProfile.milestones; return Array.isArray(d) && d.length ? d : MS_DEFAULTS; };
const msRaw = (state: any, c: any) => (c && Array.isArray(c.milestones) && c.milestones.length ? c.milestones : msDefaultRaw(state));
export function msList(state: any, c: any) {
  const d = state.studioProfile && state.studioProfile.milestones;
  const raw = c && Array.isArray(c.milestones) && c.milestones.length ? c.milestones : Array.isArray(d) && d.length ? d : MS_DEFAULTS;
  return raw.map((m: any) => ({ id: m.id, name: m.name, pctNum: Number(m.pct) || 0, pct: (Number(m.pct) || 0) / 100, label: `${fmtPct(m.pct)}% ${m.name}` }));
}
function msFind(list: any[], label: string) {
  if (!label) return -1;
  const i = list.findIndex(x => x.label === label); if (i >= 0) return i;
  const n = msName(label); return list.findIndex(x => msName(x.label) === n);
}
export function msTokenOf(state: any, c: any) {
  if (c && c.tokenAmount !== undefined && c.tokenAmount !== null && c.tokenAmount !== '') return Math.max(0, Number(c.tokenAmount) || 0);
  return Math.max(0, Number(state.studioProfile && state.studioProfile.msToken) || 0);
}
const clientById = (state: any, id: string) => (state.clients || []).find((c: any) => c.id === id);
export const vendorById = (state: any, id: string) => (state.vendors || []).find((v: any) => v.id === id);
const isDesignFeePay = (state: any, m: any) => m.kind === 'Design fee' || (m.kind === 'Token' && msTokenOf(state, clientById(state, m.clientId)) > 0 && Boolean(clientById(state, m.clientId)));
export const isFeePay = (state: any, m: any) => Boolean(m) && m.dir === 'in' && (FEE_KINDS.includes(m.kind) || isDesignFeePay(state, m));

export function moneyList(state: any, f: { dir?: string; clientId?: string } = {}) {
  return (Array.isArray(state.money) ? state.money : []).filter((m: any) => (!f.dir || m.dir === f.dir) && (!f.clientId || m.clientId === f.clientId))
    .sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}
export const moneySum = (list: any[]) => list.reduce((s, m) => s + (Number(m.amount) || 0), 0);

export function clientFees(state: any, c: any, fin: any) {
  const mult = fin.feeGstMult || 1;
  const estD = Math.round((fin.estDesignFee || 0) * mult), estP = Math.round((fin.estPmFee || 0) * mult);
  const f = (c && c.fees) || {};
  const agreedD = f.design !== undefined && f.design !== '' ? Number(f.design) || 0 : estD;
  const agreedP = f.pm !== undefined && f.pm !== '' ? Number(f.pm) || 0 : estP;
  const ins = moneyList(state, { dir: 'in', clientId: c.id });
  const token = msTokenOf(state, c);
  const recTok = token ? moneySum(ins.filter((m: any) => m.kind === 'Token')) : 0;
  const recD = moneySum(ins.filter((m: any) => m.kind === 'Design fee')) + recTok, recP = moneySum(ins.filter((m: any) => m.kind === 'Project management fee'));
  return { inEstimate: estD + estP, agreedD, agreedP, recD, recP, balD: Math.max(0, agreedD - recD), balP: Math.max(0, agreedP - recP), separate: !(c && c.feesSeparate === false) };
}
export function msBase(state: any, c: any, fin: any) {
  const est = fin.estimateValue || 0;
  if (!c || c.feesSeparate === false) return est;
  return Math.max(0, est - clientFees(state, c, fin).inEstimate);
}
export function milestoneIndexOf(state: any, m: any) {
  if (m.dir !== 'in') return -1;
  let label = m.milestone || '';
  if (!label && m.invoiceId) { const inv = (state.invoices || []).find((i: any) => i.id === m.invoiceId); label = inv ? inv.milestone || '' : ''; }
  if (isFeePay(state, m)) return -1;
  return label ? msFind(msList(state, clientById(state, m.clientId)), label) : -1;
}
export function milestoneStatus(state: any, c: any, fin: any, idx: number) {
  const item: any = msList(state, c)[idx] || {};
  const base = msBase(state, c, fin);
  const expected = Math.max(0, Math.round(base * (item.pct || 0)));
  const payments = moneyList(state, { dir: 'in', clientId: c.id }).filter((m: any) => milestoneIndexOf(state, m) === idx);
  const received = moneySum(payments);
  const balance = Math.max(0, expected - received);
  const status = expected > 0 && received >= expected - 1 ? 'paid' : received > 0 ? 'part' : 'due';
  return { expected, received, balance, payments, status, label: item.label || '', name: item.name || '' };
}
export function partyName(state: any, m: any) {
  if (m.dir === 'in') { const c = clientById(state, m.clientId); return c ? c.name : (m.payer || 'Client'); }
  const v = vendorById(state, m.vendorId); return v ? v.name : (m.payee || 'Expense');
}
export function moneyTitle(state: any, m: any) {
  if (m.dir === 'in') { const i = milestoneIndexOf(state, m); return `${m.kind || 'Payment'}${m.kind === 'Token' ? ' payment' : ''}${i >= 0 ? ' · ' + ((msList(state, clientById(state, m.clientId))[i] || {}).name || '') : ''}`; }
  return m.work || m.category || 'Payment';
}

// ---- changes ----
function money(data: any) { if (!Array.isArray(data.money)) data.money = []; if (!Array.isArray(data.vendors)) data.vendors = []; return data.money; }

/** "Mark fully paid": records the milestone balance as received today (like msMarkPaid). */
export function markMilestonePaid(state: any, c: any, fin: any, idx: number, me: any) {
  const ms = milestoneStatus(state, c, fin, idx); if (!ms.expected || !ms.balance) return false;
  const first = idx === 0 && !msTokenOf(state, c) && !moneyList(state, { dir: 'in', clientId: c.id }).length;
  const ok = saveStudio(data => { money(data).push({ id: uid('mn'), dir: 'in', date: getDateOffset(0), amount: ms.balance, clientId: c.id, kind: first ? 'Token' : 'Milestone', milestone: ms.label, mode: 'Bank transfer', ref: '', note: ms.received ? 'Balance of milestone' : 'Marked paid', by: me.email || '', createdAt: new Date().toISOString() }); });
  if (ok) toast(`${ms.name} marked paid · ${formatINR(ms.balance)}`);
  return ok;
}
/** "Mark as due": removes the payments recorded for that milestone (like msMarkDue). Undo puts them back. */
export function markMilestoneDue(state: any, c: any, fin: any, idx: number) {
  const ms = milestoneStatus(state, c, fin, idx); if (!ms.payments.length) return false;
  const ids = new Set(ms.payments.map((m: any) => m.id));
  const undo: { pay: any[]; inv: any[] } = { pay: [], inv: [] };
  const ok = saveStudio(data => {
    money(data);
    data.money.forEach((m: any) => { if (!ids.has(m.id)) return; undo.pay.push(m); if (m.invoiceId) { const inv = (data.invoices || []).find((i: any) => i.id === m.invoiceId); if (inv && inv.status === 'Paid') { undo.inv.push([inv.id, inv.paidDate]); inv.status = 'Sent'; delete inv.paidDate; } } });
    data.money = data.money.filter((m: any) => !ids.has(m.id));
  });
  if (ok) toast(`${ms.name} marked as due`, { label: 'Undo', run: () => restore(undo) });
  return ok;
}
function restore(undo: { pay: any[]; inv: any[] }) {
  saveStudio(data => {
    money(data);
    undo.pay.forEach(p => { if (!data.money.some((m: any) => m.id === p.id)) data.money.push(p); });
    undo.inv.forEach(([id, paidDate]) => { const inv = (data.invoices || []).find((i: any) => i.id === id); if (inv) { inv.status = 'Paid'; if (paidDate) inv.paidDate = paidDate; } });
  });
}

export type PayDraft = { dir: 'in' | 'out'; amount: string; date: string; mode: string; ref: string; note: string; clientId: string; kind: string; milestone: string; vendorId: string; work: string; category: string; nvName: string; nvPhone: string; nvType: string; nvTrade: string; siteBillId?: string; poId?: string; photos?: string[] };
/** A payment against a site bill (like data-sb-pay): the balance, linked by siteBillId. */
export function siteBillDraft(state: any, dir: 'in' | 'out', c: any, b: any, balance: number): PayDraft {
  const d = newDraft(state, dir, c);
  d.siteBillId = b.id; d.amount = String(balance);
  if (dir === 'in') { d.kind = 'Site bill'; d.milestone = ''; d.note = `${b.billNo} · ${b.title}`; }
  else { d.vendorId = b.vendorId || ''; d.work = `${b.billNo} · ${b.title}`; const v = vendorById(state, b.vendorId); if (v) d.category = v.type === 'Vendor / supplier' ? 'Material' : v.type === 'Contractor' ? 'Contractor' : 'Labour'; }
  return d;
}
/** Pay a vendor against a purchase order (like data-po-pay). */
export function poDraft(state: any, c: any, po: any, due: number): PayDraft {
  const d = newDraft(state, 'out', c);
  return { ...d, poId: po.id, vendorId: po.vendorId || '', amount: String(due), work: `${po.poNo} · ${po.category}`, category: 'Material' };
}
export function newDraft(state: any, dir: 'in' | 'out', c: any, msIdx?: number): PayDraft {
  const d: PayDraft = { dir, amount: '', date: getDateOffset(0), mode: 'UPI', ref: '', note: '', clientId: c ? c.id : '', kind: dir === 'in' ? 'Advance' : '', milestone: '', vendorId: '', work: '', category: 'Labour', nvName: '', nvPhone: '', nvType: 'Labour', nvTrade: '', photos: [] };
  if (dir === 'in') {
    const msl = msList(state, c);
    if (c && !moneyList(state, { dir: 'in', clientId: c.id }).length) d.kind = 'Token';
    if (msIdx !== undefined) { d.milestone = (msl[msIdx] || {}).label || ''; d.kind = 'Milestone'; }
    else if (d.kind === 'Token') d.milestone = msTokenOf(state, c) > 0 ? '' : (msl[0] || {}).label || '';
    else d.milestone = (msl[0] || {}).label || '';
  }
  if (dir === 'out' && !(state.vendors || []).length) d.vendorId = '__new';
  return d;
}
/** A token payment from a lead (it becomes a client when saved) — as openPay with a lead. */
export const leadTokenDraft = (state: any, leadId: string): PayDraft => ({ ...newDraft(state, 'in', null), clientId: 'lead:' + leadId, kind: 'Token', milestone: (msList(state, null)[0] || {}).label || '' });
export function draftFrom(m: any): PayDraft {
  return { dir: m.dir, amount: String(m.amount ?? ''), date: m.date || '', mode: m.mode || 'UPI', ref: m.ref || '', note: m.note || '', clientId: m.clientId || '', kind: m.kind || '', milestone: m.milestone || '', vendorId: m.vendorId || '', work: m.work || '', category: m.category || 'Labour', nvName: '', nvPhone: '', nvType: 'Labour', nvTrade: '', siteBillId: m.siteBillId || '', poId: m.poId || '', photos: Array.isArray(m.photos) ? m.photos.slice() : [] };
}
/** Save a new or edited payment, exactly as savePay does. Returns an error message, or '' when saved. */
export function savePayment(state: any, id: string | null, d: PayDraft, me: any, done?: (entry: any, data: any) => void): string {
  const isIn = d.dir === 'in';
  const amount = Math.round(Number(d.amount) || 0);
  if (amount <= 0) return 'Enter the amount';
  if (!d.date) return 'Pick the date';
  if (isIn && !d.clientId) return 'Choose the client';
  const newVendor = !isIn && (d.vendorId === '__new' || (!d.vendorId && d.nvName.trim()));
  if (newVendor && !d.nvName.trim()) return 'Enter the vendor / labour name';
  if (!isIn && !newVendor && !d.vendorId) return 'Choose who you paid';
  let converted = '';
  if (String(d.clientId).startsWith('lead:')) { // a payment from a lead: it becomes a client first (as savePay)
    const lead = (state.leads || []).find((l: any) => l.id === d.clientId.slice(5)); if (!lead) return 'That lead no longer exists';
    const cid = convertLead(lead.id, me, 'none'); if (!cid) return 'Could not save. Please try again.';
    d = { ...d, clientId: cid }; converted = lead.name;
  }
  let saved: any = null, who = '', snap: any = null;
  const ok = saveStudio(data => {
    money(data);
    let vendorId = d.vendorId;
    if (newVendor) { const nv = { id: uid('v'), name: d.nvName.trim(), phone: d.nvPhone.trim(), type: d.nvType || 'Labour', trade: d.nvTrade.trim(), work: '', createdAt: new Date().toISOString() }; data.vendors.push(nv); vendorId = nv.id; }
    const entry = id ? data.money.find((x: any) => x.id === id) : { id: uid('mn'), createdAt: new Date().toISOString(), by: me.email || '' };
    if (!entry) return false;
    Object.assign(entry, { dir: d.dir, date: d.date, amount, mode: d.mode, ref: d.ref.trim(), clientId: d.clientId || '', note: d.note.trim() });
    if (entry.auto) entry.auto = false;
    // receipt photos, as savePay (only when the form carried them, so other callers never drop photos)
    if (Array.isArray(d.photos)) { if (d.photos.length) entry.photos = d.photos.slice(); else delete entry.photos; }
    if (isIn) {
      entry.kind = d.kind || 'Advance'; entry.invoiceId = entry.invoiceId || ''; delete entry.vendorId;
      const inv = entry.invoiceId && (data.invoices || []).find((i: any) => i.id === entry.invoiceId);
      entry.milestone = isFeePay(data, { dir: 'in', kind: entry.kind, clientId: entry.clientId }) ? '' : (d.milestone || (inv && inv.milestone) || '');
    } else { entry.vendorId = vendorId; entry.work = d.work.trim(); entry.category = d.category || 'Labour'; delete entry.kind; delete entry.invoiceId; }
    if (d.siteBillId) entry.siteBillId = d.siteBillId;
    if (d.poId) { entry.poId = d.poId; const po = (data.pos || []).find((x: any) => x.id === d.poId); if (po) entry.poCat = po.category; }
    if (id) entry.editedBy = me.email || ''; else data.money.push(entry);
    saved = entry; who = partyName(data, entry); snap = data;
  });
  if (!ok || !saved) return 'Could not save. Please try again.';
  toast(`${isIn ? 'Received' : 'Paid'} ${formatINR(amount)} · ${who}${converted ? ' · moved to Onboarded Clients' : ''}`);
  if (done) done({ ...saved }, snap);
  return '';
}
/** Delete a payment (like data-pay-del): a paid bill with no payments left goes back to Sent. Goes to Trash; Undo puts it back. */
export function deletePayment(id: string, me: any) {
  let trashId = ''; const undo: { pay: any[]; inv: any[] } = { pay: [], inv: [] };
  const ok = saveStudio(data => {
    money(data);
    const idx = data.money.findIndex((x: any) => x.id === id); if (idx < 0) return false;
    const m = data.money[idx]; undo.pay.push(m);
    data.money = data.money.filter((x: any) => x !== m);
    if (m.invoiceId) { const inv = (data.invoices || []).find((i: any) => i.id === m.invoiceId); if (inv && inv.status === 'Paid' && !data.money.some((x: any) => x.invoiceId === inv.id)) { undo.inv.push([inv.id, inv.paidDate]); inv.status = 'Sent'; delete inv.paidDate; } }
    trashId = uid('tr');
    const keep = (Array.isArray(data.trash) ? data.trash : []).filter((e: any) => Date.now() - new Date(e.at).getTime() <= 30 * 86400000);
    data.trash = [{ id: trashId, at: new Date().toISOString(), by: me.email || '', label: `Payment: ${formatINR(m.amount)} · ${partyName(data, m)}`, icon: m.dir === 'in' ? '↓' : '↑', extra: 0, where: 'in Payments', parts: [{ t: 'arr', key: 'money', idx, item: m }] }, ...keep];
  });
  if (!ok) { toast('Could not delete. Please try again.'); return; }
  toast('Payment deleted · kept in Trash for 30 days', { label: 'Undo', run: () => { restore(undo); saveStudio(data => { if (!Array.isArray(data.trash)) return false; data.trash = data.trash.filter((e: any) => e.id !== trashId); }); } });
}

// ---- edit a client's payment schedule (the studio app's openMsEditor / saveMsEditor / data-mse-reset) ----
export type MsRow = { id: string; name: string; pct: any; oldLabel: string };
export function msEditorStart(state: any, c: any) {
  return { token: (msTokenOf(state, c) || '') as any, rows: msRaw(state, c).map((m: any) => ({ id: m.id, name: m.name, pct: Number(m.pct) || 0, oldLabel: `${fmtPct(m.pct)}% ${m.name}` })) as MsRow[], own: Array.isArray(c.milestones) && c.milestones.length > 0 };
}
export const msRowsTotal = (rows: MsRow[]) => Math.round(rows.reduce((a, r) => a + (Number(r.pct) || 0), 0) * 100) / 100;
function relabel(data: any, cid: string, pairs: [string, string][]) {
  pairs.forEach(([oldLabel, newLabel]) => {
    if (!oldLabel || oldLabel === newLabel) return;
    const on = msName(oldLabel);
    (data.money || []).forEach((m: any) => { if (m.clientId === cid && m.dir === 'in' && m.milestone && msName(m.milestone) === on) m.milestone = newLabel; });
    (data.invoices || []).forEach((i: any) => { if (i.clientId === cid && i.milestone && msName(i.milestone) === on) i.milestone = newLabel; });
  });
}
/** Checks the rows. Returns the message to show, or '' when they can be saved. */
export function msCheck(rows0: MsRow[]) {
  const rows = rows0.map(r => ({ ...r, name: String(r.name || '').trim(), pct: Number(r.pct) || 0 }));
  if (rows.some(r => !r.name)) return 'Give every milestone a name';
  if (rows.some(r => r.pct <= 0)) return 'Every milestone needs a % above 0';
  if (new Set(rows.map(r => r.name.toLowerCase())).size !== rows.length) return 'Two milestones have the same name';
  const tot = msRowsTotal(rows);
  if (Math.abs(tot - 100) >= 0.01) return `The total is ${fmtPct(tot)}% — it must be 100%`;
  return '';
}
/** Payments that lose their milestone when the rows are saved: [milestones removed, payments on them]. */
export function msOrphans(state: any, c: any, rows: MsRow[]): [number, number] {
  const keep = new Set(rows.map(r => r.id));
  const removed = msRaw(state, c).filter((m: any) => !keep.has(m.id));
  return [removed.length, removed.reduce((a: number, m: any) => a + (state.money || []).filter((x: any) => x.clientId === c.id && x.dir === 'in' && msName(x.milestone) === msName(m.name)).length, 0)];
}
export function saveMsSchedule(clientId: string, rows0: MsRow[], token0: any, asDefault: boolean) {
  const rows = rows0.map(r => ({ id: r.id, name: String(r.name || '').trim(), pct: Number(r.pct) || 0, oldLabel: r.oldLabel }));
  const clean = rows.map(r => ({ id: r.id, name: r.name, pct: r.pct }));
  const token = Math.max(0, Number(token0) || 0);
  const ok = saveStudio(data => {
    const c = (data.clients || []).find((x: any) => x.id === clientId); if (!c) return false;
    relabel(data, c.id, rows.map(r => [r.oldLabel, `${fmtPct(r.pct)}% ${r.name}`]));
    if (asDefault) {
      // clients still on the old default keep it
      const oldDefault = JSON.parse(JSON.stringify(msDefaultRaw(data)));
      const oldTok = Math.max(0, Number(data.studioProfile && data.studioProfile.msToken) || 0);
      (data.clients || []).forEach((x: any) => {
        if (x === c) return;
        if (!(Array.isArray(x.milestones) && x.milestones.length)) x.milestones = JSON.parse(JSON.stringify(oldDefault));
        if (x.tokenAmount === undefined || x.tokenAmount === null || x.tokenAmount === '') x.tokenAmount = oldTok;
      });
      data.studioProfile = data.studioProfile || {};
      data.studioProfile.milestones = JSON.parse(JSON.stringify(clean));
      data.studioProfile.msToken = token;
    }
    c.milestones = clean;
    c.tokenAmount = token;
  });
  if (ok) toast(`Payment schedule saved${asDefault ? ' — also the default for new clients' : ''}`);
  return ok;
}
export function useDefaultSchedule(clientId: string) {
  const ok = saveStudio(data => {
    const c = (data.clients || []).find((x: any) => x.id === clientId); if (!c) return false;
    const def = msDefaultRaw(data);
    relabel(data, c.id, msRaw(data, c).map((m: any) => { const d = def.find((x: any) => msName(x.name) === msName(m.name)); return [`${fmtPct(m.pct)}% ${m.name}`, d ? `${fmtPct(d.pct)}% ${d.name}` : ''] as [string, string]; }).filter((p: any) => p[1]));
    delete c.milestones; delete c.tokenAmount;
  });
  if (ok) toast('Using the studio default schedule');
  return ok;
}
