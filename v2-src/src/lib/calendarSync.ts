import {mail, range, summary, type Slot} from './schedule';

const API='https://www.googleapis.com/calendar/v3/calendars/primary/events';
const scope='https://www.googleapis.com/auth/calendar.events.owned';
export type CalendarSession={email:string;expires:number;token:string};
export type Remote={id:string;etag:string;summary:string;location?:string;status?:string;start:any;end:any;attendees?:{email:string;self?:boolean;organizer?:boolean}[];attendeesOmitted?:boolean;extendedProperties?:{private?:Record<string,string>}};
export type Change={op:'Create'|'Update'|'Cancel'|'Check';key:string;title:string;when:string;guest:string;prior:string;remote?:Remote;slot?:Slot;why?:string};

let loading:Promise<void>|undefined;
export function loadGoogle(){
  if(window.google?.accounts?.oauth2)return Promise.resolve();
  if(loading)return loading;
  loading=new Promise<void>((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://accounts.google.com/gsi/client';script.async=true;
    const fail=()=>{script.remove();loading=undefined;reject(new Error('Google could not load. Check your connection and try again in Safari.'))};
    script.onerror=fail;
    script.onload=()=>window.google?.accounts?.oauth2?resolve():fail();
    document.head.appendChild(script);
  });
  return loading;
}
export async function connectGoogle(client:string):Promise<CalendarSession>{
  if(!/^\d+-[\w-]+\.apps\.googleusercontent\.com$/.test(client))throw new Error('Enter a Google web client ID, never a client secret.');
  if(!window.google?.accounts?.oauth2)throw new Error('Google is still loading. Tap Connect again.');
  const token:any=await new Promise((resolve,reject)=>{
    const c=window.google.accounts.oauth2.initTokenClient({
      client_id:client,scope:scope+' https://www.googleapis.com/auth/userinfo.email',
      include_granted_scopes:false,prompt:'select_account',
      callback:(r:any)=>r.error||!r.access_token||!r.scope?.split(' ').includes(scope)
        ?reject(new Error('Calendar permission was not granted. No changes were sent.')):resolve(r),
      error_callback:()=>reject(new Error('Google did not connect. Check pop-ups and the authorised site address.'))
    });
    c.requestAccessToken();
  });
  const res=await fetch('https://www.googleapis.com/oauth2/v2/userinfo?fields=email,verified_email',{headers:{Authorization:'Bearer '+token.access_token},cache:'no-store',redirect:'error'});
  const account=await res.json();
  if(!res.ok||!account.email||!account.verified_email)throw new Error('Could not confirm the Google account. Please reconnect.');
  return {token:token.access_token,email:mail(account.email),expires:Date.now()+Number(token.expires_in||3600)*1000-60000};
}
async function call(s:CalendarSession,path:string,method='GET',data?:unknown,etag?:string){
  if(s.expires<=Date.now())throw new Error('Calendar session expired. Please reconnect.');
  const headers:Record<string,string>={Authorization:'Bearer '+s.token};
  if(data)headers['Content-Type']='application/json';
  if(etag)headers['If-Match']=etag;
  const r=await fetch(API+path,{headers,method,cache:'no-store',redirect:'error',body:data?JSON.stringify(data):undefined});
  if(!r.ok){
    const reason=({401:'Reconnect Google Calendar.',403:'Google denied access. Check the Calendar API and account permissions.',409:'This event already exists. Review changes again.',412:'This event changed in Google. Review again.',429:'Google is busy. Wait a minute before reviewing again.'} as Record<number,string>)[r.status];
    throw new Error(reason||'Calendar request failed ('+r.status+'). Review before trying again.');
  }
  return r.status===204?null:r.json();
}
// A stable Google-compatible identifier prevents two inserts when a response is lost.
export const keyId=(space:string,key:string)=>'1d5'+Array.from(new TextEncoder().encode(space+'|'+key),b=>b.toString(16).padStart(2,'0')).join('');
export async function managedEvents(s:CalendarSession,space:string):Promise<Remote[]>{
  const events:Remote[]=[];
  const q=new URLSearchParams({privateExtendedProperty:'idsWorkspace='+space,maxResults:'250',showDeleted:'false',fields:'nextPageToken,items(id,etag,summary,status,location,start,end,attendees(email,self,organizer),attendeesOmitted,extendedProperties/private)'});
  for(let i=0;i<40;i++){
    const page=await call(s,'?'+q);
    if(!page||typeof page!=='object'||(page.items!==undefined&&!Array.isArray(page.items)))throw new Error('Incomplete Calendar response. Refresh the review.');
    events.push(...(page.items||[]));
    if(!page.nextPageToken)return events;
    q.set('pageToken',page.nextPageToken);
  }
  throw new Error('Too many calendar records to verify safely.');
}
const equalsTime=(a:any,b:any)=>a?.date?a.date===b.date:!!a?.dateTime&&Date.parse(a.dateTime)===Date.parse(b.dateTime);
function googleBody(e:Slot,space:string,guest:string){
  return {summary:summary(e),location:e.place,...range(e),guestsCanInviteOthers:false,guestsCanModify:false,guestsCanSeeOtherGuests:false,
    attendees:guest?[{email:guest}]:[],extendedProperties:{private:{idsWorkspace:space,idsKey:e.key,idsGuest:guest||'-'}}};
}
function guestOf(e:Slot,email:string){return e.invite!==mail(email)?e.invite:''}
export function plan(rows:Slot[],remote:Remote[],space:string,email:string,today:string,retired=new Set<string>()):Change[]{
  const changes:Change[]=[];
  const index=new Map(rows.map(e=>[e.key,e]));
  const found=new Set<string>();
  for(const old of remote){
    const p=old.extendedProperties?.private;
    if(!p||p.idsWorkspace!==space||!p.idsKey||old.id!==keyId(space,p.idsKey)||old.status==='cancelled')continue;
    const key=p.idsKey, e=index.get(key);found.add(key);
    if(!e&&!retired.has(key))continue;
    const prior=p.idsGuest==='-'?'':mail(p.idsGuest);
    const others=(old.attendees||[]).filter(x=>!x.organizer&&!x.self&&mail(x.email)!==mail(email));
    const guest=e?guestOf(e,email):'';
    const day=(old.start?.date||old.start?.dateTime||'').slice(0,10);
    const row={key,title:e?summary(e):old.summary,when:e?.date||day,guest,prior,remote:old,slot:e};
    if(!old.etag||!p.idsGuest||old.attendeesOmitted||others.some(x=>!prior||mail(x.email)!==prior)||others.length>1){
      changes.push({...row,op:'Check',why:'Guests changed outside Studio. Check this event in Google Calendar.'});continue;
    }
    if(e?.linked)continue;
    if(!e?.sync){
      if(day>=today&&(!e||e.kind==='social'&&e.status!=='Posted'||e.kind==='task'&&!e.date&&e.status!=='Done'))changes.push({...row,guest:'',op:'Cancel'});
      continue;
    }
    const result=googleBody(e,space,guest);
    if(old.summary!==result.summary||(old.location||'')!==result.location||!equalsTime(old.start,result.start)||!equalsTime(old.end,result.end)||prior!==guest||Boolean(others.length)!==Boolean(guest))
      changes.push({...row,op:'Update'});
  }
  for(const e of rows){
    if(!e.sync||found.has(e.key)||e.date<today)continue;
    changes.push({key:e.key,op:'Create',slot:e,title:summary(e),guest:guestOf(e,email),prior:'',when:e.date});
    found.add(e.key);
  }
  return changes.sort((a,b)=>a.when.localeCompare(b.when));
}
export async function applyChange(session:CalendarSession,space:string,c:Change){
  const {op,slot:e,guest,remote}=c;
  if(op==='Check'||(op!=='Create'&&(!remote?.etag||remote.id!==keyId(space,c.key))))throw new Error('Refresh and review this event.');
  if(op==='Cancel')return call(session,'/'+remote!.id+'?sendUpdates=all','DELETE',undefined,remote!.etag);
  if(!e?.sync||guest!==guestOf(e,session.email)||c.key!==e.key)throw new Error('Assignment changed. Review this event again.');
  const body=googleBody(e,space,guest);
  if(op==='Create'){
    const id=keyId(space,c.key);
    if(id.length>1024)throw new Error('This record ID is too long for Calendar.');
    return call(session,'?sendUpdates=all','POST',{id,...body});
  }
  // Leaving an unchanged guest list out preserves previous invitation responses.
  const patch:Partial<typeof body>={...body};
  if(c.prior===guest&&(!guest||remote!.attendees?.some(a=>mail(a.email)===guest)))delete patch.attendees;
  return call(session,'/'+remote!.id+'?sendUpdates=all','PATCH',patch,remote!.etag);
}
