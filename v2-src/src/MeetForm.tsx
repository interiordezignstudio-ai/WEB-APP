/* eslint-disable @typescript-eslint/no-explicit-any */
// First meeting form on a lead (the studio's Client Meeting Questionnaire): tick the answers, see the lead score,
// save it to the lead, and make the client PDF (meeting summary).
import { useState } from 'react';
import WorkPicker from './WorkPicker';
import Dialog from './ui/Dialog';
import DocPreview from './DocPreview';
import { toast } from './lib/save';
import { MF_SECTIONS, mfHas, mfSave, mfScore, mfSend, mfSpec, mfStart, type MfField } from './lib/meetform';

export function MeetFormSection({ l, open, preview, send }: { l: any; open: () => void; preview: () => void; send: () => void }) {
  const has = mfHas(l); const f = l.meetForm || {};
  const s = has ? mfScore(f.a || {}) : null; const band = has ? (f.a.quality || s!.band) : '';
  return (
    <div className="ld-sec mf-sec">
      <div className="ld-sec-h"><h3>First meeting form{has && <span className="mut"> · {new Date(f.date + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}{f.sentAt ? ' · sent to client' : ''}</span>}</h3>
        <button type="button" className={'btn sm' + (has ? '' : ' pri')} onClick={open}>{has ? 'Open form' : '+ Fill meeting form'}</button></div>
      {has ? <div className="mf-sum">
        <span className={'mf-band ' + band.toLowerCase()}>{band} · {s!.total}/100</span>
        <span className="pmut0">{[f.a.ptype, (f.a.areas || []).length ? `${f.a.areas.length} area${f.a.areas.length === 1 ? '' : 's'}` : '', f.a.budget, f.a.start ? 'start ' + f.a.start.toLowerCase() : ''].filter(Boolean).join(' · ')}</span>
        <span className="sp" />
        <button type="button" className="btn sm" onClick={preview}>View PDF</button>
        <button type="button" className="btn sm pri" onClick={send}>Send PDF to client</button>
      </div> : <p className="pmut0">The questions we ask at the first meeting — fill them on the phone at the site, and send the client a summary PDF after.</p>}
    </div>
  );
}

export default function MeetForm({ state, l, staff, name, close }: { state: any; l: any; staff: any; name: (e: string) => string; close: () => void }) {
  const [f, setF] = useState(() => mfStart(l, staff, name));
  const [doc, setDoc] = useState<any>(null);
  const first = !mfHas(l);
  const set = (k: string, v: any) => setF(x => ({ ...x, a: { ...x.a, [k]: v } }));
  const s = mfScore(f.a);
  const band = f.a.quality || s.band;
  const save = (then: 'close' | 'send' | 'pdf') => {
    if (!String(f.a.name || '').trim()) { toast('Add the client name'); return; }
    if (!mfSave(l.id, staff, f, first)) { toast('Could not save. Please try again.'); return; }
    toast('Meeting form saved');
    const fresh = { ...l, name: String(f.a.name).trim(), phone: l.phone || f.a.phone, meetForm: { ...f } };
    if (then === 'pdf') { setDoc(mfSpec(state, fresh, staff, name)); return; }
    close();
    if (then === 'send') mfSend(state, fresh, staff, name);
  };
  const field = (fd: MfField) => {
    const v = f.a[fd.k];
    if (fd.k==='services') return <div className="fl wide mf-f" key={fd.k}><small>{fd.label}</small>
      <WorkPicker label={fd.label} options={fd.opts!} selected={v||[]} change={items=>set(fd.k,items)}/>
    </div>;
    if (fd.type === 'one' || fd.type === 'many') {
      const list: string[] = fd.type === 'many' ? (v || []) : [];
      return <div className="fl wide mf-f" key={fd.k}><small>{fd.label}</small><div className="chips">{fd.opts!.map(o => {
        const on = fd.type === 'many' ? list.includes(o) : v === o;
        return <button type="button" key={o} className={'chip' + (on ? ' on' : '')} aria-pressed={on}
          onClick={() => set(fd.k, fd.type === 'many' ? (on ? list.filter(x => x !== o) : [...list, o]) : (on ? '' : o))}>{o}</button>;
      })}</div></div>;
    }
    if (fd.type === 'text') return <label className="fl wide mf-f" key={fd.k}><small>{fd.label}</small><textarea className="inp full ta" rows={2} value={v || ''} onChange={e => set(fd.k, e.target.value)} /></label>;
    return <label className="fl mf-f" key={fd.k}><small>{fd.label}</small><input className="inp full" type={fd.type === 'date' ? 'date' : fd.k === 'email' ? 'email' : fd.k === 'phone' ? 'tel' : 'text'} value={v || ''} placeholder={fd.ph} onChange={e => set(fd.k, e.target.value)} /></label>;
  };
  return (
    <Dialog title={`First meeting — ${l.name}`} onClose={close} wide>
      <div className="mf-top">
        <label className="fl"><small>Meeting date</small><input className="inp" type="date" value={f.date} onChange={e => setF(x => ({ ...x, date: e.target.value }))} /></label>
        <p className="mf-how pmut0">Tick the client's answers. The lead score (out of 100) works itself out from budget, timeline, decision maker, scope, buying intent and site readiness.</p>
      </div>
      {MF_SECTIONS.map((sec, i) => (
        <section className={'mf-card' + (sec.internal ? ' internal' : '')} key={sec.id} aria-labelledby={'mf-' + sec.id}>
          <h3 id={'mf-' + sec.id}><span>{i + 1}</span>{sec.title}{sec.internal && <em>Team only — not in the client PDF</em>}</h3>
          <div className="fgrid">{sec.fields.map(field)}</div>
        </section>
      ))}
      <div className="mf-acts">
        <div className="mf-score" aria-live="polite" title={s.parts.map(p => `${p[0]} ${p[2] ?? '–'}/${p[1]}`).join(' · ')}><b className={'mf-band ' + band.toLowerCase()}>{s.total}/100 · {band}</b><span>{s.answered < 6 ? `${6 - s.answered} scoring question${6 - s.answered === 1 ? '' : 's'} left` : 'Lead score'}</span></div>
        <button type="button" className="btn" onClick={() => save('pdf')}><span className="mf-long">Save &amp; view PDF</span><span className="mf-short">PDF</span></button>
        <button type="button" className="btn" onClick={() => save('close')}>Save</button>
        <button type="button" className="btn pri" onClick={() => save('send')}><span className="mf-long">Save &amp; send to client</span><span className="mf-short">Send</span></button>
      </div>
      {doc && <DocPreview state={state} spec={doc} close={() => { setDoc(null); close(); }} />}
    </Dialog>
  );
}

