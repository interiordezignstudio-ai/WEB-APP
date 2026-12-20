import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import { hasPw, readSession, signedInStaff, staffPerms, trackSession } from './lib/access';
import { lockNow, signOut, unlockAs } from './lib/auth';
import SignIn, { signInMode } from './SignIn';
import { getMenuOpen, getTheme, setMenuOpen, setTheme, useStudio, readStudio } from './lib/studio';
import Home from './Home';
import Tasks from './Tasks';
import Leads from './Leads';
import Alerts from './Alerts';
import Clients from './Clients';
import Payments from './Payments';
import Vendors from './Vendors';
import QuickPay from './QuickPay';
import Search from './Search';
import { Morning, MORNING_EVENT } from './Phone';
import { morningData, morningDue, morningGreeting, morningPrefs, saveMorningPrefs } from './lib/phone';
import { appInBackground, alertPrefs, requestLead, sysNotify } from './lib/alerts';
import { setHint } from './lib/hints';
import { openClientHint } from './lib/clients';
import { readStudio as freshStudio } from './lib/studio';
import { getDateOffset } from './lib/tasks';
import { openNewLeadHint } from './Leads';
import Bills from './Bills';
import Attendance from './Attendance';
import Social from './Social';
import Team from './Team';
import QuickBoq from './QuickBoq';
import Catalog from './Catalog';
import MatCalc from './MatCalc';
import Portfolio from './Portfolio';
import Backup from './Backup';
import { cloudEnabled, connectDrive, startCloud, syncNow, useCloud } from './lib/cloud';
import { startPartnerSheets } from './lib/partnersheet';
import Boq from './Boq';
import { esCheck } from './lib/mou';
import { purgeExpired, sweepArchived } from './lib/trash';
import Trash from './Trash';
import { saveStudio, toast, type ToastMsg } from './lib/save';

const SIGN_IN = '../';
const DRAWER_MQ = '(min-width: 768px) and (max-width: 1199px)';
const isDrawer = () => matchMedia(DRAWER_MQ).matches; // the studio app signs you in, then brings you back here
type Item = { id: string; label: string };
const NAV: [string, Item[]][] = [
  ['Studio', [{ id: 'dashboard', label: 'Home' }, { id: 'tasks', label: 'Tasks & reminders' }, { id: 'leads', label: 'Leads' }, { id: 'clients', label: 'Clients' }, { id: 'portfolio', label: 'Our work' }, { id: 'social', label: 'Social calendar' }, { id: 'attendance', label: 'Attendance & work' }]],
  ['Estimates & money', [{ id: 'quickboq', label: 'Quick BOQ' }, { id: 'matcalc', label: 'Material calculator' }, { id: 'catalog', label: 'Item catalog' }, { id: 'boq', label: 'BOQ builder' }, { id: 'billing', label: 'GST bills' }, { id: 'payments', label: 'Payments' }, { id: 'vendors', label: 'Vendors & rates' }]],
  ['Admin', [{ id: 'team', label: 'Team & roles' }, { id: 'backup', label: 'Sync & backup' }, { id: 'trash', label: 'Trash' }]],
];
const ALL = NAV.flatMap(g => g[1]);
const labelOf = (id: string) => (ALL.find(i => i.id === id) || ALL[0]).label;

const routeFromHash = () => { const r = location.hash.replace(/^#\/?/, ''); return ALL.some(i => i.id === r) ? r : 'dashboard'; };

// last input: keyboard-started changes get no animation
let viaKeyboard = false;
if (typeof document !== 'undefined') {
  document.addEventListener('keydown', () => { viaKeyboard = true; }, true);
  document.addEventListener('pointerdown', () => { viaKeyboard = false; }, true);
}

export default function App() {
  const state = useStudio();
  const [, force] = useState(0);
  // sync from the moment the app opens (also on the sign-in screen), as in the studio app
  useEffect(() => { startCloud(); startPartnerSheets(); }, []);
  // the sign-in is checked every 20 seconds and when the app comes back to the screen, as in the studio app
  useEffect(() => {
    trackSession(); const f = () => force(n => n + 1); const t = setInterval(f, 20000);
    window.addEventListener('ids-session', f); document.addEventListener('visibilitychange', f);
    return () => { clearInterval(t); window.removeEventListener('ids-session', f); document.removeEventListener('visibilitychange', f); };
  }, []);
  const staff = state ? signedInStaff(state) : null;
  const signedIn = () => { try { history.replaceState(null, '', '#/dashboard'); } catch { /* ignore */ } force(n => n + 1); }; // every sign-in starts on Home

  if (!window.IDSEngine) return <Gate title="The app could not finish loading" text="Please check your internet connection and try again. Your data is safe on this device." action={<button className="btn pri" onClick={() => location.reload()}>Reload</button>} />;
  if (!state) return <Gate title="No studio data on this device yet" text="Open the studio app first. It sets up your studio or loads it from Google Drive." action={<a className="btn pri" href={SIGN_IN}>Open the studio app</a>} />;
  if (!staff) { const ss = readSession(); const mode = signInMode(state); return <SignIn key={mode} state={state} mode={mode} prefill={ss ? (ss.user || ss.email) : undefined} message={ss && mode === 'login' ? 'Signed out — please sign in again' : ''} onDone={signedIn} />; }
  return <Shell key={staff.email} state={state} staff={staff} onSwitched={signedIn} />;
}

function Gate({ title, text, action }: { title: string; text: string; action: React.ReactNode }) {
  return (
    <div className="gate">
      <div className="gate-card">
        <span className="logo">IDZ</span>
        <h1>{title}</h1>
        <p>{text}</p>
        {action}
      </div>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function Shell({ state, staff, onSwitched }: { state: any; staff: any; onSwitched: () => void }) {
  const perms = staffPerms(state, staff);
  const allowed = (id: string) => id === 'trash' || perms.tabs.includes(id); // everyone sees Trash (their own deletes; admins see all)
  // online MOU signing: look for new signatures 8 s after opening, then every 5 minutes (as in the studio app)
  useEffect(() => {
    const run = () => { const s = readStudio(); if (s) esCheck(s, true); };
    const a = setTimeout(run, 8000), b = setInterval(run, 5 * 60000);
    // archived projects whose 30 days are over go to Trash; Trash older than 30 days is cleared
    const sweep = () => { try { sweepArchived(staff); } catch { /* ignore */ } };
    const c = setTimeout(sweep, 6000), d = setInterval(sweep, 3600000), e = setTimeout(() => { try { purgeExpired(); } catch { /* ignore */ } }, 3000);
    return () => { clearTimeout(a); clearInterval(b); clearTimeout(c); clearInterval(d); clearTimeout(e); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [route, setRoute] = useState(() => { const r = routeFromHash(); return allowed(r) ? r : 'dashboard'; });
  // on tablets (768–1199px) the open menu covers the page, so it starts closed there and closes after you pick a screen
  const [open, setOpen] = useState(() => getMenuOpen() && !isDrawer());
  const [dark, setDark] = useState(() => getTheme() === 'dark');
  const [sheet, setSheet] = useState(false);
  const [whoOpen, setWhoOpen] = useState(false);
  const [switchTo, setSwitchTo] = useState<string | null>(null);
  const sweepRef = useRef<HTMLSpanElement>(null);
  const pageRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);

  const go = useCallback((id: string) => {
    if (!allowed(id)) id = 'dashboard';
    setSheet(false);
    if (isDrawer()) setOpen(false);
    if (id === route) return;
    if (location.hash !== '#/' + id) history.pushState(null, '', '#/' + id);
    setRoute(id);
    const page = pageRef.current; if (page) page.scrollTop = 0;
    if (!viaKeyboard && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const s = sweepRef.current; if (s) { s.classList.remove('go'); void s.offsetWidth; s.classList.add('go'); }
      if (page) { page.classList.remove('enter'); void page.offsetWidth; page.classList.add('enter'); }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, perms.tabs.join()]);

  // search everything: Ctrl/⌘ K anywhere, or / when not typing (as the studio app)
  const [find, setFind] = useState(false);
  const [visit, setVisit] = useState(0); // a search pick re-opens the screen even when it is already showing
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName || '') || Boolean(el?.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setFind(f => !f); return; }
      if (e.key === '/' && !typing && !document.querySelector('.dlg-wrap')) { e.preventDefault(); setFind(true); }
    };
    document.addEventListener('keydown', on); return () => document.removeEventListener('keydown', on);
  }, []);
  // the morning summary: once a day at the chosen time, from ?morning=1, a notification or "Today's summary" (as checkMorning)
  const [morning, setMorning] = useState(false);
  useEffect(() => {
    let pending = false;
    const show = () => setMorning(true);
    const check = () => {
      try {
        const s = freshStudio(); if (!s || !s.tasks || !morningDue()) return;
        const me = (s.staff || []).find((x: any) => x.email === staff.email) || staff;
        const d = morningData(s, me);
        if (appInBackground() && alertPrefs().system) {
          const n = d.todays.length; const o = d.overdue.length;
          sysNotify(`${morningGreeting()} — ${n} task${n === 1 ? '' : 's'} today`, [o ? `${o} overdue` : '', d.meetings.length ? `${d.meetings.length} meeting${d.meetings.length > 1 ? 's' : ''}` : '', d.todays.slice(0, 3).map((t: any) => t.title).join(', ')].filter(Boolean).join(' · '), 'ids-morning', { morning: 1 });
          pending = true; // show the card when they come back
        } else show();
      } catch { /* ignore */ }
    };
    const back = () => { if (!document.hidden && pending) { pending = false; setTimeout(show, 300); } };
    let qs: URLSearchParams | null = null; try { qs = new URLSearchParams(location.search); } catch { /* ignore */ }
    if (qs && qs.get('morning')) {
      try { history.replaceState(history.state, '', location.pathname + location.hash); } catch { /* ignore */ }
      const m = morningPrefs(); m.last = getDateOffset(0); saveMorningPrefs(m);
      go('tasks'); setTimeout(show, 300);
    }
    window.addEventListener(MORNING_EVENT, show); document.addEventListener('visibilitychange', back);
    const t = setTimeout(check, 3200), i = setInterval(check, 60000);
    return () => { window.removeEventListener(MORNING_EVENT, show); document.removeEventListener('visibilitychange', back); clearTimeout(t); clearInterval(i); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // opened from a Shortcut / home-screen icon: ?quick=pay (&dir=in|out &amount=5000), ?quick=pay-in, ?quick=pay-out, ?quick=lead (as the studio app)
  const [qp, setQp] = useState<{ dir: string; amount: number } | null>(null);
  useEffect(() => {
    let qs: URLSearchParams; try { qs = new URLSearchParams(location.search); } catch { return; }
    const qv = (qs.get('quick') || '').toLowerCase(); if (!qv) return;
    try { history.replaceState(history.state, '', location.pathname + location.hash); } catch { /* ignore */ }
    if (qv === 'lead') { if (allowed('leads')) { openNewLeadHint(); go('leads'); } return; }
    if (!/^pay(-in|-out)?$/.test(qv)) return;
    if (!perms.canEditBilling) { toast('Only Admin / Accounts can record payments'); return; }
    go('payments'); setQp({ dir: qv === 'pay-in' ? 'in' : qv === 'pay-out' ? 'out' : qs.get('dir') || '', amount: Number(qs.get('amount')) || 0 });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // older links that opened a screen of the studio app: ?est=<client>&opt=A|B|C|final, ?bill=<id>, ?meet=<lead>&m=<meeting>, ?mc=…, ?backup=sync|tiers
  useEffect(() => {
    let qs: URLSearchParams; try { qs = new URLSearchParams(location.search); } catch { return; }
    const est = qs.get('est'), bill = qs.get('bill'), meet = qs.get('meet'), mc = qs.get('mc'), bk = qs.get('backup');
    if (!est && !bill && !meet && !mc && !bk) return;
    try { history.replaceState(history.state, '', location.pathname + location.hash); } catch { /* ignore */ }
    if (est && allowed('boq')) {
      const c = (state.clients || []).find((x: any) => x.id === est); if (!c) return;
      const opt = qs.get('opt') || '';
      const id = opt === 'final' || opt === 'newfinal' ? c.finalBoqId : c.id;
      if (id && (state.boqs || {})[id]) { saveStudio(d => { d.activeBoqClientId = id; if (['A', 'B', 'C'].includes(opt) && d.boqs[id]) d.boqs[id].activeVersion = opt; if (opt === 'final' && d.boqs[id]) d.boqs[id].activeVersion = 'A'; }); go('boq'); }
      else if (allowed('clients')) { openClientHint(c.id, 'estimate'); go('clients'); }
    } else if (bill && allowed('billing') && (state.invoices || []).some((i: any) => i.id === bill)) { setHint('bill', bill); go('billing'); }
    else if (meet && allowed('leads') && (state.leads || []).some((l: any) => l.id === meet)) { requestLead(meet, qs.get('m') ? 'meeting_outcome' : undefined, qs.get('m') || undefined); go('leads'); }
    else if (mc && allowed('matcalc')) go('matcalc');
    else if (bk && allowed('backup')) go('backup');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const on = () => go(routeFromHash()); window.addEventListener('popstate', on); return () => window.removeEventListener('popstate', on); }, [go]);
  useEffect(() => { document.title = `${labelOf(route)} · Interior Dezign Studio`; }, [route]);

  // sliding pill behind the active menu item
  useLayoutEffect(() => {
    const nav = navRef.current, pill = pillRef.current; if (!nav || !pill) return;
    const on = nav.querySelector<HTMLElement>('.ni.on');
    if (!on) { pill.style.opacity = '0'; return; }
    pill.style.opacity = '1'; pill.style.transform = `translateY(${on.offsetTop}px)`;
  }, [route, open]);

  const toggleMenu = () => { const v = !open; setOpen(v); if (!isDrawer()) setMenuOpen(v); };
  useEffect(() => {
    const mq = matchMedia(DRAWER_MQ);
    const on = () => setOpen(mq.matches ? false : getMenuOpen());
    mq.addEventListener('change', on); return () => mq.removeEventListener('change', on);
  }, []);
  const toggleTheme = () => { const v = !dark; setDark(v); setTheme(v ? 'dark' : 'light'); };

  const glow = (e: React.PointerEvent) => {
    const g = (e.target as HTMLElement).closest<HTMLElement>('.g'); if (!g) return;
    const r = g.getBoundingClientRect(); g.style.setProperty('--mx', `${e.clientX - r.left}px`); g.style.setProperty('--my', `${e.clientY - r.top}px`);
  };

  const tabs = ['dashboard', 'leads', 'clients', 'tasks'].filter(allowed).slice(0, 4);

  return (
    <div className="os" data-open={open || undefined} onPointerMove={glow}>
      <a className="skip" href="#page">Skip to content</a>
      <nav className="side" aria-label="Main">
        <div className="brand">
          <span className="logo">IDZ</span>
          <span className="brand-txt"><b>Interior Dezign Studio</b><small>Baner, Pune</small></span>
        </div>
        <div className="nav" ref={navRef}>
          <span className="pill" ref={pillRef} aria-hidden="true" />
          {NAV.map(([grp, items]) => {
            const vis = items.filter(i => allowed(i.id)); if (!vis.length) return null;
            return (
              <div key={grp} className="grp">
                <div className="grp-t">{grp}</div>
                {vis.map(i => (
                  <a key={i.id} href={'#/' + i.id} className={'ni g' + (route === i.id ? ' on' : '')} aria-current={route === i.id ? 'page' : undefined}
                    title={open ? undefined : i.label} onClick={e => { e.preventDefault(); go(i.id); }}>
                    <Icon name={i.id} /><span className="ni-t">{i.label}</span>
                  </a>
                ))}
              </div>
            );
          })}
        </div>
        <div className="rtools">
          <button type="button" className="ni g xt" onClick={toggleMenu} aria-expanded={open} title={open ? 'Collapse menu' : 'Expand menu'} aria-label={open ? 'Collapse menu' : 'Expand menu'}>
            <Icon name="expand" /><span className="ni-t">Collapse menu</span>
          </button>
        </div>
      </nav>
      <button type="button" className="scrim" aria-label="Close menu" tabIndex={-1} onClick={toggleMenu} />

      <div className="main">
        <header className="top">
          <span className="logo mlogo">IDZ</span>
          <h2 className="top-t">{labelOf(route)}</h2>
          <span className="sp" />
          <DriveChip />
          <button type="button" className="btn icon g" onClick={() => setFind(true)} aria-label="Search everything" title={`Search everything (${/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl'} K)`}><Icon name="search" size={18} /></button>
          <button type="button" className="btn icon g" onClick={toggleTheme} aria-pressed={dark} aria-label={dark ? 'Light mode' : 'Dark mode'} title={dark ? 'Light mode' : 'Dark mode'}>
            <Icon name={dark ? 'sun' : 'moon'} size={18} />
          </button>
          <WhoMenu state={state} staff={staff} open={whoOpen} setOpen={setWhoOpen} onSwitch={email => {
            const st = (state.staff || []).find((x: any) => x.email === email); if (!st) return;
            if (!hasPw(st)) {
              if (perms.canManageTeam) { unlockAs(state, st, true); onSwitched(); toast(`Viewing as ${st.name} — they have no password yet (set one in Team & roles)`); }
              else toast(`${st.name} has no password yet — the admin must set one`);
              return;
            }
            setSwitchTo(email);
          }} />
        </header>
        <main className="page" id="page" ref={pageRef} tabIndex={-1}><Fragment key={visit}>
          {route === 'dashboard' ? <Home state={state} staff={staff} go={go} /> : route === 'tasks' ? <Tasks state={state} staff={staff} go={go} /> : route === 'leads' ? <Leads state={state} staff={staff} go={go} /> : route === 'clients' ? <Clients state={state} staff={staff} go={go} /> : route === 'payments' ? <Payments state={state} staff={staff} go={go} /> : route === 'vendors' ? <Vendors state={state} staff={staff} /> : route === 'billing' ? <Bills state={state} staff={staff} go={go} /> : route === 'attendance' ? <Attendance state={state} staff={staff} /> : route === 'social' ? <Social state={state} staff={staff} /> : route === 'team' ? <Team state={state} staff={staff} /> : route === 'quickboq' ? <QuickBoq state={state} staff={staff} /> : route === 'catalog' ? <Catalog state={state} staff={staff} /> : route === 'matcalc' ? <MatCalc state={state} staff={staff} /> : route === 'portfolio' ? <Portfolio state={state} staff={staff} /> : route === 'boq' ? <Boq state={state} staff={staff} /> : route === 'backup' ? <Backup state={state} staff={staff} /> : route === 'trash' ? <Trash state={state} staff={staff} /> : <Home state={state} staff={staff} go={go} />}
        </Fragment></main>
        {morning && <Morning state={state} staff={staff} go={go} close={() => setMorning(false)} />}
        {find && <Search state={state} staff={staff} screens={ALL.filter(i => allowed(i.id))} go={id => { setVisit(v => v + 1); go(id); }} close={() => setFind(false)} />}
        {qp && <QuickPay state={state} staff={staff} dir={qp.dir} amount={qp.amount} close={() => setQp(null)} />}
        <nav className="tabbar" aria-label="Main">
          {tabs.map(id => (
            <a key={id} href={'#/' + id} className={'tb' + (route === id ? ' on' : '')} aria-current={route === id ? 'page' : undefined} onClick={e => { e.preventDefault(); go(id); }}>
              <Icon name={id} /><span>{id === 'dashboard' ? 'Home' : labelOf(id).replace(' & reminders', '')}</span>
            </a>
          ))}
          <button type="button" className={'tb' + (sheet ? ' on' : '')} onClick={() => setSheet(true)} aria-haspopup="dialog"><Icon name="more" /><span>More</span></button>
        </nav>
      </div>
      <span className="sweep" ref={sweepRef} aria-hidden="true" />
      <Toast />
      {switchTo && <div className="si-over"><SignIn state={state} mode="switch" switchEmail={switchTo} onCancel={() => setSwitchTo(null)} onDone={() => { setSwitchTo(null); onSwitched(); }} /></div>}
      <Alerts state={state} staff={staff} go={go} />

      {sheet && (
        <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label="All screens" onKeyDown={e => { if (e.key === 'Escape') setSheet(false); }}>
          <button type="button" className="sheet-scrim" aria-label="Close" onClick={() => setSheet(false)} />
          <div className="sheet">
            <div className="sheet-h"><b>All screens</b><button type="button" className="btn icon" autoFocus onClick={() => setSheet(false)} aria-label="Close"><Icon name="close" size={18} /></button></div>
            {NAV.map(([grp, items]) => {
              const vis = items.filter(i => allowed(i.id)); if (!vis.length) return null;
              return (
                <div key={grp}>
                  <div className="grp-t">{grp}</div>
                  <div className="sheet-grid">
                    {vis.map(i => <a key={i.id} href={'#/' + i.id} className={'sheet-i' + (route === i.id ? ' on' : '')} onClick={e => { e.preventDefault(); go(i.id); }}><Icon name={i.id} />{i.label}</a>)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

const DRIVE_LABELS: Record<string, string> = { signin: 'Tap to reconnect Drive', pending: 'Saving…', syncing: 'Syncing…', synced: 'Saved to Drive', offline: 'Offline', error: 'Sync problem' };
function DriveChip() {
  const c = useCloud();
  useEffect(() => { startCloud(); }, []);
  if (c.status === 'off' && !cloudEnabled()) return null;
  const label = DRIVE_LABELS[c.status] || 'Connect Drive';
  const title = c.status === 'synced' && c.lastSync ? `Saved to Google Drive at ${new Date(c.lastSync).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : (c.lastError || label);
  return <button type="button" className="drive-chip" data-state={c.status} title={title} aria-label={label} onClick={() => (c.status === 'signin' || c.status === 'off' ? connectDrive() : syncNow())}><span className="dot" aria-hidden="true" /><span className="lbl">{label}</span></button>;
}

function Toast() {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const timer = useRef(0);
  useEffect(() => {
    const on = (e: Event) => {
      const m = (e as CustomEvent<ToastMsg>).detail; setMsg(m);
      clearTimeout(timer.current); timer.current = window.setTimeout(() => setMsg(null), m.action ? 7000 : 3500);
    };
    window.addEventListener('ids-toast', on);
    return () => { window.removeEventListener('ids-toast', on); clearTimeout(timer.current); };
  }, []);
  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      {msg && (
        <div className="toast" key={msg.text}>
          <span>{msg.text}</span>
          {msg.action && <button type="button" className="btn sm" onClick={() => { msg.action!.run(); setMsg(null); }}>{msg.action.label}</button>}
        </div>
      )}
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function WhoMenu({ state, staff, open, setOpen, onSwitch }: { state: any; staff: any; open: boolean; setOpen: (v: boolean) => void; onSwitch: (email: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', off); document.removeEventListener('keydown', esc); };
  }, [open, setOpen]);
  const ini = (n: string) => String(n || '').split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const others = (state.staff || []).filter((s: any) => s.email.toLowerCase() !== String(staff.email).toLowerCase());
  return (
    <div className="who-wrap" ref={ref}>
      <button type="button" className="who" title={staff.email} aria-haspopup="menu" aria-expanded={open} aria-label={`Signed in as ${staff.name}`} onClick={() => setOpen(!open)}>{ini(staff.name)}</button>
      {open && (
        <div className="who-menu" role="menu">
          <div className="who-me"><b>{staff.name}</b><small>{staff.role} · {staff.email}</small></div>
          {others.length > 0 && <div className="who-grp">Switch team member</div>}
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {others.map((s: any) => <button key={s.email} type="button" role="menuitem" className="who-i" onClick={() => { setOpen(false); onSwitch(s.email); }}><span className="who sm">{ini(s.name)}</span><span><b>{s.name}</b><small>{s.role}</small></span></button>)}
          <div className="who-sep" />
          <button type="button" role="menuitem" className="who-i" onClick={() => { setOpen(false); lockNow(); }}><Icon name="lock" size={17} /><span><b>Lock</b><small>Ask for the password again</small></span></button>
          <button type="button" role="menuitem" className="who-i" onClick={() => { setOpen(false); signOut(); toast('Signed out'); }}><Icon name="out" size={17} /><span><b>Sign out</b></span></button>
        </div>
      )}
    </div>
  );
}
