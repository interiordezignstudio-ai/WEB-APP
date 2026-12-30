import { useState } from 'react';
import { Icon } from './icons';
import Dialog from './ui/Dialog';
import { PayForm } from './ClientPayments';
import { newDraft, type PayDraft } from './lib/payments';
import { scoped } from './lib/access';
import { firstNameOf } from './lib/clients';
import { formatINR } from './lib/home';
import { toast } from './lib/save';

/** The link for an iPhone / iPad Shortcut or home-screen icon (as quickPayLink). */
export const quickPayLink = () => location.href.split(/[?#]/)[0].replace(/v2\/(index\.html)?$/, '') + '?quick=pay';

/** Clients for quick pay: active first, then the most recent payment (as qpClients). */
export function qpClients(state: any, staff: any) {
  const last: Record<string, string> = {};
  (state.money || []).forEach((m: any) => { if (m.clientId && (!last[m.clientId] || m.date > last[m.clientId])) last[m.clientId] = m.date; });
  return scoped(state, staff).clients.slice().sort((a: any, b: any) => (Number(b.status === 'Active') - Number(a.status === 'Active')) || String(last[b.id] || b.createdAt || '').localeCompare(String(last[a.id] || a.createdAt || '')) || String(a.name).localeCompare(String(b.name)));
}

/** Quick payment — pick the client, then received or paid out, then the payment form (as openQuickPay). */
export default function QuickPay({ state, staff, dir: dir0 = '', amount = 0, close }: { state: any; staff: any; dir?: string; amount?: number; close: () => void }) {
  const [step, setStep] = useState<'client' | 'dir'>('client');
  const [q, setQ] = useState('');
  const [cid, setCid] = useState('');
  const [form, setForm] = useState<PayDraft | null>(null);
  const dir = dir0 === 'in' || dir0 === 'out' ? dir0 : '';
  const finish = (d: 'in' | 'out', clientId: string) => {
    const c = (state.clients || []).find((x: any) => x.id === clientId) || null;
    const draft = newDraft(state, d, c);
    if (amount) draft.amount = String(amount);
    setForm(draft);
  };
  if (form) return <PayForm state={state} staff={staff} c={null} pick id={null} start={form} close={close} />;
  const amt = amount ? ` · ${formatINR(amount)}` : '';
  const ql = q.trim().toLowerCase();
  const list = qpClients(state, staff).filter((c: any) => !ql || [c.name, c.phone, c.address].join(' ').toLowerCase().includes(ql));
  const pickClient = (id: string) => { setCid(id); if (dir && (dir === 'out' || id)) { finish(dir, id); return; } setStep('dir'); };
  const copy = async () => { const l = quickPayLink(); try { await navigator.clipboard.writeText(l); toast('Shortcut link copied'); } catch { window.prompt('Copy this link', l); } };
  const c = (state.clients || []).find((x: any) => x.id === cid);
  if (step === 'dir') return (
    <Dialog title={`${c ? c.name : 'Office / no project'}${amt}`} onClose={close}>
      <p className="mut">Is this money received or paid out?</p>
      <div className="qp-dirs">
        <button type="button" className="qp-dir qp-in" disabled={!c} onClick={() => finish('in', cid)}><span aria-hidden="true">⬇</span>Received<small>{c ? 'from ' + firstNameOf(c.name) : 'only from a client'}</small></button>
        <button type="button" className="qp-dir qp-out" onClick={() => finish('out', cid)}><span aria-hidden="true">⬆</span>Paid out<small>to vendor / labour</small></button>
      </div>
      <div className="dlg-acts"><button type="button" className="btn sm" onClick={() => setStep('client')}>‹ Change client</button></div>
    </Dialog>
  );
  return (
    <Dialog title={`Which client?${amt}`} onClose={close}>
      <input className="inp full qp-search" type="search" placeholder="Search client name, phone, area…" aria-label="Search clients" value={q} autoComplete="off" autoFocus={!matchMedia('(pointer: coarse)').matches}
        onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (list.length) pickClient(list[0].id); else if (!ql) pickClient(''); } }} />
      <div className="qp-list">
        {list.map((x: any) => <button type="button" key={x.id} className="qp-client" onClick={() => pickClient(x.id)}>
          <span className="qp-av" aria-hidden="true">{(firstNameOf(x.name) || '?').charAt(0).toUpperCase()}</span>
          <span className="qp-t"><b>{x.name}</b><small>{[x.address ? String(x.address).split(',').slice(-2).join(',').trim() : '', x.status && x.status !== 'Active' ? x.status : ''].filter(Boolean).join(' · ') || ' '}</small></span><span aria-hidden="true">›</span>
        </button>)}
        {!ql && <button type="button" className="qp-client" onClick={() => pickClient('')}><span className="qp-av" aria-hidden="true"><Icon name="clients" size={18}/></span><span className="qp-t"><b>Office / no project</b><small>Rent, tools, general expenses</small></span><span aria-hidden="true">›</span></button>}
        {!list.length && ql && <p className="mut">No client matches.</p>}
      </div>
      <div className="qp-foot"><span>iPhone / iPad Shortcut link:</span><button type="button" className="btn sm" onClick={copy}>Copy link</button></div>
    </Dialog>
  );
}
