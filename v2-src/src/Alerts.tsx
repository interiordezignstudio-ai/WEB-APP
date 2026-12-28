/* eslint-disable @typescript-eslint/no-explicit-any */
// New-lead pop-up and reminder cards (bottom right; above the tab bar on phones), plus the jobs that run
// in the background while the app is open: reminders every 30 seconds and the lead sheets every 2 minutes.
import { useEffect, useRef } from 'react';
import { Icon } from './icons';
import { staffPerms } from './lib/access';
import { openMorning } from './Phone';
import { alertPrefs, checkReminders, clearAll, closeLeadPop, dropReminder, leadLine, markLeadsNotified, notifyNewLeads, requestLead, setOpenTarget, snoozeReminder, useAlerts, type Reminder } from './lib/alerts';
import { LEADS_ARRIVED_EVENT, cloudSync, helperCall } from './lib/cloud';
import { pushOn } from './lib/push';
import { POLL_MS, checkLeadSheets } from './lib/leadimport';
import { checkMetaAds, metaAdsOn, pullHelperInbox } from './lib/metaads';
import { CALL_TEXT, CLOSED, lastCall, parseDT, phoneDigits } from './lib/leads';
import { whenLabel } from './lib/home';
import { saveStudio, toast } from './lib/save';
import { readStudio } from './lib/studio';
import { fmtDay, setDone } from './lib/tasks';

const waHref = (p: string) => 'https://wa.me/' + phoneDigits(p).replace(/^\+/, '').replace(/^(\d{10})$/, '91$1');
const time = (d: Date) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

export default function Alerts({ state, staff, go }: { state: any; staff: any; go: (id: string) => void }) {
  const a = useAlerts();
  const money = staffPerms(state, staff).canSeeMoney;

  // background jobs; they always read the freshest saved data
  useEffect(() => {
    const me = () => { const s = readStudio(); return s ? { s, me: (s.staff || []).find((x: any) => x.email === staff.email) || staff } : null; };
    const rem = (first: boolean) => { try { const c = me(); if (c) checkReminders(c.s, c.me, first); } catch { /* ignore */ } };
    const sheets = () => {
      const c = me(); if (!c) return;
      checkLeadSheets(c.me, (leads, origin) => { const c2 = me(); if (c2) notifyNewLeads(c2.s, c2.me, leads, origin); }, toast).catch(() => {});
      const got = (r: { added: any[] }) => { const c2 = me(); if (r.added.length && c2) notifyNewLeads(c2.s, c2.me, r.added, 'meta'); };
      if (metaAdsOn()) checkMetaAds(c.me).then(got).catch(() => {});
      if (helperCall()) pullHelperInbox(c.me).then(got).catch(() => {}); // leads the helper collected 24/7
    };
    const t1 = window.setTimeout(() => rem(true), 2500);
    const i1 = window.setInterval(() => rem(false), 30000);
    const t2 = window.setTimeout(sheets, 15000);
    // keep this device registered for notifications with the app closed (at most once a day)
    const t3 = window.setTimeout(() => { const c = me(); if (c && alertPrefs().system && staffPerms(c.s, c.me).tabs.includes('leads')) pushOn(c.me.name || c.me.email || '').catch(() => {}); }, 20000);
    // a notification came in while the app is open: bring the lead in now (the pop-up shows it)
    const pushed = () => { sheets(); cloudSync(false).catch(() => {}); };
    window.addEventListener('ids-push', pushed);
    const i2 = window.setInterval(sheets, POLL_MS);
    const arrived = (e: Event) => {
      const d = (e as CustomEvent).detail || {}; const c = me(); if (!c) return;
      if (d.firstLoad) markLeadsNotified((c.s.leads || []).map((l: any) => l.id));
      else if (d.leads && d.leads.length && d.leads.length <= 20) notifyNewLeads(c.s, c.me, d.leads, 'sync');
    };
    window.addEventListener(LEADS_ARRIVED_EVENT, arrived);
    return () => { clearTimeout(t1); clearInterval(i1); clearTimeout(t2); clearTimeout(t3); clearInterval(i2); window.removeEventListener(LEADS_ARRIVED_EVENT, arrived); window.removeEventListener('ids-push', pushed); };
  }, [staff.email]);

  // a tapped phone / computer notification opens the right place
  useEffect(() => {
    const open = (d: any) => {
      d = d || {};
      if (d.morning) { go('tasks'); openMorning(); return; }
      if (d.taskId) { go('tasks'); return; }
      if (d.leadId) { go('leads'); requestLead(d.leadId); return; }
      if (d.tab) { go(d.tab); if (d.tab === 'leads') closeLeadPop(); }
    };
    setOpenTarget(open);
    const msg = (ev: MessageEvent) => { if (ev.data && ev.data.type === 'open') open(ev.data.data); if (ev.data && ev.data.type === 'push') window.dispatchEvent(new Event('ids-push')); };
    navigator.serviceWorker?.addEventListener('message', msg);
    return () => navigator.serviceWorker?.removeEventListener('message', msg);
  }, [go]);

  const lead = (id?: string) => (state.leads || []).find((l: any) => l.id === id);
  const task = (id?: string) => (state.tasks || []).find((t: any) => t.id === id);
  const post = (id?: string) => (state.posts || []).find((x: any) => x.id === id);
  // drop cards that no longer apply (task done, post posted, lead deleted or closed — e.g. just converted to a client)
  const rems = a.reminders.filter(it => it.kind === 'summary' || (it.kind === 'post' ? (post(it.postId) && post(it.postId).status !== 'Posted') : it.kind === 'task' ? (task(it.taskId) && !task(it.taskId).done) : (lead(it.leadId) && !CLOSED.includes(lead(it.leadId).stage))));
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(()=>{
    const el=panel.current!;
    const outside=(event:Event)=>{if (el.open && !el.contains(event.target as Node)) el.open=false};
    const esc=(event:KeyboardEvent)=>{if (el.open && event.key==='Escape'){ el.open=false; el.querySelector('summary')?.focus(); }};
    document.addEventListener('pointerdown',outside);
    document.addEventListener('focusin',outside);
    document.addEventListener('keydown',esc);
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('focusin',outside);document.removeEventListener('keydown',esc)};
  },[]);
  // The tray opens only when the bell is tapped: opened by itself it covered the page's action buttons (e.g. + Received).
  const total = rems.reduce((n, it) => n + (it.kind === 'summary' ? Math.max(1, (it.count || 0) + (it.tasks || 0)) : 1), 0) + (a.leads.length ? 1 : 0);

  const openLead = (key: string, id: string, start?: string, meetingId?: string) => { dropReminder(key); go('leads'); requestLead(id, start, meetingId); };
  const card = (it: Reminder) => {
    const close = <button type="button" className="btn icon sm rem-x" aria-label="Close" onClick={() => dropReminder(it.key)}><Icon name="close" size={16} /></button>;
    const snooze = <button type="button" className="btn sm" onClick={() => { snoozeReminder(it.key, 30); toast('Snoozed for 30 min'); }}>Snooze 30 min</button>;
    if (it.kind === 'summary') {
      const what = [it.count ? `${it.count} follow-up${it.count === 1 ? '' : 's'}` : '', it.tasks ? `${it.tasks} task${it.tasks === 1 ? '' : 's'}` : ''].filter(Boolean).join(' & ');
      return <Card key={it.key} icon="bell" title={`${what} due`} sub="Waiting for you — see Home and Tasks" close={close}>
        <button type="button" className="btn sm pri" onClick={() => { dropReminder(it.key); go('dashboard'); }}>Open Home</button>
      </Card>;
    }
    if (it.kind === 'post') {
      const x = post(it.postId) || {};
      return <Card key={it.key} icon="social" title={`Post today: ${x.title || ''}`} sub={[(x.platforms || []).join(', '), x.type, x.time].filter(Boolean).join(' · ')} close={close}>
        <button type="button" className="btn sm pri" onClick={() => { dropReminder(it.key); if (saveStudio(d => { const p = (d.posts || []).find((q: any) => q.id === x.id); if (!p) return false; p.status = 'Posted'; p.postedAt = new Date().toISOString(); })) toast('Marked as posted'); }}>Mark posted</button>
        <button type="button" className="btn sm" onClick={() => { dropReminder(it.key); go('social'); }}>Open</button>
        {snooze}
      </Card>;
    }
    if (it.kind === 'task') {
      const tk = task(it.taskId) || {}; const cl = (state.clients || []).find((c: any) => c.id === tk.clientId) || {};
      return <Card key={it.key} icon="tasks" title={`Task: ${tk.title || ''}`} sub={[cl.name, `due ${tk.dueDate ? fmtDay(tk.dueDate) : ''}${tk.dueTime ? ' ' + tk.dueTime : ''}`].filter(Boolean).join(' · ')} close={close}>
        {!(tk.gtaskId || tk.gcalId) && <button type="button" className="btn sm pri" onClick={() => { dropReminder(it.key); setDone(tk.id, true); if (!tk.repeat) toast('Task done'); }}>Mark done</button>}
        <button type="button" className="btn sm" onClick={() => { dropReminder(it.key); go('tasks'); }}>Open</button>
        {snooze}
      </Card>;
    }
    const l = lead(it.leadId); const m = it.meetingId ? (l.meetings || []).find((x: any) => x.id === it.meetingId) : null;
    if (it.kind === 'due') {
      const lc = lastCall(l); const staffName = (e: string) => String(((state.staff || []).find((s: any) => s.email === e) || {}).name || e || '').split(' ')[0];
      return <Card key={it.key} icon="phone" title={`${it.label || 'Call'} — ${l.name}`} sub={`${whenLabel(it.at).text}${lc ? ` · last: ${CALL_TEXT[lc.outcome] || 'call'} (${staffName(lc.by)})` : ''}`} close={close} tone="due">
        {l.phone && <a className="btn sm pri" href={'tel:' + phoneDigits(l.phone)} onClick={() => { dropReminder(it.key); setTimeout(() => { go('leads'); requestLead(l.id, 'outcome'); }, 700); }}>Call now</a>}
        <button type="button" className="btn sm" onClick={() => openLead(it.key, l.id, 'outcome')}>Log call</button>
        {snooze}
      </Card>;
    }
    if (!m) return null;
    if (it.kind === 'soon') {
      const st = parseDT(m.start);
      return <Card key={it.key} icon="social" title={`${m.kind} with ${l.name} at ${st ? time(st) : ''}`} sub={m.location || (m.meetLink ? 'Google Meet' : '')} close={close}>
        {m.meetLink && <a className="btn sm pri" href={m.meetLink} target="_blank" rel="noopener">Join Meet</a>}
        {l.phone && <a className="btn sm" href={'tel:' + phoneDigits(l.phone)}>Call</a>}
        <button type="button" className="btn sm" onClick={() => openLead(it.key, l.id)}>Details</button>
      </Card>;
    }
    return <Card key={it.key} icon="social" title={`Did the ${String(m.kind || 'meeting').toLowerCase()} with ${l.name} happen?`} sub={whenLabel(m.start).text.replace(' late', ' ago')} close={close}>
      <button type="button" className="btn sm pri" onClick={() => openLead(it.key, l.id, 'meet_done', m.id)}>Yes, done</button>
      <button type="button" className="btn sm" onClick={() => openLead(it.key, l.id, 'meet_resched', m.id)}>Rescheduled</button>
      <button type="button" className="btn sm" onClick={() => openLead(it.key, l.id, 'meet_noshow', m.id)}>No-show</button>
    </Card>;
  };

  return (
    <details className="notification-tray" ref={panel}>
      <summary className="btn icon" aria-label={'Notifications, '+total} title="Notifications"><Icon name="bell" size={18}/>
        {total>0 && <b aria-live="polite">{total>99?'99+':total}</b>}
      </summary>
    <aside className="alerts" aria-label="Notifications" aria-live="polite">
      <div className="notice-head"><strong>Notifications</strong><button type="button" className="btn icon" aria-label="Close notifications" onClick={()=>{if(panel.current) panel.current.open=false;panel.current?.querySelector('summary')?.focus()}}><Icon name="close" size={16}/></button></div>
      {total===0 && <p className="notice-empty">No pending reminders or new leads.</p>}
      {total > 1 && <button type="button" className="btn sm alerts-clear" onClick={() => { clearAll(); toast('All notifications cleared'); }}><Icon name="close" size={14} /> Clear all <b>{total}</b></button>}
      {a.leads.length > 0 && (
        <section className="alert lead-pop">
          <div className="alert-h">
            <span className="alert-ic star" aria-hidden="true">★</span>
            <div className="alert-t"><b>{a.leads.length === 1 ? 'New lead' : `${a.leads.length} new leads`}{a.leads.every(l => l.source === 'Meta Ads') ? ' from Meta' : ''}</b>
              <small>{time(new Date())}{a.leadOrigin === 'sync' ? ' · added on another device' : ''}</small></div>
            <button type="button" className="btn icon sm rem-x" aria-label="Close" onClick={closeLeadPop}><Icon name="close" size={16} /></button>
          </div>
          {a.leads.slice(0, 3).map(l => (
            <div className="lp-item" key={l.id}>
              <div className="lp-main"><b>{l.name}</b><small>{leadLine(l, money)}</small>{l.phone && <small><a href={'tel:' + phoneDigits(l.phone)}>{l.phone}</a></small>}</div>
              {l.phone && <span className="lp-acts">
                <a className="btn sm pri" href={'tel:' + phoneDigits(l.phone)} onClick={() => setTimeout(() => { go('leads'); requestLead(l.id, 'outcome'); }, 700)}>Call</a>
                <a className="btn sm wa" href={waHref(l.phone)} target="_blank" rel="noopener">WhatsApp</a>
              </span>}
            </div>
          ))}
          {a.leads.length > 3 && <p className="alert-more">+ {a.leads.length - 3} more</p>}
          <div className="alert-acts">
            <button type="button" className="btn sm pri" onClick={() => { closeLeadPop(); go('leads'); }}>View in Leads</button>
            <button type="button" className="btn sm" onClick={closeLeadPop}>Dismiss</button>
          </div>
        </section>
      )}
      {rems.slice(0, 3).map(card)}
      {rems.length > 3 && <p className="alert-more">+ {rems.length - 3} more reminders</p>}
    </aside></details>
  );
}

function Card({ icon, title, sub, close, tone, children }: { icon: string; title: string; sub: string; close: React.ReactNode; tone?: string; children: React.ReactNode }) {
  return (
    <section className={'alert' + (tone ? ' ' + tone : '')}>
      <div className="alert-h">
        <span className="alert-ic" aria-hidden="true"><Icon name={icon} size={16} /></span>
        <div className="alert-t"><b>{title}</b>{sub && <small>{sub}</small>}</div>
        {close}
      </div>
      <div className="alert-acts">{children}</div>
    </section>
  );
}
