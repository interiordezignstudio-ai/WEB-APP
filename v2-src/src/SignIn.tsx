/* eslint-disable @typescript-eslint/no-explicit-any */
// The sign-in screen: sign in, first-time admin password, and "switch team member" — as the studio app's lock screen.
import { useEffect, useRef, useState } from 'react';
import { isTeamManager } from './lib/access';
import { checkPw, findStaffLogin, lastUser, rememberPref, securityOn, setPassword, setRemember, unlockAs } from './lib/auth';
import { readStudio } from './lib/studio';
import { askRelayCode, cloudCfg, connectDrive, googleAccountEmail, httpOk } from './lib/cloud';
import { toast } from './lib/save';
import { hasPw } from './lib/access';

let fails = 0, waitUntil = 0; // 5 wrong tries → wait 30 s (kept while the page is open, as in the studio app)

export default function SignIn({ state, mode, switchEmail, prefill, message, onCancel, onDone }: {
  state: any; mode: 'login' | 'setup' | 'switch'; switchEmail?: string; prefill?: string; message?: string; onCancel?: () => void; onDone: () => void;
}) {
  const studio = (state.studioProfile || {}).name || 'Interior Dezign Studio';
  const managers = (state.staff || []).filter((s: any) => isTeamManager(state, s));
  const target = mode === 'switch' && switchEmail ? (state.staff || []).find((x: any) => x.email.toLowerCase() === switchEmail.toLowerCase()) : null;
  const [user, setUser] = useState(prefill || lastUser());
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('');
  const [who, setWho] = useState(managers[0] ? managers[0].email : '');
  const [remember, setRem] = useState(rememberPref());
  const [err, setErr] = useState(message || '');
  const [busy, setBusy] = useState(false);
  const [reset, setReset] = useState<{ google: string; choices: any[] } | null>(null);
  const pwRef = useRef<HTMLInputElement>(null); const userRef = useRef<HTMLInputElement>(null);
  useEffect(() => { (mode === 'setup' || target || user ? pwRef : userRef).current?.focus(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault(); if (busy) return;
    if (Date.now() < waitUntil) { setErr(`Too many tries — wait ${Math.ceil((waitUntil - Date.now()) / 1000)} s`); return; }
    const fresh = readStudio() || state;
    if (mode === 'setup' || reset) {
      const st = (reset ? reset.choices : (fresh.staff || [])).find((x: any) => x.email === who);
      if (!st) { setErr(reset ? 'Pick the account' : 'Pick the admin account'); return; }
      if (pw.length < 6) { setErr('Use at least 6 characters'); return; }
      if (pw !== pw2) { setErr('The two passwords do not match'); return; }
      setBusy(true);
      if (!(await setPassword(st.email, pw))) { setBusy(false); setErr('Could not save. Please try again.'); return; }
      unlockAs(readStudio() || fresh, st); setBusy(false); onDone();
      setTimeout(() => toast(reset ? 'New password saved' : 'Password created. Now set a password for each team member in Team & roles.'), 600);
      return;
    }
    const id = target ? target.email : user.trim();
    if (!id || !pw) { setErr('Enter your username (or email) and password'); return; }
    const st = findStaffLogin(fresh, id);
    setBusy(true);
    const ok = st && hasPw(st) && await checkPw(st, pw);
    setBusy(false);
    if (!ok) {
      fails++; if (fails >= 5) { waitUntil = Date.now() + 30000; fails = 0; }
      setErr(st && !hasPw(st) ? 'No password is set for this account yet — ask the admin' : 'Username / email or password is not right');
      setPw(''); pwRef.current?.focus(); return;
    }
    fails = 0;
    unlockAs(readStudio() || fresh, st); onDone(); toast(`Signed in as ${st.name}`);
  };

  // Forgotten admin password: prove you own an admin's (or the studio's) Google account, then set a new one
  const googleReset = async () => {
    setErr('Opening Google sign-in…');
    let gmail = '';
    try { gmail = await googleAccountEmail(); } catch (e: any) { setErr(e && e.message ? e.message : 'Google sign-in did not finish'); return; }
    if (!gmail) { setErr('Could not read the Google account'); return; }
    const fresh = readStudio() || state;
    const mgrs = (fresh.staff || []).filter((s: any) => isTeamManager(fresh, s));
    const studioAcct = String(cloudCfg().email || '').toLowerCase();
    const own = mgrs.filter((m: any) => m.email.toLowerCase() === gmail);
    const choices = own.length ? own : (studioAcct && studioAcct === gmail ? mgrs : []);
    if (!choices.length) { setErr(`${gmail} is not an admin of this studio. Use the studio Google account, or ask an admin.`); return; }
    setReset({ google: gmail, choices }); setWho(choices[0].email); setPw(''); setPw2(''); setErr('');
    setTimeout(() => pwRef.current?.focus(), 60);
  };

  if (reset) return (
    <div className="gate signin">
      <form className="gate-card" onSubmit={submit} noValidate>
        <span className="logo">IDZ</span>
        <h1>Set a new password</h1>
        <p>Verified with Google as <b>{reset.google}</b>.</p>
        <label className="si-l" htmlFor="si-who">Account</label>
        <select className="inp" id="si-who" value={who} onChange={e => setWho(e.target.value)}>{reset.choices.map((m: any) => <option key={m.email} value={m.email}>{m.name} — {m.email}</option>)}</select>
        <label className="si-l" htmlFor="si-pw">New password</label>
        <input className="inp" id="si-pw" ref={pwRef} type="password" autoComplete="new-password" placeholder="At least 6 characters" value={pw} onChange={e => setPw(e.target.value)} />
        <label className="si-l" htmlFor="si-pw2">Type it again</label>
        <input className="inp" id="si-pw2" type="password" autoComplete="new-password" value={pw2} onChange={e => setPw2(e.target.value)} />
        <button type="submit" className="btn pri si-go" disabled={busy}>{busy ? 'Saving…' : 'Save password & open'}</button>
        <p className="si-err" role="alert">{err}</p>
        <button type="button" className="btn si-go" onClick={() => { setReset(null); setErr(''); setPw(''); setPw2(''); }}>Back to sign in</button>
      </form>
    </div>
  );

  return (
    <div className="gate signin">
      <form className="gate-card" onSubmit={submit} noValidate>
        <span className="logo">IDZ</span>
        {mode === 'setup' ? <>
          <h1>Protect your studio app</h1>
          <p>Create the admin password. After this, everyone must sign in with their own password and sees only what their role allows.</p>
          <label className="si-l" htmlFor="si-who">Admin account</label>
          <select className="inp" id="si-who" value={who} onChange={e => setWho(e.target.value)}>{managers.map((m: any) => <option key={m.email} value={m.email}>{m.name} — {m.email}</option>)}</select>
          <label className="si-l" htmlFor="si-pw">New password</label>
          <input className="inp" id="si-pw" ref={pwRef} type="password" autoComplete="new-password" placeholder="At least 6 characters" value={pw} onChange={e => setPw(e.target.value)} />
          <label className="si-l" htmlFor="si-pw2">Type it again</label>
          <input className="inp" id="si-pw2" type="password" autoComplete="new-password" value={pw2} onChange={e => setPw2(e.target.value)} />
          <button type="submit" className="btn pri si-go" disabled={busy}>{busy ? 'Saving…' : 'Create password & open'}</button>
          <p className="si-err" role="alert">{err}</p>
          <p className="si-note">Then set a password for each team member in <b>Team &amp; roles</b>. Keep this password safe — only another admin can reset it.</p>
          <p className="si-note si-sep">Setting up a new phone, iPad or laptop for a studio that already has passwords? Don’t create one here —</p>
          <button type="button" className="btn si-go" disabled={busy} onClick={async () => { setErr(''); setBusy(true); await askRelayCode(); setBusy(false); }}>Staff phone? Enter the link code from the admin</button>
          <button type="button" className="btn si-go si-drive" disabled={busy || !httpOk()} onClick={async () => { setErr(''); setBusy(true); await connectDrive(); setBusy(false); }}>Admin device: load studio data from Google Drive</button>
        </> : <>
          <h1>{mode === 'switch' ? 'Switch team member' : studio}</h1>
          <p>{mode === 'switch' ? 'Enter their password to continue as them.' : 'Sign in to continue'}</p>
          {target ? <div className="si-who"><span className="who">{String(target.name || '').split(/\s+/).map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()}</span><div><b>{target.name}</b><small>{target.email}</small></div></div> : <>
            <label className="si-l" htmlFor="si-user">Username or email</label>
            <input className="inp" id="si-user" ref={userRef} type="text" autoComplete="username" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="e.g. girish  or  name@interiordezign.in" value={user} onChange={e => setUser(e.target.value)} />
          </>}
          <label className="si-l" htmlFor="si-pw">Password</label>
          <input className="inp" id="si-pw" ref={pwRef} type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} />
          <label className="chk-row si-rem"><input type="checkbox" checked={remember} onChange={e => { setRem(e.target.checked); setRemember(e.target.checked); }} /><span><b>Remember me</b> on this device<small>Remembers your username. The password is asked every time the app opens.</small></span></label>
          <button type="submit" className="btn pri si-go" disabled={busy}>{busy ? 'Checking…' : mode === 'switch' ? 'Switch' : 'Sign in'}</button>
          <p className="si-err" role="alert">{err}</p>
          {mode === 'switch' ? <button type="button" className="btn si-go" onClick={onCancel}>Cancel</button> : <>
            <p className="si-note">Forgot your password, or don’t have one yet? Ask the studio admin to set it in Team &amp; roles.</p>
            <p className="si-note">Admin and forgot it? If you had a PIN before, it works as your password. Or:</p>
            <button type="button" className="btn si-go si-google" onClick={googleReset}>Forgot password? Verify with Google</button>
            <p className="si-note">Staff phone? <button type="button" className="lk-link" onClick={() => askRelayCode()}>Enter the link code from the admin</button>.</p>
          </>}
        </>}
      </form>
    </div>
  );
}

/** Which sign-in screen to show now, or null when the person is signed in. */
export function signInMode(state: any): 'login' | 'setup' { return securityOn(state) ? 'login' : 'setup'; }
