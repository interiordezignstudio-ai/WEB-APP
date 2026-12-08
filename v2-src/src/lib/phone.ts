// Tasks on the phone: iPhone Reminders (through a one-time Shortcut), Google Tasks, Google Calendar and .ics files,
// and the daily morning summary — the studio app's code, with the same storage keys and saved fields.
import { saveStudio, toast } from './save';
import { readStudio } from './studio';
import { cloudCfg, cloudEnabled, cloudToken, gApi, patchCfg } from './cloud';
import { getDateOffset, fmtDay, isMine } from './tasks';
import { isAppleTouch } from './pdf';
import { scoped, staffPerms } from './access';
import { leadNext, normalizeLead } from './leads';

export const IOS_SHORTCUT = 'Dezign Reminder';
const IOS_SENT_KEY = 'ids_ios_sent', IOS_AUTO_KEY = 'ids_ios_auto', MORNING_KEY = 'ids_morning';
const GTASKS_API = 'https://tasks.googleapis.com/tasks/v1/lists/@default/tasks';
const CAL_API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const CLOSED = ['Closed Won', 'Closed Lost'];

const pad = (n: number) => String(n).padStart(2, '0');
export const isAppleMobile = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const hmT = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const hm12 = (t: string) => (t ? new Date(`2000-01-01T${t}`).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '');
const localDT = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
export function addMinutesLocal(start: string, mins: any) { const d = new Date(start); d.setMinutes(d.getMinutes() + Number(mins || 60)); return localDT(d); }
export const calCompact = (local: string) => local.replace(/[-:]/g, '') + '00';
export const calendarAuto = () => cloudEnabled() && cloudCfg().calendar === true;

/** Any file: share sheet on iPhone / iPad, a download elsewhere (as deliverAnyFile). */
export function deliverAnyFile(blob: Blob, fileName: string) {
  let file: File | null = null; try { file = new File([blob], fileName, { type: blob.type || 'application/octet-stream' }); } catch { file = null; }
  const dl = () => { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = fileName; a.rel = 'noopener'; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); };
  if (isAppleTouch() && file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: fileName }).catch(err => { if (!err || err.name !== 'AbortError') dl(); }); return; }
  dl();
}
/** An .ics file: iPhone / iPad open it (Add to Calendar), others download it. */
function openIcs(text: string, name: string) {
  const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
  if (isAppleTouch()) { const url = URL.createObjectURL(blob); window.open(url, '_blank') || (location.href = url); setTimeout(() => URL.revokeObjectURL(url), 60000); }
  else deliverAnyFile(blob, name);
}
const markPhone = (ids: string[]) => { const now = new Date().toISOString(); saveStudio(d => { (d.tasks || []).forEach((t: any) => { if (ids.includes(t.id)) t.phoneAt = now; }); }); };
const patchTask = (id: string, f: (t: any) => void) => saveStudio(d => { const t = (d.tasks || []).find((x: any) => x.id === id); if (!t) return false; f(t); });

export function taskWhen(t: any) { const d = new Date(`${t.dueDate || getDateOffset(0)}T${t.dueTime || '10:00'}`); return isNaN(+d) ? new Date(Date.now() + 3600000) : d; }
export function isoLocal(d: Date) { const off = -d.getTimezoneOffset(); return `${localDT(d)}:00${off >= 0 ? '+' : '-'}${pad(Math.floor(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`; }
export function taskNotes(state: any, t: any) {
  const c = (state.clients || []).find((x: any) => x.id === t.clientId); const who = (state.staff || []).find((x: any) => x.email === t.assigneeEmail);
  return [c ? `Client: ${c.name}` : 'Studio task', who ? `For: ${who.name}` : '', (state.studioProfile || {}).name || ''].filter(Boolean).join(' · ');
}

// ---------- iPhone Reminders ----------
export function iosSent(): Record<string, string> { try { return JSON.parse(localStorage.getItem(IOS_SENT_KEY) || '{}') || {}; } catch { return {}; } }
export function iosAuto() { try { return localStorage.getItem(IOS_AUTO_KEY) === '1'; } catch { return false; } }
export function setIosAuto(on: boolean) { try { localStorage.setItem(IOS_AUTO_KEY, on ? '1' : '0'); } catch { /* ignore */ } }
function iosItem(state: any, t: any) { const c = (state.clients || []).find((x: any) => x.id === t.clientId); return { title: `${t.star ? '⭐ ' : ''}${t.title}${c ? ` (${c.name})` : ''}`, notes: taskNotes(state, t), due: isoLocal(taskWhen(t)), list: 'Interior Dezign' }; }
export function tasksToIphone(state: any, list: any[]) {
  list = (list || []).filter(Boolean).slice(0, 25); if (!list.length) return;
  const payload = { items: list.map(t => iosItem(state, t)) };
  const back = location.href.split('#')[0].split('?')[0];
  const url = `shortcuts://x-callback-url/run-shortcut?name=${encodeURIComponent(IOS_SHORTCUT)}&input=text&text=${encodeURIComponent(JSON.stringify(payload))}&x-success=${encodeURIComponent(back)}`;
  const sent = iosSent();
  list.forEach(t => { sent[t.id] = `${t.dueDate || ''}T${t.dueTime || ''}`; });
  try { localStorage.setItem(IOS_SENT_KEY, JSON.stringify(sent)); } catch { /* ignore */ }
  markPhone(list.filter(t => !String(t.id).startsWith('test_')).map(t => t.id));
  (window as any).__idsLastOpen = url;
  location.href = url;
  setTimeout(() => toast(`Sending ${list.length} to iPhone Reminders… If nothing opened, set up the “${IOS_SHORTCUT}” Shortcut once (Sync & backup)`), 2500);
}
/** My open, dated tasks that this iPhone has not put in Reminders yet. */
export function iosPending(state: any, me: any) {
  const sent = iosSent();
  return (state.tasks || []).filter((t: any) => !t.done && t.dueDate && isMine(t, me) && !sent[t.id]).sort((a: any, b: any) => `${a.dueDate}${a.dueTime || ''}`.localeCompare(`${b.dueDate}${b.dueTime || ''}`));
}
export const showIosBar = () => isAppleMobile() || iosAuto();

// ---------- other calendars (.ics) ----------
export function icsText(state: any, t: any) {
  const d = taskWhen(t); const end = new Date(d.getTime() + 15 * 60000);
  const z = (x: Date) => x.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const esc = (v: any) => String(v || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Interior Dezign Studio//OS//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:${t.id}@interiordezign`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(d)}`, `DTEND:${z(end)}`, `SUMMARY:${esc(t.title)}`, `DESCRIPTION:${esc(taskNotes(state, t))}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(t.title)}`, 'TRIGGER:-PT0M', 'END:VALARM',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(t.title)}`, 'TRIGGER:-PT15M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
export function taskToCalendar(state: any, t: any) {
  openIcs(icsText(state, t), `${String(t.title).replace(/[^\w]+/g, '_').slice(0, 40) || 'task'}.ics`);
  if (!String(t.id).startsWith('test_')) markPhone([t.id]);
  toast('Calendar event ready — open it and tap “Add”. It alerts 15 min before and at the time.');
}

// ---------- Google Tasks and Google Calendar ----------
const taskLocal = (t: any) => `${t.dueDate || getDateOffset(0)}T${t.dueTime || '10:00'}`;
function taskGoogleBody(state: any, t: any) {
  const start = taskLocal(t);
  return { summary: t.title, description: taskNotes(state, t) + '\nFrom Interior Dezign Studio OS', start: { dateTime: `${start}:00`, timeZone: 'Asia/Kolkata' }, end: { dateTime: `${addMinutesLocal(start, 15)}:00`, timeZone: 'Asia/Kolkata' }, reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 15 }, { method: 'popup', minutes: 0 }] } };
}
export function gtaskBody(state: any, t: any) {
  const tm = t.dueTime ? new Date(`2000-01-01T${t.dueTime}`).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) + ' · ' : '';
  const b: any = { title: `${tm}${t.title}`, notes: taskNotes(state, t) + '\nFrom Interior Dezign Studio OS', status: t.done ? 'completed' : 'needsAction' };
  if (t.dueDate) b.due = `${t.dueDate}T00:00:00.000Z`; // Google Tasks keeps only the day — the time goes in the title
  return b;
}
async function gtaskReady(interactive: boolean) {
  if (!cloudEnabled()) return false;
  if (!cloudCfg().gtasks) { if (!interactive) return false; patchCfg({ gtasks: true }); }
  return Boolean(await cloudToken(interactive));
}
/** Add (or update) the task in Google Tasks. Returns false when Google is not connected yet. */
export async function taskToGoogle(state: any, t: any): Promise<boolean> {
  if (!cloudEnabled()) { toast('Connect Google first (Sync & backup → Google Drive) — then tasks go straight into Google Tasks'); return false; }
  try {
    await gtaskReady(true);
    let r: any; let gid = t.gtaskId || '';
    if (gid) {
      try { r = await gApi(`${GTASKS_API}/${gid}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(gtaskBody(state, t)) }); }
      catch (err: any) { if (err && err.code === 404) gid = ''; else throw err; }
    }
    if (!gid) r = await gApi(GTASKS_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(gtaskBody(state, t)) });
    if (!String(t.id).startsWith('test_')) patchTask(t.id, x => { x.gtaskId = r.id; x.phoneAt = new Date().toISOString(); });
    toast(`Added to Google Tasks${t.dueDate ? ` · ${t.dueDate === getDateOffset(0) ? 'today' : fmtDay(t.dueDate)}` : ''} — shows in Google Calendar`);
  } catch (err: any) { toast(err && err.message ? err.message : 'Could not add to Google Tasks'); }
  return true;
}
/** Keep Google Tasks in step when the task changes or is deleted. */
export async function gtaskSync(state: any, t: any, remove = false) {
  if (!t || !t.gtaskId) return;
  try {
    if (!(await gtaskReady(false))) return;
    if (remove) await gApi(`${GTASKS_API}/${t.gtaskId}`, { method: 'DELETE' });
    else await gApi(`${GTASKS_API}/${t.gtaskId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(gtaskBody(state, t)) });
  } catch { /* offline or removed in Google — fine */ }
}
export async function taskGoogleSync(state: any, t: any) {
  if (t && t.gtaskId) gtaskSync(state, t);
  if (!t || !t.gcalId || !calendarAuto()) return;
  try { await cloudToken(false); await gApi(`${CAL_API}/${t.gcalId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(taskGoogleBody(state, t)) }); } catch { /* offline — fine */ }
}
/** After a task is saved: keep Google in step with the saved copy. */
export function afterTaskChange(id: string, removed?: any) {
  const s = readStudio(); if (!s) return;
  if (removed) { gtaskSync(s, removed, true); return; }
  const t = (s.tasks || []).find((x: any) => x.id === id); if (t && (t.gtaskId || t.gcalId)) taskGoogleSync(s, t);
}

// ---------- meetings in Google Calendar ----------
const staffName = (state: any, email: string) => ((state.staff || []).find((x: any) => x.email === email) || {}).name || email || '';
const meetingTitle = (l: any, m: any) => `${m.kind} — ${l.name} (Interior Dezign)`;
function meetingDetails(state: any, l: any, m: any) {
  const r = l.requirements || {};
  return [`Client: ${l.name}${l.phone ? ' · ' + l.phone : ''}${l.email ? ' · ' + l.email : ''}`,
    r.propertyType || l.property ? `Property: ${r.propertyType || l.property}${r.area || l.location ? ', ' + (r.area || l.location) : ''}` : '',
    r.budgetLakhs ? `Budget: ₹${r.budgetLakhs} L` : '', r.scope && r.scope.length ? `Scope: ${r.scope.join(', ')}` : '', m.note ? `Note: ${m.note}` : '', `Booked by ${staffName(state, m.by)}`].filter(Boolean).join('\n');
}
export async function calendarCreate(state: any, l: any, m: any, invite: boolean) {
  await cloudToken(true);
  const body: any = { summary: meetingTitle(l, m), description: meetingDetails(state, l, m), location: m.location || '', start: { dateTime: `${m.start}:00`, timeZone: 'Asia/Kolkata' }, end: { dateTime: `${addMinutesLocal(m.start, m.duration)}:00`, timeZone: 'Asia/Kolkata' }, reminders: { useDefault: true } };
  if (invite && l.email) body.attendees = [{ email: l.email, displayName: l.name }];
  if (m.kind === 'Online meeting') body.conferenceData = { createRequest: { requestId: m.id, conferenceSolutionKey: { type: 'hangoutsMeet' } } };
  const ev = await gApi(`${CAL_API}?conferenceDataVersion=1&sendUpdates=${invite && l.email ? 'all' : 'none'}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { calEventId: ev.id, calLink: ev.htmlLink || '', meetLink: ev.hangoutLink || m.meetLink || '' };
}
export async function calendarUpdate(l: any, m: any) {
  if (!m.calEventId) return;
  await cloudToken(true);
  await gApi(`${CAL_API}/${m.calEventId}?sendUpdates=all`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ summary: meetingTitle(l, m), location: m.location || '', start: { dateTime: `${m.start}:00`, timeZone: 'Asia/Kolkata' }, end: { dateTime: `${addMinutesLocal(m.start, m.duration)}:00`, timeZone: 'Asia/Kolkata' } }) });
}
export async function calendarDelete(m: any) {
  if (!m.calEventId) return;
  await cloudToken(true);
  await gApi(`${CAL_API}/${m.calEventId}?sendUpdates=all`, { method: 'DELETE' });
}
/** "Add meetings to Google Calendar automatically" (Sync & backup). */
export async function setCalendarAuto(want: boolean): Promise<string> {
  patchCfg({ calendar: want });
  if (!want) return '';
  try { await cloudToken(true); return 'Meetings will now be added to Google Calendar'; }
  catch (err: any) { patchCfg({ calendar: false }); return (err && err.message) || 'Calendar permission not given'; }
}

// ---------- morning summary ----------
export function morningPrefs(): { on: boolean; time: string; last: string } { let v: any = {}; try { v = JSON.parse(localStorage.getItem(MORNING_KEY) || '{}') || {}; } catch { /* ignore */ } return Object.assign({ on: true, time: '09:00', last: '' }, v); }
export function saveMorningPrefs(v: any) { try { localStorage.setItem(MORNING_KEY, JSON.stringify(v)); } catch { /* ignore */ } }
export const morningGreeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
export function morningData(state: any, me: any) {
  const admin = me.role === 'Principal / Admin';
  const today = getDateOffset(0); const now = Date.now();
  const mine = (state.tasks || []).filter((t: any) => !t.done && isMine(t, me));
  const byTime = (a: any, b: any) => (a.dueTime || '99').localeCompare(b.dueTime || '99');
  const overdue = mine.filter((t: any) => t.dueDate && t.dueDate < today).sort((a: any, b: any) => a.dueDate.localeCompare(b.dueDate));
  const todays = mine.filter((t: any) => t.dueDate === today).sort(byTime);
  const doneToday = (state.tasks || []).filter((t: any) => isMine(t, me) && ((t.done && String(t.doneAt || '').slice(0, 10) === today) || (t.repeat && (t.doneLog || []).some((x: any) => String(x).slice(0, 10) === today))));
  const important = mine.filter((t: any) => t.star && !(t.dueDate && t.dueDate <= today));
  const meetings: { l: any; m: any }[] = []; const calls: { l: any; nx: any }[] = [];
  if (staffPerms(state, me).tabs.includes('leads')) {
    scoped(state, me).leads.map((l: any) => normalizeLead(JSON.parse(JSON.stringify(l)))).filter((l: any) => !CLOSED.includes(l.stage) && (l.ownerEmail === me.email || admin)).forEach((l: any) => {
      (l.meetings || []).filter((m: any) => m.status === 'scheduled' && String(m.start || '').slice(0, 10) === today).forEach((m: any) => meetings.push({ l, m }));
      const nx = leadNext(l);
      if (nx && nx.at && nx.type !== 'meeting' && nx.at.slice(0, 10) <= today) calls.push({ l, nx });
    });
  }
  meetings.sort((a, b) => String(a.m.start).localeCompare(String(b.m.start)));
  calls.sort((a, b) => String(a.nx.at).localeCompare(String(b.nx.at)));
  const posts = (state.posts || []).filter((x: any) => x.date === today && x.status !== 'Posted' && x.status !== 'Idea' && (x.ownerEmail ? x.ownerEmail === me.email : admin));
  return { me, today, overdue, todays, doneToday, important, meetings, calls, posts, now };
}
export function morningText(state: any, d: ReturnType<typeof morningData>) {
  const cname = (id: string) => ((state.clients || []).find((c: any) => c.id === id) || {}).name;
  const L = [`${morningGreeting()} ${String(d.me.name || '').split(' ')[0]} — ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}`];
  const sec = (h: string, rows: string[]) => { if (rows.length) L.push('', `*${h}*`, ...rows); };
  sec(`Overdue (${d.overdue.length})`, d.overdue.map((t: any) => `• ${t.title} — ${fmtDay(t.dueDate)}`));
  sec(`Today's tasks (${d.todays.length})`, d.todays.map((t: any) => `• ${t.dueTime ? hm12(t.dueTime) + ' ' : ''}${t.title}${cname(t.clientId) ? ' (' + cname(t.clientId) + ')' : ''}`));
  sec('Meetings', d.meetings.map(({ l, m }) => `• ${hm12(String(m.start).slice(11, 16))} ${l.name}${m.location ? ' — ' + m.location : ''}`));
  sec('Calls / follow-ups', d.calls.map(({ l, nx }) => `• ${nx.label || 'Call'}: ${l.name}${l.phone ? ' ' + l.phone : ''}`));
  sec('Posts', d.posts.map((x: any) => `• ${x.title}`));
  sec('Important', d.important.map((t: any) => `• ${t.title}`));
  if (L.length === 1) L.push('', 'Nothing scheduled today.');
  return L.join('\n');
}
/** Once a day, at or after the chosen time: 'show' the card, 'notify' (app in the background), or '' (as checkMorning). */
export function morningDue(): boolean {
  const m = morningPrefs(); if (!m.on) return false;
  const today = getDateOffset(0); if (m.last === today) return false;
  const now = hmT(new Date()); if (now < (m.time || '09:00')) return false;
  m.last = today; saveMorningPrefs(m);
  return now < '21:00'; // too late in the day to be useful
}
export function morningLink() { return location.href.split(/[?#]/)[0].replace(/v2\/(index\.html)?$/, '') + '?morning=1'; }
/** A daily repeating calendar alert that opens the summary (works with the app closed). */
export async function morningToPhone(ask: (q: string) => boolean) {
  const m = morningPrefs(); const start = `${getDateOffset(m.last === getDateOffset(0) || hmT(new Date()) > m.time ? 1 : 0)}T${m.time || '09:00'}`;
  const title = '☀️ Today’s tasks — Interior Dezign Studio';
  const desc = `Open your summary: ${morningLink()}`;
  if (calendarAuto()) {
    try {
      await cloudToken(true);
      await gApi(CAL_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ summary: title, description: desc, start: { dateTime: `${start}:00`, timeZone: 'Asia/Kolkata' }, end: { dateTime: `${addMinutesLocal(start, 10)}:00`, timeZone: 'Asia/Kolkata' }, recurrence: ['RRULE:FREQ=DAILY'], reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 0 }] } }) });
      toast(`Daily ${m.time} alert added to Google Calendar`); return;
    } catch { /* fall through */ }
  }
  if (ask('Add a daily alert at ' + m.time + ' that opens this summary?\n\nOK = Google Calendar · Cancel = iPhone / other calendar')) {
    const q = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${calCompact(start)}/${calCompact(addMinutesLocal(start, 10))}`, details: desc, ctz: 'Asia/Kolkata', recur: 'RRULE:FREQ=DAILY' });
    const u = `https://calendar.google.com/calendar/render?${q.toString()}`; (window as any).__idsLastOpen = u; window.open(u, '_blank', 'noopener'); return;
  }
  const esc = (v: any) => String(v).replace(/[\\;,]/g, x => '\\' + x).replace(/\n/g, '\\n');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Interior Dezign Studio//OS//EN', 'BEGIN:VEVENT', `UID:morning-${Date.now()}@ids`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
    `DTSTART;TZID=Asia/Kolkata:${calCompact(start)}`, `DTEND;TZID=Asia/Kolkata:${calCompact(addMinutesLocal(start, 10))}`, 'RRULE:FREQ=DAILY', `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(desc)}`, `URL:${morningLink()}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, 'TRIGGER:-PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  openIcs(ics, 'morning_summary.ics');
  toast('Calendar event ready — open it and tap “Add”. It repeats every day.');
}
/** The test task the settings' Test buttons send (as the studio app's sample()). */
export const sampleTask = () => { const d = new Date(Date.now() + 120000); return { id: 'test_' + Date.now(), title: 'Test reminder from Interior Dezign Studio', dueDate: getDateOffset(0), dueTime: `${pad(d.getHours())}:${pad(d.getMinutes())}` }; };
