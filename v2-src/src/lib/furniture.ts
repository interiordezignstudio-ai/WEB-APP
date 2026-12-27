/* eslint-disable @typescript-eslint/no-explicit-any */
import {saveStudio,uid} from './save';
import {getDateOffset} from './tasks';
import type {Spec,SpecBlock,SpecCol} from './docspec';
import {fileSafe} from './pdf';

export type Laminate = {
  id:string; surface:string; brand:string; code:string; shade:string;
  finish:string; thickness:string; photo:string;
};
export type FurnitureItem = {
  id:string; room:string; name:string; qty:number; size:string;
  material:string; notes:string; photo?:string; laminates:Laminate[];
};

export const blankLaminate=(surface='Outer / shutters'):Laminate=>({
  id:uid('lam'),surface,brand:'',code:'',shade:'',finish:'',thickness:'',photo:''
});
export const blankFurniture=(room=''):FurnitureItem=>({
  id:uid('fur'),room,name:'',qty:1,size:'',material:'',notes:'',photo:'',laminates:[blankLaminate()]
});
export function copyFurniture(item:FurnitureItem):FurnitureItem {
  return {...item,id:uid('fur'),laminates:item.laminates.map(l=>({...l,id:uid('lam')}))};
}
export function furnitureFor(client:any):FurnitureItem[]{
  return Array.isArray(client?.furnitureList)?client.furnitureList:[];
}
export const partCount=(list:FurnitureItem[])=>list.reduce((n,row)=>n+Number(row.qty),0);
export function groupFurniture(list:FurnitureItem[]) {
  const groups=new Map<string,FurnitureItem[]>();
  list.forEach(row=>{
    if(!groups.has(row.room))groups.set(row.room,[]);
    groups.get(row.room)!.push(row);
  });
  return groups;
}
export const sampleUrl=(v='')=>/^data:image\/(jpeg|png);base64,/i.test(v)?v:'';
export const filled=(l:Laminate)=>!![l.brand,l.code,l.shade,l.finish,l.thickness,l.photo].some(v=>v.trim());
export const labelFor=(l:Laminate)=>[l.brand,l.code,l.shade].filter(Boolean).join(' · ');
export const finishFor=(l:Laminate)=>[l.finish,l.thickness?(l.thickness+' mm'):''].filter(Boolean).join(' · ');
const clean=(value:string)=>value.trim().replace(/\s+/g,' ');

export function normalizeFurniture(draft:FurnitureItem) {
  const laminates=draft.laminates.filter(filled).map(l=>({
    ...l,surface:clean(l.surface),brand:clean(l.brand),code:clean(l.code),shade:clean(l.shade),
    finish:clean(l.finish),thickness:clean(l.thickness),photo:sampleUrl(l.photo)
  }));
  return {...draft,room:clean(draft.room),name:clean(draft.name),size:clean(draft.size),
    qty:Number(draft.qty),material:clean(draft.material),notes:draft.notes.trim(),photo:sampleUrl(draft.photo),laminates};
}
export function invalidFurniture(item:FurnitureItem) {
  if(!item.room || !item.name)return 'Enter a room and a furniture name.';
  if(!Number.isSafeInteger(item.qty)||item.qty<1||item.qty>9999)return 'Use a whole quantity from 1 to 9,999.';
  for(const l of item.laminates){
    if(!l.surface)return 'Name the surface for each laminate.';
    if(l.thickness && !(Number.isFinite(Number(l.thickness)) && Number(l.thickness)>0))return 'Enter a positive laminate thickness in mm.';
  }
  return '';
}

// Only touch this client's list. Start from the latest record so unrelated changes survive.
// Passing the original row also guards against overwriting an edit in a different tab.
export function writeFurniture(clientId:string, draft:FurnitureItem|null, original?:FurnitureItem){
  const next=draft && normalizeFurniture(draft);
  if(next && invalidFurniture(next))return invalidFurniture(next);
  if(!next&&!original)return 'Choose a piece first.';
  let problem='';
  const ok=saveStudio(data=>{
    const client=(data.clients||[]).find((c:any)=>c.id===clientId);
    if(!client){problem='Client no longer available.';return false;}
    const list=furnitureFor(client).slice();
    const idx=list.findIndex(x=>x.id===(original||next)!.id);
    if(original ? idx<0||JSON.stringify(list[idx])!==JSON.stringify(original) : idx>=0){
      problem='This piece has changed. Reopen it before editing.';return false;
    }
    if(!next)list.splice(idx,1);
    else{
      const room=list.find(x=>x.room.toLowerCase()===next.room.toLowerCase())?.room || next.room;
      const item={...next,room};
      if(original)list[idx]=item;else list.push(item);
    }
    client.furnitureList=list;
  });
  return ok?'':problem||'Could not save. Check available storage or try a smaller photo.';
}

export type FurnitureSource={key:string; title:string; rows:{room:string;name:string;size:string;material:string;qty:number}[]};
export function furnitureSources(state:any,c:any):FurnitureSource[]{
  const options:FurnitureSource[]=[];
  const add=(key:string,title:string,version:any)=>{
    const rows=(version?.rooms||[]).flatMap((room:any)=>(room.items||[])
      .filter((it:any)=>String(it.desc||'').trim()&&!it.labourOnly)
      .map((it:any)=>({
        room:[room.group,room.name].filter(Boolean).join(' · '),name:String(it.desc).trim(),
        size:Number(it.len)>0 && Number(it.ht)>0 && !Number(it.factor)?it.len+' × '+it.ht+' ft':'',
        material:String(it.specs||'').trim(),
        // Measured square footage, running feet, etc. are never furniture counts.
        qty:it.unit==='nos'&&Number.isSafeInteger(Number(it.qty))&&Number(it.qty)>0?Number(it.qty):1
      })));
    if(rows.length)options.push({key,title,rows});
  };
  const boq=state.boqs?.[c.id];
  if(c.finalBoqId)add('final','Final estimate',state.boqs?.[c.finalBoqId]?.versions?.A);
  for(const k of new Set([boq?.approvedVersion,boq?.activeVersion,'A','B','C'])){
    if(!k)continue;
    add(k,'Option '+k+(boq?.approvedVersion===k?' · Approved':''),boq?.versions?.[k]);
  }
  return options;
}

export function furnitureSpec(c:any,items=furnitureFor(c)):Spec{
  const blocks:SpecBlock[]=[];
  const groups=groupFurniture(items);
  for(const [room,rows] of groups){
    const total=partCount(rows);
    blocks.push({type:'heading',text:room,right:total+' '+(total===1?'piece':'pieces')});
    // Keep the original table widths for rooms without furniture images.
    const images=rows.some(x=>sampleUrl(x.photo));
    const samples=rows.some(x=>x.laminates.some(l=>sampleUrl(l.photo)));
    const photoW=images?32:0, sampleW=samples?(images?22:24):0;
    const pieceW=images?(samples?43:52):(samples?53:64);
    const surfaceW=images?(samples?26:29):(samples?32:35);
    const cols:SpecCol[]=[
      {label:'Furniture',w:pieceW},{label:'Qty',w:12,align:'right'},
      {label:'Surface',w:surfaceW},{label:'Laminate details',w:186-photoW-pieceW-12-surfaceW-sampleW}
    ];
    if(images)cols.unshift({label:'Photo',w:photoW,type:'img',contain:true});
    if(samples)cols.push({label:'Sample',w:sampleW,type:'img'});
    const lines=rows.flatMap((x,i)=>{
      const spec=[x.size,x.material,x.notes].filter(Boolean).join('\n');
      return (x.laminates.length?x.laminates:[null]).map((l,k)=>{
        const cells:any[]=[{main:(i+1)+'. '+x.name,sub:k?'':spec},k?'':String(x.qty),
          l?l.surface:'—',l?{main:labelFor(l)||finishFor(l)||'Sample photo',sub:labelFor(l)?finishFor(l):''}:'Not specified'];
        const image=k?'':sampleUrl(x.photo);
        if(images)cells.unshift(image);
        if(samples)cells.push(l?sampleUrl(l.photo):'');
        return {cells,imgH:image?24:l&&sampleUrl(l.photo)?18:0};
      });
    });
    blocks.push({type:'table',cols,rows:lines,imgH:18});
  }
  return {
    title:'Furniture & laminate schedule',docTitle:'Furniture list · '+c.name,
    filename:'Furniture_'+fileSafe(c.name)+(groups.size===1?'_'+fileSafe(items[0].room):''),
    info:{leftLabel:'Prepared for',leftName:c.name,leftSub:c.address||'',
      rightLabel:'Furniture list',rightLines:['Date: '+getDateOffset(0),
        groups.size+' '+(groups.size===1?'room':'rooms')+' · '+partCount(items)+' '+(partCount(items)===1?'piece':'pieces')]},
    blocks,footer:true
  };
}

export function furnitureSheet(c:any) {
  return furnitureFor(c).flatMap(x=>(x.laminates.length?x.laminates:[null]).map((l,i)=>({
    Room:x.room,Furniture:x.name,Qty:i?'':x.qty,Size:x.size,Material:x.material,Notes:x.notes,
    Surface:l?.surface||'',Brand:l?.brand||'',Code:l?.code||'',Shade:l?.shade||'',
    Finish:l?.finish||'','Thickness (mm)':l?.thickness||''
  })));
}
