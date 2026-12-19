/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState } from 'react';
import Dialog from './ui/Dialog';
import { staffPerms } from './lib/access';
import { formatINR } from './lib/home';
import { catalog } from './lib/catalog';
import { Field } from './QuickBoq';
import DocPreview from './DocPreview';
import EstAppendix from './EstAppendix';
import EstVersions from './EstVersions';
import TierSettings from './TierSettings';
import EstOnboard from './EstOnboard';
import EstRef, { type RefPick, defaultRef } from './EstRef';
import { comparisonSpec, estimateSpec } from './lib/estdoc';
import {
  BOQ_UNITS, CATALOG_CATEGORIES, KEYS, SCOPE_TAGS, addCatalogItem, addInline, addRoom, kidFollow, setKidNum, setKidSpecs, addScopeTag, duplicateRoom, addSection, approve, blankInline, boqSeg, boqView, catInSeg, catSeg,
  clearAllRooms, combinedFeeLabel, deleteEstimate, deleteItem, deleteRoom, deleteSection, duplicateEstimate, feesCombinedOn, grpLayout, itemMatLab, lineAmt, moveItem, moveRoom,
  moveSection, newEstimate, recordLabel, renameRoom, renameSection, roomAmt, saveRevision, sectionHere, selectEstimate, selectOption, setFee, setItemNum, setItemText, setItemUnit,
  setMeta, setRoomGroup, setSegment, setVerFlag, setVerMeta, summary, syncFromActive, tierCfg, tierRate, tierSpecs, toggleLabour, toggleRateMode, toggleRateSync, type Inline,
} from './lib/boq';
import { tierPct } from './lib/catalog';
import { ONGOING_LABEL, ongoingOf } from './lib/estflow';

export function Area({ value, onValue, ...rest }: { value: string; onValue: (v: string) => void } & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'>) {
  const [v, setV] = useState<string | null>(null);
  return <textarea {...rest} value={v ?? value} onFocus={() => setV(value)} onChange={e => { setV(e.target.value); onValue(e.target.value); }} onBlur={() => setV(null)} />;
}
const fmtShort = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export default function Boq({ state, staff }: { state: any; staff: any }) {
  const perms = staffPerms(state, staff); const money = perms.canSeeMoney; const canEdit = Boolean(perms.canEditBoq);
  const [search, setSearch] = useState('');
  const [pick, setPick] = useState<number | null>(null);
  const [pickQ, setPickQ] = useState(''); const [pickCat, setPickCat] = useState('ALL');
  const [rev, setRev] = useState<{ label: string; note: string } | null>(null);
  const [inl, setInl] = useState<Record<number, Inline>>({});
  const [doc, setDoc] = useState<'' | 'one' | 'three'>('');
  const [hist, setHist] = useState(false);
  const [tiers, setTiers] = useState(false);
  const [ob, setOb] = useState(false);
  const [refPick, setRefPick] = useState<RefPick | null>(null);
  const { records, matched, id, boq } = boqView(state, staff, search);
  const split = Boolean(state.boqSeparateRates && money);
  if (!boq || !id) return (
    <div className="wrap"><div className="ph"><div><h1 className="ttl">BOQ builder</h1></div></div>
      <section className="card empty"><h3>No estimates yet</h3><p>Start a 3-option estimate (A, B &amp; C).</p>{canEdit && <button type="button" className="btn pri" onClick={() => newEstimate(state)}>New estimate</button>}</section></div>
  );
  const k = boq.activeVersion; const v = boq.versions[k]; const sm = summary(v);
  // a client's running / extra-work estimates sit next to Options A, B & C (and the other way round), not as separate picks
  const cid: string = boq.ongoingType ? (boq.clientId || '') : ((state.clients || []).some((c: any) => c.id === id) ? id : '');
  const ogs = cid ? ongoingOf(state, cid) : [];
  // the client's estimate is shown as one card: the approved option, else the option last worked on
  const mainB: any = boq.ongoingType && cid ? (state.boqs || {})[cid] : null;
  const isOg = (r: any) => Boolean(((state.boqs || {})[r.id] || {}).ongoingType);
  const pickRecs = records.some(r => !isOg(r)) ? records.filter(r => !isOg(r)) : records;
  const pickVal = pickRecs.some(r => r.id === id) ? id : pickRecs.some(r => r.id === cid) ? cid : id;
  const sums: any = { A: summary(boq.versions.A), B: summary(boq.versions.B), C: summary(boq.versions.C) };
  const seg = boqSeg(boq); const cat = catalog(state);
  const fc = feesCombinedOn(v);
  const revs = Array.isArray(boq.revisions) ? boq.revisions : [];
  const phone = (boq.clientContact || '').replace(/\D/g, '');
  const waMsg = encodeURIComponent(`Hello ${boq.clientName || ''}, sharing your Interior Estimate (${boq.estimateNo} - ${v.title}) from Interior Dezign Studio. Total: ${formatINR(sm.grandTotal)} (incl. GST).`);
  const metaBits = [boq.estimateNo, boq.siteAddress, boq.validUntil ? `valid until ${fmtShort(boq.validUntil)}` : ''].filter(Boolean).join(' · ');
  const tags: Record<string, string> = { A: `${tierCfg(state, 'A').name} • base rates`, B: `${tierCfg(state, 'B').name} • +${tierPct(state, 'B')}%`, C: `${tierCfg(state, 'C').name} • +${tierPct(state, 'C')}%` };
  const meta = (f: string, label: string, type = 'text', ph = '') => <label className="fl"><small>{label}</small><Field className="inp full" type={type} placeholder={ph} value={boq[f] || ''} onValue={x => setMeta(id, f, x)} /></label>;
  const num = (r: number, i: number, it: any, f: string, label: string, extra: any = {}) => <Field className="inp num" type="number" step={f === 'qty' ? 0.01 : 0.1} aria-label={label} value={it[f] || 0} onValue={x => setItemNum(id, r, i, f, x)} {...extra} />;
  const inline = (r: number) => inl[r] || blankInline();
  const setInline = (r: number, f: Partial<Inline>) => setInl(x => ({ ...x, [r]: { ...inline(r), ...f } }));
  const picks = cat.filter((c: any) => catInSeg(c, seg)).map((c: any) => catSeg(c, seg));
  const pickList = picks.filter((c: any) => (pickCat === 'ALL' || c.category === pickCat) && (!pickQ || String(c.name).toLowerCase().includes(pickQ.toLowerCase())));

  const roomCard = (r: number) => {
    const room = v.rooms[r]; const mat = room.items.reduce((s: number, x: any) => s + itemMatLab(x).matTotal, 0), lab = room.items.reduce((s: number, x: any) => s + itemMatLab(x).labTotal, 0);
    const f = inline(r);
    return <section className="card bq-room" key={'r' + r} data-room={r}>
      <div className="bq-rh">
        <span className="bq-rl">
          <button type="button" className="btn sm" title="Move room up" disabled={r === 0} onClick={() => moveRoom(id, r, -1)}>↑</button>
          <button type="button" className="btn sm" title="Move room down" disabled={r === v.rooms.length - 1} onClick={() => moveRoom(id, r, 1)}>↓</button>
          <Field className="inp bq-rname" aria-label="Room name" value={room.name} onValue={x => renameRoom(id, r, x)} />
          <span className="tag">{room.items.length} items</span>
          {(v.groups || []).length > 0 && <select className="inp sm" aria-label="Section" value={room.group || ''} onChange={e => setRoomGroup(id, r, e.target.value)}><option value="">No section</option>{v.groups.map((n: string) => <option key={n} value={n}>{n}</option>)}</select>}
        </span>
        <span className="bq-rl">
          {split && <span className="tag">Mat: {formatINR(mat)} • Lab: {formatINR(lab)}</span>}
          {money && <b className="bq-rt">Room Total: {formatINR(roomAmt(room))}</b>}
          <button type="button" className="btn sm" onClick={() => { setPick(r); setPickQ(''); }}>+ Catalog Item</button>
          {canEdit && <button type="button" className="btn sm" title="Make a copy of this room with all its items" onClick={() => duplicateRoom(id, r)}>⧉ Duplicate</button>}
          <button type="button" className="btn sm danger" aria-label={`Delete ${room.name}`} onClick={() => deleteRoom(state, id, r)}>✕</button>
        </span>
      </div>
      <div className="bq-scroll"><table className="bq-table">
        <thead><tr><th>Order</th><th>Scope description &amp; specifications</th><th>L (ft)</th><th>H/W (ft)</th><th>Qty</th><th>Unit</th>{money && (split ? <><th>Mat (₹)</th><th>Lab (₹)</th><th>Rate (₹)</th><th>Amount (₹)</th></> : <><th>Rate (₹)</th><th>Amount (₹)</th></>)}<th /></tr></thead>
        <tbody>
          {room.items.length === 0 && <tr><td colSpan={money ? (split ? 11 : 9) : 7} className="bq-empty">
            <p>No items in <b>{room.name}</b> yet — quick-add from your catalog below or type inline:</p>
            <div className="bq-acts">{picks.slice(0, 3).map((qp: any) => <button type="button" key={qp.id} className="btn sm" onClick={() => addCatalogItem(id, qp.id, r)}>+ {qp.name.length > 28 ? qp.name.slice(0, 26) + '…' : qp.name} ({formatINR(tierRate(state, qp, k))})</button>)}<button type="button" className="btn sm pri" onClick={() => { setPick(r); setPickQ(''); }}>Browse Full Catalog</button></div>
          </td></tr>}
          {room.items.map((it: any, i: number) => { const s = itemMatLab(it); const par = Array.isArray(it.kids) && it.kids.length > 0; return <React.Fragment key={it.id || i}><tr data-item={i} className={par ? 'bq-par' : undefined}>
            <td className="nw"><button type="button" className="btn sm" title="Move item up" disabled={i === 0} onClick={() => moveItem(id, r, i, -1)}>↑</button><button type="button" className="btn sm" title="Move item down" disabled={i === room.items.length - 1} onClick={() => moveItem(id, r, i, 1)}>↓</button></td>
            <td className="bq-desc"><Field className="inp full b" aria-label="Item title" placeholder="Scope Item Title (e.g., Queen Size Bed)" value={it.desc || ''} onValue={x => setItemText(id, r, i, 'desc', x)} />
              {par ? <p className="bq-pnote">Enter the {String(it.desc || 'item').split(/\s+[—-]\s+/)[0].toLowerCase()} size — the {it.kids.map((kd: any) => kd.name).join(' and ')} below follow it.</p>
              : <Area className="inp full bq-spec" rows={2} aria-label="Specifications" placeholder="Specifications: Ply grade, laminate/PU finish, hardware brand, headboard..." value={it.specs || ''} onValue={x => setItemText(id, r, i, 'specs', x)} />}
              {!par && <button type="button" className={'lo-chip' + (it.labourOnly ? ' on' : '')} onClick={() => toggleLabour(id, r, i)}>🔨 {it.labourOnly ? 'Labour only' : 'Labour only?'}</button>}</td>
            <td>{num(r, i, it, 'len', 'Length')}</td><td>{num(r, i, it, 'ht', 'Height / width')}</td>{par ? <><td className="bq-ps"><b>1</b></td><td className="bq-ps">set</td></> : <><td>{num(r, i, it, 'qty', 'Qty', { className: 'inp num b' })}</td>
            <td><select className="inp sm" aria-label="Unit" value={it.unit} onChange={e => setItemUnit(id, r, i, e.target.value)}>{[...new Set(BOQ_UNITS.concat([it.unit]).filter(Boolean))].map(u => <option key={u}>{u}</option>)}</select></td></>}
            {money && par ? <>{split && <><td className="bq-ps">{formatINR(it.materialRate)}</td><td className="bq-ps">{formatINR(it.labourRate)}</td></>}
              <td className="bq-ps"><b>{formatINR(it.rate)}</b><small>{it.kids.map((kd: any) => kd.name).join(' + ')}</small></td><td className="bq-amt"><b>{formatINR(lineAmt(it))}</b></td></>
            : money && (split ? <>
              <td><Field className="inp num" type="number" aria-label="Material rate" value={s.matRate} disabled={!!it.labourOnly} onValue={x => setItemNum(id, r, i, 'materialRate', x)} /></td>
              <td><Field className="inp num" type="number" aria-label="Labour rate" value={s.labRate} onValue={x => setItemNum(id, r, i, 'labourRate', x)} /></td>
              <td>{num(r, i, it, 'rate', 'Rate', { className: 'inp num b' })}{it.labourOnly && <small className="lo-rate">LABOUR RATE</small>}</td>
              <td className="bq-amt"><b>{formatINR(lineAmt(it))}</b><small>M: {formatINR(s.matTotal)}</small><small className="ok">L: {formatINR(s.labTotal)}</small></td>
            </> : <>
              <td>{num(r, i, it, 'rate', 'Rate', { className: 'inp num b' })}{it.labourOnly && <small className="lo-rate">LABOUR RATE</small>}</td>
              <td className="bq-amt"><b>{formatINR(lineAmt(it))}</b>{it.labourOnly && <small className="lo-rate">Labour only</small>}</td>
            </>)}
            <td><button type="button" className="btn sm danger" aria-label="Delete item" onClick={() => deleteItem(state, id, r, i)}>✕</button></td>
          </tr>{par && it.kids.map((kd: any, ki: number) => {
            const kn = (f: 'len' | 'ht' | 'qty', label: string) => <Field className={'inp num' + (f === 'qty' ? ' b' : '')} type="number" step={f === 'qty' ? 0.01 : 0.1} aria-label={`${kd.name} ${label}`} value={kd[f] || 0} onValue={x => setKidNum(id, r, i, ki, f, x)} />;
            const amt = (Number(kd.qty) || 0) * (Number(kd.rate) || 0);
            return <tr key={(it.id || i) + '-k' + ki} className="bq-kid">
              <td />
              <td className="bq-desc"><div className="bq-kh">↳ {kd.name} {kd.fixed ? <button type="button" className="bq-kt" title={`Use the ${String(it.desc || '').split(/\s+[—-]\s+/)[0].toLowerCase()} size again`} onClick={() => kidFollow(id, r, i, ki)}>own size · follow again</button> : <span className="bq-kt">follows {String(it.desc || 'item').split(/\s+[—-]\s+/)[0].toLowerCase()} size</span>}</div>
                <Area className="inp full bq-spec" rows={2} aria-label={`${kd.name} specifications`} value={kd.specs || ''} onValue={x => setKidSpecs(id, r, i, ki, x)} /></td>
              {kd.unit === 'sq ft' ? <><td>{kn('len', 'length')}</td><td>{kn('ht', 'height / width')}</td><td className="bq-ps"><b>{kd.qty}</b></td></> : <><td /><td /><td>{kn('qty', 'qty')}</td></>}
              <td className="bq-ps">{kd.unit}</td>
              {money && <>{split && <><td className="bq-ps">{formatINR(kd.mat)}</td><td className="bq-ps">{formatINR(kd.lab)}</td></>}<td className="bq-ps">{formatINR(kd.rate)}<small>from catalog</small></td><td className="bq-amt">{formatINR(amt)}</td></>}
              <td />
            </tr>; })}</React.Fragment>; })}
          <tr className="bq-add">
            <td />
            <td className="bq-desc"><input className="inp full b" aria-label="New item title" placeholder="+ Scope Item Title (e.g., Queen Size Bed)..." value={f.desc} onChange={e => setInline(r, { desc: e.target.value })} /><input className="inp full" aria-label="New item specifications" placeholder="Specifications (e.g., 18mm BWP Ply, Hettich lift, suede headboard)..." value={f.specs} onChange={e => setInline(r, { specs: e.target.value })} /></td>
            <td><input className="inp num" type="number" step={0.1} aria-label="New item length" value={f.len} onChange={e => setInline(r, { len: e.target.value })} /></td>
            <td><input className="inp num" type="number" step={0.1} aria-label="New item height" value={f.ht} onChange={e => setInline(r, { ht: e.target.value })} /></td>
            <td><small className="mut">Auto</small></td>
            <td><select className="inp sm" aria-label="New item unit" value={f.unit} onChange={e => setInline(r, { unit: e.target.value })}>{BOQ_UNITS.map(u => <option key={u}>{u}</option>)}</select></td>
            {money && split && <><td><input className="inp num" type="number" aria-label="New item material rate" value={f.mat} onChange={e => setInline(r, { mat: e.target.value })} /></td><td><input className="inp num" type="number" aria-label="New item labour rate" value={f.lab} onChange={e => setInline(r, { lab: e.target.value })} /></td></>}
            {money && <td><input className="inp num b" type="number" aria-label="New item rate" value={f.rate} onChange={e => setInline(r, { rate: e.target.value })} /></td>}
            <td><button type="button" className="btn sm pri" onClick={() => { if (addInline(id, r, f, split)) setInl(x => { const y = { ...x }; delete y[r]; return y; }); }}>+ Add</button></td>
            {money && <td />}
          </tr>
        </tbody>
      </table></div>
    </section>;
  };
  const head = (name: string) => { const gk = v.groups.indexOf(name); const n = v.rooms.filter((x: any) => x.group === name).length; return <div className={'bq-grp' + (v.curGroup === name ? ' cur' : '')} key={'g' + name}>
    <div className="bq-rl"><Field className="inp bq-gname" aria-label="Section name" value={name} onValue={() => undefined} onDone={x => { if (!renameSection(id, gk, v, x)) (document.activeElement as any)?.blur?.(); }} /><span className="tag">{n} room{n === 1 ? '' : 's'}</span>{money && <b className="bq-rt">Section Total: {formatINR(v.rooms.filter((x: any) => (x.group || '') === name).reduce((s: number, x: any) => s + roomAmt(x), 0))}</b>}</div>
    <div className="bq-acts"><button type="button" className={'btn sm' + (v.curGroup === name ? ' pri' : '')} onClick={() => sectionHere(id, gk)}>{v.curGroup === name ? '✓ New rooms go here' : '+ Room here'}</button><button type="button" className="btn sm" title="Move section up" disabled={gk === 0} onClick={() => moveSection(id, gk, -1)}>↑</button><button type="button" className="btn sm" title="Move section down" disabled={gk === v.groups.length - 1} onClick={() => moveSection(id, gk, 1)}>↓</button><button type="button" className="btn sm danger" title="Remove this heading (rooms stay)" onClick={() => deleteSection(state, id, gk, v)}>✕</button></div>
    {!n && <p className="mut sm">No rooms yet — tap <b>+ Room here</b>, then <b>+ Add Room</b>.</p>}
  </div>; };
  const sumRow = (label: string, val: string, cls = '') => <div className={'bq-sr ' + cls}><span>{label}</span><b>{money ? val : 'Hidden'}</b></div>;

  return (
    <div className={'wrap bqx' + (refPick ? ' bq-2up' : '')}>
      {refPick && <EstRef state={state} staff={staff} pick={refPick} setPick={setRefPick} close={() => setRefPick(null)} money={money} />}
      <div className="bq-main">
      <div className="ph"><div><h1 className="ttl">BOQ builder</h1><p className="pmut">Build Options A, B &amp; C together — rates adjust automatically by tier</p></div></div>
      <section className="card bq-top">
        <div className="bq-acts">
          <input className="inp" type="search" aria-label="Search estimates" placeholder="Search by client name or EST no..." value={search} onChange={e => setSearch(e.target.value)} />
          <select className="inp bq-pick" aria-label="Choose estimate" value={pickVal} onChange={e => selectEstimate(e.target.value)}>
            {search && !matched.length ? <option value={id}>No match for "{search}" (0)</option> : pickRecs.map((r, i) => <option key={r.id} value={r.id}>{(i === 0 && search ? `(${matched.length} found) ` : '') + recordLabel(state, r)}</option>)}
          </select>
          <select className="inp" aria-label="Residential or commercial rates" value={seg} disabled={!canEdit} onChange={e => setSegment(state, id, e.target.value)}><option value="residential">🏠 Residential rates</option><option value="commercial">🏢 Commercial rates</option></select>
        </div>
        <div className="bq-acts">
          <button type="button" className="btn sm pri" onClick={() => setDoc('one')}>PDF &amp; preview</button>
          <button type="button" className={'btn sm' + (refPick ? ' on' : '')} aria-pressed={Boolean(refPick)} onClick={() => { if (refPick) { setRefPick(null); return; } const d0 = defaultRef(state, id, boq); if (d0) setRefPick(d0); }}>Side by side</button>
          {!boq.isFinal && <button type="button" className="btn sm" onClick={() => setDoc('three')}>3-option comparison</button>}
          <a className="btn sm wa" href={phone ? `https://wa.me/91${phone}?text=${waMsg}` : `https://wa.me/?text=${waMsg}`} target="_blank" rel="noopener">WhatsApp</a>
          <button type="button" className="btn sm" onClick={() => setHist(true)}>Past versions <span className="tag">{revs.length}</span></button>
          {canEdit && <>
            <button type="button" className="btn sm" onClick={() => newEstimate(state)}>New estimate</button>
            <button type="button" className="btn sm" onClick={() => setRev({ label: `V${revs.length + 1}`, note: '' })}>Save version <span className="tag">{boq.currentRevision || `V${revs.length + 1}`}</span></button>
            {!boq.isFinal && <><button type="button" className="btn sm" onClick={() => duplicateEstimate(id)}>Duplicate estimate</button>
            <button type="button" className="btn sm" onClick={() => syncFromActive(id)}>Copy this option's rooms to all 3</button></>}
            <button type="button" className="btn sm danger" onClick={() => clearAllRooms(state, id)}>Clear all rooms</button>
            <button type="button" className="btn sm danger" onClick={() => deleteEstimate(state, staff, id)}>Delete estimate</button>
          </>}
        </div>
      </section>
      <fieldset className="bq-fs" disabled={!canEdit}>
        <details className="card bq-det" key={id} open={!boq.clientName}>
          <summary><span><b>{boq.clientName || 'Add client & estimate details'}</b><small className="mut"> {metaBits}</small></span>{boq.approvedVersion && boq.versions[boq.approvedVersion] && <span className="tag ok">✓ Approved: Option {boq.approvedVersion}</span>}<span className="mut sm">Edit details</span></summary>
          <div className="bq-meta">{meta('estimateNo', 'Estimate / Quote No *', 'text', 'EST-2026-041')}{meta('estimateDate', 'Estimate Date *', 'date')}{meta('validUntil', 'Valid Until Date', 'date')}{meta('clientName', 'Client Name *', 'text', 'e.g., Rajesh & Madhuri Chitale')}{meta('clientContact', 'Client Phone / Email', 'text', '9823077412')}{meta('siteAddress', 'Project / Site Address *', 'text', 'Flat, Society, Area, Pune')}</div>
        </details>
        <div className="bq-opts">{mainB && [mainB.approvedVersion && mainB.versions && mainB.versions[mainB.approvedVersion] ? mainB.approvedVersion : (mainB.activeVersion || 'A')].map(x => mainB.versions && mainB.versions[x] && <LinkCard key={'m' + x} tag={`OPTION ${x} • ${tags[x]}`} ok={mainB.approvedVersion === x} title={mainB.versions[x].title} v={mainB.versions[x]} money={money} go={() => { selectOption(cid, x); selectEstimate(cid); }} />)}
          {boq.ongoingType && ogs.filter(o => o.id !== id && ogs.findIndex(z => z.id === id) > ogs.indexOf(o)).map(o => <OgCard key={o.id} o={o} money={money} />)}
          {(boq.isFinal ? ['A'] : KEYS as unknown as string[]).map(x => { const d = sums[x].grandTotal - sums.A.grandTotal; const app = boq.approvedVersion === x; return (
          <button type="button" key={x} className={'bq-opt' + (k === x ? ' on' : '') + (app ? ' app' : '')} aria-pressed={k === x} onClick={() => k !== x && selectOption(id, x)}>
            <span className="bq-oh"><span className="tag">{boq.ongoingType === 'extra' ? 'EXTRA WORK • on top of the approved estimate' : boq.ongoingType === 'running' ? 'RUNNING ESTIMATE • add items as the site goes on' : boq.isFinal ? `FINAL ESTIMATE • from Option ${boq.fromOption || 'A'}` : `OPTION ${x} • ${tags[x]}`}</span>{app ? <span className="tag ok">✓ Approved</span> : k === x ? <small>Editing</small> : null}</span>
            <b className="bq-ot">{boq.versions[x].title}</b>
            <span className="bq-ov"><strong>{money ? formatINR(sums[x].grandTotal) : `${sums[x].itemCount} Items`}</strong><small>{boq.versions[x].rooms.length} Rooms • {sums[x].itemCount} Items • {x === 'A' ? 'Base Tier (1.0x)' : d >= 0 ? `+${formatINR(d)} vs Opt A` : `${formatINR(d)} vs Opt A`}</small></span>
          </button>); })}
          {ogs.filter(o => o.id !== id && (!boq.ongoingType || ogs.findIndex(z => z.id === id) < ogs.indexOf(o))).map(o => <OgCard key={o.id} o={o} money={money} />)}</div>
        <div className="bq-tools">
          {money && <button type="button" className={'btn sm' + (state.boqSeparateRates ? ' pri' : '')} onClick={() => toggleRateMode(state)}>{state.boqSeparateRates ? '⇄ Combined Rate' : '⇄ Mat + Lab Rates'}</button>}
          <span className="tag">{sm.itemCount} Line Item{sm.itemCount === 1 ? '' : 's'}</span>
          <button type="button" className={'btn sm' + (!boq.ratesSeparate ? ' on' : '')} role="switch" aria-checked={!boq.ratesSeparate} onClick={() => toggleRateSync(state, id)}>{!boq.ratesSeparate ? 'Sync rates A ⇄ B ⇄ C' : 'Rates separate per option'}</button>
          <button type="button" className="btn sm" title="Names, titles, scope, price % and default specs & terms for Options A, B & C" onClick={() => setTiers(true)}>⚙ Option A/B/C settings</button>
          <span className="grow" />
          {canEdit && !boq.isFinal && <button type="button" className={'btn sm' + (boq.approvedVersion === k ? '' : ' ok')} onClick={() => approve(id)}>{boq.approvedVersion === k ? `✓ Option ${k} approved` : `Approve Option ${k} for billing`}</button>}
          {canEdit && perms.canEditClients && (state.customEstimates || []).some((x: any) => x.id === id) && <button type="button" className="btn sm pri" title="Make this estimate a client project" onClick={() => setOb(true)}>Onboard as client</button>}
        </div>
        <section className="card bq-ver">
          <label className="fl"><small>Option {k} Tier Label</small><Field className="inp full b" placeholder="Option A: Essential Laminate" value={v.title || ''} onValue={x => setVerMeta(id, 'title', x)} /></label>
          <div className="bq-acts"><button type="button" className="btn sm pri" onClick={() => addRoom(id)}>+ Add Room</button><button type="button" className="btn sm" title="A heading above rooms, e.g. Ground Floor / First Floor" onClick={() => addSection(id)}>+ Section</button></div>
          <label className="fl"><small>Option {k} Scope of Work &amp; Finishes *</small><Area className="inp full" rows={2} placeholder="Describe finish tier (Laminate / PU / Veneer), hardware brand & inclusions..." value={v.scopeOfWork || ''} onValue={x => setVerMeta(id, 'scopeOfWork', x)} /></label>
          <div className="chips">{SCOPE_TAGS.map(([t, l]) => <button type="button" key={t} className="chip" onClick={() => addScopeTag(id, t)}>{l}</button>)}</div>
        </section>
        {!v.rooms.length ? <>{(v.groups || []).map(head)}<section className="card empty"><h3>No rooms or items in this estimate yet</h3><p>Click <b>“+ Add Room”</b> above to start adding rooms and line items from scratch.</p><button type="button" className="btn pri sm" onClick={() => addRoom(id)}>+ Add First Room</button></section></>
          : grpLayout(v).map(x => ('head' in x ? head(x.head) : roomCard(x.room)))}
        <section className="card bq-tot">
          <div className="bq-fees">
            <h3>{v.title || 'Option ' + k} — Financial Summary</h3>
            <p className="mut sm">Set Design Fee, Site Execution Fee (% of BOQ or fixed ₹) and GST</p>
            <div className="bq-fee"><span>Design Fee:</span><select className="inp sm" aria-label="Design fee type" value={v.designFeeType || 'pct'} onChange={e => setFee(id, 'designFeeType', e.target.value)}><option value="pct">% of BOQ</option><option value="fixed">Fixed ₹</option></select><Field className="inp num" type="number" step={0.5} min={0} aria-label="Design fee" value={v.designFeeVal ?? 0} onValue={x => setFee(id, 'designFeeVal', x)} /></div>
            <div className="bq-fee"><span>Site Execution Fee:</span><select className="inp sm" aria-label="Site execution fee type" value={v.execFeeType || 'pct'} onChange={e => setFee(id, 'execFeeType', e.target.value)}><option value="pct">% of BOQ</option><option value="fixed">Fixed ₹</option></select><Field className="inp num" type="number" step={0.5} min={0} aria-label="Site execution fee" value={v.execFeeVal ?? 0} onValue={x => setFee(id, 'execFeeVal', x)} /></div>
            <div className="bq-fee"><label className="chk"><input type="checkbox" checked={fc} onChange={e => setVerFlag(id, 'feesCombined', e.target.checked)} /> Combine both fees as one line</label>{fc && <Field className="inp" maxLength={60} aria-label="Combined fee name" placeholder="Design & Site Execution Fee" value={v.feesCombinedLabel || ''} onValue={x => setVerFlag(id, 'feesCombinedLabel', x)} />}</div>
            <div className="bq-fee"><span>Discount:</span><select className="inp sm" aria-label="Discount type" value={v.discountType === 'fixed' ? 'fixed' : 'pct'} onChange={e => setFee(id, 'discountType', e.target.value)}><option value="pct">% off</option><option value="fixed">Fixed ₹</option></select><select className="inp sm" aria-label="Discount on" value={v.discountOn === 'work' ? 'work' : 'total'} onChange={e => setFee(id, 'discountOn', e.target.value)}><option value="work">on BOQ work only</option><option value="total">on whole estimate (work + fees)</option></select><Field className="inp num" type="number" step={0.5} min={0} aria-label="Discount" value={v.discountVal ?? 0} onValue={x => setFee(id, 'discountVal', x)} /><label className="chk"><input type="checkbox" checked={v.discountShow !== false} onChange={e => setVerFlag(id, 'discountShow', e.target.checked)} /> Show on PDF</label></div>
            <div className="bq-fee"><label className="chk"><input type="checkbox" checked={Boolean(v.includeGst)} onChange={e => setVerFlag(id, 'includeGst', e.target.checked)} /> Include 18% GST <small className="mut">(9% CGST + 9% SGST)</small></label></div>
            <div className={'bq-fee' + (v.includeGst ? '' : ' dim')}><span>GST on:</span><select className="inp" aria-label="GST on" disabled={!v.includeGst} value={sm.gstBasis} onChange={e => setVerFlag(id, 'gstBasis', e.target.value === 'material' ? 'material' : 'full')}><option value="full">Full amount (material + labour + fees)</option><option value="material">Material cost only</option></select></div>
          </div>
          <div className="bq-sum">
            {sumRow('BOQ Work Sub-Total', formatINR(sm.subtotal))}
            {split && <>{sumRow('Material Total', formatINR(sm.materialTotal))}{sumRow('Labour Total', formatINR(sm.labourTotal))}</>}
            {sumRow(fc ? combinedFeeLabel(v) : 'Design Fee', formatINR(fc ? sm.designFee + sm.execFee : sm.designFee))}
            {!fc && sumRow('Site Execution Fee', formatINR(sm.execFee))}
            {sm.discount > 0 && sumRow(`${sm.discountLabel}${v.discountShow === false ? ' · hidden on PDF' : ''}`, `− ${formatINR(sm.discount)}`)}
            {sumRow('Total Before GST', formatINR(sm.taxableTotal))}
            {sumRow(sm.gstBasis === 'material' ? 'CGST (9% on material)' : 'CGST (9%)', formatINR(sm.cgst))}
            {sumRow(sm.gstBasis === 'material' ? 'SGST (9% on material)' : 'SGST (9%)', formatINR(sm.sgst))}
            <div className="bq-sr bq-grand"><span>Grand Total</span><b>{money ? formatINR(sm.grandTotal) : 'Qty Only Mode'}</b></div>
          </div>
        </section>
      </fieldset>
      <EstAppendix state={state} id={id} boq={boq} canEdit={canEdit} />
      {!canEdit && <p className="foot">You can view this estimate; your role cannot change it.</p>}
      </div>
      {ob && <EstOnboard state={state} staff={staff} id={id} boq={boq} close={() => setOb(false)} />}
      {tiers && <TierSettings state={state} boq={boq} boqId={canEdit ? id : undefined} close={() => setTiers(false)} />}
      {hist && <EstVersions id={id} boq={boq} canEdit={canEdit} onNew={() => { setHist(false); setRev({ label: `V${revs.length + 1}`, note: '' }); }} close={() => setHist(false)} />}
      {doc && <DocPreview state={state} spec={doc === 'one' ? estimateSpec(state, id, boq) : comparisonSpec(state, id, boq)} close={() => setDoc('')} />}

      {pick !== null && <Dialog title={`Add from catalog → ${(v.rooms[pick] || {}).name || ''}`} onClose={() => setPick(null)} wide>
        <p className="mut sm">Adding to: Option {k} (Auto-syncs all 3 options)</p>
        <div className="bq-acts"><input className="inp grow" type="search" aria-label="Search catalog" placeholder="Search items…" value={pickQ} onChange={e => setPickQ(e.target.value)} /><select className="inp" aria-label="Category" value={pickCat} onChange={e => setPickCat(e.target.value)}><option value="ALL">All Categories</option>{CATALOG_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></div>
        <div className="bq-cat">{pickList.map((it: any) => { const sp = tierSpecs(it, k); return <div className="bq-ci" key={it.id}>
          <span className="bq-oh"><span className="tag">{it.category || ''}</span><b>{formatINR(tierRate(state, it, k))}/{it.unit}</b></span>
          <b>{it.name}</b>{sp && <small className="mut">{sp}</small>}
          <span className="bq-oh"><small className="mut">{it.len && it.ht && it.unit === 'sq ft' ? `${it.defaultLen}×${it.defaultHt} ft` : `Qty: ${it.defaultQty} ${it.unit}`}</small><button type="button" className="btn sm pri" onClick={() => addCatalogItem(id, it.id, pick)}>+ Add</button></span>
        </div>; })}{!pickList.length && <p className="mut">No catalog items match.</p>}</div>
      </Dialog>}
      {rev && <Dialog title="Save version" onClose={() => setRev(null)}>
        <label className="fl"><small>Version label</small><input className="inp full" value={rev.label} onChange={e => setRev({ ...rev, label: e.target.value })} /></label>
        <label className="fl"><small>What changed</small><input className="inp full" placeholder="Client update" value={rev.note} onChange={e => setRev({ ...rev, note: e.target.value })} /></label>
        <p className="mut sm"><b>Current Totals:</b> Opt A: <b>{formatINR(sums.A.grandTotal)}</b> • Opt B: <b>{formatINR(sums.B.grandTotal)}</b> • Opt C: <b>{formatINR(sums.C.grandTotal)}</b></p>
        <div className="dlg-acts"><button type="button" className="btn" onClick={() => setRev(null)}>Cancel</button><button type="button" className="btn pri" onClick={() => { saveRevision(id, rev.label, rev.note, staff); setRev(null); }}>Save version</button></div>
      </Dialog>}
    </div>
  );
}

/** A card that switches to another estimate of the same client (an option of the main estimate). */
function LinkCard({ tag, ok, title, v, money, go }: { tag: string; ok?: boolean; title: string; v: any; money: boolean; go: () => void }) {
  const sm = summary(v);
  return (
    <button type="button" className="bq-opt bq-link" onClick={go} title="Open">
      <span className="bq-oh"><span className="tag">{tag}</span>{ok ? <span className="tag ok">✓ Approved</span> : <small>Open →</small>}</span>
      <b className="bq-ot">{title}</b>
      <span className="bq-ov"><strong>{money ? formatINR(sm.grandTotal) : `${sm.itemCount} Items`}</strong><small>{(v.rooms || []).length} Rooms • {sm.itemCount} Items</small></span>
    </button>
  );
}
/** The client's running estimate / extra work, shown next to Options A, B & C. */
function OgCard({ o, money }: { o: { id: string; b: any }; money: boolean }) {
  const b = o.b; const st = b.finalStatus || 'Draft';
  return <LinkCard tag={`${b.ongoingType === 'running' ? '↻ ' : '＋ '}${(ONGOING_LABEL[b.ongoingType] || 'Estimate').toUpperCase()} • ${b.estimateNo || ''}${st === 'Approved' ? '' : ' • ' + st}`} ok={st === 'Approved'} title={b.versions.A.title} v={b.versions.A} money={money} go={() => selectEstimate(o.id)} />;
}
