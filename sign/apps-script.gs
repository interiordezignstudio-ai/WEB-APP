/**
 * Interior Dezign Studio OS — online MOU signing helper
 *
 * Runs free on YOUR studio Google account. Signing links and signatures are saved
 * as files in a Drive folder called "IDS MOU e-sign" in that account — nowhere else.
 *
 * Setup (once):
 * 1. Open https://script.google.com with the studio Google account → New project.
 * 2. Delete everything in the editor and paste this whole file.
 * 3. Replace PASTE-YOUR-KEY below with the key shown in the app (Sync & Backup → Online signing).
 * 4. Deploy → New deployment → type "Web app" → Execute as: Me → Who has access: Anyone → Deploy.
 *    Allow the permissions Google asks for (Drive, to save signatures in your folder).
 * 5. Copy the "Web app URL" and paste it into the app.
 */
const ADMIN_KEY = 'PASTE-YOUR-KEY';
const FOLDER_NAME = 'IDS MOU e-sign';

function folder_() {
  const it = DriveApp.getFoldersByName(FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
}
function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function file_(name) {
  const it = folder_().getFilesByName(name);
  return it.hasNext() ? it.next() : null;
}
function read_(name) {
  const f = file_(name);
  return f ? JSON.parse(f.getBlob().getDataAsString()) : null;
}
function write_(name, obj) {
  const f = file_(name);
  const text = JSON.stringify(obj);
  if (f) f.setContent(text); else folder_().createFile(name, text, MimeType.PLAIN_TEXT);
}
function okId_(id) { return /^[a-f0-9]{32}$/.test(String(id || '')); }
function isAdmin_(k) { return ADMIN_KEY !== 'PASTE-YOUR-KEY' && String(k || '') === ADMIN_KEY; }

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.a === 'doc') {
    if (!okId_(p.id)) return out_({ ok: false, error: 'This signing link is not valid.' });
    const d = read_('doc_' + p.id + '.json');
    if (!d || d.cancelled) return out_({ ok: false, error: 'This signing link is no longer active. Please ask the studio for a new one.' });
    const s = read_('sig_' + p.id + '.json');
    return out_({ ok: true, doc: d.doc, signed: s ? { name: s.name, at: s.at, sig: s.sig } : null });
  }
  if (p.a === 'status') {
    if (!isAdmin_(p.k)) return out_({ ok: false, error: 'key' });
    const res = {};
    String(p.ids || '').split(',').filter(okId_).slice(0, 50).forEach(function (id) { res[id] = read_('sig_' + id + '.json'); });
    return out_({ ok: true, sigs: res });
  }
  return out_({ ok: true, app: 'ids-esign', v: 1, keySet: ADMIN_KEY !== 'PASTE-YOUR-KEY' });
}

function doPost(e) {
  let b = {};
  try { b = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return out_({ ok: false, error: 'bad request' }); }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (b.a === 'create') {
      if (!isAdmin_(b.k)) return out_({ ok: false, error: 'key' });
      const id = Utilities.getUuid().replace(/-/g, '');
      write_('doc_' + id + '.json', { doc: b.doc, created: new Date().toISOString() });
      return out_({ ok: true, id: id });
    }
    if (b.a === 'cancel') {
      if (!isAdmin_(b.k) || !okId_(b.id)) return out_({ ok: false, error: 'key' });
      const d = read_('doc_' + b.id + '.json');
      if (d) { d.cancelled = new Date().toISOString(); write_('doc_' + b.id + '.json', d); }
      return out_({ ok: true });
    }
    if (b.a === 'sign') {
      if (!okId_(b.id)) return out_({ ok: false, error: 'This signing link is not valid.' });
      const d = read_('doc_' + b.id + '.json');
      if (!d || d.cancelled) return out_({ ok: false, error: 'This signing link is no longer active.' });
      if (read_('sig_' + b.id + '.json')) return out_({ ok: false, error: 'This MOU is already signed.' });
      if (String(b.hash) !== String(d.doc.hash)) return out_({ ok: false, error: 'The MOU changed. Please reload the page.' });
      if (!b.agree || !String(b.name || '').trim() || !/^data:image\/png;base64,/.test(String(b.sig || ''))) return out_({ ok: false, error: 'Please agree, type your name and sign.' });
      const rec = {
        name: String(b.name).trim().slice(0, 120),
        sig: String(b.sig).slice(0, 250000),
        agree: true,
        phoneCheck: !!b.phoneCheck,
        ua: String(b.ua || '').slice(0, 300),
        tz: String(b.tz || '').slice(0, 60),
        clientTime: String(b.clientTime || '').slice(0, 40),
        at: new Date().toISOString(),
        hash: d.doc.hash
      };
      write_('sig_' + b.id + '.json', rec);
      return out_({ ok: true, at: rec.at });
    }
    return out_({ ok: false, error: 'unknown action' });
  } finally {
    lock.releaseLock();
  }
}
