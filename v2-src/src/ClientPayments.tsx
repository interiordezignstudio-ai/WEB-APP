/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { Icon } from './icons';
import { PartnerSheetCard } from './PartnerSheet';
import Dialog from './ui/Dialog';
import { BillForm } from './Bills';
import { invoiceSpec } from './lib/bills';
import MsEditor from './MsEditor';
import { formatINR } from './lib/home';
import { clientFinance } from './lib/clients';
import { toast } from './lib/save';
import type { WaCtx } from './lib/wa';
import WaSend from './WaSend';
import Onboard from './Onboard';
import DocPreview from './DocPreview';
import PhotoViewer from './ui/PhotoViewer';
import { compressImageFile } from './lib/selections';
import type { Spec } from './lib/docspec';
import { type HubPayF, clientStatement, hubPayRows } from './lib/statement';
import { payDirIsIn, tradeNames } from './lib/paymain';
import { EditTradesLink } from './Trades';
import { TOKEN_READY_STAGES, leadClientOf } from './lib/onboard';
import {
  IN_KINDS, OUT_CATS, PAY_MODES, VENDOR_TYPES, type PayDraft, deletePayment, draftFrom, isFeePay, markMilestoneDue, markMilestonePaid,
  milestoneStatus, moneySum, moneyTitle, msList, msName, newDraft, leadTokenDraft, partyName, savePayment, vendorById,
} from './lib/payments';

const NO_F: HubPayF = { dir: '', v: '', cat: '', q: '' };
const day = (d: string) => { const x = d ? new Date(d + 'T00:00:00') : null; return x && !isNaN(+x) ? x.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };

export default function ClientPayments({ c, state, staff, perms }: { c: any; state: any; staff: any; perms: any }) {
  const edit = Boolean(perms.canEditBilling);
  const fin = clientFinance(state, c);
  const [open, setOpen] = useState<number | null>(null);
  const [form, setForm] = useState<{ id: string | null; d: PayDraft } | null>(null);
  const [billFor, setBillFor] = useState<number | null>(null);
  const [hf, setHf] = useState<HubPayF>(NO_F);
  const [doc, setDoc] = useState<Spec | null>(null);
  const [msEd, setMsEd] = useState(false);
  const setH = (k: keyof HubPayF) => (e: any) => setHf({ ...hf, [k]: e.target.value });
  const { allIns, allOuts, ins, outs } = hubPayRows(state, c, hf, edit);
  const projVendors = [...new Set(allOuts.map((m: any) => m.vendorId).filter(Boolean))].map(id => vendorById(state, id as string)).filter(Boolean).sort((a: any, b: any) => a.name.localeCompare(b.name));
  const projCats = [...new Set(allOuts.map((m: any) => m.category).filter(Boolean))].sort() as string[];
  const projTypes = [...new Set(projVendors.map((v: any) => v.type).filter(Boolean))].sort() as string[];
  const projTrades = [...new Set(projVendors.map((v: any) => v.trade).filter(Boolean))].sort() as string[];
  const hOn = hf.v || hf.cat || hf.q || hf.dir;
  const ms = msList(state, c).map((_: any, i: number) => milestoneStatus(state, c, fin, i));
  const loose = allIns.filter((m: any) => ms.every((x: any) => !x.payments.includes(m)) && !isFeePay(state, m));

  const Row = ({ m }: { m: any }) => (
    <div className="pay-row">
      <span className={'pay-ico ' + m.dir} aria-hidden="true">{m.dir === 'in' ? '↓' : '↑'}</span>
      <div className="rt">
        {m.dir === 'in' ? <b>{moneyTitle(state, m)}</b> : <b>{partyName(state, m)} <span className="mut">· {moneyTitle(state, m)}</span></b>}
        <small>{[day(m.date), m.dir === 'in' ? '' : m.category, m.mode, m.ref ? 'Ref ' + m.ref : '', m.auto ? 'from bill' : ''].filter(Boolean).join(' · ')}</small>
        {m.note && !m.auto ? <small className="pnote">{m.note}</small> : null}
        <PayRowPhotos m={m} />
      </div>
      <b className={'amt ' + m.dir}>{m.dir === 'in' ? '+' : '−'}{formatINR(m.amount)}</b>
      {edit && <span className="acts">
        <button type="button" className="btn sm" onClick={() => setForm({ id: m.id, d: draftFrom(m) })}>Edit</button>
        <button type="button" className="btn sm g" aria-label={`Delete payment of ${formatINR(m.amount)}`} title="Delete payment" onClick={() => deletePayment(m.id, staff)}>✕</button>
      </span>}
    </div>
  );

  return (
    <div className="pays">
      <div className="kpis">
        <div className="card kpi k2"><small>Received</small><b>{formatINR(fin.received)}</b><span>{ins.length} payment{ins.length === 1 ? '' : 's'}</span></div>
        {edit && <div className="card kpi k3"><small>Spent</small><b>{formatINR(fin.spent)}</b><span>Vendors & labour</span></div>}
        {edit && <div className="card kpi k4"><small>Balance</small><b className={fin.received - fin.spent < 0 ? 'late' : ''}>{formatINR(fin.received - fin.spent)}</b><span>Received − spent</span></div>}
        <div className="card kpi k1"><small>To collect</small><b>{fin.contract ? formatINR(Math.max(0, fin.contract - fin.received)) : '—'}</b><span>{fin.contract ? 'Of the approved estimate' : 'No approved estimate yet'}</span></div>
      </div>

      <section className="card"><h3>Payment schedule{edit && <button type="button" className="btn sm" onClick={() => setMsEd(true)}>✎ Edit schedule</button>}</h3>
        <div className="ms-list">
          {ms.map((m: any, i: number) => {
            const isOpen = open === i;
            const bill = fin.invoices.find((v: any) => msName(v.milestone) === msName(m.label));
            const pill = { paid: 'Paid', part: 'Part paid', due: 'Due' }[m.status as 'paid'];
            return (
              <div key={m.label + i} className={'ms ' + m.status + (isOpen ? ' open' : '')}>
                <button type="button" className="ms-main" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)}>
                  <span className="num" aria-hidden="true">{m.status === 'paid' ? '✓' : i + 1}</span>
                  <span className="rt"><b>{m.label}</b>
                    <small>{m.expected ? `${formatINR(m.expected)}${m.received ? ` · received ${formatINR(m.received)}` : ''}${m.status === 'part' ? ` · balance ${formatINR(m.balance)}` : ''}${m.received > m.expected + 1 ? ` · ${formatINR(m.received - m.expected)} extra` : ''}` : m.received ? `received ${formatINR(m.received)}` : 'Add an estimate to see the amount'}</small>
                    {m.expected ? <span className="bar"><i style={{ width: Math.min(100, Math.round(m.received / m.expected * 100)) + '%' }} /></span> : null}
                  </span>
                  <span className={'tag ' + (m.status === 'paid' ? 'ok' : m.status === 'part' ? 'warn' : 'late')}>{pill}</span>
                </button>
                {isOpen && <div className="ms-panel">
                  {m.payments.length ? m.payments.map((p: any) => <Row key={p.id} m={p} />) : <p className="none">No payment recorded for this milestone yet.</p>}
                  {edit && <div className="acts">
                    {m.status !== 'paid' && m.expected > 0 && <button type="button" className="btn sm pri" onClick={() => markMilestonePaid(state, c, fin, i, staff)}>Mark fully paid · {formatINR(m.balance)}</button>}
                    {m.status !== 'paid' && <button type="button" className="btn sm" onClick={() => setForm({ id: null, d: newDraft(state, 'in', c, i) })}><Icon name="plus" size={16}/>Part payment</button>}
                    {m.payments.length > 0 && <button type="button" className="btn sm" onClick={() => markMilestoneDue(state, c, fin, i)}>Mark as due</button>}
                    {bill ? <button type="button" className="btn sm" onClick={() => setDoc(invoiceSpec(state, bill))}>Bill {bill.invoiceNo} · {bill.status}</button> : <button type="button" className="btn sm" onClick={() => setBillFor(i)}>Create GST bill</button>}
                  </div>}
                </div>}
              </div>
            );
          })}
        </div>
      </section>

      <section className="card mt"><h3>Money in & out
        {edit && <span className="h-acts">{(allIns.length + allOuts.length) > 0 && <button type="button" className="btn sm" title="PDF of the payments shown with the filters below" onClick={() => { const sp = clientStatement(state, c, hf, edit); if (sp) setDoc(sp); else toast('Nothing to put in the PDF with these filters'); }}>PDF (as filtered)</button>}<button type="button" className="btn sm pri" onClick={() => setForm({ id: null, d: newDraft(state, 'in', c) })}><Icon name="plus" size={16}/>Received</button><button type="button" className="btn sm" onClick={() => setForm({ id: null, d: newDraft(state, 'out', c) })}><Icon name="plus" size={16}/>Paid out</button></span>}
      </h3>
        {edit && (allIns.length + allOuts.length) > 1 && <>
          <div className="filters pf hub-pf">
            <select className="inp" aria-label="In or out" value={hf.dir} onChange={setH('dir')}>
              <option value="">Money in &amp; out</option><option value="in">Received only</option><option value="out">Paid out only</option>
              <optgroup label="Received from clients"><option value="fees">Design &amp; PM fees</option><option value="fee:design">Design fee only (incl. token)</option><option value="fee:pm">Project management fee only</option><option value="nofees">Without fees (milestones &amp; other)</option></optgroup>
            </select>
            <select className="inp" aria-label="Vendor or labour" value={hf.v} onChange={setH('v')}><option value="">All vendors &amp; labour</option>{projVendors.map((v: any) => <option key={v.id} value={v.id}>{v.name}{v.trade ? ' · ' + v.trade : ''}</option>)}</select>
            <select className="inp" aria-label="Category or trade" value={hf.cat} onChange={setH('cat')}><option value="">All categories &amp; trades</option>
              {projCats.length > 0 && <optgroup label="Payment category">{projCats.map(x => <option key={x} value={'cat:' + x}>{x}</option>)}</optgroup>}
              {projTypes.length > 0 && <optgroup label="Vendor type">{projTypes.map(x => <option key={x} value={'type:' + x}>{x}</option>)}</optgroup>}
              {projTrades.length > 0 && <optgroup label="Trade">{projTrades.map(x => <option key={x} value={'trade:' + x}>{x}</option>)}</optgroup>}
            </select>
            <input className="inp" type="search" aria-label="Search payments" placeholder="Search vendor, labour, trade, work, UTR…" value={hf.q} onChange={setH('q')} />
          </div>
          {hOn && <p className="fnote">Showing {ins.length + outs.length} of {allIns.length + allOuts.length} · in <b className="amt in">{formatINR(moneySum(ins))}</b> · out <b className="amt out">{formatINR(moneySum(outs))}</b> <button type="button" className="linkbtn" onClick={() => setHf(NO_F)}>Clear filters</button></p>}
        </>}
        <div className={'pay-cols' + (hf.dir || hf.v || hf.cat ? ' one' : '')}>
          {!(hf.v || hf.cat || hf.dir === 'out') && <div><h4>Received from client <span className="mut">{formatINR(moneySum(ins))}</span></h4>{ins.length ? ins.map((m: any) => <Row key={m.id} m={m} />) : <p className="none">{allIns.length ? 'No match.' : 'Nothing received yet.'}</p>}</div>}
          {edit && !payDirIsIn(hf.dir) && <div><h4>Paid to vendors & labour <span className="mut">{formatINR(moneySum(outs))}</span></h4>{outs.length ? outs.map((m: any) => <Row key={m.id} m={m} />) : <p className="none">{allOuts.length ? 'No match.' : 'No payments made for this project yet.'}</p>}</div>}
        </div>
        {loose.length > 0 && <p className="mut sm">{loose.length} received payment{loose.length === 1 ? ' is' : 's are'} not linked to a milestone.</p>}
      </section>
      <PartnerSheetCard c={c} state={state} staff={staff} perms={perms} />
      {doc && <DocPreview state={state} spec={doc} close={() => setDoc(null)} />}
      {msEd && <MsEditor c={c} state={state} close={() => setMsEd(false)} />}
      {form && <PayForm state={state} staff={staff} c={c} id={form.id} start={form.d} close={() => setForm(null)} />}
      {billFor !== null && <BillForm state={state} staff={staff} clientId={c.id} msIdx={billFor} close={() => setBillFor(null)} />}
    </div>
  );
}

/** `pick`: no fixed client — shows a Client / Project picker (the main Payments screen). */
export function PayForm({ state, staff, c: fixed, id, start, close, pick, follow = true }: { state: any; staff: any; c: any; id: string | null; start: PayDraft; close: () => void; pick?: boolean; follow?: boolean }) {
  const [d, setD] = useState<PayDraft>(start);
  const [sendWa, setSendWa] = useState(true);
  const [view, setView] = useState<number | null>(null);
  const [after, setAfter] = useState<{ kind: 'onboard' | 'wa'; ctx: WaCtx; tpl: string } | null>(null);
  const set = (k: keyof PayDraft) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setD(x => ({ ...x, [k]: e.target.value }));
  const isIn = d.dir === 'in';
  const clients = state.clients || [];
  const c = pick ? clients.find((x: any) => x.id === d.clientId) || null : fixed;
  const fin = c ? clientFinance(state, c) : null;
  const msl = c ? msList(state, c) : [];
  const fee = isIn && Boolean(c) && isFeePay(state, { dir: 'in', kind: d.kind, clientId: c.id });
  const pickClient = (cid: string) => setD(x => (x.dir === 'in' && !id ? { ...newDraft(state, 'in', clients.find((y: any) => y.id === cid) || null), ...(cid.startsWith('lead:') ? leadTokenDraft(state, cid.slice(5)) : {}), amount: x.amount, date: x.date, mode: x.mode, ref: x.ref, note: x.note, photos: x.photos } : { ...x, clientId: cid }));
  // leads close to booking can be picked too — saving makes them a client (as the studio app)
  const leadCands = pick && isIn && !id ? (state.leads || []).filter((l: any) => TOKEN_READY_STAGES.includes(l.stage) && !leadClientOf(state, l)).sort((a: any, b: any) => (a.stage === 'Closed Won' ? 0 : 1) - (b.stage === 'Closed Won' ? 0 : 1) || String(a.name).localeCompare(String(b.name))) : [];
  const clientOpts = clients.map((x: any) => <option key={x.id} value={x.id}>{x.name}</option>);
  const picker = pick ? <label className="fl wide"><small>{isIn ? 'Client *' : 'Project'}</small><select className="inp full" value={d.clientId} onChange={e => pickClient(e.target.value)}>
    <option value="">{isIn ? '— choose client —' : 'Office / general (no project)'}</option>{isIn ? <optgroup label="Onboarded clients">{clientOpts}</optgroup> : clientOpts}
    {leadCands.length > 0 && <optgroup label="Leads — will be added to Onboarded Clients">{leadCands.map((l: any) => <option key={l.id} value={'lead:' + l.id}>{l.name} ({l.stage === 'Closed Won' ? 'won' : String(l.stage).toLowerCase()})</option>)}</optgroup>}
  </select></label> : null;
  const vendors = (state.vendors || []).slice().sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
  const msIdx = msl.findIndex((x: any) => d.milestone && msName(x.label) === msName(d.milestone));
  const msNow = msIdx >= 0 && fin ? milestoneStatus(state, c, fin, msIdx) : null;
  // after a new payment, like the studio app: the onboarding window for a token, else a WhatsApp to the client / vendor
  const save = () => {
    let next: typeof after = null;
    const err = savePayment(state, id, fee ? { ...d, milestone: '' } : d, staff, (entry, data) => {
      if (id || !sendWa || !follow) return;
      if (entry.dir === 'in') {
        const cl = (data.clients || []).find((x: any) => x.id === entry.clientId); const o = (cl && cl.onboarding) || {};
        if (cl && entry.kind === 'Token' && !(o.mailAt && o.waAt)) next = { kind: 'onboard', ctx: { kind: 'client', id: cl.id }, tpl: '' };
        else if (cl && cl.phone) next = { kind: 'wa', ctx: { kind: 'client', id: cl.id, payId: entry.id }, tpl: 'wa_c_received' };
      } else {
        const v = vendorById(data, entry.vendorId);
        if (v && v.phone) next = { kind: 'wa', ctx: { kind: 'vendor', id: entry.vendorId, payId: entry.id }, tpl: 'wa_v_paid' };
      }
    });
    if (err) { toast(err); return; }
    if (next) setAfter(next); else close();
  };
  if (after) return after.kind === 'onboard' ? <Onboard state={state} staff={staff} clientId={after.ctx.id} close={close} /> : <WaSend state={state} staff={staff} ctx={after.ctx} tplId={after.tpl} close={close} />;
  const photos = d.photos || [];
  const addPhotos = async (files: File[]) => {
    if (!files.length) return;
    let bad = 0; const got: string[] = [];
    for (const f of files) { try { got.push(await compressImageFile(f, 1000, 0.72)); } catch { bad++; } }
    setD(x => ({ ...x, photos: [...(x.photos || []), ...got] }));
    toast(`${files.length - bad} photo${files.length - bad === 1 ? '' : 's'} added${bad ? ` · ${bad} could not be read` : ''}`);
  };
  const switchDir = (dir: 'in' | 'out') => setD(x => ({ ...newDraft(state, dir, c), amount: x.amount, date: x.date, mode: x.mode, photos: x.photos }));
  return (
    <Dialog title={id ? 'Edit payment' : isIn ? 'Money received' : 'Payment made'} onClose={close}>
      <form onSubmit={e => { e.preventDefault(); save(); }}>
        {d.siteBillId ? <p className="note">For site bill <b>{((state.siteBills || []).find((b: any) => b.id === d.siteBillId) || {}).billNo} · {((state.siteBills || []).find((b: any) => b.id === d.siteBillId) || {}).title}</b></p> : null}
        {d.poId ? <p className="note">For purchase order <b>{((state.pos || []).find((x: any) => x.id === d.poId) || {}).poNo} · {((state.pos || []).find((x: any) => x.id === d.poId) || {}).category}</b></p> : null}
        {!id && !d.siteBillId && !d.poId && <div className="seg" role="group" aria-label="In or out"><button type="button" aria-pressed={isIn} className={isIn ? 'on' : ''} onClick={() => switchDir('in')}>↓ Received</button><button type="button" aria-pressed={!isIn} className={!isIn ? 'on' : ''} onClick={() => switchDir('out')}>↑ Paid out</button></div>}
        <div className="fgrid">
          <label className="fl"><small>Amount (₹) *</small><input className="inp full" type="number" inputMode="decimal" min={0} value={d.amount} onChange={set('amount')} placeholder="e.g. 50000" autoFocus /></label>
          <label className="fl"><small>Date *</small><input className="inp full" type="date" value={d.date} onChange={set('date')} /></label>
          {isIn ? <>
            {picker}
            <label className="fl"><small>Payment for</small><select className="inp full" value={d.kind} onChange={set('kind')}>{IN_KINDS.map(k => <option key={k}>{k}</option>)}</select></label>
            {fee ? <p className="fl wide mut sm">{d.kind === 'Token' ? 'The token is counted in the design fee' : d.kind + ' is recorded separately'} — it is not counted against the payment milestones.</p>
              : <label className="fl wide"><small>Against milestone</small><select className="inp full" value={msIdx >= 0 ? msl[msIdx].label : ''} onChange={set('milestone')}>
                <option value="">— not linked to a milestone —</option>
                {msl.map((x: any, i: number) => { const s = milestoneStatus(state, c, fin!, i); return <option key={x.label} value={x.label}>{x.label}{s.expected ? ` — ${s.status === 'paid' ? 'paid' : 'balance ' + formatINR(s.balance)}` : ''}</option>; })}
              </select>{msNow && msNow.balance > 0 && !id ? <button type="button" className="linkbtn" onClick={() => setD(x => ({ ...x, amount: String(msNow.balance) }))}>Fill balance {formatINR(msNow.balance)}</button> : null}</label>}
          </> : <>
            <label className="fl wide"><small>Paid to *</small><select className="inp full" value={d.vendorId} onChange={e => { const v = vendorById(state, e.target.value); setD(x => ({ ...x, vendorId: e.target.value, category: v ? (v.type === 'Vendor / supplier' ? 'Material' : v.type === 'Contractor' ? 'Contractor' : 'Labour') : x.category })); }}>
              <option value="">— choose —</option>{vendors.map((v: any) => <option key={v.id} value={v.id}>{v.name}{v.trade ? ' · ' + v.trade : ''}</option>)}<option value="__new">+ New vendor / labour</option>
            </select></label>
            {d.vendorId === '__new' && <div className="fl wide sub fgrid">
              <label className="fl"><small>Name *</small><input className="inp full" value={d.nvName} onChange={set('nvName')} placeholder="e.g. Ramesh Mistry" /></label>
              <label className="fl"><small>Phone</small><input className="inp full" type="tel" inputMode="tel" value={d.nvPhone} onChange={set('nvPhone')} placeholder="98XXXXXXXX" /></label>
              <label className="fl"><small>Type</small><select className="inp full" value={d.nvType} onChange={set('nvType')}>{VENDOR_TYPES.map(t => <option key={t}>{t}</option>)}</select></label>
              <label className="fl"><small>Trade / work <EditTradesLink state={state} /></small><input className="inp full" list="v2-trades-p" value={d.nvTrade} onChange={set('nvTrade')} placeholder="Carpenter, Electrician…" /><datalist id="v2-trades-p">{tradeNames(state).map((x: string) => <option key={x} value={x} />)}</datalist></label>
            </div>}
            {picker}
            <label className="fl"><small>Category</small><select className="inp full" value={d.category} onChange={set('category')}>{OUT_CATS.map(k => <option key={k}>{k}</option>)}</select></label>
            <label className="fl"><small>Work / what for</small><input className="inp full" value={d.work} onChange={set('work')} placeholder="e.g. Kitchen carcass labour" /></label>
          </>}
          <label className="fl"><small>Mode</small><select className="inp full" value={d.mode} onChange={set('mode')}>{PAY_MODES.map(k => <option key={k}>{k}</option>)}</select></label>
          <label className="fl"><small>Reference / UTR</small><input className="inp full" value={d.ref} onChange={set('ref')} placeholder="Optional" /></label>
          <label className="fl wide"><small>Note</small><input className="inp full" value={d.note} onChange={set('note')} placeholder="Optional" /></label>
          <div className="fl wide"><small>Photos / receipts</small>
            <div className="pay-photos">
              {photos.map((ph, i) => <span key={i} className="sb-thumb"><img src={ph} alt={`Photo ${i + 1}`} onClick={() => setView(i)} /><button type="button" aria-label="Remove photo" onClick={() => setD(x => ({ ...x, photos: (x.photos || []).filter((_, k) => k !== i) }))}>✕</button></span>)}
              <label className="btn sm sb-photo-btn">📷 {photos.length ? 'Add more' : 'Add photo / receipt'}<input type="file" accept="image/*" multiple hidden onChange={e => { addPhotos([...(e.target.files || [])]); e.target.value = ''; }} /></label>
            </div>
            <span className="mut sm">UPI screenshot, bank slip, bill or cash receipt.</span>
          </div>
        </div>
        {view !== null && <PhotoViewer list={photos} start={view} close={() => setView(null)} />}
        {!id && follow && <label className="chk-row"><input type="checkbox" checked={sendWa} onChange={e => setSendWa(e.target.checked)} /> {isIn ? (d.kind === 'Token' ? 'Then send the onboarding email & WhatsApp' : 'Then send a thank-you WhatsApp to the client') : 'Then send a WhatsApp to them with the amount'}</label>}
        <div className="dlg-acts"><button type="button" className="btn" onClick={close}>Cancel</button><button type="submit" className="btn pri">{id ? 'Save' : isIn ? 'Save received' : 'Save payment'}</button></div>
      </form>
    </Dialog>
  );
}

/** Receipt photos under a payment row — tap one for the big view (as data-photo-view). */
export function PayRowPhotos({ m }: { m: any }) {
  const [view, setView] = useState<number | null>(null);
  const list: string[] = Array.isArray(m.photos) ? m.photos : [];
  if (!list.length) return null;
  return <div className="pay-row-photos">
    {list.map((ph, i) => <img key={i} src={ph} alt={`Receipt ${i + 1}`} loading="lazy" onClick={() => setView(i)} />)}
    {view !== null && <PhotoViewer list={list} start={view} close={() => setView(null)} />}
  </div>;
}
