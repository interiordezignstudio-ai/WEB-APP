import {useEffect,useMemo,useRef,useState} from 'react';
import {Icon} from './icons';
import {PostForm} from './Social';
import {newPost} from './lib/social';
import {scoped,isTeamManager,staffPerms} from './lib/access';
import {requestLead} from './lib/alerts';
import {saveFlow,MEETING_KINDS,CLOSED} from './lib/leads';
import {addTask,newTask,setDone,editTask,REPEATS,deleteTask} from './lib/tasks';
import {toast} from './lib/save';
import {categories,fmt,googleDraft,istToday,mail,nextMonth,niceDay,plus,prettyTime,schedule,weekStart,type Slot,type Category} from './lib/schedule';
import {type CalendarSession} from './lib/calendarSync';
import Dialog from './ui/Dialog';
import CalendarGoogle from './CalendarGoogle';
import './calendar.css';

const kinds=Object.keys(categories) as Category[];
const modes=['Month','Week','Agenda'] as const;
type Mode=typeof modes[number];
type Form='add'|'google'|'detail'|Category|null;
type Props={state:any;staff:any;go:(id:string)=>void;session:CalendarSession|null;setSession:(v:CalendarSession|null)=>void};
const addNames={meeting:'Meeting or site visit',social:'Social post',task:'Task or reminder',follow:'Lead follow-up'};
const note={meeting:'Book with a lead or your team',social:'Plan a reel, post, video or story',task:'Set a deadline and assign it',follow:'Schedule the next call or action'};
const dayLabels=['M','T','W','T','F','S','S'];
function datesFor(day:string,mode:Mode){
  const start=mode==='Week'?weekStart(day):weekStart(day.slice(0,7)+'-01');
  const days=mode==='Week'?7:plus(start,35).slice(0,7)===day.slice(0,7)?42:35;
  return Array.from({length:days},(_,i)=>plus(start,i));
}
export default function Calendar({state,staff,go,session,setSession}:Props){
  const [today,setToday]=useState(istToday);
  useEffect(()=>{const t=setInterval(()=>setToday(istToday()),60000);return ()=>clearInterval(t)},[]);
  const [day,setDay]=useState(today),[mode,setMode]=useState<Mode>('Month');
  const [owner,setOwner]=useState(''),[kind,setKind]=useState<Category|''>('');
  const [query,setQuery]=useState(''),[search,setSearch]=useState(false);
  const [form,setForm]=useState<Form>(null),[key,setKey]=useState('');
  const [showDone,setShowDone]=useState(true);
  const [noDate,setNoDate]=useState(false);
  const [invite,setInvite]=useState(false);
  const start=useRef<{x:number;y:number}|null>(null);
  const team:any[]=state.staff||[],perms=staffPerms(state,staff);
  const manager=staff.scope!=='Assigned Only'&&isTeamManager(state,staff);
  const canLead=perms.tabs.includes('leads')&&perms.canEditLeads;
  const rows=useMemo(()=>schedule(state,staff),[state,staff]);
  const active=rows.find(e=>e.key===key);
  useEffect(()=>{
    if(key&&!active){setKey('');setForm(null);setInvite(false)}
  },[key,active]);
  const base=rows.filter(e=>(!owner||owner===(e.owner||'-'))&&(showDone||!['Done','Posted'].includes(e.status))&&
    (!query||[e.title,e.info,e.place,e.person,e.status,e.record.theme,e.record.caption,e.record.hashtags].join(' ').toLowerCase().includes(query.toLowerCase().trim())));
  const shown=base.filter(e=>!kind||e.kind===kind);
  const byDay=new Map<string,Slot[]>();
  for(const e of shown){const list=byDay.get(e.date)||[];list.push(e);byDay.set(e.date,list)}
  const days=datesFor(day,mode),month=day.slice(0,7);
  const inPeriod=(d:string)=>mode==='Week'?d>=days[0]&&d<=days[6]:d.startsWith(month);
  const period=base.filter(e=>inPeriod(e.date));
  const count=(k:string)=>period.filter(e=>!k||e.kind===k).length;
  const next=shown.find(e=>e.date>day);
  const selected=noDate?['']:mode==='Agenda'?[...byDay.keys()].filter(inPeriod):[day];
  const staffList=staff.scope==='Assigned Only'?[staff]:team;
  const shift=(n:number)=>{setNoDate(false);setDay(n===0?today:mode==='Week'?plus(day,n*7):nextMonth(day,n))};
  const pick=(d:string)=>{setNoDate(false);setDay(d)};
  const close=()=>{setForm(null);setKey('');setInvite(false)};
  const saved=(date:string)=>{if(date)pick(date);else setNoDate(true);setKind('');setOwner('');setQuery('');close()};
  const open=(x:Slot)=>{setKey(x.key);setInvite(false);setForm('detail')};
  const openLead=(step?:string)=>{if(!active?.lead)return;requestLead(active.lead.id,step,active.record.id);close();go('leads')};
  const badge=(e:Slot)=>e.kind==='meeting'?e.minutes+' min':e.status;
  const isSigned=session&&session.expires>Date.now();
  const menu=<div className="cal-buttons">
    <button type="button" className="btn cal-google" onClick={()=>setForm('google')}><Icon name="sync" size={17}/>{isSigned?'Sync changes':'Google Calendar'}</button>
    <button type="button" className="btn pri" onClick={()=>{setKey('');setForm('add')}}><Icon name="plus" size={18}/>Add event</button>
  </div>;
  return <div className="wrap planner">
    <div className="cal-page-title"><h1>Studio calendar</h1>{menu}</div>
    <div className="cal-layout">
      <section className="cal-paper card" aria-label="Calendar dates">
        <div className="cal-head">
          <button className="cal-month" type="button" title="Jump to a date" onClick={()=>{const i=document.getElementById('cal-jump') as HTMLInputElement;try{i.showPicker()}catch{i.focus();i.click()}}}>
            {fmt(day,{month:'long'})} <span>{day.slice(0,4)}</span><Icon name="fold" size={16}/>
          </button>
          <input className="cal-jump" id="cal-jump" type="date" aria-label="Jump to a date" value={day} onChange={e=>{if(e.target.value)pick(e.target.value)}}/>
          <div className="cal-move">
            <button type="button" aria-label={mode==='Week'?'Previous week':'Previous month'} onClick={()=>shift(-1)}><Icon name="next" size={20}/></button>
            <button type="button" onClick={()=>shift(0)}>Today</button>
            <button type="button" aria-label={mode==='Week'?'Next week':'Next month'} onClick={()=>shift(1)}><Icon name="next" size={20}/></button>
          </div>
        </div>
        <div className="cal-views">
          <div className="cal-modes" role="group" aria-label="Calendar view" data-view={mode}>
            {modes.map(m=><button key={m} type="button" aria-pressed={mode===m&&!noDate} onClick={()=>{setMode(m);setNoDate(false)}}>{m}</button>)}
          </div>
          <button type="button" aria-label="Search and filter events" className="cal-find" aria-expanded={search} onClick={()=>setSearch(!search)}><Icon name={search?'close':'search'} size={19}/>{(query||!showDone)&&<i/>}</button>
        </div>
        {search&&<div className="cal-search"><input className="inp full" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search events, people or platforms" aria-label="Search events"/>
          <label><input type="checkbox" checked={showDone} onChange={e=>setShowDone(e.target.checked)}/>Include done and posted</label>
          <button type="button" className="cal-link" onClick={()=>{setQuery('');setShowDone(true);setOwner('');setKind('')}}>Clear filters</button>
        </div>}
        {!noDate&&mode!=='Agenda'&&<div className="cal-grid" key={mode+days[0]} onTouchStart={ev=>{const t=ev.touches[0];start.current=ev.touches.length===1?{x:t.clientX,y:t.clientY}:null}} onTouchEnd={ev=>{const t=ev.changedTouches[0],p=start.current;start.current=null;if(!p||!t)return;const dx=t.clientX-p.x,dy=t.clientY-p.y;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*2)shift(dx<0?1:-1)}}>
          {dayLabels.map((label,i)=><span key={i} className="cal-dow">{label}</span>)}
          {days.map(d=>{const data=byDay.get(d)||[],types=kinds.filter(k=>data.some(e=>e.kind===k));
            return <button key={d} type="button" className="cal-date" data-out={d.slice(0,7)!==month&&mode!=='Week'} aria-pressed={day===d}
              aria-current={d===today?'date':undefined} aria-label={niceDay(d)+', '+data.length+(data.length===1?' event':' events')} onClick={()=>pick(d)}>
              <b>{Number(d.slice(-2))}</b>
              <span className="cal-dots">{types.map(k=><i className="cal-dot" data-kind={k} key={k}/>)}</span>
              <span className="cal-titles">{data.slice(0,2).map(x=><span key={x.key} data-kind={x.kind}>{x.title}</span>)}{data.length>2&&<small>+{data.length-2} more</small>}</span>
            </button>})}
        </div>}
        <div className="cal-foot">
          <label className="cal-owner"><Icon name="team" size={18}/>
            <select aria-label="Staff calendar" value={owner} onChange={e=>setOwner(e.target.value)}>
              <option value="">{staff.scope==='Assigned Only'?'My calendar':'All staff'}</option>
              {staff.scope!=='Assigned Only'&&staffList.map(s=><option key={s.email} value={mail(s.email)}>{s.name}{s.email===staff.email?' · Me':''}</option>)}
              {staff.scope!=='Assigned Only'&&<option value="-">Unassigned</option>}
            </select><Icon name="fold" size={15}/></label>
          <button type="button" className="cal-link" aria-pressed={noDate} onClick={()=>setNoDate(!noDate)}>{noDate?'Back to dates':'Undated ('+(byDay.get('')?.length||0)+')'}</button>
        </div>
      </section>
      <section className="cal-agenda" aria-label="Events">
        <div className="cal-filter" aria-label="Event type" role="group">
          {(['',...kinds] as (Category|'')[]).map(k=><button key={k} type="button" className="cal-chip" data-kind={k} onClick={()=>setKind(k===kind?'':k)} aria-pressed={kind===k}>
            {k&&<i className="cal-dot"/>}{k?categories[k].label:'All'}<span>{noDate?base.filter(e=>!e.date&&(!k||e.kind===k)).length:count(k)}</span></button>)}
        </div>
        <div className="cal-events" key={mode+day+kind+owner+noDate}>
          {selected.map(d=>{
            const items=byDay.get(d)||[];
            return <div className="cal-group" key={d}>
              <div className="cal-day-head"><h2>{d?(d===today?'Today · ':d===plus(today,1)?'Tomorrow · ':'')+niceDay(d):'Undated items'}</h2>
                <small>{d?'IST':'Ideas & tasks'}</small></div>
              {items.map(e=><button type="button" key={e.key} data-kind={e.kind} className="cal-event" onClick={()=>open(e)}>
                <span className="cal-time">{e.date?prettyTime(e.time):'No date'}<small>{badge(e)}</small></span>
                <span className="cal-copy"><small><Icon name={categories[e.kind].icon} size={15}/>{categories[e.kind].label}</small>
                  <b>{e.title}</b>{e.info&&<span>{e.info}</span>}<span>{e.person}</span></span>
                <Icon name="next" size={18}/>
              </button>)}
            </div>
          })}
          {!selected.some(d=>byDay.get(d)?.length)&&<div className="cal-empty">
            <Icon name="calendar" size={25}/><b>{noDate?'Everything has a date':mode==='Agenda'?'No matching events this month':'No events for this day'}</b>
            {next&&!noDate?<button type="button" className="cal-link" onClick={()=>pick(next.date)}>Next event · {niceDay(next.date)}</button>:<button type="button" className="cal-link" onClick={()=>setForm('add')}>Add event</button>}
          </div>}
        </div>
      </section>
    </div>
    {form==='google'&&<CalendarGoogle {...{state,rows,shown,staff,manager,session,setSession,close}}/>}
    {form==='add'&&<Dialog title="Add event" onClose={close}>
      <div className="lens-records cal-add">{kinds.filter(k=>k!=='follow'||canLead).map(k=>
        <button type="button" key={k} onClick={()=>setForm(k)} data-kind={k}><Icon name={categories[k].icon} size={23}/><span><b>{addNames[k]}</b><small>{note[k]}</small></span><Icon name="next" size={18}/></button>)}</div>
    </Dialog>}
    {form==='social'&&<PostForm state={state} staff={staff} f={{id:active?.record.id||null,d:active?{...active.record}:newPost(staff,{date:day,status:'Scheduled',time:'10:00',ownerEmail:owner&&owner!=='-'?owner:staff.email})}} close={close} saved={saved}/>}
    {(form==='meeting'||form==='task'||form==='follow')&&<EntryForm {...{state,staff,day,owner,active,close,saved}} kind={form}/>}
    {form==='detail'&&active&&<Dialog title={categories[active.kind].label} onClose={close}>
      <div className="cal-detail" data-kind={active.kind}>
        <div><small>{active.status} · {active.date?niceDay(active.date)+' · '+prettyTime(active.time)+' IST':'No date'}</small><h2>{active.title}</h2>
          {active.info&&<p>{active.info}</p>}<p>Assigned to {active.person}</p></div>
        {active.kind==='social'&&active.record.caption&&<p className="cal-caption">{active.record.caption}</p>}
        {active.lead?<div className="cal-buttons">
          <button className="btn" onClick={()=>openLead()}>Open lead</button>
          {canLead&&<button className="btn pri" onClick={()=>active.linked?openLead('meeting'):setForm(active.kind)}>Reschedule</button>}
          {canLead&&active.kind==='meeting'&&active.record.id&&<button className="btn" onClick={()=>openLead('meeting_outcome')}>Outcome</button>}
        </div>:<div className="cal-buttons"><button className="btn pri" onClick={()=>setForm(active.kind)}>Edit {active.kind==='social'?'post':active.kind}</button>
          {active.kind!=='social'&&<button className="btn" onClick={()=>{setDone(active.record.id,!active.record.done);close()}}>{active.record.done?'Reopen':'Mark done'}</button>}
        </div>}
        {active.linked?<p>Already linked through the original Google workflow.</p>:active.sync&&<div className="cal-manual">
          <p>One-time Google Calendar draft. Save in Google to add it. Avoid syncing a second copy.</p>
          {manager&&active.invite&&<label><input type="checkbox" checked={invite} onChange={e=>setInvite(e.target.checked)}/>Include {active.invite} as a guest</label>}
          <button className="btn" onClick={()=>window.open(googleDraft(active,manager&&invite),'_blank','noopener,noreferrer')}><Icon name="out" size={16}/>Open Google draft</button>
        </div>}
      </div>
    </Dialog>}
  </div>
}

type FormProps={state:any;staff:any;day:string;owner:string;active?:Slot;kind:Exclude<Category,'social'>;close:()=>void;saved:(date:string)=>void};
function EntryForm({state,staff,day,owner,active,kind,close,saved}:FormProps){
  const meeting=kind==='meeting',follow=kind==='follow',item=active?.record;
  const perms=staffPerms(state,staff),team:any[]=state.staff||[];
  const records=scoped(state,staff);
  const leads:any[]=perms.canEditLeads&&perms.tabs.includes('leads')?records.leads.filter((l:any)=>l.id===active?.lead?.id||!CLOSED.includes(l.stage)):[];
  const clients:any[]=perms.tabs.includes('clients')?records.clients:[];
  const [leadId,setLead]=useState(active?.lead?.id||'');
  const lead=leads.find(l=>l.id===leadId);
  const [label,setLabel]=useState(follow?item?.label||'Follow up':item?.title||'');
  const [date,setDate]=useState(active?.date||day),[time,setTime]=useState(active?active.time:'10:00');
  const [type,setType]=useState(item?.kind||'Site visit');
  const [minutes,setMinutes]=useState(active?.minutes||60),[place,setPlace]=useState(active?.place||'');
  const [who,setWho]=useState(active?.owner||(owner&&owner!=='-'?owner:staff.email));
  const [client,setClient]=useState(item?.clientId||''),[repeat,setRepeat]=useState(item?.repeat||'');
  const [err,error]=useState('');
  const save=()=>{
    if(!date||(!time&&(meeting||follow)))return error('Choose a date and time.');
    if((follow||active?.lead)&&!lead)return error('Select a lead first.');
    if(lead){
      const res=saveFlow(lead.id,staff,team.map(s=>s.email),{step:meeting?'meeting':'edit_next',note:'',label:label.trim(),when:date+'T'+time,kind:type,location:place.trim(),duration:minutes},{meetingId:item?.id});
      if(!res.msg)return error('Could not save this lead. Try again.');
      toast(res.msg);
    }else{
      if(!label.trim())return error('Enter an event title.');
      const details=meeting?{calendarKind:'meeting',meetingLocation:place.trim(),meetingMinutes:minutes}:{};
      const ok=active?editTask(item.id,{title:label.trim(),dueDate:date,dueTime:time,assigneeEmail:who,clientId:client,repeat,...details}):
        addTask({...newTask({title:label.trim(),date,time,who,clientId:client,repeat,star:false},staff),...details});
      if(!ok)return error('Could not save. Try again.');
      toast(active?'Calendar updated':'Added to calendar');
    }
    saved(date);
  };
  return <Dialog title={(active?'Edit ':'New ')+(meeting?'meeting':follow?'follow-up':'task')} onClose={close}>
    <form className="cal-form" onSubmit={e=>{e.preventDefault();save()}}>
      {(meeting||follow)&&!!leads.length&&(!active||active.lead)&&<label className="fl"><small>{follow?'Lead':'Meeting for'}</small>
        <select className="inp full" value={leadId} disabled={!!active} required={follow} onChange={e=>{setLead(e.target.value);if(meeting)setPlace(leads.find(l=>l.id===e.target.value)?.location||'')}}>
          <option value="">{follow?'Select a lead':'Studio or client project'}</option>
          {leads.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </label>}
      {follow&&!leads.length&&<p>Add an open lead in Leads to schedule a follow-up.</p>}
      {lead&&meeting?<label className="fl"><small>Meeting type</small><select className="inp full" value={type} onChange={e=>setType(e.target.value)}>{MEETING_KINDS.map(k=><option key={k}>{k}</option>)}</select></label>:
        <label className="fl"><small>Title</small><input className="inp full" required value={label} placeholder={meeting?'Design review':follow?'Call back':'Confirm material samples'} onChange={e=>setLabel(e.target.value)}/></label>}
      <div className="cal-pair">
        <label className="fl"><small>Date</small><input className="inp full" required type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
        <label className="fl"><small>Time · IST</small><input className="inp full" required={meeting||follow} type="time" value={time} onChange={e=>setTime(e.target.value)}/></label>
      </div>
      {meeting&&<>
        <label className="fl"><small>Duration</small><select className="inp full" value={minutes} onChange={e=>setMinutes(+e.target.value)}>{Array.from(new Set([15,30,45,60,90,120,minutes])).map(m=><option key={m} value={m}>{m} minutes</option>)}</select></label>
        <label className="fl"><small>Location or meeting link</small><input className="inp full" value={place} onChange={e=>setPlace(e.target.value)}/></label>
      </>}
      {!lead&&!follow&&<>
        <label className="fl"><small>Assign to</small><select className="inp full" value={who} onChange={e=>setWho(e.target.value)} required>
          {team.filter(s=>s.active!==false&&!s.disabled).map(s=><option key={s.email} value={s.email}>{s.name}</option>)}
        </select></label>
        {!!clients.length&&<label className="fl"><small>Project</small><select className="inp full" value={client} onChange={e=>setClient(e.target.value)}><option value="">No project</option>{clients.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
        {!meeting&&<label className="fl"><small>Repeat</small><select className="inp full" value={repeat} onChange={e=>setRepeat(e.target.value)}>{REPEATS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>}
      </>}
      {lead&&<p>Assigned to the lead owner · {lead.ownerEmail||'Unassigned'}. This updates the lead’s next action.</p>}
      {err&&<p role="alert">{err}</p>}
      <div className="cal-buttons">
        {active&&!lead&&<button className="btn danger" type="button" onClick={()=>{if(window.confirm('Move this event to Trash?')){deleteTask(item.id,staff);close()}}}>Remove</button>}
        <button className="btn pri" type="submit" disabled={follow&&!lead}>{active?'Save changes':meeting?'Book meeting':follow?'Save follow-up':'Add task'}</button>
      </div>
    </form>
  </Dialog>
}
