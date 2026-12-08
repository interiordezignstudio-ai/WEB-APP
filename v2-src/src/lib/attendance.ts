/* eslint-disable @typescript-eslint/no-explicit-any */
// Attendance, daily work and salary — same records and rules as the studio app.
import { formatINR } from './home';
import { saveStudio, toast, uid } from './save';
import { getDateOffset } from './clients';
import { fmtDay } from './site';
import type { Spec } from './docspec';

export const ATT_STATUSES: [string, string, string][] = [['present', 'Present', '#0F7457'], ['site', 'On site', '#1D6A96'], ['wfh', 'Work from home', '#6D28D9'], ['half', 'Half day', '#B45309'], ['leave', 'Leave', '#B4233F'], ['absent', 'Absent', '#78716C'], ['holiday', 'Holiday / week off', '#57534E']];
export const attStatus = (k: string) => ATT_STATUSES.find(x => x[0] === k) || ATT_STATUSES[0];
export const dayKey = (iso: string) => { const d = new Date(iso); return isNaN(+d) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const attToday = () => dayKey(new Date().toISOString());
export const hhmm = (iso: string) => { const d = new Date(iso); return isNaN(+d) ? '' : d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); };
export const toTime = (iso: string) => { const d = new Date(iso); return isNaN(+d) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export function attHours(r: any) { if (!r || !r.inAt || !r.outAt) return 0; const h = (+new Date(r.outAt) - +new Date(r.inAt)) / 3600000; return h > 0 && h < 24 ? Math.round(h * 10) / 10 : 0; }
export const fmtH = (h: number) => (h ? `${Math.floor(h)}h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}m` : '—');
export function attMonthDays(month: string) { const [y, m] = month.split('-').map(Number); const n = new Date(y, m, 0).getDate(); return Array.from({ length: n }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`); }
const list = (s: any) => (Array.isArray(s.attendance) ? s.attendance : []);
export const attGet = (s: any, email: string, date: string) => list(s).find((r: any) => r.email === String(email).toLowerCase() && r.date === date);
export function attSummary(s: any, email: string, month: string) {
  const rs = list(s).filter((r: any) => r.email === email && String(r.date).startsWith(month)); const c = (k: string) => rs.filter((r: any) => r.status === k).length;
  return { present: c('present') + c('site') + c('wfh'), half: c('half'), leave: c('leave'), absent: c('absent'), hours: Math.round(rs.reduce((a: number, r: any) => a + attHours(r), 0) * 10) / 10, entries: rs.reduce((a: number, r: any) => a + (r.work || []).length, 0) };
}
export const monthTitle = (m: string) => new Date(m + '-01T00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

/** Changes only ever touch the signed-in person's own record for that day. */
function withMine(me: any, date: string, fn: (r: any, data: any) => void) {
  const email = String(me.email || '').toLowerCase();
  return saveStudio(data => {
    if (!Array.isArray(data.attendance)) data.attendance = [];
    let r = data.attendance.find((x: any) => x.email === email && x.date === date);
    if (!r) { r = { id: uid('att'), email, date, status: 'present', inAt: '', outAt: '', note: '', work: [] }; data.attendance.push(r); }
    if (!Array.isArray(r.work)) r.work = [];
    fn(r, data);
  });
}
export function checkIn(me: any) { let at = ''; withMine(me, attToday(), r => { r.inAt = new Date().toISOString(); at = r.inAt; if (!r.status || r.status === 'absent' || r.status === 'leave') r.status = 'present'; }); toast(`Checked in at ${hhmm(at)}`); }
export function checkOut(me: any) { let rec: any = null; withMine(me, attToday(), r => { r.outAt = new Date().toISOString(); rec = { ...r }; }); toast(`Checked out at ${hhmm(rec.outAt)} · ${fmtH(attHours(rec))}`); }
export function setTodayStatus(me: any, st: string) { withMine(me, attToday(), r => { r.status = st; }); toast(`Today: ${attStatus(st)[1]}`); }
export function addWork(me: any, text: string, clientId: string, hours: string) { const t = text.trim(); if (!t) return; withMine(me, attToday(), r => { r.work.push({ id: uid('w'), text: t, clientId: clientId || '', hours: Number(hours) || '' }); }); toast('Work added'); }
export function removeWork(me: any, date: string, id: string) {
  const email = String(me.email || '').toLowerCase();
  saveStudio(data => { const r = list(data).find((x: any) => x.email === email && x.date === date); if (!r) return false; r.work = (r.work || []).filter((w: any) => w.id !== id); });
}
export type DayDraft = { status: string; inT: string; outT: string; note: string; work: { id: string; text: string; clientId: string; hours: any }[] };
export function saveDay(me: any, date: string, d: DayDraft): string {
  const at = (tm: string) => { if (!tm) return ''; const x = new Date(`${date}T${tm}`); return isNaN(+x) ? '' : x.toISOString(); };
  const inAt = at(d.inT), outAt = at(d.outT);
  if (inAt && outAt && outAt <= inAt) return 'Check-out must be after check-in';
  withMine(me, date, r => { Object.assign(r, { status: d.status || 'present', inAt, outAt, note: d.note.trim(), work: d.work.filter(w => String(w.text || '').trim()).map(w => ({ id: w.id, text: String(w.text).trim(), clientId: w.clientId || '', hours: w.hours === '' ? '' : Number(w.hours) || '' })), editedAt: new Date().toISOString() }); });
  toast('Day saved'); return '';
}
export function clearDay(me: any, date: string) {
  const email = String(me.email || '').toLowerCase(); let snap: any = null, at = -1;
  saveStudio(data => { const l = list(data); at = l.findIndex((r: any) => r.email === email && r.date === date); if (at < 0) return false; snap = l[at]; data.attendance = l.filter((_: any, i: number) => i !== at); });
  if (!snap) return;
  toast('Day cleared', { label: 'Undo', run: () => saveStudio(data => { if (!Array.isArray(data.attendance)) data.attendance = []; if (!data.attendance.some((r: any) => r.email === email && r.date === date)) data.attendance.splice(Math.min(at, data.attendance.length), 0, snap); }) });
}
export function attCsv(s: any, email: string, month: string) {
  const stf = (s.staff || []).find((x: any) => x.email.toLowerCase() === email) || { name: email };
  const cn = (id: string) => ((s.clients || []).find((c: any) => c.id === id) || {}).name || '';
  const q = (v: any) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const lines = [['Date', 'Day', 'Status', 'Check in', 'Check out', 'Hours', 'Work done', 'Note'].map(q).join(',')];
  attMonthDays(month).forEach(d => { const r = attGet(s, email, d); const dt = new Date(d + 'T00:00'); lines.push([d, dt.toLocaleDateString('en-IN', { weekday: 'short' }), r ? attStatus(r.status)[1] : '', r && r.inAt ? hhmm(r.inAt) : '', r && r.outAt ? hhmm(r.outAt) : '', attHours(r) || '', r ? (r.work || []).map((w: any) => w.text + (w.clientId ? ` (${cn(w.clientId)})` : '') + (w.hours ? ` [${w.hours} h]` : '')).join('; ') : '', r ? r.note || '' : ''].map(q).join(',')); });
  download('﻿' + lines.join('\r\n'), `Attendance_${String(stf.name).replace(/[^\w]+/g, '_')}_${month}.csv`);
}
function download(text: string, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

// ---- salary ----
export const SAL_MODES = ['Bank transfer', 'UPI', 'Cash', 'Cheque'];
export const salSettings = (s: any) => s.salarySettings || { basis: 26, paidLeaves: 1 };
export const salProfile = (s: any, email: string) => (Array.isArray(s.salaryProfiles) ? s.salaryProfiles : []).find((x: any) => x.email === String(email).toLowerCase());
export const salRun = (s: any, email: string, month: string) => (Array.isArray(s.salaryRuns) ? s.salaryRuns : []).find((x: any) => x.email === String(email).toLowerCase() && x.month === month);
export function salCalc(s: any, email: string, month: string) {
  const run = salRun(s, email, month);
  if (run && run.paid && run.snap) return { ...run.snap, run, paid: true };
  const set = salSettings(s); const monthly = Number((salProfile(s, email) || {}).monthly) || 0;
  const rs = list(s).filter((r: any) => r.email === String(email).toLowerCase() && String(r.date).startsWith(month)); const c = (k: string) => rs.filter((r: any) => r.status === k).length;
  const absent = c('absent'), leave = c('leave'), half = c('half');
  const autoLop = absent + Math.max(0, leave - (Number(set.paidLeaves) || 0)) + half * 0.5;
  const lop = run && run.lop !== '' && run.lop !== undefined ? Number(run.lop) || 0 : autoLop;
  const basis = Number(set.basis) || 26; const perDay = monthly / basis; const lopAmt = Math.round(perDay * lop);
  const bonus = Number(run && run.bonus) || 0, deduct = Number(run && run.deduct) || 0;
  const net = Math.max(0, Math.round(monthly - lopAmt + bonus - deduct));
  return { monthly, basis, perDay: Math.round(perDay), present: c('present') + c('site') + c('wfh'), half, leave, absent, autoLop, lop, lopAmt, bonus, deduct, net, note: (run && run.note) || '', run, paid: false };
}
const ensureRun = (data: any, email: string, month: string) => {
  if (!Array.isArray(data.salaryRuns)) data.salaryRuns = [];
  let r = data.salaryRuns.find((x: any) => x.email === email && x.month === month);
  if (!r) { r = { id: uid('sal'), email, month, lop: '', bonus: '', deduct: '', note: '', paid: false }; data.salaryRuns.push(r); }
  return r;
};
export function setSalSetting(k: 'basis' | 'paidLeaves', v: string) { saveStudio(data => { if (!data.salarySettings) data.salarySettings = { basis: 26, paidLeaves: 1 }; data.salarySettings[k] = Number(v) || 0; }); }
export function setMonthly(email: string, v: string) { saveStudio(data => { if (!Array.isArray(data.salaryProfiles)) data.salaryProfiles = []; let pr = data.salaryProfiles.find((x: any) => x.email === email); if (!pr) { pr = { id: uid('sp'), email }; data.salaryProfiles.push(pr); } pr.monthly = Number(v) || 0; }); }
export function setRunField(email: string, month: string, k: 'lop' | 'bonus' | 'deduct', v: string) { saveStudio(data => { const r = ensureRun(data, email, month); r[k] = v === '' ? '' : Number(v) || 0; }); }
export function paySalary(email: string, month: string, p: { date: string; mode: string; ref: string; note: string }, me: any) {
  let net = 0;
  saveStudio(data => {
    const r = ensureRun(data, email, month); r.note = p.note.trim();
    const k: any = salCalc(data, email, month); net = k.net;
    const snap: any = { ...k }; delete snap.run; delete snap.paid;
    Object.assign(r, { paid: true, paidOn: p.date || getDateOffset(0), mode: p.mode, ref: p.ref.trim(), paidBy: me.email || '', snap });
  });
  toast(`Salary marked paid · ${formatINR(net)}`);
}
export function unpaySalary(email: string, month: string) { saveStudio(data => { const r = salRun(data, email, month); if (!r) return false; r.paid = false; delete r.snap; delete r.paidOn; }); toast('Marked as not paid'); }
export function salCsv(s: any, month: string) {
  const q = (v: any) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const lines = [['Staff', 'Email', 'Monthly salary', 'Present', 'Half days', 'Leave', 'Absent', 'Loss-of-pay days', 'Loss of pay', 'Bonus', 'Deductions', 'Net pay', 'Paid on', 'Mode', 'Reference'].map(q).join(',')];
  (s.staff || []).forEach((st: any) => { const k: any = salCalc(s, st.email, month); lines.push([st.name, st.email, k.monthly, k.present, k.half, k.leave, k.absent, k.lop, k.lopAmt, k.bonus, k.deduct, k.net, k.paid ? k.run.paidOn : '', k.paid ? k.run.mode : '', k.paid ? k.run.ref : ''].map(q).join(',')); });
  download('﻿' + lines.join('\r\n'), `Salary_${month}.csv`);
}

/** Salary slip (preview + PDF) — the studio app's salSlipSpec. */
export function salSlipSpec(s: any, email: string, month: string): Spec {
  const e = String(email).toLowerCase();
  const st = (s.staff || []).find((x: any) => String(x.email).toLowerCase() === e) || { name: e, email: e };
  const k: any = salCalc(s, e, month);
  const rows: any[] = [
    { cells: ['Monthly salary', formatINR(k.monthly)] },
    { cells: [{ main: 'Loss of pay', sub: `${k.lop} day(s) × ${formatINR(k.perDay)} per day` }, `− ${formatINR(k.lopAmt)}`] },
  ];
  if (k.bonus) rows.push({ cells: ['Bonus / incentive', formatINR(k.bonus)] });
  if (k.deduct) rows.push({ cells: ['Deductions / advance', `− ${formatINR(k.deduct)}`] });
  return {
    title: 'SALARY SLIP', docTitle: `Salary slip — ${st.name} — ${monthTitle(month)}`, filename: `Salary_${String(st.name).replace(/[^\w]+/g, '_')}_${month}`,
    info: { leftLabel: 'Employee', leftName: st.name, leftSub: [st.role, st.email].filter(Boolean).join(' · '), rightLabel: 'Salary for', rightLines: [monthTitle(month), k.paid ? `Paid on ${fmtDay(k.run.paidOn)}${k.run.mode ? ' · ' + k.run.mode : ''}` : 'Not paid yet', k.paid && k.run.ref ? `Ref: ${k.run.ref}` : ''].filter(Boolean) },
    blocks: [
      { type: 'table', cols: [{ label: 'Description', w: 130 }, { label: 'Amount', w: 56, align: 'right' }], rows },
      { type: 'totals', rows: [['Net pay', formatINR(k.net), { bold: true, fill: '#F8E9DF', color: '#A44A22' }]] },
      { type: 'text', text: `Attendance: ${k.present} present, ${k.half} half day(s), ${k.leave} leave, ${k.absent} absent. Working days basis: ${k.basis}.${k.note ? ' Note: ' + k.note : ''}` },
    ],
    signatures: ['Employee signature', `For ${(s.studioProfile || {}).name || 'Studio'}`],
  };
}
