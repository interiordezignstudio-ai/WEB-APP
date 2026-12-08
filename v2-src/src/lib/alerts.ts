// New-lead pop-ups and reminders in the new app — the same as the studio app (index.html: notifyNewLeads,
// checkReminders, playLeadChime, sysNotify). It uses the same device settings and the same "already shown"
// lists, so a reminder or new lead that one app has shown is not shown again by the other.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useSyncExternalStore } from 'react';
import { scoped, staffPerms } from './access';
import { CLOSED, leadNext, normalizeLead, parseDT } from './leads';

const LEAD_ALERT_PREFS_KEY = 'interior_dezign_lead_alerts_v1';
const LEAD_NOTIFIED_KEY = 'interior_dezign_notified_leads_v1';
const REMINDED_KEY = 'interior_dezign_reminded_v1';

export function alertPrefs() {
  let p: any = {};
  try { p = JSON.parse(localStorage.getItem(LEAD_ALERT_PREFS_KEY) || '{}') || {}; } catch { p = {}; }
  return { popup: p.popup !== false, sound: p.sound !== false, system: p.system === true };
}
function readNotified(): Set<string> { try { return new Set(JSON.parse(localStorage.getItem(LEAD_NOTIFIED_KEY) || '[]')); } catch { return new Set(); } }
export function markLeadsNotified(ids: string[]) {
  const set = readNotified(); ids.forEach(id => set.add(id));
  try { localStorage.setItem(LEAD_NOTIFIED_KEY, JSON.stringify(Array.from(set).slice(-3000))); } catch { /* ignore */ }
}
function readReminded(): Record<string, any> { try { return JSON.parse(localStorage.getItem(REMINDED_KEY) || '{}') || {}; } catch { return {}; } }
function writeReminded(o: Record<string, any>) {
  const keys = Object.keys(o); if (keys.length > 1500) keys.slice(0, keys.length - 1500).forEach(k => delete o[k]);
  try { localStorage.setItem(REMINDED_KEY, JSON.stringify(o)); } catch { /* ignore */ }
}

// ---------- what is on screen ----------
export type Reminder = { key: string; kind: 'due' | 'soon' | 'check' | 'task' | 'post' | 'summary'; leadId?: string; at?: string; label?: string; meetingId?: string; taskId?: string; postId?: string; count?: number; tasks?: number };
type View = { leads: any[]; leadOrigin: string; reminders: Reminder[] };
let view: View = { leads: [], leadOrigin: '', reminders: [] };
const subs = new Set<() => void>();
const set = (v: Partial<View>) => { view = Object.assign({}, view, v); subs.forEach(f => f()); };
export function useAlerts() { return useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => view); }

const BASE_TITLE = () => document.title.replace(/^\(\d+\) New leads? · /, '');
let unseen = 0;
export function closeLeadPop() { unseen = 0; document.title = BASE_TITLE(); set({ leads: [], leadOrigin: '' }); }
export function dropReminder(key: string) { set({ reminders: view.reminders.filter(r => r.key !== key) }); }
export function snoozeReminder(key: string, mins: number) { const r = readReminded(); r[key] = { snoozeUntil: Date.now() + mins * 60000 }; writeReminded(r); dropReminder(key); }
export async function clearAll() {
  set({ reminders: [] }); closeLeadPop();
  try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg && reg.getNotifications) (await reg.getNotifications()).forEach(n => n.close()); } catch { /* ignore */ }
  try { (navigator as any).clearAppBadge?.(); } catch { /* ignore */ }
}

// ---------- sound and phone / computer notifications ----------
let ctx: AudioContext | null = null;
export function playChime() {
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext; if (!AC) return;
    ctx = ctx || new AC(); if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    [[880, 0], [1175, 0.16]].forEach(([freq, at]) => {
      const o = ctx!.createOscillator(); const g = ctx!.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, now + at); g.gain.exponentialRampToValueAtTime(0.25, now + at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, now + at + 0.35);
      o.connect(g); g.connect(ctx!.destination); o.start(now + at); o.stop(now + at + 0.4);
    });
  } catch { /* sound not available */ }
}
const appInBackground = () => document.visibilityState !== 'visible' || !document.hasFocus();
async function sysNotify(title: string, body: string, tag: string, data: any) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  const opts: any = { body: body || '', tag: tag || 'ids', renotify: true, icon: '../icon-192.png', badge: '../icon-192.png', data: data || {} };
  try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg && reg.showNotification) { await reg.showNotification(title, opts); return true; } } catch { /* try the plain way */ }
  try { const n = new Notification(title, opts); n.onclick = () => { window.focus(); openTarget(opts.data); n.close(); }; return true; } catch { return false; }
}
/** Where a tapped notification (or a reminder button) leads; App.tsx sets it. */
export let openTarget: (d: any) => void = () => {};
export function setOpenTarget(f: (d: any) => void) { openTarget = f; }

const leadLine = (l: any, money: boolean) => [l.property, l.location, money && l.budget ? (Number(l.budget) >= 100000 ? '₹' + (Number(l.budget) / 100000).toFixed(2).replace(/\.00$/, '') + ' L' : '₹' + Math.round(Number(l.budget)).toLocaleString('en-IN')) : '', l.possession ? `Possession: ${l.possession}` : ''].filter(Boolean).join(' · ');

/** New leads arrived (from a sheet, or from another device): pop-up, chime and notification, once per lead. */
export function notifyNewLeads(state: any, me: any, leads: any[], origin: string) {
  if (!Array.isArray(leads) || !leads.length) return;
  const notified = readNotified();
  const mine = new Set(scoped(state, me).leads.map((l: any) => l.id));
  const fresh = leads.filter(l => l && l.id && !notified.has(l.id) && mine.has(l.id));
  if (!fresh.length) return;
  markLeadsNotified(fresh.map(l => l.id));
  const prefs = alertPrefs();
  unseen += fresh.length;
  document.title = `(${unseen}) New lead${unseen === 1 ? '' : 's'} · ${BASE_TITLE()}`;
  if (prefs.popup) { const ids = new Set(view.leads.map(l => l.id)); set({ leads: fresh.filter(l => !ids.has(l.id)).concat(view.leads), leadOrigin: origin }); }
  if (prefs.sound) playChime();
  if (prefs.system && appInBackground()) {
    const money = staffPerms(state, me).canSeeMoney; const first = fresh[0];
    sysNotify(fresh.length === 1 ? `New lead: ${first.name}` : `${fresh.length} new leads`,
      fresh.length === 1 ? [leadLine(first, money), first.phone].filter(Boolean).join(' · ') : fresh.slice(0, 4).map(l => l.name).join(', '),
      'ids-new-lead', fresh.length === 1 ? { tab: 'leads', leadId: first.id } : { tab: 'leads' });
  }
}
export { leadLine };

// ---------- reminders: calls due, meetings, tasks and social posts ----------
export function collectReminders(state: any, me: any): Reminder[] {
  const now = Date.now(); const items: Reminder[] = [];
  const perms = staffPerms(state, me);
  const admin = me.role === 'Principal / Admin';
  if (perms.tabs.includes('leads')) {
    scoped(state, me).leads.map((l: any) => normalizeLead(JSON.parse(JSON.stringify(l)))).filter((l: any) => !CLOSED.includes(l.stage) && (l.ownerEmail === me.email || admin)).forEach((l: any) => {
      const nx = leadNext(l);
      if (nx && nx.at && nx.type !== 'meeting') { const d = parseDT(nx.at); if (d && d.getTime() <= now) items.push({ key: `${l.id}|due|${nx.at}`, kind: 'due', leadId: l.id, at: nx.at, label: nx.label }); }
      (l.meetings || []).filter((m: any) => m.status === 'scheduled').forEach((m: any) => {
        const st = parseDT(m.start); if (!st) return;
        const t = st.getTime();
        if (now >= t - 30 * 60000 && now < t) items.push({ key: `${l.id}|soon|${m.id}|${m.start}`, kind: 'soon', leadId: l.id, meetingId: m.id });
        if (now >= t + (Number(m.duration || 60) + 15) * 60000) items.push({ key: `${l.id}|check|${m.id}|${m.start}`, kind: 'check', leadId: l.id, meetingId: m.id });
      });
    });
  }
  if (perms.tabs.includes('clients')) {
    (state.tasks || []).forEach((t: any) => {
      if (t.done || !t.dueDate) return;
      const mine = t.assigneeEmail ? t.assigneeEmail === me.email : admin; if (!mine) return;
      const at = new Date(`${t.dueDate}T${t.dueTime || '10:00'}`);
      if (!isNaN(+at) && at.getTime() <= now) items.push({ key: `task|${t.id}|${t.dueDate}|${t.dueTime || ''}`, kind: 'task', taskId: t.id });
    });
  }
  (state.posts || []).forEach((x: any) => {
    if (!x.date || x.status === 'Posted' || x.status === 'Idea') return;
    const mine = x.ownerEmail ? x.ownerEmail === me.email : admin; if (!mine) return;
    const at = new Date(`${x.date}T${x.time || '10:00'}`);
    if (!isNaN(+at) && at.getTime() <= now && now - at.getTime() < 3 * 86400000) items.push({ key: `post|${x.id}|${x.date}|${x.time || ''}`, kind: 'post', postId: x.id });
  });
  return items;
}

/** Show reminders that are new, or whose snooze is over. Called every 30 seconds, as in the studio app. */
export function checkReminders(state: any, me: any, firstRun: boolean) {
  if (!state || !state.leads) return;
  const reminded = readReminded(); const now = Date.now();
  const due = collectReminders(state, me).filter(it => { const v = reminded[it.key]; return !v || (v.snoozeUntil && v.snoozeUntil <= now); });
  if (!due.length) return;
  due.forEach(it => { reminded[it.key] = { shown: now }; });
  writeReminded(reminded);
  const many = due.filter(x => x.kind === 'due' || x.kind === 'task');
  const add: Reminder[] = firstRun && many.length > 3
    ? [{ key: 'summary|' + now, kind: 'summary', count: due.filter(x => x.kind === 'due').length, tasks: due.filter(x => x.kind === 'task').length } as Reminder].concat(due.filter(x => x.kind !== 'due' && x.kind !== 'task'))
    : due;
  set({ reminders: view.reminders.concat(add) });
  const prefs = alertPrefs();
  if (prefs.sound) playChime();
  if (prefs.system && appInBackground()) {
    try {
      const first = due[0];
      const l = first.leadId ? (state.leads || []).find((x: any) => x.id === first.leadId) : null;
      const tk = first.taskId ? (state.tasks || []).find((x: any) => x.id === first.taskId) : null;
      const px = first.postId ? (state.posts || []).find((q: any) => q.id === first.postId) : null;
      const title = due.length > 1 ? `${due.length} reminders` : first.kind === 'post' ? `Post today: ${px ? px.title : ''}` : first.kind === 'task' ? `Task: ${tk ? tk.title : ''}` : first.kind === 'soon' ? `Meeting soon: ${l ? l.name : ''}` : first.kind === 'check' ? `How did the meeting with ${l ? l.name : ''} go?` : `${first.label || 'Call'}: ${l ? l.name : ''}`;
      const client = tk ? ((state.clients || []).find((c: any) => c.id === tk.clientId) || {}).name : '';
      const body = due.length > 1 ? due.slice(0, 4).map(x => x.kind === 'task' ? ((state.tasks || []).find((t: any) => t.id === x.taskId) || {}).title : ((state.leads || []).find((y: any) => y.id === x.leadId) || {}).name).filter(Boolean).join(', ')
        : tk ? [client, tk.dueTime ? `due ${tk.dueTime}` : 'due today'].filter(Boolean).join(' · ') : l ? [l.phone, l.location].filter(Boolean).join(' · ') : '';
      sysNotify(title, body, 'ids-reminder', due.length > 1 ? { tab: 'dashboard' } : tk ? { taskId: tk.id } : l ? { leadId: l.id } : {});
    } catch { /* ignore */ }
  }
}

// ---------- opening a lead on the Leads screen from a reminder or pop-up ----------
let leadIntent: { id: string; start?: string; meetingId?: string } | null = null;
export const OPEN_LEAD_EVENT = 'ids-open-lead';
export function requestLead(id: string, start?: string, meetingId?: string) { leadIntent = { id, start, meetingId }; window.dispatchEvent(new Event(OPEN_LEAD_EVENT)); }
export function takeLeadIntent() { const i = leadIntent; leadIntent = null; return i; }
