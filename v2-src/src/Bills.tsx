/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { takeHint, takeHintFor } from './lib/hints';
import Dialog from './ui/Dialog';
import DocPreview from './DocPreview';
import { scoped, staffPerms } from './lib/access';
import { formatINR, formatLakhs } from './lib/home';
import { openClientHint } from './lib/clients';
import { msList } from './lib/payments';
import { toast } from './lib/save';
import { BILL_STATUSES, type BillDraft, TAX_TYPES, billAmount, billRecords, billsOf, deleteBill, invGross, invGst, invoiceSpec, saveBill, setBillStatus, statusLabel } from './lib/bills';
import { Icon } from './icons';

const FILTERS = ['All', 'Draft', 'Sent', 'Paid'];

export default function Bills({ state, staff, go }: { state: any; staff: any; go: (id: string) => void }) {
  const perms = staffPerms(state, staff);
  const edit = Boolean(perms.canEditBilling);
  const clients = scoped(state, staff).clients;
  const all = billsOf(state, staff, clients);
  const [filter, setFilter] = useState<string>(() => (FILTERS.includes(state.billFilter) ? state.billFilter : 'All'));
  const [form, setForm] = useState(() => Boolean(takeHint('newBill')) && Boolean(perms.canEditBilling));
  const by = (st: string) => all.filter((i: any) => i.status === st);
  const sum = (l: any[]) => l.reduce((s, i) => s + invGross(i), 0);
  const billed = [...by('Sent'), ...by('Paid')];
  const list = (filter === 'All' ? all : by(filter)).slice().sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)));
  const tile = (label: string, value: string, foot: string, cls: string, f: string, k: string) => (
    <button type="button" className={'card kpi ' + k + (filter === f ? ' on' : '')} aria-pressed={filter === f} onClick={() => setFilter(f)}><small>{label}</small><b className={cls}>{value}</b><span>{foot}</span></button>
  );
  return (
    <div className="wrap billx">
      <div className="ph">
        <div><h1 className="ttl">GST bills</h1><p className="pmut">Milestone tax invoices raised on each client's estimate.</p></div>
        {edit && <button type="button" className="btn pri" onClick={() => setForm(true)}><Icon name="plus" size={16}/>New bill</button>}
      </div>
      <div className="kpis">
        {tile('Billed', formatLakhs(sum(billed)), `${billed.length} bill${billed.length === 1 ? '' : 's'} sent`, '', 'All', 'k1')}
        {tile('Received', formatLakhs(sum(by('Paid'))), `${by('Paid').length} paid`, 'amt in', 'Paid', 'k2')}
        {tile('Payment due', formatLakhs(sum(by('Sent'))), by('Sent').length ? `${by('Sent').length} awaiting payment` : 'Nothing pending', by('Sent').length ? 'amt out' : '', 'Sent', 'k3')}
        {tile('Drafts', String(by('Draft').length), by('Draft').length ? `${formatLakhs(sum(by('Draft')))} not sent yet` : 'No drafts', '', 'Draft', 'k4')}
      </div>
      <div className="chips" role="group" aria-label="Show">
        {FILTERS.map(f => <button type="button" key={f} className={'chip' + (filter === f ? ' on' : '')} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f === 'Sent' ? 'Awaiting payment' : f} <b>{f === 'All' ? all.length : by(f).length}</b></button>)}
      </div>
      {list.length ? <div className="bills">{list.map((inv: any) => <BillCard key={inv.id} state={state} staff={staff} inv={inv} edit={edit} open={(cid: string) => { openClientHint(cid, 'payments'); go('clients'); }} />)}</div>
        : <section className="card none">{all.length ? 'No bills in this view.' : <>No bills yet.{edit ? <> Use <b>+ New bill</b> to raise your first milestone invoice.</> : null}</>}</section>}
      {form && <BillForm state={state} staff={staff} close={() => setForm(false)} />}
    </div>
  );
}

function BillCard({ state, staff, inv, edit, open }: { state: any; staff: any; inv: any; edit: boolean; open: (cid: string) => void }) {
  const taxable = Number(inv.taxableAmount) || 0; const gst = invGst(inv);
  const client = inv.clientId && (state.clients || []).find((c: any) => c.id === inv.clientId);
  const cName = String(inv.clientName || '').replace(/\s*\(.*\)$/, '');
  const [view, setView] = useState(() => takeHintFor('bill', inv.id));
  const tone = inv.status === 'Paid' ? 'ok' : inv.status === 'Sent' ? 'warn' : '';
  return (
    <section className="card bill">
      <div className="bill-m">
        <div className="bill-t"><b>{inv.invoiceNo}</b><span className={'tag ' + tone}>{statusLabel(inv.status)}</span><small>{inv.date}</small></div>
        {client ? <button type="button" className="linkbtn bill-c" onClick={() => open(client.id)}>{cName} ›</button> : <b className="bill-c">{cName}</b>}
        <small>{inv.milestone} • {inv.taxType === 'IGST' ? 'IGST 18%' : 'CGST 9% + SGST 9%'}{inv.gstBasis === 'material' ? ' on material value' : ''}</small>
      </div>
      <div className="bill-s">
        <div className="bill-a"><small>Taxable {formatINR(taxable)} + GST {formatINR(gst)}</small><b>{formatINR(taxable + gst)}</b></div>
        <div className="acts">
          <select className="inp" aria-label={`Status of bill ${inv.invoiceNo}`} value={inv.status} disabled={!edit} onChange={e => setBillStatus(inv.id, e.target.value, staff)}>{BILL_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}</select>
          <button type="button" className="btn sm pri" onClick={() => setView(true)}>View invoice</button>
          {edit && <button type="button" className="btn sm g" aria-label={`Delete bill ${inv.invoiceNo}`} title="Delete bill" onClick={() => deleteBill(inv.id, staff)}>✕</button>}
        </div>
      </div>
      {view && <DocPreview state={state} spec={invoiceSpec(state, inv)} close={() => setView(false)} />}
    </section>
  );
}

/** New milestone GST bill — like the studio app's "Create Milestone GST Invoice". */
export function BillForm({ state, staff, close, clientId, msIdx }: { state: any; staff: any; close: () => void; clientId?: string; msIdx?: number }) {
  const recs = billRecords(state, scoped(state, staff).clients);
  const first = (clientId && recs.find(r => r.clientId === clientId)) || recs[0];
  const start = (recId: string, cid: string, i: number) => ({ recId, clientId: cid, msIdx: i, taxType: 'CGST_SGST', amount: String(billAmount(state, recId, cid, i)) });
  const [d, setD] = useState<BillDraft>(() => (first ? start(first.id, first.clientId, msIdx || 0) : { recId: '', clientId: '', msIdx: 0, taxType: 'CGST_SGST', amount: '' }));
  const c = (state.clients || []).find((x: any) => x.id === d.clientId);
  const msl = msList(state, c);
  const save = () => { const err = saveBill(state, d); if (err) { toast(err); return; } close(); };
  return (
    <Dialog title="New milestone GST bill" onClose={close}>
      {recs.length ? <form onSubmit={e => { e.preventDefault(); save(); }}>
        <div className="fgrid">
          <label className="fl wide"><small>Client / estimate *</small><select className="inp full" value={d.recId} onChange={e => { const r = recs.find(x => x.id === e.target.value)!; setD({ ...start(r.id, r.clientId, Math.min(d.msIdx, msList(state, (state.clients || []).find((x: any) => x.id === r.clientId)).length - 1)), taxType: d.taxType }); }}>
            {recs.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select></label>
          <label className="fl"><small>Payment milestone *</small><select className="inp full" value={d.msIdx} onChange={e => { const i = Number(e.target.value); setD({ ...d, msIdx: i, amount: String(billAmount(state, d.recId, d.clientId, i)) }); }}>
            {msl.map((m: any, i: number) => <option key={m.label} value={i}>{m.label}</option>)}
          </select></label>
          <label className="fl"><small>GST tax type</small><select className="inp full" value={d.taxType} onChange={e => setD({ ...d, taxType: e.target.value })}>{TAX_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="fl wide"><small>Taxable amount (₹) — worked out from the estimate</small><input className="inp full" type="number" inputMode="decimal" min={0} value={d.amount} onChange={e => setD({ ...d, amount: e.target.value })} /></label>
        </div>
        <p className="mut sm">Saved as a Draft. Change it to Sent when you send it, and Paid when the money comes in.</p>
        <div className="dlg-acts"><button type="button" className="btn" onClick={close}>Cancel</button><button type="submit" className="btn pri">Create bill</button></div>
      </form> : <div className="empty"><p>Bills are raised on a client's estimate. None of your clients has an estimate yet — create one first.</p><div className="dlg-acts"><button type="button" className="btn" onClick={close}>Close</button></div></div>}
    </Dialog>
  );
}
