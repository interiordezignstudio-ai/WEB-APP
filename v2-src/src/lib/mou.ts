/* eslint-disable @typescript-eslint/no-explicit-any */
// MOU / agreement + online signing — exact port of the studio app (index.html: MOU_DEFAULT, MOU_FIELDS, mouSpec,
// esSend, esCheck, esSignedSpec…). Same records: state.mouTemplate, state.esign, client.mou {fields, madeAt, signedAt, esign}.
import { saveStudio, toast } from './save';
import { formatINR } from './home';
import { fmtDay } from './site';
import { clientFinance, firstNameOf } from './clients';
import { msList, msBase } from './payments';
import { fileSafe } from './pdf';
import { siteBase } from './portfolio';
import type { Spec } from './docspec';

export const MOU_DEFAULT = {
  title: 'MEMORANDUM OF UNDERSTANDING',
  body: `This Memorandum of Understanding is made on {date} at Pune

BETWEEN

{studio_name}, {studio_address} (GSTIN {studio_gstin}), represented by {owner_name}, hereinafter called "the Designer"

AND

{client_name}, residing at {site_address}, Phone {client_phone}, hereinafter called "the Client".

## 1. Scope of work
The Designer shall carry out {project_scope} at {site_address} as per the approved estimate {estimate_no} ({option_title}) and the drawings approved by the Client.

## 2. Contract value
The total value of the work is {contract_value} ({contract_value_words}), inclusive of GST where stated in the estimate. Any additional work requested by the Client will be quoted and billed separately after written approval.

## 3. Payment schedule
{payment_schedule}

## 4. Timeline
Work will start on {start_date} and is expected to be handed over by {handover_date}, subject to timely payments, approvals and site access.

## 5. Changes and approvals
Any change in design, material or scope after design freeze will be treated as additional work. Approvals shared on WhatsApp or e-mail by the Client are treated as written approvals.

## 6. Warranty
Plywood and hardware carry the manufacturer's warranty. Workmanship is covered for 1 year from handover against manufacturing or installation defects.

## 7. Jurisdiction
This MOU is subject to Pune jurisdiction.`,
};
const today = () => new Date().toISOString().split('T')[0];
const fmtPct = (n: any) => String(Math.round((Number(n) || 0) * 100) / 100);
const isFinal = (state: any, c: any) => { const fb = c.finalBoqId && (state.boqs || {})[c.finalBoqId]; return Boolean(fb && fb.isFinal && fb.finalStatus === 'Approved' && fb.versions && fb.versions.A); };

export function rupeesInWords(n: any) {
  n = Math.round(Number(n) || 0); if (!n) return 'Zero rupees';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const t = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (x: number) => (x < 20 ? a[x] : t[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : ''));
  const three = (x: number) => (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '');
  const parts: string[] = []; const cr = Math.floor(n / 1e7); n %= 1e7; const lk = Math.floor(n / 1e5); n %= 1e5; const th = Math.floor(n / 1000); n %= 1000;
  if (cr) parts.push(three(cr) + ' Crore'); if (lk) parts.push(two(lk) + ' Lakh'); if (th) parts.push(two(th) + ' Thousand'); if (n) parts.push(three(n));
  return 'Rupees ' + parts.join(' ') + ' only';
}

type Field = [string, string, (state: any, c: any) => string];
export const MOU_FIELDS: Field[] = [
  ['client_name', 'Client name', (_s, c) => c.name || ''],
  ['client_phone', 'Client phone', (_s, c) => c.phone || ''],
  ['client_email', 'Client email', (_s, c) => c.email || ''],
  ['site_address', 'Site address', (_s, c) => c.address || ''],
  ['project_scope', 'Scope of work', (_s, c) => c.scope || ''],
  ['date', 'Date of MOU', () => fmtDay(today())],
  ['contract_value', 'Contract value', (s, c) => { const f = clientFinance(s, c); return f.isApproved && f.baseContract ? formatINR(f.baseContract) : ''; }],
  ['contract_value_words', 'Contract value in words', (s, c) => { const f = clientFinance(s, c); return f.isApproved && f.baseContract ? rupeesInWords(f.baseContract) : ''; }],
  ['payment_schedule', 'Payment schedule', (s, c) => { const f = clientFinance(s, c); const base = msBase(s, c, f); return msList(s, c).map((m: any, k: number) => `${k + 1}. ${m.name} — ${fmtPct(m.pctNum)}%${base ? ` (${formatINR(base * m.pct)})` : ''}`).join('\n'); }],
  ['estimate_no', 'Estimate no.', (s, c) => { const b = (s.boqs || {})[c.id]; return (b && b.estimateNo) || ''; }],
  ['option_title', 'Approved option', (s, c) => { const b = (s.boqs || {})[c.id]; return isFinal(s, c) ? 'Final estimate' : (b && b.approvedVersion && b.versions && b.versions[b.approvedVersion] ? b.versions[b.approvedVersion].title || `Option ${b.approvedVersion}` : ''); }],
  ['start_date', 'Start date', (_s, c) => { const tl = (c.timeline || []).filter((x: any) => x.start).sort((a: any, b: any) => a.start.localeCompare(b.start)); return tl.length ? fmtDay(tl[0].start) : ''; }],
  ['handover_date', 'Handover date', (_s, c) => { const tl = (c.timeline || []).filter((x: any) => x.end).sort((a: any, b: any) => b.end.localeCompare(a.end)); return tl.length ? fmtDay(tl[0].end) : ''; }],
  ['studio_name', 'Studio name', s => (s.studioProfile || {}).name || ''],
  ['studio_address', 'Studio address', s => (s.studioProfile || {}).address || ''],
  ['studio_gstin', 'Studio GSTIN', s => (s.studioProfile || {}).gstin || ''],
  ['owner_name', 'Signing for the studio', s => { const a = (s.staff || []).find((x: any) => x.role === 'Principal / Admin'); return a ? a.name : ''; }],
];
export const MOU_LONG = new Set(['payment_schedule', 'site_address', 'studio_address']);
export const mouTpl = (state: any) => ({ ...MOU_DEFAULT, ...(state.mouTemplate || {}) });
export const mouKeys = (body: string) => [...new Set([...String(body).matchAll(/\{([a-z0-9_]+)\}/gi)].map(m => m[1].toLowerCase()))];
export const mouLabel = (k: string) => (MOU_FIELDS.find(f => f[0] === k) || [k, k.replace(/_/g, ' ').replace(/^./, x => x.toUpperCase())])[1] as string;
export function mouAuto(state: any, c: any, k: string) { const f = MOU_FIELDS.find(x => x[0] === k); try { return f ? String(f[2](state, c) || '') : ''; } catch { return ''; } }
export function mouValue(state: any, c: any, k: string) { const own = c.mou && c.mou.fields && c.mou.fields[k]; return own !== undefined && own !== '' ? own : mouAuto(state, c, k); }
const mouFill = (state: any, text: string, c: any) => String(text).replace(/\{([a-z0-9_]+)\}/gi, (_m, k) => mouValue(state, c, k.toLowerCase()) || '____________');

export function mouSpec(state: any, c: any): Spec {
  const tpl = mouTpl(state); const blocks: any[] = [];
  mouFill(state, tpl.body, c).split(/\n\s*\n/).forEach(chunk => {
    const lines = chunk.split('\n');
    while (lines.length && /^\s*##\s+/.test(lines[0])) blocks.push({ type: 'heading', text: (lines.shift() as string).replace(/^\s*##\s+/, '').trim() });
    const txt = lines.join('\n').trim(); if (txt) blocks.push({ type: 'text', text: txt, body: true });
  });
  const studio = (state.studioProfile || {}).name || 'Studio';
  const v = (k: string) => mouValue(state, c, k);
  return {
    title: String(tpl.title || 'AGREEMENT').toUpperCase(), docTitle: `MOU — ${c.name}`, filename: `MOU_${fileSafe(c.name)}.html`,
    info: { leftLabel: 'Client', leftName: c.name, leftSub: [v('site_address'), c.phone].filter(Boolean).join(' · '), rightLabel: 'Agreement', rightLines: [v('option_title') || 'Interior work', `Date: ${v('date')}`, v('contract_value') ? `Value: ${v('contract_value')}` : ''].filter(Boolean) },
    blocks, signatures: [`Client — ${c.name}`, `For ${studio}`],
  };
}

// ---- changes ----
function changeMou(id: string, fn: (m: any, c: any, data: any) => void | false) {
  return saveStudio(data => { const c = (data.clients || []).find((x: any) => x.id === id); if (!c) return false; c.mou = c.mou || {}; return fn(c.mou, c, data); });
}
/** Typing in a field: kept only when it differs from the automatic value. */
export function setMouField(state: any, id: string, k: string, value: string) {
  changeMou(id, (m, c) => { m.fields = m.fields || {}; const auto = mouAuto(state, c, k); if (value === auto || (!value && !auto)) delete m.fields[k]; else m.fields[k] = value; });
}
export const resetMouFields = (id: string) => changeMou(id, m => { m.fields = {}; });
export const markMouMade = (id: string) => changeMou(id, m => { m.madeAt = new Date().toISOString(); });
export function markMouSigned(id: string, on: boolean) {
  changeMou(id, m => { if (on) m.signedAt = today(); else { if (!m.signedAt) return false; delete m.signedAt; } });
  if (on) toast('MOU marked as signed');
}
export function saveMouFormat(title: string, body: string) {
  if (!body.trim()) { toast('The MOU text is empty'); return false; }
  saveStudio(d => { d.mouTemplate = { title: title.trim() || 'AGREEMENT', body }; });
  toast('MOU format saved — used for every client'); return true;
}
export const mouWaText = (state: any, c: any, me: any) => `Namaste ${firstNameOf(c.name || '')}, please find the MOU for your interior work at ${mouValue(state, c, 'site_address') || 'your home'}. Kindly go through it, sign and share a copy.\n– ${firstNameOf((me || {}).name || '')}, ${(state.studioProfile || {}).name || ''}`;

// ===== Online signing (helper on the studio's own Google account) =====
export const ES = (state: any) => ({ url: '', key: '', ...(state.esign || {}) });
export const esScriptId = (u: any) => { const m = String(u || '').match(/^https:\/\/script\.google\.com\/macros\/s\/([A-Za-z0-9_-]{20,120})\/exec\/?$/); return m ? m[1] : ''; };
export const esReady = (state: any) => Boolean(esScriptId(ES(state).url) && ES(state).key);
async function sha256Hex(text: string) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
const esCanon = (doc: any) => JSON.stringify({ t: doc.title, c: (doc.client || {}).name, s: (doc.studio || {}).name, b: doc.blocks });
export async function esCall(state: any, method: 'GET' | 'POST', params: any) {
  const url = ES(state).url;
  if (method === 'GET') { const r = await fetch(url + '?' + new URLSearchParams(params).toString()); return r.json(); }
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(params) });
  return r.json();
}
export function esLink(state: any, c: any) { const e = c.mou && c.mou.esign; return e && e.id ? `${siteBase()}sign/?id=${e.id}&s=${esScriptId(ES(state).url)}` : ''; }
export async function esDocFor(state: any, c: any) {
  const sp = mouSpec(state, c);
  const blocks = sp.blocks.map((b: any) => ({ type: b.type === 'heading' ? 'heading' : 'text', text: b.text }));
  const logo = (await import('./brandImages')).STUDIO_LOGO;
  const digits = String(c.phone || '').replace(/\D/g, '');
  const pr = state.studioProfile || {};
  const doc: any = { title: sp.title, date: mouValue(state, c, 'date'), studio: { name: pr.name || '', address: pr.address || '', gstin: pr.gstin || '', logo: logo.length < 60000 ? logo : '' }, client: { name: c.name }, blocks };
  doc.hash = await sha256Hex(esCanon(doc));
  return { doc, last4: digits.length >= 4 ? digits.slice(-4) : '' };
}
/** Create the signing link. Returns the link and the WhatsApp text, or null (a toast says why). */
export async function esSend(state: any, c: any, me: any): Promise<{ link: string; msg: string } | null> {
  if (!esReady(state)) { toast('Set up online signing first (Sync & Backup → Online MOU signing)'); return null; }
  try {
    const { doc, last4 } = await esDocFor(state, c);
    if (last4) { // mobile check: only a salted fingerprint of the last 4 digits travels, never the number
      const salt = [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, '0')).join('');
      doc.client = { name: c.name, p4salt: salt, p4: await sha256Hex(last4 + '|' + salt) };
    }
    const fin = await esCall(state, 'POST', { a: 'create', k: ES(state).key, doc });
    if (!fin.ok) { toast(fin.error === 'key' ? 'The key in the Google script doesn’t match the app — check Online MOU signing setup' : (fin.error || 'Could not create the signing link')); return null; }
    const esign = { id: fin.id, hash: doc.hash, doc: { title: doc.title, blocks: doc.blocks, date: doc.date }, sentAt: new Date().toISOString(), sentBy: me ? me.email : '' };
    changeMou(c.id, m => { m.esign = esign; });
    const link = `${siteBase()}sign/?id=${fin.id}&s=${esScriptId(ES(state).url)}`;
    const msg = `Namaste ${firstNameOf(c.name || '')}, please read and sign the MOU for your interior work here:\n${link}\nIt takes about 2 minutes on your phone — no printing needed.\n– ${firstNameOf((me || {}).name || '')}, ${(state.studioProfile || {}).name || ''}`;
    return { link, msg };
  } catch { toast('No connection to the signing helper — check the Web app URL in Sync & Backup'); return null; }
}
let checking = false;
/** Ask the helper which pending MOUs are signed. */
export async function esCheck(state: any, quiet: boolean) {
  if (!esReady(state) || checking || !navigator.onLine) return;
  const pend = (state.clients || []).filter((c: any) => c.mou && c.mou.esign && c.mou.esign.id && !c.mou.esign.signed && !c.mou.esign.cancelled);
  if (!pend.length) return;
  checking = true;
  try {
    const res = await esCall(state, 'GET', { a: 'status', k: ES(state).key, ids: pend.map((c: any) => c.mou.esign.id).join(',') });
    if (!res.ok) { if (!quiet) toast('Could not check signatures — check the key in Online MOU signing'); return; }
    const names: string[] = [];
    saveStudio(d => {
      (d.clients || []).forEach((c: any) => {
        const e = c.mou && c.mou.esign; if (!e || !e.id || e.signed || e.cancelled) return;
        const sg = res.sigs && res.sigs[e.id]; if (sg && sg.hash === e.hash) { e.signed = sg; c.mou.signedAt = String(sg.at).slice(0, 10); names.push(c.name); }
      });
      if (!names.length) return false;
    });
    if (names.length) toast(names.length === 1 ? `${names[0]} signed the MOU ✓` : `${names.length} MOUs signed ✓`);
    else if (!quiet) toast('Not signed yet');
  } catch { if (!quiet) toast('No connection to the signing helper'); }
  finally { checking = false; }
}
export async function esCancel(state: any, c: any) {
  try { await esCall(state, 'POST', { a: 'cancel', k: ES(state).key, id: c.mou.esign.id }); } catch { /* offline: still cancel here */ }
  changeMou(c.id, m => { if (!m.esign) return false; m.esign.cancelled = new Date().toISOString(); });
  toast('Signing link cancelled');
}
/** Has the MOU text changed since the link was sent? */
export async function esChanged(state: any, c: any) { try { const { doc } = await esDocFor(state, c); return doc.hash !== c.mou.esign.hash; } catch { return false; } }
export const esWhen = (iso: string) => { try { return new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' IST'; } catch { return iso; } };
export function esSignedSpec(state: any, c: any): Spec {
  const e = c.mou.esign; const sg = e.signed; const base = mouSpec(state, c);
  const blocks: any[] = (e.doc && e.doc.blocks ? e.doc.blocks.map((b: any) => (b.type === 'heading' ? { type: 'heading', text: b.text } : { type: 'text', text: b.text, body: true })) : base.blocks).slice();
  blocks.push({ type: 'heading', text: 'Electronic signature record' });
  blocks.push({ type: 'table', cols: [{ label: 'Client signature', w: 60, type: 'img' }, { label: 'Details', w: 126 }], imgH: 22, rows: [{ cells: [sg.sig, { main: `Signed by ${sg.name}`, sub: `${esWhen(sg.at)} · consent “I have read this MOU and I agree to it” ticked${sg.phoneCheck ? ' · mobile number check passed' : ''}` }] }] });
  blocks.push({ type: 'table', cols: [{ label: 'Record', w: 46 }, { label: 'Value', w: 140 }], rows: [
    { cells: ['Document fingerprint (SHA-256)', e.hash] },
    { cells: ['Signing link ID', e.id] },
    { cells: ['Sent on', esWhen(e.sentAt)] },
    { cells: ['Signed on (server time)', esWhen(sg.at)] },
    { cells: ['Device', String(sg.ua || '').slice(0, 140)] },
  ] });
  blocks.push({ type: 'text', text: 'This MOU was signed electronically under the Information Technology Act, 2000. The fingerprint above identifies the exact text that was signed; any change to the text gives a different fingerprint.' });
  return { ...base, docTitle: `MOU (signed) — ${c.name}`, filename: `MOU_signed_${fileSafe(c.name)}.html`, blocks, signatures: [`Client — ${sg.name} (signed electronically)`, `For ${(state.studioProfile || {}).name || 'Studio'}`] };
}

// ---- setup (Sync & Backup → Online MOU signing) ----
/** Make the private key once (admin only), like the studio app does when the settings open. */
export function esEnsureKey(state: any) {
  if (ES(state).key) return;
  const key = [...crypto.getRandomValues(new Uint8Array(18))].map(b => b.toString(16).padStart(2, '0')).join('');
  saveStudio(d => { if (d.esign && d.esign.key) return false; d.esign = { ...(d.esign || {}), key }; });
}
/** Save the Web app URL and test it. Returns true when the helper answered. */
export async function esSaveUrl(state: any, url: string) {
  url = url.trim();
  if (!esScriptId(url)) { toast('That isn’t a Google Apps Script Web app URL — it looks like https://script.google.com/macros/s/…/exec'); return true; }
  saveStudio(d => { d.esign = { ...(d.esign || {}), url }; });
  try {
    const r = await esCall({ esign: { ...ES(state), url } }, 'GET', {});
    if (r && r.app === 'ids-esign') toast(r.keySet ? 'Online signing is ready ✓' : 'Connected — but the key isn’t in the script yet (step 3), then deploy again');
    else toast('Saved, but the helper didn’t answer as expected');
    return true;
  } catch { return false; }
}
export async function esHelperScript(state: any) {
  let txt = ''; try { const r = await fetch(siteBase() + 'sign/apps-script.gs', { cache: 'no-store' }); if (r.ok) txt = await r.text(); } catch { /* ignore */ }
  return txt ? txt.replace("const ADMIN_KEY = 'PASTE-YOUR-KEY';", `const ADMIN_KEY = '${ES(state).key}';`) : '';
}
