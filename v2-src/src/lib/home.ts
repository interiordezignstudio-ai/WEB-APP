// Home screen numbers — the same calculations as renderDashboard() in the studio app (index.html).
// Works on a private copy of the saved data; nothing here is ever written back.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { scoped, staffPerms, type Perms } from './access';
import { clientFinance } from './clients';
import { attGet, attStatus, hhmm } from './attendance';

const LEGACY_LEAD_STAGE: Record<string, string> = { 'Discovery Call': 'Interested', 'Site Visit Done': 'Meeting Done', 'BOQ Shared': 'Estimate Sent' };
const CLOSED_LEAD_STAGES = ['Closed Won', 'Not Interested'];
const EXEC_STAGES = ['2D/3D Design & Approval', 'Civil & False Ceiling', 'Modular Carcass & Carpentry', 'Laminate / PU / Painting', 'Handover & Snag Clearance'];
export const STAGE_SHORT = ['Design', 'Civil & Ceiling', 'Carpentry', 'Finishes', 'Handover'];

export const formatINR = (n: any) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
export const formatLakhs = (n: any) => { const v = Number(n) || 0; return v >= 100000 ? '₹' + (v / 100000).toFixed(2).replace(/\.00$/, '') + ' L' : formatINR(v); };
const getDateOffset = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().split('T')[0]; };
const parseDT = (s: any) => { if (!s) return null; const d = new Date(String(s).length === 10 ? `${s}T10:00` : String(s).replace(/([+-]\d\d)(\d\d)$/, '$1:$2')); return isNaN(+d) ? null : d; };
const atTime = (daysAhead: number, h: number, m = 0) => { const d = new Date(); d.setDate(d.getDate() + daysAhead); d.setHours(h, m, 0, 0); return d; };
const gst = (i: any) => (i && typeof i.gstAmount === 'number' ? i.gstAmount : (Number(i && i.taxableAmount) || 0) * 0.18);
export const invoiceGross = (i: any) => (Number(i.taxableAmount) || 0) + gst(i);

export type Due = { text: string; tone: '' | 'late' | 'today' };
export function relDay(dateStr: string): Due {
  if (!dateStr) return { text: 'No date', tone: '' };
  const today = getDateOffset(0);
  if (dateStr === today) return { text: 'Today', tone: 'today' };
  if (dateStr < today) { const days = Math.round((+new Date(today) - +new Date(dateStr)) / 86400000); return { text: days === 1 ? 'Yesterday' : `${days} days late`, tone: 'late' }; }
  if (dateStr === getDateOffset(1)) return { text: 'Tomorrow', tone: '' };
  return { text: new Date(dateStr + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), tone: '' };
}
export function whenLabel(at: any): Due {
  const d = parseDT(at); if (!d) return { text: 'Not set', tone: '' };
  const now = new Date();
  const t = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const dayDiff = Math.round((+new Date(d.toDateString()) - +new Date(now.toDateString())) / 86400000);
  if (d < now) {
    const mins = Math.round((+now - +d) / 60000);
    if (mins < 60) return { text: `${mins} min late`, tone: 'late' };
    if (mins < 24 * 60 && dayDiff === 0) return { text: `${Math.round(mins / 60)} h late`, tone: 'late' };
    if (dayDiff === -1) return { text: `Yesterday ${t}`, tone: 'late' };
    return { text: `${-dayDiff} days late`, tone: 'late' };
  }
  if (dayDiff === 0) return { text: `Today ${t}`, tone: 'today' };
  if (dayDiff === 1) return { text: `Tomorrow ${t}`, tone: '' };
  return { text: `${d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}, ${t}`, tone: '' };
}
function normalizeLead(l: any) {
  if (LEGACY_LEAD_STAGE[l.stage]) l.stage = LEGACY_LEAD_STAGE[l.stage];
  if (!l.stage) l.stage = 'New Enquiry';
  if (!Array.isArray(l.activities)) l.activities = [];
  if (!Array.isArray(l.meetings)) l.meetings = [];
  return l;
}
function leadNext(l: any) {
  if (CLOSED_LEAD_STAGES.includes(l.stage)) return null;
  if (l.next && l.next.at) return l.next;
  if (l.followup) return { type: 'followup', at: `${l.followup}T10:00`, label: 'Follow up' };
  return { type: 'call', at: '', label: 'First call' };
}
const itemCount = (ver: any) => (ver && ver.rooms || []).reduce((n: number, r: any) => n + (r.items || []).length, 0);

export type Row = { key: string; title: string; sub: string; due: Due; tone: 'blue' | 'green' | 'clay' | 'rose'; phone?: string };
export type Tile = { label: string; value: string; foot: string; to: string; tone?: 'late' };
export type HomeModel = {
  perms: Perms; firstName: string; greet: string; summary: string; tiles: Tile[]; attention: Row[];
  tasksTitle: string; tasks: { id: string; title: string; who: string; client: string; done: boolean; google: boolean; due: Due }[];
  followups: { id: string; name: string; sub: string; due: Due }[] | null;
  projects: { id: string; name: string; stage: string; pct: number; due: number | null }[] | null;
  /** which Home this person gets: 'admin' (manages the team), 'sales' (works leads), or the standard one */
  kind: 'admin' | 'sales' | 'standard';
  sales: { calls: Row[]; newLeads: Row[]; dueTasks: HomeModel['tasks'] } | null;
  admin: { staff: StaffRow[]; clients: ClientRow[]; payments: PayRow[]; payTotal: number; toBillTotal: number } | null;
};
export type StaffRow = { email: string; name: string; role: string; day: Due; chips: Due[] };
export type ClientRow = { id: string; name: string; stage: string; pct: number; contract: number; received: number; due: number; status: string };
export type PayRow = { id: string; name: string; due: number; sub: string; toBill: number };

export function homeModel(state: any, staff: any): HomeModel {
  const perms = staffPerms(state, staff);
  const sc = scoped(state, staff);
  const leads = sc.leads.map(normalizeLead);
  const clients = sc.clients.map((c: any) => { if (!c.status) c.status = 'Active'; if (!c.stage) c.stage = EXEC_STAGES[0]; return c; });
  const tasks = sc.tasks;
  const invoices = state.invoices || [];
  const today = getDateOffset(0);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = String(staff.name || '').split(/\s+/)[0];
  const staffName = (e: string) => ((state.staff || []).find((s: any) => s.email === e) || {}).name || e || '';

  const openLeads = leads.filter((l: any) => !CLOSED_LEAD_STAGES.includes(l.stage));
  const pipelineVal = openLeads.reduce((s: number, l: any) => s + (Number(l.budget) || 0), 0);
  const nowD = new Date();
  const dueLeads = openLeads.filter((l: any) => { const n = leadNext(l); return n && n.at && n.type !== 'meeting' && (parseDT(n.at) as Date) <= nowD; })
    .sort((a: any, b: any) => String(leadNext(a).at).localeCompare(String(leadNext(b).at)));
  const meetingsToday: any[] = []; const meetingsToCheck: any[] = [];
  openLeads.forEach((l: any) => (l.meetings || []).filter((m: any) => m.status === 'scheduled').forEach((m: any) => {
    const st = parseDT(m.start); if (!st) return;
    if (st.toDateString() === nowD.toDateString() && st > nowD) meetingsToday.push({ l, m });
    else if (st < nowD) meetingsToCheck.push({ l, m });
  }));
  const activeClients = clients.filter((c: any) => c.status === 'Active');
  const clientIds = new Set(clients.map((c: any) => c.id));
  const myInvoices = invoices.filter((i: any) => !i.clientId || clientIds.has(i.clientId) || staff.scope === 'All Records');
  const unpaidSent = myInvoices.filter((i: any) => i.status === 'Sent');
  const dueVal = unpaidSent.reduce((s: number, i: any) => s + invoiceGross(i), 0);
  const drafts = myInvoices.filter((i: any) => i.status === 'Draft');
  const openTasks = tasks.filter((t: any) => !t.done);
  const lateTasks = openTasks.filter((t: any) => t.dueDate && t.dueDate < today);
  const todayTasks = openTasks.filter((t: any) => t.dueDate === today);
  const boqs = state.boqs || {};
  const awaitingApproval = perms.tabs.includes('boq')
    ? activeClients.filter((c: any) => { const b = boqs[c.id]; return b && !b.approvedVersion && b.versions && itemCount(b.versions[b.activeVersion || 'A']) > 0; })
    : [];

  const attnCount = dueLeads.length + meetingsToCheck.length + meetingsToday.length + lateTasks.length + (perms.canSeeFinance ? unpaidSent.length : 0) + awaitingApproval.length;
  const dateLabel = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  const summary = `${dateLabel}. ${attnCount ? `${attnCount} thing${attnCount === 1 ? '' : 's'} need${attnCount === 1 ? 's' : ''} your attention.` : 'You are all caught up.'}`;

  const tiles: Tile[] = [];
  if (perms.tabs.includes('clients')) tiles.push({ label: 'Active projects', value: String(activeClients.length), foot: activeClients.length ? `${clients.length - activeClients.length} on hold / completed` : 'No active projects', to: 'clients' });
  if (perms.tabs.includes('leads')) tiles.push({ label: 'Open leads', value: String(openLeads.length), foot: perms.canSeeMoney ? `Pipeline ${formatLakhs(pipelineVal)}` : `${dueLeads.length} follow-ups due`, to: 'leads' });
  if (perms.canSeeFinance && perms.tabs.includes('billing')) tiles.push({ label: 'Payment due', value: formatLakhs(dueVal), foot: unpaidSent.length ? `${unpaidSent.length} bill${unpaidSent.length === 1 ? '' : 's'} sent, not paid` : (drafts.length ? `${drafts.length} draft bill${drafts.length === 1 ? '' : 's'} to send` : 'Nothing pending'), to: 'billing' });
  tiles.push({ label: 'Tasks due', value: String(todayTasks.length + lateTasks.length), foot: lateTasks.length ? `${lateTasks.length} overdue` : `${openTasks.length} open in total`, to: 'tasks', tone: lateTasks.length ? 'late' : undefined });

  const attention: Row[] = [];
  meetingsToCheck.forEach(({ l, m }) => attention.push({ key: 'mc' + m.id, title: `How did the ${String(m.kind || 'meeting').toLowerCase()} with ${l.name} go?`, sub: 'Mark done, rescheduled or no-show', due: { text: whenLabel(m.start).text.replace(' late', ' ago'), tone: 'late' }, tone: 'blue' }));
  meetingsToday.forEach(({ l, m }) => attention.push({ key: 'mt' + m.id, title: `${m.kind} with ${l.name}`, sub: m.location || (m.meetLink ? 'Google Meet' : ''), due: whenLabel(m.start), tone: 'green' }));
  dueLeads.forEach((l: any) => { const n = leadNext(l); attention.push({ key: 'ld' + l.id, title: `${n.label} — ${l.name}`, sub: l.stage, due: whenLabel(n.at), tone: 'clay', phone: l.phone }); });
  lateTasks.forEach((t: any) => attention.push({ key: 'tk' + t.id, title: t.title, sub: `Task · ${staffName(t.assigneeEmail)}`, due: relDay(t.dueDate), tone: 'rose' }));
  if (perms.canSeeFinance) unpaidSent.forEach((i: any) => attention.push({ key: 'iv' + i.id, title: `Collect ${formatINR(invoiceGross(i))}`, sub: `${i.invoiceNo} · ${String(i.clientName || '').replace(/\s*\(.*\)$/, '')}`, due: { text: 'Bill sent', tone: '' }, tone: 'blue' }));
  awaitingApproval.forEach((c: any) => attention.push({ key: 'ap' + c.id, title: 'Get estimate approved', sub: `${c.name} · no option approved yet`, due: { text: 'Estimate', tone: '' }, tone: 'green' }));

  const sortedTasks = tasks.slice().sort((a: any, b: any) => (Number(!!a.done) - Number(!!b.done)) || String(a.dueDate).localeCompare(String(b.dueDate))).slice(0, 8)
    .map((t: any) => { const cl = t.clientId && (state.clients || []).find((c: any) => c.id === t.clientId); return { id: t.id, title: t.title, who: staffName(t.assigneeEmail), client: cl ? cl.name : '', done: !!t.done, google: !!(t.gtaskId || t.gcalId), due: t.done ? { text: 'Done', tone: '' as const } : relDay(t.dueDate) }; });

  let followups = null;
  if (perms.tabs.includes('leads')) {
    const soon = atTime(2, 23, 59);
    const upcoming = openLeads.filter((l: any) => { const n = leadNext(l); return n && n.at && (parseDT(n.at) as Date) <= soon; }).sort((a: any, b: any) => String(leadNext(a).at).localeCompare(String(leadNext(b).at)));
    const list = upcoming.length ? upcoming : openLeads.slice(0, 4);
    followups = list.slice(0, 6).map((l: any) => { const n = leadNext(l); return { id: l.id, name: l.name, sub: [l.property, l.location, perms.canSeeMoney && l.budget ? formatLakhs(l.budget) : ''].filter(Boolean).join(' · '), due: n && n.at ? whenLabel(n.at) : { text: 'Call now', tone: 'today' as const } }; });
  }

  let projects = null;
  if (perms.tabs.includes('clients')) {
    const money = state.money || [];
    projects = activeClients.slice(0, 6).map((c: any) => {
      const idx = Math.max(0, EXEC_STAGES.indexOf(c.stage));
      let due: number | null = null;
      if (perms.canSeeFinance) {
        const billed = invoices.filter((i: any) => i.clientId === c.id && (i.status === 'Sent' || i.status === 'Paid')).reduce((s: number, i: any) => s + invoiceGross(i), 0);
        const received = money.filter((m: any) => m.dir === 'in' && m.clientId === c.id).reduce((s: number, m: any) => s + (Number(m.amount) || 0), 0);
        due = Math.max(0, billed - received);
      }
      return { id: c.id, name: c.name, stage: STAGE_SHORT[idx], pct: Math.round(((idx + 0.5) / EXEC_STAGES.length) * 100), due };
    });
  }

  const kind: HomeModel['kind'] = perms.canManageTeam && perms.tabs.includes('team') ? 'admin' : perms.tabs.includes('leads') ? 'sales' : 'standard';
  const taskRow = (t: any) => { const cl = t.clientId && (state.clients || []).find((c: any) => c.id === t.clientId); return { id: t.id, title: t.title, who: staffName(t.assigneeEmail), client: cl ? cl.name : '', done: !!t.done, google: !!(t.gtaskId || t.gcalId), due: t.done ? { text: 'Done', tone: '' as const } : relDay(t.dueDate) }; };
  const ago = (at: any): Due => { const d = parseDT(at); if (!d) return { text: 'New', tone: 'today' }; const mins = Math.max(0, Math.round((+nowD - +d) / 60000)); return { text: mins < 60 ? `${mins} min ago` : mins < 24 * 60 ? `${Math.round(mins / 60)} h ago` : `${Math.round(mins / 1440)} day${Math.round(mins / 1440) === 1 ? '' : 's'} ago`, tone: mins < 24 * 60 ? 'today' : '' }; };

  let sales: HomeModel['sales'] = null;
  if (kind === 'sales') {
    const calls: Row[] = [];
    meetingsToCheck.forEach(({ l, m }) => calls.push({ key: 'mc' + m.id, title: `How did the ${String(m.kind || 'meeting').toLowerCase()} with ${l.name} go?`, sub: 'Mark done, rescheduled or no-show', due: { text: whenLabel(m.start).text.replace(' late', ' ago'), tone: 'late' }, tone: 'blue', phone: l.phone }));
    meetingsToday.forEach(({ l, m }) => calls.push({ key: 'mt' + m.id, title: `${m.kind} with ${l.name}`, sub: m.location || (m.meetLink ? 'Google Meet' : ''), due: whenLabel(m.start), tone: 'green', phone: l.phone }));
    dueLeads.forEach((l: any) => { const n = leadNext(l); calls.push({ key: 'ld' + l.id, title: `${n.label} — ${l.name}`, sub: [l.stage, l.property, l.location].filter(Boolean).join(' · '), due: whenLabel(n.at), tone: 'clay', phone: l.phone }); });
    const fresh = openLeads.filter((l: any) => l.stage === 'New Enquiry').sort((a: any, b: any) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const newLeads: Row[] = fresh.slice(0, 8).map((l: any) => ({ key: 'nl' + l.id, title: l.name, sub: [l.property, l.location, l.source, perms.canSeeMoney && l.budget ? formatLakhs(l.budget) : ''].filter(Boolean).join(' · '), due: ago(l.createdAt), tone: 'green', phone: l.phone }));
    const dueTasks = openTasks.filter((t: any) => t.dueDate && t.dueDate <= today).sort((a: any, b: any) => String(a.dueDate).localeCompare(String(b.dueDate))).map(taskRow);
    sales = { calls, newLeads, dueTasks };
    // "Coming up" on the sales Home lists only what is still ahead (late calls are already in Calls due)
    if (followups) followups = openLeads.filter((l: any) => { const n = leadNext(l); const d = n && n.at ? parseDT(n.at) : null; return d && d > nowD; })
      .sort((a: any, b: any) => String(leadNext(a).at).localeCompare(String(leadNext(b).at))).slice(0, 6)
      .map((l: any) => { const n = leadNext(l); return { id: l.id, name: l.name, sub: [n.label, l.property, l.location].filter(Boolean).join(' · '), due: whenLabel(n.at) }; });
    const newToday = fresh.filter((l: any) => { const d = parseDT(l.createdAt); return d && d.toDateString() === nowD.toDateString(); }).length;
    tiles.length = 0;
    tiles.push({ label: 'Calls due', value: String(dueLeads.length), foot: dueLeads.length ? 'Call them now' : 'No calls pending', to: 'leads', tone: dueLeads.length ? 'late' : undefined });
    tiles.push({ label: 'New leads', value: String(fresh.length), foot: newToday ? `${newToday} came in today` : 'Not called yet', to: 'leads' });
    tiles.push({ label: 'Meetings today', value: String(meetingsToday.length), foot: meetingsToCheck.length ? `${meetingsToCheck.length} to update` : `${openLeads.length} open leads`, to: 'leads' });
    tiles.push({ label: 'Tasks due', value: String(todayTasks.length + lateTasks.length), foot: lateTasks.length ? `${lateTasks.length} overdue` : `${openTasks.length} open in total`, to: 'tasks', tone: lateTasks.length ? 'late' : undefined });
  }

  let admin: HomeModel['admin'] = null;
  if (kind === 'admin') {
    const allTasks = state.tasks || []; const allLeads = (state.leads || []).map(normalizeLead);
    const staffRows: StaffRow[] = (state.staff || []).map((st: any) => {
      const em = String(st.email || '').toLowerCase();
      const r = attGet(state, em, today);
      const day: Due = r && r.inAt ? { text: r.outAt ? `${hhmm(r.inAt)} – ${hhmm(r.outAt)}` : `In ${hhmm(r.inAt)}`, tone: r.outAt ? '' : 'today' } : r && r.status && r.status !== 'present' ? { text: attStatus(r.status)[1], tone: '' } : { text: 'Not checked in', tone: 'late' };
      const mine = allTasks.filter((t: any) => !t.done && String(t.assigneeEmail || '').toLowerCase() === em);
      const late = mine.filter((t: any) => t.dueDate && t.dueDate < today).length;
      const own = allLeads.filter((l: any) => String(l.ownerEmail || '').toLowerCase() === em && !CLOSED_LEAD_STAGES.includes(l.stage));
      const callsDue = own.filter((l: any) => { const n = leadNext(l); return n && n.at && n.type !== 'meeting' && (parseDT(n.at) as Date) <= nowD; }).length;
      const callsToday = allLeads.reduce((n: number, l: any) => n + (l.activities || []).filter((a: any) => a.type === 'call' && String(a.by || '').toLowerCase() === em && (parseDT(a.at) as Date)?.toDateString() === nowD.toDateString()).length, 0);
      const work = r ? (r.work || []).length : 0;
      const chips: Due[] = [];
      if (own.length || callsToday) chips.push({ text: `${callsToday} call${callsToday === 1 ? '' : 's'} today`, tone: '' });
      if (callsDue) chips.push({ text: `${callsDue} call${callsDue === 1 ? '' : 's'} due`, tone: 'late' });
      if (late) chips.push({ text: `${late} task${late === 1 ? '' : 's'} late`, tone: 'late' });
      else if (mine.length) chips.push({ text: `${mine.length} task${mine.length === 1 ? '' : 's'} open`, tone: '' });
      if (work) chips.push({ text: `${work} work entr${work === 1 ? 'y' : 'ies'}`, tone: '' });
      return { email: em, name: st.name || em, role: st.role || '', day, chips };
    });
    const fins = clients.filter((c: any) => c.status === 'Active' || c.status === 'On Hold').map((c: any) => ({ c, f: clientFinance(state, c) }));
    const clientRows: ClientRow[] = fins.map(({ c, f }: any) => { const idx = Math.max(0, EXEC_STAGES.indexOf(c.stage)); return { id: c.id, name: c.name, stage: STAGE_SHORT[idx], pct: Math.round(((idx + 0.5) / EXEC_STAGES.length) * 100), contract: f.isApproved ? f.contract : 0, received: f.received, due: f.due, status: c.status }; });
    const payRows: PayRow[] = clients.map((c: any) => ({ c, f: clientFinance(state, c) })).filter(({ f }: any) => f.due > 0)
      .sort((a: any, b: any) => b.f.due - a.f.due)
      .map(({ c, f }: any) => { const open = f.invoices.filter((i: any) => i.status === 'Sent'); return { id: c.id, name: c.name, due: f.due, toBill: f.toBill, sub: open.length ? `${open.map((i: any) => i.invoiceNo).join(', ')} sent, not paid` : `Billed ${formatLakhs(f.billed)} · received ${formatLakhs(f.received)}` }; });
    admin = { staff: staffRows, clients: clientRows, payments: payRows, payTotal: payRows.reduce((t, r) => t + r.due, 0), toBillTotal: fins.reduce((t: number, x: any) => t + x.f.toBill, 0) };
  }

  return { kind, sales, admin, perms, firstName, greet, summary, tiles, attention, tasksTitle: staff.scope === 'All Records' ? 'Team tasks' : 'My tasks', tasks: sortedTasks, followups, projects };
}
