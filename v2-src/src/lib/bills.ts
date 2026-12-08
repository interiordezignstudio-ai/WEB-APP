/* eslint-disable @typescript-eslint/no-explicit-any */
// GST bills — same rules as the studio app's renderBilling / syncInvoiceReceipts / form-new-bill / data-invoice-del.
import { formatINR } from './home';
import { saveStudio, toast, uid } from './save';
import { getDateOffset, versionSummary } from './clients';
import { msList } from './payments';
import { trashArr } from './selections';
import { bankRowsFor } from './backup';
import type { Spec } from './docspec';

export const BILL_STATUSES = ['Draft', 'Sent', 'Paid'];
export const TAX_TYPES: [string, string][] = [['CGST_SGST', 'Maharashtra Intra-State (9% CGST + 9% SGST)'], ['IGST', 'Inter-State Supply (18% IGST)']];
export const invGst = (inv: any) => (inv && typeof inv.gstAmount === 'number' ? inv.gstAmount : (Number(inv && inv.taxableAmount) || 0) * 0.18);
export const invGross = (inv: any) => (Number(inv.taxableAmount) || 0) + invGst(inv);
export const statusLabel = (st: string) => (st === 'Sent' ? 'Awaiting payment' : st);
export function billsOf(state: any, staff: any, scopedClients: any[]) {
  const all = Array.isArray(state.invoices) ? state.invoices : [];
  if (staff.scope === 'All Records') return all;
  const ids = new Set(scopedClients.map((c: any) => c.id));
  return all.filter((i: any) => ids.has(i.clientId));
}

/** Paid bills count as money received once (an automatic receipt), exactly like syncInvoiceReceipts. */
function syncReceipts(data: any, me: any) {
  if (!Array.isArray(data.money)) data.money = [];
  if (!Array.isArray(data.vendors)) data.vendors = [];
  const today = getDateOffset(0); const firstRun = !data.moneySynced;
  (data.invoices || []).forEach((inv: any) => {
    const linked = data.money.filter((m: any) => m.invoiceId === inv.id);
    const auto = linked.find((m: any) => m.auto);
    const gross = Math.round(invGross(inv));
    if (inv.status === 'Paid') {
      if (!linked.length && !inv.noAutoReceipt) {
        data.money.push({ id: 'mi_' + inv.id, dir: 'in', auto: true, invoiceId: inv.id, date: inv.paidDate || (firstRun ? inv.date : today) || today, amount: gross, clientId: inv.clientId || '', kind: 'Milestone', mode: 'Bank transfer', ref: '', note: `Bill ${inv.invoiceNo || ''}${inv.milestone ? ' · ' + inv.milestone : ''}`, by: me.email || '', createdAt: new Date().toISOString() });
        if (!inv.paidDate) inv.paidDate = firstRun ? inv.date : today;
      } else if (auto && auto.amount !== gross) auto.amount = gross;
    } else if (auto) { data.money = data.money.filter((m: any) => m !== auto); delete inv.paidDate; }
  });
  if (firstRun) data.moneySynced = true;
}
export function setBillStatus(id: string, st: string, me: any) {
  let no = '';
  const ok = saveStudio(data => {
    const inv = (data.invoices || []).find((i: any) => i.id === id); if (!inv) return false;
    no = inv.invoiceNo; inv.status = st; if (st === 'Paid') inv.paidDate = getDateOffset(0);
    syncReceipts(data, me);
  });
  if (!ok) { toast('Could not save. Please try again.'); return; }
  toast(st === 'Paid' ? `Bill ${no} paid — added to money received` : `Bill ${no}: ${statusLabel(st)}`);
}
export function deleteBillText(state: any, inv: any) {
  const linked = (state.money || []).filter((m: any) => m.invoiceId === inv.id);
  const auto = linked.filter((m: any) => m.auto), manual = linked.filter((m: any) => !m.auto);
  return { auto: auto.reduce((s: number, m: any) => s + (Number(m.amount) || 0), 0), manual: manual.length };
}
/** Delete a bill: its automatic receipt goes too; payments entered against it stay (with the milestone). Trash + Undo. */
export function deleteBill(id: string, me: any) {
  let snap: any = null, tid = '';
  const ok = saveStudio(data => {
    const list = Array.isArray(data.invoices) ? data.invoices : []; const idx = list.findIndex((i: any) => i.id === id); if (idx < 0) return false;
    const inv = list[idx];
    const money = Array.isArray(data.money) ? data.money : [];
    snap = { inv: JSON.parse(JSON.stringify(inv)), idx, auto: money.map((m: any, i: number) => [i, m]).filter(([, m]: any) => m.invoiceId === inv.id && m.auto).map(([i, m]: any) => [i, JSON.parse(JSON.stringify(m))]), manual: money.filter((m: any) => m.invoiceId === inv.id && !m.auto).map((m: any) => [m.id, m.milestone]) };
    data.money = money.filter((m: any) => !(m.invoiceId === inv.id && m.auto));
    data.money.forEach((m: any) => { if (m.invoiceId === inv.id) { if (!m.milestone && inv.milestone) m.milestone = inv.milestone; delete m.invoiceId; } });
    data.invoices = list.filter((i: any) => i !== inv);
    const c = (data.clients || []).find((x: any) => x.id === inv.clientId);
    tid = trashArr(data, 'invoices', idx, inv, `GST bill: ${inv.invoiceNo}`, '🧾', c ? `in ${c.name}` : '', me);
  });
  if (!ok) { toast('Could not delete. Please try again.'); return; }
  toast(`Bill ${snap.inv.invoiceNo} deleted · kept in Trash for 30 days`, { label: 'Undo', run: () => saveStudio(data => {
    if (!Array.isArray(data.invoices)) data.invoices = [];
    if (!data.invoices.some((i: any) => i.id === snap.inv.id)) data.invoices.splice(Math.min(snap.idx, data.invoices.length), 0, snap.inv);
    if (!Array.isArray(data.money)) data.money = [];
    snap.auto.forEach(([i, m]: any) => { if (!data.money.some((x: any) => x.id === m.id)) data.money.splice(Math.min(i, data.money.length), 0, m); });
    snap.manual.forEach(([mid, ms]: any) => { const m = data.money.find((x: any) => x.id === mid); if (m) { m.invoiceId = snap.inv.id; if (ms === undefined) delete m.milestone; else m.milestone = ms; } });
    data.trash = (data.trash || []).filter((x: any) => x.id !== tid);
  }) });
}

// ---- new bill ----
/** Estimates a bill can be raised on: each client's estimate and final estimate (records that already exist). */
export function billRecords(state: any, clients: any[]) {
  const boqs = state.boqs || {};
  const recs: { id: string; clientId: string; label: string }[] = [];
  clients.forEach((c: any) => { if (boqs[c.id] && boqs[c.id].versions) recs.push({ id: c.id, clientId: c.id, label: boqs[c.id].clientName || c.name }); });
  clients.forEach((c: any) => { if (c.finalBoqId && boqs[c.finalBoqId] && boqs[c.finalBoqId].versions) recs.push({ id: c.finalBoqId, clientId: c.id, label: `FINAL — ${c.name}` }); });
  return recs;
}
const verOf = (boq: any) => boq.versions[boq.approvedVersion || boq.activeVersion || 'A'] || boq.versions.A;
export function billAmount(state: any, recId: string, clientId: string, msIdx: number) {
  const boq = (state.boqs || {})[recId]; if (!boq) return 0;
  const ver = verOf(boq); if (!ver) return 0;
  const s = versionSummary(ver); const c = (state.clients || []).find((x: any) => x.id === clientId);
  const sub = !(c && c.feesSeparate === false) ? Math.max(0, s.taxableTotal - s.designFee - s.execFee) : s.taxableTotal;
  const m = msList(state, c)[msIdx];
  return m ? Math.max(0, Math.round(sub * m.pct)) : 0;
}
export type BillDraft = { recId: string; clientId: string; msIdx: number; taxType: string; amount: string };
export function saveBill(state: any, d: BillDraft): string {
  const boq = (state.boqs || {})[d.recId]; if (!boq) return 'Choose the client';
  const amt = Number(d.amount) || 0; if (amt <= 0) return 'Enter the taxable amount';
  const c = (state.clients || []).find((x: any) => x.id === d.clientId);
  const ms = msList(state, c)[d.msIdx];
  let no = '';
  const ok = saveStudio(data => {
    if (!Array.isArray(data.invoices)) data.invoices = [];
    const b = (data.boqs || {})[d.recId]; if (!b) return false;
    const ver = verOf(b); const sumV = versionSummary(ver);
    no = `IDS/26-27/${String(data.invoices.length + 15).padStart(3, '0')}`;
    const inv: any = { id: uid('inv'), invoiceNo: no, date: getDateOffset(0), clientId: d.clientId, clientName: `${b.clientName || 'Client'} (${ver.title})`, milestone: ms ? ms.label : '30% Booking & Design Advance', taxType: d.taxType || 'CGST_SGST', taxableAmount: amt };
    if (sumV.gstBasis === 'material' && sumV.taxableTotal > 0) { const base = Math.round(amt * (sumV.materialTotal / sumV.taxableTotal)); Object.assign(inv, { gstBasis: 'material', gstBase: base, gstAmount: Math.round(base * 0.18 * 100) / 100 }); }
    inv.status = 'Draft';
    data.invoices.unshift(inv);
  });
  if (!ok) return 'Could not save. Please try again.';
  toast(`GST bill ${no} created · ${formatINR(amt)} + GST`);
  return '';
}

/** The GST tax invoice (preview + PDF) — the studio app's buildInvoicePreviewHtml / invoice PDF. */
export function invoiceSpec(state: any, inv: any): Spec {
  const taxable = Number(inv.taxableAmount) || 0; const gst = invGst(inv); const total = taxable + gst;
  const tag = inv.gstBasis === 'material' ? ` on material value ${formatINR(inv.gstBase || 0)}` : '';
  const tax: [string, string][] = inv.taxType === 'IGST' ? [[`IGST @ 18%${tag}`, formatINR(gst)]] : [[`CGST @ 9%${tag}`, formatINR(gst / 2)], [`SGST @ 9%${tag}`, formatINR(gst / 2)]];
  return {
    title: 'GST TAX INVOICE', docTitle: `Tax Invoice — ${inv.invoiceNo}`, filename: String(inv.invoiceNo || 'Invoice').replace(/\//g, '_'),
    info: { leftLabel: 'Billed To', leftName: inv.clientName || '', rightLabel: 'Invoice Details', rightLines: [`Invoice No: ${inv.invoiceNo}`, `Date: ${inv.date} • Status: ${inv.status}`] },
    blocks: [
      { type: 'table', cols: [{ label: 'SAC', w: 22 }, { label: 'Milestone Description', w: 119 }, { label: 'Taxable Value (₹)', w: 45, align: 'right' }], rows: [{ cells: ['998391', `${inv.milestone} — Interior Design & Turnkey Execution Services`, formatINR(taxable)] }] },
      { type: 'totals', rows: [...tax, ['Total Invoice Amount', formatINR(total), { bold: true, fill: '#F8E9DF', color: '#A44A22' }]] },
      { type: 'bank', rows: bankRowsFor(state, 'invoice') },
    ],
    footer: true,
  };
}
