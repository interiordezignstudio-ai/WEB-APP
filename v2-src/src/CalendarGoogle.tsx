import {useEffect, useState} from 'react';
import Dialog from './ui/Dialog';
import {Icon} from './icons';
import {savedClientId} from './lib/cloud';
import {deliverAnyFile} from './lib/phone';
import {readStudio} from './lib/studio';
import {isTeamManager,signedInStaff} from './lib/access';
import {ical,istToday,mail,niceDay,prettyTime,schedule,retiredKeys,type Slot} from './lib/schedule';
import {applyChange,connectGoogle,loadGoogle,managedEvents,plan,type CalendarSession,type Remote,type Change} from './lib/calendarSync';

const workspace='studio-v1@'+location.host;
const clientKey='studioCalendar.webClient';
const getClient=()=>{try{return localStorage.getItem(clientKey)||savedClientId()}catch{return savedClientId()}};
const titleOf=(x:Change)=>JSON.stringify([x.key,x.op,x.title,x.when,x.guest,x.prior,x.slot?.time,x.slot?.minutes,x.slot?.place,x.remote?.etag]);

export default function CalendarGoogle({state,rows,shown,staff,manager,session,setSession,close}:{
  state:any;rows:Slot[];shown:Slot[];staff:any;manager:boolean;session:CalendarSession|null;
  setSession:(session:CalendarSession|null)=>void;close:()=>void
}){
  const [client,setClient]=useState(getClient);
  const [busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [stage,setStage]=useState<'idle'|'loading'|'ready'>('idle');
  const [remote,setRemote]=useState<Remote[]|null>(null);
  const [chosen,setChosen]=useState<string[]>([]);
  const [review,setReview]=useState(false);
  const [today]=useState(istToday);
  const live=session&&session.expires>Date.now()?session:null;
  const changes=live&&remote?plan(rows,remote,workspace,live.email,today,retiredKeys(state,staff)):[];
  const picked=changes.filter(c=>chosen.includes(titleOf(c))&&c.op!=='Check');
  const ready=rows.filter(e=>e.sync&&e.date>=today);
  const list=shown.filter(e=>e.date);
  const guests=new Set(picked.map(c=>c.guest).filter(Boolean));
  const actions=changes.filter(c=>c.op==='Create'||c.op==='Update');
  useEffect(()=>{if(stage!=='loading')return;let mounted=true;
    loadGoogle().then(()=>{if(mounted)setStage('ready')},e=>{if(mounted){setError(e.message);setStage('idle')}});
    return ()=>{mounted=false};
  },[stage]);
  const run=async(message:string,fn:()=>Promise<void>)=>{
    if(busy)return;
    setBusy(message);setError('');setNotice('');
    try{await fn()}catch(e:any){setError(e?.message||'Calendar could not be reached. Please try again.')}
    finally{setBusy('')}
  };
  async function refresh(s:CalendarSession){
    setReview(false);setChosen([]);setRemote(null);
    setRemote(await managedEvents(s,workspace));
  }
  const connect=()=>run('Connecting…',async()=>{
    const s=await connectGoogle(client.trim());
    setSession(s);try{localStorage.setItem(clientKey,client.trim())}catch{/* optional preference */}
    await refresh(s);
  });
  const sync=()=>run('Syncing…',async()=>{
    if(!live||!remote||!review||!picked.length||!manager)return;
    let count=0;
    try{
      for(const row of picked){
        const state=readStudio(),me=state&&signedInStaff(state);
        if(!me||mail(me.email)!==mail(staff.email)||!isTeamManager(state,me)||me.scope==='Assigned Only')throw new Error('Sign in again to continue.');
        const fresh=plan(schedule(state,me),remote,workspace,live.email,istToday(),retiredKeys(state,me)).find(c=>titleOf(c)===titleOf(row));
        if(!fresh)throw new Error('The schedule changed. Review the latest records before continuing.');
        setBusy('Syncing '+(count+1)+' of '+picked.length+'…');
        await applyChange(live,workspace,fresh);count++;
      }
    }finally{
      setChosen([]);setReview(false);setRemote(null);
      setNotice(count+' of '+picked.length+' changes confirmed by Google. Refresh before syncing again.');
    }
  });
  const toggle=(c:Change)=>{const id=titleOf(c);setChosen(a=>a.includes(id)?a.filter(k=>k!==id):[...a,id])};
  const row=(c:Change)=>{
    const id=titleOf(c);
    return <label className="cal-change" key={id}>
      {!review&&c.op!=='Check'&&<input type="checkbox" checked={chosen.includes(id)} disabled={!!busy} onChange={()=>toggle(c)}/>}
      <span><small>{c.op} · {c.when&&niceDay(c.when)} {c.slot?.time&&prettyTime(c.slot.time)} IST</small>
        <b>{c.title}</b>{c.slot?.place&&<small>{c.slot.place}</small>}
        {c.why?<small>{c.why}</small>:<>
          {c.prior&&c.guest!==c.prior&&<small className="cal-warn">Cancel invitation for {c.prior}</small>}
          {c.op!=='Cancel'&&<small>{c.guest?'Assigned to '+c.guest:c.slot?.owner===live?.email?'Organiser only':'No eligible staff email · organiser only'}</small>}
        </>}
      </span>
    </label>;
  };
  return <Dialog title="Google Calendar" onClose={()=>{if(!busy)close()}}>
    <div className="cal-sync" aria-busy={!!busy}>
      {manager?<>
        {!live?<><div className="cal-sync-title"><Icon name="calendar" size={24}/><div><b>Connect your studio calendar</b><small>{ready.length} upcoming events ready for review</small></div></div>
          <p>Choose what goes to your primary Google Calendar. Only the assigned staff member is invited. Unassigned events stay on your calendar.</p>
          <p className="cal-caution">This is the sample workspace. Check every name and email before sending real invitations.</p>
          <details className="cal-setup"><summary>Google setup &amp; client ID</summary>
            <p>Enable the Google Calendar API for your web client. Add this address to its authorised JavaScript origins, then allow Calendar and email access.</p>
            <code>{location.origin}</code>
            <label className="fl"><small>Google web client ID</small><input className="inp full" spellCheck="false" autoCapitalize="none" autoComplete="off" value={client} onChange={e=>setClient(e.target.value)}/></label>
            <p>Use a public client ID only. Access expires with the Google session. Drive stays off.</p>
          </details>
          {stage==='ready'?<button className="btn pri" disabled={!!busy} onClick={connect}>Connect Google Calendar</button>:
            <button className="btn pri" disabled={stage==='loading'||!!busy} onClick={()=>{setError('');setStage('loading')}}>{stage==='loading'?'Loading Google…':'Set up Google Calendar'}</button>}
        </>:<>
          <div className="cal-sync-title"><Icon name="calendar" size={24}/><div><b>{live.email}</b><small>Studio to Google · primary calendar</small></div>
            <button className="cal-link" disabled={!!busy} onClick={()=>{setSession(null);setRemote(null);setChosen([]);setReview(false);setNotice('');setError('')}}>Sign out</button></div>
          {remote&&<>
            <h3>{review?'Confirm '+picked.length+' changes':changes.length?changes.length+' changes to review':'No pending changes'}</h3>
            {review?<p>Google will update your calendar and notify {guests.size} assigned staff member{guests.size===1?'':'s'}. Previous guests shown below receive cancellation notices. Other staff and clients are excluded.</p>:
              <p>Review the whole studio schedule across all dates. Your display filters do not limit this list. Choose only verified records.</p>}
            {!review&&actions.length>0&&<button type="button" className="cal-link" onClick={()=>setChosen(actions.every(c=>chosen.includes(titleOf(c)))?[]:actions.map(titleOf))}>{actions.every(c=>chosen.includes(titleOf(c)))?'Clear selection':'Select all new and updated events'}</button>}
            {changes.some(c=>c.op==='Cancel')&&!review&&<p className="cal-caution">Cancellations remove Studio events from Google. Check each invitation before removing it from the studio calendar.</p>}
            <div className="cal-changes">{(review?picked:changes).map(row)}</div>
            {changes.length>0&&<div className="cal-sync-cta">
              {review&&<button className="btn" disabled={!!busy} onClick={()=>setReview(false)}>Back</button>}
              <button className="btn pri" disabled={!!busy||!picked.length} onClick={review?sync:()=>setReview(true)}>{review?'Sync & notify staff':'Review selection ('+picked.length+')'}</button>
            </div>}
          </>}
          {!review&&<button className="btn" disabled={!!busy} onClick={()=>run('Checking Google…',()=>refresh(live))}>Refresh changes</button>}
        </>}
        {busy&&<p role="status">{busy}</p>}{notice&&<p role="status">{notice}</p>}{error&&<p role="alert" className="cal-warn">{error}</p>}
        <p className="cal-fine">Sync after you make changes in Studio. Includes upcoming meetings, scheduled posts, open tasks and follow-ups. Existing Google links, drafts, posted content and completed tasks are skipped.</p>
      </>:<p>Your studio admin can sync the team schedule. Invitations go to the person assigned to each event.</p>}
      {!review&&<div className="cal-download"><b>Save a calendar file</b><p>One-time copy of {list.length} dated items matching the current staff, category and search filters, across all dates. No invitations.</p>
        <button type="button" disabled={!list.length||!!busy} className="btn" onClick={()=>deliverAnyFile(new Blob([ical(list)],{type:'text/calendar;charset=utf-8'}),'Studio-Calendar.ics')}><Icon name="exportfile" size={17}/>Export .ics</button>
      </div>}
    </div>
  </Dialog>;
}
