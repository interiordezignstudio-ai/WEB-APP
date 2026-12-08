/* eslint-disable @typescript-eslint/no-explicit-any */
// Site requirements on a lead: the summary in the lead window, and the room-by-room editor — as the studio app.
import { useEffect, useRef, useState } from 'react';
import Dialog from './ui/Dialog';
import { uid } from './lib/save';
import { fmtDay } from './lib/site';
import { SR_ROOMS, sendSiteReq, srCount, srData, srHasAny, srSave, srSuggest } from './lib/sitereq';

export function SiteReqSection({ state, l, staff, name, edit }: { state: any; l: any; staff: any; name: (e: string) => string; edit: () => void }) {
  const s = l.siteReq || {}; const has = srHasAny(l);
  const rooms = (s.rooms || []).filter((r: any) => (r.items || []).some((i: any) => String(i.name || '').trim()));
  return (
    <div className="ld-sec sr-sec">
      <div className="ld-sec-h"><h3>Site requirements{has && <span className="mut"> · {srCount(s)} item{srCount(s) === 1 ? '' : 's'}{s.date ? ' · ' + fmtDay(s.date) : ''}</span>}</h3>
        <button type="button" className={'btn sm' + (has ? '' : ' pri')} onClick={edit}>{has ? 'Edit' : '+ Record at site'}</button></div>
      {has ? <>
        <div className="sr-sum">
          {rooms.map((r: any) => <div key={r.id} className="sr-sum-room"><b>{r.name || 'Room'}</b><span>{r.items.filter((i: any) => String(i.name || '').trim()).map((i: any, k: number) => <span key={i.id || k}>{k ? ', ' : ''}{i.name}{i.note ? <em> ({i.note})</em> : null}</span>)}</span></div>)}
          {s.notes && <div className="sr-sum-room"><b>Notes</b><span className="pre">{s.notes}</span></div>}
        </div>
        <div className="sr-sum-acts">
          <button type="button" className="btn sm pri" onClick={() => sendSiteReq(state, l, staff, true)}>Send PDF to client</button>
          <button type="button" className="btn sm" onClick={() => sendSiteReq(state, l, staff, false)}>Download PDF</button>
          {s.sentAt && <span className="pmut0">Sent {fmtDay(s.sentAt)} by {name(s.sentBy).split(/\s+/)[0]}</span>}
        </div>
      </> : <p className="pmut0">At the site meeting, note what the client wants in each room — TV unit in the living room, bed and wardrobe in the bedroom… — then send them a neat PDF.</p>}
    </div>
  );
}

export function SiteReqEditor({ l, staff, close }: { l: any; staff: any; close: () => void }) {
  const [s, setS] = useState<any>(() => srData(l));
  const dirty = useRef(false); const timer = useRef<number | undefined>(undefined); const latest = useRef(s);
  const flush = () => { window.clearTimeout(timer.current); if (dirty.current) { dirty.current = false; srSave(l.id, staff, latest.current); } };
  // typing saves after a short pause; adding / removing rooms and items saves at once
  const change = (n: any, now = false) => { latest.current = n; setS(n); dirty.current = true; window.clearTimeout(timer.current); if (now) flush(); else timer.current = window.setTimeout(flush, 500); };
  useEffect(() => { window.addEventListener('pagehide', flush); return () => { window.removeEventListener('pagehide', flush); flush(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const focusSoon = (sel: string) => setTimeout(() => { const el = document.querySelector<HTMLElement>(sel); if (el) { el.focus(); el.scrollIntoView({ block: 'center' }); } }, 40);
  const room = (id: string, fn: (r: any) => any, now = false) => change({ ...s, rooms: s.rooms.map((r: any) => (r.id === id ? fn({ ...r, items: (r.items || []).slice() }) : r)) }, now);
  const addRoom = (type: string) => {
    const same = s.rooms.filter((r: any) => r.type === type && type).length;
    const r = { id: uid('sr'), type: type || '', name: type ? (same ? `${type} ${same + 1}` : type) : '', items: [] };
    change({ ...s, rooms: [...s.rooms, r] }, true);
    focusSoon(type ? `[data-sr-room="${r.id}"] .chips button` : `[data-sr-room-name="${r.id}"]`);
  };
  const pick = (r: any, n: string) => {
    const i = (r.items || []).findIndex((x: any) => String(x.name || '').trim().toLowerCase() === n.toLowerCase());
    if (i >= 0 && String(r.items[i].note || '').trim() && !window.confirm(`Remove ${n}?\n\nThe notes you wrote for it will be removed too.`)) return;
    room(r.id, x => { if (i >= 0) x.items.splice(i, 1); else x.items.push({ id: uid('si'), name: n, note: '' }); return x; }, true);
  };
  const addItem = (r: any) => { const it = { id: uid('si'), name: '', note: '' }; room(r.id, x => { x.items.push(it); return x; }, true); focusSoon(`[data-sr-iname="${it.id}"]`); };
  const setItem = (r: any, id: string, k: 'name' | 'note', v: string) => room(r.id, x => { x.items = x.items.map((it: any) => (it.id === id ? { ...it, [k]: v } : it)); return x; });
  const delRoom = (r: any) => { if ((r.items || []).length && !window.confirm(`Delete ${r.name || 'this room'}?\n\nIts ${r.items.length} item${r.items.length === 1 ? '' : 's'} will be removed too.`)) return; change({ ...s, rooms: s.rooms.filter((x: any) => x.id !== r.id) }, true); };
  const done = () => { flush(); close(); };
  return (
    <Dialog title={`Site requirements · ${l.name}`} onClose={done} wide>
      <label className="fl sr-date"><small>Site meeting date</small><input type="date" className="inp" value={s.date || ''} onChange={e => change({ ...s, date: e.target.value })} /></label>
      <div className="fl"><small>Add a room</small>
        <div className="chips">{SR_ROOMS.map(([n]) => <button type="button" key={n} className="chip" onClick={() => addRoom(n)}>+ {n}</button>)}<button type="button" className="chip dash" onClick={() => addRoom('')}>+ Other room</button></div></div>
      {!s.rooms.length && <p className="sr-empty">Tap a room above, then tap the things the client wants in it — like <b>TV unit</b> in the living room or <b>Bed</b> and <b>Wardrobe</b> in a bedroom.</p>}
      {s.rooms.map((r: any) => {
        const picked = new Set((r.items || []).map((i: any) => String(i.name || '').trim().toLowerCase()));
        return (
          <section className="sr-room" key={r.id} data-sr-room={r.id}>
            <div className="sr-room-h">
              <input className="inp" aria-label="Room name" placeholder="Room name" data-sr-room-name={r.id} value={r.name} onChange={e => room(r.id, x => { x.name = e.target.value; return x; })} />
              <button type="button" className="btn sm danger" onClick={() => delRoom(r)}>Delete room</button>
            </div>
            <small className="sr-hint">Tap to add · tap again to remove</small>
            <div className="chips">{srSuggest(r).map(n => { const on = picked.has(n.toLowerCase()); return <button type="button" key={n} className={'chip' + (on ? ' on' : '')} aria-pressed={on} onClick={() => pick(r, n)}>{on ? '✓ ' : ''}{n}</button>; })}</div>
            {(r.items || []).length > 0 && <div className="sr-items">{r.items.map((it: any, i: number) => (
              <div className="sr-item" key={it.id}>
                <span className="sr-num">{i + 1}</span>
                <div className="sr-fields">
                  <input className="inp" placeholder="What is needed" aria-label="What is needed" data-sr-iname={it.id} value={it.name || ''} onChange={e => setItem(r, it.id, 'name', e.target.value)} />
                  <input className="inp" placeholder="Size, finish, colour, notes…" aria-label={`Notes for ${it.name || 'item'}`} value={it.note || ''} onChange={e => setItem(r, it.id, 'note', e.target.value)} />
                </div>
                <button type="button" className="btn icon sm" aria-label={`Delete ${it.name || 'item'}`} onClick={() => room(r.id, x => { x.items = x.items.filter((y: any) => y.id !== it.id); return x; }, true)}>✕</button>
              </div>
            ))}</div>}
            <button type="button" className="btn sm" onClick={() => addItem(r)}>+ Other item</button>
          </section>
        );
      })}
      <label className="fl wide"><small>Other notes for the client</small><textarea className="inp full ta" rows={3} placeholder="Budget, timeline, things to keep, what to check next…" value={s.notes || ''} onChange={e => change({ ...s, notes: e.target.value })} /></label>
      <div className="dlg-acts sr-foot"><span className="pmut0">Saved as you type</span><button type="button" className="btn pri" onClick={done}>Done</button></div>
    </Dialog>
  );
}
