/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from 'react';
import { Field } from './QuickBoq';
import { toast } from './lib/save';
import { tierCfg } from './lib/portfolio';
import { tierPct } from './lib/catalog';
import { BACKUP_FOLDER_NAME, adminHere, lastDriveBackup, DRIVE_DATA_NAME, DRIVE_FOLDER_NAME, cloudCfg, connectDrive, disconnectDrive, askRelayCode, httpOk, patchCfg, relayOn, savedClientId, signedIn, syncNow, useCloud } from './lib/cloud';
import { IosRemSettings } from './Phone';
import { RelaySettings } from './Relay';
import { setCalendarAuto } from './lib/phone';
import { FeedsCard, MetaSheetCard } from './LeadSheets';
import { MetaAdsCard } from './MetaAds';
import { ProposalSettings } from './Proposal';
import TierSettings from './TierSettings';
import { ESignSettings } from './Mou';
import { staffPerms } from './lib/access';
import { pushInfo, pushOff, pushOn, pushTest, pushWhy } from './lib/push';
import { type AlertPrefs, alertPrefs, enableSystemNotifications, notifStatus, playChime, saveAlertPrefs, testAlert } from './lib/alerts';
import { BANK_FIELDS, DEFAULT_FOOTER, bannerView, brandView, downloadFullBackup, lastBackup, restoreFullBackup, removeBanner, restoreDefaultBanner, setBrand, setFooter, uploadBanner } from './lib/backup';

const BANK_INPUTS: [string, string, string][] = [['accName', 'Account name', 'e.g. Interior Dezign Studio'], ['bankName', 'Bank name', 'e.g. HDFC Bank'], ['accNo', 'Account number', 'e.g. 50200048192831'], ['ifsc', 'IFSC code', 'e.g. HDFC0000148'], ['branch', 'Branch', 'e.g. Baner, Pune'], ['upi', 'UPI ID', 'e.g. studio@hdfcbank']];
const SHOW_ON: [string, string, string][] = [['estimate', 'Estimates & 3-option comparison', 'estimates'], ['invoice', 'GST bills', 'GST bills'], ['sitebill', 'Site bills (client copy)', 'site bills']];
const STUDIO = '../';

export default function Backup({ state, staff }: { state: any; staff: any }) {
  const b = brandView(state);
  const ban = bannerView(state);
  const [last, setLast] = useState(lastBackup);
  const [, tick] = useState(0);
  const [tiers, setTiers] = useState(false);
  useEffect(() => { const on = (e: StorageEvent) => { if (e.key === null || /brand_banner/.test(e.key)) tick(n => n + 1); }; window.addEventListener('storage', on); return () => window.removeEventListener('storage', on); }, []);
  // typing saves after a short pause; leaving a changed field saves at once (as in the studio app)
  const timer = useRef<number | undefined>(undefined);
  const dirty = useRef(false);
  const type = (f: string) => (v: string) => { dirty.current = true; window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setBrand(f, v), 400); };
  const done = (f: string) => (v: string) => { window.clearTimeout(timer.current); if (!dirty.current) return; dirty.current = false; if (setBrand(f, v)) toast('Saved'); };
  const clear = (f: 'address' | 'gstin') => { if (setBrand(f, '')) toast(`${f === 'gstin' ? 'GSTIN' : 'Address'} removed from PDFs`); };
  const check = (f: string, on: boolean, msg: string) => { if (setBrand(f, on)) toast(msg); };

  return (
    <div className="wrap bkx">
      <div className="ph"><div><h1 className="ttl">Sync, backup &amp; branding</h1><p className="pmut">Your PDF banner, details and footer, and a full backup of this device.</p></div></div>

      <section className="card bk-card">
        <h3>Full backup</h3>
        <p className="mut">One file with everything saved on this device: leads, clients, estimates, bills, payments, vendors, tasks, team, catalog, banner and settings. Keep it somewhere safe, like your Drive or email. Passwords and sign-in keys are not included.</p>
        <div className="bk-acts">
          <button type="button" className="btn pri" onClick={() => { if (downloadFullBackup()) setLast(lastBackup()); }}>Download full backup</button>
          <label className="btn">Restore from backup…<input type="file" accept=".json,application/json" hidden onChange={e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) restoreFullBackup(f); }} /></label>
        </div>
        <p className="mut sm">{last ? 'Last full backup from this device: ' + new Date(last).toLocaleString('en-IN') : 'No full backup downloaded from this device yet.'}</p>
      </section>

      <DriveCard />
      {staffPerms(state,staff).canManageTeam && <ProposalSettings state={state}/>}

      <section className="card bk-card">
        <div className="bk-head">
          <div><h3>Studio banner on every estimate &amp; PDF</h3><p className="mut">Upload your letterhead once — it shows on every estimate, 3-option comparison and GST bill.</p></div>
          <div className="bk-acts">
            <label className="btn pri">Upload / replace banner<input type="file" accept="image/*" hidden onChange={e => { uploadBanner(e.target.files?.[0]); e.target.value = ''; }} /></label>
            {ban.url && <button type="button" className="btn" onClick={() => removeBanner(state)}>✕ Remove banner</button>}
          </div>
        </div>
        <div className="bk-banner">
          {ban.url ? <><img src={ban.url} alt="Brand banner" /><small className="mut">{ban.custom ? 'Your uploaded banner' : 'Interior Dezign Studio banner (built in)'}</small></>
            : <><span className="mut">Banner is switched off — estimates use the plain text header.</span><button type="button" className="btn sm" onClick={restoreDefaultBanner}>Use Interior Dezign Studio banner</button></>}
        </div>

        <h4>Details printed under the banner</h4>
        <p className="mut sm">Edit, remove or hide the address and GSTIN shown on every estimate, bill and PDF. Changes save automatically.</p>
        <div className="fgrid">
          <label className="fl wide"><small>Studio name</small><Field className="inp full" placeholder="e.g. Interior Dezign Studio" value={b.name} onValue={type('name')} onDone={done('name')} /></label>
          <div className="fl wide">
            <div className="bk-row"><label htmlFor="bk-address"><small className="mut">Address</small></label>
              <span className="bk-opts"><label className="chk"><input type="checkbox" checked={b.showAddress} onChange={e => check('showAddress', e.target.checked, `Address ${e.target.checked ? 'shown' : 'hidden'} on PDFs`)} /> Show on PDFs</label><button type="button" className="linkbtn" onClick={() => clear('address')}>Remove</button></span></div>
            <Field id="bk-address" className={'inp full' + (b.showAddress ? '' : ' dim')} placeholder="Studio address (leave empty to remove)" value={b.address} onValue={type('address')} onDone={done('address')} />
          </div>
          <div className="fl wide">
            <div className="bk-row"><label htmlFor="bk-gstin"><small className="mut">GSTIN</small></label>
              <span className="bk-opts"><label className="chk"><input type="checkbox" checked={b.showGstin} onChange={e => check('showGstin', e.target.checked, `GSTIN ${e.target.checked ? 'shown' : 'hidden'} on PDFs`)} /> Show on PDFs</label><button type="button" className="linkbtn" onClick={() => clear('gstin')}>Remove</button></span></div>
            <Field id="bk-gstin" className={'inp full up' + (b.showGstin ? '' : ' dim')} placeholder="e.g. 27ABCDE1234F1Z5 (leave empty to remove)" autoCapitalize="characters" spellCheck={false} value={b.gstin} onValue={type('gstin')} onDone={done('gstin')} />
          </div>
        </div>

        <h4>Bank details for payment</h4>
        <p className="mut sm">Printed in a box on your PDFs so clients know where to pay. Leave a field empty to skip it.</p>
        <div className="fgrid">
          {BANK_INPUTS.map(([k, l, ph]) => <label key={k} className="fl"><small>{l}</small><Field className={'inp full' + (k === 'ifsc' ? ' up' : '')} placeholder={ph} inputMode={k === 'accNo' ? 'numeric' : undefined} spellCheck={k === 'ifsc' || k === 'upi' ? false : undefined} value={b.bank[k]} onValue={type('bank.' + k)} onDone={done('bank.' + k)} /></label>)}
        </div>
        <div className="bk-show"><b>Show on:</b>{SHOW_ON.map(([k, l, t]) => <label key={k} className="chk"><input type="checkbox" checked={b.bankShow[k]} onChange={e => check('show.' + k, e.target.checked, `Bank details ${e.target.checked ? 'shown' : 'hidden'} on ${t}`)} /> {l}</label>)}</div>

        <div className="bk-foot">
          <label className="chk-row"><input type="checkbox" checked={b.footerOn} onChange={e => setFooter(e.target.checked)} /><b>Contact footer strip on every PDF page</b></label>
          <img src={DEFAULT_FOOTER} alt="Footer preview" style={{ opacity: b.footerOn ? 1 : 0.35 }} />
          <small className="mut">Email, phone and social links — printed at the bottom of every estimate, 3-option comparison and GST bill page.</small>
        </div>
      </section>

      <section className="card bk-card">
        <div className="bk-head">
          <div><h3>Estimate options A, B &amp; C</h3><p className="mut">Names, titles, scope, price step and default specifications &amp; terms for the three options.</p></div>
          <button type="button" className="btn pri" onClick={() => setTiers(true)}>Edit option settings</button>
        </div>
        <div className="bk-tiers">{['A', 'B', 'C'].map(k => { const t = tierCfg(state, k); return <div key={k}><small>Option {k} · {k === 'A' ? 'base rates' : '+' + tierPct(state, k) + '%'}</small><strong>{t.name}</strong><span title={t.title}>{t.title}</span></div>; })}</div>
      </section>

      {tiers && <TierSettings state={state} close={() => setTiers(false)} />}
      <MetaAdsCard state={state} staff={staff} />
      <MetaSheetCard state={state} staff={staff} />
      <FeedsCard state={state} staff={staff} />
      <AlertSettings name={staff.name || staff.email || ''} leads={staffPerms(state, staff).tabs.includes('leads')} />
      <ESignSettings state={state} perms={staffPerms(state, staff)} />
      <RelaySettings perms={staffPerms(state, staff)} />

      <IosRemSettings state={state} staff={staff} />
      <MotionSetting />
    </div>
  );
}

const STATUS_TEXT: Record<string, string> = { off: 'Not connected', signin: 'Google sign-in is renewing — it renews by itself the next time you tap anywhere in the app (or tap “Reconnect”). Your changes are kept and will sync.', pending: 'Saving…', syncing: 'Syncing…', offline: 'Offline — changes will sync when you are back online' };
function DriveCard() {
  const c = useCloud();
  const cfg = cloudCfg(); const relay = relayOn();
  const connected = Boolean(cfg.connected) && (relay || signedIn() || c.status === 'synced');
  const [cal, setCal] = useState(cfg.calendar === true);
  const [cid, setCid] = useState(savedClientId);
  const text = c.status === 'synced' ? `Up to date${c.lastSync ? ' · ' + new Date(c.lastSync).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : ''}` : c.status === 'error' ? `Problem: ${c.lastError}` : (STATUS_TEXT[c.status] || '');
  return (
    <section className="card bk-card">
      <h3>Google Drive sync</h3>
      {!httpOk() && <p className="mc-note">Google Drive sync works when the app is opened from its web address (your GitHub Pages link). Right now it is opened as a file, so data stays on this device only.</p>}
      <div className="bk-drive">
        <div>
          <div className="st"><span className="drive-chip-dot" data-state={c.status} aria-hidden="true" />Status: {cfg.connected && c.status === 'off' ? 'Connected — checking…' : text}</div>
          <p className="mut sm">{relay ? <>This device is linked to the studio{cfg.relay && cfg.relay.name ? <> as <b>{cfg.relay.name}</b></> : null} and syncs through the studio’s helper — no Google sign-in needed here.</>
            : cfg.fileId ? <>Data file: {DRIVE_FOLDER_NAME} / {DRIVE_DATA_NAME} · <a href={`https://drive.google.com/file/d/${encodeURIComponent(cfg.fileId)}/view`} target="_blank" rel="noopener">Open in Drive ↗</a></>
            : 'All studio data (leads, clients, estimates, bills, catalog, team) is saved to one file in your Google Drive, so every device of the studio sees the same data.'}</p>
        </div>
        <div className="bk-acts">
          {connected || relay ? <>
            <button type="button" className="btn sm" onClick={syncNow} disabled={c.status === 'syncing'}>Sync now</button>
            <button type="button" className="btn sm" onClick={disconnectDrive}>{relay ? 'Unlink' : 'Disconnect'}</button>
          </> : <button type="button" className="btn pri sm" onClick={connectDrive} disabled={!httpOk() || c.status === 'syncing'}>{cfg.connected ? 'Reconnect Google Drive' : 'Connect Google Drive'}</button>}
        </div>
      </div>
      {connected && !relay && adminHere() && <p className="mut sm">Weekly backup: every week an admin’s device also saves a dated copy of all studio data to {DRIVE_FOLDER_NAME} / {BACKUP_FOLDER_NAME}, and keeps the last 8. {lastDriveBackup() ? <>Latest: {new Date(lastDriveBackup()).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.</> : 'The first one is made at this device’s next sync.'}</p>}
      {connected && !relay && <label className="alert-opt"><input type="checkbox" checked={cal} onChange={async e => { const want = e.target.checked; setCal(want); const m = await setCalendarAuto(want); if (m) toast(m); setCal(cloudCfg().calendar === true); }} />
        <span><b>Add meetings to Google Calendar automatically</b><small>Site visits, office and online meetings go straight into the studio calendar (online ones get a Google Meet link). Google asks once for permission.</small></span></label>}
      {!relay && <details className="cloud-adv" open={!savedClientId()}>
        <summary>Google Client ID {savedClientId() ? '✓' : '(needed once)'}</summary>
        <div className="bk-acts"><input className="inp grow" aria-label="Google Client ID" value={cid} onChange={e => setCid(e.target.value)} placeholder="xxxxxxxx.apps.googleusercontent.com" spellCheck={false} autoCapitalize="off" />
          <button type="button" className="btn sm" onClick={() => {
            const v = cid.trim();
            if (v && !/\.apps\.googleusercontent\.com$/.test(v)) { toast('That does not look like a Google Client ID (…apps.googleusercontent.com)'); return; }
            patchCfg({ clientId: v }); setCid(savedClientId()); toast(v ? 'Client ID saved — now press Connect Google Drive' : 'Client ID removed');
          }}>Save</button></div>
        <p className="mut sm">Create it once in Google Cloud Console (see the setup guide in the GitHub repository).</p>
      </details>}
    </section>
  );
}

/** Alerts & notifications — kept on this device only, like the studio app. */
function AlertSettings({ name, leads }: { name: string; leads: boolean }) {
  const [pr, setPr] = useState<AlertPrefs>(alertPrefs);
  const [closed, setClosed] = useState(() => (pushInfo() ? 'on' : ''));
  const supported = 'Notification' in window;
  const granted = supported && Notification.permission === 'granted';
  const change = async (key: keyof AlertPrefs, on: boolean) => {
    const next = { ...alertPrefs() };
    if (key === 'system' && on) { const err = await enableSystemNotifications(); if (err) toast(err); next.system = !err; } else next[key] = on;
    saveAlertPrefs(next); setPr(next);
    if (key === 'sound' && next.sound) playChime();
    // new leads with the app closed: register this device with the helper (or stop)
    if (key === 'system' && leads) {
      if (next.system) { setClosed('…'); try { const r = await pushOn(name, { force: true }); setClosed(r ? pushWhy(r) : 'on'); } catch (e: any) { setClosed(e.message || 'Could not turn on'); } }
      else { await pushOff().catch(() => {}); setClosed(''); }
    }
  };
  const st = notifStatus();
  const opt = (key: keyof AlertPrefs, title: string, sub: string, checked: boolean, disabled = false) => (
    <label className="alert-opt"><input type="checkbox" checked={checked} disabled={disabled} onChange={e => change(key, e.target.checked)} /><span><b>{title}</b><small>{sub}</small></span></label>
  );
  return (
    <section className="card bk-card">
      <h3>Alerts &amp; notifications</h3>
      <p className="mut">Set on each phone, iPad and laptop separately.</p>
      {opt('popup', 'Pop-up in the app', 'Shows the new lead with Call & WhatsApp buttons', pr.popup)}
      {opt('sound', 'Sound', 'A short chime when a lead arrives', pr.sound)}
      {opt('system', 'Notifications on this device', 'Phone, iPad or laptop — new leads, follow-up calls, meetings and task reminders, even when you are in another app or tab', pr.system && granted, !supported)}
      {!(closed === 'on' && st.cls === 'ok') && <p className={'notif-st' + (st.cls ? ' ' + st.cls : '')}>{st.text}</p>}
      {leads && pr.system && granted && closed && <p className={'notif-st ' + (closed === 'on' ? 'ok' : closed === '…' ? '' : 'warn')}>{closed === 'on' ? 'On for this device. New Meta leads notify you even with the app closed. Follow-up, meeting and task reminders come while the app is open.' : closed === '…' ? 'Turning on notifications with the app closed…' : closed}</p>}
      <div className="bk-acts"><button type="button" className="btn" onClick={() => testAlert().then(m => { if (m) toast(m); })}>Send a test alert</button>
        {leads && pr.system && granted && closed === 'on' && <button type="button" className="btn" onClick={() => pushTest().then(m => toast(m || 'Sent — close the app and it still arrives'), (e: any) => toast(e.message || 'Could not send'))}>Test with the app closed</button>}</div>
    </section>
  );
}

/** "Reduce motion" on this device — the studio app's motion setting (ids_motion), kept when it says "reduced". */
function MotionSetting() {
  const [on, setOn] = useState(() => { try { return localStorage.getItem('ids_motion') === 'reduced'; } catch { return false; } });
  return (
    <section className="card bk-card"><h3>This device</h3>
      <label className="alert-opt"><input type="checkbox" checked={on} onChange={e => {
        const v = e.target.checked; setOn(v);
        try { if (v) localStorage.setItem('ids_motion', 'reduced'); else localStorage.setItem('ids_motion', 'cinematic'); } catch { /* ignore */ }
        if (v) document.documentElement.setAttribute('data-motion', 'reduced'); else document.documentElement.removeAttribute('data-motion');
        toast(v ? 'Motion reduced' : 'Animations on');
      }} /><span><b>Reduce motion</b><small>Turns off sliding and fading animations on this device. Phones set to reduce motion do this by themselves.</small></span></label>
    </section>
  );
}
