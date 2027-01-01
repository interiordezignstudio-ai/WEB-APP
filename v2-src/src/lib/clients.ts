// Clients — the same rules as the studio app's client workspace (index.html, renderClients / hub*).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { saveStudio, toast, uid } from './save';
import { ensureBoq } from './boq';

export const EXEC_STAGES = ['2D/3D Design & Approval', 'Civil & False Ceiling', 'Modular Carcass & Carpentry', 'Laminate / PU / Painting', 'Handover & Snag Clearance'];
export const STAGE_SHORT = ['Design', 'Civil & Ceiling', 'Carpentry', 'Finishes', 'Handover'];
export const CLIENT_STATUSES = ['Active', 'On Hold', 'Completed'];
export const NOTE_TYPES = ['Site Visit', 'Client Call', 'Meeting', 'Decision', 'Issue', 'General'];
export const OWNERS: [string, string][] = [['salesOwner', 'Sales / BD'], ['designOwner', 'Interior Designer'], ['siteOwner', 'Site Supervisor'], ['billingOwner', 'Billing / Accounts']];
export const HUB_TABS: [string, string][] = [['overview', 'Overview'], ['furniture', 'Furniture'], ['estimate', 'Estimate'], ['selections', 'Selections & POs'], ['payments', 'Payments'], ['sitebills', 'Site Bills'], ['site', 'Site & Timeline'], ['tasks', 'Tasks'], ['notes', 'Site Notes'], ['files', 'Files & Links']];

export function normalizeClient(c: any) {
  if (!Array.isArray(c.notes)) c.notes = [];
  if (!Array.isArray(c.links)) c.links = [];
  if (!c.status) c.status = 'Active';
  if (c.email === undefined) c.email = '';
  if (c.startDate === undefined) c.startDate = '';
  if (c.handoverDate === undefined) c.handoverDate = '';
  if (!c.stage) c.stage = EXEC_STAGES[0];
  return c;
}
export const clientInitials = (name: string) => String(name || '?').replace(/&/g, ' ').split(/\s+/).filter(Boolean).filter(w => /^[A-Za-z]/.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';
export function safeHttpUrl(url: any) {
  const u = String(url || '').trim(); if (!u) return '';
  try { const p = new URL(/^https?:\/\//i.test(u) ? u : `https://${u}`); return p.protocol === 'http:' || p.protocol === 'https:' ? p.href : ''; } catch { return ''; }
}
export function whatsappLink(phone: any) { let d = String(phone || '').replace(/\D/g, ''); if (d.length === 10) d = '91' + d; return `https://wa.me/${d}`; }

// ---- money: the same sums as computeVersionSummary / getClientFinance ----
function itemMatLab(it: any) {
  const qty = Number(it.qty) || 0, rate = Number(it.rate) || 0;
  if (it.labourOnly) return { mat: 0, lab: qty * rate };
  const split = (Number(it.materialRate) || 0) > 0 || (Number(it.labourRate) || 0) > 0;
  const m = split ? (Number(it.materialRate) || 0) : Math.round(rate * 0.68);
  const l = split ? (Number(it.labourRate) || 0) : Math.max(0, rate - m);
  return { mat: qty * m, lab: qty * l };
}
export function versionSummary(v: any) {
  let subtotal = 0, materialTotal = 0, itemCount = 0;
  (v.rooms || []).forEach((r: any) => (r.items || []).forEach((it: any) => { subtotal += (Number(it.qty) || 0) * (Number(it.rate) || 0); materialTotal += itemMatLab(it).mat; itemCount += 1; }));
  const fee = (t: any, val: any) => (t === 'fixed' ? Number(val) || 0 : subtotal * (Number(val) || 0) / 100);
  const designFee = fee(v.designFeeType || 'pct', v.designFeeVal), execFee = fee(v.execFeeType || 'pct', v.execFeeVal);
  const pre = subtotal + designFee + execFee;
  const dType = v.discountType === 'fixed' ? 'fixed' : 'pct'; const dVal = Math.max(0, Number(v.discountVal) || 0); const dOn = v.discountOn === 'work' ? 'work' : 'total';
  const dBase = dOn === 'work' ? subtotal : pre; const discount = Math.min(dBase, dType === 'fixed' ? dVal : dBase * dVal / 100);
  const taxable = pre - discount;
  const factor = dOn === 'work' ? (subtotal > 0 ? (subtotal - discount) / subtotal : 1) : (pre > 0 ? taxable / pre : 1);
  const gst = v.includeGst ? (v.gstBasis === 'material' ? materialTotal * factor : taxable) * 0.18 : 0;
  return { grandTotal: taxable + gst, designFee, execFee, gstBasis: v.gstBasis === 'material' ? 'material' : 'full', taxableTotal: taxable, materialTotal, itemCount };
}
const gross = (i: any) => (Number(i.taxableAmount) || 0) + (i && typeof i.gstAmount === 'number' ? i.gstAmount : (Number(i && i.taxableAmount) || 0) * 0.18);
export function clientFinance(state: any, c: any) {
  const boq = (state.boqs || {})[c.id];
  let verKey = '', isApproved = false;
  if (boq && boq.versions) { isApproved = Boolean(boq.approvedVersion && boq.versions[boq.approvedVersion]); verKey = isApproved ? boq.approvedVersion : (boq.activeVersion || 'A'); }
  const ver = boq && boq.versions ? boq.versions[verKey] : null;
  const sum = ver ? versionSummary(ver) : null;
  const invoices = (state.invoices || []).filter((i: any) => i.clientId === c.id);
  const billed = invoices.filter((i: any) => i.status === 'Sent' || i.status === 'Paid').reduce((s: number, i: any) => s + gross(i), 0);
  const received = (state.money || []).filter((m: any) => m.dir === 'in' && m.clientId === c.id).reduce((s: number, m: any) => s + (Number(m.amount) || 0), 0);
  const spent = (state.money || []).filter((m: any) => m.dir === 'out' && m.clientId === c.id).reduce((s: number, m: any) => s + (Number(m.amount) || 0), 0);
  let f = { boq, isApproved, verTitle: ver ? ver.title : '', contract: isApproved && sum ? sum.grandTotal : 0, estimateValue: sum ? sum.grandTotal : 0, estDesignFee: sum ? sum.designFee : 0, estPmFee: sum ? sum.execFee : 0, feeGstMult: sum && ver && ver.includeGst && sum.gstBasis !== 'material' ? 1.18 : 1, invoices, billed, received, spent, due: Math.max(0, billed - received), toBill: 0, baseContract: 0, extras: 0 };
  f.toBill = Math.max(0, f.contract - billed);
  const fb = c.finalBoqId && (state.boqs || {})[c.finalBoqId];
  if (fb && fb.isFinal && fb.finalStatus === 'Approved' && fb.versions && fb.versions.A) {
    const s = versionSummary(fb.versions.A);
    f = { ...f, isApproved: true, verTitle: 'Final estimate', contract: s.grandTotal, estimateValue: s.grandTotal, estDesignFee: s.designFee, estPmFee: s.execFee, feeGstMult: fb.versions.A.includeGst && s.gstBasis !== 'material' ? 1.18 : 1, toBill: Math.max(0, s.grandTotal - billed) };
  }
  // ongoing estimates the client approved (Additional work / Running estimate) add to the contract value
  f.baseContract = f.contract;
  const ogs = Object.values(state.boqs || {}).filter((b: any) => b && b.ongoingType && b.clientId === c.id && b.finalStatus === 'Approved' && b.versions && b.versions.A) as any[];
  f.extras = Math.round(ogs.reduce((t, b) => t + versionSummary(b.versions.A).grandTotal, 0));
  if (f.extras) {
    if (f.isApproved) { f.contract += f.extras; f.verTitle = `${f.verTitle} + additional work`; }
    else { f.isApproved = true; f.contract = f.extras; f.verTitle = ogs.some(b => b.ongoingType === 'running') ? 'Running estimate' : 'Additional work'; }
    f.toBill = Math.max(0, f.contract - billed);
  }
  return f;
}

// ---- changes ----
function changeClient(id: string, fn: (c: any, data: any) => void | false) {
  return saveStudio(data => { const c = (data.clients || []).find((x: any) => x.id === id); if (!c) return false; return fn(normalizeClient(c), data); });
}
export function setField(id: string, key: string, raw: string) {
  const val = String(raw || '').trim();
  if (key === 'name' && !val) { toast('Client name cannot be empty'); return false; }
  const ok = changeClient(id, (c, data) => {
    if (String(c[key] || '') === val) return false;
    const boq = (data.boqs || {})[c.id];
    if (boq) {
      if (key === 'name' && (!boq.clientName || boq.clientName === c.name)) boq.clientName = val;
      if (key === 'phone' && (!boq.clientContact || boq.clientContact === c.phone)) boq.clientContact = val;
      if (key === 'address' && (!boq.siteAddress || boq.siteAddress === c.address)) boq.siteAddress = val;
    }
    c[key] = val;
  });
  if (ok) toast('Saved');
  return ok;
}
export function setStatus(id: string, status: string) {
  return changeClient(id, c => { if (c.status === status) return false; c.status = status; if (status !== 'Completed') delete c.removeOn; }) && (toast(`Marked ${status}`), true);
}
export function setStage(id: string, i: number) {
  return changeClient(id, c => { c.stage = EXEC_STAGES[i] || c.stage; if (c.status === 'Completed') c.status = 'Active'; }) && (toast(`Stage: ${EXEC_STAGES[i]}`), true);
}
export function addClientTask(clientId: string, f: { title: string; assigneeEmail: string; dueDate: string; dueTime: string }, me: any) {
  const title = f.title.trim(); if (!title) return false;
  return saveStudio(data => {
    if (!Array.isArray(data.tasks)) data.tasks = [];
    data.tasks.unshift({ id: uid('t'), title, assigneeEmail: f.assigneeEmail || me.email, dueDate: f.dueDate || getDateOffset(1), dueTime: f.dueTime || '', done: false, clientId });
  });
}
export function addNote(clientId: string, f: { text: string; type: string; date: string }, me: any) {
  const text = f.text.trim(); if (!text) return false;
  return changeClient(clientId, c => {
    c.notes.unshift({ id: uid('n'), text, type: f.type || 'General', date: f.date || getDateOffset(0), authorEmail: me.email });
    c.notes.sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)));
  });
}
/** Delete a site note the way the studio app does: it goes to Trash (30 days). Undo puts it back. */
export function deleteNote(clientId: string, noteId: string, me: any) {
  let trashId = '';
  const ok = changeClient(clientId, (c, data) => {
    const idx = c.notes.findIndex((n: any) => n.id === noteId); if (idx < 0) return false;
    const item = c.notes[idx]; c.notes = c.notes.filter((n: any) => n.id !== noteId);
    trashId = uid('tr');
    const keep = (Array.isArray(data.trash) ? data.trash : []).filter((e: any) => Date.now() - new Date(e.at).getTime() <= 30 * 86400000);
    data.trash = [{ id: trashId, at: new Date().toISOString(), by: me.email || '', label: `Note: ${item.text || '(no name)'}`, icon: '📝', extra: 0, where: `in ${c.name}`, parts: [{ t: 'nest', key: 'clients', pid: c.id, pname: c.name, field: 'notes', idx, item }] }, ...keep];
  });
  if (!ok) { toast('Could not delete. Please try again.'); return; }
  toast('Note deleted · kept in Trash for 30 days', { label: 'Undo', run: () => saveStudio(data => {
    const e = (data.trash || []).find((x: any) => x.id === trashId); if (!e) return false; const p = e.parts[0];
    const c = (data.clients || []).find((x: any) => x.id === p.pid); if (!c) return false; normalizeClient(c);
    if (!c.notes.some((n: any) => n.id === p.item.id)) c.notes.splice(Math.min(p.idx, c.notes.length), 0, p.item);
    data.trash = data.trash.filter((x: any) => x.id !== trashId);
  }) });
}
const getDateOffset = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().split('T')[0]; };
export { getDateOffset };

// ---- files & links (same records as the studio app: client.links, client.linkSets) ----
export function firstNameOf(name: any) {
  const parts = String(name || '').replace(/[.,]/g, ' ').split(/\s+/).filter(Boolean);
  return parts.find(p => !/^(dr|mr|mrs|ms|miss|shri|smt|er|adv)$/i.test(p)) || parts[0] || '';
}
export function addLink(clientId: string, label: string, rawUrl: string) {
  const url = safeHttpUrl(rawUrl);
  if (!url) { toast('Please enter a valid web link (https://...)'); return ''; }
  const id = uid('lk');
  const ok = changeClient(clientId, c => { c.links.push({ id, label: String(label || '').trim() || url, url }); });
  return ok ? id : '';
}
/** Remove something inside a client (a link, a bundle): kept in Trash for 30 days, with Undo. */
function deleteNested(clientId: string, field: string, itemId: string, label: string, icon: string, me: any, done: string) {
  let trashId = '';
  const ok = changeClient(clientId, (c, data) => {
    const list = Array.isArray(c[field]) ? c[field] : [];
    const idx = list.findIndex((n: any) => n.id === itemId); if (idx < 0) return false;
    const item = list[idx]; c[field] = list.filter((n: any) => n.id !== itemId);
    trashId = uid('tr');
    const keep = (Array.isArray(data.trash) ? data.trash : []).filter((e: any) => Date.now() - new Date(e.at).getTime() <= 30 * 86400000);
    data.trash = [{ id: trashId, at: new Date().toISOString(), by: me.email || '', label: `${label}: ${item.label || item.name || '(no name)'}`, icon, extra: 0, where: `in ${c.name}`, parts: [{ t: 'nest', key: 'clients', pid: c.id, pname: c.name, field, idx, item }] }, ...keep];
  });
  if (!ok) { toast('Could not delete. Please try again.'); return; }
  toast(`${done} · kept in Trash for 30 days`, { label: 'Undo', run: () => saveStudio(data => {
    const e = (data.trash || []).find((x: any) => x.id === trashId); if (!e) return false; const p = e.parts[0];
    const c = (data.clients || []).find((x: any) => x.id === p.pid); if (!c) return false;
    if (!Array.isArray(c[p.field])) c[p.field] = [];
    if (!c[p.field].some((n: any) => n.id === p.item.id)) c[p.field].splice(Math.min(p.idx, c[p.field].length), 0, p.item);
    data.trash = data.trash.filter((x: any) => x.id !== trashId);
  }) });
}
export const deleteLink = (clientId: string, id: string, me: any) => deleteNested(clientId, 'links', id, 'Link', '🔗', me, 'Link removed');
export const deleteBundle = (clientId: string, id: string, me: any) => deleteNested(clientId, 'linkSets', id, 'Link bundle', '🔗', me, 'Bundle deleted (its links stay)');
export function saveBundle(clientId: string, id: string | null, f: { name: string; message: string; linkIds: string[] }) {
  const name = f.name.trim();
  if (!name) { toast('Give the bundle a name'); return false; }
  if (!f.linkIds.length) { toast('Tick at least one link'); return false; }
  const ok = changeClient(clientId, c => {
    if (!Array.isArray(c.linkSets)) c.linkSets = [];
    let ls = id ? c.linkSets.find((x: any) => x.id === id) : null;
    if (!ls) { ls = { id: uid('ls'), createdAt: new Date().toISOString() }; c.linkSets.push(ls); }
    Object.assign(ls, { name, message: f.message.trim(), linkIds: f.linkIds.slice() });
  });
  if (ok) toast(`Bundle “${name}” saved`);
  return ok;
}
/** The message the studio app sends for a bundle (linkSetText). */
export function bundleText(state: any, c: any, ls: any, toName: string, me: any) {
  const links = (ls.linkIds || []).map((id: string) => (c.links || []).find((l: any) => l.id === id)).filter(Boolean);
  const intro = String(ls.message || '').trim() || `Sharing the links for ${c.name}:`;
  return `Namaste${toName ? ' ' + firstNameOf(toName) : ''},\n${intro}\n\n${links.map((l: any, i: number) => `${i + 1}. ${l.label}\n${safeHttpUrl(l.url) || l.url}`).join('\n\n')}\n\n– ${firstNameOf((me || {}).name || '')}, ${(state.studioProfile || {}).name || ''}`;
}

// same as the studio app's final-estimate status buttons
export function setFinalStatus(clientId: string, st: 'Draft' | 'Shared' | 'Approved') {
  const ok = saveStudio(data => {
    const c = (data.clients || []).find((x: any) => x.id === clientId); const fb = c && c.finalBoqId && data.boqs ? data.boqs[c.finalBoqId] : null; if (!fb) return false;
    fb.finalStatus = st;
    if (st === 'Approved') { fb.approvedVersion = 'A'; fb.approvedAt = new Date().toISOString(); } else fb.approvedVersion = '';
  });
  if (!ok) { toast('Could not save. Please try again.'); return; }
  toast(st === 'Approved' ? 'Final estimate approved — payment milestones now follow it' : `Final estimate: ${st === 'Shared' ? 'Shared with client' : 'Draft'}`);
}

// one-shot hand-off from another screen ("open this client on this tab")
let hint: { id: string; tab: string } | null = null;
export function openClientHint(id: string, tab: string) { hint = { id, tab }; }
export function takeClientHint() { const h = hint; hint = null; return h; }

export const NEW_CLIENT_OWNERS: [string, string, string][] = [['salesOwner', 'Sales owner', 'sales@interiordezign.in'], ['designOwner', 'Design owner', 'design@interiordezign.in'], ['siteOwner', 'Site supervisor', 'site@interiordezign.in'], ['billingOwner', 'Billing / accounts', 'accounts@interiordezign.in']];
/** The studio app's "Add Onboarded Client" form (form-new-client): the client plus its 3-option estimate. Returns the new id. */
export function addClient(f: Record<string, string>): string | null {
  const id = uid('c');
  const ok = saveStudio(d => {
    if (!Array.isArray(d.clients)) d.clients = [];
    d.clients.push({
      id, name: (f.name || '').trim(), phone: (f.phone || '').trim(), email: (f.email || '').trim(), status: 'Active', notes: [], links: [], startDate: '', handoverDate: '',
      address: (f.address || '').trim(), scope: (f.scope || '').trim() || '3BHK Interior', stage: '2D/3D Design & Approval', driveUrl: (f.driveUrl || '').trim(),
      salesOwner: f.salesOwner || '', designOwner: f.designOwner || '', siteOwner: f.siteOwner || '', billingOwner: f.billingOwner || '',
    });
    ensureBoq(d, id);
    d.activeClientId = id; d.hubOpen = true; d.hubTab = 'overview'; d.hubFilter = 'Active';
  });
  if (!ok) return null;
  toast('Client project & 3-option estimate created');
  return id;
}
