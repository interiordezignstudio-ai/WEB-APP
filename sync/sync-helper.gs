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
 * every 5 minutes, even when every device is closed. The app brings them into Leads.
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
  return out_({ ok: true, app: 'ids-sync', v: 2, meta: true, keySet: MASTER_KEY !== 'PASTE-YOUR-KEY' });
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
    return out_({ ok: true, connected: true, pageName: m.pageName, last: m.last || 0, error: m.error || '', leads: leads });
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
          if (!have[l.id]) { have[l.id] = 1; l.form_name = f.name; l._in = started; inbox.push(l); added++; } });
        u = (r.paging && r.paging.next) || '';
      }
    });
    if (added) inboxFile_().setContent(JSON.stringify(inbox.slice(-3000)));
    m.last = started; m.error = ''; saveMetaCfg_(m);
    return added;
  } catch (err) {
    m.error = String((err && err.message) || err); m.errorAt = Date.now(); saveMetaCfg_(m);
    return 0;
  } finally {
    lock.releaseLock();
  }
}
