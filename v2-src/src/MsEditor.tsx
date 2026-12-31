/* eslint-disable @typescript-eslint/no-explicit-any */
// Edit a client's payment schedule — same as the studio app's "✎ Edit schedule" (token, milestones, %, default for new clients).
import { useState } from 'react';
import Dialog from './ui/Dialog';
import { formatINR } from './lib/home';
import { toast, uid } from './lib/save';
import { clientFinance } from './lib/clients';
import { type MsRow, fmtPct, msBase, msCheck, msEditorStart, msOrphans, msRowsTotal, saveMsSchedule, useDefaultSchedule } from './lib/payments';
import { Icon } from './icons';

export default function MsEditor({ c, state, close }: { c: any; state: any; close: () => void }) {
  const [start] = useState(() => msEditorStart(state, c));
  const [rows, setRows] = useState<MsRow[]>(start.rows);
  const [token, setToken] = useState<any>(start.token);
  const [asDefault, setAsDefault] = useState(false);
  const fin = clientFinance(state, c); const base = msBase(state, c, fin);
  const tot = msRowsTotal(rows); const okTot = Math.abs(tot - 100) < 0.01;
  const set = (id: string, k: 'name' | 'pct', v: any) => setRows(x => x.map(r => (r.id === id ? { ...r, [k]: v } : r)));
  const move = (i: number, dir: number) => setRows(x => { const j = i + dir; if (j < 0 || j >= x.length) return x; const y = x.slice(); const [r] = y.splice(i, 1); y.splice(j, 0, r); return y; });
  const save = () => {
    const err = msCheck(rows); if (err) { toast(err); return; }
    const [n, orphan] = msOrphans(state, c, rows);
    if (orphan && !window.confirm(`Remove ${n} milestone${n === 1 ? '' : 's'}?\n\n${orphan} payment${orphan === 1 ? '' : 's'} recorded against ${n === 1 ? 'it' : 'them'} will no longer be linked to a milestone (the money stays recorded).`)) return;
    if (saveMsSchedule(c.id, rows, token, asDefault)) close();
  };
  return (
    <Dialog title="Payment schedule" onClose={close} wide>
      <p className="mut sm">{c.name}{base ? ` · ${base !== fin.estimateValue ? 'estimate without design & PM fees' : 'estimate'} ${formatINR(base)}` : ''}{start.own ? '' : ' · now using the studio default'}</p>
      <div className="mse-token">
        <label className="fl"><small>Token / booking amount (₹)</small><input className="inp full" type="number" inputMode="numeric" min={0} step={1000} value={token} placeholder="0 = no token" onChange={e => setToken(e.target.value === '' ? '' : Math.max(0, Number(e.target.value) || 0))} /></label>
        <span className="mut sm">A fixed amount to book the project, paid first. It is counted in the <b>design fee</b> — not taken off any milestone.</span>
      </div>
      <div className="mse-list">
        <div className="mse-row mse-head"><span>#</span><span>Milestone</span><span>%</span><span>Amount</span><span /></div>
        {rows.map((r, i) => (
          <div className="mse-row" key={r.id}>
            <span className="mse-move"><button type="button" disabled={i === 0} aria-label="Move up" onClick={() => move(i, -1)}>↑</button><button type="button" disabled={i === rows.length - 1} aria-label="Move down" onClick={() => move(i, 1)}>↓</button></span>
            <input className="inp full" aria-label="Milestone" value={r.name} placeholder="e.g. Booking & design advance" onChange={e => set(r.id, 'name', e.target.value)} />
            <input className="inp full" type="number" inputMode="decimal" min={0} max={100} step={0.5} aria-label="Percent" value={r.pct} onChange={e => set(r.id, 'pct', e.target.value === '' ? '' : Number(e.target.value))} />
            <span className="mse-amt">{base ? formatINR(Math.round(base * (Number(r.pct) || 0) / 100)) : '—'}</span>
            <button type="button" className="btn sm g" aria-label="Remove milestone" disabled={rows.length === 1} onClick={() => setRows(x => x.filter(y => y.id !== r.id))}>✕</button>
          </div>
        ))}
      </div>
      <div className="mse-foot">
        <button type="button" className="btn sm" onClick={() => { const left = Math.max(0, Math.round((100 - tot) * 100) / 100); setRows(x => [...x, { id: uid('ms'), name: '', pct: left || '', oldLabel: '' }]); }}><Icon name="plus" size={16}/>Add milestone</button>
        <b className={'amt ' + (okTot ? 'in' : 'out')}>Total {fmtPct(tot)}%{okTot ? ' ✓' : ' — must be 100%'}</b>
      </div>
      <label className="chk-row"><input type="checkbox" checked={asDefault} onChange={e => setAsDefault(e.target.checked)} /> Also make this the default for new clients</label>
      <div className="dlg-acts">
        {start.own && <button type="button" className="btn mse-reset" onClick={() => { if (window.confirm('Use the studio default schedule for this client?') && useDefaultSchedule(c.id)) close(); }}>Use studio default</button>}
        <button type="button" className="btn" onClick={close}>Cancel</button>
        <button type="button" className="btn pri" onClick={save}>Save schedule</button>
      </div>
    </Dialog>
  );
}
