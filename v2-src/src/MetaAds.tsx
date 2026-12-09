/* eslint-disable @typescript-eslint/no-explicit-any */
// Sync & backup: "Meta Ads — direct connection". Facebook / Instagram lead-form leads straight into Leads.
import { useEffect, useState } from 'react';
import { toast } from './lib/save';
import { staffPerms } from './lib/access';
import { notifyNewLeads } from './lib/alerts';
import { readStudio } from './lib/studio';
import { type MetaPage, checkMetaAds, connectMetaPage, disconnectMetaAds, metaAdsCfg, metaAdsNeedsLogin, metaLogin, setMetaAdsCfg } from './lib/metaads';

const SITE = 'interiordezignstudio-ai.github.io';

export function MetaAdsCard({ state, staff }: { state: any; staff: any }) {
  const canEdit = staffPerms(state, staff).canEditLeads;
  const [, tick] = useState(0);
  const [appId, setAppId] = useState('');
  const [pages, setPages] = useState<MetaPage[] | null>(null);
  const [pick, setPick] = useState('');
  const [mode, setMode] = useState<'new' | 'all'>('new');
  const [busy, setBusy] = useState(false);
  useEffect(() => { const on = () => tick(n => n + 1); window.addEventListener('ids-meta-ads', on); return () => window.removeEventListener('ids-meta-ads', on); }, []);
  const c = metaAdsCfg();
  const count = (state.leads || []).filter((l: any) => l.source === 'Meta Ads').length;
  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (e: any) { toast(e.message || 'Something went wrong with Facebook'); } finally { setBusy(false); tick(n => n + 1); } };
  const signIn = () => run(async () => { const p = await metaLogin(c.appId as string); setPages(p); setPick(c.pageId && p.some(x => x.id === c.pageId) ? c.pageId : p[0].id); });
  const check = () => run(async () => {
    const r = await checkMetaAds(staff, { manual: true });
    if (r.added.length) notifyNewLeads(readStudio() || state, staff, r.added, 'meta');
    if (r.msg) toast(r.msg);
  });

  let body: React.ReactNode;
  if (!canEdit) body = <p className="mut">Only someone who can edit leads can set this up.</p>;
  else if (!c.appId) body = (
    <>
      <p className="mut">New leads from your Facebook and Instagram lead-form ads come straight into Leads — no Google Sheet, no Zapier.
        You need a free Meta app once (about 10 minutes):</p>
      <ol className="mut sm ma-steps">
        <li>Open <a href="https://developers.facebook.com/apps" target="_blank" rel="noreferrer">developers.facebook.com/apps</a>, log in with the Facebook account that manages the studio’s Page, and tap <b>Create app</b> (type: <b>Business</b>).</li>
        <li>Add the product <b>Facebook Login for Business</b> (or <b>Facebook Login</b>). Under its settings, add <code>https://{SITE}/</code> to <b>Allowed domains for the JavaScript SDK</b> and to <b>Valid OAuth redirect URIs</b>.</li>
        <li>In <b>App settings → Basic</b>, add <code>{SITE}</code> to <b>App domains</b> and save. Copy the <b>App ID</b> and paste it below.</li>
      </ol>
      <div className="ls-link">
        <input className="inp" inputMode="numeric" aria-label="Meta App ID" placeholder="Meta App ID, e.g. 1234567890123456" value={appId} onChange={e => setAppId(e.target.value.replace(/\D/g, ''))} />
        <button type="button" className="btn pri" disabled={appId.length < 8} onClick={() => { setMetaAdsCfg({ appId }); toast('App ID saved — now connect your Facebook Page'); }}>Save App ID</button>
      </div>
    </>
  );
  else if (pages) body = (
    <div className="ls-setup">
      <fieldset className="ls-pick"><legend>Which Page’s leads?</legend>
        {pages.map(p => <label key={p.id} className="ma-opt"><input type="radio" name="ma-page" checked={pick === p.id} onChange={() => setPick(p.id)} /> {p.name}</label>)}
      </fieldset>
      <fieldset className="ls-pick"><legend>Leads already there</legend>
        <label className="ma-opt"><input type="radio" name="ma-mode" checked={mode === 'new'} onChange={() => setMode('new')} /> Only new leads from now on</label>
        <label className="ma-opt"><input type="radio" name="ma-mode" checked={mode === 'all'} onChange={() => setMode('all')} /> Also bring in the last 90 days (phone numbers already in Leads are skipped)</label>
      </fieldset>
      <div className="bk-acts">
        <button type="button" className="btn pri" disabled={busy} onClick={() => run(async () => {
          const page = pages.find(p => p.id === pick); if (!page) return;
          const r = await connectMetaPage(staff, page, mode);
          setPages(null);
          if (r.added.length) notifyNewLeads(readStudio() || state, staff, r.added, 'meta');
          toast(mode === 'all' ? (r.added.length ? `Connected — ${r.added.length} lead${r.added.length === 1 ? '' : 's'} imported (see Leads)` : 'Connected — no new leads to add') : `Connected to ${page.name} — new Meta leads will appear in Leads`);
        })}>Connect this Page</button>
        <button type="button" className="btn" onClick={() => setPages(null)}>Cancel</button>
      </div>
    </div>
  );
  else if (!c.pageId) body = (
    <>
      <p className="mut">App ID {c.appId} saved. Sign in with the Facebook account that manages the studio’s Page and allow access to its leads.</p>
      <div className="bk-acts">
        <button type="button" className="btn pri" disabled={busy} onClick={signIn}>Connect with Facebook</button>
        <button type="button" className="btn" onClick={() => setMetaAdsCfg(null)}>Change App ID</button>
      </div>
    </>
  );
  else {
    const relog = metaAdsNeedsLogin();
    const last = c.lastAt ? new Date(c.lastAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
    body = (
      <>
        <div className="ls-row"><div className="rt"><b>Connected: {c.pageName}</b>
          <small>{count} Meta lead{count === 1 ? '' : 's'} in the app{last ? ` · last checked ${last}` : ''} · checked every 2 minutes while the app is open on this device</small>
          {relog && <small className="late">Facebook needs you to sign in again on this device before new leads can come in.</small>}
        </div></div>
        <div className="bk-acts">
          {relog ? <button type="button" className="btn pri" disabled={busy} onClick={signIn}>Sign in to Facebook</button>
            : <button type="button" className="btn" disabled={busy} onClick={check}>Check now</button>}
          <button type="button" className="btn danger" onClick={() => { if (window.confirm('Stop bringing in Meta leads on this device? Leads already imported stay in the app.')) { disconnectMetaAds(); toast('Disconnected from Facebook'); } }}>Disconnect</button>
        </div>
      </>
    );
  }
  return <section className="card bk-card ls-card" id="meta-ads-card"><h3>Meta Ads — direct connection</h3>{body}</section>;
}
