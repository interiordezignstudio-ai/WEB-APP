/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import { Icon } from './icons';
import { scoped, staffPerms } from './lib/access';
import { MouButton } from './Mou';
import { fmtDay } from './lib/site';
import { deleteClient, deleteClientQuestion, keepAuto, keepForever, keepMore, keepState } from './lib/trash';
import { formatLakhs } from './lib/home';
import {
  CLIENT_STATUSES, EXEC_STAGES, HUB_TABS, NOTE_TYPES, OWNERS, STAGE_SHORT, addClientTask, addNote, clientFinance, clientInitials,
  NEW_CLIENT_OWNERS, addClient, deleteNote, getDateOffset, normalizeClient, safeHttpUrl, setField, setStage, setStatus, takeClientHint,
} from './lib/clients';
import { deleteTask, editTask, setDone } from './lib/tasks';
import { TaskPhone } from './Phone';
import { toast } from './lib/save';
import ClientPayments from './ClientPayments';
import ClientSiteBills from './ClientSiteBills';
import ClientFiles from './ClientFiles';
import ClientSite from './ClientSite';
import ClientFurniture from './ClientFurniture';
import ClientSelections from './ClientSelections';
import ClientEstimate from './ClientEstimate';
import Dialog from './ui/Dialog';
import WaSend from './WaSend';
import { OnboardCard } from './Onboard';
import { ArchiveDialog, ImportProject } from './Archive';


export default function Clients({ state, staff, go }: { state: any; staff: any; go?: (r: string) => void }) {
  const perms = staffPerms(state, staff);
  const all: any[] = scoped(state, staff).clients.map((c: any) => normalizeClient(JSON.parse(JSON.stringify(c))));
  const [filter, setFilter] = useState<string>(() => (['Active', 'On Hold', 'Completed', 'All'].includes(state.hubFilter) ? state.hubFilter : 'Active'));
  const [q, setQ] = useState('');
  const [hint] = useState(() => { const h = takeClientHint(); return h && all.some(c => c.id === h.id) ? h : null; });
  const [sel, setSel] = useState<string | null>(() => (hint ? hint.id : all.some(c => c.id === state.activeClientId) ? state.activeClientId : null));
  const [tab, setTab] = useState(() => (hint ? hint.tab : 'overview'));
  const [openOnPhone, setOpenOnPhone] = useState(Boolean(hint));
  const [adding, setAdding] = useState(false);
  const addDlg = adding && <AddClient state={state} onClose={() => setAdding(false)} onAdded={id => { setAdding(false); setFilter('Active'); setQ(''); setSel(id); setTab('overview'); setOpenOnPhone(true); }} />;

  const counts: Record<string, number> = { All: all.length };
  CLIENT_STATUSES.forEach(s => { counts[s] = all.filter(c => c.status === s).length; });
  const list = all.filter(c => (filter === 'All' || c.status === filter) && (!q.trim() || [c.name, c.phone, c.address, c.scope, c.email].some(v => String(v || '').toLowerCase().includes(q.trim().toLowerCase()))));
  const active = all.find(c => c.id === sel) || list[0] || all[0];

  const imported = (id: string) => { setFilter('All'); setQ(''); setSel(id); setOpenOnPhone(true); setTab('overview'); };
  if (!all.length) return (
    <div className="wrap"><h1 className="ttl">Clients</h1><p className="pmut">Everything for each client in one place.</p>
      <div className="card empty"><p>No onboarded clients yet. Convert a won lead, or add a client here.</p><div className="h-acts"><ImportProject done={imported} />{perms.canEditClients && <button type="button" className="btn pri" onClick={() => setAdding(true)}><Icon name="plus" size={16}/>Add client</button>}</div></div>{addDlg}</div>
  );

  const pick = (id: string) => { setSel(id); setOpenOnPhone(true); setTab('overview'); };
  return (
    <div className="wrap clients">
      <div className="ph">
        <div><h1 className="ttl">Clients</h1><p className="pmut">Track project stages, tasks and site activity.</p></div>
        <div className="h-acts"><ImportProject done={imported} />{perms.canEditClients && <button type="button" className="btn pri" onClick={() => setAdding(true)}><Icon name="plus" size={16}/>Add client</button>}</div>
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
        {active && <Workspace key={active.id} c={active} state={state} staff={staff} perms={perms} tab={tab} setTab={setTab} back={() => setOpenOnPhone(false)} go={go} />}
      </div>
      {addDlg}
    </div>
  );
}

function AddClient({ state, onClose, onAdded }: { state: any; onClose: () => void; onAdded: (id: string) => void }) {
  const [f, setF] = useState<Record<string, string>>(() => {
    const has = (e: string) => (state.staff || []).some((s: any) => String(s.email || '').toLowerCase() === e);
    const o: Record<string, string> = { name: '', phone: '', address: '', email: '', scope: '3BHK Turnkey Interior', driveUrl: '' };
    NEW_CLIENT_OWNERS.forEach(([k, , def]) => { o[k] = has(def) ? (state.staff.find((s: any) => String(s.email || '').toLowerCase() === def).email) : ''; });
    return o;
  });
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const submit = (e: React.FormEvent) => { e.preventDefault(); const id = addClient(f); if (!id) { toast('Could not save. Please try again.'); return; } onAdded(id); };
  return (
    <Dialog title="Add onboarded client" onClose={onClose} wide>
      <form className="fgrid" onSubmit={submit}>
        <label className="fl"><small>Client name *</small><input className="inp full" required placeholder="e.g., Meera & Aditya Joshi" value={f.name} onChange={set('name')} /></label>
        <label className="fl"><small>Phone *</small><input className="inp full" type="tel" required placeholder="9850011223" value={f.phone} onChange={set('phone')} /></label>
        <label className="fl wide"><small>Site address / society *</small><input className="inp full" required placeholder="Panchshil Towers, Baner, Pune" value={f.address} onChange={set('address')} /></label>
        <label className="fl"><small>Client email</small><input className="inp full" type="email" placeholder="client@email.com" value={f.email} onChange={set('email')} /></label>
        <label className="fl"><small>Project scope</small><input className="inp full" value={f.scope} onChange={set('scope')} /></label>
        <label className="fl wide"><small>Google Drive folder link</small><input className="inp full" type="url" placeholder="https://drive.google.com/drive/folders/..." value={f.driveUrl} onChange={set('driveUrl')} /></label>
        {NEW_CLIENT_OWNERS.map(([k, l]) => <label key={k} className="fl"><small>{l}</small><select className="inp full" value={f[k]} onChange={set(k)}><option value="">-- Unassigned --</option>{(state.staff || []).map((s: any) => <option key={s.id || s.email} value={s.email}>{s.name} ({s.email})</option>)}</select></label>)}
        <div className="dlg-acts" style={{ gridColumn: "1 / -1" }}><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="submit" className="btn pri">Create client</button></div>
      </form>
    </Dialog>
  );
}

function Workspace({ c, state, staff, perms, tab, setTab, back, go }: { c: any; state: any; staff: any; perms: any; tab: string; setTab: (t: string) => void; back: () => void; go?: (r: string) => void }) {
  const [showTools,setTools]=useState(false);
  const tabs = HUB_TABS.filter(([k]) => perms.canSeeFinance || (k !== 'payments' && k !== 'sitebills'));
  const stageIdx = Math.max(0, EXEC_STAGES.indexOf(c.stage));
  const tasks = (state.tasks || []).filter((t: any) => t.clientId === c.id);
  const [wa, setWa] = useState(false);
  const [arc, setArc] = useState(false);
  const counts: Record<string, number> = { furniture:c.furnitureList?.length||0, tasks: tasks.filter((t: any) => !t.done).length, notes: c.notes.length, files: c.links.length + (c.driveUrl ? 1 : 0) };
  const ro = !perms.canEditClients;
  const drive = safeHttpUrl(c.driveUrl);
  return (
    <section className="hub-main">
      <div className="card hub-head">
        <button type="button" className="btn sm hub-back" onClick={back}>‹ All clients</button>
        <div className="hub-head-row">
          <span className="av lg" aria-hidden="true">{clientInitials(c.name)}</span>
          <div className="rt"><h2>{c.name}</h2><small>{[c.scope, c.address].filter(Boolean).join(' · ')}</small></div>
          <select className="inp" aria-label="Project status" value={c.status} disabled={ro} onChange={e => {
            const st = e.target.value;
            if (setStatus(c.id, st) && st === 'Completed' && perms.canSeeFinance) setTimeout(() => { if (window.confirm(`${c.name} is completed 🎉\n\nDownload the project archive now? One ZIP with every estimate, PO, bill and payment statement as PDF, an Excel workbook, all photos, and a master file you can import back into the app any time.`)) setArc(true); }, 350);
          }}>{CLIENT_STATUSES.map(s => <option key={s}>{s}</option>)}</select>
        </div>
        <div className="hub-acts" data-open={showTools}>
          <button type="button" className="btn client-tools" aria-expanded={showTools} onClick={()=>setTools(!showTools)}><Icon name={showTools?'close':'more'} size={17}/>{showTools?'Close':'More'}</button>
          {c.phone && <a className="btn sm" href={'tel:' + String(c.phone).replace(/[^\d+]/g, '')}><Icon name="phone" size={15} />Call</a>}
          {c.phone && <button type="button" className="btn sm" onClick={() => setWa(true)}>WhatsApp</button>}
          <button type="button" className="btn sm quick-task" onClick={() => setTab('tasks')}><Icon name="plus" size={16}/>Task</button>
          <button type="button" className="btn sm" onClick={() => setTab('notes')}><Icon name="plus" size={16}/>Site note</button>
          {drive && <a className="btn sm" href={drive} target="_blank" rel="noopener">Drive folder <Icon name="out" size={14} /></a>}
          <MouButton c={c} state={state} staff={staff} perms={perms} goBackup={() => { if (go) { go('backup'); setTimeout(() => document.getElementById('esign-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250); } }} />
          <button type="button" className="btn sm" onClick={() => setTab('estimate')}>Estimate</button>
          {perms.canSeeFinance && <button type="button" className="btn sm" onClick={() => setArc(true)} title="ZIP with every PDF, an Excel workbook, photos and a master file">Project archive</button>}
          {perms.canEditClients && <button type="button" className="btn sm danger hub-del" onClick={() => { if (window.confirm(deleteClientQuestion(state, c)) && deleteClient(c.id, staff)) back(); }}>Delete client</button>}
        </div>
        <KeepBanner c={c} can={Boolean(perms.canEditClients)} />
        {arc && <ArchiveDialog clientId={c.id} name={c.name} perms={perms} close={() => setArc(false)} />}
        <div className="stepper" aria-label="Project stage">
          {EXEC_STAGES.map((st, i) => {
            const cls = c.status === 'Completed' || i < stageIdx ? 'done' : i === stageIdx ? 'cur' : '';
            return <button type="button" key={st} className={'step ' + cls} disabled={ro} title={st} aria-current={cls === 'cur' ? 'step' : undefined} onClick={() => setStage(c.id, i)}><span className="sd">{cls === 'done' ? '✓' : i + 1}</span><span className="sl">{STAGE_SHORT[i]}</span></button>;
          })}
        </div>
      </div>
      <div className="hub-tabs chips" role="tablist">
        {tabs.map(([k, l]) => <button type="button" role="tab" key={k} aria-label={k==='furniture'?l:undefined} aria-selected={tab === k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}{counts[k] ? <b>{counts[k]}</b> : null}</button>)}
      </div>
      {tab === 'overview' ? <Overview c={c} state={state} staff={staff} perms={perms} tasks={tasks} setTab={setTab} />
        : tab === 'tasks' ? <ClientTasks c={c} state={state} staff={staff} tasks={tasks} />
        : tab === 'notes' ? <Notes c={c} state={state} staff={staff} perms={perms} />
        : tab === 'payments' && perms.canSeeFinance ? <ClientPayments c={c} state={state} staff={staff} perms={perms} />
        : tab === 'furniture' ? <ClientFurniture c={c} state={state} perms={perms} />
        : tab === 'estimate' ? <ClientEstimate c={c} state={state} perms={perms} />
        : tab === 'selections' ? <ClientSelections c={c} state={state} staff={staff} perms={perms} />
        : tab === 'site' ? <ClientSite c={c} state={state} staff={staff} perms={perms} />
        : tab === 'files' ? <ClientFiles c={c} state={state} staff={staff} perms={perms} />
        : tab === 'sitebills' && perms.canSeeFinance ? <ClientSiteBills c={c} state={state} staff={staff} perms={perms} />
        : <div className="card empty"><p>{(HUB_TABS.find(t => t[0] === tab) || [])[1]} is not available for your role.</p></div>}
      {wa && <WaSend state={state} staff={staff} ctx={{ kind: 'client', id: c.id }} close={() => setWa(false)} />}
    </section>
  );
}

function Field({ c, k, label, type = 'text', ro, wide, ph }: { c: any; k: string; label: string; type?: string; ro: boolean; wide?: boolean; ph?: string }) {
  const [v, setV] = useState(c[k] || '');
  // reload only when this field's saved value changes, not on every save elsewhere (that wiped text being typed)
  useEffect(() => { setV(c[k] || ''); }, [c[k], k]);
  return <label className={'fl' + (wide ? ' wide' : '')}><small>{label}</small><input className="inp full" type={type} value={v} placeholder={ph} disabled={ro} onChange={e => setV(e.target.value)} onBlur={() => { if (String(v).trim() !== String(c[k] || '')) { if (!setField(c.id, k, v)) setV(c[k] || ''); } }} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} /></label>;
}

function Overview({ c, state, staff, perms, tasks, setTab }: { c: any; state: any; staff: any; perms: any; tasks: any[]; setTab: (t: string) => void }) {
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
      <OnboardCard c={c} state={state} staff={staff} perms={perms} />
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
  const [phone, setPhone] = useState<any>(null);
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
          const late = !t.done && t.dueDate && t.dueDate < today;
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
              <label className="tick"><input type="checkbox" checked={!!t.done} onChange={e => setDone(t.id, e.target.checked)} aria-label={(t.done ? 'Mark not done: ' : 'Mark done: ') + t.title} /></label>
              <div className="rt"><b>{t.title}</b><div className="meta"><span className={'tag' + (late ? ' late' : '')}>{late ? 'Overdue · ' : 'Due '}{t.dueDate || '—'}{t.dueTime ? ' · ' + t.dueTime : ''}</span>{t.gtaskId ? <span className="tag" title="In Google Tasks">✅ Google</span> : t.gcalId ? <span className="tag" title="On Google Calendar">🗓️</span> : null}</div></div>
              <div className="acts">
                <select className="inp sm" aria-label="Assigned to" value={t.assigneeEmail || ''} onChange={e => editTask(t.id, { assigneeEmail: e.target.value }) && toast('Task reassigned')}>{!t.assigneeEmail && <option value="">Unassigned</option>}{who(t.assigneeEmail)}</select>
                {!t.done && <button type="button" className="btn sm" onClick={() => setPhone(t)} title="Add to iPhone Reminders or a calendar"><Icon name="phone" size={15}/>Remind</button>}
                {<button type="button" className="btn sm" onClick={() => setEdit({ id: t.id, title: t.title, assigneeEmail: t.assigneeEmail || '', dueDate: t.dueDate || '', dueTime: t.dueTime || '' })}>Edit</button>}
                {<button type="button" className="btn sm icon-sm" onClick={() => deleteTask(t.id, staff)} aria-label={'Delete ' + t.title}><Icon name="close" size={16} /></button>}
              </div>
            </div>
          );
        }) : <p className="none">No tasks for this client yet.</p>}
      </section>
      {phone && <TaskPhone state={state} t={phone} close={() => setPhone(null)} goBackup={() => { location.hash = '#/backup'; }} />}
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

/** Completed + archived projects stay 30 days, then move to Trash (same banner as the studio app). */
function KeepBanner({ c, can }: { c: any; can: boolean }) {
  const k = keepState(c); if (!k) return null;
  if (k.forever) return (
    <div className="keep-banner"><span aria-hidden="true">🗄</span><span className="kb-t"><strong>Archived{k.archived ? ' ' + k.archived : ''}</strong> <span className="mut">· kept in the app (no auto-remove)</span></span>
      {can && <button type="button" className="btn sm" onClick={() => keepAuto(c.id)}>Remove after 30 days</button>}</div>
  );
  return (
    <div className={'keep-banner' + (k.left <= 5 ? ' soon' : '')}><span aria-hidden="true">🗄</span>
      <span className="kb-t"><strong>Archived{k.archived ? ' ' + k.archived : ''}</strong> · stays here until <strong>{fmtDay(k.removeOn)}</strong> <span className="mut">({k.left} day{k.left === 1 ? '' : 's'} left) — then it moves to Trash for 30 more days. Your ZIP and master file have everything.</span></span>
      {can && <><button type="button" className="btn sm" onClick={() => keepMore(c.id)}>Keep 30 more days</button><button type="button" className="btn sm" onClick={() => keepForever(c.id)}>Never remove</button></>}
    </div>
  );
}
