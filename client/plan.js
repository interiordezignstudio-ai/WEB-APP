export function planViewer(data,call,el){
  if(!data.pages)return;
  const panel=el('light'),img=el('drawing'),stage=el('stage'),hint=el('loading');
  let scale=1,x=0,y=0,idx=0,job=0;
  const pointers=new Map(),cache=new Map();
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  function draw(){
    const w=stage.clientWidth,h=stage.clientHeight;
    x=clamp(x,-w*(scale-1)/2,w*(scale-1)/2);y=clamp(y,-h*(scale-1)/2,h*(scale-1)/2);
    img.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+scale+')';
    el('minus').disabled=scale<=1;el('plus').disabled=scale>=10;
  }
  function zoom(s,px=0,py=0,dx=0,dy=0){
    const n=clamp(s,1,10);
    x=px-(px-x)*n/scale+dx;y=py-(py-y)*n/scale+dy;
    scale=n;draw();
  }
  function fit(){scale=1;x=y=0;draw()}
  const loc=e=>{const r=stage.getBoundingClientRect();return [e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2]};
  function geo(){
    const [p,q]=pointers.values();
    if(!q)return [...p,0];
    return [(p[0]+q[0])/2,(p[1]+q[1])/2,Math.hypot(p[0]-q[0],p[1]-q[1])];
  }
  stage.onpointerdown=e=>{if(pointers.size===2)return;stage.setPointerCapture(e.pointerId);pointers.set(e.pointerId,loc(e))};
  stage.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    const [a,b,d]=geo();pointers.set(e.pointerId,loc(e));const [u,v,l]=geo();
    zoom(d?scale*l/d:scale,a,b,u-a,v-b);
  };
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>pointers.delete(e.pointerId);
  stage.addEventListener('wheel',e=>{e.preventDefault();zoom(scale*Math.exp(-e.deltaY*.002),...loc(e))},{passive:false});
  stage.ondblclick=e=>scale>1?fit():zoom(2.4,...loc(e));
  el('minus').onclick=()=>zoom(scale/1.4);el('plus').onclick=()=>zoom(scale*1.4);el('fit').onclick=fit;
  panel.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();x+=e.key==='ArrowLeft'?45:e.key==='ArrowRight'?-45:0;y+=e.key==='ArrowUp'?45:e.key==='ArrowDown'?-45:0;draw();
    }
    if(e.key==='+'||e.key==='=')zoom(scale*1.4);
    if(e.key==='-')zoom(scale/1.4);
  };
  function load(n){
    if(!cache.has(n))cache.set(n,call('planPage',data.stamp,n).then(r=>{
      if(!r.image)throw Error('Missing drawing');return r.image;
    }).catch(e=>{cache.delete(n);throw e}));
    return cache.get(n);
  }
  async function page(n){
    const active=++job;idx=n;
    fit();img.hidden=true;hint.textContent='Loading drawing…';
    el('count').textContent=(n+1)+' / '+data.pages;
    el('prev').disabled=n===0;el('next').disabled=n+1>=data.pages;
    try{
      const url=await load(n);if(active!==job)return;
      img.src=url;img.hidden=false;hint.textContent='';
    }catch{if(active===job)hint.textContent='Drawing unavailable. Close and reopen the plan to retry.'}
  }
  el('plan').hidden=false;
  el('planlabel').textContent=data.pages+' '+(data.pages===1?'sheet':'sheets')+' · Tap to explore';
  el('plan').onclick=()=>{panel.showModal();page(idx)};
  el('close').onclick=()=>panel.close();el('prev').onclick=()=>page(idx-1);el('next').onclick=()=>page(idx+1);
  panel.onclose=()=>pointers.clear();
  window.addEventListener('resize',draw);
  load(0).then(url=>{const im=new Image();im.alt='Floor plan thumbnail';im.src=url;el('thumb').replaceChildren(im)}).catch(()=>{});
}
