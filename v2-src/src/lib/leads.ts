// Leads — the same rules and saved shapes as the studio app (index.html, "Leads CRM" and the call flow).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { formatINR, formatLakhs, whenLabel } from './home';
import { saveStudio, uid } from './save';

export const LEAD_STAGES = ['New Enquiry', 'Call Back', 'Interested', 'Meeting Scheduled', 'Meeting Done', 'Estimate Sent', 'Negotiation', 'Closed Won', 'Not Interested'];
export const CLOSED = ['Closed Won', 'Not Interested'];
const LEGACY: Record<string, string> = { 'Discovery Call': 'Interested', 'Site Visit Done': 'Meeting Done', 'BOQ Shared': 'Estimate Sent' };
export const MEETING_KINDS = ['Site visit', 'Office meeting', 'Online meeting'];
export const NOT_INTERESTED_REASONS = ['Budget too low', 'Already hired someone', 'Just exploring', 'Project postponed', 'Wrong number / not reachable', 'Other'];
export const SCOPE_OPTIONS = ['Full home', 'Modular kitchen', 'Wardrobes', 'Living room', 'Bedrooms', 'False ceiling', 'Painting', 'Renovation / civil', 'Office / commercial'];
export const STYLE_OPTIONS = ['Not decided', 'Modern', 'Contemporary', 'Minimal', 'Classic / luxury', 'Indian traditional', 'Scandinavian'];
export const POSSESSION_OPTIONS = ['Ready / possession received', 'Within 3 months', '3–6 months', '6–12 months', 'More than a year', 'Under construction', 'Not sure'];
export const PROPERTY_OPTIONS = ['1BHK', '2BHK', '2.5BHK', '3BHK', '3.5BHK', '4BHK', '5BHK+', 'Villa', 'Row house', 'Penthouse', 'Commercial'];
export const SOURCES: [string, string][] = [['BNI', 'BNI Referral'], ['Meta Ads', 'Meta Ads'], ['Referral', 'Past Client Referral'], ['Website', 'Website Enquiry']];
export const NEXT_PRESETS = ['Call', 'Call back', 'Follow up', 'WhatsApp follow-up', 'Book meeting', 'Send estimate', 'Follow up on estimate'];
export const CALL_TEXT: Record<string, string> = { no_answer: 'No answer', callback: 'Busy — call back', interested: 'Interested', not_interested: 'Not interested', considering: 'Still considering', negotiating: 'Negotiating', ready: 'Ready to book', spoke: 'Spoke' };

const pad2 = (n: number) => String(n).padStart(2, '0');
export const localDT = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const roundUp15 = (d: Date) => { const x = new Date(d); x.setSeconds(0, 0); x.setMinutes(Math.ceil(x.getMinutes() / 15) * 15); return x; };
export const atTime = (days: number, h: number, m = 0) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); return d; };
export const parseDT = (s: any) => { if (!s) return null; const d = new Date(String(s).length === 10 ? `${s}T10:00` : String(s).replace(/([+-]\d\d)(\d\d)$/, '$1:$2')); return isNaN(+d) ? null : d; };
export const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th'}`;
export const phoneDigits = (p: string) => String(p || '').replace(/[^\d+]/g, '');
export const getDateOffset = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().split('T')[0]; };

export function quickTimes(kind: string) {
  const now = new Date(); const list: [string, Date][] = [];
  if (kind !== 'meeting') {
    list.push(['In 1 hour', roundUp15(new Date(now.getTime() + 3600000))]);
    list.push(['In 3 hours', roundUp15(new Date(now.getTime() + 3 * 3600000))]);
    if (now.getHours() < 17) list.push(['This evening 6 pm', atTime(0, 18)]);
  } else if (now.getHours() < 15) list.push(['Today 5 pm', atTime(0, 17)]);
  list.push(['Tomorrow 11 am', atTime(1, 11)]);
  if (kind === 'meeting') list.push(['Tomorrow 4 pm', atTime(1, 16)]);
  list.push(['In 2 days', atTime(2, 11)]);
  return list;
}

export function normalizeLead(l: any) {
  if (!l) return l;
  if (LEGACY[l.stage]) l.stage = LEGACY[l.stage];
  if (!l.stage) l.stage = 'New Enquiry';
  if (!Array.isArray(l.activities)) l.activities = [];
  if (!Array.isArray(l.meetings)) l.meetings = [];
  if (!l.requirements || typeof l.requirements !== 'object') l.requirements = {};
  if (!l.possession && l.requirements.possession) l.possession = l.requirements.possession;
  return l;
}
export function leadNext(l: any) {
  if (CLOSED.includes(l.stage)) return null;
  if (l.next && l.next.at) return l.next;
  if (l.followup) {
    // a lead that came in after 10:00 on its follow-up day is due from when it came in, not from 10:00
    let at = `${l.followup}T10:00`;
    const c = parseDT(l.createdAt); const f = parseDT(at);
    if (c && f && c > f) { const p2 = (n: number) => String(n).padStart(2, '0'); if (`${c.getFullYear()}-${p2(c.getMonth() + 1)}-${p2(c.getDate())}` === l.followup) at = `${l.followup}T${p2(c.getHours())}:${p2(c.getMinutes())}`; }
    return { type: 'followup', at, label: 'Follow up' };
  }
  return { type: 'call', at: '', label: 'First call' };
}
export const isCallLike = (a: any) => a && (a.type === 'call' || (a.type === 'discussion' && a.channel === 'Call'));
export const lastCall = (l: any) => (l.activities || []).find(isCallLike);
export function missedInARow(l: any) { let n = 0; for (const a of (l.activities || [])) { if (a.type !== 'call') continue; if (a.outcome === 'no_answer') n++; else break; } return n; }
/** Which Leads tab a lead sits in: never called, called with its next call due now, or called and waiting. */
export function leadCallBucket(l: any): 'todo' | 'due' | 'called' {
  if (CLOSED.includes(l.stage)) return 'called';
  const called = (l.activities || []).some((a: any) => isCallLike(a) || ['call', 'discussion', 'meeting', 'whatsapp', 'estimate'].includes(a.type)) || (l.meetings || []).some((m: any) => m.status === 'scheduled');
  if (!called) return 'todo';
  const n = leadNext(l); const d = n && n.at ? parseDT(n.at) : null;
  return d && d <= new Date() ? 'due' : 'called';
}
export function suggestNoAnswerTime(l: any) {
  const n = missedInARow(l) + 1; const d = new Date();
  if (n >= 3) return localDT(atTime(1, 11));
  const t = roundUp15(new Date(d.getTime() + (n === 1 ? 2 : 4) * 3600000));
  if (t.getHours() >= 20 || t.getHours() < 9) return localDT(atTime(t.getHours() < 9 && t.getDate() === d.getDate() ? 0 : 1, 11));
  return localDT(t);
}

export function normProperty(v: any) {
  const s = String(v || '').toUpperCase().replace(/_/g, ' ');
  const m = s.match(/(\d)\s*(\.5)?\s*BHK/); if (m) return `${m[1]}${m[2] || ''}BHK`;
  if (/VILLA|BUNGALOW|ROW/.test(s)) return 'Villa';
  if (/OFFICE|COMMERCIAL|SHOP/.test(s)) return 'Commercial';
  if (/PENTHOUSE/.test(s)) return 'Penthouse';
  const sq = s.match(/(\d{3,5})\s*(SQ|SFT|SQFT|SQ\.?\s*FT)/); if (sq) return `${sq[1]} sq.ft`;
  return v ? String(v).trim().replace(/_/g, ' ') : '';
}
export function normPossession(v: any) {
  const raw = String(v || '').trim(); if (!raw) return '';
  const s2 = raw.toLowerCase().replace(/_/g, ' ');
  const hit = POSSESSION_OPTIONS.find(o => o.toLowerCase() === s2); if (hit) return hit;
  if (/not sure|don.?t know|dont know|undecided|^na$|^n\/a$/.test(s2)) return 'Not sure';
  if (/ready|received|completed|immediate|move in|moved in|already|possession done|got possession|handed over|^yes$|^done$/.test(s2)) return 'Ready / possession received';
  const m = s2.match(/(\d+(?:\.\d+)?)\s*(?:-|to|–)?\s*(\d+(?:\.\d+)?)?\s*(month|months|mon|mnth|mths|year|years|yr|yrs)/);
  if (m) { let n = Number(m[2] || m[1]); if (/^y/.test(m[3])) n *= 12; if (n <= 3) return 'Within 3 months'; if (n <= 6) return '3–6 months'; if (n <= 12) return '6–12 months'; return 'More than a year'; }
  if (/under construction|construction|\buc\b|not ready|not yet|awaited|pending/.test(s2)) return 'Under construction';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}
export const joinPlace = (area: any, city: any) => { const a = String(area || '').trim(), c = String(city || '').trim(); return a && c && a.toLowerCase() !== c.toLowerCase() ? `${a}, ${c}` : (a || c); };

export function leadDateText(l: any) {
  const raw = l.createdAt || ''; if (!raw) return '';
  let d = new Date(raw); if (isNaN(+d)) d = new Date(String(raw).replace(/([+-]\d\d)(\d\d)$/, '$1:$2'));
  return isNaN(+d) ? String(raw) : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
export function leadInfoRows(l: any, money: boolean): [string, string][] {
  return [
    ['Date', leadDateText(l)], ['Platform', l.platform || (l.source === 'Meta Ads' ? 'Meta' : '')], ['City', l.city || (!l.area ? l.location : '') || ''],
    ['Area / location', l.area || ''], ['Property type', l.propertyType || ''], ['Property size', l.property || ''],
    ['Budget', money ? (Number(l.budget) ? formatLakhs(l.budget) : '') : '—'], ['Possession status', l.possession || ''],
    ['Planning to start', l.startPlan || ''], ['Email', l.email || ''], ['Lead ID', l.metaLeadId || ''],
  ];
}
export function activityText(a: any) {
  if (a.type === 'call') {
    let t = `Call — ${CALL_TEXT[a.outcome] || 'Spoke'}`;
    if (a.outcome === 'no_answer' && a.attempt) t += ` (${ordinal(a.attempt)} try)`;
    if (a.reason) t += `: ${a.reason}`;
    if (a.nextAt) t += ` · next ${whenLabel(a.nextAt).text.replace(' late', ' (overdue)')}`;
    return t;
  }
  if (a.type === 'meeting') {
    const when = a.start ? new Date(a.start).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
    return ({ scheduled: `${a.kind} booked · ${when}`, rescheduled: `${a.kind} moved to ${when}`, done: `${a.kind} done`, no_show: `${a.kind} — client did not show up`, cancelled: `${a.kind} cancelled` } as any)[a.outcome] || `${a.kind}`;
  }
  if (a.type === 'estimate') return `Estimate sent${a.amount ? ` — ${formatINR(a.amount)}` : ''}${a.estNo ? ` (${a.estNo})` : ''}`;
  if (a.type === 'requirements') return 'Requirements recorded';
  if (a.type === 'stage') return `Stage → ${a.stage}`;
  if (a.type === 'converted') return 'Converted to client';
  if (a.type === 'followup') { const d = parseDT(a.nextAt); return `Follow-up changed → ${a.label || 'Follow up'} · ${d ? d.toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''}`; }
  if (a.type === 'details') return 'Lead details edited';
  if (a.type === 'files') return `${a.count > 1 ? a.count + ' files' : 'File'} added: ${a.names || ''}`;
  if (a.type === 'whatsapp') return `WhatsApp — ${a.title || 'message'}${a.copied ? ' (copied)' : ''}`;
  if (a.type === 'discussion') return `${a.channel || 'Discussion'}${a.outcome && CALL_TEXT[a.outcome] ? ' — ' + CALL_TEXT[a.outcome] : ''}`;
  return a.note || 'Note';
}
export function calendarLink(l: any, m: any) {
  const end = new Date(parseDT(m.start) as Date); end.setMinutes(end.getMinutes() + Number(m.duration || 60));
  const c = (s: string) => s.replace(/[-:]/g, '') + '00';
  const r = l.requirements || {};
  const details = [`Client: ${l.name}${l.phone ? ' · ' + l.phone : ''}${l.email ? ' · ' + l.email : ''}`, r.propertyType || l.property ? `Property: ${r.propertyType || l.property}${r.area || l.location ? ', ' + (r.area || l.location) : ''}` : '', m.note ? `Note: ${m.note}` : ''].filter(Boolean).join('\n');
  const q = new URLSearchParams({ action: 'TEMPLATE', text: `${m.kind} — ${l.name} (Interior Dezign)`, dates: `${c(m.start)}/${c(localDT(end))}`, details, location: m.location || '', ctz: 'Asia/Kolkata' });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

// ---- changes: each is one save on the freshest data ----
function addActivity(l: any, a: any, by: string) {
  normalizeLead(l);
  l.activities.unshift(Object.assign({ id: uid('a'), at: new Date().toISOString(), by }, a));
  l.lastActivityAt = l.activities[0].at;
}
function setNext(l: any, type: string, at: string, label: string) { l.next = at ? { type, at, label } : null; l.followup = at ? at.slice(0, 10) : ''; }

/** Change one lead. `fn` gets the saved lead and helpers; return false to cancel. */
export function changeLead(id: string, me: any, fn: (l: any, h: { act: (a: any) => void; next: typeof setNext }) => void | false) {
  return saveStudio(data => {
    const l = (data.leads || []).find((x: any) => x.id === id); if (!l) return false;
    return fn(l, { act: a => addActivity(l, a, me.email), next: setNext });
  });
}

// Quick edits update only the lead's scope. Do not log a call or advance the pipeline.
export function saveLeadScope(id:string,me:any,scope:string[]) {
  return changeLead(id,me,(lead,h)=>{
    const req=lead.requirements || {};
    if (JSON.stringify(req.scope || [])===JSON.stringify(scope)) return;
    lead.requirements={...req,scope:[...scope]};
    h.act({type:'requirements'});
  });
}

export type Flow = { step: string; when: string; note: string; reason?: string; owner?: string; kind?: string; duration?: number; location?: string; scope?: string[]; req?: any; label?: string; fromCall?: boolean; estId?: string; amount?: any; sentDate?: string };

/** Save a finished call-flow step. Same results as saveLeadFlow() in the studio app. Returns a message, or '' if not saved. */
export function saveFlow(id: string, me: any, staffEmails: string[], f: Flow, extra: { meetingId?: string; boqs?: any } = {}): { msg: string; meeting?: any; lead?: any } {
  let msg = 'Saved'; let meeting: any = null; let lead: any = null;
  const ok = changeLead(id, me, (l, h) => {
    normalizeLead(l);
    if (f.owner && f.owner !== l.ownerEmail && staffEmails.includes(f.owner)) l.ownerEmail = f.owner;
    const when = f.when; const note = f.note.trim();
    if (f.req) {
      const r = l.requirements || {}; const v = f.req;
      r.propertyType = v.propertyType; r.area = String(v.area || '').trim(); r.budgetLakhs = v.budgetLakhs; r.possession = String(v.possession || '').trim();
      r.style = v.style; r.decisionMaker = String(v.decisionMaker || '').trim(); r.notes = String(v.notes || '').trim(); r.scope = f.scope || r.scope || [];
      l.requirements = r;
      if (r.propertyType) { r.propertyType = normProperty(r.propertyType); l.property = r.propertyType; }
      if (r.area) l.location = r.area;
      if (Number(r.budgetLakhs) > 0) l.budget = Math.round(Number(r.budgetLakhs) * 100000);
      if (r.possession) l.possession = normPossession(r.possession);
    }
    if (f.step === 'requirements') {
      h.act({ type: 'requirements' });
      if (['New Enquiry', 'Call Back'].includes(l.stage)) l.stage = 'Interested';
      msg = 'Requirements saved';
    } else if (f.step === 'no_answer') {
      const attempt = missedInARow(l) + 1;
      h.act({ type: 'call', outcome: 'no_answer', attempt, note, nextAt: when });
      h.next(l, 'call', when, `Call again (${ordinal(attempt + 1)} try)`);
      msg = `Logged — try again ${whenLabel(when).text}`;
    } else if (f.step === 'callback') {
      h.act({ type: 'call', outcome: 'callback', note, nextAt: when });
      if (l.stage === 'New Enquiry') l.stage = 'Call Back';
      h.next(l, 'callback', when, 'Call back (they asked)');
      msg = `Call back ${whenLabel(when).text}`;
    } else if (f.step === 'not_interested') {
      h.act({ type: 'call', outcome: 'not_interested', reason: f.reason || 'Not given', note });
      l.stage = 'Not Interested'; l.lostReason = f.reason || ''; h.next(l, '', '', '');
      msg = `${l.name} marked not interested — hidden from the list`;
    } else if (['later', 'considering', 'negotiating'].includes(f.step)) {
      const outcome = f.step === 'later' ? 'interested' : f.step;
      h.act({ type: 'call', outcome, note, nextAt: when });
      if (f.step === 'later' && ['New Enquiry', 'Call Back'].includes(l.stage)) l.stage = 'Interested';
      if (f.step === 'negotiating') l.stage = 'Negotiation';
      h.next(l, f.step === 'later' ? 'followup' : 'estimate_followup', when, f.step === 'later' ? 'Follow up' : f.step === 'negotiating' ? 'Follow up on negotiation' : 'Follow up on estimate');
      msg = `Follow-up ${whenLabel(when).text}`;
    } else if (f.step === 'ready') {
      h.act({ type: 'call', outcome: 'ready', note });
      msg = `${l.name} is ready to book`;
    } else if (f.step === 'meeting') {
      const kind = f.kind || 'Site visit'; const duration = Number(f.duration || 60); const location = String(f.location || '').trim();
      let m = extra.meetingId ? l.meetings.find((x: any) => x.id === extra.meetingId) : null; const isNew = !m;
      if (isNew) { m = { id: uid('m'), kind, start: when, duration, location, note, status: 'scheduled', by: me.email }; l.meetings.unshift(m); }
      else { Object.assign(m, { kind, start: when, duration, location, status: 'scheduled' }); if (note) m.note = note; }
      if (f.fromCall) h.act({ type: 'call', outcome: 'interested', note: '' });
      h.act({ type: 'meeting', outcome: isNew ? 'scheduled' : 'rescheduled', kind, start: when, note, meetingId: m.id });
      l.stage = 'Meeting Scheduled'; h.next(l, 'meeting', when, kind);
      msg = `${kind} booked for ${whenLabel(when).text}`; meeting = { ...m };
    } else if (f.step === 'meet_done') {
      const m = l.meetings.find((x: any) => x.id === extra.meetingId);
      if (m) m.status = 'done';
      h.act({ type: 'meeting', outcome: 'done', kind: m ? m.kind : 'Meeting', note, meetingId: extra.meetingId });
      l.stage = 'Meeting Done';
      h.next(l, 'estimate_due', when, 'Send estimate');
      msg = `Meeting done — send estimate ${whenLabel(when).text}`;
    } else if (f.step === 'meet_noshow' || f.step === 'meet_cancel') {
      const m = l.meetings.find((x: any) => x.id === extra.meetingId);
      const outcome = f.step === 'meet_noshow' ? 'no_show' : 'cancelled';
      if (m) m.status = outcome;
      h.act({ type: 'meeting', outcome, kind: m ? m.kind : 'Meeting', note, meetingId: extra.meetingId });
      l.stage = 'Interested';
      h.next(l, 'callback', when, outcome === 'no_show' ? 'Call — missed meeting' : 'Call to re-book meeting');
      msg = `Call ${l.name} ${whenLabel(when).text}`;
    } else if (f.step === 'estimate') {
      const amount = Number(f.amount || 0); const sentDate = f.sentDate || new Date().toISOString().split('T')[0];
      const b = f.estId && (extra.boqs || {})[f.estId];
      l.estimate = { estId: f.estId || '', estNo: b ? b.estimateNo : '', amount, sentDate, by: me.email };
      h.act({ type: 'estimate', amount, estNo: b ? b.estimateNo : '', note, nextAt: when });
      l.stage = 'Estimate Sent';
      h.next(l, 'estimate_followup', when, 'Follow up on estimate');
      msg = `Estimate recorded — follow up ${whenLabel(when).text}`;
    } else if (f.step === 'edit_next') {
      const label = (f.label || '').trim() || 'Follow up'; const owner = f.owner || l.ownerEmail; const old = l.next || {};
      const type = label === old.label && old.type ? old.type : /estimate/i.test(label) ? 'estimate_followup' : /^call/i.test(label) ? 'call' : 'followup';
      h.next(l, type, when, label); if (note) l.next.note = note;
      if (owner && owner !== l.ownerEmail) l.ownerEmail = owner;
      h.act({ type: 'followup', label, nextAt: when, note, owner: owner !== me.email ? owner : undefined });
      msg = `Follow-up: ${label} · ${whenLabel(when).text}`;
    } else return false;
    lead = JSON.parse(JSON.stringify(l));
  });
  return ok ? { msg, meeting, lead } : { msg: '' };
}

export function editLeadDetails(id: string, me: any, v: Record<string, string>, money: boolean) {
  let msg = '';
  const ok = changeLead(id, me, (l, h) => {
    normalizeLead(l);
    const keys = ['name', 'phone', 'location', 'property', 'budget', 'possession', 'email', 'propertyType', 'startPlan'];
    const before: any = Object.fromEntries(keys.map(k => [k, l[k]]));
    l.name = v.name.trim(); l.phone = v.phone.trim(); l.email = v.email.trim();
    l.area = v.area.trim(); l.city = v.city.trim(); l.location = joinPlace(l.area, l.city);
    l.propertyType = v.propertyType.trim(); l.startPlan = v.startPlan.trim();
    l.property = normProperty(v.property.trim());
    if (money) l.budget = Math.round((Number(v.budget) || 0) * 100000);
    l.possession = normPossession(v.possession.trim());
    const req = l.requirements || (l.requirements = {});
    req.propertyType = l.property; req.area = l.location; req.possession = l.possession; if (l.budget) req.budgetLakhs = String(Math.round(l.budget / 100000 * 100) / 100);
    const labels: any = { name: 'name', phone: 'contact', location: 'location', property: 'property size', budget: 'budget', possession: 'possession', email: 'email', propertyType: 'property type', startPlan: 'planning to start' };
    const changed = keys.filter(k => String(before[k] || '') !== String(l[k] || '')).map(k => labels[k]);
    if (changed.length) h.act({ type: 'details', note: `Updated ${changed.join(', ')}` });
    msg = changed.length ? 'Lead details saved' : 'No changes';
  });
  return ok ? msg : '';
}

export function addLead(f: Record<string, string>, me: any) {
  const id = uid('l');
  const ok = saveStudio(data => {
    if (!Array.isArray(data.leads)) data.leads = [];
    data.leads.unshift({
      id, createdAt: new Date().toISOString(), name: f.name.trim(), phone: f.phone.trim(), location: f.location.trim(), email: f.email.trim(),
      property: normProperty(f.property) || '', budget: Math.round((Number(f.budgetLakhs) || 0) * 100000), possession: normPossession(f.possession),
      source: f.source || 'BNI', stage: 'New Enquiry', ownerEmail: f.ownerEmail || me.email, followup: f.followup || getDateOffset(1), notes: f.notes.trim(),
    });
  });
  // the studio app should not pop up "new lead" for a lead added on this device
  if (ok) { try { const k = 'interior_dezign_notified_leads_v1'; const s = JSON.parse(localStorage.getItem(k) || '[]'); s.push(id); localStorage.setItem(k, JSON.stringify(s.slice(-3000))); } catch { /* ignore */ } }
  return ok ? id : '';
}

// ---- Where a lead came from (the studio app's leadPlatform / leadSheetPage / leadMatchesSource / syncLeadSourceFilter) ----
export function leadPlatform(l: any): string {
  if (l.platform) return l.platform;
  if (l.source !== 'Meta Ads') return '';
  const m = String(l.notes || '').match(/Via (Instagram|Facebook|Messenger|WhatsApp)/i);
  return m ? m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase() : '';
}
export function leadSheetPage(state: any, l: any): { title: string; tab: string } | null {
  if (l.feedId) { const f = (state.leadFeeds || []).find((x: any) => x.id === l.feedId); if (f) return { title: f.title, tab: f.tab || '' }; }
  if (l.sheetTitle) return { title: l.sheetTitle, tab: l.sheetTab || '' };
  if (l.source === 'Meta Ads' && state.metaSheetId) return { title: state.metaSheetTitle || 'Meta leads sheet', tab: state.metaSheetTab || '' };
  return null;
}
const sheetPageKey = (sp: { title: string; tab: string }) => `${sp.title}¦${sp.tab}`;
export const sheetPageLabel = (sp: { title: string; tab: string }) => (sp.tab ? `${sp.title} › ${sp.tab}` : sp.title);
export function leadMatchesSource(state: any, l: any, f: string) {
  if (!f || f === 'ALL') return true;
  const [kind, ...rest] = f.split(':'); const val = rest.join(':');
  if (kind === 'meta') return l.source === 'Meta Ads';
  if (kind === 'plat') return leadPlatform(l) === val;
  if (kind === 'uploaded') return Boolean(l.importBatch);
  if (kind === 'batch') return l.importBatch === val;
  if (kind === 'sheet') { const sp = leadSheetPage(state, l); return !!sp && sheetPageKey(sp) === val; }
  if (kind === 'src') return (l.source || '') === val && !l.importBatch;
  return true;
}
/** The "Source" choices with counts, grouped like the studio app's filter. */
export function sourceOptions(state: any, leads: any[]): { label: string; opts: [string, string][] }[] {
  const count = (fn: (l: any) => boolean) => leads.filter(fn).length;
  const groups: { label: string; opts: [string, string][] }[] = [];
  const meta = count(l => l.source === 'Meta Ads');
  if (meta) {
    const ig = count(l => leadPlatform(l) === 'Instagram'), fb = count(l => leadPlatform(l) === 'Facebook');
    const o: [string, string][] = [['meta:', `All Meta leads (${meta})`]];
    if (ig) o.push(['plat:Instagram', `Instagram (${ig})`]); if (fb) o.push(['plat:Facebook', `Facebook (${fb})`]);
    groups.push({ label: 'Meta ads', opts: o });
  }
  const pages: Record<string, { sp: any; n: number }> = {};
  leads.forEach(l => { const sp = leadSheetPage(state, l); if (!sp) return; const k = sheetPageKey(sp); (pages[k] = pages[k] || { sp, n: 0 }).n++; });
  const pKeys = Object.keys(pages).sort((a, b) => sheetPageLabel(pages[a].sp).localeCompare(sheetPageLabel(pages[b].sp)));
  if (pKeys.length) groups.push({ label: 'Google Sheets (sheet › page)', opts: pKeys.map(k => [`sheet:${k}`, `${sheetPageLabel(pages[k].sp)} (${pages[k].n})`]) });
  const batches: Record<string, number> = {};
  leads.forEach(l => { if (l.importBatch) batches[l.importBatch] = (batches[l.importBatch] || 0) + 1; });
  const bNames = Object.keys(batches).sort((a, b) => a.localeCompare(b));
  if (bNames.length) groups.push({ label: 'Uploaded lists', opts: [['uploaded:', `All uploaded lists (${bNames.reduce((s, n) => s + batches[n], 0)})`] as [string, string]].concat(bNames.map(n => [`batch:${n}`, `${n} (${batches[n]})`])) });
  const srcs: Record<string, number> = {};
  leads.forEach(l => { if (l.source && l.source !== 'Meta Ads' && !l.importBatch) srcs[l.source] = (srcs[l.source] || 0) + 1; });
  const sNames = Object.keys(srcs).sort((a, b) => a.localeCompare(b));
  if (sNames.length) groups.push({ label: 'Other sources', opts: sNames.map(n => [`src:${n}`, `${n} (${srcs[n]})`]) });
  return groups;
}
/** Small origin tag on a lead row, like the studio app's leadOriginTag. */
export function leadOrigin(state: any, l: any): { text: string; tone: string; title?: string } | null {
  const plat = leadPlatform(l);
  if (plat === 'Instagram') return { text: 'Instagram', tone: 'ig' };
  if (plat === 'Facebook') return { text: 'Facebook', tone: 'fb' };
  if (l.source === 'Meta Ads') return { text: 'Meta', tone: 'fb' };
  if (l.importBatch) { const sp = leadSheetPage(state, l); return { text: l.importBatch + (sp && sp.tab ? ` · ${sp.tab}` : ''), tone: 'list', title: sp ? 'Google Sheet: ' + sheetPageLabel(sp) : 'Uploaded list' }; }
  return null;
}

// ---------- Calls & discussions: add with any date, edit / delete history, call log (as the studio app) ----------
export const DISC_CHANNELS = ['Call', 'WhatsApp', 'Meeting', 'Site visit', 'Office visit', 'Email', 'Other'];
export const EDITABLE_ACTIVITY = ['call', 'discussion', 'followup', 'whatsapp', 'estimate', 'meeting', 'requirements'];
export const CALL_OUTCOMES = ['no_answer', 'callback', 'interested', 'not_interested', 'considering', 'negotiating', 'ready', 'spoke'];
export const dayKey = (iso: string) => { const d = new Date(iso); return isNaN(+d) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const dayTitle = (iso: string) => { const d = new Date(iso); if (isNaN(+d)) return ''; const k = dayKey(iso); const t = dayKey(new Date().toISOString()); const y = dayKey(new Date(Date.now() - 86400000).toISOString()); return (k === t ? 'Today · ' : k === y ? 'Yesterday · ' : '') + d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); };
/** Who made a call / discussion: a staff member, or someone outside the team (byName). */
export const isOutsideCaller = (a: any) => Boolean(a && a.byName && !a.by);
export const callerName = (staff: any[], a: any) => { if (!a) return ''; if (isOutsideCaller(a)) return a.byName; const s2 = (staff || []).find(x => x.email === a.by); return s2 ? s2.name : (a.by || 'Someone'); };
export type Caller = { by: string; byName: string };

export function addDiscussion(id: string, me: any, d: { at: Date; channel: string; outcome: string; note: string; who: Caller }) {
  return saveStudio(data => {
    const l = (data.leads || []).find((x: any) => x.id === id); if (!l) return false;
    normalizeLead(l);
    l.activities.push({ id: uid('a'), type: 'discussion', channel: d.channel, outcome: d.channel === 'Call' ? d.outcome : '', note: d.note, at: d.at.toISOString(), by: d.who.by, byName: d.who.byName, addedBy: data.activeStaffEmail || me.email, addedAt: new Date().toISOString() });
    l.activities.sort((a: any, b: any) => String(b.at).localeCompare(String(a.at)));
    l.lastActivityAt = l.activities[0].at;
  });
}
export function editActivity(id: string, me: any, actId: string, e: { note: string; outcome?: string; who: Caller }) {
  return saveStudio(data => {
    const l = (data.leads || []).find((x: any) => x.id === id); if (!l) return false;
    const a = (l.activities || []).find((x: any) => x.id === actId); if (!a) return false;
    a.note = e.note;
    if (a.type === 'call' && e.outcome) a.outcome = e.outcome;
    a.by = e.who.by; if (e.who.byName) a.byName = e.who.byName; else delete a.byName;
    a.editedBy = data.activeStaffEmail || me.email; a.editedAt = new Date().toISOString();
  });
}
export function deleteActivity(id: string, actId: string) {
  return saveStudio(data => {
    const l = (data.leads || []).find((x: any) => x.id === id); if (!l) return false;
    const before = (l.activities || []).length;
    l.activities = (l.activities || []).filter((x: any) => x.id !== actId);
    if (l.activities.length === before) return false;
  });
}
