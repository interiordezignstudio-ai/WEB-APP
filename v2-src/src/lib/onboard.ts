/* eslint-disable @typescript-eslint/no-explicit-any */
// Lead → client, and the onboarding steps (token, welcome email, WhatsApp welcome).
// Same records as the studio app (index.html: convertLeadToClient, clientOnboarding, openOnboarding). Change both together.
import { saveStudio, uid } from './save';
import { ensureBoq } from './boq';
import { normalizeLead, phoneDigits } from './leads';
import { moneyList } from './payments';
import { waFill, waPerson, waValues } from './wa';

/** The client a lead became (same matching as leadClient in the studio app). */
export function leadClientOf(state: any, lead: any) {
  if (!lead) return null;
  const cl: any[] = state.clients || [];
  return cl.find(c => c.id === lead.clientId || c.fromLeadId === lead.id) ||
    (lead.stage === 'Closed Won' ? cl.find(c => c.name === lead.name && (!lead.phone || !c.phone || phoneDigits(c.phone).slice(-10) === phoneDigits(lead.phone).slice(-10))) : null) || null;
}

/** Turn a lead into a client with its 3-option estimate (or find the one it already is). Returns the client id, or null.
 *  `open`: which screen state to set, as the studio app does — the lead window's Convert opens the client and its estimate,
 *  Payments' Move to clients only the client, and a payment from a lead neither. */
export function convertLead(leadId: string, me: any, open: 'estimate' | 'client' | 'none' = 'estimate'): string | null {
  let cid: string | null = null;
  saveStudio(data => {
    const lead = (data.leads || []).find((l: any) => l.id === leadId); if (!lead) return false;
    if (!Array.isArray(data.clients)) data.clients = [];
    const existing = leadClientOf(data, lead);
    if (existing) cid = existing.id;
    else {
      lead.stage = 'Closed Won';
      normalizeLead(lead);
      lead.activities.unshift({ id: uid('a'), at: new Date().toISOString(), by: me.email, type: 'converted' });
      lead.lastActivityAt = lead.activities[0].at;
      lead.next = null;
      const r = lead.requirements || {};
      const id = uid('c');
      data.clients.push({
        id, name: lead.name, phone: lead.phone, email: lead.email || '', address: lead.location || 'Baner, Pune',
        scope: `${lead.property || 'Home'} Interior`, stage: '2D/3D Design & Approval', status: 'Active', driveUrl: '',
        fromLeadId: lead.id, possession: lead.possession || '', budget: lead.budget || 0,
        brief: [r.scope && r.scope.length ? 'Scope: ' + r.scope.join(', ') : '', r.style && r.style !== 'Not decided' ? 'Style: ' + r.style : '', r.notes || '', lead.notes || ''].filter(Boolean).join('\n'),
        salesOwner: lead.ownerEmail || 'sales@interiordezign.in', designOwner: 'design@interiordezign.in', siteOwner: 'site@interiordezign.in', billingOwner: 'accounts@interiordezign.in',
      });
      lead.clientId = id;
      const nc = data.clients.find((c: any) => c.id === id);
      if (nc && (lead.files || []).some((f: any) => f.link)) nc.links = (lead.files || []).filter((f: any) => f.link).map((f: any) => ({ id: uid('lk'), label: `From lead: ${f.name}`, url: f.link }));
      // an estimate already made for this lead (Leads → Make BOQ) becomes the client's estimate, with all its rooms
      const est = (data.customEstimates || []).find((e: any) => e && e.leadId === lead.id && data.boqs && data.boqs[e.id]);
      if (est && !(data.boqs || {})[id]) {
        const b = data.boqs[est.id];
        Object.assign(b, { clientName: lead.name, clientContact: lead.phone || b.clientContact || '', siteAddress: lead.location || b.siteAddress || 'Baner, Pune' });
        data.boqs[id] = b; delete data.boqs[est.id];
        data.customEstimates = data.customEstimates.filter((e: any) => e !== est);
        if (lead.estimate && lead.estimate.estId === est.id) lead.estimate.estId = id;
        if (data.activeBoqClientId === est.id) data.activeBoqClientId = id;
      }
      ensureBoq(data, id);
      cid = id;
    }
    if (open === 'estimate') data.activeBoqClientId = cid;
    if (open !== 'none') Object.assign(data, { activeClientId: cid, hubOpen: true, hubTab: 'overview', hubFilter: 'Active' });
  });
  return cid;
}

export function clientOnboarding(state: any, c: any) {
  const o = c.onboarding || {};
  const token = moneyList(state, { dir: 'in', clientId: c.id }).slice().reverse()[0];
  return { token, tokenDone: Boolean(token), mailDone: Boolean(o.mailAt), waDone: Boolean(o.waAt), complete: Boolean(token && o.mailAt && o.waAt) };
}

export function defaultOnboardMail() {
  return {
    subject: 'Welcome to {studio} – your interior project',
    body: 'Dear {name},\n\nThank you for choosing {studio}. We have received your token payment of {amount} on {pay_date}, and your project is now booked with us.\n\nWhat happens next:\n1. Site measurement and a detailed requirement discussion\n2. 2D layouts and 3D designs for your approval\n3. Final estimate and material selection\n4. Work schedule and execution on site\n\nYour project team:\n• Design: {designer}\n• Site: {site_person}\n\nFor anything at all, just call or WhatsApp us.\n\nWarm regards,\n{staff}\n{studio}\n{studio_address}',
  };
}
const onboardTpl = (state: any) => Object.assign(defaultOnboardMail(), state.onboardMail || {});
const personOf = (state: any, c: any) => { const ob = clientOnboarding(state, c); return { ...waPerson(state, { kind: 'client', id: c.id }), pay: ob.token }; };

/** The welcome email filled in for this client. */
export function onboardDraft(state: any, c: any, me: any) {
  const p = personOf(state, c); const t = onboardTpl(state);
  return { to: c.email || '', subject: waFill(state, t.subject, p, me), body: waFill(state, t.body, p, me) };
}
export const onboardMailto = (d: { to: string; subject: string; body: string }) => `mailto:${String(d.to || '').replace(/[^\w.@+-]/g, '')}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`;

/** Mark the welcome email (or WhatsApp) sent / not sent. When sent from the email app, keeps the address if the client had none. */
export function markOnboard(clientId: string, key: 'mailAt' | 'waAt', on: boolean, to?: string) {
  return saveStudio(data => {
    const c = (data.clients || []).find((x: any) => x.id === clientId); if (!c) return false;
    if (to && to.trim() && !c.email) c.email = to.trim();
    c.onboarding = c.onboarding || {};
    if (on) c.onboarding[key] = new Date().toISOString(); else delete c.onboarding[key];
  });
}

/** Keep this wording as the standard email, with the client's details turned back into tags. */
export function saveOnboardTemplate(state: any, c: any, me: any, subject: string, body: string) {
  const vals = waValues(state, personOf(state, c), me);
  const untag = (s: string) => Object.keys(vals).filter(k => vals[k] && String(vals[k]).length > 2).sort((a, b) => String(vals[b]).length - String(vals[a]).length).reduce((acc, k) => acc.split(vals[k]).join(k), s);
  return saveStudio(data => { data.onboardMail = { subject: untag(subject), body: untag(body) }; });
}

/** Lead stages close enough to booking to take a token payment (TOKEN_READY_STAGES in the studio app). */
export const TOKEN_READY_STAGES = ['Closed Won', 'Negotiation', 'Estimate Sent', 'Meeting Done'];
