/* eslint-disable @typescript-eslint/no-explicit-any */
import {itemMatLab,summary,tierCfg,rateSource,combinedFeeLabel} from './boq';
import {quote,type Snapshot} from './proposalCore';

export const defaultNumber='918093935151';
export const studioNumber=(s:any)=>s.studioProfile?.proposalWhatsApp||defaultNumber;
export function phone(raw:string){
  let n=String(raw||'').replace(/\D/g,'');
  if(n.length===10)n='91'+n;
  return /^[1-9]\d{8,14}$/.test(n)?n:'';
}
export const randomId=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g,'-').replace(/\//g,'_');
export type Draft={issued?:string[];owner:string;key:string;title:string;itemised:boolean;split:boolean;until:string;plan:string};
export function draftOf(b:any,id:string):Draft{
  const d=b.proposalDraft;
  if(d?.owner===id && /^[\w-]{32}$/.test(d.key))return {...d};
  const today=new Date(Date.now()+30*864e5).toISOString().slice(0,10);
  return {owner:id,key:randomId(),title:String(b.projectTitle||b.projectName||'Interior design & execution'),
    itemised:true,split:false,until:b.validUntil>=new Date().toISOString().slice(0,10)?b.validUntil:today,plan:''};
}
export function snapshot(state:any,b:any,d:Draft,label:string,banner:string,pages:number):Snapshot {
  const m=(v:any)=>String(v??'').trim();
  const num=(v:any)=>{const n=Number(v)||0;if(!Number.isFinite(n))throw Error('Check the amounts in this estimate.');return n};
  const versions=b.versions;
  const keys=b.isFinal?['A']:['A','B','C'];
  const client=m(b.clientName),project=m(d.title),revision=m(label),whatsapp=phone(studioNumber(state));
  if(!client||!project||!revision)throw Error('Add a client name, project title and revision before previewing.');
  if(!whatsapp)throw Error('Save a valid studio WhatsApp number in Sync, backup & branding.');
  if(!versions?.A?.rooms?.some((r:any)=>r.items?.length))throw Error('Add at least one BOQ line before sharing.');
  if(banner&&!/^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(banner))throw Error('Use a JPG or PNG banner.');
  const split=d.itemised===true&&d.split===true;
  const misaligned=()=>{throw Error('The options have different scopes. Check room order and linked items, then sync your intended scope before publishing.')};
  const tiers=keys.map(k=>{
    const v=versions[k],a=versions.A;
    if(v?.rooms?.length!==a.rooms.length)misaligned();
    let offset=0;
    const rooms=v.rooms.map((r:any,ri:number)=>{
      const ar=a.rooms[ri];
      if(r.name!==ar.name||m(r.group)!==m(ar.group)||r.items.length!==ar.items.length)misaligned();
      const items=r.items.map((it:any,j:number)=>{
        const ref=ar.items[j];
        if(m(it.desc)!==m(ref.desc)||m(it.code)!==m(ref.code)||num(it.qty)!==num(ref.qty)||m(it.unit)!==m(ref.unit)||
          num(it.len)!==num(ref.len)||num(it.ht)!==num(ref.ht)||!!it.coreScope!==!!ref.coreScope)misaligned();
        const pi=it.kidOf?r.items.findIndex((p:any)=>p.id===it.kidOf):-1;
        const api=ref.kidOf?ar.items.findIndex((p:any)=>p.id===ref.kidOf):-1;
        if(pi!==api||!!it.kidOf!==!!ref.kidOf||it.kidOf&&(pi<0||pi===j||r.items[pi].kidOf))misaligned();
        const parts=itemMatLab(it);
        if(split&&rateSource(it,parts)==='mismatch')throw Error('A material and labour split does not match its rate. Correct it or switch off split sharing.');
        const dim=[num(it.len),num(it.ht)].filter(n=>n>0).join(' × ');
        if(!m(it.desc))throw Error('Name all BOQ items before sharing.');
        return {name:m(it.desc),spec:m(it.specs),dim:dim?dim+' ft':'',unit:m(it.unit),qty:num(it.qty),rate:num(it.rate),
          mat:parts.matRate,lab:parts.labRate,parent:pi<0?-1:offset+pi,locked:!!it.coreScope};
      });
      for(const it of items)if(it.locked&&it.parent>=0)items[it.parent-offset].locked=true;
      offset+=items.length;
      return {name:[m(r.group),m(r.name)].filter(Boolean).join(' · ')||'Room '+(ri+1),items};
    }).filter((r:any)=>r.items.length);
    const discount=Math.max(0,num(v.discountVal));
    return {title:b.isFinal?(b.ongoingType?'Additional work':'Final estimate'):m(tierCfg(state,k).name),description:m(v.scopeOfWork||v.title||tierCfg(state,k).scope),rooms,
      terms:{design:num(v.designFeeVal),designFixed:v.designFeeType==='fixed',execution:num(v.execFeeVal),execFixed:v.execFeeType==='fixed',
        combined:v.feesCombined?combinedFeeLabel(v):'',discount,fixed:v.discountType==='fixed',work:v.discountOn==='work',
        hidden:v.discountShow===false&&discount>0,gst:!!v.includeGst,materialGST:!!v.includeGst&&v.gstBasis==='material'}};
  });
  const expires=Date.parse(d.until+'T23:59:59.999+05:30');
  if(!Number.isFinite(expires))throw Error('Choose an expiry date.');
  const s:Snapshot={schema:1,stamp:randomId(),expires,itemised:d.itemised===true,split,tiers,banner,pages,asset:'',
    start:Math.max(0,keys.indexOf(b.approvedVersion||b.activeVersion)),meta:{studio:m(state.studioProfile?.name)||'Interior Dezign Studio',
      date:m(b.estimateDate),reference:m(b.estimateNo),revision,client,project,whatsapp}};
  quote(s,[]).forEach((q,i)=>{
    const original=summary(versions[keys[i]]).grandTotal;
    if(!Number.isFinite(original)||Math.abs(q.total-original)>0.000001)throw Error('The proposal total differs from your BOQ. Check the estimate.');
  });
  return s;
}

