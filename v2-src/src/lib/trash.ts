/* eslint-disable @typescript-eslint/no-explicit-any */
// Trash, client delete and the 30-day keep timer for archived projects — exact port of the studio app
// (index.html: recordTrash, restoreTrash, purgeTrash, clientLinkedRecords, [data-client-del], keepBannerHtml, sweepArchivedProjects).
import { saveStudio, toast, uid } from './save';
import { formatINR } from './home';
import { partyName, moneyTitle } from './payments';
import { fmtDay } from './site';
import { isTeamManager } from './access';
import { unmarkDeleted } from './deleted';

export const TRASH_DAYS = 30;
const DAY = 86400000;
const today = () => new Date().toISOString().split('T')[0];
const addDays = (iso: string, n: number) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso); const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const daysBetween = (a: string, b: string) => { const p = (s: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : NaN; }; const x = p(a), y = p(b); return isNaN(x) || isNaN(y) ? 0 : Math.round((y - x) / DAY); };

const TRASH_KIND: Record<string, [string, string]> = { posts: ['Social post', '📣'], leads: ['Lead', '👤'], clients: ['Client', '🏠'], money: ['Payment', '₹'], selections: ['Selection', '🪑'], pos: ['Purchase order', '📦'], siteBills: ['Site bill', '🧾'], invoices: ['GST bill', '🧾'], tasks: ['Task', '✓'], vendors: ['Vendor', '🔧'], catalog: ['Catalog item', '📋'], staff: ['Team member', '👥'], roles: ['Role', '👥'], salaryRuns: ['Salary record', '💼'], attendance: ['Attendance', '🕘'], links: ['Link', '🔗'], linkSets: ['Link bundle', '🔗'], notes: ['Note', '📝'], phases: ['Timeline phase', '📅'], checklist: ['Checklist item', '☑'], siteVendors: ['Vendor on site', '🔧'], trades: ['Trade', '🔧'], waTemplates: ['Message', '💬'], meetings: ['Meeting', '📅'], activities: ['Call / discussion', '📞'] };
const isIdList = (v: any) => Array.isArray(v) && v.length > 0 && v.every(x => x && typeof x === 'object' && !Array.isArray(x) && x.id);
const kindOf = (key: string): [string, string] => TRASH_KIND[key] || [key.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()).replace(/s$/, ''), '🗂️'];
function itemName(state: any, key: string, it: any) {
  if (!it) return '';
  if (key === 'money') return `${formatINR(it.amount)} — ${partyName(state, it) || moneyTitle(state, it) || ''}`.trim();
  return it.name || it.title || it.poNo || it.billNo || it.invoiceNo || it.label || it.text || it.url || it.email || (it.note ? String(it.note).slice(0, 60) : '') || '';
}
const skipKeys = () => new Set(['trash', 'cloudMeta', ...(((window as any).IDSEngine || {}).LOCAL_UI_KEYS || [])]);
export const trashExpired = (e: any) => Date.now() - new Date(e.at).getTime() > TRASH_DAYS * DAY;
export const trashDaysLeft = (e: any) => Math.max(0, Math.ceil(TRASH_DAYS - (Date.now() - new Date(e.at).getTime()) / DAY));

/** Compare the data before and after a delete and keep what disappeared. Returns the trash entry id, or ''. */
export function recordTrash(before: any, data: any, me: any): string {
  const b = JSON.parse(JSON.stringify(before)); const skip = skipKeys();
  const parts: any[] = [];
  Object.keys(b).forEach(key => {
    if (skip.has(key)) return;
    const bv = b[key], av = data[key];
    if (key === 'boqs' && bv && typeof bv === 'object') { Object.keys(bv).forEach(mk => { if (!av || !av[mk]) parts.push({ t: 'map', key, mk, value: bv[mk] }); }); return; }
    if (!isIdList(bv)) return;
    const aMap = new Map((Array.isArray(av) ? av : []).map((x: any) => [x && x.id, x]));
    bv.forEach((it: any, idx: number) => {
      const now: any = aMap.get(it.id);
      if (!now) { parts.push({ t: 'arr', key, idx, item: it }); return; }
      Object.keys(it).forEach(f => {
        if (!isIdList(it[f])) return;
        const inner = new Set((Array.isArray(now[f]) ? now[f] : []).map((x: any) => x && x.id));
        it[f].forEach((sub: any, j: number) => { if (!inner.has(sub.id)) parts.push({ t: 'nest', key, pid: it.id, pname: itemName(data, key, it), field: f, idx: j, item: sub }); });
      });
    });
  });
  if (!parts.some(x => x.t !== 'relink')) return '';
  const goneIds = new Set(parts.filter(x => x.t === 'arr' || x.t === 'map').map(x => (x.t === 'arr' ? x.item.id : x.mk)));
  Object.keys(b).forEach(key => {
    if (skip.has(key) || !isIdList(b[key]) || !Array.isArray(data[key])) return;
    const aMap = new Map(data[key].map((x: any) => [x && x.id, x]));
    b[key].forEach((it: any) => {
      const now: any = aMap.get(it.id); if (!now) return;
      Object.keys(it).forEach(f => { if (typeof it[f] === 'string' && goneIds.has(it[f]) && now[f] !== it[f]) parts.push({ t: 'relink', key, id: it.id, field: f, value: it[f] }); });
    });
  });
  const main = parts.find(x => x.t === 'arr' && x.key === 'clients') || parts.find(x => x.t === 'arr') || parts.find(x => x.t === 'nest') || parts[0];
  const counted = parts.filter(x => x.t === 'arr' || x.t === 'nest');
  const sameKind = counted.filter(x => x.key === main.key && x.t === main.t && (x.t !== 'nest' || x.field === main.field));
  const kindKey = main.t === 'nest' ? main.field : main.key;
  const [kName, icon] = main.t === 'map' ? ['Estimate', '📐'] : kindOf(kindKey);
  const all = sameKind.length > 1 && sameKind.length === counted.length;
  const label = all ? `${sameKind.length} ${kName.toLowerCase()}${/s$/.test(kName) ? '' : 's'}`
    : `${kName}: ${main.t === 'map' ? (((data.clients || []).find((c: any) => c.id === main.mk) || {}).name || 'estimate') : (itemName(data, kindKey, main.item) || '(no name)')}`;
  const extra = (all ? 0 : counted.length - (main.t === 'map' ? 0 : 1)) + parts.filter(x => x.t === 'map').length - (main.t === 'map' ? 1 : 0);
  const names = all ? sameKind.map(x => itemName(data, kindKey, x.item)).filter(Boolean) : [];
  const where = names.length ? names.slice(0, 4).join(', ') + (names.length > 4 ? ` +${names.length - 4} more` : '') : main.t === 'nest' && main.pname ? `in ${main.pname}` : '';
  const id = uid('tr');
  data.trash = (Array.isArray(data.trash) ? data.trash : []).filter((e: any) => !trashExpired(e));
  data.trash.unshift({ id, at: new Date().toISOString(), by: (me && me.email) || '', label, icon, extra: Math.max(0, extra), where, parts });
  return id;
}

export const amTrashAdmin = (state: any, me: any) => Boolean(me && (me.role === 'Principal / Admin' || isTeamManager(state, me)));
export const visibleTrash = (state: any, me: any) => (state.trash || []).filter((e: any) => !trashExpired(e) && (amTrashAdmin(state, me) || e.by === (me || {}).email));

/** Put a Trash entry back. */
export function restoreTrash(id: string) {
  let label = '', missed = 0;
  const ok = saveStudio(data => {
    const e = (data.trash || []).find((x: any) => x.id === id); if (!e) return false;
    label = e.label; missed = 0;
    e.parts.filter((p: any) => p.t === 'arr').forEach((p: any) => {
      if (!Array.isArray(data[p.key])) data[p.key] = [];
      const arr = data[p.key]; if (arr.some((x: any) => x.id === p.item.id)) return;
      arr.splice(Math.min(p.idx, arr.length), 0, p.item);
      if (p.key === 'customEstimates') unmarkDeleted(data, p.item.id);
    });
    e.parts.filter((p: any) => p.t === 'map').forEach((p: any) => { data[p.key] = data[p.key] || {}; if (!data[p.key][p.mk]) data[p.key][p.mk] = p.value; if (p.key === 'boqs') unmarkDeleted(data, p.mk); });
    e.parts.filter((p: any) => p.t === 'nest').forEach((p: any) => {
      const parent = (data[p.key] || []).find((x: any) => x.id === p.pid);
      if (!parent) { missed++; return; }
      if (!Array.isArray(parent[p.field])) parent[p.field] = [];
      if (parent[p.field].some((x: any) => x.id === p.item.id)) return;
      parent[p.field].splice(Math.min(p.idx, parent[p.field].length), 0, p.item);
    });
    e.parts.filter((p: any) => p.t === 'relink').forEach((p: any) => { const o = (data[p.key] || []).find((x: any) => x.id === p.id); if (o && !o[p.field]) o[p.field] = p.value; });
    data.trash = data.trash.filter((x: any) => x.id !== id);
  });
  if (ok) toast(missed ? `Restored ${label} — ${missed} item${missed === 1 ? '' : 's'} could not go back because ${missed === 1 ? 'its' : 'their'} client/record is deleted (restore that first)` : `Restored ${label}`);
}
export function purgeTrashEntry(id: string) { if (saveStudio(d => { const n = (d.trash || []).length; d.trash = (d.trash || []).filter((x: any) => x.id !== id); if (d.trash.length === n) return false; })) toast('Deleted forever'); }
export function emptyTrash() { saveStudio(d => { d.trash = []; }); toast('Trash emptied'); }
/** Drop entries older than 30 days (the studio app does this 3 s after opening and whenever Trash opens). */
export function purgeExpired() { saveStudio(d => { if (!Array.isArray(d.trash)) return false; const keep = d.trash.filter((e: any) => !trashExpired(e)); if (keep.length === d.trash.length) return false; d.trash = keep; }); }

// ---- client delete ----
export function clientLinked(state: any, c: any) {
  const own = (x: any) => x && x.clientId === c.id;
  return {
    boqIds: [c.id, c.finalBoqId].filter(id => id && state.boqs && state.boqs[id]),
    invoices: (state.invoices || []).filter(own), money: (state.money || []).filter(own), selections: (state.selections || []).filter(own),
    pos: (state.pos || []).filter(own), siteBills: (state.siteBills || []).filter(own), tasks: (state.tasks || []).filter(own),
  };
}
export function deleteClientQuestion(state: any, c: any) {
  const L = clientLinked(state, c);
  const parts = ([[L.boqIds.length, 'estimate'], [L.invoices.length, 'GST bill'], [L.money.length, 'payment'], [L.selections.length, 'selection'], [L.pos.length, 'purchase order'], [L.siteBills.length, 'site bill'], [L.tasks.length, 'task']] as [number, string][])
    .filter(([n]) => n).map(([n, w]) => `${n} ${w}${n === 1 ? '' : 's'}`);
  return `Delete client “${c.name}”?\n\n${parts.length ? `This also deletes their ${parts.join(', ')}, plus notes and links.` : 'This deletes the client with their notes and links.'} It stays in Trash for 30 days.`;
}
function removeClient(data: any, c: any) {
  const L = clientLinked(data, c);
  const gone = new Set([...L.invoices, ...L.money, ...L.selections, ...L.pos, ...L.siteBills, ...L.tasks]);
  ['invoices', 'money', 'selections', 'pos', 'siteBills', 'tasks'].forEach(k => { if (Array.isArray(data[k])) data[k] = data[k].filter((x: any) => !gone.has(x)); });
  L.boqIds.forEach(id => { delete data.boqs[id]; });
  (data.leads || []).forEach((l: any) => { if (l.clientId === c.id) delete l.clientId; });
  data.clients = data.clients.filter((x: any) => x !== c);
  if (data.activeClientId === c.id) data.activeClientId = (data.clients[0] || {}).id || null;
  return L;
}
/** Delete a client and everything that belongs to them (Trash + Undo). */
export function deleteClient(id: string, me: any) {
  let name = '', tid = '';
  const ok = saveStudio(data => {
    const c = (data.clients || []).find((x: any) => x.id === id); if (!c) return false;
    const before = JSON.parse(JSON.stringify(data)); name = c.name;
    const L = removeClient(data, c);
    if (L.boqIds.includes(data.activeBoqClientId)) data.activeBoqClientId = (data.clients[0] || {}).id || data.activeBoqClientId;
    tid = recordTrash(before, data, me);
  });
  if (!ok) return false;
  toast(`${name} deleted${tid ? ' · in Trash for 30 days' : ''}`, tid ? { label: 'Undo', run: () => restoreTrash(tid) } : undefined);
  return true;
}

// ---- archived projects: kept 30 days, then to Trash ----
export const KEEP_DAYS = 30;
export const keepDaysLeft = (c: any) => Math.max(0, daysBetween(today(), c.removeOn));
export function keepState(c: any): null | { forever: boolean; archived: string; removeOn: string; left: number } {
  if (c.status !== 'Completed' || (!c.removeOn && !c.keepForever && !c.archivedAt)) return null;
  const archived = c.archivedAt ? fmtDay(String(c.archivedAt).slice(0, 10)) : '';
  if (c.keepForever) return { forever: true, archived, removeOn: '', left: 0 };
  if (!c.removeOn) return null;
  return { forever: false, archived, removeOn: c.removeOn, left: keepDaysLeft(c) };
}
function changeClient(id: string, fn: (c: any) => void) { let c2: any = null; saveStudio(d => { const c = (d.clients || []).find((x: any) => x.id === id); if (!c) return false; fn(c); c2 = c; }); return c2; }
export function keepMore(id: string) { const c = changeClient(id, c => { c.removeOn = addDays(c.removeOn && c.removeOn > today() ? c.removeOn : today(), KEEP_DAYS); }); if (c) toast(`Kept until ${fmtDay(c.removeOn)}`); }
export function keepForever(id: string) { if (changeClient(id, c => { c.keepForever = true; delete c.removeOn; })) toast('Kept in the app — it will not be removed'); }
export function keepAuto(id: string) { const c = changeClient(id, c => { delete c.keepForever; c.removeOn = addDays(today(), KEEP_DAYS); }); if (c) toast(`Moves to Trash on ${fmtDay(c.removeOn)}`); }
/** Start the 30 days when a completed project's archive has been made. */
export function startKeepTimer(id: string) { changeClient(id, c => { c.archivedAt = new Date().toISOString(); if (c.status === 'Completed' && !c.keepForever) c.removeOn = addDays(today(), KEEP_DAYS); }); }
/** Completed projects whose 30 days are over go to Trash (6 s after opening, then every hour, as in the studio app). */
export function sweepArchived(me: any) {
  let names: string[] = [];
  saveStudio(data => {
    if (!Array.isArray(data.clients)) return false;
    const t = today();
    const due = data.clients.filter((c: any) => c.status === 'Completed' && c.removeOn && !c.keepForever && c.removeOn <= t);
    if (!due.length) return false;
    const before = JSON.parse(JSON.stringify(data));
    names = due.map((c: any) => c.name);
    due.forEach((c: any) => removeClient(data, c));
    recordTrash(before, data, me);
  });
  if (names.length) toast(names.length === 1 ? `${names[0]} (archived) moved to Trash — restore within 30 days if needed` : `${names.length} archived projects moved to Trash`);
}
