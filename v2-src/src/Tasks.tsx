/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from 'react';
import { takeHint } from './lib/hints';
import { Icon } from './icons';
import { TaskPhone, IosBar, MorningSettings, openMorning } from './Phone';
import { iosAuto, taskToGoogle, tasksToIphone } from './lib/phone';
import { toast } from './lib/save';
import { REPEATS, WHEN, addTask, deleteTask, dueAt, editTask, fmtDay, getDateOffset, groupTasks, isAdmin, isMine, newTask, setDone, whenText, whenValue } from './lib/tasks';

const blank = { title: '', date: '', time: '', repeat: '', clientId: '', who: '', star: false, send: '' };

export default function Tasks({ state, staff, go }: { state: any; staff: any; go?: (id: string) => void }) {
  const admin = isAdmin(staff);
  const [scope, setScope] = useState<'mine' | 'all'>('mine');
  const [when, setWhen] = useState('today6');
  const [draft, setDraft] = useState(blank);
  const [editId, setEditId] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [phone, setPhone] = useState<any>(null);
  const goBackup = () => { if (go) { go('backup'); setTimeout(() => document.getElementById('ios-rem-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250); } };
  const titleRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (takeHint('newTask')) titleRef.current?.focus(); }, []); // "New task" from search

  const tasks: any[] = Array.isArray(state.tasks) ? state.tasks : [];
  const all = tasks.filter(t => (scope === 'all' && admin) || isMine(t, staff));
  const { groups, done } = groupTasks(all);
  const clients: any[] = state.clients || [];
  const team: any[] = state.staff || [];
  const set = (k: keyof typeof blank, v: any) => setDraft(d => ({ ...d, [k]: v }));

  const today = getDateOffset(0);
  const wv = whenValue(when) || [draft.date || today, draft.time || '10:00'];

  const add = () => {
    const title = draft.title.trim();
    if (!title) { toast('Type what you need to remember'); titleRef.current?.focus(); return; }
    const [date, time] = when === 'pick' ? [draft.date || today, draft.time || '10:00'] : (whenValue(when) || ['', '']);
    const t = newTask({ ...draft, title, date, time, who: draft.who || staff.email }, staff);
    if (!addTask(t)) { toast('Could not save. Please try again.'); return; }
    const send = draft.send || (iosAuto() ? 'ios' : ''); // "Also remind me on my phone" stays as chosen (as the studio app)
    setDraft({ ...blank, send });
    toast(`Added${t.dueDate ? ` · reminder ${t.dueDate === today ? 'today' : fmtDay(t.dueDate)}${t.dueTime ? ' ' + t.dueTime : ''}` : ''}`);
    titleRef.current?.focus();
    if (send === 'ios' && t.dueDate) setTimeout(() => tasksToIphone(state, [t]), 200);
    if (send === 'google' && t.dueDate) setTimeout(() => taskToGoogle(state, t).then(ok => { if (!ok) goBackup(); }), 200);
  };

  return (
    <div className="wrap tasks">
      <div className="ph">
        <div><h1 className="ttl">Tasks & reminders</h1>
          <p className="pmut">Everything you have to remember — with a time, repeat and a reminder on your phone.</p></div>
        <span className="ph-acts"><button type="button" className="btn" onClick={openMorning}><Icon name="social" size={16}/> Today's summary</button></span>
      </div>

      <section className="card add" aria-label="Add a task">
        <form className="add-row" onSubmit={e => { e.preventDefault(); add(); }}>
          <label className="sr" htmlFor="t-title">New task</label>
          <input id="t-title" ref={titleRef} className="inp grow" placeholder="Add a task or reminder" autoComplete="off"
            value={draft.title} onChange={e => set('title', e.target.value)} />
          <button type="submit" className="btn pri">Add</button>
        </form>
        <div className="chips" role="group" aria-label="When">
          {WHEN.map(([k, l]) => <button type="button" key={k} className={'chip' + (when === k ? ' on' : '')} aria-pressed={when === k} onClick={() => setWhen(k)}>{l}</button>)}
        </div>
        <div className="add-row wrapit">
          {when === 'pick' ? (
            <>
              <input type="date" className="inp" aria-label="Date" value={draft.date || today} onChange={e => set('date', e.target.value)} />
              <input type="time" className="inp" aria-label="Time" value={draft.time || '10:00'} onChange={e => set('time', e.target.value)} />
            </>
          ) : <span className="hint">{wv[0] ? `Reminder: ${wv[0] === today ? 'today' : fmtDay(wv[0])} ${wv[1]}` : 'No reminder'}</span>}
          <select className="inp" aria-label="Repeat" value={draft.repeat} onChange={e => set('repeat', e.target.value)}>{REPEATS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <select className="inp" aria-label="Client" value={draft.clientId} onChange={e => set('clientId', e.target.value)}><option value="">No client</option>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select className="inp" aria-label="For" value={draft.who || staff.email} onChange={e => set('who', e.target.value)}>{team.map(s => <option key={s.email} value={s.email}>{s.name}</option>)}</select>
          <button type="button" className={'chip star' + (draft.star ? ' on' : '')} aria-pressed={draft.star} onClick={() => set('star', !draft.star)}>{draft.star ? '★' : '☆'} Important</button>
          <select className="inp" aria-label="Also remind me on my phone" title="Also remind me on my phone" value={draft.send} onChange={e => set('send', e.target.value)}><option value="">App reminder only</option><option value="ios">+ iPhone Reminders</option><option value="google">+ Google Tasks</option></select>
        </div>
      </section>
      <IosBar state={state} staff={staff} />

      {admin && (
        <div className="chips scope" role="group" aria-label="Whose tasks">
          <button type="button" className={'chip' + (scope === 'mine' ? ' on' : '')} aria-pressed={scope === 'mine'} onClick={() => setScope('mine')}>My tasks</button>
          <button type="button" className={'chip' + (scope === 'all' ? ' on' : '')} aria-pressed={scope === 'all'} onClick={() => setScope('all')}>Everyone's</button>
        </div>
      )}

      <section className="card list" aria-label="Tasks">
        {groups.length ? groups.map(([h, list, late]) => (
          <div className="grp" key={h}>
            <h3 className={late ? 'late' : ''}>{h === 'Important' ? '★ ' : ''}{h} <span className="count">{list.length}</span></h3>
            {list.map(t => editId === t.id
              ? <EditRow key={t.id} t={t} clients={clients} team={team} close={() => setEditId(null)} />
              : <TaskRow key={t.id} t={t} state={state} showWho={scope === 'all'} onEdit={() => setEditId(t.id)} onPhone={() => setPhone(t)} me={staff} />)}
          </div>
        )) : <p className="none">Nothing to remember right now. Add your first task above.</p>}
        {done.length > 0 && (
          <div className="grp">
            <h3><button type="button" className="btn sm" aria-expanded={showDone} onClick={() => setShowDone(v => !v)}>{showDone ? '▾' : '▸'} Done <span className="count">{done.length}</span></button></h3>
            {showDone && done.map(t => <TaskRow key={t.id} t={t} state={state} showWho={scope === 'all'} onEdit={() => setEditId(t.id)} onPhone={() => setPhone(t)} me={staff} />)}
          </div>
        )}
      </section>

      <MorningSettings />
      <p className="foot">The app pops up a reminder at the time (and a phone notification if “Notifications on this device” is on). For alerts when the app is closed, use the phone button on a task — iPhone Reminders or Google Tasks.</p>
      {phone && <TaskPhone state={state} t={phone} close={() => setPhone(null)} goBackup={goBackup} />}
    </div>
  );
}

function TaskRow({ t, state, showWho, onEdit, onPhone, me }: { t: any; state: any; showWho: boolean; onEdit: () => void; onPhone: () => void; me: any }) {
  const d = dueAt(t); const late = !t.done && !!d && d.getTime() < Date.now();
  const client = t.clientId ? (state.clients || []).find((c: any) => c.id === t.clientId) : null;
  const who = (state.staff || []).find((s: any) => s.email === t.assigneeEmail);
  const rep = t.repeat ? (REPEATS.find(r => r[0] === t.repeat) || [])[1] : '';
  const snooze = (by: string) => { const v = whenValue(by)!; if (editTask(t.id, { dueDate: v[0], dueTime: v[1] })) toast(`Reminder moved to ${v[0] === getDateOffset(0) ? 'today' : fmtDay(v[0])} ${v[1]}`); };

  return (
    <div className={'trow' + (t.done ? ' done' : '')}>
      <label className="tick">
        <input type="checkbox" checked={!!t.done} onChange={e => setDone(t.id, e.target.checked)} aria-label={(t.done ? 'Mark not done: ' : 'Mark done: ') + t.title} />
      </label>
      <div className="rt">
        <b>{t.star ? '★ ' : ''}{t.title}</b>
        <div className="meta">
          <span className={'tag' + (late ? ' late' : t.dueDate === getDateOffset(0) ? ' today' : '')}>{late ? 'Overdue · ' : ''}{whenText(t)}</span>
          {rep && <span className="tag">↻ {rep}</span>}
          {client && <span className="tag">{client.name}</span>}
          {(showWho || t.assigneeEmail !== me.email) && who && <span className="tag">{who.name}</span>}
          {t.gtaskId ? <span className="tag" title="In Google Tasks">✅ Google</span> : t.gcalId ? <span className="tag" title="On Google Calendar">🗓️</span> : null}
          {t.phoneAt && !t.gcalId && !t.gtaskId ? <span className="tag" title="Sent to phone"><Icon name="phone" size={13}/></span> : null}
        </div>
      </div>
      <div className="acts">
        {t.done ? <button type="button" className="btn sm icon-sm" onClick={() => deleteTask(t.id, me)} aria-label={'Delete ' + t.title}><Icon name="close" size={16} /></button>
          : <>
            <button type="button" className={'btn sm icon-sm' + (t.star ? ' on' : '')} aria-pressed={!!t.star} onClick={() => editTask(t.id, { star: !t.star })} aria-label="Important" title="Important">{t.star ? '★' : '☆'}</button>
            <button type="button" className="btn sm" onClick={() => snooze('hour')} title="Remind me in 1 hour">+1 h</button>
            <button type="button" className="btn sm" onClick={() => snooze('tomorrow')} title="Move to tomorrow 10 am">Tomorrow</button>
            <button type="button" className="btn sm" onClick={onPhone} title="Remind on my phone" aria-label={'Remind on my phone: ' + t.title}><Icon name="phone" size={16}/></button>
            <button type="button" className="btn sm" onClick={onEdit}>Edit</button>
            <button type="button" className="btn sm icon-sm" onClick={() => deleteTask(t.id, me)} aria-label={'Delete ' + t.title} title="Delete"><Icon name="close" size={16} /></button>
          </>}
      </div>
    </div>
  );
}

function EditRow({ t, clients, team, close }: { t: any; clients: any[]; team: any[]; close: () => void }) {
  const [f, setF] = useState({ title: t.title || '', dueDate: t.dueDate || '', dueTime: t.dueTime || '', repeat: t.repeat || '', clientId: t.clientId || '', assigneeEmail: t.assigneeEmail || '' });
  const set = (k: keyof typeof f, v: string) => setF(x => ({ ...x, [k]: v }));
  const save = () => {
    const title = f.title.trim(); if (!title) return;
    if (editTask(t.id, { ...f, title })) { toast('Saved'); close(); } else toast('Could not save. Please try again.');
  };
  return (
    <form className="trow edit" onSubmit={e => { e.preventDefault(); save(); }} onKeyDown={e => { if (e.key === 'Escape') close(); }}>
      <input className="inp grow full" aria-label="Task" value={f.title} autoFocus onChange={e => set('title', e.target.value)} />
      <div className="add-row wrapit">
        <input type="date" className="inp" aria-label="Date" value={f.dueDate} onChange={e => set('dueDate', e.target.value)} />
        <input type="time" className="inp" aria-label="Time" value={f.dueTime} onChange={e => set('dueTime', e.target.value)} />
        <select className="inp" aria-label="Repeat" value={f.repeat} onChange={e => set('repeat', e.target.value)}>{REPEATS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className="inp" aria-label="Client" value={f.clientId} onChange={e => set('clientId', e.target.value)}><option value="">No client</option>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className="inp" aria-label="For" value={f.assigneeEmail} onChange={e => set('assigneeEmail', e.target.value)}>{team.map(s => <option key={s.email} value={s.email}>{s.name}</option>)}</select>
        <button type="submit" className="btn pri sm">Save</button>
        <button type="button" className="btn sm" onClick={close}>Cancel</button>
      </div>
    </form>
  );
}
