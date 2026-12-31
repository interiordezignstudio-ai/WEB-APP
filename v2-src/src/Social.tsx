/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import Dialog from './ui/Dialog';
import { compressImageFile } from './lib/selections';
import { fmtDay } from './lib/site';
import { toast } from './lib/save';
import { type PostDraft, SP_DOT, SP_PLATFORMS, SP_STATUSES, SP_THEMES, SP_TYPES, deletePost, monthDays, movePost, newPost, posts, savePost, spDueNow, spShort, ymd } from './lib/social';
import { Icon } from './icons';

const thisMonth = () => ymd(new Date()).slice(0, 7);
const sortTime = (a: any, b: any) => String(a.time || '99').localeCompare(String(b.time || '99'));

export default function Social({ state, staff }: { state: any; staff: any }) {
  const today = ymd(new Date());
  const [month, setMonth] = useState(thisMonth);
  const [sel, setSel] = useState(today);
  const [plat, setPlat] = useState('');
  const [form, setForm] = useState<{ id: string | null; d: PostDraft } | null>(null);
  const [drop, setDrop] = useState('');
  const vis = (x: any) => !plat || (x.platforms || []).includes(plat);
  const all = posts(state).filter(vis);
  const byDay: Record<string, any[]> = {};
  all.filter((x: any) => x.date).forEach((x: any) => { (byDay[x.date] = byDay[x.date] || []).push(x); });
  Object.values(byDay).forEach(l => l.sort(sortTime));
  const inMonth = all.filter((x: any) => x.date && x.date.startsWith(month));
  const cnt = (st: string) => inMonth.filter((x: any) => x.status === st).length;
  const ideas = all.filter((x: any) => !x.date).sort((a: any, b: any) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const upcoming = all.filter((x: any) => x.date && x.date >= today && x.status !== 'Posted').sort((a: any, b: any) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))).slice(0, 8);
  const due = spDueNow(state).filter(vis);
  const [Y, M] = month.split('-').map(Number);
  const monthName = new Date(Y, M - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const shift = (v: number) => { if (!v) { setMonth(thisMonth()); setSel(today); return; } const n = new Date(Y, M - 1 + v, 1); const m = ymd(n).slice(0, 7); setMonth(m); setSel(`${m}-01`); };
  const open = (x: any) => setForm({ id: x.id, d: JSON.parse(JSON.stringify(x)) });
  const add = (preset: Partial<PostDraft>) => setForm({ id: null, d: newPost(staff, preset) });
  const onDrop = (e: React.DragEvent, day: string) => { e.preventDefault(); setDrop(''); const id = e.dataTransfer.getData('text/plain'); if (!posts(state).some((p: any) => p.id === id)) return; movePost(id, day); setSel(day); };
  const row = (x: any, drag = false) => <PostRow key={x.id} state={state} x={x} open={() => open(x)} drag={drag} />;
  return (
    <div className="wrap socx">
      <div className="ph">
        <div><h1 className="ttl">Social calendar</h1><p className="pmut">Plan posts and reels — drag a post onto another day to move it.</p></div>
        <button type="button" className="btn pri" onClick={() => add({ date: sel })}><Icon name="plus" size={16}/>New post</button>
      </div>
      <div className="sc-bar">
        <div className="sc-nav"><button type="button" className="btn sm" aria-label="Previous month" onClick={() => shift(-1)}>‹</button><button type="button" className="btn sm" onClick={() => shift(0)}>Today</button><button type="button" className="btn sm" aria-label="Next month" onClick={() => shift(1)}>›</button></div>
        <h2 className="sc-month">{monthName}</h2>
        <div className="sc-stats"><span className="sc-stat"><b>{inMonth.length}</b> planned</span><span className="sc-stat"><b>{cnt('Scheduled')}</b> scheduled</span><span className="sc-stat"><b>{cnt('Posted')}</b> posted</span>{due.length > 0 && <span className="sc-stat due"><b>{due.length}</b> due — not posted</span>}</div>
      </div>
      <div className="chips" role="group" aria-label="Platform">
        <button type="button" className={'chip' + (!plat ? ' on' : '')} aria-pressed={!plat} onClick={() => setPlat('')}>All platforms</button>
        {SP_PLATFORMS.map(([n]) => <button type="button" key={n} className={'chip' + (plat === n ? ' on' : '')} aria-pressed={plat === n} onClick={() => setPlat(n)}>{n}</button>)}
      </div>
      <div className="sc-layout">
        <div>
          <div className="card sc-grid">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d} className="sc-dow">{d}</div>)}
            {monthDays(month).map(d => {
              const k = ymd(d); const l = byDay[k] || [];
              const cls = ['sc-day', d.getMonth() !== M - 1 ? 'out' : '', k === today ? 'today' : '', k === sel ? 'sel' : '', drop === k ? 'drop' : ''].filter(Boolean).join(' ');
              return (
                <div key={k} className={cls} data-day={k} onClick={() => setSel(k)} onDragOver={e => { e.preventDefault(); setDrop(k); }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrop(''); }} onDrop={e => onDrop(e, k)}>
                  <div className="sc-num"><button type="button" className="sc-d" aria-label={fmtDay(k)} aria-pressed={k === sel} onClick={e => { e.stopPropagation(); setSel(k); }}>{d.getDate()}</button><button type="button" className="sc-add" aria-label={`Add post on ${fmtDay(k)}`} onClick={e => { e.stopPropagation(); setSel(k); add({ date: k, status: 'Draft' }); }}>+</button></div>
                  {l.slice(0, 3).map(x => (
                    <button type="button" key={x.id} className={'sc-chip st-' + (x.status || 'Idea')} draggable onDragStart={e => { e.dataTransfer.setData('text/plain', x.id); e.dataTransfer.effectAllowed = 'move'; }} title={[x.time, x.title, (x.platforms || []).join(', '), x.status].filter(Boolean).join(' · ')} onClick={e => { e.stopPropagation(); open(x); }}>
                      {x.photo ? <img src={x.photo} alt="" /> : <i className="st-dot" />}<span>{x.time ? `${x.time} ` : ''}{x.title || x.type || 'Post'}</span>
                    </button>
                  ))}
                  {l.length > 3 && <div className="sc-more">+{l.length - 3} more</div>}
                  <div className="sc-dots">{l.slice(0, 6).map(x => <i key={x.id} style={{ background: SP_DOT[x.status] || '#A39A90' }} />)}</div>
                </div>
              );
            })}
          </div>
          <section className="card sc-sel">
            <h3>{new Date(sel + 'T00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}<button type="button" className="btn sm" onClick={() => add({ date: sel, status: 'Draft' })}><Icon name="plus" size={16}/>Post on this day</button></h3>
            {(byDay[sel] || []).length ? (byDay[sel] || []).map(x => row(x)) : <p className="mut">Nothing planned for this day.</p>}
          </section>
        </div>
        <div className="sc-side">
          {due.length > 0 && <section className="card"><h3 className="due">Due — not posted yet</h3>{due.slice(0, 6).map((x: any) => row(x))}</section>}
          <section className="card"><h3>Coming up</h3>{upcoming.length ? upcoming.map((x: any) => row(x)) : <p className="mut">Nothing scheduled ahead. Plan 2–3 posts a week to stay visible.</p>}</section>
          <section className="card"><h3>Ideas · no date<button type="button" className="btn sm" onClick={() => add({ status: 'Idea' })}><Icon name="plus" size={16}/>Idea</button></h3>
            <p className="mut sm">Drag an idea onto a day to schedule it.</p>
            {ideas.length ? ideas.map((x: any) => row(x, true)) : <p className="mut">Jot down post ideas here — site photos to share, tips, festivals.</p>}
          </section>
        </div>
      </div>
      {form && <PostForm state={state} staff={staff} f={form} close={() => setForm(null)} saved={(d: string) => { if (d) { setMonth(d.slice(0, 7)); setSel(d); } setForm(null); }} />}
    </div>
  );
}

function PostRow({ state, x, open, drag }: { state: any; x: any; open: () => void; drag: boolean }) {
  const when = x.date ? `${fmtDay(x.date)}${x.time ? ' · ' + x.time : ''}` : 'No date yet';
  const owner = x.ownerEmail && (state.staff || []).find((s: any) => s.email === x.ownerEmail);
  return (
    <button type="button" className="sc-item" onClick={open} draggable={drag || undefined} onDragStart={drag ? e => { e.dataTransfer.setData('text/plain', x.id); e.dataTransfer.effectAllowed = 'move'; } : undefined}>
      {x.photo ? <img src={x.photo} alt="" /> : <span className="sc-ph">{['Reel', 'Video', 'Short'].includes(x.type) ? '🎬' : '🖼️'}</span>}
      <span className="sc-it">
        <b>{x.title || x.type || 'Post'}</b>
        <small>{[when, x.type, x.theme].filter(Boolean).join(' · ')}</small>
        <span className="sc-meta"><span className={'tag st-' + (x.status || 'Idea')}>{x.status || 'Idea'}</span><span className="sc-pl">{(x.platforms || []).map((p: string) => <b key={p}>{spShort(p)}</b>)}</span>{owner && <small>{String(owner.name || '').split(' ')[0]}</small>}</span>
      </span>
    </button>
  );
}

export function PostForm({ state, staff, f, close, saved }: { state: any; staff: any; f: { id: string | null; d: PostDraft }; close: () => void; saved: (date: string) => void }) {
  const [id, setId] = useState(f.id);
  const [d, setD] = useState<PostDraft>(f.d);
  const set = (k: string, v: any) => setD(x => ({ ...x, [k]: v }));
  const save = (extra?: any) => { const err = savePost(id, d, staff, extra); if (err) { toast(err); return; } saved(d.date); };
  const togglePlat = (n: string) => set('platforms', d.platforms.includes(n) ? d.platforms.filter(p => p !== n) : [...d.platforms, n]);
  const copy = async () => { const txt = [d.caption, d.hashtags].filter(Boolean).join('\n\n'); try { await navigator.clipboard.writeText(txt); toast('Caption copied'); } catch { window.prompt('Copy the caption', txt); } };
  const dup = () => { const c: any = JSON.parse(JSON.stringify(d)); c.title = `${c.title} (copy)`; c.status = 'Draft'; c.link = ''; ['id', 'createdAt', 'by', 'editedBy', 'editedAt', 'postedAt', '_mt'].forEach(k => delete c[k]); setId(null); setD(c); toast('Copy — change the date and save'); };
  const photo = async (file?: File) => { if (!file) return; try { set('photo', await compressImageFile(file, 900, 0.78)); } catch { toast('Could not read that photo'); } };
  const del = () => { if (!id || !window.confirm(`Delete “${d.title}”?\n\nIt stays in Trash for 30 days.`)) return; deletePost(id, staff); close(); };
  return (
    <Dialog title={id ? 'Edit post' : d.status === 'Idea' ? 'New idea' : 'New post'} onClose={close} wide>
      <form onSubmit={e => { e.preventDefault(); save(); }}>
        <div className="fgrid">
          <label className="fl wide"><small>Title / hook *</small><input className="inp full" autoFocus={!id} value={d.title} placeholder="e.g. 3BHK Baner — kitchen before / after" onChange={e => set('title', e.target.value)} /></label>
          <label className="fl"><small>Date</small><input className="inp full" type="date" value={d.date || ''} onChange={e => set('date', e.target.value)} /></label>
          <label className="fl"><small>Time</small><input className="inp full" type="time" value={d.time || ''} onChange={e => set('time', e.target.value)} /></label>
          <fieldset className="fl wide sc-pills"><legend><small>Platforms</small></legend>{SP_PLATFORMS.map(([n]) => <label key={n} className={d.platforms.includes(n) ? 'on' : ''}><input type="checkbox" checked={d.platforms.includes(n)} onChange={() => togglePlat(n)} />{n}</label>)}</fieldset>
          <label className="fl"><small>Type</small><select className="inp full" value={d.type} onChange={e => set('type', e.target.value)}>{SP_TYPES.map(t => <option key={t}>{t}</option>)}</select></label>
          <label className="fl"><small>Status</small><select className="inp full" value={d.status} onChange={e => set('status', e.target.value)}>{SP_STATUSES.map(t => <option key={t}>{t}</option>)}</select></label>
          <label className="fl"><small>Theme</small><input className="inp full" list="sp-themes" value={d.theme || ''} placeholder="e.g. Before / after" onChange={e => set('theme', e.target.value)} /><datalist id="sp-themes">{SP_THEMES.map(t => <option key={t} value={t} />)}</datalist></label>
          <label className="fl"><small>Who posts it</small><select className="inp full" value={d.ownerEmail || ''} onChange={e => set('ownerEmail', e.target.value)}><option value="">-- Unassigned --</option>{(state.staff || []).map((s: any) => <option key={s.email} value={s.email}>{s.name}</option>)}</select></label>
          <label className="fl wide"><small className="sc-cap">Caption<button type="button" className="linkbtn" onClick={copy}>Copy caption + hashtags</button></small><textarea className="inp full" rows={4} value={d.caption || ''} placeholder="Write the caption…" onChange={e => set('caption', e.target.value)} /></label>
          <label className="fl wide"><small>Hashtags</small><input className="inp full" value={d.hashtags || ''} placeholder="#interiordesign #puneinteriors #baner #homedecor" onChange={e => set('hashtags', e.target.value)} /></label>
          <label className="fl"><small>Project (optional)</small><select className="inp full" value={d.clientId || ''} onChange={e => set('clientId', e.target.value)}><option value="">— none —</option>{(state.clients || []).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="fl"><small>Link after posting</small><input className="inp full" value={d.link || ''} placeholder="https://instagram.com/reel/…" onChange={e => set('link', e.target.value)} /></label>
          <div className="fl wide"><small>Photo / cover</small><div className="sc-photo">{d.photo && <><img src={d.photo} alt="" /><button type="button" className="btn sm" onClick={() => set('photo', '')}>Remove</button></>}<label className="btn sm">📷 {d.photo ? 'Change' : 'Add'} photo<input type="file" accept="image/*" hidden onChange={e => photo(e.target.files?.[0])} /></label></div></div>
        </div>
        <div className="dlg-acts sc-acts">
          <span>{id && <><button type="button" className="btn danger" onClick={del}>Delete</button><button type="button" className="btn" onClick={dup}>Duplicate</button></>}</span>
          <span><button type="button" className="btn" onClick={close}>Cancel</button>{id && d.status !== 'Posted' && <button type="button" className="btn pri" onClick={() => save({ status: 'Posted', postedAt: new Date().toISOString() })}>Mark posted</button>}<button type="submit" className="btn pri">Save</button></span>
        </div>
      </form>
    </Dialog>
  );
}
