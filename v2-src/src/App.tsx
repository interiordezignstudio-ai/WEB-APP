import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import { signedInStaff, staffPerms, trackSession } from './lib/access';
import { getMenuOpen, getTheme, setMenuOpen, setTheme, useStudio } from './lib/studio';
import Home from './Home';
import Tasks from './Tasks';
import Leads from './Leads';
import Alerts from './Alerts';
import Clients from './Clients';
import Payments from './Payments';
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
import Boq from './Boq';
import { type ToastMsg } from './lib/save';

const CLASSIC = '../?classic=1';
const SIGN_IN = '../';
const DRAWER_MQ = '(min-width: 768px) and (max-width: 1199px)';
const isDrawer = () => matchMedia(DRAWER_MQ).matches; // the studio app signs you in, then brings you back here
type Item = { id: string; label: string };
const NAV: [string, Item[]][] = [
  ['Studio', [{ id: 'dashboard', label: 'Home' }, { id: 'tasks', label: 'Tasks & reminders' }, { id: 'leads', label: 'Leads' }, { id: 'clients', label: 'Clients' }, { id: 'portfolio', label: 'Our work' }, { id: 'social', label: 'Social calendar' }, { id: 'attendance', label: 'Attendance & work' }]],
  ['Estimates & money', [{ id: 'quickboq', label: 'Quick BOQ' }, { id: 'matcalc', label: 'Material calculator' }, { id: 'catalog', label: 'Item catalog' }, { id: 'boq', label: 'BOQ builder' }, { id: 'billing', label: 'GST bills' }, { id: 'payments', label: 'Payments' }]],
  ['Admin', [{ id: 'team', label: 'Team & roles' }, { id: 'backup', label: 'Sync & backup' }]],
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
  useEffect(() => { trackSession(); const t = setInterval(() => force(n => n + 1), 30000); return () => clearInterval(t); }, []);
  const staff = state ? signedInStaff(state) : null;

  if (!window.IDSEngine) return <Gate title="The app could not finish loading" text="Please check your internet connection and try again. Your data is safe on this device." action={<button className="btn pri" onClick={() => location.reload()}>Reload</button>} />;
  if (!state) return <Gate title="No studio data on this device yet" text="Open the studio app first. It sets up your studio or loads it from Google Drive." action={<a className="btn pri" href={SIGN_IN}>Open the studio app</a>} />;
  if (!staff) return <Gate title="Please sign in" text="Sign in in the studio app — it brings you straight back here. Your sign-in, password and access rules are the same in both." action={<a className="btn pri" href={SIGN_IN}><Icon name="lock" size={18} />Sign in</a>} />;
  return <Shell state={state} staff={staff} />;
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
function Shell({ state, staff }: { state: any; staff: any }) {
  const perms = staffPerms(state, staff);
  const allowed = (id: string) => perms.tabs.includes(id);
  const [route, setRoute] = useState(() => { const r = routeFromHash(); return allowed(r) ? r : 'dashboard'; });
  // on tablets (768–1199px) the open menu covers the page, so it starts closed there and closes after you pick a screen
  const [open, setOpen] = useState(() => getMenuOpen() && !isDrawer());
  const [dark, setDark] = useState(() => getTheme() === 'dark');
  const [sheet, setSheet] = useState(false);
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
          <a className="ni g" href={CLASSIC} title={open ? undefined : 'Classic studio app'}><Icon name="out" /><span className="ni-t">Classic studio app</span></a>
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
          <button type="button" className="btn icon g" onClick={toggleTheme} aria-pressed={dark} aria-label={dark ? 'Light mode' : 'Dark mode'} title={dark ? 'Light mode' : 'Dark mode'}>
            <Icon name={dark ? 'sun' : 'moon'} size={18} />
          </button>
          <span className="who" title={staff.email}>{String(staff.name || '').split(/\s+/).slice(0, 2).map((w: string) => w[0] || '').join('').toUpperCase()}</span>
        </header>
        <main className="page" id="page" ref={pageRef} tabIndex={-1}>
          {route === 'dashboard' ? <Home state={state} staff={staff} go={go} /> : route === 'tasks' ? <Tasks state={state} staff={staff} /> : route === 'leads' ? <Leads state={state} staff={staff} /> : route === 'clients' ? <Clients state={state} staff={staff} /> : route === 'payments' ? <Payments state={state} staff={staff} go={go} /> : route === 'billing' ? <Bills state={state} staff={staff} go={go} /> : route === 'attendance' ? <Attendance state={state} staff={staff} /> : route === 'social' ? <Social state={state} staff={staff} /> : route === 'team' ? <Team state={state} staff={staff} /> : route === 'quickboq' ? <QuickBoq state={state} staff={staff} /> : route === 'catalog' ? <Catalog state={state} staff={staff} /> : route === 'matcalc' ? <MatCalc state={state} staff={staff} /> : route === 'portfolio' ? <Portfolio state={state} staff={staff} /> : route === 'boq' ? <Boq state={state} staff={staff} /> : route === 'backup' ? <Backup state={state} staff={staff} /> : <NotMovedYet id={route} />}
        </main>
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
            <a className="sheet-i wide" href={CLASSIC}><Icon name="out" />Classic studio app</a>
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

function NotMovedYet({ id }: { id: string }) {
  return (
    <div className="wrap">
      <h1 className="ttl">{labelOf(id)}</h1>
      <p className="pmut">This screen moves to the new design soon.</p>
      <div className="card empty">
        <p>Until then, use it in the studio app. Everything you do there shows here straight away.</p>
        <a className="btn pri" href={CLASSIC}><Icon name="out" size={18} />Open in the studio app</a>
      </div>
    </div>
  );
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
