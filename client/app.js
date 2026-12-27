import {quote} from '../v2-src/src/lib/proposalCore.ts';
import {planViewer} from './plan.js';
import {downloadPDF} from './print.js';
const $=id=>document.getElementById(id);
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const money=n=>'₹'+Math.round(n).toLocaleString('en-IN');
const content=(id,v)=>$(id).textContent=v;
const esc=v=>String(v??'').replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[x]));
const path={
  arrow:'M5 12h14m-6-6 6 6-6 6',
  chat:'M4 16a9 9 0 1 1 4 4l-5 1 1-5zm4-7c1 3 4 6 7 7l1-2-2-1-1 1-3-3 1-1-1-2z',
  file:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  expand:'M4 10V4h6m4 0h6v6m0 4v6h-6M4 14v6h6',
  plan:'M3 3h18v18H3zM3 12h6v3m0 4v2m7-18v10h5M9 8V3',
  down:'m6 9 6 6 6-6',close:'M6 6l12 12M6 18 18 6',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2'
};
const icon=(kind,size=18)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="'+path[kind]+'"/></svg>';
const device=__MODE__;
const demo=__EXAMPLE__;
let stamp=0,key='',data,active=0,rows=[],last=[],dropped=new Set(),filtered=false,folded=new Set(),timer,working=false,loading=false,stale=false;
const pending=new Map();
let noticeTimer,saveUrl='';
function status(text,hold=false){
  clearTimeout(noticeTimer);content('status',text);$('status').hidden=!text;
  if(!hold)noticeTimer=setTimeout(()=>{$('status').hidden=true},2600);
}
function failed(message){
  stale=true;clearTimeout(timer);clearTimeout(noticeTimer);
  $('message').value='';$('chat').removeAttribute('href');
  for(const id of ['rooms','tiers','logo','costs','thumb','message'])$(id).replaceChildren();
  $('drawing').removeAttribute('src');document.querySelectorAll('dialog[open]').forEach(x=>x.close());
  $('app').hidden=true;$('wait').hidden=false;
  $('wait').querySelector('h1').textContent='Proposal unavailable';
  const p=document.createElement('p');p.textContent=message;
  $('wait').querySelector('.skeleton')?.replaceWith(p);
}
if(device==='preview')window.addEventListener('message',e=>{
  if(e.source!==parent||e.data?.app!=='ids-preview-v1')return;
  pending.get(e.data.seq)?.(e.data.result);
});
function rpc(op,...args){
  if(device==='example')return Promise.resolve(op==='readProposal'?demo.data:{image:demo.plan});
  return new Promise((resolve,reject)=>{
    const seq=++stamp;
    const timeout=setTimeout(()=>{pending.delete(seq);reject(Error('Connection timed out.'))},45000);
    const done=r=>{
      clearTimeout(timeout);pending.delete(seq);
      if(!r||r.error){if(r?.error)failed(r.error);reject(Error('Unavailable'));return}
      resolve(r);
    };
    if(device==='preview'){
      pending.set(seq,done);parent.postMessage({app:'ids-client-v1',op,args,seq},'*');
    }else google.script.run.withFailureHandler(()=>done(null)).withSuccessHandler(done)[op](key,...args);
  });
}
const animations=new WeakMap();
function amount(node,n,prefix=''){
  const from=Number(node.dataset.value);
  cancelAnimationFrame(animations.get(node)||0);
  const start=performance.now();
  function draw(v){node.dataset.value=String(v);node.textContent=prefix+money(v)}
  if(reduced()||!Number.isFinite(from)||n===from){draw(n);return}
  function tick(now){
    const x=Math.min(1,Math.max(0,(now-start)/230));
    draw(from+(n-from)*(1-Math.pow(1-x,4)));
    if(x<1)animations.set(node,requestAnimationFrame(tick));else draw(n);
  }
  animations.set(node,requestAnimationFrame(tick));
}
const pair=(name,value)=>'<div class="pair"><span>'+esc(name)+'</span><b>'+esc(value)+'</b></div>';
function fees(p){
  const list=[];
  list.push(['Selected work',money(p.rooms.reduce((n,r)=>n+r.total,0))]);
  if(p.combined){if(p.design||p.execution)list.push([p.combined,money(p.design+p.execution)])}
  else{
    if(p.design)list.push(['Design fee',money(p.design)]);
    if(p.execution)list.push(['Site execution fee',money(p.execution)]);
  }
  if(p.discount)list.push(['Discount','− '+money(p.discount)]);
  if(p.tax&&p.gst!=null)list.push(['GST · 18%',money(p.gst)]);
  if(p.tax&&p.gst===null)list.push(['Applicable GST','Included']);
  return list;
}
function build(){
  const m=data.meta;
  active=data.start;last=data.original;
  if(data.banner){const logo=new Image();logo.src=data.banner;logo.alt=m.studio;$('logo').append(logo)}
  else content('logo',m.studio);
  content('kind',device==='preview'?'Designer preview':device==='example'?'Sample proposal':'Design proposal');
  content('revision',m.revision);
  content('reference',(device==='example'?'Sample · ':device==='preview'?'Preview · ':'')+m.reference);
  content('project',m.project);content('client',m.client);
  const date=new Date(m.date+'T12:00:00+05:30');
  const format={day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'};
  content('date',isNaN(+date)?m.date:date.toLocaleDateString('en-IN',format));
  content('studio',m.studio);
  content('expiry',device==='example'?'Sample for review only':'Valid through '+new Date(data.expires).toLocaleDateString('en-IN',format));
  if(device==='live'){
    const expire=()=>{if(Date.now()>=data.expires)failed('This link has expired. Please request a new revision.')};
    setInterval(expire,15000);document.addEventListener('visibilitychange',expire);window.addEventListener('pageshow',expire);
  }
  content('choose',data.tiers.length===1?'Your scope':'Choose your finish');
  content('sync',data.tiers.length===1?'':'Selections carry across all options');
  $('thumb').innerHTML=icon('plan',28);$('expand').innerHTML=icon('expand',17);$('close').innerHTML=icon('close');
  $('wa').innerHTML=icon('chat')+'Share my selection on WhatsApp';
  $('wa2').innerHTML=icon('chat')+'Share on WhatsApp';
  $('pdf').innerHTML=icon('file')+'Download customised PDF';
  $('pdf2').innerHTML=icon('file')+'PDF';
  content('note',device==='live'?'Your changes stay on this page. Review your message before sending.':'Preview only. WhatsApp messages will stay on this screen.');
  $('tiers').innerHTML=data.tiers.map((t,i)=>'<button class="tier" data-tier="'+i+'"><small>'+(data.tiers.length===1?'Scope':'Option '+(i+1))+'</small><i></i><b>'+esc(t.title)+'</b><strong></strong><span class="desc">'+esc(t.description)+'</span></button>').join('');
  $('tiers').onclick=e=>{
    const b=e.target.closest('[data-tier]');if(!b||Number(b.dataset.tier)===active)return;
    active=Number(b.dataset.tier);renderRooms();renderPrices();
  };
  $('filter').onclick=()=>{filtered=!filtered;folded.clear();renderRooms();renderPrices()};
  $('reset').onclick=()=>{dropped.clear();folded.clear();renderRooms();change();status('All items restored')};
  $('rooms').onclick=e=>{
    const head=e.target.closest('[data-room]'),btn=e.target.closest('[data-item]');
    if(head){
      const i=Number(head.dataset.room),box=$('group'+i);const closed=folded.has(i);
      if(closed)folded.delete(i);else folded.add(i);
      head.setAttribute('aria-expanded',String(closed));
      box.getAnimations().forEach(a=>a.cancel());
      if(closed)box.hidden=false;
      if(reduced()){box.hidden=!closed;return}
      const anim=box.animate([{transform:'translateY(-6px)',opacity:0},{transform:'none',opacity:1}],
        {direction:closed?'normal':'reverse',duration:190,easing:'cubic-bezier(.22,1,.36,1)'});
      anim.onfinish=()=>{box.hidden=folded.has(i)};
    }else if(btn)toggle(Number(btn.dataset.item));
  };
  $('detail').onclick=()=>$('summary').scrollIntoView({behavior:reduced()?'auto':'smooth',block:'start'});
  $('pdf').onclick=$('pdf2').onclick=pdf;
  $('wa').onclick=$('wa2').onclick=share;
  $('cancel').onclick=()=>$('share').close();
  $('closeSave').onclick=()=>$('save').close();
  $('save').onclose=()=>{
    const url=saveUrl;saveUrl='';
    if(url)setTimeout(()=>URL.revokeObjectURL(url),60000);
    $('shareFile').onclick=null;
    $('downloadCopy').removeAttribute('href');
    $('downloadCopy').removeAttribute('download');
    content('saveDetails','');content('saveHelp','');
  };
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText($('message').value);content('copy','Copied')}
    catch{$('message').focus();$('message').select();content('copy','Text selected · use Copy')}
  };
  $('wait').hidden=true;$('app').hidden=false;
  renderRooms();renderPrices();planViewer(data,rpc,$);
}
function renderRooms(light=false){
  const t=data.tiers[active];rows=t.rooms.flatMap(r=>r.items);
  [...$('tiers').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===active)));
  content('finish',t.description);
  const wasFiltered=filtered;
  if(!dropped.size)filtered=false;
  $('filter').disabled=!dropped.size;$('reset').disabled=!dropped.size;
  $('filter').setAttribute('aria-pressed',String(filtered));content('filter',filtered?'Show all items':'View dropped items ('+dropped.size+')');
  if(light&&!wasFiltered&&document.querySelectorAll('#rooms .line').length===rows.length){
    let index=0;
    t.rooms.forEach((room,ri)=>{
      let count=0;
      for(const item of room.items){
        const n=index++,off=dropped.has(n);
        if(!off)count++;
        const b=document.querySelector('[data-item="'+n+'"]');
        if(!b||b.getAttribute('aria-checked')===String(!off))continue;
        b.setAttribute('aria-checked',String(!off));
        b.setAttribute('aria-label',(off?'Restore ':'Include ')+item.name);
        b.lastChild.textContent=off?'Restore':'Included';
        b.closest('.line').classList.toggle('off',off);
      }
      document.querySelector('[data-room="'+ri+'"] .room-name small').textContent=count+' of '+room.items.length+' included';
      const group=$('group'+ri);
      if(!folded.has(ri))group.hidden=false;
    });
    return;
  }
  let index=0;
  $('rooms').innerHTML=t.rooms.map((room,ri)=>{
    let count=0;
    const lines=room.items.map(it=>{
      const i=index++,off=dropped.has(i);
      if(!off)count++;
      if(filtered&&!off)return '';
      const dimensions=[it.dim,it.qty+' '+it.unit].filter(Boolean).join(' · ');
      const control=it.locked?'<span class="required">'+icon('lock',13)+'Required scope</span>':
        '<button role="switch" class="switch" data-item="'+i+'" aria-checked="'+!off+'" aria-label="'+(off?'Restore ':'Include ')+esc(it.name)+'"><i aria-hidden="true"></i>'+(off?'Restore':'Included')+'</button>';
      return '<div class="line'+(off?' off':'')+(it.parent>=0?' child':'')+'"><div class="identity"><div><h3>'+esc(it.name)+'</h3>'+
        (it.spec?'<p>'+esc(it.spec)+'</p>':'')+'<small>'+esc(dimensions)+'</small></div></div><div class="row-tools">'+
        (data.itemised?'<div id="price'+i+'" class="price"></div>':'')+control+'</div></div>';
    }).join('');
    if(!lines)return '';
    return '<article class="room" style="animation-delay:'+Math.min(75,ri*22)+'ms"><button class="room-head" data-room="'+ri+'" aria-controls="group'+ri+'" aria-expanded="'+!folded.has(ri)+'">'+
      '<span class="num">'+String(ri+1).padStart(2,'0')+'</span><span class="room-name"><b>'+esc(room.name)+'</b><small>'+count+' of '+room.items.length+' included</small></span>'+
      '<strong id="sub'+ri+'"></strong>'+icon('down',17)+'</button><div id="group'+ri+'" '+(folded.has(ri)?'hidden':'')+'>'+lines+'</div></article>';
  }).join('');
}
function renderPrices(){
  const t=data.tiers[active],p=last[active],original=data.original[active],save=original.total-p.total;
  [...$('tiers').children].forEach((b,i)=>amount(b.querySelector('strong'),last[i].total));
  let n=0;
  t.rooms.forEach((r,i)=>{
    if($('sub'+i))amount($('sub'+i),p.rooms[i].total);
    r.items.forEach((it,j)=>{
      const node=$('price'+n++);
      if(!node)return;
      const v=p.rooms[i].lines[j]||original.rooms[i].lines[j];
      node.innerHTML=money(v.amount)+'<small>'+money(v.rate)+' / '+esc(it.unit)+'</small>'+
        (data.split?'<small>Material '+money(v.mat)+' · Labour '+money(v.lab)+'</small>':'');
    });
  });
  const name=data.tiers.length===1?'Final':'Option '+(active+1);
  content('active',name);content('act2',name+' · Revised');
  for(const id of ['original','orig2'])amount($(id),original.total);
  for(const id of ['saving','saving2'])amount($(id),save,id==='saving'&&save>0?'− ':'');
  for(const id of ['total','total2'])amount($(id),p.total);
  $('costs').innerHTML=fees(p).map(([k,v])=>pair(k,v)).join('');
  content('tax',loading?'Updating prices…':p.tax?'Includes applicable GST':'GST not applied');
}
function enabled(){
  $('app').classList.toggle('repricing',loading);
  $('tiers').setAttribute('aria-busy',String(loading));
  for(const id of ['wa','wa2','pdf','pdf2'])$(id).disabled=loading||working||stale;
}
function toggle(i){
  if(rows[i].locked)return;
  if(dropped.has(i)){
    dropped.delete(i);if(rows[i].parent>=0)dropped.delete(rows[i].parent);
  }else{
    dropped.add(i);
    rows.forEach((it,j)=>{if(it.parent===i)dropped.add(j)});
  }
  change();
  const b=document.querySelector('[data-item="'+i+'"]');
  if(b){b.focus({preventScroll:true});if(!reduced())b.animate([{opacity:.4,transform:'scale(.98)'},{opacity:1,transform:'scale(1)'}],{duration:210})}
}
let sequence=0,confirmed=[];
function change(){
  const run=++sequence,ids=[...dropped];
  clearTimeout(timer);status('');
  if(!ids.length||data.local){
    last=ids.length?quote(data,ids):data.original;
    confirmed=ids;loading=false;
  }else{
    loading=true;status('Updating all options…',true);
    timer=setTimeout(async()=>{
      try{
        const next=await rpc('priceProposal',data.stamp,ids);
        if(run!==sequence)return;
        last=next;confirmed=ids;status('');
      }catch{
        if(run!==sequence||stale)return;
        dropped=new Set(confirmed);renderRooms();status('Could not update. Previous selections restored.');
      }
      loading=false;renderPrices();enabled();
    },180);
  }
  renderRooms(true);renderPrices();enabled();
}
function selection(){
  const m=data.meta,t=data.tiers[active],p=last[active],o=data.original[active].total;
  const tier=(data.tiers.length>1?'Option '+(active+1)+' · ':'')+t.title;
  const lines=['Hello '+m.studio+',','',m.client+' · '+m.project,m.reference+' · '+m.revision,tier,'','Dropped items'];
  let index=0;
  const rooms=t.rooms.map((r,ri)=>{
    const removed=[],kept=[];
    r.items.forEach((it,j)=>{
      if(dropped.has(index++))removed.push('• '+it.name+' ('+it.qty+' '+it.unit+')');
      else kept.push({...it,price:p.rooms[ri].lines?.[j]});
    });
    if(removed.length)lines.push(r.name,...removed);
    return {name:r.name,items:kept,total:p.rooms[ri].total};
  });
  if(!dropped.size)lines.push('None');
  lines.push('','Original estimate '+money(o),'Total savings '+money(o-p.total),'Revised total '+money(p.total),'','Please review my selection and confirm the revised quotation.');
  return {meta:m,tier,rooms,original:o,saved:o-p.total,total:p.total,rows:fees(p),tax:p.tax,split:data.split,
    message:lines.join('\n'),logo:data.banner?$('logo').querySelector('img'):null,date:$('date').textContent};
}
function share(){
  if(loading||working||stale)return;
  const a=selection(),base='https://wa.me/'+a.meta.whatsapp,url=base+'?text='+encodeURIComponent(a.message);
  if(device==='live'&&url.length<1900){
    const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';document.body.append(link);link.click();link.remove();return;
  }
  $('message').value=a.message;content('copy','Copy message');
  $('chat').hidden=device!=='live';if(device==='live')$('chat').href=base;
  if(device!=='live')$('share').querySelector('p').textContent='Preview only. This sample will not send a message.';
  $('share').showModal();
}
async function pdf(){
  if(loading||working||stale)return;
  working=true;enabled();status('Preparing A4 summary…',true);
  const version=selection();
  try{
    await downloadPDF(version,money,(blob,url,filename)=>{
      if(stale){URL.revokeObjectURL(url);return true}
      if(!matchMedia('(max-width: 960px), (pointer: coarse)').matches)return false;
      saveUrl=url;
      const a=$('downloadCopy'),share=$('shareFile');
      a.href=url;a.download=filename;
      content('saveDetails',version.tier+' · '+version.meta.revision+' · '+money(version.total));
      content('saveHelp','');
      share.hidden=true;
      if(device==='live'&&navigator.canShare&&typeof File==='function'){
        const file=new File([blob],filename,{type:'application/pdf'});
        try{
          if(navigator.canShare({files:[file]})){
            share.hidden=false;
            share.onclick=async()=>{
              try{await navigator.share({files:[file],title:version.meta.project})}
              catch(e){if(e.name!=='AbortError')content('saveHelp','Use Download PDF or reopen the proposal in Safari.')}
            };
          }
        }catch{}
      }
      $('save').showModal();
      return true;
    });
    status(stale||saveUrl?'':'PDF ready. Use Save to Files if your phone opens a preview.');
  }
  catch{status('Unable to download. Try opening the link in Safari or Chrome.')}
  finally{working=false;enabled()}
}
async function start(){
  try{
    if(device==='live'){
      if(!window.google?.script?.url)throw Error();
      const loc=await new Promise((ok,reject)=>{
        const timeout=setTimeout(()=>reject(Error('Cannot open link')),15000);
        google.script.url.getLocation(r=>{clearTimeout(timeout);ok(r)});
      });
      key=String(loc.hash||'').replace(/^#/,'');
      if(typeof key!=='string'||!/^[\w-]{32}$/.test(key))throw Error();
    }
    data=await rpc('readProposal');build();
  }catch{if(!stale)failed('Open the full link shared by the studio, or request an updated proposal.')}
}
start();
