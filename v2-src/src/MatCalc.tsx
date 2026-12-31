/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { staffPerms } from './lib/access';
import { formatINR } from './lib/home';
import { MC_CFG, MC_LUX, MC_TILES, MC_TYPES, addRoom, addUnit, delRoom, delUnit, mcChange, mcCompute, mcDefCfg, mcNum, mcRates, mcUnit, mcView, mcSpec, mcWaText, newCalc, openCalc, resetCfg, saveCalc, setCfg, setRate, setRoom, setUnit, toggleAll, wallArea } from './lib/matcalc';
import { Field } from './QuickBoq';
import DocPreview from './DocPreview';
import McFromEst from './McFromEst';
import { Icon } from './icons';

const TABS: [string, string][] = [['rooms', 'Rooms'], ['furniture', 'Furniture → ply, laminate, hardware'], ['paint', 'Paint'], ['ceiling', 'False ceiling'], ['floor', 'Flooring & tiles'], ['lights', 'Lights'], ['wall', 'Wallpaper'], ['cfg', 'Assumptions']];
const ROOM_QUICK = ['Living', 'Kitchen', 'Master bedroom', 'Bedroom 2', 'Bathroom', 'Passage'];

export default function MatCalc({ state, staff }: { state: any; staff: any }) {
  const money = staffPerms(state, staff).canSeeMoney;
  const mc = mcView(state); const C: any = Object.assign(mcDefCfg(), mc.cfg); const R = mcRates(state);
  const lines = mcCompute(mc); const groups = [...new Set(lines.map(l => l.sec))];
  const total = lines.reduce((a, l) => a + mcNum(R[l.key]) * l.qty, 0);
  const tab = mc.tab || 'rooms';
  const saved = (state.matCalcs || []).slice().sort((a: any, b: any) => String(b.savedAt || '').localeCompare(String(a.savedAt || '')));
  const clientName = (id: string) => ((state.clients || []).find((c: any) => c.id === id) || {}).name || '';
  const [focusId, setFocusId] = useState('');
  const n = (o: any, k: string, set: (id: string, k: string, v: any) => void, ph = '', label = k) => <Field className="inp num" type="number" min={0} step={0.1} inputMode="decimal" aria-label={label} placeholder={ph} value={o[k] === '' || o[k] == null ? '' : o[k]} onValue={v => set(o.id, k, v)} />;
  const ck = (r: any, k: string, label: string) => <input type="checkbox" aria-label={`${label} — ${r.name || 'Room'}`} checked={!!r[k]} onChange={e => setRoom(r.id, k, e.target.checked)} />;
  const sel = (r: any, k: string, opts: [string, string][], label: string) => <select className="inp" aria-label={`${label} — ${r.name || 'Room'}`} value={r[k] || opts[0][0]} onChange={e => setRoom(r.id, k, e.target.value)}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
  const fromEst = (r: any) => [mcNum(r.fcSqft) ? `ceiling ${mcNum(r.fcSqft)}` : '', mcNum(r.floorSqft) ? `floor ${mcNum(r.floorSqft)}` : '', mcNum(r.paintSqft) ? `paint ${mcNum(r.paintSqft)}` : ''].filter(Boolean).join(' · ');
  const roomCell = (r: any) => <td className="mc-rn"><b>{r.name || 'Room'}</b><small>{mcNum(r.L) && mcNum(r.W) ? `${mcNum(r.L)} × ${mcNum(r.W)} ft` : fromEst(r) ? `from estimate: ${fromEst(r)} sq ft` : 'size not entered'}</small></td>;
  const noRooms = <p className="mut mc-empty">Add rooms first (Rooms tab) — their sizes are used here.</p>;
  const roomTable = (head: string[], cells: (r: any) => React.ReactNode) => mc.rooms.length ? <div className="mc-scroll"><table className="mc-table"><thead><tr><th>Room</th>{head.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{mc.rooms.map((r: any) => <tr key={r.id}>{roomCell(r)}{cells(r)}</tr>)}</tbody></table></div> : noRooms;
  const addR = (name: string) => { const id = addRoom(name); setFocusId(id + (name ? ':L' : ':name')); };
  const doNew = () => { if ((mc.rooms.length || mc.units.length) && !window.confirm('Start a new calculation?\n\nSave this one first if you want to keep it.')) return; newCalc(); };
  const [dlg, setDlg] = useState<'' | 'est' | 'pdf'>('');

  let body: React.ReactNode = null;
  if (tab === 'rooms') body = <>
    <div className="mc-scroll"><table className="mc-table"><thead><tr><th>Room</th><th>L (ft)</th><th>W (ft)</th><th>H (ft)</th><th>Doors</th><th>Windows</th><th>Area</th><th /></tr></thead><tbody>
      {mc.rooms.map((r: any) => <tr key={r.id}>
        <td><Field autoFocus={focusId === r.id + ':name'} className="inp mc-name" aria-label="Room name" placeholder="e.g. Master bedroom" value={r.name || ''} onValue={v => setRoom(r.id, 'name', v)} /></td>
        <td><Field autoFocus={focusId === r.id + ':L'} className="inp num" type="number" min={0} step={0.1} inputMode="decimal" aria-label={`Length — ${r.name || 'Room'}`} value={r.L ?? ''} onValue={v => setRoom(r.id, 'L', v)} /></td>
        <td>{n(r, 'W', setRoom, '', `Width — ${r.name || 'Room'}`)}</td><td>{n(r, 'H', setRoom, '10', `Height — ${r.name || 'Room'}`)}</td><td>{n(r, 'doors', setRoom, '', `Doors — ${r.name || 'Room'}`)}</td><td>{n(r, 'windows', setRoom, '', `Windows — ${r.name || 'Room'}`)}</td>
        <td className="tab nw">{Math.round(mcNum(r.L) * mcNum(r.W))} sq ft</td>
        <td><button type="button" className="btn sm" aria-label={`Remove ${r.name || 'room'}`} onClick={() => delRoom(r.id)}>✕</button></td>
      </tr>)}
    </tbody></table></div>
    <div className="mc-acts"><button type="button" className="btn sm" onClick={() => addR('')}><Icon name="plus" size={16}/>Add room</button>{ROOM_QUICK.map(x => <button type="button" key={x} className="btn sm" onClick={() => addR(x)}>+ {x}</button>)}</div>
    <p className="mc-note">Sizes in feet. Height is the floor-to-ceiling height (10 ft if empty). Doors and windows are subtracted from wall paint.</p>
  </>;
  else if (tab === 'furniture') body = <>
    <div className="mc-scroll"><table className="mc-table"><thead><tr><th>Unit</th><th>Qty</th><th>W</th><th>H</th><th>D (ft)</th><th>Shelves</th><th>Partitions</th><th>Shutters</th><th>Drawers</th><th>Exposed sides</th><th>Back</th><th /></tr></thead><tbody>
      {mc.units.map((u: any) => { const lbl = (MC_TYPES[u.type] || MC_TYPES.custom).label; return <tr key={u.id}>
        <td><select className="inp mc-name" aria-label="Unit type" value={u.type} onChange={e => setUnit(u.id, 'type', e.target.value)}>{Object.entries(MC_TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</select><Field className="inp mc-where" aria-label={`Where — ${lbl}`} placeholder="where (e.g. Master bedroom)" value={u.name || ''} onValue={v => setUnit(u.id, 'name', v)} /></td>
        <td>{n(u, 'qty', setUnit, '1', `Qty — ${lbl}`)}</td><td>{n(u, 'W', setUnit, '', `Width — ${lbl}`)}</td><td>{n(u, 'H', setUnit, '', `Height — ${lbl}`)}</td><td>{n(u, 'D', setUnit, '', `Depth — ${lbl}`)}</td><td>{n(u, 's', setUnit, '', `Shelves — ${lbl}`)}</td><td>{n(u, 'p', setUnit, '', `Partitions — ${lbl}`)}</td><td>{n(u, 'sh', setUnit, 'auto', `Shutters — ${lbl}`)}</td><td>{n(u, 'dr', setUnit, '', `Drawers — ${lbl}`)}</td><td>{n(u, 'exp', setUnit, '0', `Exposed sides — ${lbl}`)}</td>
        <td><input type="checkbox" aria-label={`Back panel — ${lbl}`} checked={u.back !== false} onChange={e => setUnit(u.id, 'back', e.target.checked)} /></td>
        <td><button type="button" className="btn sm" aria-label={`Remove ${lbl}`} onClick={() => delUnit(u.id)}>✕</button></td>
      </tr>; })}
    </tbody></table></div>
    <div className="mc-acts">{Object.entries(MC_TYPES).map(([k, t]) => <button type="button" key={k} className="btn sm" onClick={() => addUnit(k)}>+ {t.label}</button>)}</div>
    <p className="mc-note">Sizes in feet (W = width, H = height, D = depth). Shutters: leave “auto” for one shutter per {C.shutterW} ft. Exposed sides (0–2) get outer laminate. Carcass 18 mm, shutters 18 mm, back 8 mm, drawer boxes 12 mm; sheets of {C.sheet} sq ft with {C.plyWaste}% wastage.</p>
  </>;
  else if (tab === 'paint') body = mc.rooms.length ? <>{roomTable(['Paint walls', 'Paint ceiling', 'Wall area'], r => <><td>{ck(r, 'paint', 'Paint walls')}</td><td>{ck(r, 'ceilPaint', 'Paint ceiling')}</td><td className="tab">{wallArea(r, C)} sq ft</td></>)}
    <div className="mc-acts"><button type="button" className="btn sm" onClick={() => toggleAll('paint')}>All rooms: walls</button><button type="button" className="btn sm" onClick={() => toggleAll('ceilPaint')}>All rooms: ceilings</button></div>
    <p className="mc-note">Putty 2 coats ({C.putty} sq ft/kg), primer 1 coat ({C.primer} sq ft/L), emulsion {C.coats} coats ({C.emulsion} sq ft/L/coat). Change these under Assumptions.</p></> : noRooms;
  else if (tab === 'ceiling') body = mc.rooms.length ? <>{roomTable(['False ceiling', 'Border width (ft)', 'Material', 'Cove light'], r => <><td>{sel(r, 'fc', [['none', 'None'], ['full', 'Full ceiling'], ['band', 'Border / peripheral']], 'False ceiling')}</td><td>{r.fc === 'band' ? n(r, 'band', setRoom, '2', `Border width — ${r.name || 'Room'}`) : <span className="mut">—</span>}</td><td>{sel(r, 'fcType', [['gypsum', 'Gypsum board'], ['pop', 'POP']], 'Material')}</td><td>{ck(r, 'cove', 'Cove light')}</td></>)}
    <p className="mc-note">GI frame: ceiling sections @ 1.5 ft, intermediate channels @ 4 ft, perimeter channel on every edge. Gypsum boards {C.board} sq ft each with {C.fcWaste}% wastage. Cove light runs along the ceiling edge.</p></> : noRooms;
  else if (tab === 'floor') body = mc.rooms.length ? <>{roomTable(['Flooring', 'Skirting'], r => <><td>{sel(r, 'floor', [['none', 'None'], ...Object.entries(MC_TILES).map(([k, [l]]) => [k, l] as [string, string])], 'Flooring')}</td><td>{ck(r, 'skirting', 'Skirting')}</td></>)}
    <p className="mc-note">Tile boxes include {C.tileWaste}% wastage. Adhesive: one 20 kg bag per {C.adhesive} sq ft. Grout: 1 kg per {C.grout} sq ft.</p></> : noRooms;
  else if (tab === 'lights') body = mc.rooms.length ? <>{roomTable(['Room type (brightness)', 'Downlights'], r => { const lux = (MC_LUX[r.light] || [0, 0])[1]; const a = mcNum(r.L) * mcNum(r.W); return <><td>{sel(r, 'light', [['none', 'No downlights'], ...Object.entries(MC_LUX).map(([k, [l, x]]) => [k, `${l} (1 per ${x} sq ft)`] as [string, string])], 'Room type')}</td><td className="tab">{r.light && r.light !== 'none' && a ? Math.max(1, Math.round(a / lux)) : '—'}</td></>; })}
    <p className="mc-note">Downlights (12 W) from room size: one per 20–30 sq ft depending on the room. Cove strips come from the False ceiling tab.</p></> : noRooms;
  else if (tab === 'wall') body = mc.rooms.length ? <>{roomTable(['Wallpaper area (sq ft)'], r => <td>{n(r, 'wp', setRoom, 'sq ft', `Wallpaper area — ${r.name || 'Room'}`)}</td>)}
    <p className="mc-note">Enter the wall area to cover (width × height). Rolls ≈ 57 sq ft, {C.wpRoll} sq ft usable after pattern matching.</p></> : noRooms;
  else if (tab === 'cfg') body = <>
    <div className="mc-cfg">{MC_CFG.map(([k, l]) => <label key={k}><small>{l}</small><Field className="inp num" type="number" min={0} step={0.1} value={C[k]} onValue={v => setCfg(k, v)} /></label>)}</div>
    <div className="mc-acts"><button type="button" className="btn sm" onClick={resetCfg}>Reset to standard values</button></div>
    <p className="mc-note">These are common Pune site thumb-rules. Change them to match your brands and your carpenter's way of working; they are saved with this calculation.</p>
  </>;

  return (
    <div className="wrap mcx">
      <div className="ph"><div><h1 className="ttl">Material calculator</h1><p className="pmut">Room and furniture sizes → ply, laminate, paint, ceiling, tiles and lights to order.</p></div></div>
      <section className="card">
        <div className="mc-top">
          <Field className="inp mc-title" aria-label="Calculation name" placeholder="Name this calculation (e.g. Chitale 3BHK — material)" value={mc.name || ''} onValue={v => mcChange(m => { m.name = v; })} />
          <select className="inp mc-client" aria-label="Client" value={mc.clientId || ''} onChange={e => mcChange(m => { m.clientId = e.target.value; })}><option value="">— no client —</option>{(state.clients || []).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <button type="button" className="btn sm" title="Take rooms, furniture and sizes from an estimate" onClick={() => setDlg('est')}>⬇ From estimate</button>
          <button type="button" className="btn sm pri" onClick={() => saveCalc(state, staff)}>Save</button>
          <button type="button" className="btn sm" onClick={doNew}>New</button>
          {saved.length > 0 && <select className="inp mc-open" aria-label="Open a saved calculation" value="" onChange={e => openCalc(state, e.target.value)}><option value="">Open saved ({saved.length})…</option>{saved.map((x: any) => <option key={x.id} value={x.id}>{(x.name || 'Untitled') + (x.clientId ? ' · ' + clientName(x.clientId) : '')}</option>)}</select>}
        </div>
        <div className="mc-tabs" role="tablist">{TABS.map(([k, l]) => { const cnt = k === 'rooms' ? mc.rooms.length : k === 'furniture' ? mc.units.length : null; return <button type="button" role="tab" key={k} aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => mcChange(m => { m.tab = k; })}>{l}{cnt != null && <small>{cnt}</small>}</button>; })}</div>
        {body}
      </section>
      <section className="card mc-list">
        <h3>Material list{lines.length > 0 && <span className="mc-lacts"><button type="button" className="btn sm wa" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(mcWaText(state, mc))}`, '_blank', 'noopener')}>WhatsApp list</button><button type="button" className="btn sm" onClick={() => setDlg('pdf')}>PDF</button></span>}</h3>
        {lines.length ? <>
          {groups.map(g => <div key={g}><div className="mc-grp">{g}</div>{lines.filter(l => l.sec === g).map(l => <div className={'mc-row' + (money ? '' : ' norate')} key={l.key} data-key={l.key}>
            <span className="mc-n"><b>{l.name}</b>{l.note && <small>{l.note}</small>}</span>
            <span className="q">{l.qty.toLocaleString('en-IN')} {mcUnit(l)}</span>
            {money && <><Field className="inp num" type="number" min={0} inputMode="decimal" aria-label={`Rate — ${l.name}`} title={`Rate per ${l.unit} (remembered)`} placeholder={`₹ / ${l.unit.replace(/s$/, '')}`} value={R[l.key] || ''} onValue={v => setRate(l.key, v)} /><span className="amt">{R[l.key] ? formatINR(R[l.key] * l.qty) : '—'}</span></>}
          </div>)}</div>)}
          {money && <><div className="mc-total"><span>Estimated material cost</span><b>{formatINR(total)}</b></div><p className="mc-note">Type a rate once — it is remembered for next time. Leave empty to skip.</p></>}
        </> : <p className="mut mc-empty">Add rooms and furniture above — the list fills in as you type.</p>}
      </section>
      {dlg === 'est' && <McFromEst state={state} mc={mc} close={() => setDlg('')} />}
      {dlg === 'pdf' && <DocPreview state={state} spec={mcSpec(state, mc, money)} close={() => setDlg('')} />}
    </div>
  );
}
