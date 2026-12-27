/* eslint-disable @typescript-eslint/no-explicit-any */
import {useState} from 'react';
import {Pipeline} from './ui/Atelier';
import {requestLead} from './lib/alerts';
import {openClientHint} from './lib/clients';
import { Icon } from './icons';
import StudioScene from './ui/StudioScene';
import {openMorning} from './Phone';
import InstallCard from './InstallCard';
import { formatLakhs, homeModel, type Due, type Row, type HomeModel } from './lib/home';
import { setDone } from './lib/tasks';

const DueTag = ({ d }: { d: Due }) => <span className={'tag' + (d.tone ? ' ' + d.tone : '')}>{d.text}</span>;
const initials = (n: string) => String(n || '').replace(/[^A-Za-z ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

const call = (r: { phone?: string; title: string }) => r.phone ? <a className="btn icon g call" href={'tel:' + String(r.phone).replace(/[^\d+]/g, '')} aria-label={'Call ' + r.title}><Icon name="phone" size={17} /></a> : null;
const RowList = ({ rows, none }: { rows: Row[]; none: string }) => rows.length ? <>{rows.map(r => (
  <div className="row" key={r.key}>
    <span className={'dot ' + r.tone} aria-hidden="true" />
    <span className="rt"><b>{r.title}</b>{r.sub && <small>{r.sub}</small>}</span>
    <DueTag d={r.due} />{call(r)}
  </div>
))}</> : <p className="none">{none}</p>;
const TaskList = ({ tasks, none }: { tasks: HomeModel['tasks']; none: string }) => tasks.length ? <>{tasks.map(t => (
  <div className={'row' + (t.done ? ' done' : '')} key={t.id}>
    <label className="tick" title={t.google ? 'Linked to Google — tick it in the studio app' : undefined}>
      <input type="checkbox" checked={t.done} disabled={t.google} onChange={e => setDone(t.id, e.target.checked)} aria-label={(t.done ? 'Mark not done: ' : 'Mark done: ') + t.title} />
    </label>
    <span className="rt"><b>{t.title}</b><small>{[t.who, t.client].filter(Boolean).join(' · ')}</small></span>
    <DueTag d={t.due} />
  </div>
))}</> : <p className="none">{none}</p>;

export default function Home({ state, staff, go, allowed, openTools }: { openTools:()=>void; allowed: (id: string) => boolean; state: any; staff: any; go: (id: string) => void }) {
  // work on a private copy; the only change Home makes is ticking a task (through lib/tasks)
  const m = homeModel(JSON.parse(JSON.stringify(state)), staff);
  const [dueOnly,showDue]=useState(false);
  const visibleTasks=dueOnly?m.tasks.filter(t=>!t.done && t.due.tone):m.tasks;
  const openLead=(id:string)=>{if(allowed('leads')){requestLead(id);go('leads')}};
  const scrollToTasks = () => document.getElementById('home-tasks')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });

  return (
    <div className={'wrap studio-home'+(m.admin?' studio-admin':'')}>
      <section className="welcome"><StudioScene/><div className="welcome-copy">
        <div className="eyebrow"><Icon name="social" size={15}/>{new Date().toLocaleDateString('en-IN', {weekday:'long', day:'numeric', month:'long', year:'numeric'})}</div>
        <h1 className="ttl">{m.greet}, {m.firstName}</h1>
      <p className="pmut">{m.summary.split('. ').slice(1).join('. ') || m.summary}</p>
        <div className="welcome-actions">
          <button className="btn" type="button" onClick={()=>go('calendar')}><Icon name="calendar" size={16}/>Calendar</button>
          {allowed('boq') && <button className="btn pri" type="button" onClick={() => go('boq')}><Icon name="boq" size={16}/>Open BOQ</button>}
          {allowed('leads') && <button className={'btn' + (allowed('boq') ? '' : ' pri')} type="button" onClick={() => go('leads')}><Icon name="leads" size={16}/>View leads</button>}
        </div></div>
      </section>
      <div className="trial-intro">
        <div><b>Studio tools</b><small>Every screen in one place</small></div>
        <button className="btn pri" type="button" onClick={openTools} aria-haspopup="dialog">All tools</button>
      </div>
      <nav className="phone-shortcuts" aria-label="Studio shortcuts">
        {([['boq','BOQ builder'],['tasks','Tasks'],['payments','Payments'],['clients','Clients'],['leads','Leads'],['catalog','Catalogue'],['portfolio','Our work']] as const)
          .filter(([id])=>allowed(id)).slice(0,4).map(([id,label])=>
          <button key={id} onClick={()=>go(id)} type="button"><i><Icon name={id} size={23}/></i>{label}</button>)}
      </nav>
      <div className="phone-heading"><h2>Studio overview</h2>{allowed('tasks')&&<button type="button" onClick={openMorning}>Daily summary</button>}</div>

      <div className="kpis">
        {m.tiles.map((t, i) => (
          <button type="button" key={t.label} className={'card kpi g k' + (i + 1)} onClick={() => (t.to === 'tasks' ? scrollToTasks() : go(t.to))}>
            <small><i><Icon name={t.to} size={18} /></i>{t.label}<Icon name="diagonal" size={16}/></small>
            <b className={t.tone === 'late' ? 'late' : ''}>{t.value}</b>
            <span>{t.foot}</span>
          </button>
        ))}
      </div>

      {m.sales && (
        <div className="cols">
          <section className="card" aria-labelledby="h-calls">
            <h3 id="h-calls"><Icon name="phone" size={18}/> Calls & meetings {m.sales.calls.length > 0 && <span className="count">{m.sales.calls.length}</span>} <button type="button" className="btn sm g" onClick={() => go('leads')}>Open leads</button></h3>
            <RowList rows={m.sales.calls} none="No calls due right now." />
          </section>
          <section className="card" aria-labelledby="h-new">
            <h3 id="h-new"><Icon name="leads" size={18}/> New leads {m.sales.newLeads.length > 0 && <span className="count">{m.sales.newLeads.length}</span>} <button type="button" className="btn sm g" onClick={() => go('leads')}>See all</button></h3>
            <RowList rows={m.sales.newLeads} none="No new leads waiting for a first call." />
          </section>
          <section className="card" id="home-tasks" aria-labelledby="h-tasks">
            <h3 id="h-tasks"><Icon name="tasks" size={18}/> Tasks due {m.sales.dueTasks.length > 0 && <span className="count">{m.sales.dueTasks.length}</span>} <button type="button" className="btn sm g" onClick={() => go('tasks')}>All tasks</button></h3>
            <TaskList tasks={m.sales.dueTasks} none="No tasks due today." />
          </section>
          {m.followups && (
            <section className="card" aria-labelledby="h-fu">
              <h3 id="h-fu"><Icon name="social" size={18}/> Coming up</h3>
              {m.followups.length ? m.followups.map(l => (
                <div className="row" key={l.id}>
                  <span className="av" aria-hidden="true">{initials(l.name)}</span>
                  <span className="rt"><b>{l.name}</b>{l.sub && <small>{l.sub}</small>}</span>
                  <DueTag d={l.due} />
                </div>
              )) : <p className="none">Nothing booked ahead yet.</p>}
            </section>
          )}
        </div>
      )}

      <div className="studio-agenda">
      {m.admin && (
        <div className="cols">
          <section className="card" aria-labelledby="h-staff">
            <h3 id="h-staff"><Icon name="team" size={18}/> Team activity <button type="button" className="btn sm g" onClick={() => go('attendance')}>Attendance</button></h3>
            {!m.admin.staff.length && <p className="none">No staff updates today.</p>}
            {m.admin.staff.map(st => (
              <div className="row hr-staff" key={st.email}>
                <span className="av" aria-hidden="true">{initials(st.name)}</span>
                <span className="rt"><b>{st.name}</b><small>{st.role}</small>
                  {st.chips.length > 0 && <span className="hr-chips">{st.chips.map(c => <span key={c.text} className={'tag' + (c.tone ? ' ' + c.tone : '')}>{c.text}</span>)}</span>}
                </span>
                <DueTag d={st.day} />
              </div>
            ))}
          </section>
          <section className="card" aria-labelledby="h-pay">
            <h3 id="h-pay"><Icon name="payments" size={18}/> Payment due {m.admin.payTotal > 0 && <span className="count">{formatLakhs(m.admin.payTotal)}</span>} <button type="button" className="btn sm g" onClick={() => go('payments')}>Payments</button></h3>
            {m.admin.payments.length ? m.admin.payments.map(r => (
              <div className="row" key={r.id}>
                <span className="dot blue" aria-hidden="true" />
                <span className="rt"><b>{r.name}</b><small>{r.sub}</small></span>
                <span className="tag late">{formatLakhs(r.due)}</span>
              </div>
            )) : <p className="none clear-balance"><Icon name="checkmark" size={18}/>All sent bills are paid.</p>}
            {m.admin.toBillTotal > 0 && <p className="hr-foot">Still to bill on approved work: <b>{formatLakhs(m.admin.toBillTotal)}</b></p>}
          </section>
          <section className="card hr-wide" aria-labelledby="h-cl">
            <h3 id="h-cl"><Icon name="clients" size={18}/>Project progress <button type="button" className="btn sm g" onClick={() => go('clients')}>Clients</button></h3>
            {m.admin.clients.length ? m.admin.clients.map(c => (
              <div className="row hr-client" key={c.id}>
                <span className="av" aria-hidden="true">{initials(c.name)}</span>
                <span className="rt"><b>{allowed('clients')?<button type="button" className="open-record" onClick={()=>{openClientHint(c.id,'overview');go('clients')}}>{c.name} <Icon name="diagonal" size={13}/></button>:c.name}{c.status !== 'Active' && <small className="hr-st"> · {c.status}</small>}</b>
                  <span className="prog"><span className="bar"><i style={{ width: c.pct + '%' }} /></span><small>{c.stage}</small></span>
                </span>
                <span className="hr-money">
                  <small>Contract <b>{c.contract ? formatLakhs(c.contract) : '—'}</b></small>
                  <small>Received <b>{formatLakhs(c.received)}</b></small>
                  <small>Due <b className={c.due ? 'late' : ''}>{formatLakhs(c.due)}</b></small>
                </span>
              </div>
            )) : <p className="none">No active projects yet.</p>}
          </section>
        </div>
      )}

      {!m.sales && <div className="cols">
        <div className="agenda-now">
        <section className="card" aria-labelledby="h-attn">
          <h3 id="h-attn"><Icon name="bell" size={18}/> Needs attention {m.attention.length > 0 && <span className="count">{m.attention.length}</span>} <button type="button" className="btn sm" onClick={openMorning}>Daily summary</button></h3>
          {m.attention.length ? m.attention.map(r => (
            <div className="row" key={r.key}>
              <span className={'due-symbol '+r.tone}><Icon name={({ld:'phone',mc:'social',mt:'social',tk:'tasks',iv:'billing',ap:'boq'} as Record<string,string>)[r.key.slice(0,2)]||'bell'} size={17}/></span>
              {r.key.startsWith('ld')&&allowed('leads')?
                <button type="button" className="rt open-record" onClick={()=>openLead(r.key.slice(2))}><b>{r.title}</b>{r.sub&&<small>{r.sub}</small>}</button>
                :<span className="rt"><b>{r.title}</b>{r.sub&&<small>{r.sub}</small>}</span>}
              <DueTag d={r.due} />
              {r.phone && <a className="btn icon g call" href={'tel:' + String(r.phone).replace(/[^\d+]/g, '')} aria-label={'Call ' + r.title}><Icon name="phone" size={17} /></a>}
            </div>
          )) : <p className="none">All caught up — nothing overdue.</p>}
        </section>
        {m.admin && allowed('leads') && <Pipeline state={state} staff={staff} onOpen={openLead} onSeeAll={()=>go('leads')}/>}
        </div>

        <section className="card" id="home-tasks" aria-labelledby="h-tasks">
          <h3 id="h-tasks"><Icon name="tasks" size={18}/> {m.tasksTitle}<button className="due-switch" type="button" aria-pressed={dueOnly} onClick={()=>showDue(!dueOnly)} title="Show only tasks due today or overdue">Due now</button>{allowed('tasks') && <button className="btn sm" onClick={()=>go('tasks')} type="button">All tasks <Icon name="arrow" size={14}/></button>}</h3>
          {visibleTasks.length ? visibleTasks.map(t => (
            <div className={'row' + (t.done ? ' done' : '')} key={t.id}>
              <label className="tick" title={t.google ? 'Linked to Google — tick it in the studio app' : undefined}>
                <input type="checkbox" checked={t.done} disabled={t.google} onChange={e => setDone(t.id, e.target.checked)} aria-label={(t.done ? 'Mark not done: ' : 'Mark done: ') + t.title} />
              </label>
              <span className="rt"><b>{t.title}</b><small>{[t.who, t.client].filter(Boolean).join(' · ')}</small></span>
              <DueTag d={t.due} />
            </div>
          )) : <p className="none">{dueOnly?'No tasks due in this list.':'No tasks yet.'}</p>}
        </section>

        {m.followups && !m.sales && !m.admin && (
          <section className="card" aria-labelledby="h-fu">
            <h3 id="h-fu"><Icon name="social" size={18}/> Follow-ups <button type="button" className="btn sm g" onClick={() => go('leads')}>See all</button></h3>
            {m.followups.length ? m.followups.map(l => (
              <div className="row" key={l.id}>
                <span className="av" aria-hidden="true">{initials(l.name)}</span>
                <span className="rt"><b>{l.name}</b>{l.sub && <small>{l.sub}</small>}</span>
                <DueTag d={l.due} />
              </div>
            )) : <p className="none">No open leads.</p>}
          </section>
        )}

        {m.projects && !m.admin && (
          <section className="card" aria-labelledby="h-pr">
            <h3 id="h-pr">Active projects <button type="button" className="btn sm g" onClick={() => go('clients')}>See all</button></h3>
            {m.projects.length ? m.projects.map(p => (
              <div className="row" key={p.id}>
                <span className="av" aria-hidden="true">{initials(p.name)}</span>
                <span className="rt"><b>{p.name}</b>
                  <span className="prog"><span className="bar"><i style={{ width: p.pct + '%' }} /></span><small>{p.stage}</small></span>
                </span>
                {p.due ? <span className="tag late">Due {formatLakhs(p.due)}</span> : null}
              </div>
            )) : <p className="none">No active projects yet.</p>}
          </section>
        )}
      </div>}
      </div>
      <InstallCard/>
    </div>
  );
}
