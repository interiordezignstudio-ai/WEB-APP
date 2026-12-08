// Tasks & reminders — the same rules as the studio app (index.html, "Tasks & reminders").
/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterTaskChange } from './phone';
import { saveStudio, toast, uid } from './save';

export const REPEATS: [string, string][] = [['', 'No repeat'], ['daily', 'Every day'], ['weekdays', 'Mon–Sat'], ['weekly', 'Every week'], ['monthly', 'Every month'], ['yearly', 'Every year']];
export const WHEN: [string, string][] = [['hour', 'In 1 hour'], ['today6', 'Today 6 pm'], ['tomorrow', 'Tomorrow 10 am'], ['monday', 'Next Monday'], ['pick', 'Pick date & time'], ['none', 'No date']];

const pad2 = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const hm = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
export const getDateOffset = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().split('T')[0]; };
export const fmtDay = (s: string) => { const d = new Date(s.length === 10 ? `${s}T10:00` : s); return isNaN(+d) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };
export const fmtTime = (t: string) => new Date(`2000-01-01T${t}`).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

export function whenValue(key: string): [string, string] | null {
  const now = new Date(); const d = new Date(now);
  if (key === 'hour') { d.setMinutes(d.getMinutes() + 60 - (d.getMinutes() % 5)); return [ymd(d), hm(d)]; }
  if (key === 'today6') { if (now.getHours() < 18) return [ymd(now), '18:00']; const h = new Date(now.getTime() + 3600000); return [ymd(h), hm(h)]; }
  if (key === 'tomorrow') { d.setDate(d.getDate() + 1); return [ymd(d), '10:00']; }
  if (key === 'monday') { d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return [ymd(d), '10:00']; }
  if (key === 'none') return ['', ''];
  return null;
}

function nextRepeatDate(t: any) {
  const d = new Date(`${t.dueDate || ymd(new Date())}T${t.dueTime || '10:00'}`); const today = ymd(new Date());
  const step = () => {
    if (t.repeat === 'daily') d.setDate(d.getDate() + 1);
    else if (t.repeat === 'weekdays') { do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0); }
    else if (t.repeat === 'weekly') d.setDate(d.getDate() + 7);
    else if (t.repeat === 'monthly') d.setMonth(d.getMonth() + 1);
    else if (t.repeat === 'yearly') d.setFullYear(d.getFullYear() + 1);
  };
  step(); let guard = 0; while (ymd(d) < today && guard++ < 400) step();
  return ymd(d);
}

export const dueAt = (t: any) => (t.dueDate ? new Date(`${t.dueDate}T${t.dueTime || '23:59'}`) : null);
export const isAdmin = (me: any) => me.role === 'Principal / Admin';
export const isMine = (t: any, me: any) => (t.assigneeEmail ? t.assigneeEmail === me.email : isAdmin(me));
/** Linked to Google Tasks / Calendar: every change here is sent on to Google too. */
export const linkedToGoogle = (t: any) => !!(t.gtaskId || t.gcalId);

export function whenText(t: any) {
  if (!t.dueDate) return 'No date';
  const today = getDateOffset(0);
  const day = t.dueDate === today ? 'Today' : t.dueDate === getDateOffset(1) ? 'Tomorrow' : fmtDay(t.dueDate);
  return day + (t.dueTime ? ' · ' + fmtTime(t.dueTime) : '');
}

export function groupTasks(all: any[]) {
  const today = getDateOffset(0), tom = getDateOffset(1), week = getDateOffset(7); const now = Date.now();
  const open = all.filter(t => !t.done).sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || (a.dueTime || '99').localeCompare(b.dueTime || '99'));
  const late = (t: any) => { const d = dueAt(t); return !!d && d.getTime() < now; };
  const groups: [string, any[], boolean][] = [
    ['Important', open.filter(t => t.star), false],
    ['Overdue', open.filter(t => !t.star && late(t)), true],
    ['Today', open.filter(t => !t.star && t.dueDate === today && !late(t)), false],
    ['Tomorrow', open.filter(t => !t.star && t.dueDate === tom), false],
    ['This week', open.filter(t => !t.star && t.dueDate > tom && t.dueDate <= week), false],
    ['Later', open.filter(t => !t.star && t.dueDate > week), false],
    ['No date', open.filter(t => !t.star && !t.dueDate), false],
  ];
  const done = all.filter(t => t.done).sort((a, b) => String(b.doneAt || '').localeCompare(String(a.doneAt || ''))).slice(0, 30);
  return { groups: groups.filter(g => g[1].length), done };
}

// ---- changes (each one is a single save on the freshest data) ----
const findTask = (data: any, id: string) => (Array.isArray(data.tasks) ? data.tasks.find((x: any) => x.id === id) : null);

export function setDone(id: string, done: boolean) {
  let msg = '';
  const ok = saveStudio(data => {
    const t = findTask(data, id); if (!t) return false;
    if (!done) { t.done = false; delete t.doneAt; return; }
    if (t.repeat) {
      t.doneLog = (t.doneLog || []).concat([new Date().toISOString()]).slice(-50);
      t.dueDate = nextRepeatDate(t); t.done = false;
      msg = `Done ✓ · next: ${fmtDay(t.dueDate)}${t.dueTime ? ' ' + t.dueTime : ''}`;
    } else { t.done = true; t.doneAt = new Date().toISOString(); }
  });
  if (!ok) toast('Could not save. Please try again.'); else { if (msg) toast(msg); afterTaskChange(id); }
}

export function editTask(id: string, fields: Record<string, any>) {
  const ok = saveStudio(data => { const t = findTask(data, id); if (!t) return false; Object.assign(t, fields); });
  if (ok) afterTaskChange(id);
  return ok;
}

export function addTask(t: any) {
  return saveStudio(data => { if (!Array.isArray(data.tasks)) data.tasks = []; data.tasks.unshift(t); });
}

export function newTask(f: { title: string; who: string; date: string; time: string; clientId: string; repeat: string; star: boolean }, me: any) {
  const t: any = { id: uid('t'), title: f.title, assigneeEmail: f.who || me.email, dueDate: f.date, dueTime: f.time, done: false, clientId: f.clientId || '', repeat: f.repeat || '', star: !!f.star, createdAt: new Date().toISOString(), by: me.email };
  if (t.repeat && !t.dueDate) { t.dueDate = getDateOffset(0); t.dueTime = t.dueTime || '10:00'; }
  return t;
}

/** Delete a task the way the studio app does: it goes to Trash for 30 days. Undo puts it back. */
export function deleteTask(id: string, me: any) {
  let trashId = ''; let title = ''; let removed: any = null;
  const ok = saveStudio(data => {
    const list = Array.isArray(data.tasks) ? data.tasks : []; const idx = list.findIndex((x: any) => x.id === id);
    if (idx < 0) return false;
    const item = list[idx]; title = item.title; removed = item;
    data.tasks = list.filter((x: any) => x.id !== id);
    trashId = uid('tr');
    const keep = (Array.isArray(data.trash) ? data.trash : []).filter((e: any) => Date.now() - new Date(e.at).getTime() <= 30 * 86400000);
    data.trash = [{ id: trashId, at: new Date().toISOString(), by: me.email || '', label: `Task: ${item.title || '(no name)'}`, icon: '✓', extra: 0, where: '', parts: [{ t: 'arr', key: 'tasks', idx, item }] }, ...keep];
  });
  if (!ok) { toast('Could not delete. Please try again.'); return; }
  if (removed && removed.gtaskId) afterTaskChange(id, removed);
  toast(`Deleted “${title}” · kept in Trash for 30 days`, { label: 'Undo', run: () => undoDelete(trashId) });
}

function undoDelete(trashId: string) {
  saveStudio(data => {
    const e = (data.trash || []).find((x: any) => x.id === trashId); if (!e) return false;
    const p = e.parts[0]; if (!Array.isArray(data.tasks)) data.tasks = [];
    if (!data.tasks.some((x: any) => x.id === p.item.id)) data.tasks.splice(Math.min(p.idx, data.tasks.length), 0, p.item);
    data.trash = data.trash.filter((x: any) => x.id !== trashId);
  });
}
