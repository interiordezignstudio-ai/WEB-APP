/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import { Icon } from './icons';
import Dialog from './ui/Dialog';
import { toast, saveStudio } from './lib/save';
import { cloudCfg, cloudEnabled } from './lib/cloud';
import { fmtDay, setDone } from './lib/tasks';
import { IOS_SHORTCUT, hm12, iosAuto, iosPending, morningData, morningGreeting, morningPrefs, morningText, morningToPhone, sampleTask, saveMorningPrefs, setIosAuto, showIosBar, hmT, taskNotes, taskToCalendar, taskToGoogle, taskWhen, tasksToIphone } from './lib/phone';
import { requestLead } from './lib/alerts';

/** 📲 Remind on my phone — iPhone Reminders, Google Tasks or another calendar (as openTaskPhone). */
export function TaskPhone({ state, t, close, goBackup }: { state: any; t: any; close: () => void; goBackup: () => void }) {
  const when = taskWhen(t);
  const pick = (k: string) => { close(); if (k === 'ios') tasksToIphone(state, [t]); else if (k === 'google') taskToGoogle(state, t).then(ok => { if (!ok) goBackup(); }); else taskToCalendar(state, t); };
  return (
    <Dialog title="Remind on my phone" onClose={close}>
      <div><b>{t.title}</b><p className="mut sm">{when.toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}{t.dueTime ? '' : ' (10 am — set a time with Edit)'} · {taskNotes(state, t)}</p></div>
      <button type="button" className="tp-choice" onClick={() => pick('ios')}><span className="i" aria-hidden="true">☑️</span><span><b>iPhone / iPad Reminders</b><small>Adds it to the Reminders app with an alert at that time. Needs the “{IOS_SHORTCUT}” Shortcut (one-time setup).</small></span></button>
      <button type="button" className="tp-choice" onClick={() => pick('google')}><span className="i" aria-hidden="true">✅</span><span><b>Google Tasks</b><small>{cloudEnabled() ? 'Added as a task (not an event) to your Google Tasks list — it shows in Google Calendar on that day and in the Google Tasks app. Ticking, editing or deleting it here updates it there.' : 'Connect Google Drive in Sync & backup first — then tasks go straight into Google Tasks.'}{t.gtaskId ? ' Already added — this updates it.' : ''}</small></span></button>
      <button type="button" className="tp-choice" onClick={() => pick('ics')}><span className="i" aria-hidden="true">📅</span><span><b>Other calendar</b><small>An event file with alerts 15 min before and at the time — Apple Calendar, Outlook, phone or laptop.</small></span></button>
      <p className="mut sm">First time on iPhone? <button type="button" className="linkbtn" onClick={() => { close(); goBackup(); }}>See the 2-minute Shortcut setup</button>.</p>
    </Dialog>
  );
}

/** "N tasks not in your iPhone Reminders yet" (as iosBarHtml). */
export function IosBar({ state, staff, after }: { state: any; staff: any; after?: () => void }) {
  if (!showIosBar()) return null;
  const list = iosPending(state, staff); const n = list.length; if (!n) return null;
  return <div className="ios-bar"><span>☑️ <b>{n} task{n > 1 ? 's' : ''}</b> not in your iPhone Reminders yet</span><button type="button" className="btn pri sm" onClick={() => { if (after) after(); tasksToIphone(state, list); }}>Add {n > 1 ? 'all' : 'it'} to Reminders</button></div>;
}

export const MORNING_EVENT = 'ids-morning';
export const openMorning = () => window.dispatchEvent(new Event(MORNING_EVENT));

/** Morning summary settings (Tasks screen). */
export function MorningSettings() {
  const [m, setM] = useState(morningPrefs);
  const save = (v: any) => { saveMorningPrefs(v); setM(v); };
  return (
    <section className="card mm-set">
      <span className="ic-t"><Icon name="sun" size={16}/><b>Morning summary</b></span>
      <label className="chk-row"><input type="checkbox" checked={m.on} onChange={e => { const v = { ...morningPrefs(), on: e.target.checked }; save(v); toast(e.target.checked ? `Morning summary on — ${v.time} daily` : 'Morning summary off on this device'); }} /> Show at</label>
      <input className="inp" type="time" aria-label="Morning summary time" value={m.time} disabled={!m.on} onChange={e => { if (!e.target.value) return; const v = { ...morningPrefs(), time: e.target.value }; if (hmT(new Date()) < e.target.value) v.last = ''; save(v); toast(`Morning summary at ${hm12(e.target.value)}`); }} />
      <span className="mut sm">on this device, the first time you open the app each day</span>
      <span className="sp" />
      <button type="button" className="btn sm" onClick={openMorning}>Show now</button>
      <button type="button" className="btn sm" onClick={() => morningToPhone(q => window.confirm(q))}><Icon name="phone" size={15}/>Daily alert on phone</button>
    </section>
  );
}

/** The morning summary card (as renderMorning). */
export function Morning({ state, staff, go, close }: { state: any; staff: any; go: (id: string) => void; close: () => void }) {
  const d = morningData(state, staff);
  const cname = (id: string) => ((state.clients || []).find((c: any) => c.id === id) || {}).name;
  const left = d.todays.length + d.overdue.length;
  const trow = (t: any, late: boolean) => (
    <label key={t.id} className={'mm-row' + (t.done ? ' done' : '')}><input type="checkbox" checked={!!t.done} onChange={e => setDone(t.id, e.target.checked)} aria-label={'Done: ' + t.title} />
      <span className={'tm' + (late ? ' late' : '')}>{late ? fmtDay(t.dueDate).replace(/ \d{4}$/, '') : t.dueTime ? hm12(t.dueTime) : 'Any time'}</span>
      <span className="tt">{t.star ? '★ ' : ''}{t.title}{cname(t.clientId) ? <span className="sub"> · {cname(t.clientId)}</span> : null}{t.repeat ? <span className="sub"> · repeats</span> : null}</span></label>
  );
  const sec = (h: string, rows: React.ReactNode[], cls = '') => rows.length ? <div className="mm-sec"><h4 className={cls}>{h}</h4>{rows}</div> : null;
  const openLead = (id: string) => { close(); requestLead(id); go('leads'); };
  const copy = async () => { const txt = morningText(state, morningData(state, staff)); try { await navigator.clipboard.writeText(txt); toast('Summary copied'); } catch { window.prompt('Copy', txt); } };
  return (
    <Dialog title={`${morningGreeting()}, ${String(staff.name || '').split(' ')[0] || 'there'}`} onClose={close}>
      <p className="mut">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      <div className="mm-stats">
        <div className="mm-stat"><b>{d.todays.length}</b><small>tasks today</small></div>
        <div className={'mm-stat' + (d.overdue.length ? ' late' : '')}><b>{d.overdue.length}</b><small>overdue</small></div>
        <div className="mm-stat"><b>{d.meetings.length}</b><small>meetings</small></div>
        <div className="mm-stat"><b>{d.calls.length}</b><small>calls to make</small></div>
      </div>
      {sec('Overdue', d.overdue.map((t: any) => trow(t, true)), 'late')}
      {sec("Today's tasks", d.todays.map((t: any) => trow(t, false)))}
      {sec('Meetings', d.meetings.map(({ l, m }) => <div key={m.id} className="mm-row"><span className="tm">{hm12(String(m.start).slice(11, 16))}</span><span className="tt">{l.name}{m.location ? <span className="sub"> · {m.location}</span> : null}</span><button type="button" className="btn sm" onClick={() => openLead(l.id)}>Open</button></div>))}
      {sec('Calls & follow-ups', d.calls.map(({ l, nx }) => <div key={l.id} className="mm-row"><span className={'tm' + (nx.at.slice(0, 10) < d.today ? ' late' : '')}>{nx.at.slice(0, 10) < d.today ? 'Overdue' : hm12(nx.at.slice(11, 16))}</span><span className="tt">{nx.label || 'Call'}: {l.name}{l.phone ? <span className="sub"> · {l.phone}</span> : null}</span><button type="button" className="btn sm" onClick={() => openLead(l.id)}>Open</button></div>))}
      {sec('Social posts today', d.posts.map((x: any) => <div key={x.id} className="mm-row"><span className="tm">{x.time ? hm12(x.time) : 'Today'}</span><span className="tt">{x.title}</span></div>))}
      {sec('★ Important (no date yet / later)', d.important.map((t: any) => trow(t, false)))}
      {sec('Done today ✓', d.doneToday.slice(0, 8).map((t: any) => <div key={t.id} className="mm-row done"><span className="tm">✓</span><span className="tt">{t.title}</span></div>))}
      <IosBar state={state} staff={staff} after={close} />
      {!left && !d.meetings.length && !d.calls.length && !d.posts.length ? <p className="mut mm-none">Nothing scheduled for today 🎉</p> : null}
      <div className="dlg-acts mm-acts">
        <button type="button" className="btn pri" onClick={() => { close(); go('tasks'); }}>Open Tasks</button>
        <a className="btn" href={`https://wa.me/?text=${encodeURIComponent(morningText(state, d))}`} target="_blank" rel="noopener">Send to my WhatsApp</a>
        <button type="button" className="btn" onClick={copy}>Copy</button>
      </div>
    </Dialog>
  );
}

/** iPhone Reminders & Google Tasks settings (Sync & backup → as renderIosRemSettings). */
export function IosRemSettings({ state, staff }: { state: any; staff: any }) {
  const [auto, setAuto] = useState(iosAuto);
  const [link, setLink] = useState(state.iosShortcutLink || '');
  useEffect(() => { setLink(state.iosShortcutLink || ''); }, [state.iosShortcutLink]);
  const copy = (t: string) => { navigator.clipboard?.writeText(t).then(() => toast('Copied')).catch(() => {}); };
  const Cp = ({ t, l = 'Copy' }: { t: string; l?: string }) => <button type="button" className="btn sm" onClick={() => copy(t)}>{l}</button>;
  const saveLink = () => {
    const v = link.trim();
    if (v && !/^https:\/\/(www\.)?icloud\.com\/shortcuts\//.test(v)) { toast('That is not an iCloud Shortcut link — it starts with https://www.icloud.com/shortcuts/'); return; }
    if (saveStudio(d => { d.iosShortcutLink = v; })) toast(v ? 'Saved — every iPhone now gets a “Get the Shortcut” button' : 'Link removed');
  };
  const cfg = cloudCfg();
  return (
    <section className="card bk-card" id="ios-rem-card">
      <h3>iPhone Reminders &amp; Google Tasks</h3>
      <p className="mut sm">Your tasks go into the iPhone <b>Reminders</b> app with an alert at their time — the phone reminds you even when this app is closed. It needs the <b>{IOS_SHORTCUT}</b> Shortcut on each iPhone / iPad.</p>
      {state.iosShortcutLink ? <div className="ios-bar"><span>📥 <b>Install the Shortcut</b> on this iPhone / iPad — tap, then <b>Add Shortcut</b>.</span><a className="btn pri sm" href={state.iosShortcutLink} target="_blank" rel="noopener">Get the Shortcut</a></div> : null}
      <details open={!state.iosShortcutLink} className="ios-steps"><summary>{state.iosShortcutLink ? 'Or build it yourself' : 'Build it once on your iPhone (about 5 minutes)'}</summary>
        <p className="mut sm">Tip: in Shortcuts, tap the search bar at the bottom to find each action by name. Blue words in an action are tappable — tap one and pick the variable named here.</p>
        <ol className="qs-steps">
          <li>Open the <b>Reminders</b> app → <b>Add List</b> → name it <b>Interior Dezign</b> <Cp t="Interior Dezign" /></li>
          <li>Open <b>Shortcuts</b> → <b>+</b> (top right). Tap the name at the top → <b>Rename</b> → <b>{IOS_SHORTCUT}</b> <Cp t={IOS_SHORTCUT} l="Copy name" /></li>
          <li>Search <b>Get Dictionary from Input</b> → tap it. Its blue word should say <i>Shortcut Input</i> (tap it and choose that if not).</li>
          <li>Search <b>Get Dictionary Value</b> → tap it. Tap <i>Key</i> → type <b>items</b> <Cp t="items" /></li>
          <li>Search <b>Repeat with Each</b> → tap it (it repeats with <i>Dictionary Value</i>). The next steps go <b>between</b> “Repeat with each” and “End Repeat” — drag them there if needed.</li>
          <li>Inside the repeat — <b>Get Dictionary Value</b>: Key <b>due</b>, and tap <i>Dictionary</i> → choose <b>Repeat Item</b>.</li>
          <li>Inside — <b>Get Dates from Input</b> (it uses the <i>Dictionary Value</i> above).</li>
          <li>Inside — <b>Get Dictionary Value</b>: Key <b>title</b>, Dictionary → <b>Repeat Item</b>.</li>
          <li>Inside — <b>Add New Reminder</b>: tap <i>Reminder</i> → pick <b>Dictionary Value</b> (the title); tap <i>Reminders</i> list → <b>Interior Dezign</b>; tap <b>⌄</b> → <b>Alert</b> → <b>At Time</b> → tap the time → <b>Select Variable</b> → <b>Dates</b>.</li>
          <li>Tap <b>Done</b>. Back here press <b>Test on this iPhone</b> — a test reminder for 2 minutes from now should appear in Reminders.</li>
        </ol>
        <p className="mut sm"><b>Share it with the team (and your iPad):</b> in Shortcuts, press and hold <b>{IOS_SHORTCUT}</b> → <b>Share</b> → <b>Copy iCloud Link</b>, paste it here and Save. Everyone then gets a one-tap “Get the Shortcut” button above.</p>
        <div className="bk-acts"><input className="inp grow" aria-label="iCloud Shortcut link" placeholder="https://www.icloud.com/shortcuts/…" value={link} onChange={e => setLink(e.target.value)} /><button type="button" className="btn sm" onClick={saveLink}>Save link</button></div>
      </details>
      <label className="alert-opt"><input type="checkbox" checked={auto} onChange={e => {
        setIosAuto(e.target.checked); setAuto(e.target.checked);
        if (e.target.checked) { const n = iosPending(state, staff).length; toast(n ? `On — ${n} existing task${n > 1 ? 's' : ''} can be added from Tasks & reminders (“Add all to Reminders”)` : 'On — new tasks go straight to iPhone Reminders'); }
        else toast('Off for this device');
      }} /><span><b>Put my tasks in iPhone Reminders automatically (this device)</b><small>New tasks you add here go straight to Reminders. Tasks added on the laptop or by the team show a one-tap “Add all to Reminders” bar on Tasks &amp; reminders and in the morning summary.</small></span></label>
      <div className="bk-acts">
        <button type="button" className="btn pri sm" onClick={() => tasksToIphone(state, [sampleTask()])}>Test on this iPhone</button>
        <button type="button" className="btn sm" onClick={() => taskToGoogle(state, sampleTask())}>Test Google Tasks</button>
        <button type="button" className="btn sm" onClick={() => taskToCalendar(state, sampleTask())}>Test other calendar</button>
      </div>
      <p className="mut sm"><b>Google Tasks:</b> {cloudEnabled() ? (cfg.gtasks ? '✓ allowed — tasks go into your Google Tasks list and show in Google Calendar on their day.' : 'the first time you send a task, Google asks once for permission to add to Google Tasks.') : 'connect Google Drive in the card above first — tasks then go into your Google Tasks list (they show in Google Calendar and the Google Tasks app).'}</p>
      <p className="mut sm">Then use the phone button on any task, or choose “+ iPhone Reminders / + Google Tasks” when you create one. On a laptop, use the calendar option.</p>
    </section>
  );
}
