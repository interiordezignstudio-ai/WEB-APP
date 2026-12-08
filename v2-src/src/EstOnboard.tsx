/* eslint-disable @typescript-eslint/no-explicit-any */
// "Onboard as client" from a stand-alone estimate (studio app: modal-onboard-est).
import { useState } from 'react';
import Dialog from './ui/Dialog';
import { phoneDigits } from './lib/leads';
import { formatINR } from './lib/home';
import { summary } from './lib/boq';
import { obLeadMatches, obOpenLeads, obStart, onboardEstimate, type ObForm } from './lib/estflow';

export default function EstOnboard({ state, staff, id, boq, close }: { state: any; staff: any; id: string; boq: any; close: () => void }) {
  const [f, setF] = useState<ObForm>(() => obStart(state, boq));
  const set = (x: Partial<ObForm>) => setF(o => ({ ...o, ...x }));
  const ver = boq.approvedVersion || boq.activeVersion || 'A';
  const match = obLeadMatches(state, boq)[0];
  const ph = phoneDigits(boq.clientContact || '').slice(-10);
  const inp = (k: keyof ObForm, label: string, extra: any = {}) => <label className={'fl' + (extra.full ? ' full' : '')}><small>{label}</small><input className="inp full" value={f[k]} onChange={e => set({ [k]: e.target.value } as any)} type={extra.type} inputMode={extra.mode} /></label>;
  return (
    <Dialog title="Onboard as client" onClose={close}>
      <p className="pnote">{boq.estimateNo || 'Estimate'} · <b>{(boq.versions[ver] || {}).title || 'Option ' + ver}</b>{boq.approvedVersion ? ' (approved)' : ' — not approved yet, it will be approved now'} · <b>{formatINR(summary(boq.versions[ver]).grandTotal)}</b></p>
      <div className="tier-grid">
        {inp('name', 'Client name *', { full: true })}
        {inp('phone', 'Phone', { mode: 'tel' })}
        {inp('email', 'Email', { type: 'email' })}
        {inp('address', 'Site address', { full: true })}
        {inp('scope', 'Project / scope')}
        <label className="fl"><small>Lead (marked Won)</small><select className="inp full" value={f.leadId} onChange={e => set({ leadId: e.target.value })}><option value="">— no lead —</option>{obOpenLeads(state).map((l: any) => <option key={l.id} value={l.id}>{l.name}{l.phone ? ' · ' + l.phone : ''}</option>)}</select></label>
      </div>
      {match && <p className="mut sm">Found the lead “{match.name}” with the same {ph && phoneDigits(match.phone || '').slice(-10) === ph ? 'phone' : 'name'} — it will be marked Won and linked.</p>}
      <div className="dlg-acts"><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn pri" onClick={() => { if (onboardEstimate(id, f, staff)) close(); }}>Onboard client</button></div>
    </Dialog>
  );
}
