// A4 pages are composed at 216 dpi. Rasterising with the browser fonts preserves
// Indian digit grouping, rupee signs and Unicode text without remote font services.
function imagePdf(pages){
  const parts=[],offsets=[0],enc=new TextEncoder();let length=0;
  function write(value){const bytes=typeof value==='string'?enc.encode(value):value;length+=bytes.length;parts.push(bytes)}
  function obj(n,body){offsets[n]=length;write(n+' 0 obj\n'+body+'\n')}
  const ids=pages.map((_,i)=>i*3+3);
  write('%PDF-1.4\n%âãÏÓ\n');
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>\nendobj');
  obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+ids.map(n=>n+' 0 R').join(' ')+'] >>\nendobj');
  pages.forEach((jpg,i)=>{
    const id=ids[i];
    obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.276 841.89] /Resources << /XObject << /Sheet '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>\nendobj');
    obj(id+1,'<< /Type /XObject /Subtype /Image /Width 1785 /Height 2526 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpg.length+' >>\nstream');
    write(jpg);write('\nendstream\nendobj\n');
    const draw='q 595.276 0 0 841.89 0 0 cm /Sheet Do Q\n';
    obj(id+2,'<< /Length '+draw.length+' >>\nstream\n'+draw+'endstream\nendobj');
  });
  const end=length;
  write('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
  offsets.slice(1).forEach(off=>write(String(off).padStart(10,'0')+' 00000 n \n'));
  write('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+end+'\n%%EOF');
  return new Blob(parts,{type:'application/pdf'});
}
export async function composePDF(s,money){
  await document.fonts.ready;
  if(s.logo)try{await s.logo.decode()}catch{}
  const canvas=document.createElement('canvas');canvas.width=1785;canvas.height=2526;
  const ctx=canvas.getContext('2d',{alpha:false});ctx.scale(3,3);ctx.textBaseline='top';
  const ink='#211f1d',bronze='#914626',mut='#645f5c',pages=[],m=s.meta;
  let y=0;
  const font=(size,bold)=>{ctx.font=(bold?'bold ':'normal ')+size+'px Inter, sans-serif'};
  const text=(str,x,pos,size=9,color=ink,bold=false,right=false,width=522)=>{
    font(size,bold);ctx.fillStyle=color;ctx.textAlign=right?'right':'left';ctx.fillText(String(str),x,pos,width);
  };
  function rect(top,height,color){ctx.fillStyle=color;ctx.fillRect(36,top,523,height)}
  function wrap(str,width,size,bold=false){
    font(size,bold);const out=[];
    for(const para of String(str).split('\n')){
      let line='';
      for(const word of para.split(/\s+/).filter(Boolean)){
        const guess=(line?line+' ':'')+word;
        if(ctx.measureText(guess).width<=width){line=guess;continue}
        if(line)out.push(line);
        line='';
        for(const char of word){
          if(ctx.measureText(line+char).width>width){out.push(line);line=''}
          line+=char;
        }
      }
      if(line)out.push(line);
    }
    return out;
  }
  async function end(){
    rect(797,.6,'#dfdad5');text(m.studio+'  ·  '+m.reference+'  /  '+m.revision,36,807,8,mut,false,false,438);
    text('Page '+(pages.length+1),559,807,8,mut,false,true);
    const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.94));
    if(!blob)throw Error('Image encoding');
    pages.push(new Uint8Array(await blob.arrayBuffer()));
  }
  function begin(){
    ctx.fillStyle='white';ctx.fillRect(0,0,595,842);y=34;
    if(!pages.length){
      if(s.logo?.naturalWidth){
        const f=Math.min(523/s.logo.naturalWidth,78/s.logo.naturalHeight);
        ctx.drawImage(s.logo,36,y,s.logo.naturalWidth*f,s.logo.naturalHeight*f);y+=s.logo.naturalHeight*f+14;
      }else{text(m.studio,36,y,15,ink,true);y+=27}
      rect(y,1,bronze);y+=14;
      text('CUSTOMISED ESTIMATE   /   '+m.revision,36,y,8.5,bronze,true,false,310);text(s.date,559,y,9,mut,false,true,160);y+=19;
      text(m.project,36,y,19,ink,true);y+=27;text('Prepared for '+m.client,36,y,11,ink,true);y+=17;
    }else{text(m.project+'  ·  '+m.client,36,y,10,ink,true);y+=19}
    text(s.tier,36,y,10,bronze,true,false,380);text(m.reference,559,y,9,mut,false,true,125);y+=23;
  }
  async function ensure(n){if(y+n>785){await end();begin();return true}return false}
  function heading(room,continued){
    rect(y,24,'#f5f1ed');text(room.name+(continued?' (continued)':''),44,y+7,10,bronze,true,false,370);
    if(!continued)text(money(room.total),551,y+7,10,ink,true,true,125);y+=31;
  }
  begin();
  for(const r of s.rooms){
    if(!r.items.length)continue;
    await ensure(82);heading(r,false);
    for(const item of r.items){
      const details=[item.dim,item.qty+' '+item.unit,item.price?money(item.price.rate)+' / '+item.unit:'',item.locked?'Required scope':''].filter(Boolean);
      if(s.split&&item.price)details.push('Material '+money(item.price.mat)+'  ·  Labour '+money(item.price.lab));
      const lines=[...wrap(item.name,376,10,true).map(t=>[t,10,true]),...wrap(item.spec,383,9).map(t=>[t,9,false]),
        ...wrap(details.join('   ·   '),406,8.5).map(t=>[t,8.5,false])];
      if(y+Math.min(640,lines.length*13+13)>785){await end();begin();heading(r,true)}
      if(item.price)text(money(item.price.amount),551,y,10,ink,true,true,118);
      for(const [line,size,bold] of lines){
        if(await ensure(15))heading(r,true);
        text(line,44,y,size,bold?ink:mut,bold);y+=13;
      }
      y+=3;rect(y,.5,'#ece7e3');y+=9;
    }
    y+=6;
  }
  await ensure(s.rows.length*17+120);
  rect(y,1,bronze);y+=12;text('SELECTION SUMMARY',36,y,9,bronze,true);y+=20;
  for(const [l,v] of [['Original estimate',money(s.original)],['Total savings','− '+money(s.saved)],...s.rows]){
    text(l,36,y,9,mut,false,false,365);text(v,559,y,9,ink,true,true,150);y+=17;
  }
  y+=4;rect(y,33,'#f5f1ed');text('Revised total',45,y+10,12,ink,true);text(money(s.total),550,y+9,14,bronze,true,true,230);
  y+=42;text((s.tax?'Includes applicable GST. ':'GST not applied. ')+'Client selection for studio review. Only retained items are listed.',36,y,8.2,mut);
  await end();canvas.width=canvas.height=1;
  return imagePdf(pages);
}
export async function downloadPDF(s,money,onPrepared){
  const blob=await composePDF(s,money),url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download=('Proposal_'+s.meta.client+'_'+s.meta.revision).replace(/[^\p{L}\p{N}.-]+/gu,'_').slice(0,95)+'.pdf';
  // A real tap on a link avoids a blocked asynchronous download in mobile browsers.
  if(onPrepared&&onPrepared(blob,url,link.download))return;
  try{document.body.append(link);link.click()}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),120000)}
}
