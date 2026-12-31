/* eslint-disable @typescript-eslint/no-explicit-any */
import { EditTradesLink } from './Trades';
import DocPreview from './DocPreview';
import type { Spec } from './lib/docspec';
import { ledgerStatement, vendorStatement } from './lib/statement';
import { useState } from 'react';
import { Icon } from './icons';
import Dialog from './ui/Dialog';
import { staffPerms } from './lib/access';
import { formatINR, formatLakhs } from './lib/home';
import { clientFinance, openClientHint } from './lib/clients';
import WaSend from './WaSend';
import { OUT_CATS, VENDOR_TYPES, deletePayment, draftFrom, moneyList, moneySum, moneyTitle, newDraft, leadTokenDraft, partyName, type PayDraft } from './lib/payments';
import {
  PERIODS, type VendorDraft, clientReceived, deleteVendor, downloadCsv, inRange, payDirIsIn, payDirMatch, payMatchesVendorCat, payPeriodRange,
  paySearchText, payWaTarget, saveVendor, toCollectOf, tradeNames, vendorBillsDue, vendorDraft, vendorPoDue, wonNotOnboarded,
} from './lib/paymain';
import { fmtDay } from './lib/site';
import { toast } from './lib/save';
import { convertLead } from './lib/onboard';
import { PayForm, PayRowPhotos } from './ClientPayments';
import QuickPay from './QuickPay';

const VIEWS: [string, string][] = [['ledger', 'All payments'], ['projects', 'By project'], ['vendors', 'Vendors & labour']];

export default function Payments({ state, staff, go }: { state: any; staff: any; go: (id: string) => void }) {
  const perms = staffPerms(state, staff);
  const edit = Boolean(perms.canEditBilling);
  const [view, setView] = useState<string>(() => (VIEWS.some(v => v[0] === state.payView) ? state.payView : 'ledger'));
  const [period, setPeriod] = useState<string>(() => (PERIODS.some(p => p[0] === state.payPeriod) ? state.payPeriod : 'month'));
  const [dates, setDates] = useState({ from: state.payFrom || '', to: state.payTo || '' });
  const [f, setF] = useState({ proj: '', dir: '', v: '', cat: '', q: '' });
  const [form, setForm] = useState<{ id: string | null; d: PayDraft } | null>(null);
  const [doc, setDoc] = useState<Spec | null>(null);
  const [vform, setVform] = useState<{ id: string | null; d: VendorDraft } | null>(null);
  const [qp, setQp] = useState(false);
  const clients = state.clients || [];
  const vendors = (state.vendors || []).slice().sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));

  const rng = payPeriodRange(period, dates.from, dates.to);
  const inPeriod = moneyList(state).filter((m: any) => inRange(m, rng));
  const scoped = inPeriod.filter((m: any) => !f.proj || (f.proj === '_none' ? !m.clientId : m.clientId === f.proj));
  const recv = moneySum(scoped.filter((m: any) => m.dir === 'in'));
  const spent = moneySum(scoped.filter((m: any) => m.dir === 'out'));
  const toCollect = clients.reduce((s: number, c: any) => s + toCollectOf(state, c), 0);
  const won = edit ? wonNotOnboarded(state) : [];
  const openClientPay = (id: string) => { openClientHint(id, 'payments'); go('clients'); };

  return (
    <div className="wrap paym">
      <div className="ph">
        <div><h1 className="ttl">Payments</h1><p className="pmut">Money received from clients and paid to vendors &amp; labour, across all projects.</p></div>
        {edit && <span className="h-acts">
          <button type="button" className="btn" title="Pick client → received or paid out" onClick={() => setQp(true)}><Icon name="quickboq" size={16}/>Quick payment</button>
          <button type="button" className="btn pri" onClick={() => setForm({ id: null, d: newDraft(state, 'in', null) })}><Icon name="plus" size={16}/>Received</button>
          <button type="button" className="btn" onClick={() => setForm({ id: null, d: newDraft(state, 'out', null) })}><Icon name="plus" size={16}/>Paid out</button>
          <button type="button" className="btn" onClick={() => setVform({ id: null, d: vendorDraft(null) })}><Icon name="plus" size={16}/>Vendor / labour</button>
        </span>}
      </div>

      {won.length > 0 && <section className="card won">
        <h3>Won leads to onboard <span className="count">{won.length}</span></h3>
        <p className="pmut0">These leads are marked won but are not in Onboarded Clients yet.</p>
        {won.map((l: any) => <div className="won-r" key={l.id}><div className="rt"><b>{l.name}</b><small>{[l.property, l.location, l.budget ? formatLakhs(l.budget) : '', l.phone].filter(Boolean).join(' · ')}</small></div><button type="button" className="btn sm pri" onClick={() => setForm({ id: null, d: leadTokenDraft(state, l.id) })}>Record token &amp; onboard</button><button type="button" className="btn sm" onClick={() => { const id = convertLead(l.id, staff, 'client'); if (id) { openClientHint(id, 'overview'); go('clients'); toast(`${l.name} moved to Onboarded Clients`); } }}>Move to clients</button></div>)}
      </section>}

      <div className="kpis">
        <div className="card kpi k2"><small>Received</small><b className="amt in">{formatINR(recv)}</b><span>{rng.label}</span></div>
        <div className="card kpi k3"><small>Spent</small><b className="amt out">{formatINR(spent)}</b><span>vendors, labour &amp; expenses</span></div>
        <div className="card kpi k4"><small>Balance</small><b className={'amt ' + (recv - spent >= 0 ? 'in' : 'out')}>{formatINR(recv - spent)}</b><span>received − spent</span></div>
        <div className="card kpi k1"><small>To collect</small><b>{formatINR(toCollect)}</b><span>all projects, from contract value</span></div>
      </div>

      <div className="chips periods" role="group" aria-label="Period">
        {PERIODS.map(([k, l]) => <button type="button" key={k} className={'chip' + (period === k ? ' on' : '')} aria-pressed={period === k} onClick={() => setPeriod(k)}>{l}</button>)}
        {period === 'custom' && <span className="pdates"><input className="inp" type="date" aria-label="From" value={dates.from} onChange={e => setDates({ ...dates, from: e.target.value })} /><span>to</span><input className="inp" type="date" aria-label="To" value={dates.to} onChange={e => setDates({ ...dates, to: e.target.value })} /></span>}
      </div>
      <div className="seg sub" role="tablist">
        {VIEWS.map(([k, l]) => <button type="button" role="tab" key={k} aria-selected={view === k} className={view === k ? 'on' : ''} onClick={() => setView(k)}>{l}{k === 'vendors' ? <b>{vendors.length}</b> : null}</button>)}
      </div>

      {view === 'ledger' ? <Ledger state={state} staff={staff} edit={edit} scoped={scoped} rng={rng} f={f} setF={setF} vendors={vendors} setForm={setForm} setDoc={setDoc} />
        : view === 'projects' ? <Projects state={state} inPeriod={inPeriod} rng={rng} open={openClientPay} />
        : <Vendors state={state} staff={staff} edit={edit} vendors={vendors} setForm={setForm} setVform={setVform} rng={rng} setDoc={setDoc} toLedger={(vid: string) => { setF({ proj: '', dir: '', v: vid, cat: '', q: '' }); setPeriod('all'); setView('ledger'); }} />}

      {form && <PayForm state={state} staff={staff} c={null} pick id={form.id} start={form.d} close={() => setForm(null)} />}
      {qp && <QuickPay state={state} staff={staff} close={() => setQp(false)} />}
      {doc && <DocPreview state={state} spec={doc} close={() => setDoc(null)} />}
      {vform && <VendorForm state={state} staff={staff} id={vform.id} start={vform.d} close={() => setVform(null)} />}
    </div>
  );
}

function PayRow({ state, staff, m, edit, project, setForm }: { state: any; staff: any; m: any; edit: boolean; project: boolean; setForm: (x: any) => void }) {
  const c = clients(state).find((x: any) => x.id === m.clientId);
  const meta = [fmtDay(m.date), project ? (c ? c.name : m.dir === 'out' ? 'Office / general' : '') : '', m.dir === 'in' ? '' : m.category, m.mode, m.ref ? 'Ref ' + m.ref : '', m.auto ? 'from bill' : ''].filter(Boolean).join(' · ');
  const to = payWaTarget(state, m);
  const [wa, setWa] = useState(false);
  return (
    <div className="pay-row">
      <span className={'pay-ico ' + m.dir} aria-hidden="true">{m.dir === 'in' ? '↓' : '↑'}</span>
      <div className="rt">
        <b>{partyName(state, m)} <span className="mut">· {moneyTitle(state, m)}</span></b>
        <small>{meta}{m.waSentAt ? ' · ✓ WhatsApp sent' : ''}</small>
        {m.note && !m.auto ? <small className="pnote">{m.note}</small> : null}
        <PayRowPhotos m={m} />
      </div>
      <b className={'amt ' + m.dir}>{m.dir === 'in' ? '+' : '−'}{formatINR(m.amount)}</b>
      <span className="acts">
        {to && <button type="button" className="btn sm" aria-label={`WhatsApp ${to.name} about this payment`} onClick={() => setWa(true)}>WhatsApp</button>}
        {wa && to && <WaSend state={state} staff={staff} ctx={{ kind: m.dir === 'in' ? 'client' : 'vendor', id: to.rec.id, payId: m.id }} tplId={m.dir === 'in' ? 'wa_c_received' : 'wa_v_paid'} close={() => setWa(false)} />}
        {edit && <><button type="button" className="btn sm" onClick={() => setForm({ id: m.id, d: draftFrom(m) })}>Edit</button>
          <button type="button" className="btn sm g" aria-label={`Delete payment of ${formatINR(m.amount)}`} title="Delete payment" onClick={() => deletePayment(m.id, staff)}>✕</button></>}
      </span>
    </div>
  );
}
const clients = (state: any) => state.clients || [];

function Ledger({ state, staff, edit, scoped, rng, f, setF, vendors, setForm, setDoc }: any) {
  const trades = [...new Set(vendors.map((v: any) => v.trade).filter(Boolean))].sort() as string[];
  const q = f.q.trim().toLowerCase();
  const rows = scoped.filter((m: any) => payDirMatch(state, m, f.dir) && (payDirIsIn(f.dir) || payMatchesVendorCat(state, m, f.v, f.cat)) && (!q || paySearchText(state, m).includes(q)));
  const on = f.proj || f.dir || f.v || f.cat || f.q;
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  return (
    <>
      <div className="filters pf">
        <select className="inp" aria-label="Project" value={f.proj} onChange={set('proj')}><option value="">All projects</option>{clients(state).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}<option value="_none">Office / general</option></select>
        <select className="inp" aria-label="Type" value={f.dir} onChange={set('dir')}>
          <option value="">Money in &amp; out</option><option value="in">Received only</option><option value="out">Paid out only</option>
          <optgroup label="Received from clients"><option value="fees">Design &amp; PM fees</option><option value="fee:design">Design fee only (incl. token)</option><option value="fee:pm">Project management fee only</option><option value="nofees">Without fees (milestones &amp; other)</option></optgroup>
        </select>
        <select className="inp" aria-label="Vendor or labour" value={f.v} onChange={set('v')}><option value="">All vendors &amp; labour</option>{vendors.map((v: any) => <option key={v.id} value={v.id}>{v.name}{v.trade ? ' · ' + v.trade : ''}</option>)}</select>
        <select className="inp" aria-label="Category or trade" value={f.cat} onChange={set('cat')}><option value="">All categories &amp; trades</option>
          <optgroup label="Payment category">{OUT_CATS.map(x => <option key={x} value={'cat:' + x}>{x}</option>)}</optgroup>
          <optgroup label="Vendor type">{VENDOR_TYPES.map(x => <option key={x} value={'type:' + x}>{x}</option>)}</optgroup>
          {trades.length > 0 && <optgroup label="Trade">{trades.map(x => <option key={x} value={'trade:' + x}>{x}</option>)}</optgroup>}
        </select>
        <input className="inp" type="search" aria-label="Search payments" placeholder="Search vendor, labour, trade, work, UTR…" value={f.q} onChange={set('q')} />
      </div>
      {on ? <p className="fnote">Showing {rows.length} of {scoped.length} payments <button type="button" className="linkbtn" onClick={() => setF({ proj: '', dir: '', v: '', cat: '', q: '' })}>Clear filters</button></p> : null}
      <section className="card ledger">
        {rows.length ? rows.map((m: any) => <PayRow key={m.id} state={state} staff={staff} m={m} edit={edit} project setForm={setForm} />)
          : <p className="none">No payments in {rng.label.toLowerCase()}.{edit ? <> Use <b>+ Received</b> or <b>+ Paid out</b> to add one.</> : null}</p>}
        {rows.length > 0 && <div className="pay-foot"><span>{rows.length} entr{rows.length === 1 ? 'y' : 'ies'} · in <b className="amt in">{formatINR(moneySum(rows.filter((m: any) => m.dir === 'in')))}</b> · out <b className="amt out">{formatINR(moneySum(rows.filter((m: any) => m.dir === 'out')))}</b></span>
          <span className="h-acts"><button type="button" className="btn sm" onClick={() => { const sp = ledgerStatement(state, rows, rng); if (sp) setDoc(sp); else toast('No payments to put in a statement'); }}>Statement PDF</button><button type="button" className="btn sm" onClick={() => downloadCsv(state, rows, rng.label)}>Download Excel (CSV)</button></span></div>}
      </section>
    </>
  );
}

function Projects({ state, inPeriod, rng, open }: any) {
  const rows = clients(state).map((c: any) => {
    const fin = clientFinance(state, c);
    const r = moneySum(inPeriod.filter((m: any) => m.dir === 'in' && m.clientId === c.id));
    const sp = moneySum(inPeriod.filter((m: any) => m.dir === 'out' && m.clientId === c.id));
    return { c, fin, r, sp, net: r - sp, collect: Math.max(0, (fin.contract || 0) - clientReceived(state, c.id)) };
  });
  const general = moneySum(inPeriod.filter((m: any) => m.dir === 'out' && !m.clientId));
  return (
    <>
      <section className="card projt">
        <div className="pr pr-h" aria-hidden="true"><span>Project</span><span>Contract</span><span>Received</span><span>Spent</span><span>Profit so far</span><span>To collect</span></div>
        {rows.length ? rows.map((x: any) => (
          <button type="button" key={x.c.id} className="pr" onClick={() => open(x.c.id)}>
            <span className="rt"><b>{x.c.name}</b><small>{x.c.status || 'Active'}</small></span>
            <span data-l="Contract">{x.fin.contract ? formatLakhs(x.fin.contract) : '—'}</span>
            <span data-l="Received" className="amt in">{formatINR(x.r)}</span>
            <span data-l="Spent" className="amt out">{formatINR(x.sp)}</span>
            <span data-l="Profit so far" className={'amt ' + (x.net >= 0 ? 'in' : 'out')}>{formatINR(x.net)}</span>
            <span data-l="To collect">{x.collect ? formatINR(x.collect) : '—'}</span>
          </button>
        )) : <p className="none">No clients yet.</p>}
        {general ? <div className="pr"><span className="rt"><b>Office / general</b><small>Not linked to a project</small></span><span data-l="Contract">—</span><span data-l="Received">—</span><span data-l="Spent" className="amt out">{formatINR(general)}</span><span data-l="Profit so far" className="amt out">{formatINR(-general)}</span><span data-l="To collect">—</span></div> : null}
      </section>
      <p className="pmut0 mt">Received, spent and profit are for {rng.label.toLowerCase()}. “To collect” is the approved contract value minus everything received so far.</p>
    </>
  );
}

function Vendors({ state, staff, edit, vendors, setForm, setVform, toLedger, rng, setDoc }: any) {
  const [q, setQ] = useState('');
  const [t, setT] = useState('');
  const [open, setOpen] = useState<string[]>([]);
  const [waV, setWaV] = useState<string | null>(null);
  const trades = [...new Set(vendors.map((v: any) => v.trade).filter(Boolean))].sort() as string[];
  const vq = q.trim().toLowerCase();
  const shown = vendors.filter((v: any) => (!vq || [v.name, v.trade, v.type, v.phone, v.work].join(' ').toLowerCase().includes(vq)) && (!t || (t.startsWith('trade:') ? String(v.trade || '').toLowerCase() === t.slice(6).toLowerCase() : v.type === t)));
  return (
    <>
      <div className="filters pf2">
        <select className="inp" aria-label="Type or trade" value={t} onChange={e => setT(e.target.value)}><option value="">All types &amp; trades</option>
          <optgroup label="Type">{VENDOR_TYPES.map(x => <option key={x} value={x}>{x}</option>)}</optgroup>
          {trades.length > 0 && <optgroup label="Trade">{trades.map(x => <option key={x} value={'trade:' + x}>{x}</option>)}</optgroup>}
        </select>
        <input className="inp" type="search" aria-label="Search vendors" placeholder="Search name, trade, phone, work…" value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <div className="vgrid">
        {shown.length ? shown.map((v: any) => {
          const pays = moneyList(state, { dir: 'out' }).filter((m: any) => m.vendorId === v.id);
          const projects = [...new Set(pays.map((m: any) => (clients(state).find((c: any) => c.id === m.clientId) || {}).name).filter(Boolean))] as string[];
          const isOpen = open.includes(v.id); const sb = vendorBillsDue(state, v.id); const po = vendorPoDue(state, v.id);
          return (
            <section className="card vcard" key={v.id}>
              <div className="vh"><div className="rt"><b>{v.name}</b><small>{[v.type, v.trade].filter(Boolean).join(' · ')}</small></div><div className="vt"><small>Total paid</small><b className="amt out">{formatINR(moneySum(pays))}</b></div></div>
              {v.work ? <p className="vw">{v.work}</p> : null}
              {sb ? <p className="vdue">Unpaid site bills: <b>{formatINR(sb)}</b></p> : null}
              {po ? <p className="vdue">Unpaid purchase orders: <b>{formatINR(po)}</b></p> : null}
              <small className="vm">{v.phone ? <><a href={'tel:' + String(v.phone).replace(/[^\d+]/g, '')}>{v.phone}</a> · </> : null}{pays.length ? `last paid ${fmtDay(pays[0].date)}` : 'no payments yet'}{projects.length ? ' · ' + projects.slice(0, 3).join(', ') : ''}</small>
              <div className="acts">
                {v.phone && <><a className="btn sm" href={'tel:' + String(v.phone).replace(/[^\d+]/g, '')}>Call</a><button type="button" className="btn sm" onClick={() => setWaV(v.id)}>WhatsApp</button></>}
                {edit && <button type="button" className="btn sm pri" onClick={() => setForm({ id: null, d: { ...newDraft(state, 'out', null), vendorId: v.id, category: v.type === 'Vendor / supplier' ? 'Material' : v.type === 'Contractor' ? 'Contractor' : 'Labour' } })}><Icon name="plus" size={16}/>Pay</button>}
                {pays.length > 0 && <><button type="button" className="btn sm" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? open.filter(x => x !== v.id) : [...open, v.id])}>{isOpen ? 'Hide' : 'Payments'} ({pays.length})</button>
                  <button type="button" className="btn sm" onClick={() => toLedger(v.id)}>Show in ledger</button>
                  <button type="button" className="btn sm" onClick={() => { const sp = vendorStatement(state, v, rng); if (sp) setDoc(sp); else toast(`No payments to ${v.name} in ${rng.label.toLowerCase()} — choose “All time” above`); }}>Statement PDF</button></>}
                {edit && <button type="button" className="btn sm" onClick={() => setVform({ id: v.id, d: vendorDraft(v) })}>Edit</button>}
              </div>
              {isOpen && <div className="vhist">{pays.map((m: any) => <PayRow key={m.id} state={state} staff={staff} m={m} edit={edit} project={false} setForm={setForm} />)}</div>}
            </section>
          );
        }) : <section className="card none">{vendors.length ? 'No match.' : <>No vendors or labour yet. Add carpenters, electricians, suppliers… with <b>+ Vendor / labour</b>.</>}</section>}
      </div>
      {waV && <WaSend state={state} staff={staff} ctx={{ kind: 'vendor', id: waV }} close={() => setWaV(null)} />}
    </>
  );
}

function VendorForm({ state, staff, id, start, close }: { state: any; staff: any; id: string | null; start: VendorDraft; close: () => void }) {
  const [d, setD] = useState<VendorDraft>(start);
  const set = (k: keyof VendorDraft) => (e: any) => setD({ ...d, [k]: e.target.value });
  const save = () => { const err = saveVendor(id, d); if (err) { toast(err); return; } close(); };
  return (
    <Dialog title={id ? 'Edit vendor / labour' : 'Add vendor / labour'} onClose={close}>
      <form onSubmit={e => { e.preventDefault(); save(); }}>
        <div className="fgrid">
          <label className="fl"><small>Name *</small><input className="inp full" value={d.name} onChange={set('name')} placeholder="e.g. Ramesh Mistry / Shree Plywood" autoFocus /></label>
          <label className="fl"><small>Phone (WhatsApp)</small><input className="inp full" type="tel" inputMode="tel" value={d.phone} onChange={set('phone')} placeholder="98XXXXXXXX" /></label>
          <label className="fl"><small>Type</small><select className="inp full" value={d.type} onChange={set('type')}>{VENDOR_TYPES.map(x => <option key={x}>{x}</option>)}</select></label>
          <label className="fl"><small>Trade <EditTradesLink state={state} /></small><input className="inp full" list="v2-trades" value={d.trade} onChange={set('trade')} placeholder="Carpenter, Electrician, Ply supplier…" /><datalist id="v2-trades">{tradeNames(state).map((x: string) => <option key={x} value={x} />)}</datalist></label>
          <label className="fl wide"><small>Work they do / rates</small><textarea className="inp full" rows={2} value={d.work} onChange={set('work')} placeholder="e.g. Modular carcass & shutters · ₹450 per sq.ft labour" /></label>
          <label className="fl wide"><small>Bank / UPI details (optional)</small><input className="inp full" value={d.bank} onChange={set('bank')} placeholder="e.g. ramesh@upi or A/C no. & IFSC" /></label>
        </div>
        <div className="dlg-acts">
          {id && <button type="button" className="btn g danger" onClick={() => { deleteVendor(id, staff); close(); }}>Delete</button>}
          <span className="sp" />
          <button type="button" className="btn" onClick={close}>Cancel</button><button type="submit" className="btn pri">{id ? 'Save' : 'Add'}</button>
        </div>
      </form>
    </Dialog>
  );
}
