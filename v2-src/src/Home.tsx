/* eslint-disable @typescript-eslint/no-explicit-any */
import { Icon } from './icons';
import InstallCard from './InstallCard';
import { formatLakhs, homeModel, type Due } from './lib/home';
import { setDone } from './lib/tasks';

const DueTag = ({ d }: { d: Due }) => <span className={'tag' + (d.tone ? ' ' + d.tone : '')}>{d.text}</span>;
const initials = (n: string) => String(n || '').replace(/[^A-Za-z ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

export default function Home({ state, staff, go }: { state: any; staff: any; go: (id: string) => void }) {
  // work on a private copy; the only change Home makes is ticking a task (through lib/tasks)
  const m = homeModel(JSON.parse(JSON.stringify(state)), staff);
  const scrollToTasks = () => document.getElementById('home-tasks')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });

  return (
    <div className="wrap">
      <h1 className="ttl">{m.greet}, {m.firstName}</h1>
      <p className="pmut">{m.summary}</p>
      <InstallCard />

      <div className="kpis">
        {m.tiles.map((t, i) => (
          <button type="button" key={t.label} className={'card kpi g k' + (i + 1)} onClick={() => (t.to === 'tasks' ? scrollToTasks() : go(t.to))}>
            <small>{t.label}</small>
            <b className={t.tone === 'late' ? 'late' : ''}>{t.value}</b>
            <span>{t.foot}</span>
          </button>
        ))}
      </div>

      <div className="cols">
        <section className="card" aria-labelledby="h-attn">
          <h3 id="h-attn">Needs attention {m.attention.length > 0 && <span className="count">{m.attention.length}</span>}</h3>
          {m.attention.length ? m.attention.map(r => (
            <div className="row" key={r.key}>
              <span className={'dot ' + r.tone} aria-hidden="true" />
              <span className="rt"><b>{r.title}</b>{r.sub && <small>{r.sub}</small>}</span>
              <DueTag d={r.due} />
              {r.phone && <a className="btn icon g call" href={'tel:' + String(r.phone).replace(/[^\d+]/g, '')} aria-label={'Call ' + r.title}><Icon name="phone" size={17} /></a>}
            </div>
          )) : <p className="none">All caught up — nothing overdue.</p>}
        </section>

        <section className="card" id="home-tasks" aria-labelledby="h-tasks">
          <h3 id="h-tasks">{m.tasksTitle}</h3>
          {m.tasks.length ? m.tasks.map(t => (
            <div className={'row' + (t.done ? ' done' : '')} key={t.id}>
              <label className="tick" title={t.google ? 'Linked to Google — tick it in the studio app' : undefined}>
                <input type="checkbox" checked={t.done} disabled={t.google} onChange={e => setDone(t.id, e.target.checked)} aria-label={(t.done ? 'Mark not done: ' : 'Mark done: ') + t.title} />
              </label>
              <span className="rt"><b>{t.title}</b><small>{[t.who, t.client].filter(Boolean).join(' · ')}</small></span>
              <DueTag d={t.due} />
            </div>
          )) : <p className="none">No tasks yet.</p>}
        </section>

        {m.followups && (
          <section className="card" aria-labelledby="h-fu">
            <h3 id="h-fu">Follow-ups <button type="button" className="btn sm g" onClick={() => go('leads')}>See all</button></h3>
            {m.followups.length ? m.followups.map(l => (
              <div className="row" key={l.id}>
                <span className="av" aria-hidden="true">{initials(l.name)}</span>
                <span className="rt"><b>{l.name}</b>{l.sub && <small>{l.sub}</small>}</span>
                <DueTag d={l.due} />
              </div>
            )) : <p className="none">No open leads.</p>}
          </section>
        )}

        {m.projects && (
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
      </div>
    </div>
  );
}
