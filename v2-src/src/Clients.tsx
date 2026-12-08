/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import { Icon } from './icons';
import { scoped, staffPerms } from './lib/access';
import { formatLakhs } from './lib/home';
import {
  CLIENT_STATUSES, EXEC_STAGES, HUB_TABS, NOTE_TYPES, OWNERS, STAGE_SHORT, addClientTask, addNote, clientFinance, clientInitials,
  deleteNote, getDateOffset, normalizeClient, safeHttpUrl, setField, setStage, setStatus, takeClientHint, whatsappLink,
} from './lib/clients';
import { deleteTask, editTask, linkedToGoogle, setDone } from './lib/tasks';
import { toast } from './lib/save';
import ClientPayments from './ClientPayments';
import ClientSiteBills from './ClientSiteBills';
import ClientFiles from './ClientFiles';
import ClientSite from './ClientSite';
import ClientSelections from './ClientSelections';
import ClientEstimate from './ClientEstimate';

const CLASSIC = '../';

export default function Clients({ state, staff }: { state: any; staff: any }) {
  const perms = staffPerms(state, staff);
  const all: any[] = scoped(state, staff).clients.map((c: any) => normalizeClient(JSON.parse(JSON.stringify(c))));
  const [filter, setFilter] = useState<string>(() => (['Active', 'On Hold', 'Completed', 'All'].includes(state.hubFilter) ? state.hubFilter : 'Active'));
  const [q, setQ] = useState('');
  const [hint] = useState(() => { const h = takeClientHint(); return h && all.some(c => c.id === h.id) ? h : null; });
  const [sel, setSel] = useState<string | null>(() => (hint ? hint.id : all.some(c => c.id === state.activeClientId) ? state.activeClientId : null));
  const [tab, setTab] = useState(() => (hint ? hint.tab : 'overview'));
  const [openOnPhone, setOpenOnPhone] = useState(Boolean(hint));

  const counts: Record<string, number> = { All: all.length };
  CLIENT_STATUSES.forEach(s => { counts[s] = all.filter(c => c.status === s).length; });
  const list = all.filter(c => (filter === 'All' || c.status === filter) && (!q.trim() || [c.name, c.phone, c.address, c.scope, c.email].some(v => String(v || '').toLowerCase().includes(q.trim().toLowerCase()))));
  const active = all.find(c => c.id === sel) || list[0] || all[0];

  if (!all.length) return (
    <div className="wrap"><h1 className="ttl">Clients</h1><p className="pmut">Everything for each client in one place.</p>
      <div className="card empty"><p>No onboarded clients yet. Convert a won lead, or add a client in the studio app.</p><a className="btn pri" href={CLASSIC}>Open the studio app</a></div></div>
  );

  const pick = (id: string) => { setSel(id); setOpenOnPhone(true); setTab('overview'); };
  return (
    <div className="wrap clients">
      <div className="ph">
        <div><h1 className="ttl">Clients</h1><p className="pmut">Everything for each client in one place — details, tasks, site notes and money.</p></div>
        {perms.canEditClients && <a className="btn" href={CLASSIC}>+ Add client <Icon name="out" size={15} /></a>}
      </div>
      <div className={'hub' + (openOnPhone ? ' open' : '')}>
        <aside className="card hub-list" aria-label="Clients">
          <input className="inp full" type="search" aria-label="Search clients" placeholder="Search clients, phone, society…" value={q} onChange={e => setQ(e.target.value)} />
          <div className="chips">
            {['Active', 'On Hold', 'Completed', 'All'].map(f => <button type="button" key={f} className={'chip' + (filter === f ? ' on' : '')} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f} <b>{counts[f] || 0}</b></button>)}
          </div>
          <div className="hub-items">
            {list.length ? list.map(c => {
              const i = Math.max(0, EXEC_STAGES.indexOf(c.stage)); const pct = c.status === 'Completed' ? 100 : Math.round(((i + 0.5) / EXEC_STAGES.length) * 100);
              const fin = perms.canSeeFinance ? clientFinance(state, c) : null;
              return (
                <button type="button" key={c.id} className={'hub-item g' + (active && c.id === active.id ? ' on' : '')} aria-current={active && c.id === active.id ? 'true' : undefined} onClick={() => pick(c.id)}>
                  <span className="av" aria-hidden="true">{clientInitials(c.name)}</span>
                  <span className="rt"><b>{c.name}</b><small>{[c.scope, c.address ? String(c.address).split(',').slice(-2).join(',').trim() : ''].filter(Boolean).join(' · ')}</small>
                    <span className="prog"><span className="bar"><i style={{ width: pct + '%' }} /></span><small>{c.status === 'Completed' ? 'Completed' : STAGE_SHORT[i]}</small>{fin && fin.due > 0 ? <span className="tag late">Due {formatLakhs(fin.due)}</span> : null}</span>
                  </span>
                </button>
              );
            }) : <p className="none">{q ? 'No client matches your search.' : `No ${filter === 'All' ? '' : filter.toLowerCase() + ' '}clients.`}</p>}
          </div>
        </aside>
        {active && <Workspace key={active.id} c={active} state={state} staff={staff} perms={perms} tab={tab} setTab={setTab} back={() => setOpenOnPhone(false)} />}
      </div>
    </div>
  );
}

function Workspace({ c, state, staff, perms, tab, setTab, back }: { c: any; state: any; staff: any; perms: any; tab: string; setTab: (t: string) => void; back: () => void }) {
  const tabs = HUB_TABS.filter(([k]) => perms.canSeeFinance || (k !== 'payments' && k !== 'sitebills'));
  const stageIdx = Math.max(0, EXEC_STAGES.indexOf(c.stage));
  const tasks = (state.tasks || []).filter((t: any) => t.clientId === c.id);
  const counts: Record<string, number> = { tasks: tasks.filter((t: any) => !t.done).length, notes: c.notes.length, files: c.links.length + (c.driveUrl ? 1 : 0) };
  const ro = !perms.canEditClients;
  const drive = safeHttpUrl(c.driveUrl);
  return (
    <section className="hub-main">
      <div className="card hub-head">
        <button type="button" className="btn sm hub-back" onClick={back}>‹ All clients</button>
        <div className="hub-head-row">
          <span className="av lg" aria-hidden="true">{clientInitials(c.name)}</span>
          <div className="rt"><h2>{c.name}</h2><small>{[c.scope, c.address].filter(Boolean).join(' · ')}</small></div>
          <select className="inp" aria-label="Project status" value={c.status} disabled={ro} onChange={e => setStatus(c.id, e.target.value)}>{CLIENT_STATUSES.map(s => <option key={s}>{s}</option>)}</select>
        </div>
        <div className="hub-acts">
          {c.phone && <a className="btn sm" href={'tel:' + String(c.phone).replace(/[^\d+]/g, '')}><Icon name="phone" size={15} />Call</a>}
          {c.phone && <a className="btn sm" href={whatsappLink(c.phone)} target="_blank" rel="noopener">WhatsApp</a>}
          <button type="button" className="btn sm" onClick={() => setTab('tasks')}>+ Task</button>
          <button type="button" className="btn sm" onClick={() => setTab('notes')}>+ Site note</button>
          {drive && <a className="btn sm" href={drive} target="_blank" rel="noopener">Drive folder <Icon name="out" size={14} /></a>}
          <a className="btn sm" href={CLASSIC}>Estimate, bills, MOU… <Icon name="out" size={14} /></a>
        </div>
        <div className="stepper" aria-label="Project stage">
          {EXEC_STAGES.map((st, i) => {
            const cls = c.status === 'Completed' || i < stageIdx ? 'done' : i === stageIdx ? 'cur' : '';
            return <button type="button" key={st} className={'step ' + cls} disabled={ro} title={st} aria-current={cls === 'cur' ? 'step' : undefined} onClick={() => setStage(c.id, i)}><span className="sd">{cls === 'done' ? '✓' : i + 1}</span><span className="sl">{STAGE_SHORT[i]}</span></button>;
          })}
        </div>
      </div>
      <div className="hub-tabs chips" role="tablist">
        {tabs.map(([k, l]) => <button type="button" role="tab" key={k} aria-selected={tab === k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}{counts[k] ? <b>{counts[k]}</b> : null}</button>)}
      </div>
      {tab === 'overview' ? <Overview c={c} state={state} perms={perms} tasks={tasks} setTab={setTab} />
        : tab === 'tasks' ? <ClientTasks c={c} state={state} staff={staff} tasks={tasks} />
        : tab === 'notes' ? <Notes c={c} state={state} staff={staff} perms={perms} />
        : tab === 'payments' && perms.canSeeFinance ? <ClientPayments c={c} state={state} staff={staff} perms={perms} />
        : tab === 'estimate' ? <ClientEstimate c={c} state={state} perms={perms} />
        : tab === 'selections' ? <ClientSelections c={c} state={state} staff={staff} perms={perms} />
        : tab === 'site' ? <ClientSite c={c} state={state} staff={staff} perms={perms} />
        : tab === 'files' ? <ClientFiles c={c} state={state} staff={staff} perms={perms} />
        : tab === 'sitebills' && perms.canSeeFinance ? <ClientSiteBills c={c} state={state} staff={staff} perms={perms} />
        : <div className="card empty"><p>{(HUB_TABS.find(t => t[0] === tab) || [])[1]} moves to the new design soon. Until then, open it in the studio app — changes show here straight away.</p><a className="btn pri" href={CLASSIC}><Icon name="out" size={18} />Open in the studio app</a></div>}
    </section>
  );
}

function Field({ c, k, label, type = 'text', ro, wide, ph }: { c: any; k: string; label: string; type?: string; ro: boolean; wide?: boolean; ph?: string }) {
  const [v, setV] = useState(c[k] || '');
  useEffect(() => { setV(c[k] || ''); }, [c, k]);
  return <label className={'fl' + (wide ? ' wide' : '')}><small>{label}</small><input className="inp full" type={type} value={v} placeholder={ph} disabled={ro} onChange={e => setV(e.target.value)} onBlur={() => { if (String(v).trim() !== String(c[k] || '')) { if (!setField(c.id, k, v)) setV(c[k] || ''); } }} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} /></label>;
}

function Overview({ c, state, perms, tasks, setTab }: { c: any; state: any; perms: any; tasks: any[]; setTab: (t: string) => void }) {
  const ro = !perms.canEditClients;
  const fin = perms.canSeeFinance ? clientFinance(state, c) : null;
  const team: any[] = state.staff || [];
  const today = getDateOffset(0);
  const upcoming = tasks.filter(t => !t.done).sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate))).slice(0, 4);
  return (
    <>
      {fin && <div className="kpis">
        <div className="card kpi k1"><small>Contract value</small><b>{fin.isApproved ? formatLakhs(fin.contract) : '—'}</b><span>{fin.isApproved ? fin.verTitle : fin.boq ? `Estimate ${formatLakhs(fin.estimateValue)} · not approved` : 'No estimate yet'}</span></div>
        <div className="card kpi k4"><small>Billed</small><b>{formatLakhs(fin.billed)}</b><span>{fin.isApproved ? `${formatLakhs(fin.toBill)} left to bill` : 'Sent + paid bills'}</span></div>
        <div className="card kpi k2"><small>Received</small><b>{formatLakhs(fin.received)}</b><span>{fin.contract > 0 ? Math.round((fin.received / fin.contract) * 100) + '% of contract' : 'Paid bills'}</span></div>
        <div className="card kpi k3"><small>Payment due</small><b className={fin.due > 0 ? 'late' : ''}>{formatLakhs(fin.due)}</b><span>{fin.due > 0 ? 'Bills sent, not yet paid' : 'Nothing pending'}</span></div>
      </div>}
      <div className="cols">
        <section className="card"><h3>Project details</h3>
          <div className="fgrid">
            <Field c={c} k="name" label="Client name" ro={ro} /><Field c={c} k="phone" label="Phone" type="tel" ro={ro} />
            <Field c={c} k="email" label="Email" type="email" ro={ro} ph="client@email.com" /><Field c={c} k="scope" label="Project scope" ro={ro} />
            <Field c={c} k="address" label="Site address" ro={ro} wide />
            <Field c={c} k="startDate" label="Work start date" type="date" ro={ro} /><Field c={c} k="handoverDate" label="Target handover" type="date" ro={ro} />
          </div>
        </section>
        <div className="stack">
          <section className="card"><h3>Project team</h3>
            <div className="fgrid">{OWNERS.map(([k, label]) => (
              <label className="fl" key={k}><small>{label}</small><select className="inp full" value={c[k] || ''} disabled={ro} onChange={e => setField(c.id, k, e.target.value)}><option value="">-- Unassigned --</option>{team.map(s => <option key={s.email} value={s.email}>{s.name}</option>)}</select></label>
            ))}</div>
          </section>
          <section className="card"><h3>Next tasks <button type="button" className="btn sm g" onClick={() => setTab('tasks')}>View all</button></h3>
            {upcoming.length ? upcoming.map(t => { const late = t.dueDate && t.dueDate < today; return <div className="row" key={t.id}><span className={'dot ' + (late ? 'rose' : 'clay')} /><span className="rt"><b>{t.title}</b></span><span className={'tag' + (late ? ' late' : '')}>{t.dueDate || '—'}</span></div>; }) : <p className="none">No open tasks for this client.</p>}
          </section>
          <section className="card"><h3>Latest site notes <button type="button" className="btn sm g" onClick={() => setTab('notes')}>Add note</button></h3>
            {c.notes.length ? c.notes.slice(0, 3).map((n: any) => <div className="row top" key={n.id}><span className="tag">{n.type || 'Note'}</span><span className="rt pre">{n.text}</span><small className="pmut0">{n.date}</small></div>) : <p className="none">No notes yet — log site visits, client calls and decisions here.</p>}
          </section>
        </div>
      </div>
    </>
  );
}

function ClientTasks({ c, state, staff, tasks }: { c: any; state: any; staff: any; tasks: any[] }) {
  const team: any[] = state.staff || [];
  const blank = { title: '', assigneeEmail: c.designOwner || staff.email, dueDate: getDateOffset(1), dueTime: '' };
  const [f, setF] = useState(blank);
  const [edit, setEdit] = useState<any>(null);
  const today = getDateOffset(0);
  const sorted = tasks.slice().sort((a, b) => (Number(!!a.done) - Number(!!b.done)) || String(a.dueDate).localeCompare(String(b.dueDate)));
  const add = () => { if (!f.title.trim()) return; if (!addClientTask(c.id, f, staff)) { toast('Could not save. Please try again.'); return; } toast('Task added'); setF({ ...blank }); };
  const who = (e: string) => team.map(s => <option key={s.email} value={s.email}>{s.name}</option>).concat(e && !team.some(s => s.email === e) ? [<option key={e} value={e}>{e}</option>] : []);
  return (
    <>
      <section className="card"><h3>Add a task</h3>
        <form className="add-row wrapit" onSubmit={e => { e.preventDefault(); add(); }}>
          <input className="inp grow" required aria-label="Task" placeholder="e.g. Share 3D kitchen renders" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
          <select className="inp" aria-label="Assigned to" value={f.assigneeEmail} onChange={e => setF({ ...f, assigneeEmail: e.target.value })}>{who(f.assigneeEmail)}</select>
          <input className="inp" type="date" aria-label="Due date" value={f.dueDate} onChange={e => setF({ ...f, dueDate: e.target.value })} />
          <input className="inp" type="time" aria-label="Remind at (optional)" value={f.dueTime} onChange={e => setF({ ...f, dueTime: e.target.value })} />
          <button type="submit" className="btn pri">Add task</button>
        </form>
      </section>
      <section className="card mt"><h3>Tasks <span className="count">{tasks.filter(t => !t.done).length} open</span></h3>
        {sorted.length ? sorted.map(t => {
          const late = !t.done && t.dueDate && t.dueDate < today; const g = linkedToGoogle(t);
          if (edit && edit.id === t.id) return (
            <form className="trow edit" key={t.id} onSubmit={e => { e.preventDefault(); if (!edit.title.trim()) return; if (editTask(t.id, { title: edit.title.trim(), assigneeEmail: edit.assigneeEmail || t.assigneeEmail, dueDate: edit.dueDate || t.dueDate, dueTime: edit.dueTime || '' })) { toast('Task updated'); setEdit(null); } }}>
              <input className="inp full" aria-label="Task" autoFocus value={edit.title} onChange={e => setEdit({ ...edit, title: e.target.value })} />
              <div className="add-row wrapit">
                <select className="inp" aria-label="Assigned to" value={edit.assigneeEmail} onChange={e => setEdit({ ...edit, assigneeEmail: e.target.value })}>{who(edit.assigneeEmail)}</select>
                <input className="inp" type="date" aria-label="Due date" value={edit.dueDate} onChange={e => setEdit({ ...edit, dueDate: e.target.value })} />
                <input className="inp" type="time" aria-label="Remind at" value={edit.dueTime} onChange={e => setEdit({ ...edit, dueTime: e.target.value })} />
                <button type="submit" className="btn pri sm">Save</button><button type="button" className="btn sm" onClick={() => setEdit(null)}>Cancel</button>
              </div>
            </form>
          );
          return (
            <div className={'trow' + (t.done ? ' done' : '')} key={t.id}>
              <label className="tick" title={g ? 'Linked to Google — change it in the studio app' : undefined}><input type="checkbox" checked={!!t.done} disabled={g} onChange={e => setDone(t.id, e.target.checked)} aria-label={(t.done ? 'Mark not done: ' : 'Mark done: ') + t.title} /></label>
              <div className="rt"><b>{t.title}</b><div className="meta"><span className={'tag' + (late ? ' late' : '')}>{late ? 'Overdue · ' : 'Due '}{t.dueDate || '—'}{t.dueTime ? ' · ' + t.dueTime : ''}</span>{g && <span className="tag">Google</span>}</div></div>
              <div className="acts">
                <select className="inp sm" aria-label="Assigned to" value={t.assigneeEmail || ''} disabled={g} onChange={e => editTask(t.id, { assigneeEmail: e.target.value }) && toast('Task reassigned')}>{!t.assigneeEmail && <option value="">Unassigned</option>}{who(t.assigneeEmail)}</select>
                {!g && <button type="button" className="btn sm" onClick={() => setEdit({ id: t.id, title: t.title, assigneeEmail: t.assigneeEmail || '', dueDate: t.dueDate || '', dueTime: t.dueTime || '' })}>Edit</button>}
                {!g && <button type="button" className="btn sm icon-sm" onClick={() => deleteTask(t.id, staff)} aria-label={'Delete ' + t.title}><Icon name="close" size={16} /></button>}
              </div>
            </div>
          );
        }) : <p className="none">No tasks for this client yet.</p>}
      </section>
    </>
  );
}

function Notes({ c, state, staff, perms }: { c: any; state: any; staff: any; perms: any }) {
  const blank = { text: '', type: 'Site Visit', date: getDateOffset(0) };
  const [f, setF] = useState(blank);
  const save = () => { if (!f.text.trim()) return; if (!addNote(c.id, f, staff)) { toast('Could not save. Please try again.'); return; } toast('Note saved'); setF({ ...blank }); };
  const name = (e: string) => ((state.staff || []).find((s: any) => s.email === e) || {}).name || e || '';
  return (
    <>
      <section className="card"><h3>New site note</h3>
        <form className="col" onSubmit={e => { e.preventDefault(); save(); }}>
          <textarea className="inp full ta" rows={3} required aria-label="Note" placeholder="What happened? e.g. Client approved Option B kitchen colours; carpenter to start Monday." value={f.text} onChange={e => setF({ ...f, text: e.target.value })} />
          <div className="add-row wrapit">
            <select className="inp" aria-label="Type" value={f.type} onChange={e => setF({ ...f, type: e.target.value })}>{NOTE_TYPES.map(t => <option key={t}>{t}</option>)}</select>
            <input className="inp" type="date" aria-label="Date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} />
            <span className="sp" /><button type="submit" className="btn pri">Save note</button>
          </div>
        </form>
      </section>
      <section className="card mt"><h3>Project timeline</h3>
        {c.notes.length ? c.notes.map((n: any) => {
          const canDel = n.authorEmail === staff.email || perms.canManageTeam;
          return (
            <div className="hist note" key={n.id}>
              <div className="meta"><span className="tag">{n.type || 'Note'}</span><small>{n.date} · {name(n.authorEmail)}</small><span className="sp" />{canDel && <button type="button" className="btn sm icon-sm" onClick={() => deleteNote(c.id, n.id, staff)} aria-label="Delete note"><Icon name="close" size={15} /></button>}</div>
              <span className="pre">{n.text}</span>
            </div>
          );
        }) : <p className="none">No notes yet. Notes from site visits, calls and decisions appear here, newest first.</p>}
      </section>
    </>
  );
}
