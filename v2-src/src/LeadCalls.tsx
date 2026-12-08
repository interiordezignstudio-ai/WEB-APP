/* eslint-disable @typescript-eslint/no-explicit-any */
// Calls & discussions on a lead (add with any date, edit / delete an entry) and the call log for all leads — as the studio app.
import { useState } from 'react';
import Dialog from './ui/Dialog';
import { scoped } from './lib/access';
import { toast } from './lib/save';
import { CALL_OUTCOMES, CALL_TEXT, DISC_CHANNELS, activityText, addDiscussion, callerName, dayKey, dayTitle, deleteActivity, editActivity, isCallLike, isOutsideCaller, type Caller } from './lib/leads';

const localNow = () => { const now = new Date(); now.setSeconds(0, 0); return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const timeText = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** A team member, or "Someone else (not in team)" with a typed name. */
function CallerPick({ team, value, set, label }: { team: any[]; value: { pick: string; other: string }; set: (v: { pick: string; other: string }) => void; label: string }) {
  return (
    <label className="fl wide"><small>{label}</small>
      <select className="inp full" value={value.pick} onChange={e => set({ ...value, pick: e.target.value })}>
        {team.map(s => <option key={s.email} value={s.email}>{s.name}</option>)}
        <option value="__other">Someone else (not in team)</option>
      </select>
      {value.pick === '__other' && <input className="inp full cp-other" autoFocus aria-label="Their name" placeholder="Their name, e.g. Ramesh (telecaller)" value={value.other} onChange={e => set({ ...value, other: e.target.value })} />}
    </label>
  );
}
const readPick = (v: { pick: string; other: string }): Caller | null => (v.pick !== '__other' ? { by: v.pick, byName: '' } : v.other.trim() ? { by: '', byName: v.other.trim() } : null);

export function AddDiscussion({ l, staff, team, close }: { l: any; staff: any; team: any[]; close: () => void }) {
  const [at, setAt] = useState(localNow());
  const [channel, setChannel] = useState('Call');
  const [outcome, setOutcome] = useState('spoke');
  const [note, setNote] = useState('');
  const [who, setWho] = useState({ pick: staff.email, other: '' });
  const max = localNow();
  const save = () => {
    if (!note.trim()) { toast('Write what was discussed'); document.getElementById('disc-note')?.focus(); return; }
    const d = at ? new Date(at) : new Date();
    if (isNaN(+d)) { toast('Pick the date & time'); return; }
    const w = readPick(who); if (!w) { toast('Type the name of the person who called'); return; }
    if (!addDiscussion(l.id, staff, { at: d, channel, outcome, note: note.trim(), who: w })) return;
    close(); toast(`${channel} on ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} saved`);
  };
  return (
    <Dialog title={`Call / discussion — ${l.name}`} onClose={close}>
      <div className="fgrid">
        <label className="fl"><small>Date &amp; time</small><input className="inp full" type="datetime-local" max={max} value={at} onChange={e => setAt(e.target.value)} /></label>
        <label className="fl"><small>Type</small><select className="inp full" value={channel} onChange={e => setChannel(e.target.value)}>{DISC_CHANNELS.map(c => <option key={c}>{c}</option>)}</select></label>
      </div>
      <CallerPick team={team} value={who} set={setWho} label="Called / handled by" />
      {channel === 'Call' && <label className="fl wide"><small>Call result</small><select className="inp full" value={outcome} onChange={e => setOutcome(e.target.value)}>{Object.entries(CALL_TEXT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
      <label className="fl wide"><small>What was discussed *</small><textarea id="disc-note" className="inp full" rows={5} placeholder="e.g. Client wants 3BHK in Baner done by March. Budget ₹15 L. Asked for 3D of kitchen. Call again on Monday." value={note} onChange={e => setNote(e.target.value)} /></label>
      <div className="dlg-acts"><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn pri" onClick={save}>Save</button></div>
    </Dialog>
  );
}

export function EditEntry({ l, a, staff, team, close }: { l: any; a: any; staff: any; team: any[]; close: () => void }) {
  const [note, setNote] = useState(a.note || '');
  const [outcome, setOutcome] = useState(a.outcome || '');
  const [who, setWho] = useState({ pick: isOutsideCaller(a) ? '__other' : a.by || '', other: isOutsideCaller(a) ? a.byName : '' });
  const save = () => {
    const w = readPick(who); if (!w) { toast('Type the name of the person who called'); return; }
    if (!editActivity(l.id, staff, a.id, { note: note.trim(), outcome, who: w })) return;
    close(); toast('History entry updated');
  };
  const del = () => { if (!window.confirm('Delete this history entry?')) return; if (deleteActivity(l.id, a.id)) { close(); toast('Entry deleted'); } };
  return (
    <Dialog title="Edit history entry" onClose={close}>
      <div className="ee-head"><b>{activityText(a)}</b><span>{callerName(team, a)} · {timeText(a.at)}</span></div>
      <CallerPick team={team} value={who} set={setWho} label={a.type === 'call' || a.channel === 'Call' ? 'Called by' : 'Done by'} />
      {a.type === 'call' && <label className="fl wide"><small>Call result</small><select className="inp full" value={outcome} onChange={e => setOutcome(e.target.value)}>{CALL_OUTCOMES.map(o => <option key={o} value={o}>{CALL_TEXT[o]}</option>)}</select></label>}
      <label className="fl wide"><small>Note</small><textarea className="inp full" rows={4} placeholder="Add or correct the note" value={note} onChange={e => setNote(e.target.value)} /></label>
      <div className="dlg-acts"><button type="button" className="btn danger" onClick={del}>Delete entry</button><span className="sp" /><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn pri" onClick={save}>Save</button></div>
    </Dialog>
  );
}

// the filters stay while the page is open, as in the studio app
let keep: { from: string; to: string; who: string; kind: string } | null = null;
export function CallLog({ state, staff, close, openLead }: { state: any; staff: any; close: () => void; openLead: (id: string) => void }) {
  const today = dayKey(new Date().toISOString());
  const [f, setF] = useState(() => keep || { from: dayKey(new Date(Date.now() - 6 * 86400000).toISOString()), to: today, who: '', kind: 'calls' });
  const team: any[] = state.staff || [];
  const set = (k: string, v: string) => { const n = { ...f, [k]: v }; if (n.from > n.to) n.to = n.from; keep = n; setF(n); };
  const rows: { l: any; a: any; k: string }[] = [];
  scoped(state, staff).leads.forEach((l: any) => (l.activities || []).forEach((a: any) => {
    const k = dayKey(a.at); if (!k || k < f.from || k > f.to) return;
    if (f.kind === 'calls' && !isCallLike(a)) return;
    if (f.kind === 'all' && !(isCallLike(a) || a.type === 'discussion' || a.type === 'meeting' || a.type === 'whatsapp')) return;
    if (f.who === '__other' ? !isOutsideCaller(a) : (f.who && String(a.by || '').toLowerCase() !== f.who.toLowerCase())) return;
    rows.push({ l, a, k });
  }));
  rows.sort((x, y) => String(y.a.at).localeCompare(String(x.a.at)));
  const days = [...new Set(rows.map(r => r.k))];
  const per: Record<string, number> = {};
  rows.forEach(({ a }) => { const k = callerName(team, a) + (isOutsideCaller(a) ? ' (not in team)' : ''); per[k] = (per[k] || 0) + 1; });
  const leadsN = new Set(rows.map(r => r.l.id)).size;
  return (
    <Dialog title="Call log" onClose={close} wide>
      <div className="cl-filters">
        <label className="fl"><small>From</small><input className="inp full" type="date" value={f.from} onChange={e => set('from', e.target.value)} /></label>
        <label className="fl"><small>To</small><input className="inp full" type="date" value={f.to} onChange={e => set('to', e.target.value)} /></label>
        <label className="fl"><small>By</small><select className="inp full" value={f.who} onChange={e => set('who', e.target.value)}><option value="">Everyone</option>{team.map(s => <option key={s.email} value={s.email}>{s.name}</option>)}<option value="__other">Someone else (not in team)</option></select></label>
        <label className="fl"><small>Show</small><select className="inp full" value={f.kind} onChange={e => set('kind', e.target.value)}><option value="calls">Calls only</option><option value="all">Calls, meetings &amp; messages</option></select></label>
      </div>
      {rows.length > 0 && <div className="cl-sum">{Object.entries(per).sort((x, y) => y[1] - x[1]).map(([n, c]) => <span key={n}>{n} <b>{c}</b></span>)}</div>}
      <p className="mut sm"><b className="ink">{rows.length}</b> {f.kind === 'calls' ? (rows.length === 1 ? 'call' : 'calls') : (rows.length === 1 ? 'entry' : 'entries')} · {leadsN} lead{leadsN === 1 ? '' : 's'}</p>
      {days.length ? days.map(dk => { const list = rows.filter(r => r.k === dk); return (
        <div key={dk} className="cl-day">
          <h3>{dayTitle(list[0].a.at)} <span className="mut">· {list.length}</span></h3>
          {list.map(({ l, a }) => (
            <div className="cl-row" key={l.id + a.id}>
              <span className="cl-time">{new Date(a.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>
              <div className="cl-main">
                <div><button type="button" className="linkbtn" onClick={() => { close(); openLead(l.id); }}><b>{l.name}</b></button> <span className="mut">· {activityText(a)}</span> <span className={'ctag' + (isOutsideCaller(a) ? ' outside' : '')}>{callerName(team, a)}{isOutsideCaller(a) ? ' (not in team)' : ''}</span></div>
                {a.note && <p className="pre cl-note">{a.note}</p>}
              </div>
            </div>
          ))}
        </div>
      ); }) : <p className="none">Nothing recorded for these dates.</p>}
    </Dialog>
  );
}
