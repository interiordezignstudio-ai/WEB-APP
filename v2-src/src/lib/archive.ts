/* eslint-disable @typescript-eslint/no-explicit-any */
// Project archive (ZIP) and import from the master file — port of the studio app's buildProjectArchive / importProjectFile.
import { furnitureFor, furnitureSpec, furnitureSheet, sampleUrl } from './furniture';
import { saveStudio, toast } from './save';
import { readStudio } from './studio';
import { specPdf, type Spec } from './docspec';
import { estimateSpec, comparisonSpec } from './estdoc';
import { summary } from './boq';
import { invoiceSpec } from './bills';
import { poSpec, poTotals, selectionSpec } from './selections';
import { sbQty, sbTotals, siteBillSpec } from './sitebills';
import { paymentStatementSpec, periodText } from './statement';
import { clientFinance } from './clients';
import { moneySum, vendorById } from './payments';
import { clientReceived } from './paymain';
import { formatINR } from './home';
import { addDays, fmtDay } from './site';
import { KEEP_DAYS, startKeepTimer } from './trash';
import { loadXlsxLib } from './leadimport';
import { deliverAnyFile } from './phone';
import { getDateOffset } from './clients';

const JSZIP_SOURCES = ['https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'];
function loadJsZip(): Promise<boolean> {
  const w = window as any;
  if (w.JSZip) return Promise.resolve(true);
  return new Promise(resolve => { let i = 0; (function next() { if (w.JSZip) return resolve(true); if (i >= JSZIP_SOURCES.length) return resolve(false); const sc = document.createElement('script'); sc.src = JSZIP_SOURCES[i++]; sc.onload = () => (w.JSZip ? resolve(true) : next()); sc.onerror = () => { sc.remove(); next(); }; document.head.appendChild(sc); })(); });
}
export const arcSafe = (n: any) => String(n || '').replace(/[\\/:*?"<>|#%]+/g, '-').replace(/\s+/g, '_').replace(/_+/g, '_').slice(0, 80) || 'file';
const staffName = (state: any, email: string) => { const s = (state.staff || []).find((x: any) => x.email === email); return s ? s.name : (email || 'Someone'); };
const vname = (state: any, id: string) => (vendorById(state, id) || {}).name;

export function arcRecords(state: any, c: any) {
  const own = (x: any) => x && x.clientId === c.id;
  const boqIds = [c.id, c.finalBoqId].filter(id => id && state.boqs && state.boqs[id]);
  const boqs: any = {}; boqIds.forEach(id => { boqs[id] = state.boqs[id]; });
  const money = (state.money || []).filter(own);
  const pos = (state.pos || []).filter(own);
  const siteBills = (state.siteBills || []).filter(own);
  const vendorIds = new Set([...money, ...pos, ...siteBills].map((x: any) => x.vendorId).concat((c.siteVendors || []).map((v: any) => v.vendorId)).filter(Boolean));
  return {
    format: 'ids-project', version: 1, exportedAt: new Date().toISOString(), studio: (state.studioProfile || {}).name || '',
    client: c, boqs,
    invoices: (state.invoices || []).filter(own), money, selections: (state.selections || []).filter(own), pos, siteBills,
    tasks: (state.tasks || []).filter(own), posts: (state.posts || []).filter(own),
    leads: (state.leads || []).filter((l: any) => l.clientId === c.id),
    vendors: (state.vendors || []).filter((v: any) => vendorIds.has(v.id)),
  };
}
const title = (k: string) => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, ch => ch.toUpperCase());
// flat rows for Excel: simple fields only, ids turned into names, photos left out
function arcFlat(state: any, o: any, extra?: any) {
  const r: any = {};
  Object.keys(o || {}).forEach(k => {
    const v = o[k];
    if (v == null || k === 'photo' || k === 'photos' || k === 'id') return;
    if (typeof v === 'string' && v.startsWith('data:')) return;
    if (k === 'clientId') { r.Client = ((state.clients || []).find((x: any) => x.id === v) || {}).name || v; return; }
    if (k === 'vendorId') { r.Vendor = vname(state, v) || v; return; }
    if (k === 'vendorIds' && Array.isArray(v)) { r.Vendors = v.map((id: string) => vname(state, id) || id).join(', '); return; }
    if (/Email$/.test(k) && typeof v === 'string') { r[k.replace(/Email$/, '')] = staffName(state, v) || v; return; }
    if (Array.isArray(v)) { if (v.every((x: any) => typeof x !== 'object')) r[title(k)] = v.join(', '); return; }
    if (typeof v === 'object') return;
    r[title(k)] = v;
  });
  return Object.assign(r, extra || {});
}
export function arcSheets(state: any, c: any, R: any): [string, any[]][] {
  const sheets: [string, any[]][] = [];
  const f = clientFinance(state, c);
  sheets.push(['Summary', [
    { Field: 'Client', Value: c.name }, { Field: 'Phone', Value: c.phone || '' }, { Field: 'Email', Value: c.email || '' }, { Field: 'Site address', Value: c.address || '' },
    { Field: 'Scope', Value: c.scope || '' }, { Field: 'Status', Value: c.status || '' }, { Field: 'Contract value', Value: f.contract || 0 },
    { Field: 'Received from client', Value: moneySum(R.money.filter((m: any) => m.dir === 'in')) }, { Field: 'Paid to vendors & labour', Value: moneySum(R.money.filter((m: any) => m.dir === 'out')) },
    { Field: 'Balance due from client', Value: Math.max(0, (f.contract || 0) - clientReceived(state, c.id)) }, { Field: 'Archive made on', Value: fmtDay(getDateOffset(0)) },
  ]]);
  Object.entries(R.boqs).forEach(([id, boq]: [string, any]) => {
    ['A', 'B', 'C'].forEach(k => {
      const v = boq.versions && boq.versions[k]; if (!v) return;
      const rows: any[] = [];
      (v.rooms || []).forEach((rm: any) => (rm.items || []).forEach((it: any, i: number) => rows.push({ Room: rm.name, '#': i + 1, Description: it.desc || '', 'Labour only': it.labourOnly ? 'Yes' : '', Length: it.len || '', Height: it.ht || '', Qty: Number(it.qty) || 0, Unit: it.unit || '', Rate: Number(it.rate) || 0, Amount: Math.round((Number(it.qty) || 0) * (Number(it.rate) || 0) * 100) / 100 })));
      if (!rows.length) return;
      const sm = summary(v);
      rows.push({}, { Description: 'Sub-total', Amount: sm.subtotal }, { Description: 'Design fee', Amount: sm.designFee || 0 }, { Description: 'Execution fee', Amount: sm.execFee || 0 }, { Description: sm.discount > 0 ? `${sm.discountLabel}${v.discountShow === false ? ' (not shown on PDF)' : ''}` : 'Discount', Amount: -(sm.discount || 0) }, { Description: 'GST', Amount: (sm.cgst || 0) + (sm.sgst || 0) }, { Description: 'Grand total', Amount: sm.grandTotal });
      sheets.push([`${id === c.finalBoqId && id !== c.id ? 'Final ' : ''}Estimate ${k}${boq.approvedVersion === k ? ' (approved)' : ''}`.slice(0, 31), rows]);
    });
  });
  sheets.push(['Payments', R.money.slice().sort((a: any, b: any) => String(a.date).localeCompare(String(b.date))).map((m: any) => ({ Date: m.date, Direction: m.dir === 'in' ? 'Received' : 'Paid out', Amount: Number(m.amount) || 0, 'Paid to / from': m.dir === 'in' ? c.name : (vname(state, m.vendorId) || ''), For: m.dir === 'in' ? [m.kind, m.milestone].filter(Boolean).join(' · ') : (m.work || ''), Category: m.category || '', Mode: m.mode || '', Reference: m.ref || '', Note: m.note || '', Photos: (m.photos || []).length || '' }))]);
  const poRows: any[] = []; R.pos.forEach((p2: any) => { const t = poTotals(state, p2); (p2.items || []).forEach((it: any, i: number) => poRows.push({ 'PO No': p2.poNo, Date: p2.date, Vendor: vname(state, p2.vendorId) || '', Category: p2.category || '', Status: p2.status || '', '#': i + 1, Item: it.name, Description: it.desc || '', Qty: Number(it.qty) || 0, Unit: it.unit || '', Rate: Number(it.rate) || 0, Amount: (Number(it.qty) || 0) * (Number(it.rate) || 0), 'PO total (incl. GST)': i === 0 ? t.total : '', Paid: i === 0 ? t.paid : '' })); });
  sheets.push(['Purchase orders', poRows]);
  sheets.push(['GST bills', R.invoices.map((x: any) => arcFlat(state, x))]);
  const sbRows: any[] = []; R.siteBills.forEach((b: any) => { const t = sbTotals(state, b); (b.items || []).forEach((it: any, i: number) => sbRows.push({ 'Bill No': b.billNo, Date: b.date, Title: b.title || '', Vendor: vname(state, b.vendorId) || '', '#': i + 1, Work: it.desc || '', Room: it.room || '', Qty: sbQty(it), Unit: it.unit || '', 'Labour rate': Number(it.labourRate) || 0, 'Client rate': Number(it.clientRate) || 0, 'Labour total': i === 0 ? t.labour : '', 'Client total': i === 0 ? t.client : '' })); });
  sheets.push(['Site bills', sbRows]);
  if (furnitureFor(c).length) sheets.push(['Furniture', furnitureSheet(c)]);
  sheets.push(['Selections', R.selections.map((x: any) => arcFlat(state, x))]);
  sheets.push(['Timeline', (c.timeline || []).map((x: any) => arcFlat(state, x))]);
  sheets.push(['Tasks', R.tasks.map((x: any) => arcFlat(state, x))]);
  sheets.push(['Site notes', (c.notes || []).map((x: any) => arcFlat(state, x))]);
  sheets.push(['Links', (c.links || []).map((x: any) => arcFlat(state, x))]);
  if ((c.linkSets || []).length) sheets.push(['Link bundles', c.linkSets.map((ls: any) => ({ Bundle: ls.name, Links: (ls.linkIds || []).map((id: string) => { const l = (c.links || []).find((x: any) => x.id === id); return l ? `${l.label} — ${l.url}` : ''; }).filter(Boolean).join('\n') }))]);
  if ((c.checklist || []).length) sheets.push(['Checklist', c.checklist.map((x: any) => arcFlat(state, x))]);
  if ((c.siteVendors || []).length) sheets.push(['Vendors on site', c.siteVendors.map((x: any) => arcFlat(state, x))]);
  if (R.vendors.length) sheets.push(['Vendors', R.vendors.map((x: any) => arcFlat(state, x))]);
  return sheets.filter(([, rows]) => rows && rows.length);
}
export function projectSummarySpec(state: any, c: any): Spec {
  const cols = (labels: string[], ws: number[]) => labels.map((l, i) => ({ label: l, w: ws[i] }));
  const blocks: any[] = [];
  const tl = c.timeline || [];
  if (tl.length) { blocks.push({ type: 'heading', text: 'Timeline' }); blocks.push({ type: 'table', cols: cols(['Phase', 'Start', 'End', 'Status'], [86, 32, 32, 36]), rows: tl.map((ph: any) => ({ cells: [{ main: ph.name, sub: ph.note || '' }, fmtDay(ph.start), fmtDay(ph.end), ph.status || 'Not started'] })) }); }
  const tasks = (state.tasks || []).filter((t: any) => t.clientId === c.id);
  if (tasks.length) { blocks.push({ type: 'heading', text: 'Tasks' }); blocks.push({ type: 'table', cols: cols(['Task', 'Assigned to', 'Due', 'Done'], [92, 44, 30, 20]), rows: tasks.map((t: any) => ({ cells: [t.title, staffName(state, t.assigneeEmail) || t.assigneeEmail || '', fmtDay(t.dueDate), t.done ? 'Yes' : 'No'] })) }); }
  const notes = c.notes || [];
  if (notes.length) { blocks.push({ type: 'heading', text: 'Site notes' }); blocks.push({ type: 'table', cols: cols(['Date', 'Type', 'Note'], [28, 30, 128]), rows: notes.map((n: any) => ({ cells: [fmtDay(n.date), n.type || '', n.text || ''] })) }); }
  const ck = c.checklist || [];
  if (ck.length) { blocks.push({ type: 'heading', text: 'Quality checklist' }); blocks.push({ type: 'table', cols: cols(['Stage', 'Check', 'Done'], [40, 126, 20]), rows: ck.map((x: any) => ({ cells: [x.stage || '', x.text || '', x.done ? 'Yes' : 'No'] })) }); }
  const links = c.links || [];
  if (links.length || c.driveUrl) { blocks.push({ type: 'heading', text: 'Files & links' }); blocks.push({ type: 'table', cols: cols(['Name', 'Link'], [60, 126]), rows: (c.driveUrl ? [{ label: 'Drive folder', url: c.driveUrl }] : []).concat(links).map((l: any) => ({ cells: [l.label || '', l.url || ''] })) }); }
  if (!blocks.length) blocks.push({ type: 'text', text: 'No timeline, tasks, notes or links were recorded for this project.' });
  return { title: 'PROJECT SUMMARY', docTitle: `Project summary — ${c.name}`, filename: `Project_Summary_${arcSafe(c.name)}.html`,
    info: { leftLabel: 'Client', leftName: c.name, leftSub: [c.address, c.phone].filter(Boolean).join(' · '), rightLabel: 'Project', rightLines: [c.scope || '', `Status: ${c.status || ''}`, `Date: ${fmtDay(getDateOffset(0))}`].filter(Boolean) },
    blocks };
}

export const ARCHIVE_STEPS = ['Estimates', 'Purchase orders', 'GST & site bills', 'Payments, selections & summary', 'Excel workbook & photos', 'Master file & ZIP'];
export type ArcProgress = (step: number, note: string, pct: number) => void;
const hasItems = (v: any) => v && (v.rooms || []).some((r: any) => (r.items || []).length);
let busy = false;
/** Make the ZIP and hand it over. `perms.canSeeMoney` decides rates on the selections PDF, as in the studio app. */
export async function buildProjectArchive(clientId: string, perms: any, progress: ArcProgress): Promise<boolean> {
  if (busy) return false; busy = true;
  const state = readStudio();
  const c = (state.clients || []).find((x: any) => x.id === clientId);
  try {
    if (!c) return false;
    progress(0, 'Loading…', 2);
    const R = arcRecords(state, c);
    if (!(await loadJsZip())) { deliverAnyFile(new Blob([JSON.stringify(R)], { type: 'application/json' }), `${arcSafe(c.name)}_MASTER.idsproject.json`); toast('No internet for the ZIP tool — downloaded the master file only'); return false; }
    const zip = new (window as any).JSZip();
    const root = zip.folder(`${arcSafe(c.name)}_Project_Archive_${getDateOffset(0)}`);
    const missed: string[] = [];
    const pdfs: { step: number; path: string; spec: () => Spec }[] = [];
    Object.entries(R.boqs).forEach(([id, b]: [string, any]) => {
      const label = id === c.finalBoqId && id !== c.id ? 'Final_Estimate' : 'Estimate';
      const filled = ['A', 'B', 'C'].filter(k => hasItems(b.versions && b.versions[k]));
      filled.forEach(k => pdfs.push({ step: 0, path: `01_Estimates/${label}_Option_${k}${b.approvedVersion === k ? '_APPROVED' : ''}.pdf`, spec: () => estimateSpec(state, id, { ...b, activeVersion: k }) }));
      if (filled.length > 1) pdfs.push({ step: 0, path: `01_Estimates/${label}_3_Option_Comparison.pdf`, spec: () => comparisonSpec(state, id, b) });
    });
    R.pos.forEach((p2: any) => pdfs.push({ step: 1, path: `02_Purchase_Orders/${arcSafe(p2.poNo)}_${arcSafe(vname(state, p2.vendorId) || 'Vendor')}.pdf`, spec: () => poSpec(state, p2) }));
    R.invoices.forEach((inv: any) => pdfs.push({ step: 2, path: `03_GST_Bills/${arcSafe(inv.invoiceNo)}.pdf`, spec: () => invoiceSpec(state, inv) }));
    R.siteBills.forEach((b: any) => (['client', 'labour'] as const).forEach(side => pdfs.push({ step: 2, path: `04_Site_Bills/${arcSafe(b.billNo)}_${side === 'client' ? 'Client' : 'Labour'}.pdf`, spec: () => siteBillSpec(state, b, side) })));
    if (R.money.length) pdfs.push({ step: 3, path: `05_Payments/Payment_Statement_${arcSafe(c.name)}.pdf`, spec: () => paymentStatementSpec(state, R.money, { client: c }, periodText(R.money, 'All payments')) });
    if (furnitureFor(c).length) pdfs.push({step:3,path:'06_Selections/Furniture_'+arcSafe(c.name)+'.pdf',spec:()=>furnitureSpec(c)});
    if (R.selections.length) pdfs.push({ step: 3, path: `06_Selections/Selections_${arcSafe(c.name)}.pdf`, spec: () => selectionSpec(state, c, { cat: '', status: '', q: '' }, Boolean(perms.canSeeMoney) && state.selShowRates !== false) });
    pdfs.push({ step: 3, path: `07_Timeline_Tasks_Notes_Links/Project_Summary_${arcSafe(c.name)}.pdf`, spec: () => projectSummarySpec(state, c) });
    for (let i = 0; i < pdfs.length; i++) {
      const d = pdfs[i];
      progress(d.step, `PDF ${i + 1} of ${pdfs.length}: ${d.path.split('/').pop()}`, 4 + 70 * i / pdfs.length);
      let blob: Blob | null = null; try { blob = await specPdf(state, d.spec()); } catch (err) { console.error(err); }
      if (blob) root.file(d.path, blob); else missed.push(d.path);
    }
    // Excel workbook (or CSV files if the Excel tool cannot load)
    progress(4, 'Making the Excel workbook…', 78);
    const sheets = arcSheets(state, c, R);
    if (await loadXlsxLib()) {
      const XLSX = (window as any).XLSX; const wb = XLSX.utils.book_new(); const used = new Set<string>();
      sheets.forEach(([name, rows]) => { let n = name.replace(/[\\/?*[\]:]/g, '-').slice(0, 31); while (used.has(n)) n = n.slice(0, 28) + '_' + used.size; used.add(n); const ws = XLSX.utils.json_to_sheet(rows); const keys = Object.keys(rows.reduce((a, r) => Object.assign(a, r), {})); ws['!cols'] = keys.map(k => ({ wch: Math.min(60, Math.max(10, k.length + 2, ...rows.map(r => String(r[k] == null ? '' : r[k]).length + 1))) })); XLSX.utils.book_append_sheet(wb, ws, n); });
      root.file(`${arcSafe(c.name)}_Project_Workbook.xlsx`, XLSX.write(wb, { bookType: 'xlsx', type: 'array' }));
    } else {
      const csv = (rows: any[]) => { const keys = Object.keys(rows.reduce((a, r) => Object.assign(a, r), {})); const q = (v: any) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`; return '﻿' + [keys.map(q).join(','), ...rows.map(r => keys.map(k => q(r[k])).join(','))].join('\r\n'); };
      sheets.forEach(([name, rows]) => root.file(`Excel_CSV/${arcSafe(name)}.csv`, csv(rows)));
      missed.push('Excel workbook (made CSV files instead — no internet for the Excel tool)');
    }
    // photos
    progress(4, 'Adding photos…', 86);
    const addPhoto = (folder: string, name: string, url: any) => { const m = String(url || '').match(/^data:image\/(\w+);base64,(.+)$/); if (!m) return; root.file(`08_Photos/${folder}/${arcSafe(name)}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`, m[2], { base64: true }); };
    furnitureFor(c).forEach((x,i)=>{
      addPhoto('Furniture',(i+1)+'_Piece_'+x.name,sampleUrl(x.photo));
      x.laminates.forEach((l,j)=>addPhoto('Furniture',(i+1)+'_'+(j+1)+'_'+x.name+'_'+l.surface,l.photo));
    });
    R.selections.forEach((x: any, i: number) => addPhoto('Selections', `${i + 1}_${x.category || ''}_${x.name || ''}`, x.photo));
    R.pos.forEach((p2: any) => (p2.items || []).forEach((it: any, i: number) => addPhoto('Purchase_orders', `${p2.poNo}_${i + 1}_${it.name || ''}`, it.photo)));
    R.siteBills.forEach((b: any) => (b.items || []).forEach((it: any, i: number) => (it.photos || []).forEach((ph: any, j: number) => addPhoto('Site_bills', `${b.billNo}_${i + 1}_${j + 1}_${it.desc || ''}`, ph))));
    R.money.forEach((m: any) => (m.photos || []).forEach((ph: any, j: number) => addPhoto('Payment_receipts', `${m.date}_${m.dir === 'in' ? 'received' : 'paid'}_${m.amount}_${j + 1}`, ph)));
    // master file + read-me
    progress(5, 'Packing the ZIP…', 92);
    root.file(`${arcSafe(c.name)}_MASTER.idsproject.json`, JSON.stringify(R));
    const fin = clientFinance(state, c);
    root.file('00_READ_ME.txt', [
      `${(state.studioProfile || {}).name || 'Studio'} — project archive`, `Client: ${c.name}`, `Site: ${c.address || ''}`, `Made on: ${fmtDay(getDateOffset(0))}`, '',
      'What is inside:', '  01_Estimates — every option as PDF (and the 3-option comparison)', '  02_Purchase_Orders — one PDF per PO', '  03_GST_Bills, 04_Site_Bills — bills as PDF',
      '  05_Payments — payment statement (money in & out)', '  06_Selections — selections with photos', '  07_Timeline_Tasks_Notes_Links — project summary PDF', '  08_Photos — all photos',
      `  ${arcSafe(c.name)}_Project_Workbook.xlsx — everything in Excel, one sheet each`, '',
      `MASTER FILE: ${arcSafe(c.name)}_MASTER.idsproject.json`, '  Open the app → Onboarded Clients → "Import project" and choose this file.', '  The whole project comes back — estimates, payments, POs, bills, selections, timeline, tasks, notes and links — ready to use and edit.', '',
      `Contract value: ${formatINR(fin.contract || 0)}   Received: ${formatINR(clientReceived(state, c.id))}`,
      missed.length ? `\nNot included: ${missed.join('; ')}` : '',
    ].join('\r\n'));
    const blob: Blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } }, (meta: any) => progress(5, 'Packing the ZIP…', 92 + meta.percent * 0.08));
    progress(6, missed.length ? `Done. Not included: ${missed.join(', ')}` : 'Done.', 100);
    deliverAnyFile(blob, `${arcSafe(c.name)}_Project_Archive_${getDateOffset(0)}.zip`);
    startKeepTimer(c.id);
    const after = (readStudio().clients || []).find((x: any) => x.id === c.id) || {};
    toast(`Project archive ready · ${(blob.size / 1048576).toFixed(1)} MB${missed.length ? ` · ${missed.length} item${missed.length === 1 ? '' : 's'} skipped` : ''}${after.removeOn ? ` · stays in the app until ${fmtDay(after.removeOn)}` : ''}`);
    return true;
  } catch (err: any) {
    console.error(err); toast('Could not make the archive: ' + (err.message || err)); return false;
  } finally { busy = false; }
}

/** Bring a project back from its master file (.idsproject.json). Returns the client id, or '' if nothing changed. */
export async function importProjectFile(file: File, ask: (q: string, ok: string, danger: boolean) => boolean | Promise<boolean>): Promise<string> {
  let d: any; try { d = JSON.parse(await file.text()); } catch { toast('That file is not a project master file'); return ''; }
  if (!d || d.format !== 'ids-project' || !d.client || !d.client.id) { toast('That file is not a project master file (.idsproject.json)'); return ''; }
  const state = readStudio();
  const cid = d.client.id; const exists = (state.clients || []).some((x: any) => x.id === cid);
  const counts = ([[Object.keys(d.boqs || {}).length, 'estimate'], [(d.money || []).length, 'payment'], [(d.pos || []).length, 'PO'], [(d.invoices || []).length + (d.siteBills || []).length, 'bill'], [(d.selections || []).length, 'selection'], [(d.tasks || []).length, 'task']] as [number, string][]).filter(([n]) => n).map(([n, w]) => `${n} ${w}${n === 1 ? '' : 's'}`).join(', ');
  const when = d.exportedAt ? fmtDay(String(d.exportedAt).slice(0, 10)) : '';
  if (!await ask(exists ? `Replace “${d.client.name}” with the copy from ${when}?\n\nThe project in the app is replaced by the one in the file (${counts}).` : `Bring back “${d.client.name}”?\n\nFrom the archive of ${when}: ${counts || 'project details'}, plus timeline, notes and links.`, exists ? 'Replace project' : 'Import project', exists)) return '';
  const before = JSON.parse(JSON.stringify(state));
  const ok = saveStudio(s => {
    ['invoices', 'money', 'selections', 'pos', 'siteBills', 'tasks', 'posts'].forEach(k => {
      const list = Array.isArray(d[k]) ? d[k] : []; const ids = new Set(list.map((x: any) => x.id));
      if (!Array.isArray(s[k])) s[k] = [];
      s[k] = s[k].filter((x: any) => !ids.has(x.id) && x.clientId !== cid).concat(list);
    });
    (d.leads || []).forEach((l: any) => { if (!Array.isArray(s.leads)) s.leads = []; const i = s.leads.findIndex((x: any) => x.id === l.id); if (i >= 0) s.leads[i] = l; else s.leads.push(l); });
    (d.vendors || []).forEach((v: any) => { if (!Array.isArray(s.vendors)) s.vendors = []; if (!s.vendors.some((x: any) => x.id === v.id)) s.vendors.push(v); });
    s.boqs = s.boqs || {}; Object.assign(s.boqs, d.boqs || {});
    if (d.client.removeOn && !d.client.keepForever && d.client.removeOn <= addDays(getDateOffset(0), 0)) d.client.removeOn = addDays(getDateOffset(0), KEEP_DAYS);
    if (!Array.isArray(s.clients)) s.clients = [];
    const i = s.clients.findIndex((x: any) => x.id === cid); if (i >= 0) s.clients[i] = d.client; else s.clients.push(d.client);
    s.activeClientId = cid;
  });
  if (!ok) { toast('Could not save. Please try again.'); return ''; }
  toast(`${d.client.name} ${exists ? 'replaced from the archive' : 'imported'}`, { label: 'Undo', run: () => { saveStudio(s => { Object.keys(s).forEach(k => { delete s[k]; }); Object.assign(s, before); }); toast('Undone'); } });
  return cid;
}
