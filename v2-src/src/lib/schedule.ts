import {scoped, staffPerms} from './access';
import {leadNext,normalizeLead} from './leads';
import {posts} from './social';

export type Category='meeting'|'social'|'task'|'follow';
export type Slot={
  key:string; kind:Category; title:string; info:string; place:string;
  date:string; time:string; minutes:number; status:string;
  owner:string; person:string; invite:string; sync:boolean; linked:boolean;
  record:any; lead?:any;
};
export const categories:Record<Category,{label:string;icon:string}>={
  meeting:{label:'Meetings',icon:'team'},social:{label:'Social',icon:'camera'},
  task:{label:'Tasks',icon:'tasks'},follow:{label:'Follow-ups',icon:'phone'}
};
export const mail=(x:unknown)=>String(x||'').trim().toLowerCase();
export const verifiedStaff=(team:any[],value:unknown)=>{
  const email=mail(value);
  return /^[^\s,@;<>]+@[^\s,@;<>]+\.[^\s,@;<>]+$/.test(email)&&team.some(s=>s.active!==false&&!s.disabled&&mail(s.email)===email)?email:'';
};
export const dayOf=(value:Date)=>value.toISOString().slice(0,10);
export const istToday=()=>dayOf(new Date(Date.now()+330*60000));
export const plus=(day:string,n:number)=>dayOf(new Date(Date.parse(day+'T12:00:00Z')+n*86400000));
export const validDay=(v:string)=>/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&plus(v,0)===v;
export const fmt=(day:string,options:Intl.DateTimeFormatOptions)=>new Date(day+'T12:00:00Z').toLocaleDateString('en-IN',{...options,timeZone:'UTC'});
export const niceDay=(day:string)=>fmt(day,{weekday:'short',day:'numeric',month:'short'});
export const weekStart=(day:string)=>plus(day,-((new Date(day+'T12:00:00Z').getUTCDay()+6)%7));
export const nextMonth=(day:string,amount:number)=>{
  const date=new Date(day.slice(0,7)+'-01T12:00:00Z');
  date.setUTCMonth(date.getUTCMonth()+amount);
  const last=new Date(date);last.setUTCMonth(last.getUTCMonth()+1,0);
  date.setUTCDate(Math.min(+day.slice(-2),last.getUTCDate()));
  return dayOf(date);
};
export function prettyTime(t:string){
  if(!t)return 'All day';
  const h=+t.slice(0,2);
  return String(h%12||12)+t.slice(2,5)+(h<12?' am':' pm');
}
const clock=(v:string)=>/^([01]\d|2[0-3]):[0-5]\d/.test(v)?v.slice(0,5):'';
export function dateTime(raw:string){
  if(!raw)return ['',''];
  if(/(Z|[+-]\d\d:?\d\d)$/i.test(raw)&&Number.isFinite(Date.parse(raw))){
    const stamp=new Date(Date.parse(raw)+330*60000).toISOString();
    return [stamp.slice(0,10),stamp.slice(11,16)];
  }
  return [String(raw).slice(0,10),clock(String(raw).slice(11))];
}
export function range(e:Slot) {
  if(!e.time)return {start:{date:e.date},end:{date:plus(e.date,1)}};
  const wall=e.date+'T'+e.time+':00';
  const end=new Date(Date.parse(wall+'Z')+e.minutes*60000).toISOString().slice(0,19);
  return {start:{dateTime:wall+'+05:30',timeZone:'Asia/Kolkata'},end:{dateTime:end+'+05:30',timeZone:'Asia/Kolkata'}};
}
export function schedule(state:any,staff:any):Slot[]{
  const perms=staffPerms(state,staff), records=scoped(state,staff), team:any[]=state.staff||[];
  const list:Slot[]=[];
  type Draft=Pick<Slot,'kind'|'title'|'key'|'record'|'date'|'owner'|'status'> & Partial<Slot>;
  function add(d:Draft){
    const owner=mail(d.owner);
    if(staff.scope==='Assigned Only'&&owner!==mail(staff.email))return;
    const person=team.find(s=>mail(s.email)===owner);
    const date=validDay(d.date)?d.date:'';
    const time=clock(d.time||'');
    list.push({...d,owner,person:person?.name||owner||'Unassigned',date,time,
      invite:verifiedStaff(team,owner),minutes:Math.max(1,Math.min(1440,Number(d.minutes)||30)),info:d.info||'',place:d.place||'',
      linked:Boolean(d.linked),sync:Boolean(d.sync&&date&&!d.linked)});
  }
  if(perms.tabs.includes('leads'))for(const raw of records.leads){
    const lead=normalizeLead({...raw});
    for(const m of lead.meetings){
      if(m.status!=='scheduled')continue;
      const [date,time]=dateTime(m.start);
      add({key:'meeting/'+lead.id+'/'+m.id,kind:'meeting',date,time,title:(m.kind||'Meeting')+' · '+lead.name,
        info:m.meetLink||m.location||'Lead meeting',place:m.location||m.meetLink||'',owner:m.assigneeEmail||lead.ownerEmail,
        lead,record:m,minutes:m.duration||60,status:'Scheduled',sync:!!time,linked:!!m.calEventId});
    }
    const n=leadNext(lead);
    if(n?.at&&n.type!=='meeting'){
      const [date,time]=dateTime(n.at);
      add({key:'follow/'+lead.id,kind:'follow',title:(n.label||'Follow up')+' · '+lead.name,
        info:lead.stage,date,time,owner:lead.ownerEmail,lead,record:n,status:'Planned',sync:true,minutes:15});
    } else if(n?.type==='meeting'&&n.at&&!lead.meetings.length){
      const [date,time]=dateTime(n.at);
      add({key:'visit/'+lead.id,kind:'meeting',title:(n.label||'Meeting')+' · '+lead.name,date,time,
        lead,record:n,owner:lead.ownerEmail,status:'Scheduled',minutes:60,sync:!!time});
    }
  }
  if(perms.tabs.includes('social'))for(const p of posts(state)){
    add({key:'post/'+p.id,kind:'social',title:p.title||p.type||'Social post',date:p.date||'',time:p.time,minutes:15,
      info:[p.type,(p.platforms||[]).join(', ')].filter(Boolean).join(' · '),owner:p.ownerEmail,
      status:p.status||'Draft',record:p,sync:p.status==='Scheduled',linked:!!(p.gcalId||p.calEventId)});
  }
  if(perms.tabs.includes('tasks'))for(const t of records.tasks){
    const meeting=t.calendarKind==='meeting';
    const project=perms.tabs.includes('clients')?records.clients.find((c:any)=>c.id===t.clientId)?.name:'';
    add({key:'task/'+t.id,kind:meeting?'meeting':'task',title:t.title||'Task',date:t.dueDate||'',time:t.dueTime,
      minutes:meeting?t.meetingMinutes||60:15,place:t.meetingLocation||'',
      info:[project,meeting?t.meetingLocation:'',t.repeat?'Repeats':'',t.star?'Important':''].filter(Boolean).join(' · '),
      record:t,owner:t.assigneeEmail,status:t.done?'Done':meeting?'Scheduled':'Open',sync:!t.done,linked:!!(t.gcalId||t.gtaskId)});
  }
  return list.sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||a.time.localeCompare(b.time)||a.title.localeCompare(b.title));
}
// Only an explicit cancellation or deletion on this device warrants a removal.
// A different phone, filtered role or fresh sample workspace can have fewer records.
export function retiredKeys(state:any,staff:any){
  const tabs=staffPerms(state,staff).tabs;
  const keys=new Set<string>();
  if(staff.scope==='Assigned Only')return keys;
  if(tabs.includes('leads'))for(const l of state.leads||[]){
    for(const m of l.meetings||[]){
      if(m.status==='cancelled'||m.status==='no_show')keys.add('meeting/'+l.id+'/'+m.id);
    }
    const n=leadNext(l);
    if(!n?.at||n.type==='meeting')keys.add('follow/'+l.id);
    if(!n?.at||n.type!=='meeting'||l.meetings?.length)keys.add('visit/'+l.id);
  }
  for(const entry of state.trash||[])for(const part of entry.parts||[]){
    if(!tabs.includes(part.key)||!part.item?.id)continue;
    const id=part.item.id;
    if(part.t==='arr'){
      if(part.key==='tasks')keys.add('task/'+id);
      if(part.key==='posts')keys.add('post/'+id);
      if(part.key==='leads'){
        keys.add('follow/'+id);keys.add('visit/'+id);
        for(const m of part.item.meetings||[])keys.add('meeting/'+id+'/'+m.id);
      }
    }
    if(part.t==='nest'&&part.key==='leads'&&part.field==='meetings')keys.add('meeting/'+part.pid+'/'+id);
  }
  return keys;
}
export const summary=(e:Slot)=>e.kind==='social'?[e.info,e.title].filter(Boolean).join(' — '):e.title;
export const compact=(d:string)=>d.replace(/[-:]/g,'');
export function ical(rows:Slot[]){
  const esc=(v:string)=>v.replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/[,;]/g,'\\$&');
  const stamp=compact(new Date().toISOString().slice(0,19))+'Z';
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Interior Dezign Studio//Calendar//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
  for(const e of rows){
    if(!e.date)continue;
    const {start,end}=range(e);
    const instant=(k:string,x:typeof start)=>x.date?k+';VALUE=DATE:'+compact(x.date):k+':'+compact(new Date(x.dateTime!).toISOString().slice(0,19))+'Z';
    lines.push('BEGIN:VEVENT','UID:'+encodeURIComponent(e.key)+'@calendar.interiordezign.studio','DTSTAMP:'+stamp,instant('DTSTART',start),instant('DTEND',end),'SUMMARY:'+esc(summary(e)));
    if(e.place)lines.push('LOCATION:'+esc(e.place));
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  const enc=new TextEncoder();
  return lines.map(l=>{let count=0,out=''; for(const c of l){const n=enc.encode(c).length;if(count+n>75){out+='\r\n ';count=1} out+=c;count+=n}return out}).join('\r\n')+'\r\n';
}
export function googleDraft(e:Slot,withStaff:boolean) {
  const {start,end}=range(e);
  const stamp=(x:typeof start)=>compact(x.date||x.dateTime!.slice(0,19));
  const q=new URLSearchParams({action:'TEMPLATE',text:summary(e),dates:stamp(start)+'/'+stamp(end),ctz:'Asia/Kolkata'});
  if(e.place)q.set('location',e.place);
  if(withStaff&&e.invite)q.set('add',e.invite);
  return 'https://calendar.google.com/calendar/render?'+q;
}
