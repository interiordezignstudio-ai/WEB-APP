/* eslint-disable @typescript-eslint/no-explicit-any */
// Opening estimates from a client, the final estimate, and "Onboard as client" from a stand-alone estimate.
// Same records as the studio app (index.html: data-hub-open-option, data-hub-create-estimate, createFinalEstimate,
// data-final-create / data-final-open, openOnboardEstimate / doOnboardEstimate). Change both together.
import { saveStudio, toast, uid } from './save';
import { ensureBoq, summary } from './boq';
import { getDateOffset } from './tasks';
import { formatINR } from './home';
import { phoneDigits } from './leads';
import { convertLead, leadClientOf } from './onboard';
import { tierAppendixText } from './estdoc';

/** Switch screen (the app follows the address). */
export const goRoute = (r: string) => { location.hash = '#/' + r; };

export function openOption(clientId: string, ver: string) {
  saveStudio(d => { const boq = ensureBoq(d, clientId); if (ver) boq.activeVersion = ver; d.activeBoqClientId = clientId; });
  goRoute('boq');
}
export function createClientEstimate(clientId: string) {
  saveStudio(d => { ensureBoq(d, clientId); });
  toast('3-option estimate created');
}
/** createFinalEstimate: a copy of the approved (or open) option as Option A, marked final. */
export function createFinal(clientId: string) {
  let made = false;
  saveStudio(data => {
    const c = (data.clients || []).find((x: any) => x.id === clientId); if (!c) return false;
    if (!data.boqs || !data.boqs[c.id]) ensureBoq(data, c.id);
    const src = data.boqs[c.id];
    const srcKey = src && src.approvedVersion && src.versions && src.versions[src.approvedVersion] ? src.approvedVersion : (src ? (src.activeVersion || 'A') : 'A');
    const id = 'fin_' + c.id;
    const copy = src ? JSON.parse(JSON.stringify(src)) : {};
    const base = src && src.versions && src.versions[srcKey] ? JSON.parse(JSON.stringify(src.versions[srcKey])) : { scopeOfWork: `${c.scope || 'Interior'} — final scope`, includeGst: true, rooms: [{ name: 'Living Room', items: [] }] };
    if (src) (['specs', 'terms'] as const).forEach(k => { if (typeof base[k + 'Text'] !== 'string') base[k + 'Text'] = tierAppendixText(data, src, k, srcKey).text; });
    base.title = 'Final Estimate — after design approval';
    const blank = () => ({ title: '—', scopeOfWork: '', includeGst: true, rooms: [{ name: 'Living Room', items: [] }] });
    delete copy.specsText; delete copy.termsText; delete copy.revisions; delete copy._mt;
    data.boqs[id] = Object.assign(copy, {
      estimateNo: String((src && src.estimateNo) || `EST-2026-${String(Object.keys(data.boqs).length + 41).padStart(3, '0')}`).replace(/^EST/, 'FIN'),
      estimateDate: getDateOffset(0), validUntil: getDateOffset(15),
      clientName: c.name, clientContact: c.phone || '', siteAddress: c.address || '',
      activeVersion: 'A', approvedVersion: '', isFinal: true, clientId: c.id, finalTier: srcKey, fromOption: srcKey, finalStatus: 'Draft',
      fromTotal: src && src.versions && src.versions[srcKey] ? Math.round(summary(src.versions[srcKey]).grandTotal) : 0,
      versions: { A: base, B: blank(), C: blank() },
    });
    c.finalBoqId = id; data.activeBoqClientId = id; made = true;
  });
  if (!made) return;
  goRoute('boq');
  toast('Final estimate created — edit rooms, items and rates to match the approved design');
}
export function openFinal(clientId: string) {
  let ok = false;
  saveStudio(d => { const c = (d.clients || []).find((x: any) => x.id === clientId); if (!c || !c.finalBoqId) return false; d.activeBoqClientId = c.finalBoqId; const fb = (d.boqs || {})[c.finalBoqId]; if (fb) fb.activeVersion = 'A'; ok = true; });
  if (ok) goRoute('boq');
}

// ---- Onboard as client (from a stand-alone estimate) ----
export function obLeadMatches(state: any, boq: any) {
  const ph = phoneDigits(boq.clientContact || '').slice(-10); const nm = String(boq.clientName || '').trim().toLowerCase();
  return (state.leads || []).filter((l: any) => !leadClientOf(state, l) && ((ph && phoneDigits(l.phone || '').slice(-10) === ph) || (nm && String(l.name || '').trim().toLowerCase() === nm)));
}
export const obOpenLeads = (state: any) => (state.leads || []).filter((l: any) => !leadClientOf(state, l) && l.stage !== 'Closed Lost');
export type ObForm = { name: string; phone: string; email: string; address: string; scope: string; leadId: string };
export function obStart(state: any, boq: any): ObForm {
  const ver = boq.approvedVersion || boq.activeVersion || 'A'; const ld: any = obLeadMatches(state, boq)[0] || {};
  return { name: boq.clientName || ld.name || '', phone: boq.clientContact || ld.phone || '', email: ld.email || '', address: boq.siteAddress || ld.location || '',
    scope: ld.property ? ld.property + ' Interior' : (boq.versions[ver] || {}).scopeOfWork ? 'Turnkey Interior' : 'Home Interior', leadId: ld.id || '' };
}
export function onboardEstimate(estId: string, f: ObForm, me: any): string | null {
  const name = f.name.trim(); if (!name) { toast('Add the client name'); return null; }
  let cid: string | null = f.leadId ? convertLead(f.leadId, me, 'none') : null;
  let total = 0;
  saveStudio(data => {
    const boq = (data.boqs || {})[estId]; if (!boq) return false;
    if (!boq.approvedVersion) boq.approvedVersion = boq.activeVersion || 'A';
    const lead = cid ? (data.leads || []).find((l: any) => l.id === f.leadId) : null;
    if (!cid) {
      cid = uid('c');
      data.clients.push({ id: cid, name, phone: '', email: '', address: '', scope: 'Home Interior', stage: '2D/3D Design & Approval', status: 'Active', driveUrl: '', salesOwner: data.activeStaffEmail || 'sales@interiordezign.in', designOwner: 'design@interiordezign.in', siteOwner: 'site@interiordezign.in', billingOwner: 'accounts@interiordezign.in' });
    }
    const c = data.clients.find((x: any) => x.id === cid);
    Object.assign(c, { name, phone: f.phone.trim() || c.phone || '', email: f.email.trim() || c.email || '', address: f.address.trim() || c.address || '', scope: f.scope.trim() || c.scope, status: 'Active', onboardedAt: new Date().toISOString(), fromEstimate: boq.estimateNo || '' });
    boq.clientName = name; if (c.phone) boq.clientContact = c.phone; if (c.address) boq.siteAddress = c.address;
    data.boqs[cid as string] = boq; delete data.boqs[estId];
    data.customEstimates = (data.customEstimates || []).filter((x: any) => x.id !== estId);
    total = summary(boq.versions[boq.approvedVersion]).grandTotal;
    if (lead) lead.estimate = Object.assign({}, lead.estimate || {}, { amount: total, estimateNo: boq.estimateNo });
    Object.assign(data, { activeBoqClientId: cid, activeClientId: cid, hubOpen: true, hubTab: 'overview', hubFilter: 'Active' });
  });
  if (!cid) return null;
  goRoute('clients');
  toast(`${name} onboarded · contract ${formatINR(total)}`);
  return cid;
}

// ---- Ongoing estimates: "Additional work" (on top of the approved estimate) and "Running estimate" ----
// Each is its own estimate in the BOQ builder (one option, like the final estimate), marked ongoingType: 'extra' | 'running'
// and linked by clientId. Once the client approves it, its total counts in the client's contract value (clientFinance).
export const ONGOING_LABEL: Record<string, string> = { extra: 'Additional work', running: 'Running estimate' };
export const ongoingOf = (state: any, clientId: string) => Object.entries(state.boqs || {})
  .filter(([, b]: [string, any]) => b && b.ongoingType && b.clientId === clientId && b.versions && b.versions.A)
  .map(([id, b]: [string, any]) => ({ id, b }))
  .sort((x, y) => String(x.b.made || '').localeCompare(String(y.b.made || '')));
export function createOngoing(clientId: string, type: 'extra' | 'running') {
  let made = '';
  saveStudio(data => {
    const c = (data.clients || []).find((x: any) => x.id === clientId); if (!c) return false;
    if (!data.boqs) data.boqs = {};
    // start from the estimate the client is on: the approved final, else the approved (or open) option — same rates tier, GST and fees
    const fin = c.finalBoqId && data.boqs[c.finalBoqId] && data.boqs[c.finalBoqId].versions ? data.boqs[c.finalBoqId] : null;
    const src = data.boqs[c.id];
    const srcKey = src && src.approvedVersion && src.versions && src.versions[src.approvedVersion] ? src.approvedVersion : (src ? (src.activeVersion || 'A') : 'A');
    const from = fin && fin.finalStatus === 'Approved' ? fin.versions.A : (src && src.versions && src.versions[srcKey]) || null;
    const base: any = from ? JSON.parse(JSON.stringify(from)) : { includeGst: true };
    // a fixed design / PM fee or a fixed discount belongs to the main estimate — not charged again here
    if (base.designFeeType === 'fixed') base.designFeeVal = 0;
    if (base.execFeeType === 'fixed') base.execFeeVal = 0;
    if (base.discountType === 'fixed') base.discountVal = 0;
    delete base.specsText; delete base.termsText;
    const n = Object.values(data.boqs).filter((b: any) => b && b.ongoingType === type && b.clientId === c.id).length + 1;
    Object.assign(base, {
      title: type === 'extra' ? `Additional work ${n}` : `Running estimate${n > 1 ? ' ' + n : ''}`,
      scopeOfWork: type === 'extra' ? 'Additional work requested during the project, on top of the approved estimate' : `${c.scope || 'Interior'} — items added as the site progresses`,
      rooms: [{ name: type === 'extra' ? 'Additional work' : 'Living Room', items: [] }],
    });
    const blank = () => ({ title: '—', scopeOfWork: '', includeGst: base.includeGst !== false, rooms: [{ name: 'Living Room', items: [] }] });
    const id = uid('og');
    const no = String((src && src.estimateNo) || `EST-2026-${String(Object.keys(data.boqs).length + 41).padStart(3, '0')}`).replace(/^[A-Z]+/, type === 'extra' ? 'EXT' : 'RUN') + (n > 1 ? `-${n}` : '');
    data.boqs[id] = {
      estimateNo: no, estimateDate: getDateOffset(0), validUntil: getDateOffset(15),
      clientName: c.name, clientContact: c.phone || '', siteAddress: c.address || '',
      activeVersion: 'A', approvedVersion: '', isFinal: true, ongoingType: type, clientId: c.id, finalTier: srcKey, fromOption: srcKey, finalStatus: 'Draft', made: new Date().toISOString(),
      versions: { A: base, B: blank(), C: blank() },
    };
    data.activeBoqClientId = id; made = id;
  });
  if (!made) return;
  goRoute('boq');
  toast(type === 'extra' ? 'Additional work estimate created — add items as the site goes on' : 'Running estimate created — add rooms and items as the site goes on');
}
export function openOngoing(id: string) {
  const ok = saveStudio(d => { const b = (d.boqs || {})[id]; if (!b) return false; d.activeBoqClientId = id; b.activeVersion = 'A'; });
  if (ok !== false) goRoute('boq');
}
export function setOngoingStatus(id: string, st: 'Draft' | 'Shared' | 'Approved') {
  saveStudio(d => {
    const b = (d.boqs || {})[id]; if (!b || b.finalStatus === st) return false;
    b.finalStatus = st;
    if (st === 'Approved') { b.approvedVersion = 'A'; b.approvedAt = new Date().toISOString(); } else b.approvedVersion = '';
  });
}
export function deleteOngoing(id: string) {
  saveStudio(d => { if (!(d.boqs || {})[id]) return false; delete d.boqs[id]; if (d.activeBoqClientId === id) d.activeBoqClientId = ''; });
}
