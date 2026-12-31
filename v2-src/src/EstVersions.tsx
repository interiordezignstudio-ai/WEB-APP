/* eslint-disable @typescript-eslint/no-explicit-any */
// Past versions of an estimate: list, view one (Options A, B, C), restore, delete — studio app's revision history windows.
import { useState } from 'react';
import Dialog from './ui/Dialog';
import { formatINR } from './lib/home';
import { deleteRevision, KEYS, lineAmt, restoreRevision, roomAmt, summary } from './lib/boq';
import { Icon } from './icons';

export default function EstVersions({ id, boq, canEdit, onNew, close }: { id: string; boq: any; canEdit: boolean; onNew: () => void; close: () => void }) {
  const revs: any[] = Array.isArray(boq.revisions) ? boq.revisions : [];
  const [view, setView] = useState<{ id: string; k: string } | null>(null);
  const rev = view && revs.find(r => r.id === view.id);
  if (rev && rev.snapshot) {
    const k = view!.k; const v = rev.snapshot.versions[k] || rev.snapshot.versions.A; const sm = summary(v); const rooms = v.rooms || [];
    return <Dialog title={`${rev.label} — ${rev.note}`} onClose={() => setView(null)} wide>
      <p className="mut sm">Saved on {rev.savedAt} by {rev.savedBy} • Quote: {rev.snapshot.estimateNo || boq.estimateNo}</p>
      <div className="rv-bar">
        <div className="seg" role="group" aria-label="Option">{KEYS.map(x => <button type="button" key={x} className={x === k ? 'on' : ''} aria-pressed={x === k} onClick={() => setView({ id: rev.id, k: x })}>Option {x} ({formatINR(rev.totals[x])})</button>)}</div>
        <span>Sub-Total: <b>{formatINR(sm.subtotal)}</b> • Grand Total: <b className="rv-gt">{formatINR(sm.grandTotal)}</b></span>
      </div>
      <p className="rv-scope"><b>{v.title || 'Option ' + k}:</b> {v.scopeOfWork || '—'}</p>
      {!rooms.length ? <p className="mut">No rooms or line items were recorded in this revision snapshot.</p> : rooms.map((r: any, i: number) => <section className="card rv-room" key={i}>
        <div className="bq-oh"><b>{r.name}</b><span className="tag warn">Room Sub-Total: {formatINR(roomAmt(r))}</span></div>
        <div className="bq-scroll"><table className="bq-table"><thead><tr><th>Scope Item &amp; Specifications</th><th>Dim (ft)</th><th>Qty</th><th>Unit</th><th>Rate (₹)</th><th>Amount (₹)</th></tr></thead><tbody>
          {!(r.items || []).length ? <tr><td colSpan={6} className="mut">Empty room</td></tr> : r.items.map((it: any, j: number) => <tr key={j}>
            <td><b>{it.desc}</b>{it.specs && <small className="mut" style={{ display: 'block' }}>{it.specs}</small>}</td>
            <td>{it.len && it.ht && it.unit === 'sq ft' ? `${it.len} × ${it.ht}` : '—'}</td><td>{it.qty}</td><td>{it.unit}</td>
            <td>{formatINR(it.rate)}{it.labourOnly && <small className="lo-rate" style={{ display: 'block' }}>LABOUR ONLY</small>}</td><td><b>{formatINR(lineAmt(it))}</b></td>
          </tr>)}
        </tbody></table></div>
      </section>)}
      <div className="dlg-acts"><button type="button" className="btn" onClick={() => setView(null)}>Back</button>{canEdit && <button type="button" className="btn pri" onClick={() => { restoreRevision(id, rev.id); close(); }}>↩ Restore {rev.label}</button>}</div>
    </Dialog>;
  }
  return <Dialog title="Estimate Revision History & Change Log" onClose={close} wide>
    {canEdit && <div className="bq-acts"><button type="button" className="btn sm pri" onClick={onNew}><Icon name="plus" size={16}/>Save as new revision</button></div>}
    {!revs.length ? <p className="mut">No revision snapshots saved yet. Click <b>Save as new revision</b> above to log client changes.</p>
      : revs.map(r => <section className="card rv" key={r.id}>
        <div>
          <div className="bq-acts"><span className="tag warn">{r.label}</span><b>{r.note}</b></div>
          <small className="mut">Saved on <b>{r.savedAt}</b> by {r.savedBy}</small>
          <div className="rv-tot">{KEYS.map(x => <span key={x}>Opt {x}: <b>{formatINR((r.totals || {})[x])}</b></span>)}</div>
        </div>
        <div className="bq-acts">
          <button type="button" className="btn sm" onClick={() => setView({ id: r.id, k: 'A' })}>View</button>
          {canEdit && <><button type="button" className="btn sm pri" onClick={() => { restoreRevision(id, r.id); close(); }}>↩ Restore {r.label}</button>
            <button type="button" className="btn sm danger" aria-label={`Delete ${r.label}`} title="Delete Revision" onClick={e => { const dlg = e.currentTarget.closest('.dlg'); deleteRevision(id, r.id); dlg?.querySelector<HTMLElement>('.dlg-x')?.focus(); }}>✕</button></>}
        </div>
      </section>)}
  </Dialog>;
}
