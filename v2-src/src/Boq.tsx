/* eslint-disable @typescript-eslint/no-explicit-any */
import BoqConvert from './BoqConvert';
import type {LengthDraft} from './lib/boqLength';
import {RoomCosts} from './ui/Atelier';
import { Icon } from './icons';
import EstimateGrip from './ui/EstimateGrip';
import { LiveValue, MoreActions, Pocket, RoomFold, enter } from './ui/StudioMotion';
import { useLayoutEffect, useEffect, useState, useRef } from 'react';
import Dialog from './ui/Dialog';
import { staffPerms } from './lib/access';
import { formatINR } from './lib/home';
import { catalog } from './lib/catalog';
import { Field } from './QuickBoq';
import DocPreview from './DocPreview';
import EstAppendix from './EstAppendix';
import EstVersions from './EstVersions';
import {ProposalButton,ShareProposal,ScopeLock} from './Proposal';
import TierSettings from './TierSettings';
import EstOnboard from './EstOnboard';
import EstRef, { type RefPick, defaultRef } from './EstRef';
import { comparisonSpec, estimateSpec, hasProjectPdf, projectSpec } from './lib/estdoc';
import {
  BOQ_UNITS, CATALOG_CATEGORIES, KEYS, SCOPE_TAGS, addCatalogItem, addInline, addRoom, setItemFactor, needsKidMigration, runKidMigration, addScopeTag, duplicateRoom, addSection, approve, blankInline, boqSeg, boqView, catInSeg, catSeg,
  clearAllRooms, combinedFeeLabel, deleteEstimate, deleteEstimateQuestion, deleteItem, deleteRoom, deleteSection, duplicateEstimate, feesCombinedOn, grpLayout, itemMatLab, lineAmt, moveItem, moveRoom,
  moveSection, newEstimate, recordLabel, renameRoom, renameSection, roomAmt, saveRevision, sectionHere, selectEstimate, selectOption, setFee, setItemNum, setItemText, setItemUnit,
  roomShowsSplit, roomPrintsSplit, roomRateTotals, setRoomRateView, setMeta, setRoomGroup, setSegment, setVerFlag, setVerMeta, summary, syncFromActive, tierCfg, tierRate, tierSpecs, toggleLabour, toggleRateMode, toggleRateSync, type Inline,
} from './lib/boq';
import { tierPct } from './lib/catalog';
import { ONGOING_LABEL, createOngoing, ongoingOf } from './lib/estflow';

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
  const [doc, setDoc] = useState<'' | 'one' | 'three' | 'project'>('');
  const [sharing,share]=useState(false);
  const [costs,showCosts]=useState(false);
  const [hist, setHist] = useState(false);
  const [tiers, setTiers] = useState(false);
  const [askDel, setAskDel] = useState(false);
  const [ob, setOb] = useState(false);
  const [refPick, setRefPick] = useState<RefPick | null>(null);
  const { records, matched, id, boq } = boqView(state, staff, search);
  // A stand-alone estimate can be deleted; a client's own estimate stays with the client and is only cleared.
  const delWord = (state.customEstimates || []).some((x: any) => x && x.id === id) ? 'Delete' : 'Clear';
  useEffect(() => setAskDel(false), [id]);
  const lengthDraft=useRef<LengthDraft>({raw:'',unit:'m'});
  const previousPane=useRef<'details'|'rooms'|'fees'>('rooms');
  const [mobilePane,setPane]=useState<'details'|'rooms'|'fees'|'convert'>(boq?.clientName?'rooms':'details');
  useLayoutEffect(()=>{
    setPane(boq?.clientName?'rooms':'details');
    if(matchMedia('(max-width:767px)').matches)document.getElementById('page')?.scrollTo(0,0);
  },[id]);
  const showPane=(pane:typeof mobilePane)=>{
    if(pane==='convert'&&mobilePane!=='convert')previousPane.current=mobilePane;
    setPane(pane);
    if(pane==='convert'&&!matchMedia('(max-width:767px)').matches)return;
    const page=document.getElementById('page');
    if(page)page.scrollTop=0;
  };
  const converter=mobilePane==='convert'&&<BoqConvert draft={lengthDraft} standalone={!boq||!id} close={()=>setPane(previousPane.current)}/>;
  const convertButton=<button type="button" className="btn bc-launch" aria-haspopup="dialog" onClick={()=>showPane('convert')}><Icon name="length" size={17}/>Convert</button>;
  const defaultSplit = Boolean(state.boqSeparateRates && money);
  useLayoutEffect(() => {
    const fs = document.querySelector('.bq-fs');
    if (fs && !fs.closest("[data-keyboard]")) for (const node of fs.querySelectorAll('.bq-ver,.bq-room,.bq-tot')) {
      const bounds = node.getBoundingClientRect();
      if (bounds.top >= innerHeight) break;
      if (bounds.bottom > 0) enter(node);
    }
  }, [id, boq?.activeVersion]);
  // parent lines saved in the older form (children inside the parent) become a parent line + child lines, once
  const rawBoq = id ? (state.boqs || {})[id] : null;
  useEffect(() => { if (id && canEdit && needsKidMigration(rawBoq)) runKidMigration(id); }, [id, rawBoq, canEdit]);
  if (!boq || !id) return (
    <div className="wrap"><div className="ph" tabIndex={-1}><div><h1 className="ttl">BOQ builder</h1></div></div>
      <section className="card empty"><h3>No estimates yet</h3><p>Start a 3-option estimate (A, B &amp; C).</p>{canEdit && <button type="button" className="btn pri" onClick={() => newEstimate(state)}><span className="plus-icon" aria-hidden="true">+</span>New estimate</button>} {convertButton}</section>{converter}</div>
  );
  const k = boq.activeVersion; const v = boq.versions[k]; const sm = summary(v);
  // a client's running / additional-work estimates sit next to Options A, B & C (and the other way round), not as separate picks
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
  const num = (r: number, i: number, it: any, f: string, label: string, extra: any = {}) => <Field className="inp num" type="number" inputMode="decimal" step={f === 'qty' ? 0.01 : 0.1} aria-label={label} value={it[f] || 0} onValue={x => setItemNum(id, r, i, f, x)} {...extra} />;
  const inline = (r: number) => inl[r] || blankInline();
  const setInline = (r: number, f: Partial<Inline>) => setInl(prev => {
    const row = {...(prev[r] || blankInline()), ...f};
    // Keep the unsaved line consistent when switching views. Existing lines use setItemNum.
    if (f.mat !== undefined || f.lab !== undefined) {
      row.customSplit = true;
      row.rate = String(Number(((Number(row.mat) || 0) + (Number(row.lab) || 0)).toFixed(10)));
    } else if (f.rate !== undefined) {
      row.customSplit = false;
      const parts = itemMatLab({rate:row.rate});
      row.mat = String(parts.matRate);
      row.lab = String(Number(parts.labRate.toFixed(10)));
    }
    return {...prev, [r]:row};
  });
  const picks = cat.filter((c: any) => catInSeg(c, seg)).map((c: any) => catSeg(c, seg));
  const pickList = picks.filter((c: any) => (pickCat === 'ALL' || c.category === pickCat) && (!pickQ || String(c.name).toLowerCase().includes(pickQ.toLowerCase())));

  // Room records have no permanent ID. Move unsaved inline drafts alongside the displayed rooms.
  const reorderDrafts = (from:number,to:number) => setInl(previous => {
    const order:number[] = v.rooms.map((_:unknown,i:number)=>i);
    const [moved] = order.splice(from,1);
    order.splice(to,0,moved);
    const next:Record<number,Inline> = {};
    order.forEach((old,i)=>{if (previous[old]) next[i]=previous[old];});
    return next;
  });
  const visibleOptions = boq.isFinal ? ['A'] : [...KEYS];
  const displayed = (x:string) => money ? formatINR(sums[x].grandTotal) : sums[x].itemCount + (sums[x].itemCount===1?' item':' items');
  const jump = (selector:string) => {
    if(selector==='convert'){showPane('convert');return}
    const phone=matchMedia('(max-width:767px)').matches;
    const pane=selector==='.ph'?'details':selector==='.bq-tot'?'fees':'rooms';
    if(phone && pane!==mobilePane){
      showPane(pane);
      if(selector.startsWith('[data-room'))requestAnimationFrame(()=>{
        const block=document.querySelector<HTMLElement>('.bq-main '+selector);
        block?.scrollIntoView({block:'start',inline:'nearest'});block?.focus({preventScroll:true});
      });
      return;
    }
    if(phone && !selector.startsWith('[data-room')){showPane(pane);return}
    const block = document.querySelector<HTMLElement>('.bq-main '+selector);
    const page = document.getElementById('page');
    if (!block || !page) return;
    const sticky = page.querySelector<HTMLElement>('.bq-choices');
    const inset = sticky && getComputedStyle(sticky).position==='sticky' ? sticky.offsetHeight+12 : 12;
    page.scrollTop += block.getBoundingClientRect().top - page.getBoundingClientRect().top - inset;
    block.focus({preventScroll:true});
  };
  const roomJump = (compact=false) => <label className={'jump-picker'+(compact?' compact':'')}>
    <Icon name="ruler" size={16}/>{!compact && <>Jump to <Icon name="fold" size={14}/></>}
    <select aria-label="Jump to estimate section" value="" onChange={e=>e.target.value==='room-costs'?showCosts(true):jump(e.target.value)}>
      <option value="" disabled>Jump to section</option>
      <option value=".ph">Estimate &amp; client</option>
      <option value=".bq-ver">Rooms &amp; items</option>
      {v.rooms.map((room:any,r:number)=><option key={r} value={'[data-room="'+r+'"]'}>{r+1}. {room.name}</option>)}
      <option value=".bq-tot">Fees &amp; totals</option>
      <option value="convert">Convert length</option>
      {money&&<option value="room-costs">Room costs</option>}
    </select>
  </label>;
  const roomCard = (r: number) => {
    const room = v.rooms[r];
    const split = money && roomShowsSplit(room, defaultSplit);
    const printSplit = roomPrintsSplit(room);
    const parts = split ? roomRateTotals(room) : null;
    const roomLabel = room.name || 'Room ' + (r + 1);
    const toggleSplit = () => setRoomRateView(id, r, split !== defaultSplit ? 'default' : split ? 'combined' : 'split');
    const f = inline(r);
    return <section className="card bq-room" data-single={v.rooms.length===1} tabIndex={-1} key={'r' + id + '-' + r} data-room={r} style={{animationDelay:Math.min(r,4)*24+'ms'}}>
      <div className="bq-rh">
        <span className="bq-rl">
          {canEdit && <EstimateGrip id={id} rooms={v.rooms} room={r} reorderDrafts={reorderDrafts}/>}
          {canEdit && <RoomFold key={JSON.stringify([id,k,r,room.name])} name={room.name}/>}
          <button type="button" className="btn sm" title="Move room up" disabled={r === 0} onClick={() => moveRoom(id, r, -1)}>↑</button>
          <button type="button" className="btn sm" title="Move room down" disabled={r === v.rooms.length - 1} onClick={() => moveRoom(id, r, 1)}>↓</button>
          <Field className="inp bq-rname" aria-label="Room name" value={room.name} onValue={x => renameRoom(id, r, x)} />
          <span className="tag">{room.items.length} {room.items.length===1?'item':'items'}</span>
          {(v.groups || []).length > 0 && <select className="inp sm" aria-label="Section" value={room.group || ''} onChange={e => setRoomGroup(id, r, e.target.value)}><option value="">No section</option>{v.groups.map((n: string) => <option key={n} value={n}>{n}</option>)}</select>}
        </span>
        <span className="bq-rl">
          {money && <b className="bq-rt"><LiveValue value={formatINR(roomAmt(room))}/></b>}
          <button type="button" className="btn sm" onClick={() => { setPick(r); setPickQ(''); }} title="Add from catalog"><Icon name="plus" size={16}/>Add item</button>
          {canEdit && <button type="button" className="btn sm" title="Make a copy of this room with all its items" onClick={() => duplicateRoom(id, r)}>Duplicate</button>}
          <button type="button" className="btn sm danger" aria-label={`Delete ${room.name}`} onClick={() => deleteRoom(state, id, r)}>✕</button>
        </span>
      </div>
      {money && (canEdit || split) && <div className="room-rates" role="group" aria-label={roomLabel+' rates'}>
        <div className="rr-mode">
          <button type="button" role="switch" aria-label={'Split material and labour for '+roomLabel} aria-checked={split} onClick={toggleSplit}>Split material &amp; labour</button>
          {canEdit && room.rateView && <button type="button" className="rr-default" aria-label={'Use default rates view for '+roomLabel} title={defaultSplit?'Use separate rates without a PDF breakdown':'Use the combined rate'} onClick={()=>setRoomRateView(id,r,'default')}>Use default</button>}
        </div>
        {parts && <>
          <div className="rr-amounts">
            <span>Material <b><LiveValue value={formatINR(parts.material)}/></b></span>
            <span>Labour <b><LiveValue value={formatINR(parts.labour)}/></b></span>
          </div>
          <label className="rr-print"><input type="checkbox" aria-label={'Show split in PDF for '+roomLabel} checked={printSplit}
            onChange={e=>setRoomRateView(id,r,e.target.checked?'split-pdf':defaultSplit?'default':'split')}/>Show split in PDF</label>
          {parts.estimated && <small>Missing rates use the estimated 68% material and 32% labour split.</small>}
          {parts.mismatch && <small>Some rates don’t add up. Those lines keep their combined rate in the PDF.</small>}
        </>}
      </div>}
      <div className="bq-scroll"><table className={split ? "bq-table is-split" : "bq-table combined"}>
        <thead><tr><th>Order</th><th>Scope description &amp; specifications</th><th>L (ft)</th><th>H/W (ft)</th><th>Qty</th><th>Unit</th>{money && (split ? <><th>Material (₹)</th><th>Labour (₹)</th><th>Rate (₹)</th><th>Amount (₹)</th></> : <><th>Rate (₹)</th><th>Amount (₹)</th></>)}<th /></tr></thead>
        <tbody>
          {room.items.length === 0 && <tr><td colSpan={money ? (split ? 11 : 9) : 7} className="bq-empty">
            <p>Choose a catalogue item for <b>{room.name}</b> or enter a custom item below.</p>
            <div className="bq-acts">{picks.slice(0, 3).map((qp: any) => <button type="button" key={qp.id} className="btn sm" onClick={() => addCatalogItem(id, qp.id, r)}>+ {qp.name.length > 28 ? qp.name.slice(0, 26) + '…' : qp.name}{money && <> ({formatINR(tierRate(state, qp, k))})</>}</button>)}<button type="button" className="btn sm pri" onClick={() => { setPick(r); setPickQ(''); }}>Browse Full Catalog</button></div>
          </td></tr>}
          {room.items.map((it: any, i: number) => { const s = itemMatLab(it); const kid = Boolean(it.kidOf) && room.items.some((x: any) => x.id === it.kidOf); return <tr key={it.id || i} data-item={i} className={kid ? 'bq-kid' : undefined}>
            <td className="nw"><div className="bq-order">{canEdit && <EstimateGrip id={id} rooms={v.rooms} room={r} item={i}/>}<button type="button" className="btn sm" title="Move item up" disabled={i === 0} onClick={() => moveItem(id, r, i, -1)}>↑</button><button type="button" className="btn sm" title="Move item down" disabled={i === room.items.length - 1} onClick={() => moveItem(id, r, i, 1)}>↓</button></div></td>
            <td className="bq-desc">{kid ? <div className="bq-krow"><span aria-hidden="true">↳</span><Field className="inp full b" aria-label="Item title" placeholder="Scope Item Title (e.g., Queen Size Bed)" value={it.desc || ''} onValue={x => setItemText(id, r, i, 'desc', x)} /></div> : <Field className="inp full b" aria-label="Item title" placeholder="Scope Item Title (e.g., Queen Size Bed)" value={it.desc || ''} onValue={x => setItemText(id, r, i, 'desc', x)} />}
              <button type="button" className="item-more" aria-expanded="false" onClick={e=>{const b=e.currentTarget;b.setAttribute('aria-expanded',String(b.getAttribute('aria-expanded')!=='true'));}}><Icon name="fold" size={16}/>Specifications &amp; options</button>
              <div className="item-extra"><Area className="inp full bq-spec" rows={2} aria-label="Specifications" placeholder="Specifications: Ply grade, laminate/PU finish, hardware brand, headboard..." value={it.specs || ''} onValue={x => setItemText(id, r, i, 'specs', x)} />
              {canEdit&&money&&<ScopeLock id={id} r={r} i={i} it={it}/>}
              <button type="button" className={'lo-chip' + (it.labourOnly ? ' on' : '')} role="switch" aria-checked={!!it.labourOnly} onClick={() => toggleLabour(id, r, i)}>Labour only</button>
              <label className={'lo-chip fx-chip' + (Number(it.factor) > 0 ? ' on' : '')} title="Qty multiplier — e.g. paint: carpet area × 1.5">Qty ×<Field className="fx-in" type="number" inputMode="decimal" step={0.01} min={0} aria-label="Qty multiplier" placeholder="1" value={Number(it.factor) > 0 ? it.factor : ''} onValue={x => setItemFactor(id, r, i, x)} /></label></div></td>
            <td data-label="Length (ft)">{num(r, i, it, 'len' , 'Length')}</td><td data-label="H / W (ft)">{num(r, i, it, 'ht' , 'Height / width')}</td><td data-label="Quantity">{Number(it.factor) > 0 ? <><Field className="inp num b" type="number" inputMode="decimal" step={0.01} aria-label="Qty before multiplier" value={it.baseQty || 0} onValue={x => setItemNum(id, r, i, 'qty', x)} /><small className="fx-q">× {it.factor} = <b>{it.qty}</b></small></> : num(r, i, it, 'qty', 'Qty', { className: 'inp num b' })}</td>
            <td data-label="Unit"><select className="inp sm" aria-label="Unit" value={it.unit} onChange={e => setItemUnit(id, r, i, e.target.value)}>{[...new Set(BOQ_UNITS.concat([it.unit]).filter(Boolean))].map(u => <option key={u}>{u}</option>)}</select></td>
            {money && (split ? <>
              <td data-label="Material (₹)"><Field className="inp num" type="number" inputMode="decimal" aria-label="Material rate" value={s.matRate} disabled={!!it.labourOnly} onValue={x => setItemNum(id, r, i, 'materialRate', x)} /></td>
              <td data-label="Labour (₹)"><Field className="inp num" type="number" inputMode="decimal" aria-label="Labour rate" value={s.labRate} onValue={x => setItemNum(id, r, i, 'labourRate', x)} /></td>
              <td data-label="Rate (₹)">{num(r, i, it, 'rate' , 'Rate', { className: 'inp num b' })}{it.labourOnly && <small className="lo-rate">LABOUR RATE</small>}</td>
              <td className="bq-amt"><b><LiveValue value={formatINR(lineAmt(it))}/></b><small>M: {formatINR(s.matTotal)}</small><small className="ok">L: {formatINR(s.labTotal)}</small></td>
            </> : <>
              <td data-label="Rate (₹)">{num(r, i, it, 'rate' , 'Rate', { className: 'inp num b' })}{it.labourOnly && <small className="lo-rate">LABOUR RATE</small>}</td>
              <td className="bq-amt"><b><LiveValue value={formatINR(lineAmt(it))}/></b>{it.labourOnly && <small className="lo-rate">Labour only</small>}</td>
            </>)}
            <td className="bq-delete"><button type="button" className="btn sm danger" aria-label="Delete item" onClick={() => deleteItem(state, id, r, i)}>✕</button></td>
          </tr>; })}
          <tr className="bq-add">
            <td />
            <td className="bq-desc"><input className="inp full b" aria-label="New item title" placeholder="+ New item title" value={f.desc} onChange={e => setInline(r, { desc: e.target.value })} /><input className="inp full" aria-label="New item specifications" placeholder="Specifications and finish" value={f.specs} onChange={e => setInline(r, { specs: e.target.value })} /></td>
            <td data-label="Length (ft)"><input className="inp num" type="number" inputMode="decimal" step={0.1} aria-label="New item length" value={f.len} onChange={e => setInline(r, { len: e.target.value })} /></td>
            <td data-label="H / W (ft)"><input className="inp num" type="number" inputMode="decimal" step={0.1} aria-label="New item height" value={f.ht} onChange={e => setInline(r, { ht: e.target.value })} /></td>
            <td data-label="Quantity"><small className="mut">Auto</small></td>
            <td data-label="Unit"><select className="inp sm" aria-label="New item unit" value={f.unit} onChange={e => setInline(r, { unit: e.target.value })}>{BOQ_UNITS.map(u => <option key={u}>{u}</option>)}</select></td>
            {money && split && <><td data-label="Material (₹)"><input className="inp num" type="number" inputMode="decimal" aria-label="New item material rate" value={f.mat} onChange={e => setInline(r, { mat: e.target.value })} /></td><td data-label="Labour (₹)"><input className="inp num" type="number" inputMode="decimal" aria-label="New item labour rate" value={f.lab} onChange={e => setInline(r, { lab: e.target.value })} /></td></>}
            {money && <td data-label="Rate (₹)"><input className="inp num b" type="number" inputMode="decimal" aria-label="New item rate" value={f.rate} onChange={e => setInline(r, { rate: e.target.value })} /></td>}
            <td className="bq-submit"><button type="button" className="btn sm pri" onClick={() => { if (addInline(id, r, f, split)) setInl(x => { const y = { ...x }; delete y[r]; return y; }); }}><Icon name="plus" size={16}/>Add</button></td>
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
      <div className="bq-main" data-pane={mobilePane}>
        <div className="phone-estimate">
          <div className="phone-current">
            <button type="button" className="phone-name" onClick={()=>showPane('details')}>
              <small>{boq.estimateNo} · {boq.currentRevision||'V1'}</small><b>{boq.clientName||'New estimate'}</b>
            </button>
            {canEdit&&<button type="button" className="btn icon" aria-label="New estimate" onClick={()=>newEstimate(state)}><Icon name="plus" size={20}/></button>}
            <button className="btn pri" type="button" onClick={()=>setDoc('one')}><Icon name="exportfile" size={16}/>PDF</button>
          </div>
          {canEdit&&money&&mobilePane!=='convert'&&<div className="qp-phone"><ProposalButton open={()=>share(true)}/></div>}
          {money&&mobilePane==='rooms'&&<button type="button" className="phone-costs" onClick={()=>showCosts(true)}><Icon name="bars" size={16}/>Room costs</button>}
          <div className="phone-panes" role="group" aria-label="Estimate sections">
            {(['details','rooms','fees','convert'] as const).map(pane=><button type="button" key={pane} aria-pressed={mobilePane===pane} onClick={()=>showPane(pane)}>
              {pane==='details'?'Estimate':pane==='rooms'?'Rooms':pane==='fees'?<>Fees<span className="bc-fee-extra"> &amp; totals</span></>:'Convert'}
            </button>)}
          </div>
        </div>
      <div className="ph" tabIndex={-1}><div><h1 className="ttl">BOQ builder</h1><p className="pmut">{boq.clientName || 'New estimate'} · {boq.estimateNo} · {boq.currentRevision || 'V1'}</p></div>
        {!canEdit&&convertButton}
        {money&&<button type="button" className="btn cost-trigger" aria-haspopup="dialog" onClick={()=>showCosts(true)}><Icon name="bars" size={17}/>Room costs</button>}
      </div>
      {converter}
      <section className="card bq-top">
        <div className="bq-acts">
          <input className="inp" type="search" aria-label="Search estimates" placeholder="Search client or quote" value={search} onChange={e => setSearch(e.target.value)} />
          <select className="inp bq-pick" aria-label="Choose estimate" value={pickVal} onChange={e => selectEstimate(e.target.value)}>
            {search && !matched.length ? <option value={id}>No match for "{search}" (0)</option> : pickRecs.map((r, i) => <option key={r.id} value={r.id}>{(i === 0 && search ? `(${matched.length} found) ` : '') + recordLabel(state, r)}</option>)}
          </select>
          <select className="inp" aria-label="Residential or commercial rates" value={seg} disabled={!canEdit} onChange={e => setSegment(state, id, e.target.value)}><option value="residential">Residential rates</option><option value="commercial">Commercial rates</option></select>
        </div>
        <div className="bq-acts bq-commands">
          {canEdit && <>
            <button type="button" className="btn sm" onClick={() => newEstimate(state)}><span className="plus-icon" aria-hidden="true">+</span>New estimate</button>
            {cid && <button type="button" className="btn sm" title="Items the client asked for on top of the approved estimate" onClick={() => createOngoing(cid, 'extra')}><Icon name="plus" size={16}/>Additional work</button>}
            <button type="button" className="btn sm" onClick={() => setRev({ label: `V${revs.length + 1}`, note: '' })}>Save version <span className="tag">{boq.currentRevision || `V${revs.length + 1}`}</span></button>
          </>}
          <button type="button" className={'btn sm' + (refPick ? ' on' : '')} aria-pressed={Boolean(refPick)} onClick={() => { if (refPick) { setRefPick(null); return; } const d0 = defaultRef(state, id, boq); if (d0) setRefPick(d0); }}>Side by side</button>
          {!boq.isFinal && <button type="button" className="btn sm" onClick={() => setDoc('three')}>3-option comparison</button>}
          <button type="button" className="btn sm pri" onClick={() => setDoc('one')}><Icon name="exportfile" size={16}/>PDF &amp; preview</button>
          {hasProjectPdf(state, cid) && <button type="button" className="btn sm" title="Main estimate and every additional work in one PDF, with a combined total" onClick={() => setDoc('project')}>Complete project PDF</button>}
          {canEdit&&money&&<div className="qp-desktop"><ProposalButton open={()=>share(true)}/></div>}
          <MoreActions>
          <a className="btn sm wa" href={phone ? `https://wa.me/91${phone}?text=${waMsg}` : `https://wa.me/?text=${waMsg}`} target="_blank" rel="noopener">WhatsApp</a>
          <button type="button" className="btn sm" onClick={() => setHist(true)}>Past versions <span className="tag">{revs.length}</span></button>
          {canEdit && <>
            {!boq.isFinal && <><button type="button" className="btn sm" onClick={() => duplicateEstimate(id)}>Duplicate estimate</button>
            <button type="button" className="btn sm" onClick={() => syncFromActive(id)}>Copy this option's rooms to all 3</button></>}
            <button type="button" className="btn sm danger" onClick={() => clearAllRooms(state, id)}>Clear all rooms</button>
          </>}
          </MoreActions>
        </div>
        {/* On the page, not in the More menu: on iPhone a tap on a menu item went to the button under the menu. */}
        {canEdit && <div className="bq-del">
          {askDel ? <div className="bq-ask" role="group" aria-label={`${delWord} estimate?`}>
            <p>{deleteEstimateQuestion(state, id)}</p>
            <div className="bq-acts"><button type="button" className="btn sm" onClick={() => setAskDel(false)}>Cancel</button><button type="button" className="btn sm danger" onClick={() => { setAskDel(false); deleteEstimate(state, staff, id, true); }}>Yes, {delWord.toLowerCase()} estimate</button></div>
          </div> : <button type="button" className="btn sm danger" onClick={() => setAskDel(true)}>{delWord} estimate</button>}
        </div>}
      </section>
      <fieldset className="bq-fs" disabled={!canEdit}>
        <details className="card bq-det" key={id} open={!boq.clientName}>
          <summary><span><b>{boq.clientName || 'Add client & estimate details'}</b><small className="mut"> {metaBits}</small></span>{boq.approvedVersion && boq.versions[boq.approvedVersion] && <span className="tag ok">✓ Approved: Option {boq.approvedVersion}</span>}<span className="mut sm">Edit details</span></summary>
          <div className="bq-meta">{meta('estimateNo', 'Estimate / Quote No *', 'text', 'EST-2026-041')}{meta('estimateDate', 'Estimate Date *', 'date')}{meta('validUntil', 'Valid Until Date', 'date')}{meta('clientName', 'Client Name *', 'text', 'e.g., Rajesh & Madhuri Chitale')}{meta('clientContact', 'Client Phone / Email', 'text', '9823077412')}{meta('siteAddress', 'Project / Site Address *', 'text', 'Flat, Society, Area, Pune')}</div>
        </details>
        <div className="bq-opts linked">{mainB && [mainB.approvedVersion && mainB.versions && mainB.versions[mainB.approvedVersion] ? mainB.approvedVersion : (mainB.activeVersion || 'A')].map(x => mainB.versions && mainB.versions[x] && <LinkCard key={'m' + x} tag={`OPTION ${x} • ${tags[x]}`} ok={mainB.approvedVersion === x} title={mainB.versions[x].title} v={mainB.versions[x]} money={money} go={() => { selectOption(cid, x); selectEstimate(cid); }} />)}
          {boq.ongoingType && ogs.filter(o => o.id !== id && ogs.findIndex(z => z.id === id) > ogs.indexOf(o)).map(o => <OgCard key={o.id} o={o} money={money} />)}
        </div>
        <div className={'bq-opts bq-choices'+(boq.isFinal?' single-estimate':'')}>
          {canEdit && <div className="bq-waypoints">
            <span className="estimate-id">{boq.clientName || 'New estimate'}<small> · {boq.estimateNo}</small></span>
            <button type="button" onClick={()=>jump('.ph')}>Estimate</button>
            <button type="button" onClick={()=>jump('.bq-ver')}>Rooms</button>
            <button type="button" onClick={()=>jump('.bq-tot')}>Fees &amp; totals</button>
            <button type="button" className="bc-launch" aria-haspopup="dialog" onClick={()=>showPane('convert')}><Icon name="length" size={16}/>Convert</button>
            {roomJump()}
          </div>}
          {visibleOptions.map(x => { const d = sums[x].grandTotal - sums.A.grandTotal; const app = boq.approvedVersion === x; return (
          <button type="button" key={x} data-tier={x} className={'bq-opt' + (k === x ? ' on' : '') + (app ? ' app' : '')} aria-pressed={k === x} onClick={() => k !== x && selectOption(id, x)}>
            <span className="bq-oh">{!boq.isFinal && <i className="tier-mark">{x}</i>}<span className="tag">{boq.ongoingType === 'extra' ? 'ADDITIONAL WORK • on top of the approved estimate' : boq.ongoingType === 'running' ? 'RUNNING ESTIMATE • add items as the site goes on' : boq.isFinal ? `FINAL ESTIMATE • from Option ${boq.fromOption || 'A'}` : tierCfg(state,x).name}</span>{app && <span className="tag ok">✓ Approved</span>}{k === x && <small>{canEdit?'Editing':'Viewing'}</small>}</span>
            <b className="bq-ot" title={boq.versions[x].title}>{(boq.versions[x].title || '').replace(/^Option [ABC]:\s*/i,'')}{!boq.isFinal && money && !boq.ratesSeparate && x!=='A' && <span> · +{tierPct(state,x)}%</span>}</b>
            <span className="bq-ov"><strong><LiveValue value={displayed(x)}/></strong><small>{boq.versions[x].rooms.length} {boq.versions[x].rooms.length===1?'room':'rooms'} · {sums[x].itemCount} {sums[x].itemCount===1?'item':'items'} · {!money ? 'Quantities only' : x === 'A' ? 'Base tier' : d >= 0 ? `+${formatINR(d)} vs Opt A` : `${formatINR(d)} vs Opt A`}</small></span>
          </button>); })}
        </div>
        <Pocket>{visibleOptions.map(x=><button type="button" key={x} className={k===x?'on':''} aria-pressed={k===x} onClick={()=>k!==x && selectOption(id,x)}>
          <span>{boq.isFinal ? (boq.ongoingType==='extra'?'Additional work':boq.ongoingType==='running'?'Running':'Final') : x+' · '+tierCfg(state,x).name}{boq.approvedVersion===x && <span className="approved" aria-label="Approved"> ✓</span>}</span>
          <strong><LiveValue value={displayed(x)}/></strong>
        </button>)}{roomJump(true)}</Pocket>
        <div className="bq-opts linked">{ogs.filter(o => o.id !== id && (!boq.ongoingType || ogs.findIndex(z => z.id === id) < ogs.indexOf(o))).map(o => <OgCard key={o.id} o={o} money={money} />)}</div>
        <div className="bq-tools">
          {money && <button type="button" className="btn sm" role="switch" aria-checked={defaultSplit} onClick={() => toggleRateMode(state)}>Show material and labour by default</button>}
          <span className="tag">{sm.itemCount} line item{sm.itemCount === 1 ? '' : 's'}</span>
          <button type="button" className={'btn sm' + (!boq.ratesSeparate ? ' on' : '')} role="switch" aria-checked={!boq.ratesSeparate} onClick={() => toggleRateSync(state, id)}>Sync rates across options</button>
          <button type="button" className="btn sm" title="Names, titles, scope, price % and default specs & terms for Options A, B & C" onClick={() => setTiers(true)}><Icon name="tune" size={15}/>Tier settings</button>
          <span className="grow" />
          {canEdit && !boq.isFinal && <button type="button" className={'btn sm' + (boq.approvedVersion === k ? '' : ' ok')} onClick={() => approve(id)}>{boq.approvedVersion === k ? `✓ Option ${k} approved` : `Approve Option ${k} for billing`}</button>}
          {canEdit && perms.canEditClients && (state.customEstimates || []).some((x: any) => x.id === id) && <button type="button" className="btn sm pri" title="Make this estimate a client project" onClick={() => setOb(true)}>Onboard as client</button>}
        </div>
        <section className="card bq-ver" tabIndex={-1}>
          <div className="scope-head"><div><h3>Rooms &amp; items</h3>{!boq.isFinal && <small className="mut">Dimensions and quantities apply to all three options.</small>}</div>
          <div className="bq-acts">
            {canEdit && <button type="button" className="btn sm bc-launch bc-plan" onClick={()=>showPane('convert')}><Icon name="length" size={16}/>Metres to inches</button>}
            {canEdit && v.rooms.length>1 && <button type="button" className="btn sm room-fold-all" onClick={()=>{
            const close=!!document.querySelector('.bq-room .fold[aria-expanded="true"]');
            window.dispatchEvent(new CustomEvent('ids-fold-rooms',{detail:close}));
          }}>Fold / unfold all</button>}<button type="button" className="btn sm" onClick={() => addRoom(id)}><Icon name="plus" size={16}/>Add room</button><button type="button" className="btn sm" title="A heading above rooms, e.g. Ground Floor / First Floor" onClick={() => addSection(id)}><Icon name="plus" size={16}/>Section</button></div></div>
          <details className="scope-panel"><summary>Edit option {k} label, scope and finishes</summary>
          <label className="fl"><small>Option {k} Tier Label</small><Field className="inp full b" placeholder="Option A: Essential Laminate" value={v.title || ''} onValue={x => setVerMeta(id, 'title', x)} /></label>
          <label className="fl"><small>Option {k} Scope of Work &amp; Finishes *</small><Area className="inp full" rows={2} placeholder="Describe finish tier (Laminate / PU / Veneer), hardware brand & inclusions..." value={v.scopeOfWork || ''} onValue={x => setVerMeta(id, 'scopeOfWork', x)} /></label>
          <div className="chips">{SCOPE_TAGS.map(([t, l]) => <button type="button" key={t} className="chip" onClick={() => addScopeTag(id, t)}>{l}</button>)}</div>
          </details>
        </section>
        {!v.rooms.length ? <>{(v.groups || []).map(head)}<section className="card empty"><h3>No rooms or items in this estimate yet</h3><p>Add a room, then choose catalogue items or enter your own.</p><button type="button" className="btn pri sm" onClick={() => addRoom(id)}><Icon name="plus" size={16}/>Add first room</button></section></>
          : grpLayout(v).map(x => ('head' in x ? head(x.head) : roomCard(x.room)))}
        <section className="card bq-tot" tabIndex={-1}>
          <div className="bq-fees">
            <h3>{v.title || 'Option ' + k} — Financial Summary</h3>
            <p className="mut sm">{boq.isFinal ? 'Design, site execution and GST settings' : 'Fees, discount and GST apply to all three options.'}</p>
            <div className="bq-fee"><span>Design Fee:</span><select className="inp sm" aria-label="Design fee type" value={v.designFeeType || 'pct'} onChange={e => setFee(id, 'designFeeType', e.target.value)}><option value="pct">% of BOQ</option><option value="fixed">Fixed ₹</option></select><Field className="inp num" type="number" inputMode="decimal" step={0.5} min={0} aria-label="Design fee" value={v.designFeeVal ?? 0} onValue={x => setFee(id, 'designFeeVal', x)} /></div>
            <div className="bq-fee"><span>Site Execution Fee:</span><select className="inp sm" aria-label="Site execution fee type" value={v.execFeeType || 'pct'} onChange={e => setFee(id, 'execFeeType', e.target.value)}><option value="pct">% of BOQ</option><option value="fixed">Fixed ₹</option></select><Field className="inp num" type="number" inputMode="decimal" step={0.5} min={0} aria-label="Site execution fee" value={v.execFeeVal ?? 0} onValue={x => setFee(id, 'execFeeVal', x)} /></div>
            <div className="bq-fee"><label className="chk"><input type="checkbox" checked={fc} onChange={e => setVerFlag(id, 'feesCombined', e.target.checked)} /> Combine both fees as one line</label>{fc && <Field className="inp" maxLength={60} aria-label="Combined fee name" placeholder="Design & Site Execution Fee" value={v.feesCombinedLabel || ''} onValue={x => setVerFlag(id, 'feesCombinedLabel', x)} />}</div>
            <div className="bq-fee"><span>Discount:</span><select className="inp sm" aria-label="Discount type" value={v.discountType === 'fixed' ? 'fixed' : 'pct'} onChange={e => setFee(id, 'discountType', e.target.value)}><option value="pct">% off</option><option value="fixed">Fixed ₹</option></select><select className="inp sm" aria-label="Discount on" value={v.discountOn === 'work' ? 'work' : 'total'} onChange={e => setFee(id, 'discountOn', e.target.value)}><option value="work">on BOQ work only</option><option value="total">on whole estimate (work + fees)</option></select><Field className="inp num" type="number" inputMode="decimal" step={0.5} min={0} aria-label="Discount" value={v.discountVal ?? 0} onValue={x => setFee(id, 'discountVal', x)} /><label className="chk"><input type="checkbox" checked={v.discountShow !== false} onChange={e => setVerFlag(id, 'discountShow', e.target.checked)} /> Show on PDF</label></div>
            <div className="bq-fee"><label className="chk"><input type="checkbox" checked={Boolean(v.includeGst)} onChange={e => setVerFlag(id, 'includeGst', e.target.checked)} /> Include 18% GST <small className="mut">(9% CGST + 9% SGST)</small></label></div>
            <div className={'bq-fee' + (v.includeGst ? '' : ' dim')}><span>GST on:</span><select className="inp" aria-label="GST on" disabled={!v.includeGst} value={sm.gstBasis} onChange={e => setVerFlag(id, 'gstBasis', e.target.value === 'material' ? 'material' : 'full')}><option value="full">Full amount (material + labour + fees)</option><option value="material">Material cost only</option></select></div>
          </div>
          <div className="bq-sum">
            {sumRow('BOQ Work Sub-Total', formatINR(sm.subtotal))}
            {defaultSplit && <>{sumRow('Material Total', formatINR(sm.materialTotal))}{sumRow('Labour Total', formatINR(sm.labourTotal))}</>}
            {sumRow(fc ? combinedFeeLabel(v) : 'Design Fee', formatINR(fc ? sm.designFee + sm.execFee : sm.designFee))}
            {!fc && sumRow('Site Execution Fee', formatINR(sm.execFee))}
            {sm.discount > 0 && sumRow(`${sm.discountLabel}${v.discountShow === false ? ' · hidden on PDF' : ''}`, `− ${formatINR(sm.discount)}`)}
            {sumRow('Total Before GST', formatINR(sm.taxableTotal))}
            {sumRow(sm.gstBasis === 'material' ? 'CGST (9% on material)' : 'CGST (9%)', formatINR(sm.cgst))}
            {sumRow(sm.gstBasis === 'material' ? 'SGST (9% on material)' : 'SGST (9%)', formatINR(sm.sgst))}
            <div className="bq-sr bq-grand"><span>Grand Total</span><b><LiveValue value={money ? formatINR(sm.grandTotal) : 'Qty Only Mode'}/></b></div>
          </div>
        </section>
      </fieldset>
      {mobilePane==='details'&&<button type="button" className="phone-continue btn pri" onClick={()=>showPane('rooms')}>Edit rooms and items</button>}
      {mobilePane==='rooms'&&<button type="button" className="phone-continue btn" onClick={()=>showPane('fees')}>Review fees and totals</button>}
      <EstAppendix state={state} id={id} boq={boq} canEdit={canEdit} />
      {!canEdit && <p className="foot">You can view this estimate; your role cannot change it.</p>}
      </div>
      {ob && <EstOnboard state={state} staff={staff} id={id} boq={boq} close={() => setOb(false)} />}
      {sharing&&canEdit&&money&&<ShareProposal key={id} state={state} boq={boq} id={id} admin={!!perms.canManageTeam} close={()=>share(false)}/>}
      {tiers && <TierSettings state={state} boq={boq} boqId={canEdit ? id : undefined} close={() => setTiers(false)} />}
      {hist && <EstVersions id={id} boq={boq} canEdit={canEdit} onNew={() => { setHist(false); setRev({ label: `V${revs.length + 1}`, note: '' }); }} close={() => setHist(false)} />}
      {doc && <DocPreview state={state} spec={doc === 'one' ? estimateSpec(state, id, boq, money) : doc === 'project' ? projectSpec(state, cid, money) : comparisonSpec(state, id, boq, money)} close={() => setDoc('')} />}

      {money&&costs&&<RoomCosts state={state} boq={boq} options={visibleOptions} displayed={displayed} onClose={()=>showCosts(false)} onRoom={r=>{showCosts(false);requestAnimationFrame(()=>jump('[data-room="'+r+'"]'))}}/>}
      {pick !== null && <Dialog title={`Add from catalog → ${(v.rooms[pick] || {}).name || ''}`} onClose={() => setPick(null)} wide>
        <p className="mut sm">Adding to: Option {k} (Auto-syncs all 3 options)</p>
        <div className="bq-acts"><input className="inp grow" type="search" aria-label="Search catalog" placeholder="Search items…" value={pickQ} onChange={e => setPickQ(e.target.value)} /><select className="inp" aria-label="Category" value={pickCat} onChange={e => setPickCat(e.target.value)}><option value="ALL">All Categories</option>{CATALOG_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></div>
        <div className="bq-cat">{pickList.map((it: any) => { const sp = tierSpecs(it, k); return <div className="bq-ci" key={it.id}>
          <span className="bq-oh"><span className="tag">{it.category || ''}</span>{money && <b>{formatINR(tierRate(state, it, k))}/{it.unit}</b>}</span>
          <b>{it.name}</b>{sp && <small className="mut">{sp}</small>}
          <span className="bq-oh"><small className="mut">{it.len && it.ht && it.unit === 'sq ft' ? `${it.defaultLen}×${it.defaultHt} ft` : `Qty: ${it.defaultQty} ${it.unit}`}</small><button type="button" className="btn sm pri" onClick={() => addCatalogItem(id, it.id, pick)}><Icon name="plus" size={16}/>Add</button></span>
        </div>; })}{!pickList.length && <p className="mut">No catalog items match.</p>}</div>
      </Dialog>}
      {rev && <Dialog title="Save version" onClose={() => setRev(null)}>
        <label className="fl"><small>Version label</small><input className="inp full" value={rev.label} onChange={e => setRev({ ...rev, label: e.target.value })} /></label>
        <label className="fl"><small>What changed</small><input className="inp full" placeholder="Client update" value={rev.note} onChange={e => setRev({ ...rev, note: e.target.value })} /></label>
        {money && <p className="mut sm"><b>Current Totals:</b> Opt A: <b>{formatINR(sums.A.grandTotal)}</b> • Opt B: <b>{formatINR(sums.B.grandTotal)}</b> • Opt C: <b>{formatINR(sums.C.grandTotal)}</b></p>}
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
      <span className="bq-ov"><strong>{money ? formatINR(sm.grandTotal) : `${sm.itemCount} items`}</strong><small>{(v.rooms || []).length} rooms · {sm.itemCount} items</small></span>
    </button>
  );
}
/** The client's running estimate / additional work, shown next to Options A, B & C. */
function OgCard({ o, money }: { o: { id: string; b: any }; money: boolean }) {
  const b = o.b; const st = b.finalStatus || 'Draft';
  return <LinkCard tag={`${b.ongoingType === 'running' ? '↻ ' : '＋ '}${(ONGOING_LABEL[b.ongoingType] || 'Estimate').toUpperCase()} • ${b.estimateNo || ''}${st === 'Approved' ? '' : ' • ' + st}`} ok={st === 'Approved'} title={b.versions.A.title} v={b.versions.A} money={money} go={() => selectEstimate(o.id)} />;
}
