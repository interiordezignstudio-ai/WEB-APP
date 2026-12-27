/* Shared, deterministic pricing. No app imports. Only publicView and quote results
   may cross the client boundary. Never pass a raw estimate to the viewer. */
type Terms={
  design:number;designFixed:boolean;execution:number;execFixed:boolean;combined:string;
  discount:number;fixed:boolean;work:boolean;hidden:boolean;gst:boolean;materialGST:boolean;
};
type Item={name:string;spec:string;dim:string;qty:number;unit:string;parent:number;locked:boolean;
  rate:number;mat:number;lab:number};
type Room={name:string;items:Item[]};
type Tier={title:string;description:string;rooms:Room[];terms:Terms};
export type Meta={studio:string;date:string;reference:string;revision:string;client:string;project:string;whatsapp:string};
export type Snapshot={schema:1;stamp:string;expires:number;meta:Meta;banner:string;pages:number;asset:string;
  itemised:boolean;split:boolean;tiers:Tier[];start:number};

export function validateDrops(s:Snapshot, dropped:number[]){
  const rows=s.tiers[0].rooms.flatMap(r=>r.items);
  if(!Array.isArray(dropped)||dropped.length>rows.length)throw Error('Invalid scope');
  const excluded=new Set(dropped);
  for(const i of excluded)if(!Number.isSafeInteger(i)||i<0||!rows[i]||rows[i].locked)throw Error('Invalid scope');
  rows.forEach((it,i)=>{if(it.parent>=0&&excluded.has(it.parent)&&!excluded.has(i))throw Error('Linked line required')});
  return excluded;
}
export function quote(s:Snapshot,dropped:number[]){
  const excluded=validateDrops(s,dropped);
  return s.tiers.map(t=>{
    const f=t.terms;
    let subtotal=0,materials=0,index=0;
    const amounts=t.rooms.map(r=>r.items.map(it=>{
      if(excluded.has(index++))return 0;
      const amount=it.qty*it.rate;
      subtotal+=amount;
      if(f.materialGST)materials+=it.qty*it.mat;
      return amount;
    }));
    let design=f.designFixed?f.design:subtotal*f.design/100;
    let execution=f.execFixed?f.execution:subtotal*f.execution/100;
    const gross=subtotal+design+execution, base=f.work?subtotal:gross;
    const discount=Math.min(base,f.fixed?f.discount:base*f.discount/100);
    const net=gross-discount;
    const factor=f.work?(subtotal>0?(subtotal-discount)/subtotal:1):(gross>0?net/gross:1);
    const gst=f.gst?(f.materialGST?materials*factor:net)*0.18:0;
    const hidden=f.hidden&&discount>0;
    const scale=hidden?factor:1;
    if(hidden&&!f.work){design*=scale;execution*=scale}
    let cursor=0;
    const rooms=amounts.map((lines,ri)=>{
      const total=lines.reduce((a,b)=>a+b,0)*scale;
      if(!s.itemised)return {total};
      return {total,lines:lines.map((amt,i)=>{
        if(excluded.has(cursor++))return null;
        const it=t.rooms[ri].items[i];
        return {amount:amt*scale,rate:it.rate*scale,...(s.split?{mat:it.mat*scale,lab:it.lab*scale}:{})};
      })};
    });
    const total=net+gst;
    if(!Number.isFinite(total))throw Error('Invalid total');
    return {rooms,design,execution,combined:f.combined,discount:hidden?0:discount,
      gst:f.materialGST&&!s.split?null:gst,tax:f.gst,total};
  });
}
export function publicView(s:Snapshot){
  // Exact local recalculation is safe only when all its inputs are meant to be visible.
  const local=s.itemised&&s.tiers.every(t=>!t.terms.hidden&&(!t.terms.materialGST||s.split));
  const tiers=s.tiers.map(t=>({
    title:t.title,description:t.description,
    ...(local?{terms:{design:t.terms.design,designFixed:t.terms.designFixed,execution:t.terms.execution,
      execFixed:t.terms.execFixed,combined:t.terms.combined,discount:t.terms.discount,fixed:t.terms.fixed,
      work:t.terms.work,hidden:false,gst:t.terms.gst,materialGST:t.terms.materialGST}}:{}),
    rooms:t.rooms.map(r=>({name:r.name,items:r.items.map(it=>({
      name:it.name,spec:it.spec,dim:it.dim,qty:it.qty,unit:it.unit,locked:it.locked,parent:it.parent,
      ...(local?{rate:it.rate,...(s.split?{mat:it.mat,lab:it.lab}:{})}:{})
    }))}))
  }));
  const m=s.meta;
  return {meta:{studio:m.studio,project:m.project,client:m.client,date:m.date,revision:m.revision,reference:m.reference,whatsapp:m.whatsapp},
    stamp:s.stamp,expires:s.expires,itemised:s.itemised,split:s.split&&s.itemised,local,tiers,start:s.start,
    banner:s.banner,pages:s.pages,original:quote(s,[])};
}

