/* eslint-disable @typescript-eslint/no-explicit-any */
// Saved WhatsApp messages — same list (state.waTemplates / waTplVersion), filling and "sent" records as the studio app.
import { formatINR } from './home';
import { saveStudio, toast, uid } from './save';
import { firstNameOf, whatsappLink } from './clients';
import { normalizeLead, parseDT } from './leads';
import { fmtDay } from './site';
import { workLink } from './portfolio';

export function defaultWaTemplates(): any[] {
  return [
    { id: 'wa_intro', title: 'First reply to a new enquiry', body: 'Hi {first_name}, this is {staff} from {studio}, Pune.\nThank you for your enquiry about interiors for your {property} in {area}.\nWhen is a good time for a 5-minute call? We can also share photos of our recent projects.' },
    { id: 'wa_work', title: 'Our past work (photos & videos)', body: 'Hi {first_name}, here are photos and videos of homes we have designed and built:\n{work_link}\nHappy to show you more at our studio or on a call.\n– {staff}, {studio}' },
    { id: 'wa_missed', title: 'Tried calling, no answer', body: 'Hi {first_name}, {staff} here from {studio}.\nI tried calling you about your home interiors but couldn\'t reach you. Please let me know a convenient time to call, or just reply here.' },
    { id: 'wa_meet_confirm', title: 'Meeting confirmed', body: 'Hi {first_name}, your {meeting_type} with {studio} is confirmed for {meeting_time}.\nPlace: {meeting_place}\nIf you need to change the time, just reply here.\n– {staff}' },
    { id: 'wa_meet_remind', title: 'Meeting reminder', body: 'Hi {first_name}, a quick reminder of our {meeting_type} on {meeting_time}.\nPlace: {meeting_place}\nSee you then!\n– {staff}, {studio}' },
    { id: 'wa_noshow', title: 'Missed meeting, rebook', body: 'Hi {first_name}, we missed you at the {meeting_type} today. No problem at all. Please share a day and time that suits you and we\'ll book it again.\n– {staff}, {studio}' },
    { id: 'wa_estimate', title: 'Estimate shared', body: 'Hi {first_name}, as discussed, please find your interior estimate for {estimate_amount}.\nIt covers materials, finishes and the work schedule. Happy to walk you through it on a call.\n– {staff}, {studio}' },
    { id: 'wa_estimate_fu', title: 'Estimate follow-up', body: 'Hi {first_name}, did you get a chance to go through the estimate?\nIf you would like any change in scope, materials or budget, we can revise it. When can we discuss?\n– {staff}, {studio}' },
    { id: 'wa_onboard', title: 'Welcome — project booked', body: 'Hi {first_name}, welcome to {studio}! 🎉\nWe have received your token payment of {amount} on {pay_date}. Thank you for trusting us with your home.\nYour designer {designer} will call you to fix the site measurement.\n– {staff}, {studio}' },
    { id: 'wa_c_received', title: 'Payment received — thank you', body: 'Hi {first_name}, we have received your payment of {amount} on {pay_date} ({pay_mode}). {ref}\nThank you!\n– {staff}, {studio}' },
    { id: 'wa_v_paid', for: 'vendor', title: 'Payment made', body: 'Namaste {first_name}, we have paid you {amount} on {pay_date} by {pay_mode} for {work} — {project}. {ref}\nPlease check and confirm.\n– {staff}, {studio}' },
    { id: 'wa_v_site', for: 'vendor', title: 'Work at site', body: 'Namaste {first_name}, please come to site for {work}.\nSite: {site_address}\nCall me if you need anything.\n– {staff}, {studio}' },
    { id: 'wa_address', title: 'Studio address / visit us', body: 'Hi {first_name}, you are welcome to visit our studio to see material samples and finished work.\n📍 {studio_address}\nPlease let me know when you plan to come so I can be there.\n– {staff}' },
  ];
}
export const WA_FIELDS: [string, string][] = [
  ['{first_name}', 'First name'], ['{name}', 'Full name'], ['{staff}', 'Your name'], ['{studio}', 'Studio name'],
  ['{area}', 'Area'], ['{property}', 'BHK / property'], ['{meeting_type}', 'Meeting type'], ['{meeting_time}', 'Meeting time'],
  ['{meeting_place}', 'Meeting place'], ['{estimate_amount}', 'Estimate amount'], ['{possession}', 'Possession'], ['{studio_address}', 'Studio address'],
  ['{amount}', 'Paid amount'], ['{pay_date}', 'Payment date'], ['{pay_mode}', 'Paid by (UPI…)'], ['{ref}', 'UTR / ref'], ['{work}', 'Work'], ['{project}', 'Project'], ['{site_address}', 'Site address'], ['{designer}', 'Designer'], ['{work_link}', 'Our work link'],
];

/** The saved list with the studio app's upgrades applied (same as ensureWaTemplates); `state` is changed in place. */
export function ensureWaTemplates(state: any): any[] {
  if (!Array.isArray(state.waTemplates)) { state.waTemplates = defaultWaTemplates(); state.waTplVersion = 3; }
  if ((state.waTplVersion || 1) < 2) {
    const have = new Set(state.waTemplates.map((t: any) => t.id));
    defaultWaTemplates().filter(t => ['wa_onboard', 'wa_c_received', 'wa_v_paid', 'wa_v_site'].includes(t.id) && !have.has(t.id)).forEach(t => state.waTemplates.push(t));
    state.waTplVersion = 2;
  }
  if ((state.waTplVersion || 1) < 3) {
    if (!state.waTemplates.some((t: any) => t.id === 'wa_work')) state.waTemplates.splice(1, 0, defaultWaTemplates().find(t => t.id === 'wa_work'));
    state.waTplVersion = 3;
  }
  return state.waTemplates;
}
/** Read-only view of the list (a copy is upgraded, the screen's data is not touched). */
export const waTemplatesOf = (state: any) => ensureWaTemplates({ waTemplates: state.waTemplates ? JSON.parse(JSON.stringify(state.waTemplates)) : undefined, waTplVersion: state.waTplVersion });

export type WaCtx = { kind: 'lead' | 'client' | 'vendor'; id: string; payId?: string };
export function waPerson(state: any, ctx: WaCtx | null): any {
  if (!ctx) return null;
  const money = Array.isArray(state.money) ? state.money : [];
  const sorted = (f: (m: any) => boolean) => money.filter(f).sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const payOf = (list: any[]) => (ctx.payId ? money.find((m: any) => m.id === ctx.payId) : null) || list[0] || null;
  if (ctx.kind === 'lead') { const l = (state.leads || []).find((x: any) => x.id === ctx.id); return l ? { kind: 'lead', rec: l, name: l.name, phone: l.phone } : null; }
  if (ctx.kind === 'vendor') { const v = (state.vendors || []).find((x: any) => x.id === ctx.id); return v ? { kind: 'vendor', rec: v, name: v.name, phone: v.phone, pay: payOf(sorted(m => m.dir === 'out' && m.vendorId === v.id)) } : null; }
  const c = (state.clients || []).find((x: any) => x.id === ctx.id);
  return c ? { kind: 'client', rec: c, name: c.name, phone: c.phone, pay: payOf(sorted(m => m.dir === 'in' && m.clientId === c.id)) } : null;
}
export const waAudience = (person: any) => (person && person.kind === 'vendor' ? 'vendor' : 'client');
export const tplFor = (t: any) => (t.for === 'vendor' ? 'vendor' : 'client');
const staffName = (state: any, email: string) => { const s = (state.staff || []).find((x: any) => x.email === email); return s ? s.name : (email || 'Someone'); };

export function waValues(state: any, person: any, me: any) {
  const prof = state.studioProfile || {};
  const rec = person ? person.rec : {};
  const isLead = person && person.kind === 'lead';
  const meetings = isLead ? (rec.meetings || []) : [];
  const upcoming = meetings.filter((m: any) => m.status === 'scheduled').sort((a: any, b: any) => String(a.start).localeCompare(String(b.start)));
  const m = upcoming[0] || meetings[0];
  const st = m ? parseDT(m.start) : null;
  const mTime = st ? st.toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
  const req = (isLead && rec.requirements) || {};
  const vals: Record<string, string> = {
    '{first_name}': firstNameOf(person && person.name),
    '{name}': person ? person.name : '',
    '{staff}': me ? firstNameOf(me.name) : '',
    '{studio}': prof.name || 'our studio',
    '{studio_address}': prof.address || '',
    '{area}': (isLead ? (req.area || rec.location) : rec.address) || '',
    '{property}': (isLead ? (req.propertyType || rec.property) : (rec.scope || '')) || 'home',
    '{meeting_type}': m ? String(m.kind || '').toLowerCase() : '',
    '{meeting_time}': mTime,
    '{meeting_place}': m ? (m.meetLink || m.location || (m.kind === 'Office meeting' ? prof.address : '') || '') : '',
    '{estimate_amount}': isLead && rec.estimate && rec.estimate.amount ? formatINR(rec.estimate.amount) : '',
    '{possession}': isLead && rec.possession ? String(rec.possession).toLowerCase() : '',
  };
  const pay = person && person.pay;
  const isClient = person && person.kind === 'client';
  const projClient = pay && pay.clientId ? (state.clients || []).find((c: any) => c.id === pay.clientId) : (isClient ? rec : null);
  Object.assign(vals, {
    '{amount}': pay ? formatINR(pay.amount) : '',
    '{pay_date}': pay ? fmtDay(pay.date) : '',
    '{pay_mode}': pay ? (pay.mode || '') : '',
    '{work}': pay ? (pay.work || pay.kind || '') : '',
    '{project}': projClient ? `${projClient.name}${projClient.address ? ', ' + String(projClient.address).split(',').slice(-2).join(',').trim() : ''}` : '',
    '{ref}': pay && pay.ref ? `Ref: ${pay.ref}` : '',
    '{designer}': isClient && rec.designOwner ? staffName(state, rec.designOwner) : (isClient ? 'our design team' : ''),
    '{site_person}': isClient && rec.siteOwner ? staffName(state, rec.siteOwner) : (isClient ? 'our site team' : ''),
    '{site_address}': projClient ? (projClient.address || '') : '',
    '{work_link}': workLink(),
  });
  if (person && person.kind === 'vendor') vals['{area}'] = '';
  return vals;
}
const BLANKS: Record<string, string> = { '{possession}': '[possession]', '{meeting_type}': 'meeting', '{meeting_time}': '[day & time]', '{meeting_place}': '[place]', '{estimate_amount}': '[amount]', '{area}': '[area]', '{amount}': '[amount]', '{pay_date}': '[date]', '{work}': '[work]', '{project}': '[project]', '{first_name}': '', '{name}': '' };
export function waFill(state: any, body: string, person: any, me: any) {
  const vals = waValues(state, person, me);
  return String(body || '').replace(/\{[a-z_]+\}/g, k => (k in vals ? (vals[k] || (k in BLANKS ? BLANKS[k] : '')) : k)).replace(/Hi ,/g, 'Hi,').replace(/Namaste ,/g, 'Namaste,');
}
export const hasBlanks = (text: string) => /\[(day & time|place|amount|area|date|work|project|possession)\]/.test(text);
export const waLink = (phone: string, text: string) => whatsappLink(phone) + (text ? `?text=${encodeURIComponent(text)}` : '');

/** Record that a message went out (same records as waLogSent in the studio app). */
export function waLogSent(ctx: WaCtx, tplId: string, how: 'send' | 'copy' | 'blank', me: any) {
  saveStudio(data => {
    const person = waPerson(data, ctx); if (!person) return false;
    if (person.kind !== 'lead') {
      if (how === 'blank') return false;
      if (person.kind === 'client' && tplId === 'wa_onboard') { person.rec.onboarding = person.rec.onboarding || {}; person.rec.onboarding.waAt = new Date().toISOString(); }
      const pay = ctx.payId && (data.money || []).find((m: any) => m.id === ctx.payId);
      if (pay && ['wa_c_received', 'wa_v_paid', 'wa_onboard'].includes(tplId)) pay.waSentAt = new Date().toISOString();
      return;
    }
    const t = ensureWaTemplates(data).find((x: any) => x.id === tplId);
    const l = person.rec; normalizeLead(l);
    l.activities.unshift({ id: uid('a'), at: new Date().toISOString(), by: me.email, type: 'whatsapp', title: how === 'blank' ? 'Opened chat' : (t ? t.title : 'Message'), copied: how === 'copy' });
    l.lastActivityAt = l.activities[0].at;
  });
}

/** Save the edited list (same clean-up as the studio app). Returns the saved list. */
export function saveWaTemplates(drafts: any[]): any[] | null {
  const clean = drafts.map(x => Object.assign({ id: x.id || uid('wa'), title: String(x.title || '').trim() || 'Untitled message', body: String(x.body || '').trim() }, x.for === 'vendor' ? { for: 'vendor' } : {})).filter(x => x.body);
  if (!saveStudio(data => { data.waTemplates = clean; data.waTplVersion = Math.max(3, data.waTplVersion || 0); })) return null;
  toast(`${clean.length} message${clean.length === 1 ? '' : 's'} saved`);
  return clean;
}
