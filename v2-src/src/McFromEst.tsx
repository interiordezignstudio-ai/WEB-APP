/* eslint-disable @typescript-eslint/no-explicit-any */
// Material calculator → "From estimate": rooms, furniture and sizes from a client's estimate (studio app: modal-mcest).
import { useState } from 'react';
import Dialog from './ui/Dialog';
import { MC_TYPES } from './lib/matcalc';
import { mcEstClients, mcFromEstimate, mcImport } from './lib/mcest';

export default function McFromEst({ state, mc, close }: { state: any; mc: any; close: () => void }) {
  const withBoq: any[] = mcEstClients(state);
  const [cid, setCid] = useState<string>(() => (withBoq.find(c => c.id === mc.clientId) || withBoq[0] || {}).id || '');
  const boq = cid ? state.boqs[cid] : null;
  const [ver0, setVer] = useState('');
  const ver = ver0 || (boq ? boq.approvedVersion || boq.activeVersion || 'A' : '');
  const v = boq && boq.versions ? boq.versions[ver] : null;
  const R = v ? mcFromEstimate(v) : { rooms: [], units: [], skipped: [] };
  const has = mc.rooms.length || mc.units.length;
  const go = (mode: 'add' | 'replace') => { mcImport(state, cid, ver, R, mode); close(); };
  return (
    <Dialog title="Take sizes from an estimate" onClose={close} wide>
      {!withBoq.length ? <p className="mut">No estimate has items yet. Add items in BOQ Builder first.</p> : <>
        <div className="tier-grid">
          <label className="fl"><small>Client / estimate</small><select className="inp full" value={cid} onChange={e => { setCid(e.target.value); setVer(''); }}>{withBoq.map(c => <option key={c.id} value={c.id}>{c.name}{state.boqs[c.id].estimateNo ? ' · ' + state.boqs[c.id].estimateNo : ''}</option>)}</select></label>
          <label className="fl"><small>Option</small><select className="inp full" value={ver} onChange={e => setVer(e.target.value)}>{['A', 'B', 'C'].filter(k => boq && boq.versions && boq.versions[k]).map(k => <option key={k} value={k}>{boq.versions[k].title || 'Option ' + k}{boq.approvedVersion === k ? ' (approved)' : ''}</option>)}</select></label>
        </div>
        <h4 className="mc-h">Furniture <small className="mut">· {R.units.length}</small></h4>
        {R.units.length ? <div className="mc-scroll"><table className="mc-table"><thead><tr><th>From estimate</th><th>Becomes</th><th>Size W × H × D (ft)</th><th>Qty</th></tr></thead><tbody>{R.units.map((u: any) => <tr key={u.id}><td>{u.name}</td><td>{MC_TYPES[u.type].label}</td><td className="tab">{u.W} × {u.H} × {u.D}</td><td>{u.qty}</td></tr>)}</tbody></table></div> : <p className="mut">No furniture items found.</p>}
        <h4 className="mc-h">Rooms <small className="mut">· {R.rooms.length}</small></h4>
        {R.rooms.length ? R.rooms.map((r: any) => <div className="mc-er" key={r.id}><b>{r.name}</b> <span className="mut">{[r.fc !== 'none' ? `false ceiling (${r.fcType === 'pop' ? 'POP' : 'gypsum'}${r.fcSqft ? ' ' + r.fcSqft + ' sq ft' : ''}${r.cove ? ', cove' : ''})` : '', r.paint ? `paint${r.paintSqft ? ' ' + r.paintSqft + ' sq ft' : ''}` : '', r.floor !== 'none' ? `flooring${r.floorSqft ? ' ' + r.floorSqft + ' sq ft' : ''}` : '', r.wp ? `wallpaper ${r.wp} sq ft` : ''].filter(Boolean).join(' · ') || 'furniture only'}</span></div>) : <p className="mut">—</p>}
        {R.skipped.length > 0 && <p className="mc-note">Not used (no material to count here): {R.skipped.slice(0, 8).join('; ')}{R.skipped.length > 8 ? ` +${R.skipped.length - 8} more` : ''}</p>}
        <p className="mc-note">Check the sizes after importing. Room length × width are left for you to fill — until then the sq ft from the estimate is used for ceiling, paint and flooring.</p>
      </>}
      <div className="dlg-acts">
        <button type="button" className="btn" onClick={close}>Cancel</button>
        {withBoq.length > 0 && has > 0 && <button type="button" className="btn" onClick={() => go('add')}>Add to this calculation</button>}
        {withBoq.length > 0 && <button type="button" className="btn pri" disabled={!(R.units.length || R.rooms.length)} onClick={() => go('replace')}>{has ? 'Replace with this' : 'Use this estimate'}</button>}
      </div>
    </Dialog>
  );
}
