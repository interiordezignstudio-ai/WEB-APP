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
  return out_({ ok: true, app: 'ids-sync', v: 1, keySet: MASTER_KEY !== 'PASTE-YOUR-KEY' });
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
  return out_({ ok: false, error: 'unknown action' });
}
