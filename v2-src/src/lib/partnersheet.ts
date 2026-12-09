/* eslint-disable @typescript-eslint/no-explicit-any */
// Partner Google Sheet: one project's money in & out, kept up to date in a sheet shared with a partner
// (port of the studio app's psData / psPush / psCreate / psShare / psAutoPush).
import { saveStudio, SAVED_EVENT } from './save';
import { readStudio } from './studio';
import { cloudToken, ensureFolder, gApi, relayOn, tokenFresh } from './cloud';
import { moneyList, moneyTitle, partyName, vendorById } from './payments';

const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE = 'https://www.googleapis.com/drive/v3';
export const PS_TAB = 'Money in & out';
export const PS_SUM = 'Summary';
const PS_HEAD = ['Date', 'In / Out', 'Received from / Paid to', 'For', 'Category', 'Mode', 'Reference', 'Note', 'Received (₹)', 'Paid (₹)', 'Balance (₹)'];
export const psUrl = (ps: any) => ps && ps.id ? `https://docs.google.com/spreadsheets/d/${encodeURIComponent(ps.id)}/edit` : '';
// text a sheet would read as a formula (= + - @) is kept as plain text
const psTxt = (v: any) => { const t = String(v == null ? '' : v); return /^[=+\-@]/.test(t) ? "'" + t : t; };

export function psData(state: any, c: any) {
  const list = moneyList(state, { clientId: c.id }).slice().sort((a: any, b: any) => String(a.date).localeCompare(String(b.date)) || String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
  let bal = 0, tin = 0, tout = 0;
  const rows: any[] = list.map((m: any) => {
    const amt = Number(m.amount) || 0;
    if (m.dir === 'in') { bal += amt; tin += amt; } else { bal -= amt; tout += amt; }
    const v = m.dir === 'out' ? vendorById(state, m.vendorId) : null;
    return [m.date || '', m.dir === 'in' ? 'Received' : 'Paid', psTxt(partyName(state, m)), psTxt(moneyTitle(state, m)),
      psTxt(m.dir === 'in' ? '' : (m.category || (v && (v.trade || v.type)) || '')), psTxt(m.mode || ''), psTxt(m.ref || ''), psTxt(m.note || ''),
      m.dir === 'in' ? amt : '', m.dir === 'out' ? amt : '', bal];
  });
  rows.push([], ['', '', '', 'Total', '', '', '', '', tin, tout, tin - tout]);
  const sum: any[] = [
    ['Project', psTxt(c.name)],
    ['Site', psTxt(c.address || '')],
    ['Total received from client (₹)', tin],
    ['Total paid to vendors & labour (₹)', tout],
    ['Balance — received minus paid (₹)', tin - tout],
    ['Payments received / paid', `${list.filter((m: any) => m.dir === 'in').length} / ${list.filter((m: any) => m.dir !== 'in').length}`],
  ];
  return { rows, sum, hash: JSON.stringify([rows, sum]) };
}
export const psNeedsPush = (state: any, c: any) => { const ps = c.partnerSheet; return Boolean(ps && ps.id && !ps.gone && psData(state, c).hash !== ps.hash); };
const patchPs = (id: string, fn: (ps: any, c: any) => void | false) => saveStudio(d => { const c = (d.clients || []).find((x: any) => x.id === id); if (!c || !c.partnerSheet) return false; return fn(c.partnerSheet, c); });

const busy: Record<string, boolean> = {};
export async function psPush(clientId: string, interactive: boolean) {
  const state = readStudio(); const c = (state.clients || []).find((x: any) => x.id === clientId);
  const ps = c && c.partnerSheet; if (!ps || !ps.id) return false;
  if (busy[clientId]) return false;
  if (!interactive && !tokenFresh()) return false;
  busy[clientId] = true;
  try {
    if (interactive) await cloudToken(true);
    const d = psData(state, c);
    const stamp = new Date().toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    const sum = d.sum.concat([['Last updated', stamp], [], ['Updated automatically by ' + ((state.studioProfile || {}).name || 'the studio') + ' whenever a payment for this project is added, changed or deleted.'], ['Please add your own notes or expenses in a new tab — these two tabs are re-written on every update.']]);
    await gApi(`${SHEETS}/${encodeURIComponent(ps.id)}/values:batchClear`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ranges: [`'${PS_TAB}'!A:Z`, `'${PS_SUM}'!A:Z`] }) });
    await gApi(`${SHEETS}/${encodeURIComponent(ps.id)}/values:batchUpdate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data: [{ range: `'${PS_TAB}'!A1`, values: [PS_HEAD].concat(d.rows) }, { range: `'${PS_SUM}'!A1`, values: sum }] }) });
    patchPs(clientId, p => { p.hash = d.hash; p.pushedAt = new Date().toISOString(); p.err = ''; });
    return true;
  } catch (err: any) {
    const msg = err.code === 404 ? 'The sheet was deleted or moved out of reach — create a new one' : err.code === 401 ? 'Google sign-in expired — it renews by itself, or tap Update now' : (err.message || 'Could not update the sheet');
    patchPs(clientId, p => { if (p.err === msg && (err.code !== 404 || p.gone)) return false; if (err.code === 404) p.gone = true; p.err = msg; });
    if (interactive) throw new Error(msg);
    return false;
  } finally { busy[clientId] = false; }
}
export async function psCreate(clientId: string, me: any) {
  await cloudToken(true);
  const folderId = await ensureFolder();
  const state = readStudio(); const c = (state.clients || []).find((x: any) => x.id === clientId); if (!c) return '';
  const title = `${c.name} — project money (${(state.studioProfile || {}).name || 'Studio'})`;
  const makeSheet = (props: any) => gApi(SHEETS, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ properties: Object.assign({ title }, props), sheets: [{ properties: { sheetId: 1, title: PS_TAB, gridProperties: { frozenRowCount: 1 } } }, { properties: { sheetId: 2, title: PS_SUM } }] }) });
  let sheet: any;
  // day-month-year dates and Indian time; if Google turns those settings down, make the sheet without them
  try { sheet = await makeSheet({ locale: 'en_GB', timeZone: 'Asia/Kolkata' }); }
  catch (err: any) { if (err.code !== 400) throw err; sheet = await makeSheet({}); }
  const id = sheet.spreadsheetId;
  try {
    // Indian grouping: ₹1,70,628 and ₹12,34,567
    const money = { numberFormat: { type: 'NUMBER', pattern: '[>=10000000]"₹"##\\,##\\,##\\,##0;[>=100000]"₹"##\\,##\\,##0;"₹"##,##0' } };
    await gApi(`${SHEETS}/${encodeURIComponent(id)}:batchUpdate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requests: [
      { repeatCell: { range: { sheetId: 1, startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: true }, backgroundColor: { red: 0.97, green: 0.96, blue: 0.94 } } }, fields: 'userEnteredFormat(textFormat,backgroundColor)' } },
      { repeatCell: { range: { sheetId: 1, startColumnIndex: 8, endColumnIndex: 11 }, cell: { userEnteredFormat: money }, fields: 'userEnteredFormat.numberFormat' } },
      { repeatCell: { range: { sheetId: 1, startColumnIndex: 0, endColumnIndex: 1, startRowIndex: 1 }, cell: { userEnteredFormat: { numberFormat: { type: 'DATE', pattern: 'dd mmm yyyy' } } }, fields: 'userEnteredFormat.numberFormat' } },
      { repeatCell: { range: { sheetId: 2, startColumnIndex: 1, endColumnIndex: 2, startRowIndex: 2, endRowIndex: 5 }, cell: { userEnteredFormat: money }, fields: 'userEnteredFormat.numberFormat' } },
      { repeatCell: { range: { sheetId: 2, startColumnIndex: 0, endColumnIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: true } } }, fields: 'userEnteredFormat.textFormat' } },
      { updateDimensionProperties: { range: { sheetId: 1, dimension: 'COLUMNS', startIndex: 0, endIndex: 11 }, properties: { pixelSize: 130 }, fields: 'pixelSize' } },
      { updateDimensionProperties: { range: { sheetId: 1, dimension: 'COLUMNS', startIndex: 2, endIndex: 4 }, properties: { pixelSize: 200 }, fields: 'pixelSize' } },
      { updateDimensionProperties: { range: { sheetId: 2, dimension: 'COLUMNS', startIndex: 0, endIndex: 1 }, properties: { pixelSize: 270 }, fields: 'pixelSize' } },
    ] }) });
  } catch { /* the sheet works without the formatting */ }
  try { await gApi(`${DRIVE}/files/${encodeURIComponent(id)}?addParents=${folderId}&removeParents=root&fields=id`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' }); } catch { /* stays in My Drive — fine */ }
  saveStudio(d => { const x = (d.clients || []).find((y: any) => y.id === clientId); if (!x) return false; x.partnerSheet = { id, title, made: new Date().toISOString(), by: me.email, shared: [] }; });
  await psPush(clientId, true);
  return id;
}
export async function psShare(clientId: string, email: string, role: 'reader' | 'writer') {
  const c = (readStudio().clients || []).find((x: any) => x.id === clientId); const ps = c && c.partnerSheet; if (!ps || !ps.id) return;
  await cloudToken(true);
  await gApi(`${DRIVE}/files/${encodeURIComponent(ps.id)}/permissions?sendNotificationEmail=true&fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role, type: 'user', emailAddress: email }) });
  patchPs(clientId, p => { p.shared = (p.shared || []).filter((x: any) => x.email.toLowerCase() !== email.toLowerCase()).concat([{ email, role, at: new Date().toISOString() }]); });
}
export const psStop = (clientId: string) => saveStudio(d => { const c = (d.clients || []).find((x: any) => x.id === clientId); if (!c || !c.partnerSheet) return false; delete c.partnerSheet; });

// add / edit / delete a payment → the sheet follows a few seconds later (on a device signed in to Google)
async function psAutoPush() {
  if (relayOn()) return;
  const state = readStudio();
  const due = (state.clients || []).filter((c: any) => psNeedsPush(state, c));
  for (const c of due) { await psPush(c.id, false); }
}
let started = false, timer: number | undefined;
export function startPartnerSheets() {
  if (started) return; started = true;
  window.addEventListener(SAVED_EVENT, () => {
    try { if (!(readStudio().clients || []).some((c: any) => c.partnerSheet && c.partnerSheet.id)) return; } catch { return; }
    window.clearTimeout(timer); timer = window.setTimeout(() => { psAutoPush().catch(() => {}); }, 3500);
  });
  window.setInterval(() => { psAutoPush().catch(() => {}); }, 45000);
}
