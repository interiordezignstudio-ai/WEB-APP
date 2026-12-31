/* eslint-disable @typescript-eslint/no-explicit-any */
// "Send WhatsApp" with the studio's saved messages, and the editor for those messages — as the studio app's WhatsApp window.
import { useRef, useState } from 'react';
import Dialog from './ui/Dialog';
import { toast } from './lib/save';
import { WA_FIELDS, type WaCtx, defaultWaTemplates, hasBlanks, saveWaTemplates, tplFor, waAudience, waFill, waLink, waLogSent, waPerson, waTemplatesOf } from './lib/wa';
import { phoneDigits } from './lib/leads';
import { whatsappLink } from './lib/clients';
import { Icon } from './icons';

export async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall back */ }
  const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; } ta.remove(); return ok;
}

/** ctx = who to send to (null opens the editor only). tplId = message to start with; text = a ready message (no saved message picked). */
export default function WaSend({ state, staff, ctx, tplId, text, close }: { state: any; staff: any; ctx: WaCtx | null; tplId?: string; text?: string; close: () => void }) {
  const person = waPerson(state, ctx);
  const tpls = waTemplatesOf(state);
  const pickFirst = (list: any[], want?: string) => { const mine = list.filter(t => tplFor(t) === waAudience(person)); return mine.find(t => t.id === want) || mine[0] || null; };
  const [cur, setCur] = useState<string>(() => (text != null ? '' : (pickFirst(tpls, tplId) || { id: '' }).id));
  const [msg, setMsg] = useState<string>(() => { if (text != null) return text; const f = pickFirst(tpls, tplId); return f ? waFill(state, f.body, person, staff) : ''; });
  const [drafts, setDrafts] = useState<any[] | null>(() => (ctx ? null : JSON.parse(JSON.stringify(tpls))));

  if (drafts) return <WaManage drafts={drafts} setDrafts={setDrafts} close={close} back={ctx ? () => setDrafts(null) : null} saved={list => {
    if (!ctx) { close(); return; }
    const f = pickFirst(list, cur); setCur(f ? f.id : ''); setMsg(f ? waFill(state, f.body, person, staff) : ''); setDrafts(null);
  }} />;

  if (!person || !person.phone) return <Dialog title="Send WhatsApp" onClose={close}><p className="pmut0">No phone number saved for this person.</p></Dialog>;
  const mine = tpls.filter(t => tplFor(t) === waAudience(person));
  const pick = (id: string) => { const t = tpls.find(x => x.id === id); setCur(id); setMsg(t ? waFill(state, t.body, person, staff) : ''); if (!t) setTimeout(() => document.getElementById('wa-text')?.focus(), 30); };
  const sent = (how: 'send' | 'blank') => { if (ctx) waLogSent(ctx, cur, how, staff); setTimeout(close, 300); };
  const copy = async () => { const ok = await copyText(msg); toast(ok ? 'Message copied. Paste it in WhatsApp.' : 'Could not copy. Select the text and copy it.'); if (ok && ctx) waLogSent(ctx, cur, 'copy', staff); };
  return (
    <Dialog title="Send WhatsApp" onClose={close}>
      <div className="wa-who"><b>{person.name}</b><a href={'tel:' + phoneDigits(person.phone)}>{person.phone}</a></div>
      <small className="wa-q">Choose a message</small>
      <div className="wa-pick" role="group" aria-label="Saved messages">
        {mine.map(t => <button type="button" key={t.id} className={t.id === cur ? 'on' : ''} aria-pressed={t.id === cur} onClick={() => pick(t.id)}>{t.title}</button>)}
        <button type="button" className={cur === '' ? 'on' : ''} aria-pressed={cur === ''} onClick={() => pick('')}>Blank message</button>
      </div>
      <label className="fl wide"><small>Message (you can change it before sending)</small><textarea id="wa-text" className="inp full" rows={7} value={msg} onChange={e => setMsg(e.target.value)} /></label>
      {hasBlanks(msg) && <div className="wa-warn">Fill in the parts in [brackets] before sending.</div>}
      <div className="dlg-acts">
        <button type="button" className="btn" onClick={copy}>Copy message</button>
        <a className="btn pri" href={waLink(person.phone, msg)} target="_blank" rel="noopener noreferrer" onClick={() => sent('send')}>Send on WhatsApp</a>
      </div>
      <div className="wa-foot">
        <a href={whatsappLink(person.phone)} target="_blank" rel="noopener noreferrer" onClick={() => sent('blank')}>Open chat without a message</a>
        <button type="button" className="linkbtn" onClick={() => setDrafts(JSON.parse(JSON.stringify(tpls)))}>✎ Edit saved messages</button>
      </div>
    </Dialog>
  );
}

function WaManage({ drafts, setDrafts, close, back, saved }: { drafts: any[]; setDrafts: (d: any[]) => void; close: () => void; back: (() => void) | null; saved: (list: any[]) => void }) {
  const last = useRef<HTMLTextAreaElement | null>(null);
  const upd = (i: number, patch: any) => setDrafts(drafts.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const insert = (tag: string) => {
    const f = last.current && document.body.contains(last.current) ? last.current : document.querySelector<HTMLTextAreaElement>('.wa-edit textarea');
    if (!f) return; const i = Number(f.dataset.i);
    const s0 = f.selectionStart ?? f.value.length, s1 = f.selectionEnd ?? f.value.length;
    upd(i, { body: f.value.slice(0, s0) + tag + f.value.slice(s1) });
    setTimeout(() => { f.focus(); const p = s0 + tag.length; f.setSelectionRange(p, p); }, 0);
  };
  const move = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= drafts.length) return; const n = drafts.slice(); [n[i], n[j]] = [n[j], n[i]]; setDrafts(n); };
  const add = () => { setDrafts([...drafts, { id: '', title: '', body: 'Hi {first_name}, ' }]); setTimeout(() => { const l = document.querySelectorAll<HTMLInputElement>('.wa-edit input'); l[l.length - 1]?.focus(); }, 30); };
  const reset = () => { if (!window.confirm('Put back the starter messages? Your own messages are kept.')) return; const have = new Set(drafts.map(x => x.id)); setDrafts([...drafts, ...defaultWaTemplates().filter(x => !have.has(x.id))]); };
  const save = () => { const list = saveWaTemplates(drafts); if (list) saved(list); };
  return (
    <Dialog title="Saved WhatsApp messages" onClose={close} wide>
      <p className="pmut0">Edit, add or delete messages. Tap a tag to insert it. It is filled in automatically for each person.</p>
      <div className="wa-tags">{WA_FIELDS.map(([k, lbl]) => <button type="button" key={k} title={k} onMouseDown={e => e.preventDefault()} onClick={() => insert(k)}>{lbl}</button>)}</div>
      <div className="wa-edits">
        {drafts.map((t, i) => (
          <div className="wa-edit" key={i}>
            <div className="wa-edit-h">
              <input className="inp" aria-label="Message name" value={t.title} placeholder="Message name, e.g. Site visit confirmation" onChange={e => upd(i, { title: e.target.value })} />
              <button type="button" className="btn sm" disabled={i === 0} aria-label="Move up" onClick={() => move(i, -1)}>↑</button>
              <button type="button" className="btn sm" disabled={i === drafts.length - 1} aria-label="Move down" onClick={() => move(i, 1)}>↓</button>
              <button type="button" className="btn sm danger" onClick={() => setDrafts(drafts.filter((_, j) => j !== i))}>Delete</button>
            </div>
            <textarea className="inp full" rows={4} data-i={i} aria-label="Message text" placeholder="Type the message…" value={t.body} onFocus={e => { last.current = e.target; }} onChange={e => upd(i, { body: e.target.value })} />
            <label className="wa-for">For <select className="inp" value={tplFor(t)} onChange={e => { const n = { ...t }; if (e.target.value === 'vendor') n.for = 'vendor'; else delete n.for; setDrafts(drafts.map((x, j) => (j === i ? n : x))); }}><option value="client">Leads &amp; clients</option><option value="vendor">Vendors &amp; labour</option></select></label>
          </div>
        ))}
        {!drafts.length && <p className="pmut0">No saved messages. Add one below.</p>}
      </div>
      <button type="button" className="btn" onClick={add}><Icon name="plus" size={16}/>Add a message</button>
      <div className="dlg-acts">
        <button type="button" className="btn" onClick={reset}>Restore starter messages</button>
        <span className="sp" />
        <button type="button" className="btn" onClick={back || close}>Cancel</button>
        <button type="button" className="btn pri" onClick={save}>Save messages</button>
      </div>
    </Dialog>
  );
}
