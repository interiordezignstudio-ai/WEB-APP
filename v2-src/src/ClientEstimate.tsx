/* eslint-disable @typescript-eslint/no-explicit-any */
import { Icon } from './icons';
import { formatINR } from './lib/home';
import { setFinalStatus, versionSummary } from './lib/clients';

// the BOQ builder is still in the studio app; these links open the right estimate there
const est = (cid: string, opt: string) => `../?est=${encodeURIComponent(cid)}&opt=${opt}`;
const FINAL_ST: [string, string][] = [['Draft', 'Draft'], ['Shared', 'Shared with client'], ['Approved', 'Approved by client']];

export default function ClientEstimate({ c, state, perms }: { c: any; state: any; perms: any }) {
  const boqs = state.boqs || {};
  const boq = boqs[c.id];
  const canBoq = perms.tabs.includes('boq');
  if (!boq) {
    return (
      <section className="card empty">
        <h3>No estimate yet</h3>
        <p>Create the 3-option estimate (A, B &amp; C) for this client.</p>
        {perms.canEditBoq && canBoq && <a className="btn pri" href={est(c.id, 'new')}>Create estimate <Icon name="out" size={16} /></a>}
      </section>
    );
  }
  return (
    <div className="estx">
      <FinalCard c={c} boqs={boqs} perms={perms} canBoq={canBoq} />
      <section className="card">
        <h3><span>{boq.estimateNo || 'Estimate'} <span className="pmut0">· options shown to the client before booking</span></span>
          {canBoq && <span className="h-acts"><a className="btn sm pri" href={est(c.id, '')}>Open BOQ builder <Icon name="out" size={14} /></a></span>}
        </h3>
        <p className="pmut0">Dated {boq.estimateDate || '—'} · valid until {boq.validUntil || '—'}</p>
        {!boq.approvedVersion && <p className="pnote">No option approved yet. Open the estimate and use <b>Approve Active Option for Billing</b> once the client confirms.</p>}
        <div className="opts">
          {['A', 'B', 'C'].map(k => {
            const ver = (boq.versions || {})[k]; if (!ver) return null;
            const sum = versionSummary(ver); const approved = boq.approvedVersion === k;
            return (
              <div key={k} className={'opt' + (approved ? ' on' : '')}>
                <div className="opt-h"><span className={'tag' + (approved ? ' ok' : '')}>Option {k}{approved ? ' · Approved' : ''}</span><small>{(ver.rooms || []).length} rooms · {sum.itemCount} items</small></div>
                <b className="opt-t">{ver.title}</b>
                {perms.canSeeMoney && <><div className="opt-v">{formatINR(sum.grandTotal)}</div><small>Taxable {formatINR(sum.taxableTotal)}{ver.includeGst ? ' + GST' : ''}</small></>}
                {ver.scopeOfWork && <p>{ver.scopeOfWork}</p>}
                {canBoq && <a className="btn sm" href={est(c.id, k)}>Open Option {k} <Icon name="out" size={14} /></a>}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function FinalCard({ c, boqs, perms, canBoq }: { c: any; boqs: any; perms: any; canBoq: boolean }) {
  const fb = c.finalBoqId ? boqs[c.finalBoqId] : null;
  const src = boqs[c.id];
  if (!fb || !fb.versions || !fb.versions.A) {
    return (
      <section className="card">
        <h3>Final estimate</h3>
        <p className="pmut0">After the design is approved, make the final estimate here. It starts as a copy of {src && src.approvedVersion ? `the approved Option ${src.approvedVersion}` : 'the current option'}; change rooms, items and rates to match the approved design. The client's payment milestones follow it once the client approves it.</p>
        {perms.canEditBoq && canBoq ? <a className="btn sm pri" href={est(c.id, 'newfinal')}>Create final estimate <Icon name="out" size={14} /></a> : <p className="pmut0">Ask the designer or admin to create it.</p>}
      </section>
    );
  }
  const sum = versionSummary(fb.versions.A);
  const diff = Math.round(sum.grandTotal) - (fb.fromTotal || 0);
  const st = fb.finalStatus || 'Draft';
  const from = fb.fromOption || 'A';
  return (
    <section className={'card fin' + (st === 'Approved' ? ' on' : '')}>
      <h3><span>Final estimate <span className={'tag' + (st === 'Approved' ? ' ok' : st === 'Shared' ? ' info' : '')}>{st === 'Approved' ? '✓ Approved by client' : st === 'Shared' ? 'Shared with client' : 'Draft'}</span></span>
        {canBoq && <span className="h-acts"><a className="btn sm pri" href={est(c.id, 'final')}>Open final estimate <Icon name="out" size={14} /></a></span>}
      </h3>
      <p className="pmut0">{fb.estimateNo} · {fb.estimateDate || ''} · from Option {from}</p>
      {perms.canSeeMoney && <div className="fin-nums">
        <div><small>Final total</small><b>{formatINR(sum.grandTotal)}</b></div>
        <div><small>Option {from} was</small><b>{fb.fromTotal ? formatINR(fb.fromTotal) : '—'}</b></div>
        <div><small>Change</small><b className={diff > 0 ? 'amt out' : diff < 0 ? 'amt in' : ''}>{fb.fromTotal ? (diff >= 0 ? '+' : '−') + formatINR(Math.abs(diff)) : '—'}</b></div>
        <div><small>Items</small><b>{sum.itemCount} in {(fb.versions.A.rooms || []).length} rooms</b></div>
      </div>}
      {(perms.canEditBoq || perms.canEditBilling) && <div className="seg" role="group" aria-label="Final estimate status">
        {FINAL_ST.map(([k, l]) => <button type="button" key={k} className={st === k ? 'on' : ''} aria-pressed={st === k} onClick={() => st !== k && setFinalStatus(c.id, k as any)}>{l}</button>)}
      </div>}
      <p className="pmut0">{st === 'Approved' ? 'Payment milestones now use this final estimate.' : 'Payment milestones still use the earlier option until the client approves this final estimate.'}</p>
    </section>
  );
}
