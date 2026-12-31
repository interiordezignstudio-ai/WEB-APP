/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { Icon } from './icons';
import Dialog from './ui/Dialog';
import DocPreview from './DocPreview';
import type { Spec } from './lib/docspec';
import { scoped, staffPerms } from './lib/access';
import { formatINR } from './lib/home';
import { getDateOffset } from './lib/clients';
import { fmtDay } from './lib/site';
import { toast, uid } from './lib/save';
import {
  ATT_STATUSES, type DayDraft, SAL_MODES, addWork, attCsv, attGet, attHours, attMonthDays, attStatus, attSummary, attToday, checkIn, checkOut, clearDay, fmtH, hhmm,
  monthTitle, paySalary, salSlipSpec, removeWork, salCalc, salCsv, salProfile, salRun, salSettings, saveDay, setMonthly, setRunField, setSalSetting, setTodayStatus, toTime, unpaySalary,
} from './lib/attendance';

const Badge = ({ k }: { k: string | null }) => { const st = k ? attStatus(k) : null; return <span className="att-b" style={{ '--c': st ? st[2] : '#A8A29E' } as any}>{st ? st[1] : 'Not marked'}</span>; };

export default function Attendance({ state, staff }: { state: any; staff: any }) {
  const all = Boolean(staffPerms(state, staff).canManageTeam);
  const me = String(staff.email || '').toLowerCase();
  const [view, setView] = useState<string>(() => (state.attView === 'salary' ? 'salary' : all && state.attView === 'team' ? 'team' : 'me'));
  const [month, setMonth] = useState(attToday().slice(0, 7));
  const [day, setDay] = useState<string | null>(null);
  const clients = scoped(state, staff).clients;
  const sub = view === 'salary' ? (all ? 'Monthly salary for all staff, worked out from attendance' : 'Your salary and salary slips — only you and the admin can see them') : view === 'team' ? 'Everyone’s attendance and work — view only' : `${staff.name || ''} · ${staff.email || ''} — only you can see and change your records${all ? ' (and admins can view them)' : ''}`;
  return (
    <div className="wrap attx">
      <div className="ph"><div><h1 className="ttl">Attendance &amp; work</h1><p className="pmut">{sub}</p></div></div>
      <div className="seg sub" role="tablist">
        <button type="button" role="tab" aria-selected={view === 'me'} className={view === 'me' ? 'on' : ''} onClick={() => setView('me')}>My attendance</button>
        {all && <button type="button" role="tab" aria-selected={view === 'team'} className={view === 'team' ? 'on' : ''} onClick={() => setView('team')}>Team (all staff)</button>}
        <button type="button" role="tab" aria-selected={view === 'salary'} className={view === 'salary' ? 'on' : ''} onClick={() => setView('salary')}>{all ? 'Salary' : 'My salary'}</button>
      </div>
      {view === 'me' ? <Mine state={state} staff={staff} me={me} clients={clients} month={month} setMonth={setMonth} openDay={setDay} />
        : view === 'team' ? <Team state={state} me={me} month={month} setMonth={setMonth} openDay={setDay} />
        : all ? <SalTeam state={state} staff={staff} month={month} setMonth={setMonth} /> : <SalMine state={state} me={me} />}
      {day && <DayForm state={state} staff={staff} me={me} date={day} clients={clients} close={() => setDay(null)} />}
    </div>
  );
}

function Sum({ s }: { s: any }) {
  return <div className="att-sum">{[['Present', s.present], ['Half days', s.half], ['Leave', s.leave], ['Absent', s.absent], ['Hours', fmtH(s.hours)], ['Work entries', s.entries]].map(([l, v]) => <div key={l}><small>{l}</small><b>{v}</b></div>)}</div>;
}
const cname = (state: any, id: string) => ((state.clients || []).find((c: any) => c.id === id) || {}).name || '';

function MonthTable({ state, email, month, openDay }: { state: any; email: string; month: string; openDay?: (d: string) => void }) {
  const today = attToday();
  const days = attMonthDays(month).filter(d => d <= today).reverse();
  return (
    <div className="att-t">
      <div className="att-r att-h" aria-hidden="true"><span>Date</span><span>Status</span><span>In</span><span>Out</span><span>Hours</span><span>Work done</span></div>
      {days.map(d => {
        const r = attGet(state, email, d); const dt = new Date(d + 'T00:00');
        const body = <>
          <span><b>{dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</b> <em>{dt.toLocaleDateString('en-IN', { weekday: 'short' })}</em></span>
          <span>{r ? <Badge k={r.status} /> : <span className="mut">Not marked</span>}</span>
          <span data-l="In">{r && r.inAt ? hhmm(r.inAt) : '—'}</span><span data-l="Out">{r && r.outAt ? hhmm(r.outAt) : '—'}</span><span data-l="Hours">{fmtH(attHours(r))}</span>
          <span className="att-w">{r && ((r.work || []).length || r.note) ? <>{(r.work || []).map((w: any) => <span key={w.id}>{w.text}{w.clientId ? <em> ({cname(state, w.clientId)})</em> : null}</span>)}{r.note ? <em>Note: {r.note}</em> : null}</> : <span className="mut">—</span>}</span>
        </>;
        return openDay ? <button type="button" key={d} className="att-r" onClick={() => openDay(d)} aria-label={`Edit ${dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}`}>{body}</button> : <div key={d} className="att-r">{body}</div>;
      })}
    </div>
  );
}

function Mine({ state, staff, me, clients, month, setMonth, openDay }: any) {
  const today = attToday(); const r = attGet(state, me, today);
  const [w, setW] = useState({ text: '', clientId: '', hours: '' });
  return (
    <>
      <div className="att-grid">
        <section className="card">
          <h3><span>Today · {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</span>{r ? <Badge k={r.status} /> : null}</h3>
          <div className="att-clock"><div><small>Checked in</small><b>{r && r.inAt ? hhmm(r.inAt) : '—'}</b></div><div><small>Checked out</small><b>{r && r.outAt ? hhmm(r.outAt) : '—'}</b></div><div><small>Hours</small><b>{fmtH(attHours(r))}</b></div></div>
          <div className="acts">
            {!r || !r.inAt ? <button type="button" className="btn pri" onClick={() => checkIn(staff)}>✓ Check in now</button> : !r.outAt ? <button type="button" className="btn pri" onClick={() => checkOut(staff)}>Check out now</button> : <span className="mut">Day complete.</span>}
            <select className="inp" aria-label="Today’s status" value={r ? r.status : ''} onChange={e => setTodayStatus(staff, e.target.value)}>{!r && <option value="" disabled>Today’s status…</option>}{ATT_STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <button type="button" className="btn" onClick={() => openDay(today)}>Edit today</button>
          </div>
        </section>
        <section className="card">
          <h3>What I worked on today</h3>
          <form className="att-wf" onSubmit={e => { e.preventDefault(); if (!w.text.trim()) return; addWork(staff, w.text, w.clientId, w.hours); setW({ text: '', clientId: w.clientId, hours: '' }); }}>
            <input className="inp" aria-label="Work done" required value={w.text} onChange={e => setW({ ...w, text: e.target.value })} placeholder="e.g. Site visit Baner — checked carpentry, measured kitchen" />
            <select className="inp" aria-label="Client / project" value={w.clientId} onChange={e => setW({ ...w, clientId: e.target.value })}><option value="">— General / no client —</option>{clients.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <input className="inp" aria-label="Hours" type="number" inputMode="decimal" min={0} step={0.25} placeholder="Hours" value={w.hours} onChange={e => setW({ ...w, hours: e.target.value })} />
            <button type="submit" className="btn pri">Add</button>
          </form>
          <div className="att-wl">{r && (r.work || []).length ? r.work.map((x: any) => <div key={x.id} className="att-wi"><span>• {x.text}{x.clientId ? <em> · {cname(state, x.clientId)}</em> : null}{x.hours ? <em> · {x.hours} h</em> : null}</span><button type="button" className="btn sm g" aria-label={`Remove ${x.text}`} onClick={() => removeWork(staff, today, x.id)}>✕</button></div>) : <p className="none">Nothing added yet today.</p>}</div>
        </section>
      </div>
      <section className="card">
        <h3><span>My month</span><input className="inp mo" type="month" aria-label="Month" value={month} onChange={e => setMonth(e.target.value || attToday().slice(0, 7))} /></h3>
        <Sum s={attSummary(state, me, month)} />
        <MonthTable state={state} email={me} month={month} openDay={openDay} />
      </section>
    </>
  );
}

function Team({ state, me, month, setMonth, openDay }: any) {
  const staff = state.staff || [];
  const [date, setDate] = useState(attToday());
  const [pick, setPick] = useState<string>(() => String((staff[0] || {}).email || '').toLowerCase());
  return (
    <>
      <section className="card">
        <h3><span>Day board</span><input className="inp mo" type="date" aria-label="Day" value={date} max={attToday()} onChange={e => setDate(e.target.value || attToday())} /></h3>
        <div className="att-t team">
          <div className="att-r att-h" aria-hidden="true"><span>Staff</span><span>Status</span><span>In</span><span>Out</span><span>Hours</span><span>Work done</span></div>
          {staff.map((s: any) => { const e = s.email.toLowerCase(); const r = attGet(state, e, date); return (
            <button type="button" key={s.id || e} className="att-r" onClick={() => { setPick(e); setMonth(date.slice(0, 7)); setTimeout(() => document.querySelector('.att-month')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); }}>
              <span><b>{s.name}</b><em>{s.email}</em></span><span><Badge k={r ? r.status : null} /></span>
              <span data-l="In">{r && r.inAt ? hhmm(r.inAt) : '—'}</span><span data-l="Out">{r && r.outAt ? hhmm(r.outAt) : '—'}</span><span data-l="Hours">{fmtH(attHours(r))}</span>
              <span className="att-w">{r && (r.work || []).length ? r.work.map((w: any) => <span key={w.id}>{w.text}{w.clientId ? <em> ({cname(state, w.clientId)})</em> : null}</span>) : <span className="mut">—</span>}</span>
            </button>); })}
        </div>
      </section>
      <section className="card att-month">
        <h3><span>Month for</span><span className="h-acts">
          <select className="inp" aria-label="Staff" value={pick} onChange={e => setPick(e.target.value)}>{staff.map((s: any) => <option key={s.email} value={s.email.toLowerCase()}>{s.name}</option>)}</select>
          <input className="inp mo" type="month" aria-label="Month" value={month} onChange={e => setMonth(e.target.value || attToday().slice(0, 7))} />
          <button type="button" className="btn sm" onClick={() => attCsv(state, pick, month)}>Download month (Excel CSV)</button>
        </span></h3>
        <Sum s={attSummary(state, pick, month)} />
        <MonthTable state={state} email={pick} month={month} openDay={pick === me ? openDay : undefined} />
      </section>
    </>
  );
}

function DayForm({ state, staff, me, date, clients, close }: any) {
  const r = attGet(state, me, date);
  const [d, setD] = useState<DayDraft>(() => ({ status: r ? r.status : 'present', inT: r ? toTime(r.inAt) : '', outT: r ? toTime(r.outAt) : '', note: r ? r.note || '' : '', work: JSON.parse(JSON.stringify((r && r.work) || [])) }));
  const setW = (id: string, k: string, v: string) => setD({ ...d, work: d.work.map(w => (w.id === id ? { ...w, [k]: v } : w)) });
  const save = () => { const err = saveDay(staff, date, d); if (err) { toast(err); return; } close(); };
  return (
    <Dialog title={new Date(date + 'T00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} onClose={close}>
      <form onSubmit={e => { e.preventDefault(); save(); }}>
        <div className="fgrid">
          <label className="fl wide"><small>Status</small><select className="inp full" value={d.status} onChange={e => setD({ ...d, status: e.target.value })}>{ATT_STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="fl"><small>Check-in time</small><input className="inp full" type="time" value={d.inT} onChange={e => setD({ ...d, inT: e.target.value })} /></label>
          <label className="fl"><small>Check-out time</small><input className="inp full" type="time" value={d.outT} onChange={e => setD({ ...d, outT: e.target.value })} /></label>
          <label className="fl wide"><small>Note (optional)</small><input className="inp full" value={d.note} onChange={e => setD({ ...d, note: e.target.value })} placeholder="e.g. Doctor visit in the morning" /></label>
        </div>
        <h4 className="att-wh">Work done</h4>
        {d.work.length ? d.work.map(w => (
          <div key={w.id} className="att-dw">
            <input className="inp" aria-label="What did you do?" value={w.text} placeholder="What did you do?" onChange={e => setW(w.id, 'text', e.target.value)} />
            <select className="inp" aria-label="Client" value={w.clientId} onChange={e => setW(w.id, 'clientId', e.target.value)}><option value="">— General —</option>{clients.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <input className="inp" aria-label="Hours" type="number" min={0} step={0.25} value={w.hours} placeholder="Hrs" onChange={e => setW(w.id, 'hours', e.target.value)} />
            <button type="button" className="btn sm g" aria-label="Remove" onClick={() => setD({ ...d, work: d.work.filter(x => x.id !== w.id) })}>✕</button>
          </div>)) : <p className="none">No work added for this day.</p>}
        <button type="button" className="btn sm" onClick={() => setD({ ...d, work: [...d.work, { id: uid('w'), text: '', clientId: '', hours: '' }] })}><Icon name="plus" size={16}/>Add work</button>
        <div className="dlg-acts">
          {r && <button type="button" className="btn g danger" onClick={() => { clearDay(staff, date); close(); }}>Clear this day</button>}
          <span className="sp" /><button type="button" className="btn" onClick={close}>Cancel</button><button type="submit" className="btn pri">Save</button>
        </div>
      </form>
    </Dialog>
  );
}

/** Number box that saves when you leave it (like the studio app's change event). */
function Num({ value, onSave, label, ...rest }: any) {
  const [v, setV] = useState(String(value ?? ''));
  const [seen, setSeen] = useState(String(value ?? ''));
  if (String(value ?? '') !== seen) { setSeen(String(value ?? '')); setV(String(value ?? '')); }
  return <input className="inp" type="number" aria-label={label} value={v} onChange={e => setV(e.target.value)} onBlur={() => { if (v !== seen) onSave(v); }} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} {...rest} />;
}

function SalTeam({ state, staff, month, setMonth }: any) {
  const set = salSettings(state);
  const rows = (state.staff || []).map((st: any) => ({ st, k: salCalc(state, st.email, month) as any }));
  const total = rows.reduce((a: number, x: any) => a + x.k.net, 0), paid = rows.filter((x: any) => x.k.paid).reduce((a: number, x: any) => a + x.k.net, 0);
  const [pay, setPay] = useState<string | null>(null);
  const [doc, setDoc] = useState<Spec | null>(null);
  return (
    <section className="card">
      {doc && <DocPreview state={state} spec={doc} close={() => setDoc(null)} />}
      <h3><span>Salary · {monthTitle(month)}</span><span className="h-acts"><input className="inp mo" type="month" aria-label="Month" value={month} onChange={e => setMonth(e.target.value || attToday().slice(0, 7))} /><button type="button" className="btn sm" onClick={() => salCsv(state, month)}>Download (Excel CSV)</button></span></h3>
      <div className="sal-set">
        <label><small>Working days per month</small><Num label="Working days per month" min={20} max={31} value={set.basis} onSave={(v: string) => setSalSetting('basis', v)} /></label>
        <label><small>Paid leaves per month</small><Num label="Paid leaves per month" min={0} max={10} step={0.5} value={set.paidLeaves} onSave={(v: string) => setSalSetting('paidLeaves', v)} /></label>
        <p className="mut sm">Loss-of-pay days = absent + half days × ½ + leave beyond the paid leaves. You can change it for anyone.</p>
      </div>
      <div className="att-sum three"><div><small>Total to pay</small><b>{formatINR(total)}</b></div><div><small>Paid</small><b className="amt in">{formatINR(paid)}</b></div><div><small>Still to pay</small><b>{formatINR(total - paid)}</b></div></div>
      <div className="sal-t">
        {rows.map(({ st, k }: any) => { const e = st.email.toLowerCase(); const ro = k.paid; return (
          <div key={e} className={'sal-r' + (ro ? ' paid' : '')}>
            <div className="sal-who"><b>{st.name}</b><small>{st.role || ''}</small><small>{k.present} present · {k.half} half · {k.leave} leave · {k.absent} absent</small></div>
            <label><small>Monthly salary</small><Num label={`Monthly salary for ${st.name}`} min={0} step={500} value={k.monthly || ''} placeholder="₹ per month" disabled={ro} onSave={(v: string) => setMonthly(e, v)} /></label>
            <label><small>Loss-of-pay days</small><Num label={`Loss-of-pay days for ${st.name}`} min={0} step={0.5} value={k.lop} disabled={ro} title={`Worked out: ${k.autoLop} day(s)`} onSave={(v: string) => setRunField(e, month, 'lop', v)} /><em>− {formatINR(k.lopAmt)}</em></label>
            <label><small>Bonus / incentive</small><Num label={`Bonus for ${st.name}`} min={0} step={100} value={k.bonus || ''} placeholder="0" disabled={ro} onSave={(v: string) => setRunField(e, month, 'bonus', v)} /></label>
            <label><small>Deductions / advance</small><Num label={`Deductions for ${st.name}`} min={0} step={100} value={k.deduct || ''} placeholder="0" disabled={ro} onSave={(v: string) => setRunField(e, month, 'deduct', v)} /></label>
            <div className="sal-net"><small>Net pay</small><b>{formatINR(k.net)}</b>{k.paid ? <em className="amt in">Paid {fmtDay(k.run.paidOn)}</em> : null}</div>
            <div className="acts">
              {k.monthly ? <button type="button" className="btn sm" onClick={() => setDoc(salSlipSpec(state, e, month))}>Slip</button> : null}
              {k.paid ? <button type="button" className="linkbtn" onClick={() => unpaySalary(e, month)}>Undo paid</button> : k.monthly ? <button type="button" className="btn sm pri" onClick={() => setPay(e)}>Mark paid</button> : null}
            </div>
          </div>); })}
      </div>
      <p className="mut sm">Per-day rate = monthly salary ÷ {set.basis}. Once marked paid, that month's figures are kept as they were paid.</p>
      {pay && <SalPay state={state} staff={staff} email={pay} month={month} close={() => setPay(null)} />}
    </section>
  );
}

function SalPay({ state, staff, email, month, close }: any) {
  const st = (state.staff || []).find((x: any) => x.email.toLowerCase() === email) || { name: email };
  const k: any = salCalc(state, email, month);
  const [p, setP] = useState({ date: getDateOffset(0), mode: SAL_MODES[0], ref: '', note: k.note });
  return (
    <Dialog title={`Pay ${st.name} · ${monthTitle(month)}`} onClose={close}>
      <form onSubmit={e => { e.preventDefault(); paySalary(email, month, p, staff); close(); }}>
        <p className="pnote"><b>Net pay {formatINR(k.net)}</b> · {formatINR(k.monthly)} − {formatINR(k.lopAmt)} loss of pay{k.bonus ? ` + ${formatINR(k.bonus)} bonus` : ''}{k.deduct ? ` − ${formatINR(k.deduct)} deductions` : ''}</p>
        <div className="fgrid">
          <label className="fl"><small>Paid on</small><input className="inp full" type="date" value={p.date} onChange={e => setP({ ...p, date: e.target.value })} /></label>
          <label className="fl"><small>Mode</small><select className="inp full" value={p.mode} onChange={e => setP({ ...p, mode: e.target.value })}>{SAL_MODES.map(m => <option key={m}>{m}</option>)}</select></label>
          <label className="fl wide"><small>Reference (optional)</small><input className="inp full" value={p.ref} onChange={e => setP({ ...p, ref: e.target.value })} placeholder="UTR / UPI ref / cheque no." /></label>
          <label className="fl wide"><small>Note (optional)</small><input className="inp full" value={p.note} onChange={e => setP({ ...p, note: e.target.value })} placeholder="e.g. Diwali bonus included" /></label>
        </div>
        <div className="dlg-acts"><button type="button" className="btn" onClick={close}>Cancel</button><button type="submit" className="btn pri">Mark as paid</button></div>
      </form>
    </Dialog>
  );
}

function SalMine({ state, me }: any) {
  const [doc, setDoc] = useState<Spec | null>(null);
  const prof = salProfile(state, me);
  if (!prof || !Number(prof.monthly)) return <section className="card none">Your salary hasn't been set up yet. Ask the admin to add it.</section>;
  const months: string[] = []; const d = new Date(); d.setDate(1);
  for (let i = 0; i < 12; i++) { months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); d.setMonth(d.getMonth() - 1); }
  const shown = months.filter(m => { const k: any = salCalc(state, me, m); return k.paid || salRun(state, me, m) || (state.attendance || []).some((r: any) => r.email === me && String(r.date).startsWith(m)); });
  return (
    <section className="card">
      {doc && <DocPreview state={state} spec={doc} close={() => setDoc(null)} />}
      <h3>My salary · {formatINR(prof.monthly)} per month</h3>
      <div className="sal-t">
        {shown.length ? shown.map(m => { const k: any = salCalc(state, me, m); return (
          <div key={m} className="sal-r mine">
            <div className="sal-who"><b>{monthTitle(m)}</b><small>{k.present} present · {k.half} half · {k.leave} leave · {k.absent} absent</small></div>
            <div><small>Loss of pay</small><span>{k.lop} day{k.lop === 1 ? '' : 's'} (− {formatINR(k.lopAmt)})</span></div>
            <div><small>Bonus</small><span>{k.bonus ? formatINR(k.bonus) : '—'}</span></div>
            <div><small>Deductions</small><span>{k.deduct ? formatINR(k.deduct) : '—'}</span></div>
            <div className="sal-net"><small>Net pay</small><b>{formatINR(k.net)}</b></div>
            <div>{k.paid ? <span className="att-b" style={{ '--c': '#0F7457' } as any}>Paid {fmtDay(k.run.paidOn)}</span> : <span className="att-b" style={{ '--c': '#B45309' } as any}>Not paid yet</span>}</div>
            <div className="acts"><button type="button" className="btn sm" onClick={() => setDoc(salSlipSpec(state, me, m))}>Slip</button></div>
          </div>); }) : <p className="none">No months yet.</p>}
      </div>
    </section>
  );
}
