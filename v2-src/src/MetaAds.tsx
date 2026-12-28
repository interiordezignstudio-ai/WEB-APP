/* eslint-disable @typescript-eslint/no-explicit-any */
// Sync & backup: "Meta Ads — direct connection". Facebook / Instagram lead-form leads straight into Leads.
// With the studio's helper set up, the helper collects leads 24/7; without it, this device reads them while open.
import { useEffect, useState } from 'react';
import { toast } from './lib/save';
import { staffPerms } from './lib/access';
import { notifyNewLeads } from './lib/alerts';
import { readStudio } from './lib/studio';
import { type MetaPage, checkMetaAds, connectMetaPage, connectMetaViaHelper, disconnectMetaAds, disconnectMetaHelper, helperMetaStatus, helperReady, metaAdsCfg, metaAdsNeedsLogin, metaLoginFull, pullHelperInbox, setMetaAdsCfg } from './lib/metaads';

const SITE = 'interiordezignstudio-ai.github.io';
const hhmm = (t?: number) => (t ? new Date(t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '');

export function MetaAdsCard({ state, staff }: { state: any; staff: any }) {
  const canEdit = staffPerms(state, staff).canEditLeads;
  const [, tick] = useState(0);
  const [appId, setAppId] = useState('');
  const [secret, setSecret] = useState('');
  const [login, setLogin] = useState<{ pages: MetaPage[]; userToken: string } | null>(null);
  const [pick, setPick] = useState('');
  const [mode, setMode] = useState<'new' | 'all'>('new');
  const [busy, setBusy] = useState(false);
  useEffect(() => { const on = () => tick(n => n + 1); window.addEventListener('ids-meta-ads', on); return () => window.removeEventListener('ids-meta-ads', on); }, []);
  // ask the helper whether it already collects leads (set up on another device, perhaps)
  useEffect(() => { if (helperReady() && canEdit) pullHelperInbox(staff, { manual: true }).catch(() => {}); }, [canEdit]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = metaAdsCfg();
  const hm = helperMetaStatus();
  const helper = helperReady();
  const count = (state.leads || []).filter((l: any) => l.source === 'Meta Ads').length;
  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (e: any) { toast(e.message || 'Something went wrong with Facebook'); } finally { setBusy(false); tick(n => n + 1); } };
  const signIn = () => run(async () => { const r = await metaLoginFull(c.appId as string); setLogin(r); setPick(c.pageId && r.pages.some(x => x.id === c.pageId) ? c.pageId : r.pages[0].id); });
  const show = (r: { added: any[]; msg: string }) => { if (r.added.length) notifyNewLeads(readStudio() || state, staff, r.added, 'meta'); if (r.msg) toast(r.msg); };
  const check = () => run(async () => show(await checkMetaAds(staff, { manual: true })));

  let body: React.ReactNode;
  if (!canEdit) body = <p className="mut">Only someone who can edit leads can set this up.</p>;
  else if (hm && hm.connected) body = (
    <>
      <div className="ls-row"><div className="rt"><b>Connected 24/7: {hm.pageName}</b>
        <small>{hm.merge ? 'Your helper adds new leads to Leads every 5 minutes — every device sees them, even when all the others are closed' : 'Your helper collects new leads every 5 minutes'}{hm.last ? ` · last collected ${hhmm(hm.last)}` : ''} · {count} Meta lead{count === 1 ? '' : 's'} in the app</small>
        {!hm.merge && <small className="late">Your helper is an older copy: new leads reach Leads only when a device that can open the helper is on. Update it once so leads come in with every device closed — in <b>Staff phones</b> below tap <b>Copy helper script</b>, paste it over the old one in script.google.com, then Deploy → Manage deployments → ✎ → Version: New version → Deploy.</small>}
        {hm.merge && (hm.mail
          ? (hm.mailError
            ? <small className="late">New-lead emails are not being sent ({hm.mailError}). Open your helper script, pick <b>testLeadEmail</b> at the top, press <b>Run</b> and allow it.</small>
            : <small>Each new lead is also emailed to your studio Gmail — turn on Gmail notifications on your phone and you hear about it at once, even with this app closed.</small>)
          : <small className="late">Get an email for each new lead, even with this app closed: in <b>Staff phones</b> below tap <b>Copy helper script</b>, paste it over the old one, then pick <b>testLeadEmail</b> at the top, press <b>Run</b> and allow, and deploy a new version.</small>)}
        {hm.error && <small className="late">Facebook said: {hm.error} — connect again below if this keeps showing.</small>}
      </div></div>
      <div className="bk-acts">
        <button type="button" className="btn" disabled={busy} onClick={() => run(async () => show(await pullHelperInbox(staff, { manual: true })))}>Check now</button>
        {c.appId && <button type="button" className="btn" disabled={busy} onClick={signIn}>Connect again</button>}
        <button type="button" className="btn danger" disabled={busy} onClick={() => { if (window.confirm('Stop collecting Meta leads? Leads already imported stay in the app.')) run(async () => { await disconnectMetaHelper(); toast('Meta leads stopped'); }); }}>Disconnect</button>
      </div>
      {login && pagePicker()}
    </>
  );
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
        <input className="inp" inputMode="numeric" aria-label="Meta App ID" placeholder="Meta App ID, e.g. 1234567890123456" value={appId} onChange={e => { const v = e.target.value; if (/script\.google|https?:/i.test(v)) { toast('That’s a web address — paste only the Meta App ID (numbers only, from developers.facebook.com → your app → App settings → Basic)'); setAppId(''); return; } setAppId(v.replace(/\D/g, '')); }} />
        <button type="button" className="btn pri" disabled={appId.length < 8} onClick={() => { setMetaAdsCfg({ appId }); toast('App ID saved — now connect your Facebook Page'); }}>Save App ID</button>
      </div>
    </>
  );
  else if (login && !c.pageId) body = pagePicker();
  else if (!c.pageId) body = (
    <>
      <p className="mut">App ID {c.appId} saved. Sign in with the Facebook account that manages the studio’s Page and allow access to its leads.</p>
      <label className="fl"><small>Login configuration ID (Facebook Login for Business → Configurations)</small>
        <input className="inp full" inputMode="numeric" aria-label="Login configuration ID" placeholder="e.g. 1234567890123456" value={c.configId || ''} onChange={e => setMetaAdsCfg({ configId: e.target.value.replace(/\D/g, '') })} /></label>
      {helper ? <>
        <p className="mut sm"><b>24/7:</b> your helper is set up, so it can collect leads even when every device is closed. Paste the <b>App Secret</b> (Meta app → App settings → Basic → App secret → Show). It goes once to your helper on your Google account and is not kept in the app.</p>
        <input className="inp full" type="password" autoComplete="off" aria-label="Meta App Secret" placeholder="App Secret (for 24/7 — leave empty to use this device only)" value={secret} onChange={e => setSecret(e.target.value.trim())} />
      </> : <p className="mut sm">Want leads collected 24/7, even when every device is closed? Set up the free helper in <b>Staff phones</b> below first.</p>}
      <div className="bk-acts">
        <button type="button" className="btn pri" disabled={busy} onClick={signIn}>Connect with Facebook</button>
        <button type="button" className="btn" onClick={() => setMetaAdsCfg(null)}>Change App ID</button>
      </div>
    </>
  );
  else {
    const relog = metaAdsNeedsLogin();
    body = (
      <>
        <div className="ls-row"><div className="rt"><b>Connected: {c.pageName}</b>
          <small>{count} Meta lead{count === 1 ? '' : 's'} in the app{c.lastAt ? ` · last checked ${hhmm(c.lastAt)}` : ''} · checked every 2 minutes while the app is open on this device</small>
          {relog && <small className="late">Facebook needs you to sign in again on this device before new leads can come in.</small>}
        </div></div>
        {helper && <div className="ma-247">
          <p className="mut sm"><b>Only this device brings in leads.</b> Switch to 24/7 so new leads reach every phone even when this device is off. Paste the <b>App Secret</b> (developers.facebook.com → your app → App settings → Basic → App secret → Show), then sign in to Facebook once.</p>
          <input className="inp full" type="password" autoComplete="off" aria-label="Meta App Secret" placeholder="App Secret" value={secret} onChange={e => setSecret(e.target.value.trim())} />
          <button type="button" className="btn pri" disabled={busy || secret.length < 10} onClick={signIn}>Switch to 24/7</button>
        </div>}
        {login && pagePicker()}
        <div className="bk-acts">
          {relog ? <button type="button" className="btn pri" disabled={busy} onClick={signIn}>Sign in to Facebook</button>
            : <button type="button" className="btn" disabled={busy} onClick={check}>Check now</button>}
          <button type="button" className="btn danger" onClick={() => { if (window.confirm('Stop bringing in Meta leads on this device? Leads already imported stay in the app.')) { disconnectMetaAds(); toast('Disconnected from Facebook'); } }}>Disconnect</button>
        </div>
      </>
    );
  }

  function pagePicker() {
    const pages = (login as { pages: MetaPage[]; userToken: string }).pages;
    const via = helper && Boolean(secret || (hm && hm.connected));
    return (
      <div className="ls-setup">
        <fieldset className="ls-pick"><legend>Which Page’s leads?</legend>
          {pages.map(p => <label key={p.id} className="ma-opt"><input type="radio" name="ma-page" checked={pick === p.id} onChange={() => setPick(p.id)} /> {p.name}</label>)}
        </fieldset>
        {helper && hm && hm.connected && !secret && <input className="inp full" type="password" autoComplete="off" aria-label="Meta App Secret" placeholder="App Secret (needed to connect again 24/7)" value={secret} onChange={e => setSecret(e.target.value.trim())} />}
        <fieldset className="ls-pick"><legend>Leads already there</legend>
          <label className="ma-opt"><input type="radio" name="ma-mode" checked={mode === 'new'} onChange={() => setMode('new')} /> Only new leads from now on</label>
          <label className="ma-opt"><input type="radio" name="ma-mode" checked={mode === 'all'} onChange={() => setMode('all')} /> Also bring in the last 90 days (phone numbers already in Leads are skipped)</label>
        </fieldset>
        <div className="bk-acts">
          <button type="button" className="btn pri" disabled={busy || (via && !secret)} onClick={() => run(async () => {
            const l = login as { pages: MetaPage[]; userToken: string };
            const page = l.pages.find(p => p.id === pick); if (!page) return;
            const r = via ? await connectMetaViaHelper(staff, c.appId as string, secret, l.userToken, page, mode) : await connectMetaPage(staff, page, mode);
            setLogin(null); setSecret('');
            if (r.added.length) notifyNewLeads(readStudio() || state, staff, r.added, 'meta');
            const n = r.added.length;
            toast(/Facebook said/.test(r.msg) ? r.msg : mode === 'all' ? (n ? `Connected — ${n} lead${n === 1 ? '' : 's'} imported (see Leads)` : 'Connected — no new leads to add') : `Connected to ${page.name}${via ? ' 24/7' : ''} — new Meta leads will appear in Leads`);
          })}>{via ? 'Connect 24/7' : 'Connect this Page'}</button>
          <button type="button" className="btn" onClick={() => setLogin(null)}>Cancel</button>
        </div>
      </div>
    );
  }
  return <section className="card bk-card ls-card" id="meta-ads-card"><h3>Meta Ads — direct connection</h3>{body}</section>;
}
