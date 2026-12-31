/* eslint-disable @typescript-eslint/no-explicit-any */
// Sync & backup: "Meta (Facebook / Instagram) leads" and "Purchased lead sheets" — as in the studio app.
import { useState } from 'react';
import { toast } from './lib/save';
import { staffPerms } from './lib/access';
import { formatLakhs } from './lib/home';
import { askGoogle, googleToken, useCloud } from './lib/cloud';
import { META_MAP_FIELDS, sheetLinkOn } from './lib/leadimport';
import { type MetaInfo, type Pending, META_SHEET_TITLE, connectSheetLink, createMetaSheet, feedCheck, feedChecks, finishSheetSetup, loadSheetSetup, metaCheck, setFeedActive, sheetError, sheetPreview, stopMetaSheet, unlinkFeed } from './lib/leadsheets';
import { notifyNewLeads } from './lib/alerts';
import { readStudio } from './lib/studio';
import LeadImport from './LeadImport';
import { Icon } from './icons';

const time = (t: number) => new Date(t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
let lastMetaCheck = 0; let metaInfo: MetaInfo = null; // this device, this session (as the studio app)

export function MetaSheetCard({ state, staff }: { state: any; staff: any }) {
  useCloud();
  const [ps, setPs] = useState<Pending | null>(null);
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [, tick] = useState(0);
  const connected = sheetLinkOn();
  const count = (state.leads || []).filter((l: any) => l.source === 'Meta Ads').length;
  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } finally { setBusy(false); tick(n => n + 1); } };
  const check = (opts: any) => run(async () => {
    try {
      await askGoogle();
      const r = await metaCheck(staff, opts); lastMetaCheck = Date.now(); if (r.info) metaInfo = r.info;
      if (r.added.length && !opts.silent) notifyNewLeads(readStudio() || state, staff, r.added, 'meta');
      r.msgs.forEach(m => toast(m));
      if (opts.all && !r.added.length && !r.msgs.length) toast('No leads to add — every phone number in the sheet is already in Leads');
    } catch (err: any) { toast(err.message || 'Could not read the leads sheet'); }
  });

  let body: React.ReactNode;
  if (!connected) body = <p className="mut">Connect Google Drive first — Meta leads are read from a Google Sheet in the studio Google account.</p>;
  else if (ps) {
    const rows = Math.max(0, ps.rows.length - 1);
    const prev = sheetPreview(ps);
    const setMap = (k: string, v: string) => setPs({ ...ps, mapping: { ...ps.mapping, [k]: v } });
    body = (
      <div className="ls-setup">
        <b>{ps.title}</b><p className="mut">{rows} lead{rows === 1 ? '' : 's'} in this sheet</p>
        {ps.tabs.length > 1 && <label className="fl"><small>Tab with the leads</small><select className="inp full" value={ps.tab} onChange={e => run(async () => { try { setPs(await loadSheetSetup(state, ps.id, e.target.value, { ...ps, mapping: {} as any, tab: '' })); } catch (err: any) { toast(err.message || 'Could not read that tab'); } })}>{ps.tabs.map(t => <option key={t}>{t}</option>)}</select></label>}
        <p className="ls-lab">Match the columns</p>
        <div className="ls-map">{META_MAP_FIELDS.map(([k, label]) => (
          <label key={k}><span>{label}</span><select className="inp full" value={ps.mapping[k] || ''} onChange={e => setMap(k, e.target.value)}><option value="">— not in this sheet —</option>{ps.header.map(h => <option key={h} value={h}>{h}</option>)}</select></label>
        ))}</div>
        <p className="mut sm">Other columns (e.g. extra form questions) are added to the lead's notes.</p>
        {prev.length > 0 && <><p className="ls-lab">Preview</p><div className="ls-prev">{prev.map((r, i) => <div key={i}><b>{r.name || '—'}</b><span>{r.phone}</span><span>{r.city}</span><span>{r.budget ? formatLakhs(r.budget) : '—'}</span></div>)}</div></>}
        <p className="ls-lab">Which leads to bring in</p>
        <label className="chk-row"><input type="radio" name="ls-mode" checked={ps.mode !== 'all'} onChange={() => setPs({ ...ps, mode: 'new' })} /> Only new leads from now on</label>
        <label className="chk-row"><input type="radio" name="ls-mode" checked={ps.mode === 'all'} onChange={() => setPs({ ...ps, mode: 'all' })} /> Also the {rows} lead{rows === 1 ? '' : 's'} already in the sheet (numbers already in Leads are skipped)</label>
        <div className="bk-acts">
          <button type="button" className="btn pri" disabled={busy} onClick={() => run(async () => { try { const r = await finishSheetSetup(state, ps, staff); if (r.check) { lastMetaCheck = Date.now(); if (r.check.info) metaInfo = r.check.info; } if (r.msg !== 'Choose at least the Name or Phone column') setPs(null); toast(r.msg); } catch (err: any) { toast(err.message || 'Could not read the sheet'); } })}>Connect this sheet</button>
          <button type="button" className="btn" onClick={() => setPs(null)}>Cancel</button>
        </div>
      </div>
    );
  } else if (state.metaSheetId) {
    const tok = googleToken(); const needsPermission = state.metaSheetExternal && !(tok && tok.scopesOk);
    body = <>
      <div className="ls-row">
        <div className="rt"><b>{state.metaSheetTitle || META_SHEET_TITLE}{state.metaSheetTab ? <span className="mut"> · {state.metaSheetTab}</span> : null}</b>
          {metaInfo && <small>Budget: found for <b>{metaInfo.found} of {metaInfo.total}</b> leads in the sheet · {metaInfo.cols.length ? 'columns ' + metaInfo.cols.join(', ') : <b className="late">no budget column found — press Columns and choose them</b>}</small>}
          <small>{count} Meta lead{count === 1 ? '' : 's'} in the app{lastMetaCheck ? ` · last checked ${time(lastMetaCheck)}` : ''} · checked every 2 minutes while the app is open</small>
          <small><a href={`https://docs.google.com/spreadsheets/d/${encodeURIComponent(state.metaSheetId)}/edit`} target="_blank" rel="noopener">Open sheet ↗</a></small>
        </div>
      </div>
      <div className="bk-acts">
        <button type="button" className={'btn' + (needsPermission ? ' pri' : '')} disabled={busy} onClick={() => check({ manual: true })}>{needsPermission ? 'Allow & check' : 'Check now'}</button>
        {state.metaSheetExternal && <button type="button" className="btn" disabled={busy} onClick={() => run(async () => { try { await askGoogle(); const p = await loadSheetSetup(state, state.metaSheetId, state.metaSheetTab, null); setPs({ ...p, mode: 'new' }); } catch (err: any) { toast(err.message || 'Could not open the sheet'); } })}>Columns</button>}
        <button type="button" className="btn" disabled={busy} title="Bring in every lead in the sheet that is not in Leads yet" onClick={() => check({ manual: true, silent: true, all: true })}>Load old leads</button>
        <button type="button" className="btn" onClick={() => { if (window.confirm('Stop reading leads from this sheet? Leads already imported stay in the app.')) stopMetaSheet(); }}>Change sheet</button>
      </div>
      {needsPermission && <p className="note">Press <b>Allow &amp; check</b> once on this device to give read access to the sheet.</p>}
    </>;
  } else body = <>
    <b>Use your existing Meta leads sheet</b>
    <p className="mut">Paste the link of the Google Sheet where your Meta leads arrive. It must be in (or shared with) the studio Google account.</p>
    <div className="ls-link"><input className="inp full" value={link} onChange={e => setLink(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" spellCheck={false} autoCapitalize="off" inputMode="url" />
      <button type="button" className="btn pri" disabled={busy} onClick={() => run(async () => { try { const r = await connectSheetLink(state, link); if (typeof r === 'string') toast(r); else setPs(r); } catch (err: any) { toast(sheetError(err, 'Could not connect the sheet')); } })}>Connect sheet</button></div>
    <p className="mut sm">Google will ask once for permission to <em>see</em> your Google Sheets (read-only).</p>
    <div className="ls-row sep"><span className="rt mut">No sheet yet? Create one with the right columns and point Zapier / Make at it.</span>
      <button type="button" className="btn" disabled={busy} onClick={() => run(async () => { try { await createMetaSheet(); toast('Leads sheet created in your Drive'); } catch (err: any) { toast(err.message || 'Could not create the sheet'); } })}>Create a new sheet</button></div>
  </>;
  return <section className="card bk-card ls-card"><h3>Meta (Facebook / Instagram) leads</h3>{body}</section>;
}

export function FeedsCard({ state, staff }: { state: any; staff: any }) {
  useCloud();
  const canEdit = staffPerms(state, staff).canEditLeads;
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState('');
  const [, tick] = useState(0);
  const feeds: any[] = state.leadFeeds || [];
  const connected = sheetLinkOn();
  const ago = (t?: number) => { if (!t) return 'not checked yet on this device'; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'checked just now' : `checked ${m} min ago`; };
  const check = async (f: any) => {
    setBusy(f.id);
    try { await askGoogle(); const r = await feedCheck(staff, f.id); if (r.added.length) notifyNewLeads(readStudio() || state, staff, r.added, 'sheet'); if (r.msg) toast(r.msg); }
    catch (err: any) { const m = err.code === 403 || err.code === 404 ? 'Can’t open this sheet — it must be in (or shared with) the studio Google account' : (err.message || 'Could not read the sheet'); feedChecks[f.id] = { at: Date.now(), problem: m }; toast(m); }
    setBusy(''); tick(n => n + 1);
  };
  return (
    <section className="card bk-card ls-card"><h3>Purchased lead sheets</h3>
      <p className="mut">Link the Google Sheet where your purchased leads arrive (from 99acres, NoBroker, a lead seller…). New rows come into <b>Leads</b> by themselves, tagged with the seller’s name, and numbers already in Leads are skipped.</p>
      {!connected && <p className="note">Connect Google Drive first (above) — the sheet is read with the studio Google account.</p>}
      {feeds.map(f => {
        const n = (state.leads || []).filter((l: any) => l.feedId === f.id || (l.importBatch === f.batch && l.source === f.source)).length; const ck = feedChecks[f.id] || {} as any;
        return (
          <div className={'ls-feed' + (f.active === false ? ' paused' : '')} key={f.id}>
            <div className="rt"><b>{f.title}{f.tab ? <span className="mut"> · {f.tab}</span> : null}</b>
              <small>Source <b>{f.source}</b> · list <b>{f.batch}</b> · {n} lead{n === 1 ? '' : 's'} in the app · {f.active === false ? 'paused' : ago(ck.at)}</small>
              {ck.problem && <small className="late">{ck.problem}</small>}
              <small><a href={`https://docs.google.com/spreadsheets/d/${encodeURIComponent(f.sheetId)}/edit`} target="_blank" rel="noopener">Open sheet ↗</a></small></div>
            {canEdit && <span className="h-acts">
              {f.active === false ? <button type="button" className="btn sm" onClick={() => { setFeedActive(f.id, true); check(f); }}>Resume</button>
                : <><button type="button" className="btn sm" disabled={busy === f.id} onClick={() => check(f)}>Check now</button><button type="button" className="btn sm" onClick={() => { if (setFeedActive(f.id, false)) toast('Paused — no new rows will be brought in'); }}>Pause</button></>}
              <button type="button" className="btn sm danger" onClick={() => { if (window.confirm(`Unlink “${f.title}”? New rows won’t come in any more. Leads already imported stay in the app.`) && unlinkFeed(f.id)) toast('Sheet unlinked'); }}>Unlink</button>
            </span>}
          </div>
        );
      })}
      {canEdit && <div className="bk-acts"><button type="button" className={'btn' + (feeds.length ? '' : ' pri')} disabled={!connected} onClick={() => setAdding(true)}><Icon name="plus" size={16}/>Link a Google Sheet</button></div>}
      {adding && <LeadImport state={state} staff={staff} close={() => setAdding(false)} done={() => {}} />}
    </section>
  );
}
