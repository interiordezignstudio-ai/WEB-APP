/* eslint-disable @typescript-eslint/no-explicit-any */
// First meeting form on a lead — the studio's "Client Meeting Questionnaire" (12 sections), a lead score
// out of 100 (the questionnaire's scoring reference), and a client PDF (meeting summary, without the internal part).
// Saved on the lead as `meetForm` (a new key — nothing existing is changed or removed).
import {CIVIL_WORK,meetingScope,workIn} from './renovation';
import { changeLead, normPossession, normProperty, phoneDigits } from './leads';
import { toast } from './save';
import { whatsappLink } from './clients';
import { deliverPdfFile, fileSafe, isTouchDevice } from './pdf';
import { specPdf, type Spec, type SpecBlock } from './docspec';

export type MfField = { k: string; label: string; type: 'one' | 'many' | 'line' | 'text' | 'date'; opts?: string[]; ph?: string };
export type MfSection = { id: string; title: string; internal?: boolean; fields: MfField[] };

export const MF_SECTIONS: MfSection[] = [
  { id: 'lead', title: 'Lead information', fields: [
    { k: 'name', label: 'Client name', type: 'line' },
    { k: 'phone', label: 'Mobile number', type: 'line' },
    { k: 'email', label: 'Email ID', type: 'line' },
    { k: 'source', label: 'Lead source', type: 'one', opts: ['Instagram', 'Facebook', 'Google', 'Referral', 'Existing Client', 'Website', 'WhatsApp', 'Other'] },
    { k: 'heard', label: 'How did you hear about us?', type: 'line' },
  ] },
  { id: 'property', title: 'Property details', fields: [
    { k: 'location', label: 'Project location', type: 'line', ph: 'Area, society' },
    { k: 'ptype', label: 'Property type', type: 'one', opts: ['1 BHK', '2 BHK', '3 BHK', '4 BHK', 'Villa', 'Row House', 'Office', 'Restaurant', 'Retail / Shop', 'Other'] },
    { k: 'carpet', label: 'Approximate carpet area', type: 'line', ph: 'e.g. 1,250 sq.ft' },
    { k: 'project', label: 'Project type', type: 'one', opts: ['New Property – Full Interior', 'New Property – Partial Interior', 'Renovation', 'Existing Home Makeover', 'Commercial Interior'] },
    { k: 'status', label: 'Current property status', type: 'one', opts: ['Possession Received', 'Possession Expected', 'Under Construction', 'Existing Property', 'Renovation'] },
    { k: 'plan', label: 'Do you have the floor plan?', type: 'one', opts: ['Yes', 'No', 'Will share later'] },
  ] },
  { id: 'req', title: 'Requirements', fields: [
    { k: 'areas', label: 'Areas to be designed', type: 'many', opts: ['Living Room', 'Dining', 'Kitchen', 'Master Bedroom', 'Bedroom 2', 'Bedroom 3', 'Kids Room', 'Guest Room', 'Study', 'Pooja Room', 'Walk-in Wardrobe', 'Balcony', 'Entrance', 'Full House', 'Other'] },
    { k: 'services', label: 'Services required', type: 'many', opts: ['Interior Design', '3D Design', 'Modular Kitchen', 'Wardrobes', 'TV Unit', 'False Ceiling', 'Electrical & Lighting', ...CIVIL_WORK, 'Painting', 'Flooring', 'Wallpaper', 'Curtains', 'Loose Furniture', 'Custom Furniture', 'Complete Turnkey Execution'] },
    { k: 'reuse', label: 'Existing furniture / items to reuse', type: 'text' },
    { k: 'mainReq', label: 'Most important requirement for the project', type: 'text' },
  ] },
  { id: 'life', title: 'Lifestyle', fields: [
    { k: 'staying', label: 'Who will be staying in the property?', type: 'many', opts: ['Couple', 'Children', 'Parents', 'Senior Citizens', 'Frequent Guests', 'Other'] },
    { k: 'wfh', label: 'Do you work from home?', type: 'one', opts: ['Yes, regularly', 'Sometimes', 'No'] },
    { k: 'lifeReq', label: 'Important lifestyle requirements', type: 'many', opts: ['Maximum Storage', 'Easy Maintenance', 'Luxury Look', 'Minimal Look', 'Work From Home', 'Vastu', 'Smart Home', 'Child Friendly', 'Senior Citizen Friendly', 'Pet Friendly', 'Entertainment', 'Other'] },
    { k: 'lifeNotes', label: 'Family / lifestyle notes', type: 'text' },
  ] },
  { id: 'design', title: 'Design preferences', fields: [
    { k: 'style', label: 'Preferred design style', type: 'many', opts: ['Modern', 'Contemporary', 'Modern Luxury', 'Minimal', 'Scandinavian', 'Traditional', 'Classic', 'Industrial', 'Japandi', 'Not Sure'] },
    { k: 'mood', label: 'Preferred atmosphere', type: 'many', opts: ['Warm & Cozy', 'Bright & Fresh', 'Luxury & Elegant', 'Minimal & Clean', 'Bold & Dramatic', 'Natural & Earthy', 'Not Sure'] },
    { k: 'colours', label: 'Preferred colour palette', type: 'many', opts: ['Warm Neutrals', 'Beige / Cream', 'Brown / Wood', 'Earthy', 'Pastel', 'White', 'Dark / Rich', 'Bold Colours', 'Not Sure'] },
    { k: 'dislikes', label: 'Colours / materials the client does NOT like', type: 'text' },
    { k: 'refs', label: 'Reference images', type: 'one', opts: ['Yes – can share', 'No', 'Pinterest / Instagram collection'] },
    { k: 'refLink', label: 'Reference images / Pinterest / Instagram link', type: 'line' },
  ] },
  { id: 'budget', title: 'Budget', fields: [
    { k: 'budgetDecided', label: 'Have you decided your interior budget?', type: 'one', opts: ['Yes', 'Approximate idea', 'Not yet', 'Need guidance'] },
    { k: 'budget', label: 'Approximate budget', type: 'one', opts: ['Below ₹5 Lakh', '₹5–10 Lakh', '₹10–15 Lakh', '₹15–25 Lakh', '₹25–40 Lakh', '₹40–60 Lakh', '₹60 Lakh+', 'Not Decided'] },
    { k: 'priority', label: 'What is more important?', type: 'one', opts: ['Lowest Possible Cost', 'Value for Money', 'Balance of Quality & Budget', 'Premium Quality', 'Luxury / High-End Finish'] },
    { k: 'budgetNotes', label: 'Budget discussion / special expectations', type: 'text' },
  ] },
  { id: 'time', title: 'Timeline', fields: [
    { k: 'start', label: 'When would you like to start?', type: 'one', opts: ['Immediately', 'Within 15 Days', 'Within 1 Month', '1–3 Months', '3–6 Months', '6+ Months', 'Not Decided'] },
    { k: 'finish', label: 'When do you want the project completed?', type: 'one', opts: ['1–3 Months', '3–6 Months', '6–9 Months', '9–12 Months', 'No Fixed Deadline'] },
    { k: 'deadline', label: 'Important deadline', type: 'one', opts: ['Housewarming', 'Wedding', 'Festival', 'Possession Deadline', 'Moving Date', 'Rental Requirement', 'No Fixed Deadline', 'Other'] },
    { k: 'deadlineDate', label: 'Important date / deadline', type: 'date' },
  ] },
  { id: 'decide', title: 'Decision making', fields: [
    { k: 'involved', label: 'Who will be involved in the final decision?', type: 'many', opts: ['Myself', 'Spouse', 'Parents', 'Family', 'Business Partner', 'Property Owner', 'Other'] },
    { k: 'approver', label: 'Who will approve the final quotation?', type: 'one', opts: ['Myself', 'Spouse', 'Both', 'Parents / Family', 'Business Partner', 'Property Owner', 'Other'] },
    { k: 'dmInvolved', label: 'Is the main decision-maker involved?', type: 'one', opts: ['Yes', 'No', 'Partially'] },
  ] },
  { id: 'expect', title: 'Expectations', fields: [
    { k: 'choose', label: 'Most important when selecting an interior designer', type: 'many', opts: ['Design Quality', 'Budget', 'Material Quality', 'Workmanship', 'Transparency', 'Timely Completion', 'Site Supervision', 'Communication', 'After-Sales Support', 'Reputation'] },
    { k: 'concern', label: 'Biggest concern about an interior project', type: 'many', opts: ['Going Over Budget', 'Delays', 'Poor Quality', 'Poor Workmanship', 'Hidden Charges', 'Material Quality', 'Site Management', 'Communication', 'Design Not Matching Expectations', 'Nothing Specific'] },
    { k: 'whyUs', label: 'What would make you choose us for your project?', type: 'text' },
  ] },
  { id: 'site', title: 'Site visit', fields: [
    { k: 'siteReady', label: 'Is the site ready for a visit?', type: 'one', opts: ['Yes', 'Yes, appointment required', 'Under Construction', 'Possession Pending', 'Not Ready'] },
    { k: 'visitDate', label: 'Preferred site visit date', type: 'date' },
    { k: 'visitTime', label: 'Preferred site visit time', type: 'one', opts: ['10 am – 12 pm', '12 – 2 pm', '2 – 4 pm', '4 – 6 pm', '6 – 8 pm'] },
    { k: 'address', label: 'Complete site address', type: 'text' },
  ] },
  { id: 'notes', title: 'Client conversation notes', fields: [
    { k: 'discussed', label: 'Important points discussed during the meeting', type: 'text' },
  ] },
  { id: 'internal', title: 'Internal team assessment', internal: true, fields: [
    { k: 'quality', label: 'Lead quality', type: 'one', opts: ['Hot', 'Warm', 'Cold'] },
    { k: 'budgetQ', label: 'Budget quality', type: 'one', opts: ['Strong', 'Reasonable', 'Low', 'Not Discussed'] },
    { k: 'clarity', label: 'Requirement clarity', type: 'one', opts: ['Very Clear', 'Clear', 'Somewhat Clear', 'Not Clear'] },
    { k: 'intent', label: 'Buying intent', type: 'one', opts: ['Ready to Proceed', 'Most Likely', 'Needs Family Discussion', 'Comparing Designers', 'Just Exploring'] },
    { k: 'nextAction', label: 'Next action', type: 'one', opts: ['Schedule Site Visit', 'Send Portfolio', 'Send Process Details', 'Send Estimate', 'Follow-up Call', 'Follow-up Later', 'Close Lead'] },
    { k: 'designer', label: 'Assigned designer', type: 'line' },
    { k: 'nextDate', label: 'Next follow-up date', type: 'date' },
    { k: 'internalNotes', label: 'Internal notes', type: 'text' },
  ] },
];

export const mfHas = (l: any) => Boolean(l && l.meetForm && l.meetForm.a && Object.values(l.meetForm.a).some((v: any) => (Array.isArray(v) ? v.length : String(v || '').trim())));

const PROP_FROM: Record<string, string> = { '1 BHK': '1BHK', '2 BHK': '2BHK', '3 BHK': '3BHK', '4 BHK': '4BHK', 'Villa': 'Villa', 'Row House': 'Villa', 'Office': 'Commercial', 'Restaurant': 'Commercial', 'Retail / Shop': 'Commercial' };
const SRC_MAP: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', 'meta ads': 'Facebook', google: 'Google', referral: 'Referral', website: 'Website', whatsapp: 'WhatsApp' };
const BUDGET_MID: Record<string, number> = { 'Below ₹5 Lakh': 4, '₹5–10 Lakh': 7.5, '₹10–15 Lakh': 12.5, '₹15–25 Lakh': 20, '₹25–40 Lakh': 32.5, '₹40–60 Lakh': 50, '₹60 Lakh+': 60 };
function budgetBand(rupees: number) { const L = rupees / 100000; if (!L) return ''; if (L < 5) return 'Below ₹5 Lakh'; if (L < 10) return '₹5–10 Lakh'; if (L < 15) return '₹10–15 Lakh'; if (L < 25) return '₹15–25 Lakh'; if (L < 40) return '₹25–40 Lakh'; if (L < 60) return '₹40–60 Lakh'; return '₹60 Lakh+'; }
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** The form as saved, or a new one filled from what the lead already has. */
export function mfStart(l: any, me: any, staffName: (e: string) => string) {
  const old = (l.meetForm && l.meetForm.a) || {};
  if (mfHas(l)) return { date: l.meetForm.date || today(), by: l.meetForm.by || me.email, a: { ...old } };
  const r = l.requirements || {};
  const prop = Object.keys(PROP_FROM).find(k => PROP_FROM[k] === normProperty(l.property || r.propertyType));
  const src = SRC_MAP[String(l.source || '').toLowerCase()] || (l.source ? 'Other' : '');
  return {
    date: today(), by: me.email,
    a: {
      name: l.name || '', phone: l.phone || '', email: l.email || '', source: src, heard: src === 'Other' ? l.source : '',
      location: l.location || r.area || '', ptype: prop || '', budget: budgetBand(Number(l.budget) || 0),
      status: /ready|received/i.test(l.possession || '') ? 'Possession Received' : /construction/i.test(l.possession || '') ? 'Under Construction' : '',
      mainReq: r.notes || '', services:workIn(r.scope||[]), designer: staffName(l.ownerEmail) || '',
    } as Record<string, any>,
  };
}

/** Lead score out of 100, using the questionnaire's scoring reference. */
export function mfScore(a: Record<string, any>) {
  const parts: [string, number, number | null][] = [];
  const pick = (v: any, map: Record<string, number>) => (v && map[v] !== undefined ? map[v] : null);
  let b = pick(a.budget, { '₹60 Lakh+': 25, '₹40–60 Lakh': 25, '₹25–40 Lakh': 23, '₹15–25 Lakh': 20, '₹10–15 Lakh': 15, '₹5–10 Lakh': 10, 'Below ₹5 Lakh': 5, 'Not Decided': 3 });
  if (b === null || a.budget === 'Not Decided') { const d = pick(a.budgetDecided, { 'Yes': 15, 'Approximate idea': 10, 'Not yet': 4, 'Need guidance': 6 }); if (d !== null) b = Math.max(b || 0, d); }
  parts.push(['Budget', 25, b]);
  parts.push(['Timeline', 20, pick(a.start, { 'Immediately': 20, 'Within 15 Days': 20, 'Within 1 Month': 17, '1–3 Months': 13, '3–6 Months': 8, '6+ Months': 4, 'Not Decided': 2 })]);
  parts.push(['Decision maker', 15, pick(a.dmInvolved, { 'Yes': 15, 'Partially': 8, 'No': 3 })]);
  const areas: string[] = a.areas || []; const services: string[] = a.services || [];
  let sc: number | null = pick(a.project, { 'New Property – Full Interior': 15, 'Commercial Interior': 13, 'Renovation': 11, 'New Property – Partial Interior': 9, 'Existing Home Makeover': 8 });
  if (areas.includes('Full House') || services.includes('Complete Turnkey Execution')) sc = 15;
  else if (areas.length) sc = Math.max(sc || 0, areas.length >= 5 ? 12 : areas.length >= 3 ? 9 : 5);
  parts.push(['Project scope', 15, sc]);
  parts.push(['Buying intent', 15, pick(a.intent, { 'Ready to Proceed': 15, 'Most Likely': 12, 'Needs Family Discussion': 8, 'Comparing Designers': 6, 'Just Exploring': 3 })]);
  parts.push(['Site readiness', 10, pick(a.siteReady, { 'Yes': 10, 'Yes, appointment required': 8, 'Possession Pending': 5, 'Under Construction': 4, 'Not Ready': 2 })]);
  const total = parts.reduce((t, p) => t + (p[2] || 0), 0);
  const answered = parts.filter(p => p[2] !== null).length;
  const band = total >= 75 ? 'Hot' : total >= 50 ? 'Warm' : 'Cold';
  return { total, band, answered, parts };
}

/** Save the form, and copy the answers the lead list uses onto the lead (only filling gaps / clear updates). */
export function mfSave(leadId: string, me: any, f: { date: string; by: string; a: Record<string, any> }, first: boolean) {
  const a = f.a; const s = mfScore(a);
  return changeLead(leadId, me, (l, h) => {
    const previousAnswers=l.meetForm?.a || {};
    l.meetForm = { date: f.date, by: f.by, a, score: s.total, band: a.quality || s.band, updatedAt: new Date().toISOString(), updatedBy: me.email, ...(l.meetForm && l.meetForm.sentAt ? { sentAt: l.meetForm.sentAt, sentBy: l.meetForm.sentBy } : {}) };
    const t = (v: any) => String(v || '').trim();
    if (t(a.name)) l.name = t(a.name);
    if (t(a.phone) && !l.phone) l.phone = t(a.phone);
    if (t(a.email)) l.email = t(a.email);
    if (t(a.location)) l.location = t(a.location);
    if (PROP_FROM[a.ptype]) l.property = PROP_FROM[a.ptype];
    if (BUDGET_MID[a.budget] && budgetBand(Number(l.budget) || 0) !== a.budget) l.budget = Math.round(BUDGET_MID[a.budget] * 100000);
    const poss = ({ 'Possession Received': 'Ready', 'Existing Property': 'Ready', 'Renovation': 'Ready', 'Under Construction': 'Under construction' } as any)[a.status];
    if (poss) l.possession = normPossession(poss);
    const r = l.requirements && typeof l.requirements === 'object' ? l.requirements : (l.requirements = {});
    if ((a.style || []).length) r.style = a.style.join(', ');
    if (a.approver) r.decisionMaker = a.approver;
    const scope=meetingScope(r.scope||[],previousAnswers,a);
    if(scope.length||r.scope) r.scope=scope;
    if (a.nextDate && a.nextAction !== 'Close Lead') h.next(l, 'followup', `${a.nextDate}T11:00`, a.nextAction || 'Follow up');
    h.act({ type: 'requirements', note: `${first ? 'First meeting form filled' : 'First meeting form updated'} · score ${s.total}/100 (${a.quality || s.band})` });
  });
}

const join = (v: any) => (Array.isArray(v) ? v.join(', ') : String(v || '').trim());
const dmy = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
const show = (fd: MfField, v: any) => (fd.type === 'date' ? dmy(v) : join(v));

/** The client PDF: the meeting summary, without the internal assessment. */
export function mfSpec(state: any, l: any, me: any, staffName: (e: string) => string): Spec {
  const f = l.meetForm || { a: {} }; const a = f.a || {};
  const sp = state.studioProfile || {};
  const blocks: SpecBlock[] = [];
  const first = String(a.name || l.name || '').trim().split(/\s+/)[0];
  blocks.push({ type: 'text', body: true, text: `Dear ${first || 'Sir / Madam'},\nThank you for meeting us. This is a summary of what we understood about your home and your requirements. Please go through it and tell us if anything needs to be added or changed — it will be the base for your design and estimate.` });
  MF_SECTIONS.filter(s => !s.internal && s.id !== 'lead').forEach(s => {
    const rows = s.fields.filter(fd => show(fd, a[fd.k])).map(fd => ({ l: fd.label, cells: [show(fd, a[fd.k])] }));
    if (rows.length) blocks.push({ type: 'kv', title: s.title, rows });
  });
  const steps = ['Lead call', 'First meeting', 'Site visit', 'Design consultation', 'Quotation', 'Project confirmation'];
  const nextLines = [
    a.visitDate || a.visitTime ? `Site visit: ${[dmy(a.visitDate), a.visitTime].filter(Boolean).join(', ')}` : '',
    a.plan === 'Will share later' || a.plan === 'No' ? 'Please share the floor plan (photo or PDF) on WhatsApp.' : '',
    a.refs && a.refs !== 'No' && !a.refLink ? 'Please share your reference images / Pinterest board.' : '',
  ].filter(Boolean);
  blocks.push({ type: 'kv', title: 'What happens next', rows: [{ l: 'Our process', cells: [steps.join('  →  ')] }, ...nextLines.map((t, i) => ({ l: i ? '' : 'Next', cells: [t] }))] });
  const by = staffName(f.by || me.email);
  return {
    title: 'Meeting Summary', docTitle: `Meeting summary — ${l.name}`, filename: `Meeting_summary_${fileSafe(l.name)}.html`,
    info: { leftLabel: 'Prepared for', leftName: a.name || l.name, leftSub: [a.phone || l.phone, a.email || l.email, a.location || l.location].filter(Boolean).join(' · '), rightLabel: 'Meeting', rightLines: [dmy(f.date), by ? `With ${by}` : '', sp.phone ? `Call ${sp.phone}` : ''].filter(Boolean) },
    blocks,
  };
}

let busy = false;
/** Phone: share sheet with the PDF. Computer: save the PDF and open the client's WhatsApp chat. */
export async function mfSend(state: any, l: any, me: any, staffName: (e: string) => string) {
  if (!mfHas(l)) { toast('Fill the meeting form first'); return; }
  if (busy) return; busy = true; toast('Making the PDF…');
  let blob: Blob | null = null;
  try { blob = await specPdf(state, mfSpec(state, l, me, staffName)); } catch (err) { console.error(err); blob = null; }
  busy = false;
  if (!blob) { toast('The PDF could not be made — check the internet and try again'); return; }
  const fileName = `Meeting_summary_${fileSafe(l.name)}.pdf`;
  const sp = state.studioProfile || {};
  const first = String(l.name || '').trim().split(/\s+/)[0] || '';
  const msg = `Hi ${first}, thank you for your time today. Here is a summary of our meeting and your requirements. Please have a look and tell us if anything needs to be added or changed.\n– ${me.name}${sp.name ? ', ' + sp.name : ''}`;
  const markSent = () => changeLead(l.id, me, x => { if (x.meetForm) { x.meetForm.sentAt = new Date().toISOString(); x.meetForm.sentBy = me.email; } });
  let file: File | null = null; try { file = new File([blob], fileName, { type: 'application/pdf' }); } catch { file = null; }
  if (isTouchDevice() && file && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], text: msg, title: 'Meeting summary' }); markSent(); toast('Sent'); }
    catch (err: any) { if (!err || err.name !== 'AbortError') deliverPdfFile(blob, fileName); }
    return;
  }
  deliverPdfFile(blob, fileName);
  const url = (phoneDigits(l.phone || '') ? whatsappLink(l.phone) : 'https://wa.me/') + '?text=' + encodeURIComponent(msg);
  window.open(url, '_blank', 'noopener');
  markSent();
  toast('PDF saved — attach it in the WhatsApp chat that just opened');
}
