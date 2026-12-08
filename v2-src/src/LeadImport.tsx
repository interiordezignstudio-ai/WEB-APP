/* eslint-disable @typescript-eslint/no-explicit-any */
// Leads → Import: Excel / CSV file or a Google Sheet link, match the columns, preview, import. Same rules as the studio app.
import { useState } from 'react';
import Dialog from './ui/Dialog';
import { formatLakhs } from './lib/home';
import { toast } from './lib/save';
import { META_MAP_FIELDS, buildImportLeads, confirmImport, downloadLeadTemplate, existingBatchCount, newImportJob, parseSheetId, prepareImportSheet, readSheetLink, readSheetsFromFile, sheetLinkOn, type ImportJob } from './lib/leadimport';

export default function LeadImport({ state, staff, close, done }: { state: any; staff: any; close: () => void; done: (batch: string) => void }) {
  const [job, setJob] = useState<ImportJob | null>(null);
  const [loading, setLoading] = useState('');
  const [link, setLink] = useState('');
  const [, bump] = useState(0);
  const edit = (fn: (j: ImportJob) => void) => { if (!job) return; fn(job); bump(n => n + 1); };
  const team: any[] = state.staff || [];

  const readFile = async (file?: File | null) => {
    if (!file) return;
    setLoading(file.name);
    try {
      const j = newImportJob(state, staff, file.name, await readSheetsFromFile(file));
      if (!j.rows.length) throw new Error('No rows found in this file');
      setJob(j);
    } catch (e: any) { setJob(null); toast(e.message || 'Could not read this file'); }
    setLoading('');
  };
  const readLink = async () => {
    const id = parseSheetId(link);
    if (!id) { toast('Paste the full link of the Google Sheet'); return; }
    setLoading('the Google Sheet');
    try {
      const r = await readSheetLink(id);
      const j = newImportJob(state, staff, r.title, r.sheets);
      j.sheetId = id; j.keepLinked = true; j.isGoogleSheet = true;
      setJob(j);
    } catch (e: any) { toast(e.code === 403 || e.code === 404 ? 'Could not open that sheet — it must be in (or shared with) the studio Google account' : (e.message || 'Could not read the sheet')); }
    setLoading('');
  };
  const submit = () => {
    if (!job) return;
    if (!String(job.batch || '').trim()) { toast('Give this list a name so you can filter it later'); document.getElementById('imp-batch')?.focus(); return; }
    const r = confirmImport(staff, job);
    if (!r.msg) return;
    close(); toast(r.msg); done(r.batch);
  };

  if (!job) return (
    <Dialog title="Import leads" onClose={close} wide>
      <label className="imp-drop" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); readFile(e.dataTransfer.files && e.dataTransfer.files[0]); }}>
        <input type="file" hidden accept=".xlsx,.xls,.csv,.tsv,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={e => { readFile(e.target.files && e.target.files[0]); e.target.value = ''; }} />
        <span className="imp-icon" aria-hidden="true">⇪</span>
        <b>Choose an Excel or CSV file</b>
        <small>.xlsx, .xls or .csv · or drag &amp; drop it here</small>
      </label>
      <div className="imp-tpl">
        <p><b>First time?</b> Use our template — columns: Name, Mobile Number, Email, Area, Full Address, Property Type, Budget (Lakhs), Notes, Lead Date.</p>
        <button type="button" className="btn sm" onClick={async () => toast(await downloadLeadTemplate())}>Download Excel template</button>
      </div>
      <p className="mut sm">Got a Google Sheet? In Google Sheets choose <b>File → Download → Microsoft Excel (.xlsx)</b> and upload it here{sheetLinkOn() ? ', or paste its link below' : ''}.</p>
      {sheetLinkOn() && <div className="imp-link">
        <input className="inp" type="text" inputMode="url" autoCapitalize="off" spellCheck={false} placeholder="https://docs.google.com/spreadsheets/d/…" aria-label="Google Sheet link" value={link} onChange={e => setLink(e.target.value)} />
        <button type="button" className="btn sm" onClick={readLink}>Use Google Sheet</button>
      </div>}
      {loading && <p className="mut sm" role="status">Reading {loading}…</p>}
    </Dialog>
  );

  const res = buildImportLeads(state, staff, job);
  const sheetNames = Object.keys(job.sheets);
  const n = existingBatchCount(state, job.batch);
  const linked = Boolean(job.sheetId && job.keepLinked);
  return (
    <Dialog title="Import leads" onClose={close} wide>
      <div className="imp-file">
        <div><b>{job.fileName}</b><small>{job.rows.length} row{job.rows.length === 1 ? '' : 's'}{sheetNames.length > 1 ? ` · sheet “${job.sheet}”` : ''}</small></div>
        <button type="button" className="btn sm" onClick={() => setJob(null)}>Choose another file</button>
      </div>
      {sheetNames.length > 1 && <label className="fl wide"><small>Sheet / tab</small><select className="inp full" value={job.sheet} onChange={e => edit(j => prepareImportSheet(j, e.target.value))}>{sheetNames.map(s => <option key={s}>{s}</option>)}</select></label>}
      <h3 className="imp-h">Match the columns</h3>
      <div className="imp-map">
        {META_MAP_FIELDS.filter(([k]) => k !== 'id' && k !== 'created').map(([k, label]) => (
          <label key={k}><span>{label}</span><select className="inp" aria-label={'Column for ' + label} value={job.mapping[k] || ''} onChange={e => edit(j => { j.mapping[k] = e.target.value; })}><option value="">— not in this file —</option>{job.header.map((h, i) => <option key={i} value={h}>{h}</option>)}</select></label>
        ))}
      </div>
      <p className="mut sm">Any other columns are added to each lead's notes.</p>
      <div className="imp-grid">
        <label className="fl"><small>Source (shown on each lead)</small><input className="inp full" value={job.source} placeholder="e.g. Purchased – 99acres" onChange={e => edit(j => { j.source = e.target.value; })} /></label>
        <label className="fl"><small>List name * (use it to filter later)</small><input id="imp-batch" className="inp full" value={job.batch} placeholder="e.g. 99acres Nov 2026" required onChange={e => edit(j => { j.batch = e.target.value; })} />
          {!String(job.batch || '').trim() ? <em className="imp-warn">Give this list a name</em> : n ? <em>A list with this name already has {n} lead{n === 1 ? '' : 's'} — these will be added to it.</em> : null}</label>
        <label className="fl"><small>Assign to</small><select className="inp full" value={job.owner} onChange={e => edit(j => { j.owner = e.target.value; })}>{team.map(s => <option key={s.email} value={s.email}>{s.name}</option>)}</select></label>
        <label className="fl"><small>Follow-up date</small><input className="inp full" type="date" value={job.followup} onChange={e => edit(j => { j.followup = e.target.value; })} /></label>
      </div>
      {job.sheetId && <label className="chk-row"><input type="checkbox" checked={Boolean(job.keepLinked)} onChange={e => edit(j => { j.keepLinked = e.target.checked; })} /><span><b>Keep this sheet linked</b><small>New rows added to this sheet later come into Leads by themselves (checked every 2 minutes while the app is open), with this source and list name. Numbers already in Leads are skipped.</small></span></label>}
      <div className="imp-sum">
        <span className="tag ok">{res.leads.length} new lead{res.leads.length === 1 ? '' : 's'}</span>
        {res.dupes ? <span className="tag today">{res.dupes} already in Leads — skipped</span> : null}
        {res.empty ? <span className="tag">{res.empty} row{res.empty === 1 ? '' : 's'} without name or phone — skipped</span> : null}
      </div>
      {res.leads.length > 0 && <>
        <h3 className="imp-h">Preview</h3>
        <div className="imp-prev">{res.leads.slice(0, 5).map((l, i) => <div key={i}><b>{l.name}</b><span>{l.phone}</span><span>{l.location}</span><span>{l.budget ? formatLakhs(l.budget) : ''}</span></div>)}</div>
        {res.leads.length > 5 && <p className="mut sm">+ {res.leads.length - 5} more</p>}
      </>}
      <div className="dlg-acts"><button type="button" className="btn" onClick={close}>Cancel</button>
        <button type="button" className="btn pri" disabled={!res.leads.length && !linked} onClick={submit}>{linked ? (res.leads.length ? `Import ${res.leads.length} & keep linked` : 'Link this sheet') : `Import ${res.leads.length} lead${res.leads.length === 1 ? '' : 's'}`}</button></div>
    </Dialog>
  );
}
