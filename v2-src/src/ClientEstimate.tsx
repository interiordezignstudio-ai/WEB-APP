/* eslint-disable @typescript-eslint/no-explicit-any */
import { formatINR } from './lib/home';
import { setFinalStatus, versionSummary } from './lib/clients';
import { ONGOING_LABEL, createClientEstimate, createFinal, createOngoing, deleteOngoing, ongoingOf, openFinal, openOngoing, openOption, setOngoingStatus } from './lib/estflow';
import { Icon } from './icons';
const FINAL_ST: [string, string][] = [['Draft', 'Draft'], ['Shared', 'Shared with client'], ['Approved', 'Approved by client']];

export default function ClientEstimate({ c, state, perms }: { c: any; state: any; perms: any }) {
  const boqs = state.boqs || {};
  const boq = boqs[c.id];
  const canBoq = perms.tabs.includes('boq');
  if (!boq) {
    return (
      <div className="estx">
      <section className="card empty">
        <h3>No estimate yet</h3>
        <p>Create the 3-option estimate (A, B &amp; C) for this client.</p>
        {perms.canEditBoq && canBoq && <button type="button" className="btn pri" onClick={() => createClientEstimate(c.id)}>Create estimate</button>}
      </section>
      <OngoingCard c={c} state={state} perms={perms} canBoq={canBoq} />
      </div>
    );
  }
  return (
    <div className="estx">
      <FinalCard c={c} boqs={boqs} perms={perms} canBoq={canBoq} />
      <OngoingCard c={c} state={state} perms={perms} canBoq={canBoq} />
      <section className="card">
        <h3><span>{boq.estimateNo || 'Estimate'} <span className="pmut0">· options shown to the client before booking</span></span>
          {canBoq && <span className="h-acts"><button type="button" className="btn sm pri" onClick={() => openOption(c.id, '')}>Open BOQ builder</button></span>}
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
                {canBoq && <button type="button" className="btn sm" onClick={() => openOption(c.id, k)}>Open Option {k}</button>}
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
        {perms.canEditBoq && canBoq ? <button type="button" className="btn sm pri" onClick={() => createFinal(c.id)}>Create final estimate</button> : <p className="pmut0">Ask the designer or admin to create it.</p>}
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
        {canBoq && <span className="h-acts"><button type="button" className="btn sm pri" onClick={() => openFinal(c.id)}>Open final estimate</button></span>}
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

/** Ongoing estimates: Additional work (on top of the approved estimate) and Running estimate (items added as the site goes on). */
function OngoingCard({ c, state, perms, canBoq }: { c: any; state: any; perms: any; canBoq: boolean }) {
  const list = ongoingOf(state, c.id);
  const can = perms.canEditBoq && canBoq;
  const approvedTotal = list.filter(x => x.b.finalStatus === 'Approved').reduce((t, x) => t + versionSummary(x.b.versions.A).grandTotal, 0);
  return (
    <section className="card og-card" id="ongoing-card">
      <h3><span>Ongoing estimates <span className="pmut0">· keep adding items as the site goes on</span></span>
        {can && <span className="h-acts">
          <button type="button" className="btn sm pri" onClick={() => createOngoing(c.id, 'extra')}><Icon name="plus" size={16}/>Additional work</button>
          <button type="button" className="btn sm" onClick={() => createOngoing(c.id, 'running')}><Icon name="plus" size={16}/>Running estimate</button>
        </span>}
      </h3>
      <p className="pmut0"><b>Additional work</b> is added on top of the approved estimate. A <b>running estimate</b> is for a client without a fixed quote — it grows as you add items. Both open in the BOQ builder (rooms, catalog items, rates, PDF). Once the client approves one, its total is added to the contract value in Payments.</p>
      {list.length ? list.map(({ id, b }) => {
        const sum = versionSummary(b.versions.A); const st = b.finalStatus || 'Draft';
        return (
          <div className={'og-row' + (st === 'Approved' ? ' on' : '')} key={id}>
            <div className="og-h">
              <span className={'tag' + (b.ongoingType === 'extra' ? ' info' : '')}>{ONGOING_LABEL[b.ongoingType] || 'Estimate'}</span>
              <b>{b.versions.A.title}</b>
              <small>{b.estimateNo} · {b.estimateDate || ''} · {sum.itemCount} item{sum.itemCount === 1 ? '' : 's'} in {(b.versions.A.rooms || []).length} room{(b.versions.A.rooms || []).length === 1 ? '' : 's'}</small>
            </div>
            {perms.canSeeMoney && <div className="og-v">{formatINR(sum.grandTotal)}</div>}
            {(perms.canEditBoq || perms.canEditBilling) && <div className="seg" role="group" aria-label={`${b.versions.A.title} status`}>
              {FINAL_ST.map(([k, l]) => <button type="button" key={k} className={st === k ? 'on' : ''} aria-pressed={st === k} onClick={() => st !== k && setOngoingStatus(id, k as any)}>{l}</button>)}
            </div>}
            <div className="h-acts">
              {canBoq && <button type="button" className="btn sm pri" onClick={() => openOngoing(id)}>Open &amp; add items</button>}
              {can && st !== 'Approved' && <button type="button" className="btn sm g" aria-label={`Delete ${b.versions.A.title}`} onClick={() => { if (window.confirm(`Delete “${b.versions.A.title}”? Its items are removed.`)) deleteOngoing(id); }}>Delete</button>}
            </div>
          </div>
        );
      }) : <p className="mut sm">None yet.</p>}
      {perms.canSeeMoney && approvedTotal > 0 && <p className="pnote">Approved ongoing work: <b>{formatINR(approvedTotal)}</b> — included in the contract value.</p>}
    </section>
  );
}
