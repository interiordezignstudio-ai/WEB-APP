/* eslint-disable @typescript-eslint/no-explicit-any */
// Floor plans & files on a lead (lead.files) — same records, Drive upload and limits as the studio app.
import { changeLead } from './leads';
import { toast, uid } from './save';
import { compressImageFile } from './selections';
import { cloudEnabled, uploadToDrive } from './cloud';

export const LEAD_FILE_MAX_LOCAL = 1.5 * 1024 * 1024; // PDFs kept in the app when Drive is not connected
const readAsDataURL = (file: File) => new Promise<string>((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => rej(new Error('read')); fr.readAsDataURL(file); });
export const fileSize = (n: number) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

export async function addLeadFiles(lead: any, me: any, list: FileList | File[]) {
  const files = [...(list || [])]; if (!files.length) return;
  const recs: any[] = []; const skipped: string[] = [];
  const drive = cloudEnabled();
  toast(`Adding ${files.length} file${files.length > 1 ? 's' : ''}…`);
  for (const file of files) {
    const isImg = /^image\//.test(file.type);
    const rec: any = { id: uid('lf'), name: file.name || (isImg ? 'Photo.jpg' : 'File'), mime: file.type || '', size: file.size || 0, at: new Date().toISOString(), by: me.email };
    try { if (isImg) rec.thumb = await compressImageFile(file, 360, 0.7); } catch { /* not a readable image */ }
    let onDrive = false;
    if (drive) {
      try { const d = await uploadToDrive(`Lead – ${lead.name} – ${file.name}`, file); rec.driveId = d.id; rec.link = d.webViewLink || `https://drive.google.com/file/d/${d.id}/view`; onDrive = true; }
      catch { /* keep it in the app instead */ }
    }
    if (!onDrive) {
      try {
        if (isImg) { rec.data = await compressImageFile(file, 2000, 0.82); rec.size = Math.round(rec.data.length * 0.75); }
        else if (file.size <= LEAD_FILE_MAX_LOCAL) rec.data = await readAsDataURL(file);
        else { skipped.push(file.name); continue; }
      } catch { skipped.push(file.name); continue; }
    }
    recs.push(rec);
  }
  const added = recs.length;
  if (added && !changeLead(lead.id, me, (l, h) => { l.files = (l.files || []).concat(recs); h.act({ type: 'files', names: recs.map(f => f.name).join(', '), count: added }); })) { toast('Could not save the files. Please try again.'); return; }
  if (skipped.length) toast(`${skipped.join(', ')} ${skipped.length > 1 ? 'are' : 'is'} too big to keep without Google Drive — connect Drive in Sync & Backup (files up to 1.5 MB are kept in the app)`);
  else if (added) toast(`${added} file${added > 1 ? 's' : ''} saved to ${lead.name}${drive && recs.every(f => f.driveId) ? ' (Google Drive)' : ''}`);
}
export function removeLeadFile(lead: any, me: any, f: any) {
  if (!window.confirm(`Remove “${f.name}” from ${lead.name}?${f.driveId ? '\n\nThe copy in Google Drive stays.' : ''}`)) return;
  if (changeLead(lead.id, me, l => { const before = (l.files || []).length; l.files = (l.files || []).filter((x: any) => x.id !== f.id); if (l.files.length === before) return false; })) toast('File removed');
}
/** Open a saved (non-photo) file: Drive link, or the copy kept in the app. */
export function openLeadDoc(f: any) {
  if (f.link) { window.open(f.link, '_blank', 'noopener'); return; }
  if (!f.data) return;
  try {
    const bin = atob(f.data.split(',')[1]); const arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([arr], { type: f.mime || 'application/pdf' }));
    const w = window.open(url, '_blank'); if (!w) { const a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch { toast('Could not open this file'); }
}
