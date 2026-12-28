/**
 * Interior Dezign Studio OS — staff phone sync helper
 *
 * Lets staff phones sync the studio data WITHOUT signing in to the studio Google account.
 * It runs free on YOUR studio Google account and reads / saves the same data file the app
 * already keeps in Drive ("Interior Dezign Studio OS / interior-dezign-studio-data.json").
 * Each phone gets its own link code from the admin; remove a phone in the app to cut it off.
 *
 * Setup (once):
 * 1. Open https://script.google.com with the studio Google account → New project.
 * 2. Delete everything in the editor and paste this whole file.
 * 3. Replace PASTE-YOUR-KEY below with the key shown in the app (Sync & Backup → Staff phones).
 * 4. Deploy → New deployment → type "Web app" → Execute as: Me → Who has access: Anyone → Deploy.
 *    Allow the permissions Google asks for (Drive, to read and save the studio data file).
 * 5. Copy the "Web app URL" and paste it into the app.
 *
 * It also keeps the admin's computer syncing when its one-hour Google sign-in runs out, and — once you
 * connect your Facebook Page in the app (Sync & Backup → Meta Ads) — collects new Meta lead-form leads
 * every 5 minutes and adds them straight into Leads, even when every device is closed. Each new lead is also
 * emailed to this Google account, so the Gmail app on your phone tells you at once, even with the studio app closed.
 * To allow the email (once): pick "testLeadEmail" at the top of the editor, press Run and allow — a sample arrives.
 * Updating an older copy: paste this file over it, then Deploy → Manage deployments → ✎ (edit) →
 * Version: New version → Deploy. The Web app URL stays the same.
 */
const MASTER_KEY = 'PASTE-YOUR-KEY';
const DATA_FOLDER = 'Interior Dezign Studio OS';
const DATA_FILE = 'interior-dezign-studio-data.json';

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function props_() { return PropertiesService.getScriptProperties(); }
function devices_() { try { return JSON.parse(props_().getProperty('devices') || '{}'); } catch (e) { return {}; } }
function saveDevices_(d) { props_().setProperty('devices', JSON.stringify(d)); }
function isAdmin_(k) { return MASTER_KEY !== 'PASTE-YOUR-KEY' && String(k || '') === MASTER_KEY; }

// the studio data file: the one the app made in the "Interior Dezign Studio OS" folder
function dataFile_() {
  const id = props_().getProperty('fileId');
  if (id) {
    try { const f = DriveApp.getFileById(id); if (!f.isTrashed()) return f; } catch (e) { /* look again */ }
  }
  let best = null;
  const folders = DriveApp.getFoldersByName(DATA_FOLDER);
  while (folders.hasNext()) {
    const files = folders.next().getFilesByName(DATA_FILE);
    while (files.hasNext()) {
      const f = files.next();
      if (!f.isTrashed() && (!best || f.getLastUpdated() > best.getLastUpdated())) best = f;
    }
  }
  if (best) props_().setProperty('fileId', best.getId());
  return best;
}
function version_(f) { return f ? DriveApp.getFileById(f.getId()).getLastUpdated().getTime() : 0; }

function doGet() {
  return out_({ ok: true, app: 'ids-sync', v: 3, meta: true, metaMerge: true, keySet: MASTER_KEY !== 'PASTE-YOUR-KEY' });
}

function doPost(e) {
  let b = {};
  try { b = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return out_({ ok: false, error: 'bad request' }); }
  const admin = isAdmin_(b.k);

  // ---- admin: link / list / remove phones ----
  if (b.a === 'addDevice' || b.a === 'listDevices' || b.a === 'removeDevice') {
    if (!admin) return out_({ ok: false, error: 'The key does not match the helper script. Copy the script again from the app and deploy a new version.' });
    const d = devices_();
    if (b.a === 'addDevice') {
      const code = Utilities.getUuid().replace(/-/g, '');
      d[code] = { name: String(b.name || 'Phone').slice(0, 60), made: Date.now() };
      saveDevices_(d);
      return out_({ ok: true, code: code });
    }
    if (b.a === 'removeDevice') {
      Object.keys(d).forEach(function (c) { if (c.slice(0, 8) === String(b.id || '')) delete d[c]; });
      saveDevices_(d);
    }
    return out_({ ok: true, devices: Object.keys(d).map(function (c) { return { id: c.slice(0, 8), name: d[c].name, made: d[c].made, seen: d[c].seen || 0 }; }) });
  }

  // ---- admin: Meta (Facebook / Instagram) lead ads ----
  if (b.a === 'metaConnect' || b.a === 'metaDisconnect') {
    if (!admin) return out_({ ok: false, error: 'The key does not match the helper script. Copy the script again from the app and deploy a new version.' });
    if (b.a === 'metaDisconnect') { stopMetaTrigger_(); saveMetaCfg_(null); return out_({ ok: true }); }
    try {
      const enc = encodeURIComponent;
      // a sign-in that doesn't run out: Facebook swaps the short one for a long one, and its Page key never expires
      const ex = graph_(GRAPH + '/oauth/access_token?grant_type=fb_exchange_token&client_id=' + enc(b.appId) + '&client_secret=' + enc(b.appSecret) + '&fb_exchange_token=' + enc(b.userToken));
      const pages = graph_(GRAPH + '/me/accounts?fields=id,name,access_token&limit=100&access_token=' + enc(ex.access_token));
      const page = (pages.data || []).filter(function (x) { return String(x.id) === String(b.pageId); })[0];
      if (!page) return out_({ ok: false, error: 'That Facebook Page wasn’t found for this account' });
      const now = Date.now();
      saveMetaCfg_({ pageId: page.id, pageName: page.name, pageToken: page.access_token, since: b.mode === 'all' ? now - 90 * 86400000 : now, last: 0, made: now });
    } catch (err) { return out_({ ok: false, error: 'Facebook: ' + (err.message || err) }); }
    try { startMetaTrigger_(); }
    catch (err) { return out_({ ok: false, error: 'The helper isn’t allowed to run on a schedule yet. Open the script, pick “pullMetaLeads” at the top, press Run and allow it — then connect again.' }); }
    const added = pullMetaLeads();
    const m = metaCfg_();
    return out_({ ok: true, pageName: m.pageName, added: added, error: m.error || '' });
  }

  // ---- a linked phone (or the admin key) ----
  const d = devices_();
  const dev = d[String(b.d || '')];
  if (!dev && !admin) return out_({ ok: false, unlinked: true, error: 'This device is no longer linked to the studio. Ask the studio admin for a new link code.' });
  if (dev && Date.now() - (dev.seen || 0) > 10 * 60000) { dev.seen = Date.now(); saveDevices_(d); }

  if (b.a === 'hello') return out_({ ok: true, name: dev ? dev.name : 'Admin' });
  if (b.a === 'meta') {
    const f = dataFile_();
    return out_({ ok: true, exists: !!f, version: version_(f), modifiedTime: f ? f.getLastUpdated().toISOString() : '' });
  }
  if (b.a === 'get') {
    const f = dataFile_();
    if (!f) return out_({ ok: false, error: 'The studio data file is not in Google Drive yet. Connect Google Drive on the admin’s device first.' });
    return out_({ ok: true, version: version_(f), data: f.getBlob().getDataAsString() });
  }
  if (b.a === 'put') {
    if (typeof b.data !== 'string' || b.data.charAt(0) !== '{') return out_({ ok: false, error: 'bad data' });
    try { JSON.parse(b.data); } catch (err) { return out_({ ok: false, error: 'bad data' }); }
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const f = dataFile_();
      if (!f) return out_({ ok: false, error: 'The studio data file is not in Google Drive yet. Connect Google Drive on the admin’s device first.' });
      if (b.ifVersion && String(version_(f)) !== String(b.ifVersion)) return out_({ ok: false, conflict: true });
      f.setContent(b.data);
      return out_({ ok: true, version: version_(f) });
    } finally {
      lock.releaseLock();
    }
  }
  if (b.a === 'metaInbox') {
    const m = metaCfg_();
    if (!m) return out_({ ok: true, connected: false, leads: [] });
    const after = Number(b.after) || 0;
    const leads = readInbox_().filter(function (l) { return (l._in || 0) > after; });
    return out_({ ok: true, connected: true, merge: true, mail: true, mailError: m.mailError || '', pageName: m.pageName, last: m.last || 0, error: m.error || m.mergeError || '', leads: leads });
  }
  return out_({ ok: false, error: 'unknown action' });
}

// ---------- Meta (Facebook / Instagram) lead ads, collected every 5 minutes ----------
const GRAPH = 'https://graph.facebook.com/v24.0';
const INBOX_FILE = 'meta-leads-inbox.json';
function metaCfg_() { try { return JSON.parse(props_().getProperty('meta') || 'null'); } catch (e) { return null; } }
function saveMetaCfg_(m) { if (m) props_().setProperty('meta', JSON.stringify(m)); else props_().deleteProperty('meta'); }
function graph_(url) {
  const r = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  let j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) { /* not JSON */ }
  if (r.getResponseCode() >= 400 || j.error) throw new Error((j.error && j.error.message) || ('Facebook said no (' + r.getResponseCode() + ')'));
  return j;
}
function folder_() {
  const f = dataFile_();
  if (f) { const p = f.getParents(); if (p.hasNext()) return p.next(); }
  const it = DriveApp.getFoldersByName(DATA_FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(DATA_FOLDER);
}
// the leads collected so far (last 3000), in their own file next to the studio data
function inboxFile_() {
  const id = props_().getProperty('inboxId');
  if (id) { try { const f = DriveApp.getFileById(id); if (!f.isTrashed()) return f; } catch (e) { /* make it again */ } }
  const fo = folder_(); const it = fo.getFilesByName(INBOX_FILE);
  const f = it.hasNext() ? it.next() : fo.createFile(INBOX_FILE, '[]', 'application/json');
  props_().setProperty('inboxId', f.getId());
  return f;
}
function readInbox_() { try { return JSON.parse(inboxFile_().getBlob().getDataAsString()) || []; } catch (e) { return []; } }
function startMetaTrigger_() { stopMetaTrigger_(); ScriptApp.newTrigger('pullMetaLeads').timeBased().everyMinutes(5).create(); }
function stopMetaTrigger_() { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'pullMetaLeads') ScriptApp.deleteTrigger(t); }); }

/** Runs every 5 minutes: adds the Page's new leads to the inbox file. Returns how many were added. */
function pullMetaLeads() {
  const m = metaCfg_(); if (!m || !m.pageToken) return 0;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return 0;
  try {
    const started = Date.now();
    const first = !m.last; // the pull right after connecting brings old leads: no emails for those
    const fresh = [];
    const since = Math.max(m.since || 0, (m.last || 0) - 3600000); // an hour of overlap; repeats are skipped
    const tok = encodeURIComponent(m.pageToken);
    const forms = [];
    let url = GRAPH + '/' + m.pageId + '/leadgen_forms?fields=id,name&limit=100&access_token=' + tok;
    while (url) { const r = graph_(url); (r.data || []).forEach(function (f) { forms.push(f); }); url = (r.paging && r.paging.next) || ''; }
    const filter = encodeURIComponent(JSON.stringify([{ field: 'time_created', operator: 'GREATER_THAN', value: Math.floor(since / 1000) }]));
    const inbox = readInbox_(); const have = {}; inbox.forEach(function (l) { have[l.id] = 1; });
    let added = 0;
    forms.forEach(function (f) {
      let u = GRAPH + '/' + f.id + '/leads?fields=id,created_time,field_data,campaign_name,ad_name,platform&limit=100&filtering=' + filter + '&access_token=' + tok;
      let n = 0;
      while (u && n++ < 50) {
        const r = graph_(u);
        (r.data || []).forEach(function (l) {
          const t = Date.parse(l.created_time); if (t && t < (m.since || 0)) return; // older than “from now on”
          if (!have[l.id]) { have[l.id] = 1; l.form_name = f.name; l._in = started; inbox.push(l); fresh.push(l); added++; } });
        u = (r.paging && r.paging.next) || '';
      }
    });
    if (added) inboxFile_().setContent(JSON.stringify(inbox.slice(-3000)));
    m.last = started; m.error = ''; saveMetaCfg_(m);
    try { mergeIntoStudio_(inbox, started); } catch (err) { m.mergeError = String((err && err.message) || err); saveMetaCfg_(m); }
    if (fresh.length && !first) { m.mailError = mailLeads_(fresh, m.pageName); saveMetaCfg_(m); }
    return added;
  } catch (err) {
    m.error = String((err && err.message) || err); m.errorAt = Date.now(); saveMetaCfg_(m);
    return 0;
  } finally {
    lock.releaseLock();
  }
}

// ---------- an email for each new lead, so the phone's Gmail app notifies even when the studio app is closed ----------
function leadFields_(l) {
  const f = {}; (l.field_data || []).forEach(function (x) { f[String(x.name || '').toLowerCase()] = (x.values || []).join(', '); });
  return f;
}
function esc_(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
/** Emails the new leads to this Google account. Returns '' when sent, or the reason it could not be. */
function mailLeads_(leads, pageName) {
  try {
    const to = Session.getEffectiveUser().getEmail();
    if (!to) return 'No email address for this Google account';
    const cards = leads.slice(0, 20).map(function (l) {
      const f = leadFields_(l);
      const name = f.full_name || f.name || [f.first_name, f.last_name].filter(Boolean).join(' ') || 'New lead';
      const phone = f.phone_number || f.phone || '';
      const rest = Object.keys(f).filter(function (k) { return ['full_name', 'name', 'first_name', 'last_name', 'phone_number', 'phone'].indexOf(k) < 0 && f[k]; })
        .map(function (k) { return '<div>' + esc_(k.replace(/_/g, ' ')) + ': <b>' + esc_(f[k]) + '</b></div>'; }).join('');
      const digits = phone.replace(/[^\d+]/g, ''); const wa = digits.replace(/^\+/, '').replace(/^(\d{10})$/, '91$1');
      return { name: name, phone: phone, html: '<div style="border:1px solid #e5ded6;border-radius:10px;padding:12px 14px;margin:0 0 12px">' +
        '<div style="font-size:17px;font-weight:700">' + esc_(name) + '</div>' +
        (phone ? '<div style="margin:4px 0 8px">' + esc_(phone) + ' &nbsp; <a href="tel:' + esc_(digits) + '">Call</a> &nbsp; <a href="https://wa.me/' + esc_(wa) + '">WhatsApp</a></div>' : '') +
        rest + '<div style="color:#7a7068;margin-top:6px">' + esc_([l.form_name, l.campaign_name, l.platform === 'ig' ? 'Instagram' : 'Facebook'].filter(Boolean).join(' · ')) + '</div></div>' };
    });
    const one = leads.length === 1;
    const subject = one ? 'New Meta lead: ' + cards[0].name + (cards[0].phone ? ' · ' + cards[0].phone : '') : leads.length + ' new Meta leads: ' + cards.slice(0, 3).map(function (c) { return c.name; }).join(', ');
    MailApp.sendEmail({ to: to, subject: subject, name: 'Interior Dezign Studio OS',
      body: cards.map(function (c) { return c.name + (c.phone ? ' · ' + c.phone : ''); }).join('\n') + '\n\nThey are in the app under Leads.',
      htmlBody: '<div style="font-family:Arial,sans-serif;font-size:14px;color:#2b2622">' + cards.map(function (c) { return c.html; }).join('') +
        (leads.length > 20 ? '<p>…and ' + (leads.length - 20) + ' more.</p>' : '') + '<p style="color:#7a7068">From your Facebook Page ' + esc_(pageName || '') + '. They are in the app under Leads.</p></div>' });
    return '';
  } catch (err) { return String((err && err.message) || err); }
}
/** Run this once from the editor (pick it at the top, press Run, allow): it lets the helper send lead emails and sends a sample. */
function testLeadEmail() {
  const err = mailLeads_([{ form_name: 'Sample form', platform: 'fb', field_data: [{ name: 'full_name', values: ['Test Lead (sample)'] }, { name: 'phone_number', values: ['+919876543210'] }, { name: 'city', values: ['Pune'] }] }], 'test');
  const m = metaCfg_(); if (m) { m.mailError = err; saveMetaCfg_(m); }
  if (err) throw new Error(err);
  return 'Sample lead email sent to ' + Session.getEffectiveUser().getEmail();
}

/**
 * Adds the leads collected in the last 2 days to the studio data itself, so every device sees them on its next
 * sync — no device has to be open. Uses the app's own import code (below), so a lead gets the same id and fields
 * as when a device brings it in, and a lead already in the app (or deleted there) is never added again.
 */
function mergeIntoStudio_(inbox, now) {
  const recent = inbox.filter(function (l) { return (l._in || 0) > now - 2 * 86400000; });
  if (!recent.length) return 0;
  const f = dataFile_(); if (!f) return 0;
  const text = f.getBlob().getDataAsString();
  if (text.charAt(0) !== '{') return 0;
  const state = JSON.parse(text);
  const r = IDSMeta.mergeInbox(state, recent);
  if (!r.changed) return 0;
  f.setContent(JSON.stringify(state));
  return r.added.length;
}

// ---------- the app's Meta lead import code (built from the app: v2-src/helper/meta-merge.ts) — do not edit ----------
var window = { IDSEngine: { hashStr: function (str) { var h = 0; for (var i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0; return 'h' + (h >>> 0).toString(36) + ':' + str.length; } } };
// @@IDS-META-MERGE-START
"use strict";var IDSMeta=(()=>{var _=Object.defineProperty;var te=Object.getOwnPropertyDescriptor;var ne=Object.getOwnPropertyNames;var oe=Object.prototype.hasOwnProperty;var re=(e,t)=>{for(var o in t)_(e,o,{get:t[o],enumerable:!0})},ae=(e,t,o,n)=>{if(t&&typeof t=="object"||typeof t=="function")for(let a of ne(t))!oe.call(e,a)&&a!==o&&_(e,a,{get:()=>t[a],enumerable:!(n=te(t,a))||n.enumerable});return e};var ie=e=>ae(_({},"__esModule",{value:!0}),e);var Ae={};re(Ae,{mergeInbox:()=>ve});function A(){return window.IDSEngine}var fe=["Ready / possession received","Within 3 months","3\u20136 months","6\u201312 months","More than a year","Under construction","Not sure"];var V=e=>{let t=new Date;return t.setDate(t.getDate()+e),t.toISOString().split("T")[0]};function P(e){let t=String(e||"").toUpperCase().replace(/_/g," "),o=t.match(/(\d)\s*(\.5)?\s*BHK/);if(o)return`${o[1]}${o[2]||""}BHK`;if(/VILLA|BUNGALOW|ROW/.test(t))return"Villa";if(/OFFICE|COMMERCIAL|SHOP/.test(t))return"Commercial";if(/PENTHOUSE/.test(t))return"Penthouse";let n=t.match(/(\d{3,5})\s*(SQ|SFT|SQFT|SQ\.?\s*FT)/);return n?`${n[1]} sq.ft`:e?String(e).trim().replace(/_/g," "):""}function L(e){let t=String(e||"").trim();if(!t)return"";let o=t.toLowerCase().replace(/_/g," "),n=fe.find(r=>r.toLowerCase()===o);if(n)return n;if(/not sure|don.?t know|dont know|undecided|^na$|^n\/a$/.test(o))return"Not sure";if(/ready|received|completed|immediate|move in|moved in|already|possession done|got possession|handed over|^yes$|^done$/.test(o))return"Ready / possession received";let a=o.match(/(\d+(?:\.\d+)?)\s*(?:-|to|–)?\s*(\d+(?:\.\d+)?)?\s*(month|months|mon|mnth|mths|year|years|yr|yrs)/);if(a){let r=Number(a[2]||a[1]);return/^y/.test(a[3])&&(r*=12),r<=3?"Within 3 months":r<=6?"3\u20136 months":r<=12?"6\u201312 months":"More than a year"}return/under construction|construction|\buc\b|not ready|not yet|awaited|pending/.test(o)?"Under construction":t.charAt(0).toUpperCase()+t.slice(1)}var M=(e,t)=>{let o=String(e||"").trim(),n=String(t||"").trim();return o&&n&&o.toLowerCase()!==n.toLowerCase()?`${o}, ${n}`:o||n};var B={id:["lead_id","id","leadgen_id","meta_lead_id","facebook_lead_id"],created:["created_time","created_at","date","time","submitted_at"],name:["full_name","name","client_name","your_name","customer_name","lead_name","contact_name","customer","client","prospect_name"],first:["first_name"],last:["last_name"],phone:["phone_number","phone","mobile","mobile_number","whatsapp_number","contact_number","mobile_no","contact_no","phone_no","mob","mob_no","cell","contact","whatsapp"],email:["email","email_address","email_id","mail","e_mail"],city:["city","city_name","town","your_city"],area:["area","locality","location","area_location","your_area","area_name","locality_name","address","site_location","project_location","society","project","project_name"],propertyType:["property_type","type_of_property","home_type","flat_type","unit_type","apartment_type","type"],property:["property_size","property","bhk","configuration","flat_size","home_size","apartment_size","size","carpet_area","requirement"],startPlan:["when_are_you_planning_to_start_interior_work","when_do_you_plan_to_start","planning_to_start","when_to_start","start_date","interior_start","start_time","timeline"],possession:["possession_status","possession","possession_date","possession_timeline","possession_time","possesion_status","possesion","property_status","ready_to_move","handover_date","handover"],budget:["budget","your_budget","approx_budget","interior_budget","budget_range","budget_in_lakhs","budget_lakhs"],form:["form_name","form"],campaign:["campaign_name","campaign"],ad:["ad_name","ad"],notes:["notes","message","requirements","comments","remarks","remark","comment","details"],platform:["platform","source_platform"]},ge=["ad_id","adset_id","adset_name","campaign_id","form_id","is_organic","lead_status","inbox_url","retailer_item_id","is_qualified","is_quality","is_converted"],ye=[15,16,17],E=/budget|spend|investment|invest_|cost|price|how_much/,he=e=>A().hashStr(e);var F=e=>String(e||"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,""),b=e=>String(e||"").replace(/_/g," ").replace(/\s+/g," ").trim().replace(/^./,t=>t.toUpperCase());function K(e,t){let o=e.map(F),n={},a=l=>t&&Object.prototype.hasOwnProperty.call(t,l),r=new Set;Object.keys(B).forEach(l=>{a(l)&&(n[l]=t[l]?o.indexOf(F(t[l])):-1,n[l]>=0&&r.add(n[l]))}),Object.keys(B).forEach(l=>{if(!a(l)){n[l]=-1;for(let d of B[l]){let h=o.indexOf(d);if(h>=0&&!r.has(h)){n[l]=h,r.add(h);break}}}});let s=new Set(Object.values(n).filter(l=>l>=0));return[["possession",["possession","possesion","handover","ready_to_move"]],["budget",["budget"]],["phone",["phone","mobile"]],["email",["email"]],["startPlan",["start","planning","plan_to","timeline","when_"]],["propertyType",["property_type","type_of","home_type","flat_type","apartment_type","kind_of"]],["property",["bhk","property_size","size","configuration","carpet","property"]],["city",["city","town"]],["area",["area","locality","location","address","society"]]].forEach(([l,d])=>{if(!(n[l]!==-1||t&&Object.prototype.hasOwnProperty.call(t,l)))for(let h of d){let w=o.findIndex((k,S)=>!s.has(S)&&k.includes(h)&&(l==="budget"||!E.test(k)));if(w>=0){n[l]=w,s.add(w);break}}}),{headers:o,idx:n}}function be(e,t,o){let n=new Set(Object.entries(t).filter(([r,s])=>r!=="budget"&&s>=0&&!E.test(e[s]||"")).map(([,r])=>r)),a=[];return t.budget>=0&&a.push(t.budget),e.forEach((r,s)=>{E.test(r)&&!n.has(s)&&!a.includes(s)&&a.push(s)}),o&&ye.forEach(r=>{r<e.length&&!n.has(r)&&!a.includes(r)&&a.push(r)}),a}function we(e){let t=String(e||"").toLowerCase().replace(/,/g,"").trim();if(!t)return 0;let o=(t.match(/\d+(\.\d+)?/g)||[]).map(Number);if(!o.length)return 0;let n=Math.max(...o);return/cr|crore/.test(t)?Math.round(n*1e7):/l|lac|lakh/.test(t)?Math.round(n*1e5):/k\b|thousand/.test(t)?Math.round(n*1e3):n<1e3?Math.round(n*1e5):Math.round(n)}function J(e,t){for(let o of t){let n=String(e&&e[o]||"").trim().replace(/^p:\s*/i,"");if(!n||/^\+?(91)?[6-9]\d{9}$/.test(n.replace(/[\s-]/g,""))&&!/[a-z₹]/i.test(n))continue;let a=we(n.replace(/_/g," "));if(a>0&&a<1e9)return a}return 0}function W(e,t){let o=0,n=(a,r)=>{r&&!e[a]&&(e[a]=r,o++)};return n("email",t("email")),n("city",b(t("city"))),n("area",b(t("area"))),n("propertyType",b(t("propertyType"))),n("startPlan",b(t("startPlan"))),n("property",P(t("property"))),n("possession",L(t("possession"))),o&&(e.city||e.area)&&(!e.location||e.location===e.city||e.location===e.area)&&(e.location=M(e.area,e.city)),o}function Se(e){let t=0;return(e.leads||[]).forEach(o=>{if(!o.notes)return;let n=String(o.notes).split(/\n/).map(s=>s.match(/^([^:·]{2,90}):\s*(.+)$/)).filter(Boolean);if(!n.length)return;let{idx:a}=K(n.map(s=>s[1]),null);W(o,s=>a[s]>=0?n[a[s]][2].trim():"")&&t++}),t}function xe(e){let t=0;return(e.leads||[]).forEach(o=>{if(!(Number(o.budget)||!o.notes))for(let n of String(o.notes).split(/\n/)){let a=n.match(/^([^:]{2,80}):\s*(.+)$/);if(!a||!E.test(F(a[1])))continue;let r=J([a[2]],[0]);if(r){o.budget=r,t++;break}}}),t}function ke(e,t){let o=e.staff||[];return(o.find(a=>a.role==="Sales / BD Manager")||o[0]||{}).email||e.activeStaffEmail||t&&t.email}function q(e,t,o,n={}){let{headers:a,idx:r}=K(o[0],n.ownColumns?null:e.metaMapping),s=new Set(Object.values(r).filter(m=>m>=0));a.forEach((m,i)=>{ge.includes(m)&&s.add(i)});let l=be(a,r,!0);l.forEach(m=>s.add(m));let d=xe(e),h=Se(e);Array.isArray(e.metaImportedIds)||(e.metaImportedIds=[]),Array.isArray(e.leads)||(e.leads=[]);let w=new Set(e.metaImportedIds),k=new Set(e.leads.map(m=>String(m.phone||"").replace(/\D/g,"").slice(-10)).filter(Boolean)),S=[];o.slice(1).forEach(m=>{let i=c=>r[c]>=0?String(m[r[c]]||"").trim().replace(/^p:\s*/i,""):"",D=i("phone"),x=D.replace(/\D/g,"").slice(-10),j=i("name")||[i("first"),i("last")].filter(Boolean).join(" ");if(!j&&!x)return;let v=i("id")||`row:${x}:${i("created")}`,I=J(m,l),T="meta_"+he(v).replace(/[^a-z0-9]/gi,"");if(n.all&&w.has(v)&&!e.leads.some(c=>c.id===T||i("id")&&c.metaLeadId===i("id"))&&w.delete(v),w.has(v)){if(I){let g=e.leads.find(C=>C.id===T||i("id")&&C.metaLeadId===i("id")||x&&C.source==="Meta Ads"&&String(C.phone||"").replace(/\D/g,"").slice(-10)===x);g&&!Number(g.budget)&&(g.budget=I,d++)}let c=e.leads.find(g=>g.id===T||i("id")&&g.metaLeadId===i("id"));c&&(W(c,i)&&h++,!c.metaLeadId&&i("id")&&(c.metaLeadId=i("id")));return}if(w.add(v),n.markOnly||x&&k.has(x))return;k.add(x);let Z=a.map((c,g)=>!s.has(g)&&m[g]?`${o[0][g]}: ${m[g]}`:"").filter(Boolean),f=i("platform").toLowerCase(),ee=[f&&`Via ${f==="ig"?"Instagram":f==="fb"?"Facebook":f}`,i("form")&&`Form: ${i("form")}`,i("campaign")&&`Campaign: ${i("campaign")}`,i("ad")&&`Ad: ${i("ad")}`].filter(Boolean).join(" \xB7 ");S.push({id:T,name:j||`Meta lead ${D}`,phone:D,email:i("email"),city:b(i("city")),area:b(i("area")),location:M(b(i("area")),b(i("city"))),propertyType:b(i("propertyType")),startPlan:b(i("startPlan")),property:P(i("property")),budget:I,possession:L(i("possession")),source:"Meta Ads",stage:"New Enquiry",ownerEmail:ke(e,t),followup:V(0),notes:[i("notes"),I?"":l.map(c=>String(m[c]||"").trim()).filter(Boolean).map(c=>`Budget: ${c.replace(/_/g," ")}`)[0],...Z,ee].filter(Boolean).join(`
`),metaLeadId:i("id")||"",platform:f==="ig"||f==="instagram"?"Instagram":f==="fb"||f==="facebook"?"Facebook":f?f.charAt(0).toUpperCase()+f.slice(1):"",createdAt:i("created")||new Date().toISOString()})});let Q=e.metaImportedIds.length;e.metaImportedIds=Array.from(w).slice(-2e4),S.length&&(e.leads=S.concat(e.leads));let X=!!(S.length||d||h||e.metaImportedIds.length!==Q);return{added:S,budgetFilled:d,detailsFilled:h,changed:X}}var Y=e=>Array.isArray(e)?e.join(", "):String(e==null?"":e);function z(e){let t=["lead_id","created_time","form_name","campaign_name","ad_name","platform"],o=[];e.forEach(r=>(r.field_data||[]).forEach(s=>{s&&s.name&&!o.includes(s.name)&&!t.includes(s.name)&&o.push(s.name)}));let n=t.concat(o),a=e.map(r=>{let s={};(r.field_data||[]).forEach(d=>{d&&d.name&&(s[d.name]=Y(d.values))});let l=String(r.created_time||"").replace(/([+-]\d\d)(\d\d)$/,"$1:$2");return[r.id,l,r.form_name,r.campaign_name,r.ad_name,r.platform].map(Y).concat(o.map(d=>s[d]||""))});return[n].concat(a)}function ve(e,t){return t.length?q(e,null,z(t),{ownColumns:!0}):{added:[],changed:!1}}return ie(Ae);})();
// @@IDS-META-MERGE-END
