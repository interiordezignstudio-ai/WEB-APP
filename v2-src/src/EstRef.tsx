/* eslint-disable @typescript-eslint/no-explicit-any */
// BOQ builder → "Side by side": another estimate shown read-only next to the one being edited,
// e.g. what the client was given at first while adding to a running or additional-work estimate.
import { formatINR } from './lib/home';
import { KEYS, estRecords, lineAmt, recordLabel, roomAmt, summary } from './lib/boq';

export type RefPick = { id: string; k: string };
/** What to show first: for additional work / running / final, the client's approved estimate; otherwise another option of this one. */
export function defaultRef(state: any, id: string, boq: any): RefPick | null {
  const boqs = state.boqs || {};
  if (boq && boq.clientId && boq.isFinal) {
    const c = (state.clients || []).find((x: any) => x.id === boq.clientId);
    const fin = c && c.finalBoqId && c.finalBoqId !== id && boqs[c.finalBoqId];
    if (fin && fin.finalStatus === 'Approved') return { id: c.finalBoqId, k: 'A' };
    const src = boqs[boq.clientId];
    if (src && src.versions) return { id: boq.clientId, k: src.approvedVersion || src.activeVersion || 'A' };
    if (fin) return { id: c.finalBoqId, k: 'A' };
  }
  if (boq && boq.versions && !boq.isFinal) { const k = boq.activeVersion === 'A' ? 'B' : 'A'; return { id, k }; }
  const other = estRecords(state, null).find(r => r.id !== id && boqs[r.id]);
  return other ? { id: other.id, k: 'A' } : null;
}

export default function EstRef({ state, staff, pick, setPick, close, money }: { state: any; staff: any; pick: RefPick; setPick: (p: RefPick) => void; close: () => void; money: boolean }) {
  const records = estRecords(state, staff);
  const b = (state.boqs || {})[pick.id];
  const keys = b && b.versions ? (b.isFinal ? ['A'] : (KEYS as unknown as string[]).filter(x => b.versions[x])) : [];
  const k = keys.includes(pick.k) ? pick.k : keys[0];
  const v = b && b.versions ? b.versions[k] : null;
  const sm = v ? summary(v) : null;
  const rooms: any[] = v ? v.rooms || [] : [];
  return (
    <aside className="card bq-ref" aria-label="Estimate shown side by side">
      <div className="bq-ref-h">
        <b>Side by side <small className="mut">· view only</small></b>
        <button type="button" className="btn sm g" aria-label="Close side by side" onClick={close}>✕</button>
      </div>
      <div className="bq-acts">
        <select className="inp grow" aria-label="Estimate to compare" value={pick.id} onChange={e => setPick({ id: e.target.value, k: 'A' })}>
          {records.filter(r => (state.boqs || {})[r.id]).map(r => <option key={r.id} value={r.id}>{recordLabel(state, r)}</option>)}
        </select>
        {keys.length > 1 && <select className="inp" aria-label="Option to compare" value={k} onChange={e => setPick({ id: pick.id, k: e.target.value })}>
          {keys.map(x => <option key={x} value={x}>Option {x}{b.approvedVersion === x ? ' ✓' : ''}</option>)}
        </select>}
      </div>
      {!v ? <p className="mut sm">This estimate has no rooms yet.</p> : <>
        <p className="bq-ref-t"><b>{v.title || `Option ${k}`}</b>{b.approvedVersion === k && <span className="tag ok">✓ Approved</span>}{b.finalStatus && b.isFinal && <span className="tag">{b.finalStatus}</span>}<small className="mut">{b.estimateNo} · {b.estimateDate || ''}</small></p>
        {rooms.length === 0 && <p className="mut sm">No rooms in this option.</p>}
        {rooms.map((room, r) => (
          <div className="bq-ref-room" key={r}>
            <div className="bq-ref-rh"><b>{room.name || `Room ${r + 1}`}</b>{money && <span>{formatINR(roomAmt(room))}</span>}</div>
            {(room.items || []).length ? <table className="bq-ref-tbl"><tbody>
              {(room.items || []).map((it: any, i: number) => <tr key={i}>
                <td>{it.desc || it.name || 'Item'}{it.specs ? <small className="mut">{it.specs}</small> : null}</td>
                <td className="num">{Number(it.qty) || 0} {it.unit || ''}</td>
                {money && <td className="num">{formatINR(Number(it.rate) || 0)}</td>}
                {money && <td className="num"><b>{formatINR(lineAmt(it))}</b></td>}
              </tr>)}
            </tbody></table> : <p className="mut sm">No items</p>}
          </div>
        ))}
        {money && sm && <div className="bq-ref-sum">
          <div><span>BOQ work</span><b>{formatINR(sm.subtotal)}</b></div>
          {sm.designFee + sm.execFee > 0 && <div><span>Design &amp; site fees</span><b>{formatINR(sm.designFee + sm.execFee)}</b></div>}
          {sm.discount > 0 && <div><span>Discount</span><b>− {formatINR(sm.discount)}</b></div>}
          {sm.cgst + sm.sgst > 0 && <div><span>GST</span><b>{formatINR(sm.cgst + sm.sgst)}</b></div>}
          <div className="grand"><span>Grand total</span><b>{formatINR(sm.grandTotal)}</b></div>
        </div>}
      </>}
    </aside>
  );
}
