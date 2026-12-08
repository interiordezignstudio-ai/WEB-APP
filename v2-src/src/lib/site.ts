// Site & Timeline, ported from the studio app (index.html: TL_TEMPLATE, phaseState, savePhase, siteDeployments,
// saveSiteVendor, CK_TEMPLATE…). Same records on the client: timeline, siteVendors, checklist.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { saveStudio, toast, uid } from './save';
import { firstNameOf, getDateOffset } from './clients';
import type { Spec } from './docspec';

export const TL_TEMPLATE: [string, number, number][] = [
  ['Site measurement & design sign-off', 0, 7], ['Material ordering (ply, laminates, hardware)', 5, 7], ['Demolition & civil work', 7, 7],
  ['Electrical & plumbing (concealed)', 12, 8], ['False ceiling', 19, 8], ['Carpentry & modular units', 20, 25], ['Tiling & flooring', 26, 8],
  ['Painting — putty & primer', 34, 6], ['Laminate / PU / veneer finishing', 40, 10], ['Lights, fixtures & hardware fitting', 48, 5],
  ['Final paint coat & touch-ups', 52, 4], ['Deep cleaning & snag list', 56, 3], ['Handover', 59, 1],
];
export const CK_TEMPLATE: Record<string, string[]> = {
  'Before work starts': ['Society NOC / work permission taken', 'Before-work photos & video of the site', 'Approved drawings & selections available on site', 'Lockable material storage arranged', 'Electricity & water connection available', 'Floor & fixtures protected with sheets'],
  'Civil & demolition': ['Demolition only as marked on the drawing', 'Wall chasing marked & approved', 'Waterproofing in wet areas (2 coats + 48 h ponding test)', 'Debris cleared every day'],
  'Electrical': ['Point layout marked & approved by client', 'FR wires as per spec, colour-coded', 'Separate circuits for AC, geyser & kitchen', 'DB labelled', 'All points tested before ceiling is closed'],
  'Plumbing': ['Pressure test of concealed lines (24 h)', 'Hot & cold lines correct', 'Floor trap slopes checked', 'Geyser & washing machine points provided'],
  'False ceiling': ['Frame level checked', 'AC & light cut-outs as per layout', 'Access panel for AC / valves', 'Cove light gap correct'],
  'Carpentry & modular': ['Measurements re-checked on site', 'BWP ply in kitchen & wet areas', 'Edge banding on all edges', 'Hardware brand as approved', 'Shutters aligned & gaps uniform', 'Soft-close channels & hinges tested'],
  'Tiling & flooring': ['Tiles from the same batch', 'Level & joint spacers used', 'Hollow-sound tap test done', 'Grouting & cleaning done'],
  'Painting': ['Putty & sanding smooth', 'Colour shades as approved', 'Furniture & fixtures masked', 'Final coat after all carpentry'],
  'Handover': ['All lights & switches working', 'Taps, flush & drains checked', 'All shutters & drawers smooth', 'Snag list closed', 'Deep cleaning done', 'Warranty cards, manuals & keys handed over', 'Handover photos taken'],
};
export const PHASE_STATUSES = ['Not started', 'In progress', 'Done'];
export const TL_COLORS: Record<string, string> = { 'Done': '#0F7457', 'In progress': '#D98A3D', 'Delayed': '#B4233F', 'Not started': '#A8A29E' };

const pad2 = (n: number) => String(n).padStart(2, '0');
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const parse = (iso: any) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
export function addDays(iso: string, n: number) { const d = parse(iso) || new Date(); d.setDate(d.getDate() + n); return isoDay(d); }
export function daysBetween(a: string, b: string) { const x = parse(a), y = parse(b); return x && y ? Math.round((+y - +x) / 86400000) : 0; }
export const shortDay = (iso: string) => { const d = parse(iso); return d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''; };
export const fmtDay = (iso: string) => { const d = parse(iso); return d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
export function phaseState(ph: any) {
  if (ph.status === 'Done') return 'Done';
  if (ph.end && ph.end < isoDay(new Date())) return 'Delayed';
  return ph.status || 'Not started';
}
export function tlRange(tl: any[]) { const s = tl.map(p => p.start).filter(Boolean).sort(); const e = tl.map(p => p.end).filter(Boolean).sort(); return { from: s[0], to: e[e.length - 1] }; }
export const siteRights = (perms: any, staff: any) => ({ editSite: Boolean(perms.canEditClients || perms.canEditBoq || (staff && staff.role === 'Site Supervisor')) });

export function siteDeployments(state: any, c: any) {
  const today = isoDay(new Date()); const in14 = addDays(today, 14);
  const vById = (id: string) => (state.vendors || []).find((v: any) => v.id === id);
  const out: any[] = [];
  (c.timeline || []).forEach((p: any) => (p.vendorIds || []).forEach((vid: string) => {
    const v = vById(vid); if (!v) return;
    const when = p.status === 'Done' || p.end < today ? 'done' : p.start <= today ? 'now' : p.start <= in14 ? 'soon' : 'later';
    out.push({ p, v, when, confirmed: Boolean(p.confirmed && p.confirmed[vid]) });
  }));
  (c.siteVendors || []).forEach((sv: any) => {
    const v = vById(sv.vendorId); if (!v) return;
    const p = { id: sv.id, name: sv.work || v.trade || 'Site work', start: sv.from || '', end: sv.to || '', extra: true };
    const when = sv.done || (p.end && p.end < today) ? 'done' : (!p.start || p.start <= today) ? 'now' : p.start <= in14 ? 'soon' : 'later';
    out.push({ p, v, when, confirmed: Boolean(sv.confirmed), extra: true });
  });
  return out.sort((a, b) => String(a.p.start).localeCompare(String(b.p.start)));
}
export function depWaText(state: any, c: any, p: any, v: any, me: any) {
  const sign = `– ${firstNameOf((me || {}).name || '')}, ${(state.studioProfile || {}).name || ''}`;
  if (!p.start) return `Namaste ${firstNameOf(v.name)}, please come to site for ${p.name}.\nSite: ${c.name}${c.address ? ', ' + c.address : ''}\nPlease confirm when you can start.\n${sign}`;
  return `Namaste ${firstNameOf(v.name)}, please come to site for ${p.name} from ${fmtDay(p.start)}${p.end ? ` to ${fmtDay(p.end)}` : ''}.\nSite: ${c.name}${c.address ? ', ' + c.address : ''}\nPlease confirm your dates.\n${sign}`;
}

// ---- changes ----
function onClient(id: string, fn: (c: any, data: any) => void | false) {
  return saveStudio(data => { const c = (data.clients || []).find((x: any) => x.id === id); if (!c) return false; return fn(c, data); });
}
function trashNested(data: any, c: any, field: string, idx: number, item: any, label: string, icon: string, me: any) {
  const id = uid('tr');
  const keep = (Array.isArray(data.trash) ? data.trash : []).filter((e: any) => Date.now() - new Date(e.at).getTime() <= 30 * 86400000);
  data.trash = [{ id, at: new Date().toISOString(), by: me.email || '', label: `${label}: ${item.name || item.text || item.work || '(no name)'}`, icon, extra: 0, where: `in ${c.name}`, parts: [{ t: 'nest', key: 'clients', pid: c.id, pname: c.name, field, idx, item }] }, ...keep];
  return id;
}
function undoTrash(trashId: string) {
  return () => saveStudio(data => {
    const e = (data.trash || []).find((x: any) => x.id === trashId); if (!e) return false; const p = e.parts[0];
    const c = (data.clients || []).find((x: any) => x.id === p.pid); if (!c) return false;
    if (!Array.isArray(c[p.field])) c[p.field] = [];
    if (!c[p.field].some((n: any) => n.id === p.item.id)) c[p.field].splice(Math.min(p.idx, c[p.field].length), 0, p.item);
    data.trash = data.trash.filter((x: any) => x.id !== trashId);
  });
}
function removeNested(clientId: string, field: string, itemId: string, label: string, icon: string, me: any, done: string) {
  let tid = '';
  const ok = onClient(clientId, (c, data) => {
    const list = Array.isArray(c[field]) ? c[field] : []; const idx = list.findIndex((x: any) => x.id === itemId); if (idx < 0) return false;
    const item = list[idx]; c[field] = list.filter((x: any) => x !== item);
    tid = trashNested(data, c, field, idx, item, label, icon, me);
  });
  if (ok) toast(`${done} · kept in Trash for 30 days`, { label: 'Undo', run: undoTrash(tid) }); else toast('Could not delete. Please try again.');
}

export function makeStandardTimeline(clientId: string, start: string) {
  const s = start || getDateOffset(3);
  return onClient(clientId, c => {
    c.timeline = TL_TEMPLATE.map(([name, off, dur]) => ({ id: uid('ph'), name, start: addDays(s, off), end: addDays(s, off + dur - 1), status: 'Not started', vendorIds: [], note: '', client: true }));
    if (!c.startDate) c.startDate = s;
  }) && (toast('Standard timeline created — adjust dates and assign vendors'), true);
}
export type PhaseDraft = { name: string; start: string; end: string; status: string; vendorIds: string[]; note: string; client: boolean };
export function newPhase(c: any): PhaseDraft {
  const last = (c.timeline || []).slice().sort((a: any, b: any) => String(b.end).localeCompare(String(a.end)))[0];
  const start = last ? addDays(last.end, 1) : (c.startDate || getDateOffset(3));
  return { name: '', start, end: addDays(start, 6), status: 'Not started', vendorIds: [], note: '', client: true };
}
/** Save a phase like savePhase; `shift` moves later phases by as many days as the start moved. */
export function savePhase(clientId: string, id: string | null, origStart: string, d: PhaseDraft, shift: boolean) {
  const name = d.name.trim();
  if (!name) { toast('Enter the phase name'); return false; }
  if (!d.start || !d.end) { toast('Pick start and end dates'); return false; }
  const v = { ...d, name, end: d.end < d.start ? d.start : d.end };
  const ok = onClient(clientId, c => {
    c.timeline = c.timeline || [];
    if (id) {
      const p = c.timeline.find((x: any) => x.id === id); if (!p) return false;
      const n = shift ? daysBetween(origStart, v.start) : 0;
      if (n) c.timeline.forEach((x: any) => { if (x !== p && x.start > origStart) { x.start = addDays(x.start, n); x.end = addDays(x.end, n); } });
      Object.assign(p, v);
    } else c.timeline.push(Object.assign({ id: uid('ph') }, v));
  });
  if (ok) toast(`${name} saved`);
  return ok;
}
export const deletePhase = (clientId: string, id: string, me: any) => removeNested(clientId, 'timeline', id, 'Phase', '📅', me, 'Phase deleted');
export const setPhaseStatus = (clientId: string, id: string, status: string) => onClient(clientId, c => { const p = (c.timeline || []).find((x: any) => x.id === id); if (!p || p.status === status) return false; p.status = status; });
export function toggleConfirmed(clientId: string, pid: string, vid: string) {
  return onClient(clientId, c => {
    const p = (c.timeline || []).find((x: any) => x.id === pid); const sv = (c.siteVendors || []).find((x: any) => x.id === pid);
    if (p) { p.confirmed = p.confirmed || {}; p.confirmed[vid] = !p.confirmed[vid]; } else if (sv) sv.confirmed = !sv.confirmed; else return false;
  });
}
export type SiteVendorDraft = { vendorId: string; nvName: string; nvPhone: string; trade: string; phaseId: string; work: string; from: string; to: string };
/** Add / edit a vendor on site like saveSiteVendor (pick a saved vendor or type a new one; link to a phase or list on its own). */
export function saveSiteVendor(clientId: string, id: string | null, d: SiteVendorDraft) {
  if (!d.vendorId) { toast('Choose a vendor or type a new name'); return false; }
  if (d.vendorId === '__new' && !d.nvName.trim()) { toast('Enter the vendor / shop name'); return false; }
  let vname = 'Vendor';
  const ok = onClient(clientId, (c, data) => {
    if (!Array.isArray(data.vendors)) data.vendors = [];
    let vid = d.vendorId;
    if (vid === '__new') {
      const name = d.nvName.trim();
      const same = data.vendors.find((v: any) => String(v.name).trim().toLowerCase() === name.toLowerCase());
      if (same) { if (!same.phone && d.nvPhone) same.phone = d.nvPhone.trim(); vid = same.id; }
      else { const nv = { id: uid('v'), name, phone: d.nvPhone.trim(), type: 'Labour', trade: d.trade.trim(), work: '', createdAt: new Date().toISOString() }; data.vendors.push(nv); vid = nv.id; }
    }
    const v = data.vendors.find((x: any) => x.id === vid);
    if (v && d.trade.trim() && !v.trade) v.trade = d.trade.trim();
    vname = v ? v.name : 'Vendor';
    if (d.phaseId) {
      const p = (c.timeline || []).find((x: any) => x.id === d.phaseId);
      if (p) { p.vendorIds = p.vendorIds || []; if (!p.vendorIds.includes(vid)) p.vendorIds.push(vid); }
    } else {
      if (!Array.isArray(c.siteVendors)) c.siteVendors = [];
      let sv = id ? c.siteVendors.find((x: any) => x.id === id) : null;
      if (!sv) { sv = { id: uid('sv'), createdAt: new Date().toISOString() }; c.siteVendors.push(sv); }
      Object.assign(sv, { vendorId: vid, work: d.work.trim(), from: d.from.trim(), to: d.to.trim() });
    }
  });
  if (ok) toast(`${vname} added to site`);
  return ok;
}
export const removeSiteVendor = (clientId: string, id: string, me: any) => removeNested(clientId, 'siteVendors', id, 'Vendor on site', '👷', me, 'Removed from site');

export const loadChecklist = (clientId: string) => onClient(clientId, c => { c.checklist = []; Object.entries(CK_TEMPLATE).forEach(([stage, items]) => items.forEach(text => c.checklist.push({ id: uid('ck'), stage, text, done: false }))); }) && (toast('Standard checklist loaded'), true);
export const blankChecklist = (clientId: string) => onClient(clientId, c => { c.checklist = [{ id: uid('ck'), stage: 'Before work starts', text: 'Site photos before work', done: false }]; });
export const tickItem = (clientId: string, id: string, done: boolean, me: any) => onClient(clientId, c => {
  const x = (c.checklist || []).find((y: any) => y.id === id); if (!x) return false;
  x.done = done; if (done) { x.by = me.email || ''; x.at = new Date().toISOString(); } else { delete x.by; delete x.at; }
});
export const removeItem = (clientId: string, id: string, me: any) => removeNested(clientId, 'checklist', id, 'Checklist item', '☑️', me, 'Item removed');
export function addItem(clientId: string, stage: string, text: string) {
  const t = text.trim(); if (!t) return false;
  return onClient(clientId, c => { const list = c.checklist || []; let idx = -1; list.forEach((x: any, k: number) => { if (x.stage === stage) idx = k; }); list.splice(idx + 1, 0, { id: uid('ck'), stage, text: t, done: false }); c.checklist = list; });
}
export function addStage(clientId: string, stage: string) {
  const s = stage.trim(); if (!s) return false;
  return onClient(clientId, c => { c.checklist = (c.checklist || []).concat({ id: uid('ck'), stage: s, text: 'First item', done: false }); });
}

// ---- PDFs (same as the studio app's timelineSpec / checklistSpec) ----
const staffName = (state: any, email: string) => { const s2 = (state.staff || []).find((x: any) => x.email === email); return s2 ? s2.name : (email || 'Someone'); };
export const setTlPdfVendors = (on: boolean) => saveStudio(d => { if (Boolean(d.tlPdfVendors) === on) return false; d.tlPdfVendors = on; });
export function timelineSpec(state: any, c: any): Spec {
  const tl = (c.timeline || []).filter((p: any) => p.client !== false).slice().sort((a: any, b: any) => String(a.start).localeCompare(String(b.start)));
  const rng = tlRange(tl); const withV = state.tlPdfVendors;
  const vn = (p: any) => (p.vendorIds || []).map((id: string) => ((state.vendors || []).find((v: any) => v.id === id) || {}).name).filter(Boolean).join(', ');
  return {
    title: 'PROJECT TIMELINE', docTitle: `Project timeline — ${c.name}`, filename: `Timeline_${String(c.name).replace(/[^\w]+/g, '_')}.html`,
    info: { leftLabel: 'Project', leftName: c.name, leftSub: c.address || '', rightLabel: 'Schedule', rightLines: [`${fmtDay(rng.from)} → ${fmtDay(rng.to)}`, `${daysBetween(rng.from, rng.to) + 1} days · ${tl.length} phases`, `As on ${fmtDay(new Date().toISOString().split('T')[0])}`] },
    blocks: [
      { type: 'gantt', from: rng.from, to: rng.to, rows: tl.map((p: any) => ({ name: p.name, start: p.start, end: p.end, status: p.status, vendors: withV ? vn(p) : '' })) },
      { type: 'heading', text: 'Phases' },
      { type: 'table', cols: ([{ label: '#', w: 8 }, { label: 'Phase', w: withV ? 62 : 86 }, { label: 'From', w: 24 }, { label: 'To', w: 24 }, { label: 'Days', w: 14, align: 'right' }, { label: 'Status', w: 30 }] as any[]).concat(withV ? [{ label: 'Team', w: 24, muted: true }] : []),
        rows: tl.map((p: any, i: number) => ({ cells: [String(i + 1), p.name, fmtDay(p.start), fmtDay(p.end), String(daysBetween(p.start, p.end) + 1), phaseState(p)].concat(withV ? [vn(p)] : []) })) },
      { type: 'text', text: 'Dates are planned and may shift with material delivery, site readiness and design changes. We will keep you updated.' },
    ],
    signatures: ['Client', `For ${(state.studioProfile || {}).name || 'Studio'}`],
  };
}
export function checklistSpec(state: any, c: any): Spec {
  const ck = c.checklist || []; const stages = [...new Set(ck.map((x: any) => x.stage))] as string[];
  const rows: any[] = [];
  stages.forEach(stg => { const items = ck.filter((x: any) => x.stage === stg); rows.push({ group: `${stg} — ${items.filter((x: any) => x.done).length}/${items.length}` }); items.forEach((x: any) => rows.push({ cells: [x.done, x.text, x.done ? `${staffName(state, x.by || '').split(/\s+/)[0]} · ${shortDay(x.at)}` : '', ''] })); });
  return {
    title: 'SITE CHECKLIST', docTitle: `Site checklist — ${c.name}`, filename: `Checklist_${String(c.name).replace(/[^\w]+/g, '_')}.html`,
    info: { leftLabel: 'Site', leftName: c.name, leftSub: c.address || '', rightLabel: 'Checklist', rightLines: [`${ck.filter((x: any) => x.done).length} of ${ck.length} done`, `Printed ${fmtDay(new Date().toISOString().split('T')[0])}`, `Site supervisor: ${c.siteOwner ? staffName(state, c.siteOwner) : '—'}`] },
    blocks: [{ type: 'table', cols: [{ label: '✓', w: 12, type: 'check' }, { label: 'Item', w: 104 }, { label: 'Done by', w: 34, muted: true }, { label: 'Remarks', w: 36 }], rows }],
    signatures: ['Site supervisor', 'Checked by'],
  };
}
