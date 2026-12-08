/* eslint-disable @typescript-eslint/no-explicit-any */
// Onboarding a client: token payment → welcome email → WhatsApp welcome. Same as the studio app's onboarding window.
import { useState } from 'react';
import Dialog from './ui/Dialog';
import WaSend, { copyText } from './WaSend';
import { PayForm } from './ClientPayments';
import { newDraft } from './lib/payments';
import { formatINR } from './lib/home';
import { fmtDay } from './lib/site';
import { toast } from './lib/save';
import { clientOnboarding, markOnboard, onboardDraft, onboardMailto, saveOnboardTemplate } from './lib/onboard';

function Steps({ ob, c, inline }: { ob: any; c: any; inline?: boolean }) {
  const o = c.onboarding || {};
  const step = (done: boolean, n: number, title: string, sub: string) => <div className={'ob-step' + (done ? ' done' : '')}><span className="ob-num">{done ? '✓' : n}</span><div><b>{title}</b><small>{sub}</small></div></div>;
  return inline ? (
    <div className="ob-steps">
      {step(ob.tokenDone, 1, 'Token payment', ob.token ? `${formatINR(ob.token.amount)} · ${fmtDay(ob.token.date)}` : 'waiting')}
      {step(ob.mailDone, 2, 'Welcome email', ob.mailDone ? 'sent' : 'not sent')}
      {step(ob.waDone, 3, 'WhatsApp welcome', ob.waDone ? 'sent' : 'not sent')}
    </div>
  ) : (
    <div className="ob-steps">
      {step(ob.tokenDone, 1, 'Token received', ob.token ? `${formatINR(ob.token.amount)} · ${fmtDay(ob.token.date)}` : 'not recorded yet')}
      {step(ob.mailDone, 2, 'Onboarding email', ob.mailDone ? 'sent ' + fmtDay(o.mailAt) : 'not sent')}
      {step(ob.waDone, 3, 'WhatsApp welcome', ob.waDone ? 'sent ' + fmtDay(o.waAt) : 'not sent')}
    </div>
  );
}

/** The card on a client's overview while onboarding is not finished. */
export function OnboardCard({ c, state, staff, perms }: { c: any; state: any; staff: any; perms: any }) {
  const [open, setOpen] = useState(false);
  const [pay, setPay] = useState(false);
  const ob = clientOnboarding(state, c);
  if (!perms.canSeeFinance || ob.complete) return null;
  return (
    <section className="card ob-card"><h3>Onboarding</h3>
      <Steps ob={ob} c={c} inline />
      <div className="h-acts ob-acts">
        {!ob.tokenDone && perms.canEditBilling && <button type="button" className="btn sm pri" onClick={() => setPay(true)}>Record token payment</button>}
        <button type="button" className={'btn sm' + (ob.tokenDone ? ' pri' : '')} onClick={() => setOpen(true)}>{ob.tokenDone ? 'Send onboarding email & WhatsApp' : 'Onboarding email & WhatsApp'}</button>
      </div>
      {pay && <PayForm state={state} staff={staff} c={c} id={null} start={{ ...newDraft(state, 'in', c), kind: 'Token' }} close={() => setPay(false)} />}
      {open && <Onboard state={state} staff={staff} clientId={c.id} close={() => setOpen(false)} />}
    </section>
  );
}

/** The onboarding window. */
export default function Onboard({ state, staff, clientId, close }: { state: any; staff: any; clientId: string; close: () => void }) {
  const c = (state.clients || []).find((x: any) => x.id === clientId);
  const [d, setD] = useState(() => (c ? onboardDraft(state, c, staff) : { to: '', subject: '', body: '' }));
  const [sub, setSub] = useState<'' | 'pay' | 'wa'>('');
  const [dTok, setDTok] = useState(() => { const t = c && clientOnboarding(state, c).token; return t ? t.id : ''; });
  if (!c) return null;
  const ob = clientOnboarding(state, c);
  const tokId = ob.token ? ob.token.id : '';
  if (tokId !== dTok) { setDTok(tokId); setD(x => ({ ...onboardDraft(state, c, staff), to: x.to })); }
  if (sub === 'pay') return <PayForm state={state} staff={staff} c={c} id={null} start={{ ...newDraft(state, 'in', c), kind: 'Token' }} follow={false} close={() => setSub('')} />;
  if (sub === 'wa') return <WaSend state={state} staff={staff} ctx={{ kind: 'client', id: c.id }} tplId="wa_onboard" close={() => setSub('')} />;
  const set = (k: 'to' | 'subject' | 'body') => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setD(x => ({ ...x, [k]: e.target.value }));
  return (
    <Dialog title={`Onboard ${c.name}`} onClose={close}>
      <Steps ob={ob} c={c} />
      {!ob.tokenDone && <button type="button" className="btn pri ob-wide" onClick={() => setSub('pay')}>Record token payment</button>}
      <div className="ob-sec">
        <div className="flow-q">Onboarding email</div>
        <label className="fl"><small>To</small><input className="inp full" type="email" value={d.to} onChange={set('to')} placeholder="client@email.com" /></label>
        <label className="fl"><small>Subject</small><input className="inp full" value={d.subject} onChange={set('subject')} /></label>
        <label className="fl"><small>Message</small><textarea className="inp full ta" rows={9} value={d.body} onChange={set('body')} /></label>
        {/\[(amount|date)\]/.test(d.body) && <p className="wa-warn">Fill in the parts in [brackets] before sending.</p>}
        <div className="dlg-acts">
          <button type="button" className="btn" onClick={() => copyText(`Subject: ${d.subject}\n\n${d.body}`).then(ok => toast(ok ? 'Email copied. Paste it into Gmail.' : 'Could not copy'))}>Copy email</button>
          <a className="btn pri" href={onboardMailto(d)} onClick={() => { markOnboard(c.id, 'mailAt', true, d.to); }}>Open in email app</a>
        </div>
        <div className="wa-foot">
          <button type="button" className="linkbtn" onClick={() => markOnboard(c.id, 'mailAt', !ob.mailDone)}>{ob.mailDone ? 'Mark as not sent' : 'Already sent? Mark as sent'}</button>
          <button type="button" className="linkbtn" onClick={() => { if (saveOnboardTemplate(state, c, staff, d.subject, d.body)) toast('Saved as your standard onboarding email'); }}>Save as my standard email</button>
        </div>
      </div>
      <div className="ob-sec">
        <div className="flow-q">WhatsApp welcome</div>
        {c.phone ? <button type="button" className="btn wa ob-wide" onClick={() => setSub('wa')}>Send welcome message on WhatsApp</button> : <p className="pmut0">Add the client's phone number to send a WhatsApp.</p>}
      </div>
    </Dialog>
  );
}
