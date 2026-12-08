/* eslint-disable @typescript-eslint/no-explicit-any */
// MOU window, MOU format editor and online-signing setup — same as the studio app.
import { useEffect, useRef, useState } from 'react';
import Dialog from './ui/Dialog';
import DocPreview from './DocPreview';
import { copyText } from './WaSend';
import { waLink } from './lib/wa';
import { firstNameOf } from './lib/clients';
import { fmtDay } from './lib/site';
import { toast } from './lib/save';
import type { Spec } from './lib/docspec';
import {
  MOU_DEFAULT, MOU_FIELDS, MOU_LONG, mouTpl, mouKeys, mouLabel, mouAuto, mouValue, mouSpec, mouWaText,
  setMouField, resetMouFields, markMouMade, markMouSigned, saveMouFormat,
  ES, esReady, esScriptId, esLink, esSend, esCheck, esCancel, esChanged, esWhen, esSignedSpec, esEnsureKey, esSaveUrl, esHelperScript,
} from './lib/mou';

const openWa = (phone: string, text: string) => window.open(waLink(phone, text), '_blank', 'noopener');

/** The "MOU" button on a client's page (with a tick once signed). */
export function MouButton({ c, state, staff, perms, goBackup }: { c: any; state: any; staff: any; perms: any; goBackup: () => void }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="btn sm" title="MOU / agreement filled in with this client’s details" onClick={() => setOpen(true)}>MOU{c.mou && c.mou.signedAt ? ' ✓' : ''}</button>
    {open && <Mou state={state} staff={staff} perms={perms} clientId={c.id} close={() => setOpen(false)} goBackup={() => { setOpen(false); goBackup(); }} />}
  </>;
}

function Field({ state, c, k, canEdit }: { state: any; c: any; k: string; canEdit: boolean }) {
  const saved = mouValue(state, c, k);
  const [v, setV] = useState(saved);
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setV(saved); }, [saved]);
  const auto = mouAuto(state, c, k); const own = c.mou && c.mou.fields && c.mou.fields[k];
  const long = MOU_LONG.has(k);
  const props = { value: v, disabled: !canEdit, placeholder: auto || 'Type it here', onFocus: () => { focused.current = true; }, onBlur: () => { focused.current = false; },
    onChange: (e: any) => { setV(e.target.value); setMouField(state, c.id, k, e.target.value); } };
  return (
    <label className={'mou-f' + (v ? '' : ' missing') + (long ? ' long' : '')}>
      <span>{mouLabel(k)}{auto && own && own !== auto && <em> · changed for this client</em>}</span>
      {long ? <textarea className="inp ta full" rows={k === 'payment_schedule' ? 4 : 2} {...props} /> : <input className="inp full" {...props} />}
    </label>
  );
}

function ESignBox({ state, c, staff, perms, show, goBackup }: { state: any; c: any; staff: any; perms: any; show: (s: Spec) => void; goBackup: () => void }) {
  const e = c.mou && c.mou.esign;
  const [busy, setBusy] = useState(false);
  const [changed, setChanged] = useState(false);
  const pending = Boolean(e && e.id && !e.signed && !e.cancelled);
  const hash = e && e.hash;
  useEffect(() => { let live = true; if (pending) esChanged(state, c).then(x => { if (live) setChanged(x); }); return () => { live = false; }; }, [state, c, pending, hash]);
  useEffect(() => { if (pending) esCheck(state, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const send = async () => {
    setBusy(true);
    const r = await esSend(state, c, staff);
    setBusy(false);
    if (!r) return;
    if (c.phone) openWa(c.phone, r.msg);
    else { await copyText(r.link); toast('Signing link copied — the client has no phone number saved'); }
  };
  if (!esReady(state)) return (
    <div className="es-box"><h4>Sign online — no paper</h4><p className="mut">Send the client a link on WhatsApp; they read and sign on their phone. One-time setup takes about 5 minutes.</p>
      {perms.canManageTeam && <div className="h-acts"><button type="button" className="btn sm" onClick={goBackup}>Set up online signing</button></div>}</div>
  );
  if (e && e.signed) return (
    <div className="es-box"><h4>✅ Signed online</h4><div>by <b>{e.signed.name}</b> on {esWhen(e.signed.at)}</div><img className="es-sig" src={e.signed.sig} alt="Client signature" />
      <div className="h-acts"><button type="button" className="btn sm pri" onClick={() => show(esSignedSpec(state, c))}>Signed PDF</button></div></div>
  );
  const link = esLink(state, c);
  if (pending) return (
    <div className="es-box"><h4>⏳ Waiting for the client to sign</h4><p className="mut">Sent {esWhen(e.sentAt)}. The app checks every few minutes.</p>
      {changed && <p className="es-warn"><b>The MOU details changed after you sent it.</b> Send a new link so the client signs the latest version.</p>}
      <div className="es-link">{link}</div>
      <div className="h-acts">
        {c.phone && <button type="button" className="btn sm" onClick={() => openWa(c.phone, `Namaste ${firstNameOf(c.name || '')}, here is the link to sign your MOU:\n${link}`)}>WhatsApp link again</button>}
        <button type="button" className="btn sm" onClick={async () => { await copyText(link); toast('Signing link copied'); }}>Copy link</button>
        <button type="button" className="btn sm" onClick={() => esCheck(state, false)}>Check now</button>
        {changed && <button type="button" className="btn sm pri" disabled={busy} onClick={send}>{busy ? 'Creating link…' : 'Send new link'}</button>}
        <button type="button" className="btn sm danger" onClick={() => { if (confirm('Cancel this signing link? The client won’t be able to sign with it any more.')) esCancel(state, c); }}>Cancel link</button>
      </div></div>
  );
  return (
    <div className="es-box"><h4>Sign online — no paper</h4><p className="mut">The client gets a link on WhatsApp, reads the MOU on their phone, checks the last 4 digits of their mobile, ticks “I agree” and signs with a finger. You get the signed PDF here.</p>
      {perms.canEditClients && <div className="h-acts"><button type="button" className="btn sm pri" disabled={busy} onClick={send}>{busy ? 'Creating link…' : 'Send for online signing'}</button></div>}</div>
  );
}

export default function Mou({ state, staff, perms, clientId, close, goBackup }: { state: any; staff: any; perms: any; clientId: string; close: () => void; goBackup: () => void }) {
  const [spec, setSpec] = useState<Spec | null>(null);
  const [fmt, setFmt] = useState(false);
  const c = (state.clients || []).find((x: any) => x.id === clientId);
  if (!c) return null;
  if (spec) return <DocPreview state={state} spec={spec} close={() => { setSpec(null); close(); }} />;
  if (fmt) return <MouFormat state={state} close={() => setFmt(false)} />;
  const canEdit = Boolean(perms.canEditClients); const canFormat = Boolean(perms.canManageTeam || canEdit);
  const m = c.mou || {};
  const keys = mouKeys(mouTpl(state).body);
  const missing = keys.filter(k => !mouValue(state, c, k));
  return (
    <Dialog title={`MOU — ${c.name}`} onClose={close} wide>
      <div className="mou-status">
        <span>{m.signedAt ? <>✅ <b>Signed</b> on {fmtDay(m.signedAt)}</> : m.madeAt ? `📝 Made on ${fmtDay(m.madeAt.slice(0, 10))} · not signed yet` : '📝 Not made yet'}</span>
        {canEdit && (m.signedAt ? <button type="button" className="btn sm" onClick={() => markMouSigned(c.id, false)}>Mark not signed</button> : <button type="button" className="btn sm" onClick={() => markMouSigned(c.id, true)}>Mark as signed</button>)}
      </div>
      <ESignBox state={state} c={c} staff={staff} perms={perms} show={setSpec} goBackup={goBackup} />
      <p className="mut mou-help">These details go into the MOU. They are filled in from the client, the approved estimate and your studio profile — change any of them for this client only.{missing.length > 0 && <b className="mou-miss"> {missing.length} still empty</b>}{missing.length > 0 && ' (they print as a blank line).'}</p>
      <div className="mou-grid">{keys.map(k => <Field key={k} state={state} c={c} k={k} canEdit={canEdit} />)}</div>
      <div className="dlg-acts mou-acts">
        {canFormat && <button type="button" className="btn" onClick={() => setFmt(true)}>Edit MOU format</button>}
        {canEdit && m.fields && Object.keys(m.fields).length > 0 && <button type="button" className="btn" onClick={() => { if (confirm('Use the automatic details again? The details you changed for this client are cleared.')) resetMouFields(c.id); }}>Use automatic details again</button>}
        <span className="sp" />
        {c.phone && <button type="button" className="btn" onClick={() => openWa(c.phone, mouWaText(state, c, staff))}>WhatsApp message</button>}
        <button type="button" className="btn pri" onClick={() => { markMouMade(c.id); setSpec(mouSpec(state, c)); }}>Preview &amp; PDF</button>
      </div>
    </Dialog>
  );
}

function MouFormat({ state, close }: { state: any; close: () => void }) {
  const tpl = mouTpl(state);
  const [title, setTitle] = useState(tpl.title);
  const [body, setBody] = useState(tpl.body);
  const ta = useRef<HTMLTextAreaElement>(null);
  const insert = (k: string) => {
    const el = ta.current; if (!el) return; const tok = `{${k}}`;
    const a = el.selectionStart || el.value.length, b = el.selectionEnd || a;
    const next = el.value.slice(0, a) + tok + el.value.slice(b); setBody(next);
    requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = a + tok.length; });
  };
  return (
    <Dialog title="MOU format" onClose={close} wide>
      <p className="mut">Paste or type your MOU once. Put details that change in curly brackets — tap a field below to insert it. Start a line with <b>##</b> for a heading; leave an empty line between paragraphs. Any new <b>{'{field_name}'}</b> you invent becomes a box to fill in for each client.</p>
      <label className="fl wide"><small>Title</small><input className="inp full" value={title} onChange={e => setTitle(e.target.value)} /></label>
      <div className="mou-chips">{MOU_FIELDS.map(([k, l]) => <button type="button" key={k} title={l} onClick={() => insert(k)}>{`{${k}}`}</button>)}</div>
      <textarea ref={ta} className="inp ta full mou-text" spellCheck value={body} onChange={e => setBody(e.target.value)} aria-label="MOU text" />
      <div className="dlg-acts">
        <button type="button" className="btn" onClick={() => { if (confirm('Replace the text in the box with the starter MOU format?')) { setTitle(MOU_DEFAULT.title); setBody(MOU_DEFAULT.body); } }}>Load starter format</button>
        <span className="sp" />
        <button type="button" className="btn" onClick={close}>Cancel</button>
        <button type="button" className="btn pri" onClick={() => { if (saveMouFormat(title, body)) close(); }}>Save format</button>
      </div>
    </Dialog>
  );
}

/** Sync & Backup → Online MOU signing. */
export function ESignSettings({ state, perms }: { state: any; perms: any }) {
  const [url, setUrl] = useState(ES(state).url);
  const [diag, setDiag] = useState(false);
  useEffect(() => { if (perms.canManageTeam) esEnsureKey(state); }, [perms.canManageTeam]); // eslint-disable-line react-hooks/exhaustive-deps
  const es = ES(state);
  return (
    <section className="card" id="esign-card"><h3>Online MOU signing</h3>
      {!perms.canManageTeam ? <p className="mut">Only an admin can set this up.</p> : <>
        <p className="mut">Clients sign the MOU on their phone from a WhatsApp link — no paper. A small free helper runs on your studio Google account and keeps the signatures in a Drive folder called “IDS MOU e-sign”. {esReady(state) && <b className="mou-ok">✓ Set up</b>}</p>
        <ol className="es-steps">
          <li>Open <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com</a> with the <b>studio Google account</b> → a new project opens.</li>
          <li>Delete what’s there and paste the helper: <button type="button" className="btn sm" onClick={async () => {
            const txt = await esHelperScript(state);
            if (!txt) { window.open('https://github.com/interiordezignstudio-ai/WEB-APP/blob/main/sign/apps-script.gs', '_blank', 'noopener'); toast('Opened the helper script — copy it from there'); return; }
            await copyText(txt); toast('Helper script copied — your key is already in it, so you can skip step 3');
          }}>Copy helper script</button></li>
          <li>In the script, replace <b>PASTE-YOUR-KEY</b> with your key: <code className="es-key">{es.key}</code> <button type="button" className="btn sm" onClick={async () => { await copyText(es.key); toast('Copied'); }}>Copy key</button></li>
          <li><b>Deploy → New deployment</b> → type <b>Web app</b> → Execute as <b>Me</b>, Who has access <b>Anyone</b> → Deploy, and allow the permissions.</li>
          <li>Copy the <b>Web app URL</b> and paste it here:</li>
        </ol>
        <div className="h-acts es-url">
          <input className="inp grow" aria-label="Web app URL" placeholder="https://script.google.com/macros/s/…/exec" value={url} onChange={e => setUrl(e.target.value)} />
          <button type="button" className="btn sm pri" onClick={async () => { setDiag(!(await esSaveUrl(state, url))); }}>Save &amp; test</button>
          {esScriptId(es.url) && <button type="button" className="btn sm" onClick={() => { window.open(es.url, '_blank', 'noopener'); setDiag(true); }}>Open helper in a new tab</button>}
        </div>
        {diag && <div className="es-box"><h4>The helper didn’t answer — let’s find out why</h4>
          <p>Tap <b>Open helper in a new tab</b> above and look at what Google shows:</p>
          <ul className="es-steps">
            <li><b>A short line starting with {'{"ok":true,"app":"ids-esign"'}</b> → the helper works. If it says <b>"keySet":false</b>, the key isn’t in the script: fix the ADMIN_KEY line, then <b>Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy</b>. Then tap Save &amp; test again.</li>
            <li><b>A Google sign-in page</b>, or <b>“You need access” / “Sorry, unable to open the file”</b> → access is not public. In the script: <b>Deploy → Manage deployments → ✏️ Edit</b> → Execute as <b>Me</b>, Who has access <b>Anyone</b> (not “Anyone with Google account”) → Version <b>New version</b> → Deploy. The URL stays the same.</li>
            <li><b>“Script function not found: doGet”</b> → the code wasn’t saved before deploying. Paste the helper again, press <b>Save (💾)</b>, then deploy a <b>New version</b>.</li>
            <li><b>“Authorization is required”</b> → in the script editor press <b>Run</b> once (choose doGet), allow the permissions with the studio account, then deploy a New version.</li>
          </ul></div>}
        <p className="mut sm">Keep the key private — it lets the app create signing links and read signatures. Clients only ever see their own MOU.</p>
      </>}
    </section>
  );
}
