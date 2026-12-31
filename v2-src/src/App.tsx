import {usePhoneFrame,usePhoneTransition,useSheetClose} from "./ui/PhoneMotion";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { canAnimate, ease, enter } from './ui/StudioMotion';
import { Icon } from './icons';
import { StudioNotice, presentNotice, clearNotices } from './ui/StudioNotice';
import { hasPw, readSession, signedInStaff, staffPerms, trackSession } from './lib/access';
import { lockNow, signOut, unlockAs } from './lib/auth';
import SignIn, { signInMode } from './SignIn';
import { getMenuOpen, getTheme, setMenuOpen, setTheme, useStudio, readStudio } from './lib/studio';
import Home from './Home';
import Calendar from './Calendar';
import type {CalendarSession} from './lib/calendarSync';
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
import {newEstimate} from './lib/boq';
import Dialog from './ui/Dialog';
import { esCheck } from './lib/mou';
import { purgeExpired, sweepArchived } from './lib/trash';
import Trash from './Trash';
import { saveStudio, toast, type ToastMsg } from './lib/save';
import * as store from './lib/store';

const SIGN_IN = '../';
const DRAWER_MQ = '(min-width: 768px) and (max-width: 1199px)';
const isDrawer = () => matchMedia(DRAWER_MQ).matches; // the studio app signs you in, then brings you back here
type Item = { id: string; label: string };
const NAV: [string, Item[]][] = [
  ['Studio', [{ id: 'dashboard', label: 'Home' }, {id:'calendar',label:'Calendar'}, { id: 'tasks', label: 'Tasks & reminders' }, { id: 'leads', label: 'Leads' }, { id: 'clients', label: 'Clients' }, { id: 'portfolio', label: 'Our work' }, { id: 'social', label: 'Social calendar' }, { id: 'attendance', label: 'Attendance & work' }]],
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
  usePhoneFrame();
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
  // Only the fictional, passwordless workspace can open as a guest.
  const demo = state?.previewKind==='ids-sample-v1' && Array.isArray(state.staff) && !state.staff.some(hasPw)
    ? state.staff.find((x:any)=>x.id==='s_1' && x.email==='admin@example.invalid') : null;
  const staff = state ? signedInStaff(state) || (localStorage.getItem('sample-session')==='on'?demo:null) : null;
  if (demo && !staff) return <Gate title="Studio test workspace" text="Resume your sample projects on this device." action={<button className="btn pri" onClick={()=>{localStorage.setItem('sample-session','on');force(n=>n+1)}}>Resume test</button>}/>;
  const signedIn = () => { try { history.replaceState(null, '', '#/dashboard'); } catch { /* ignore */ } force(n => n + 1); }; // every sign-in starts on Home

  if (!window.IDSEngine) return <Gate title="The app could not finish loading" text="Please check your internet connection and try again. Your data is safe on this device." action={<button className="btn pri" onClick={() => location.reload()}>Reload</button>} />;
  if (store.storeFailed()) return <Gate title="Your studio data could not be opened" text="Nothing has been deleted: the data is still on this device. Close the app completely and open it again. Drive sync is paused on this device until the data opens." action={<button className="btn pri" onClick={() => location.reload()}>Try again</button>} />;
  if (!state && unreadable()) return <Gate title="Your saved studio data could not be read" text="Nothing has been deleted: the data is still on this device, exactly as it was. Download a copy and keep it safe, then send it to your app support to repair. Drive sync is paused on this device until then, so Google Drive keeps its copy." action={<button type="button" className="btn pri" onClick={downloadUnreadable}>Download a copy</button>} />;
  if (!state) return <Gate title="No studio data on this device yet" text="Open the studio app first. It sets up your studio or loads it from Google Drive." action={<a className="btn pri" href={SIGN_IN}>Open the studio app</a>} />;
  if (!staff) { const ss = readSession(); const mode = signInMode(state); return <SignIn key={mode} state={state} mode={mode} prefill={ss ? (ss.user || ss.email) : undefined} message={ss && mode === 'login' ? 'Signed out — please sign in again' : ''} onDone={signedIn} />; }
  return <Shell key={staff.email} state={state} staff={staff} onSwitched={signedIn} />;
}

/** The studio data key holds something that is not readable JSON (cut off or damaged). It is never touched. */
function unreadable() { try { const raw = store.getItem(window.IDSEngine.STORAGE_KEY); if (!raw) return false; JSON.parse(raw); return false; } catch { return true; } }
function downloadUnreadable() {
  let raw = ''; try { raw = store.getItem(window.IDSEngine.STORAGE_KEY) || ''; } catch { /* ignore */ }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
  a.download = `interior-dezign-studio-data-unreadable-${new Date().toISOString().slice(0, 10)}.json`; document.body.appendChild(a); a.click(); a.remove();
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
  const [calendarSession,setCalendarSession]=useState<CalendarSession|null>(null);
  const allowed = (id: string) => id==='calendar'|| id === 'trash' || perms.tabs.includes(id); // everyone sees Trash (their own deletes; admins see all)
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
  usePhoneTransition(pageRef,route);
  const moreRef=useRef<HTMLDivElement>(null);
  const moreMotion=useSheetClose(moreRef,()=>setSheet(false));
  const navRef = useRef<HTMLDivElement>(null);
  // closed menu: resting the mouse (or an iPad trackpad) on it opens it over the page; leaving folds it back
  const [peek, setPeek] = useState(false);
  const peekT = useRef(0);
  const peekIn = (e: React.PointerEvent) => { window.clearTimeout(peekT.current); if (!open && e.pointerType === 'mouse') peekT.current = window.setTimeout(() => setPeek(true), 120); };
  const peekOut = () => { window.clearTimeout(peekT.current); peekT.current = window.setTimeout(() => setPeek(false), 220); };
  useEffect(() => { if (open) { window.clearTimeout(peekT.current); setPeek(false); } }, [open]);
  useEffect(() => () => window.clearTimeout(peekT.current), []);
  const pillRef = useRef<HTMLSpanElement>(null);

  const go = useCallback((id: string) => {
    if (!allowed(id)) id = 'dashboard';
    setSheet(false);
    if (isDrawer()) setOpen(false);
    if (id === route) {
      const page=pageRef.current;
      if(page && matchMedia('(max-width:767px)').matches)page.scrollTo({top:0,behavior:canAnimate()?'smooth':'auto'});
      return;
    }
    if (location.hash !== '#/' + id) history.pushState(null, '', '#/' + id);
    setRoute(id);
    const page = pageRef.current; if (page) page.scrollTop = 0;
    if (!viaKeyboard && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const s = sweepRef.current; if (s) { s.classList.remove('go'); s.classList.add('go'); }
      if (page) { page.classList.remove('enter'); page.classList.add('enter'); }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, perms.tabs.join()]);

  // search everything: Ctrl/⌘ K anywhere, or / when not typing (as the studio app)
  const [tools,setTools]=useState(false);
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
  const [createBox,showCreateBox]=useState(false);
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
  }, [route, open, peek]);

  useEffect(() => {
    const page = pageRef.current;
    if (!page) return;
    let frame = 0;
    const setInput = () => page.toggleAttribute('data-keyboard',viaKeyboard);
    const tabs = (event: MouseEvent) => {
      const trigger = (event.target as Element).closest('[role=tab], .views .seg button');
      const strip = trigger?.closest('.hub-tabs, .views');
      if (!strip || viaKeyboard || !canAnimate() || trigger?.matches('[aria-selected=true],[aria-pressed=true]')) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = strip.nextElementSibling;
        enter(next?.matches('.bulkbar') ? next.nextElementSibling : next);
      });
    };
    document.addEventListener('keydown',setInput,true);
    document.addEventListener('pointerdown',setInput,true);
    page.addEventListener('click',tabs,true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown',setInput,true);
      document.removeEventListener('pointerdown',setInput,true);
      page.removeEventListener('click',tabs,true);
    };
  },[]);
  const oldRail = useRef<number|null>(null);
  useLayoutEffect(() => {
    const main = pageRef.current?.parentElement;
    const previous = oldRail.current;
    oldRail.current = null;
    if (main && previous !== null && canAnimate()) {
      const gap = previous - main.getBoundingClientRect().left;
      // Settle the grid once. Translate a small distance so fixed overlays retain their viewport.
      const side = navRef.current?.parentElement;
      if (side && gap) side.animate([{opacity:.78,transform:'translateX('+Math.sign(gap)*12+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:240,easing:ease});
    }
  }, [open]);
  const toggleMenu = () => {
    if (!isDrawer() && canAnimate()) oldRail.current = pageRef.current?.parentElement?.getBoundingClientRect().left ?? null;
    const v = !open; setOpen(v); if (!isDrawer()) setMenuOpen(v); };
  useEffect(() => {
    const mq = matchMedia(DRAWER_MQ);
    const on = () => setOpen(mq.matches ? false : getMenuOpen());
    mq.addEventListener('change', on); return () => mq.removeEventListener('change', on);
  }, []);
  const toggleTheme = () => { const v = !dark; setDark(v); setTheme(v ? 'dark' : 'light'); };

  const glow = (e: React.PointerEvent) => {
    if (!e.currentTarget.hasAttribute("data-glow")) return;
    const g = (e.target as HTMLElement).closest<HTMLElement>('.g'); if (!g) return;
    const r = g.getBoundingClientRect(); g.style.setProperty('--mx', `${e.clientX - r.left}px`); g.style.setProperty('--my', `${e.clientY - r.top}px`);
  };

  const createActions = [
    {label:'New lead', icon:'leads', note:'Capture a new enquiry', enabled:allowed('leads')&&perms.canEditLeads, run:()=>{openNewLeadHint();if(route==='leads')setVisit(n=>n+1);go('leads')}},
    {label:'New estimate', icon:'boq', note:'Create a three-option BOQ', enabled:allowed('boq')&&perms.canEditBoq, run:()=>{newEstimate(state);go('boq')}},
    {label:'New task',icon:'tasks',note:'Add a reminder or assign work',enabled:allowed('tasks'),run:()=>{if(route==='tasks'){document.getElementById('t-title')?.focus()}else{setHint('newTask');go('tasks')}}},
    {label:'Record payment', icon:'payments', note:'Enter money received or paid', enabled:allowed('payments')&&perms.canEditBilling, run:()=>setQp({dir:'',amount:0})}
  ].filter(action=>action.enabled);
  const tabs = ['dashboard','leads','calendar','clients','tasks','boq','payments'].filter(allowed).slice(0,createActions.length?3:4);
  const addAt=Math.min(2,tabs.length);
  const activeIndex=tabs.indexOf(route);
  const activeSlot=sheet||activeIndex<0?tabs.length+Number(!!createActions.length):activeIndex+Number(!!createActions.length&&activeIndex>=addAt);
  const newButton=createActions.length>0 && <button type="button" className="dock-new" aria-label="Quick add" aria-haspopup="dialog" aria-expanded={createBox} onClick={()=>showCreateBox(true)}><span><Icon name="plus" size={25}/></span></button>;

  return (
    <div className="os" data-open={open || undefined} data-peek={(peek && !open) || undefined} onPointerMove={glow}>
      <a className="skip" href="#page">Skip to content</a>
      <nav className="side" aria-label="Main" onPointerEnter={peekIn} onPointerLeave={peekOut}>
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
        <header className="top" data-route={route}>
          {route==='dashboard'?<div className="phone-brand"><span className="logo">IDZ</span><span>Interior Dezign Studio<small>Baner, Pune</small></span></div>:
          <button type="button" className="phone-back" onClick={()=>go('dashboard')} aria-label="Back to home"><Icon name="next" size={22}/></button>}
          <span className="logo mlogo">IDZ</span>
          <h2 className="top-t"><span>{NAV.find(([,items])=>items.some(item=>item.id===route))?.[0] || 'Studio'} <i>›</i></span>{labelOf(route)}</h2>
          <span className="sp" />
          <DriveChip />
          {route==='dashboard' && createActions.length>0 && <button type="button" className="btn quick-create" aria-label="Quick add" aria-haspopup="dialog" onClick={()=>showCreateBox(true)}><Icon name="plus" size={17}/><span>Quick add</span></button>}
          <button type="button" className="btn icon g find-trigger" onClick={() => setFind(true)} aria-label="Search everything" title={`Search everything (${/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl'} K)`}><Icon name="search" size={18} /><span>Search</span><kbd>{/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl'} K</kbd></button>
          <button type="button" className="btn icon g theme-control" onClick={toggleTheme} aria-pressed={dark} aria-label={dark ? 'Light mode' : 'Dark mode'} title={dark ? 'Light mode' : 'Dark mode'}>
            <Icon name={dark ? 'sun' : 'moon'} size={18} />
          </button>
          <Alerts state={state} staff={staff} go={go} />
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
        <main className="page" data-view={route} id="page" ref={pageRef} tabIndex={-1}><Fragment key={visit}>
          {route==='calendar'?<Calendar key={staff.email} state={state} staff={staff} go={go} session={calendarSession} setSession={setCalendarSession}/>:route === 'dashboard' ? <Home openTools={()=>setTools(true)} state={state} staff={staff} go={go} allowed={allowed} /> : route === 'tasks' ? <Tasks state={state} staff={staff} go={go} /> : route === 'leads' ? <Leads state={state} staff={staff} go={go} /> : route === 'clients' ? <Clients state={state} staff={staff} go={go} /> : route === 'payments' ? <Payments state={state} staff={staff} go={go} /> : route === 'vendors' ? <Vendors state={state} staff={staff} /> : route === 'billing' ? <Bills state={state} staff={staff} go={go} /> : route === 'attendance' ? <Attendance state={state} staff={staff} /> : route === 'social' ? <Social state={state} staff={staff} /> : route === 'team' ? <Team state={state} staff={staff} /> : route === 'quickboq' ? <QuickBoq state={state} staff={staff} /> : route === 'catalog' ? <Catalog state={state} staff={staff} /> : route === 'matcalc' ? <MatCalc state={state} staff={staff} /> : route === 'portfolio' ? <Portfolio state={state} staff={staff} /> : route === 'boq' ? <Boq state={state} staff={staff} /> : route === 'backup' ? <Backup state={state} staff={staff} /> : route === 'trash' ? <Trash state={state} staff={staff} /> : <Home openTools={()=>setTools(true)} state={state} staff={staff} go={go} allowed={allowed} />}
        </Fragment></main>
        {morning && <Morning state={state} staff={staff} go={go} close={() => setMorning(false)} />}
        {tools && <Dialog wide title="All tools" onClose={()=>setTools(false)}>
          <div className="trial-tools">
            {allowed('boq') && <a className="trial-client" href="./sample-proposal.html" target="_blank" rel="noopener"><Icon name="boq" size={20}/><span><b>View sample proposal</b><small>Compare three budgets as a client</small></span></a>}
            {NAV.map(([category,items])=>{
              const visible=items.filter(i=>allowed(i.id));
              return visible.length?<section key={category}><h3>{category}</h3><div>{visible.map(i=>
                <button key={i.id} type="button" onClick={()=>{setTools(false);go(i.id)}}><Icon name={i.id} size={18}/>{i.label}</button>
              )}</div></section>:null;
            })}
          </div>
        </Dialog>}
        {find && <Search state={state} staff={staff} screens={ALL.filter(i => allowed(i.id))} go={id => { setVisit(v => v + 1); go(id); }} close={() => setFind(false)} />}
        {createBox && <Dialog title="Quick add" onClose={()=>showCreateBox(false)}>
          <div className="lens-records">
            {createActions.map(action=><button type="button" key={action.label} onClick={()=>{showCreateBox(false);action.run()}}><Icon name={action.icon} size={21}/><span><b>{action.label}</b><small>{action.note}</small></span><Icon name="arrow" size={17}/></button>)}
          </div>
        </Dialog>}
        {qp && <QuickPay state={state} staff={staff} dir={qp.dir} amount={qp.amount} close={() => setQp(null)} />}
        <nav className="tabbar" aria-label="Main" style={{'--slots':tabs.length+1+Number(!!createActions.length),'--active-slot':activeSlot} as React.CSSProperties}>
          <span className="dock-marker" aria-hidden="true"/>
          {tabs.map((id,i) => (<Fragment key={id}>
            {i===addAt&&newButton}
            <a key={id} href={'#/' + id} className={'tb' + (route === id ? ' on' : '')} aria-current={route === id ? 'page' : undefined} onClick={e => { e.preventDefault(); go(id); }}>
              <Icon name={id} /><span>{id === 'dashboard' ? 'Home' : id==='boq'?'BOQ':labelOf(id).replace(' & reminders', '')}</span>
            </a>
          </Fragment>))}
          {addAt===tabs.length&&newButton}
          <button type="button" className={'tb' + (sheet||activeIndex<0 ? ' on' : '')} onClick={() => setSheet(true)} aria-haspopup="dialog"><Icon name="more" /><span>More</span></button>
        </nav>
      </div>
      <span className="sweep" ref={sweepRef} aria-hidden="true" />
      <Toast />
      {switchTo && <div className="si-over"><SignIn state={state} mode="switch" switchEmail={switchTo} onCancel={() => setSwitchTo(null)} onDone={() => { setSwitchTo(null); onSwitched(); }} /></div>}


      {sheet && (
        <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label="All screens" onKeyDown={e => { if (e.key === 'Escape') setSheet(false); }}>
          <button type="button" className="sheet-scrim" aria-label="Close" onClick={moreMotion.hide} />
          <div className="sheet" ref={moreRef}>
            {moreMotion.handle}
            <div className="sheet-h"><b>All screens</b><button className="btn icon phone-theme" type="button" aria-label={dark?'Light mode':'Dark mode'} onClick={toggleTheme}><Icon name={dark?'sun':'moon'} size={19}/></button><button type="button" className="btn icon" autoFocus onClick={moreMotion.hide} aria-label="Close"><Icon name="close" size={18} /></button></div>
            <div className="sheet-account"><span className="logo">IDZ</span><div><b>Interior Dezign Studio</b><small>{cloudEnabled()?'Drive sync connected':'Local workspace'}</small></div></div>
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
  // Keep the previous renderer on older browsers without Dynaura's measurement API.
  const supported = typeof ResizeObserver !== 'undefined';
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const timer = useRef(0);
  useEffect(() => {
    const on = (e: Event) => {
      const m = (e as CustomEvent<ToastMsg>).detail;
      if (!m || typeof m.text !== 'string' || !m.text.trim()) return;
      const duration = m.action ? 7000 : 3500;
      if (supported) { presentNotice(m, duration); return; }
      setMsg(m);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setMsg(null), duration);
    };
    window.addEventListener('ids-toast', on);
    return () => {
      window.removeEventListener('ids-toast', on);
      clearTimeout(timer.current);
      if (supported) clearNotices();
    };
  }, [supported]);
  if (supported) return <StudioNotice/>;
  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      {msg && (
        <div className="toast" data-action={!!msg.action} key={msg.text}>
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
          <button type="button" role="menuitem" className="who-i" onClick={() => { setOpen(false); localStorage.removeItem('sample-session'); lockNow(); }}><Icon name="lock" size={17} /><span><b>Lock</b><small>Ask for the password again</small></span></button>
          <button type="button" role="menuitem" className="who-i" onClick={() => { setOpen(false); localStorage.removeItem('sample-session'); signOut(); toast('Signed out'); }}><Icon name="out" size={17} /><span><b>Sign out</b></span></button>
        </div>
      )}
    </div>
  );
}
