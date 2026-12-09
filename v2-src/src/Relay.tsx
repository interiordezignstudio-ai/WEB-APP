import { useEffect, useState } from 'react';
import { toast } from './lib/save';
import { relayOn, relayPost, relayUrl } from './lib/cloud';
import { siteBase, ghRepo } from './lib/portfolio';
import { copyText } from './WaSend';

// The admin side of staff phones (as the studio app's renderRelaySettings). Kept per device, as before.
const RELAY_ADMIN_KEY = 'ids_relay_admin';
function relayAdmin(): any { try { return JSON.parse(localStorage.getItem(RELAY_ADMIN_KEY) || '{}') || {}; } catch { return {}; } }
function saveRelayAdmin(o: any) { try { localStorage.setItem(RELAY_ADMIN_KEY, JSON.stringify(o)); } catch { /* ignore */ } }
const relaySid = (url: string) => (String(url || '').match(/script\.google\.com\/macros\/s\/([A-Za-z0-9_-]{20,})\/exec/) || [])[1] || '';
const adminCall = (body: any) => { const a = relayAdmin(); return relayPost(relayUrl(relaySid(a.url)), Object.assign({ k: a.key }, body)); };
const fmt = (t: any) => t ? new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'not yet';

export function RelaySettings({ perms }: { perms: any }) {
  const [a, setA] = useState(relayAdmin);
  const [url, setUrl] = useState(a.url || '');
  const [keyIn, setKeyIn] = useState('');
  const [devices, setDevices] = useState<any[] | null>(null);
  const [code, setCode] = useState<{ name: string; code: string } | null>(null);
  const ready = Boolean(relaySid(a.url));
  const refresh = async () => { try { const r = await adminCall({ a: 'listDevices' }); setDevices(r.devices || []); } catch (err: any) { setDevices([]); toast(err.message); } };
  useEffect(() => {
    if (relayOn() || !perms.canManageTeam) return;
    const x = relayAdmin();
    if (!x.key) { x.key = [...crypto.getRandomValues(new Uint8Array(18))].map(b => b.toString(16).padStart(2, '0')).join(''); saveRelayAdmin(x); setA(x); }
  }, [perms.canManageTeam]);
  useEffect(() => { if (ready && !relayOn() && perms.canManageTeam) { setDevices(null); refresh(); } }, [a.url, a.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const copyScript = async () => {
    let txt = ''; try { const r = await fetch(siteBase() + 'sync/sync-helper.gs', { cache: 'no-store' }); if (r.ok) txt = await r.text(); } catch { /* ignore */ }
    if (!txt) { window.open('https://github.com/' + ghRepo().owner + '/' + ghRepo().repo + '/blob/main/sync/sync-helper.gs', '_blank', 'noopener'); toast('Opened the helper script — copy it from there and put your key in place of PASTE-YOUR-KEY'); return; }
    txt = txt.replace("const MASTER_KEY = 'PASTE-YOUR-KEY';", `const MASTER_KEY = '${relayAdmin().key}';`);
    await copyText(txt); toast('Helper script copied — your key is already in it');
  };
  const save = async () => {
    const u = url.trim();
    if (!relaySid(u)) { toast('That isn’t a Google Apps Script Web app URL — it looks like https://script.google.com/macros/s/…/exec'); return; }
    const x = relayAdmin(); x.url = u; saveRelayAdmin(x);
    try { const m = await adminCall({ a: 'meta' }); toast(m.exists ? 'Helper ready ✓ — now link your staff phones' : 'Helper works — but the studio data isn’t in Drive yet. Connect Google Drive above first.'); }
    catch (err: any) { x.url = ''; saveRelayAdmin(x); toast(err.message); }
    setA({ ...relayAdmin() });
  };
  const setKey = () => {
    const k = keyIn.trim();
    if (!/^[a-f0-9]{24,}$/.test(k)) { toast('Paste the key exactly as shown on the first admin device'); return; }
    const x = relayAdmin(); x.key = k; saveRelayAdmin(x); setA({ ...x }); setKeyIn(''); toast('Key saved');
  };
  const add = async () => {
    const name = (window.prompt('Whose phone is this? (e.g. Rohan – sales phone)') || '').trim(); if (!name) return;
    try { const r = await adminCall({ a: 'addDevice', name }); setCode({ name, code: `IDS-${relaySid(relayAdmin().url)}.${r.code}` }); refresh(); }
    catch (err: any) { toast(err.message); }
  };
  const wa = () => {
    if (!code) return;
    const msg = `Interior Dezign Studio OS — link code for ${code.name}\n\n1. Open ${siteBase()} on your phone and add it to the Home Screen\n2. Open it from the Home Screen and tap “Staff phone? Enter the link code”\n3. Paste this code:\n\n${code.code}\n\nThen sign in with your own username and password. Please don’t share this code.`;
    window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener');
  };
  const remove = async (d: any) => {
    if (!window.confirm(`Remove ${d.name}? That phone stops syncing at once, and the studio data is wiped from it the next time it opens.`)) return;
    try { const r = await adminCall({ a: 'removeDevice', id: d.id }); setDevices(r.devices || []); setCode(null); toast(`${d.name} removed`); }
    catch (err: any) { toast(err.message); }
  };
  return (
    <section className="card" id="relay-card"><h3>Staff phones — sync without your Google account</h3>
      {relayOn() ? <p className="mut sm">This device is a linked staff device — see the Google Drive card above.</p>
        : !perms.canManageTeam ? <p className="mut sm">Only an admin can set this up.</p> : <>
          <p className="mut sm">Staff phones sync the studio data through a small free helper on <b>your</b> studio Google account — they never sign in to Google, and you never share your Gmail. Each phone gets its own code; remove a phone here and its studio data is wiped the next time it opens.</p>
          {!ready && <ol className="es-steps">
            <li>Open <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com</a> with the <b>studio Google account</b> → a new project opens.</li>
            <li>Delete what’s there and paste the helper: <button type="button" className="btn sm" onClick={copyScript}>Copy helper script</button> <span className="mut">(your key is already in it)</span></li>
            <li><b>Deploy → New deployment</b> → type <b>Web app</b> → Execute as <b>Me</b>, Who has access <b>Anyone</b> → Deploy, and allow the permissions.</li>
            <li>Copy the <b>Web app URL</b> and paste it here:</li>
          </ol>}
          <div className="h-acts es-url">
            <input className="inp grow" aria-label="Staff phone helper URL" placeholder="https://script.google.com/macros/s/…/exec" value={url} onChange={e => setUrl(e.target.value)} />
            <button type="button" className={'btn sm' + (ready ? '' : ' pri')} onClick={save}>{ready ? 'Update' : 'Save & test'}</button>
          </div>
          <details className="cloud-adv"><summary>Helper key</summary>
            <p className="mut sm">Key: <span className="es-key">{a.key}</span> <button type="button" className="btn sm" onClick={async () => { await copyText(a.key || ''); toast('Copied'); }}>Copy</button> <button type="button" className="btn sm" onClick={copyScript}>Copy helper script</button></p>
            <p className="mut sm">Setting this up on another admin laptop? Paste the same Web app URL there and this key:</p>
            <div className="h-acts"><input className="inp grow" aria-label="Helper key" placeholder="paste key" value={keyIn} onChange={e => setKeyIn(e.target.value)} /><button type="button" className="btn sm" onClick={setKey}>Use this key</button></div>
          </details>
          {ready && <>
            <div className="h-acts"><button type="button" className="btn pri sm" onClick={add}>+ Link a staff phone</button><button type="button" className="btn sm" onClick={() => { setDevices(null); refresh(); }}>Refresh list</button></div>
            {code && <div className="es-box"><b>Link code for {code.name}</b> — enter it on their phone (open the app → “Staff phone? Enter the link code”). Shown once.
              <div className="es-key relay-code">{code.code}</div>
              <div className="h-acts"><button type="button" className="btn sm" onClick={async () => { await copyText(code.code); toast('Copied'); }}>Copy code</button><button type="button" className="btn sm" onClick={wa}>Send on WhatsApp</button></div></div>}
            <div className="relay-list">{devices === null ? <p className="mut sm">Loading linked phones…</p> : devices.length ? devices.map(d => (
              <div className="relay-row" key={d.id}><div><b>{d.name}</b><small>Linked {fmt(d.made)} · last sync {fmt(d.seen)}</small></div><button type="button" className="btn sm danger" onClick={() => remove(d)}>Remove</button></div>
            )) : <p className="mut sm">No staff phones linked yet.</p>}</div>
          </>}
        </>}
    </section>
  );
}
