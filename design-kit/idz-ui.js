/* =====================================================================
   IDZ UI — behaviour for idz-ui.css. Plain JavaScript, no dependencies.
   Load after your HTML:  <script src="idz-ui.js"></script>  then  UI.init({...})
   Everything is optional; call only what your OS needs.
   ===================================================================== */
(function(){
'use strict';
const R=document.documentElement,$=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}};
const icon=(n,size)=>`<svg class="i"${size?` style="width:${size}px;height:${size}px"`:''} aria-hidden="true"><use href="#i-${n}"/></svg>`;

/* ---------- accents: [button, hover, light/dark-mode text, chrome tint] ---------- */
const ACCENTS={blue:['#0066CC','#0058B0','#4DA3FF','#0066CC'],graphite:['#5B5B60','#48484C','#AEAEB2','#5B5B60'],indigo:['#4B49C8','#3E3CAB','#8E8CFF','#4B49C8'],teal:['#00707E','#005C68','#5AC8D8','#00707E'],walnut:['#7A5C3E','#654B32','#C9A27C','#7A5C3E']};

/* ---------- settings: style, theme, accent, motion, fold, frost, wallpaper ---------- */
let KEY='idz-ui-prefs',P={style:'glass',theme:'auto',accent:'blue',motion:'full',fold:false,frost:14},WALL='';
const mq=matchMedia('(prefers-color-scheme: dark)'),rmq=matchMedia('(prefers-reduced-motion: reduce)');
function apply(){
 const dark=P.theme==='dark'||(P.theme==='auto'&&(R.dataset.theme?R.dataset.theme==='dark':mq.matches));
 R.classList.toggle('dark',dark);R.classList.toggle('soft',P.style==='soft');R.classList.toggle('glass',P.style!=='soft');
 R.classList.toggle('rm',P.motion==='reduced'||rmq.matches);R.classList.toggle('fold',!!P.fold);
 if(!ACCENTS[P.accent])P.accent='blue';const a=ACCENTS[P.accent];
 ['--acc','--acc-h','--acc-b','--acc-d'].forEach((k,i)=>R.style.setProperty(k,a[i]));
 R.style.setProperty('--wall-blur',P.frost+'px');
 const w=$('.ui-wall');if(w){w.classList.toggle('photo',!!WALL);w.style.backgroundImage=WALL?`url("${WALL}")`:''}
 const m=$('meta[name=theme-color]');if(m)m.content=getComputedStyle(R).getPropertyValue('--wall-base').trim();
 nav.move(false);
}
const prefs={
 get:()=>({...P,wallpaper:WALL}),
 set(o){if('wallpaper' in o){WALL=o.wallpaper||'';try{WALL?localStorage.setItem(KEY+'-wall',WALL):localStorage.removeItem(KEY+'-wall')}catch(e){toast('Photo too large to keep after closing')}}
  Object.keys(P).forEach(k=>{if(k in o)P[k]=o[k]});store.set(KEY,P);apply()},
 /* shrink a chosen image file to 1600px and use it as wallpaper */
 wallpaperFromFile(file){return new Promise(res=>{if(!file)return res(false);const img=new Image();img.onload=()=>{const k=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(img.src);prefs.set({wallpaper:c.toDataURL('image/jpeg',.82)});res(true)};img.onerror=()=>res(false);img.src=URL.createObjectURL(file)})},
 accents:ACCENTS
};

/* ---------- sidebar highlight that glides, never jumps ---------- */
const nav={ready:false,
 move(anim){const navs=$('.navs'),p=navs&&$('.npill',navs),a=navs&&$('.nav.on',navs);if(!p)return;
  if(!a||!a.offsetParent){p.style.opacity=0;return}
  const y=a.offsetTop,h=a.offsetHeight,w=a.offsetWidth,l=a.offsetLeft,d=p.dataset;
  if(d.y==y&&d.h==h&&d.w==w&&d.l==l&&p.style.opacity==='1')return;
  const glide=nav.ready&&anim!==false&&!R.classList.contains('rm');
  if(!glide)p.style.transition='none';
  p.style.opacity=1;p.style.transform=`translateY(${y}px)`;p.style.height=h+'px';p.style.width=w+'px';p.style.left=l+'px';Object.assign(d,{y,h,w,l});
  if(!glide){p.offsetHeight;p.style.transition=''}nav.ready=true},
 /* mark the link whose href matches (e.g. '#bills'); also updates the phone dock */
 set(href){$$('.navs .nav[href],.dock a[href]').forEach(a=>{const on=a.getAttribute('href')===href;a.classList.toggle('on',on);on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});nav.move()}
};

/* ---------- windows (centred on laptop, bottom sheets on phone) ---------- */
let W=null,lastFocus=null,PT=null,suppress=false;
document.addEventListener('pointerdown',e=>{PT={x:e.clientX,y:e.clientY}},true);
function openWindow({title='',body='',footer='',wide=false,cls='',onClose}={}){
 closeWindow(true);lastFocus=document.activeElement;
 const sc=document.createElement('div');sc.className='scrim';sc.onclick=()=>{if(!suppress)closeWindow()};
 const w=document.createElement('div');w.className='win'+(wide?' wide':'')+(cls?' '+cls:'');w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');w.setAttribute('aria-label',title||'Window');
 w.innerHTML=`<div class="grab"></div>${title?`<div class="wh"><h3>${esc(title)}</h3><button class="ib" data-ui-close aria-label="Close">${icon('x')}</button></div>`:''}<div class="wb"></div>${footer?'<div class="wf"></div>':''}`;
 const put=(el,c)=>{if(c instanceof Node)el.append(c);else el.innerHTML=c};
 put($('.wb',w),body);if(footer)put($('.wf',w),footer);
 document.body.append(sc,w);W={w,sc,onClose};
 if(PT&&!cls.includes('pal')&&innerWidth>640){const r=w.getBoundingClientRect();w.style.transformOrigin=`${Math.max(0,Math.min(100,(PT.x-r.left)/r.width*100))}% ${Math.max(0,Math.min(100,(PT.y-r.top)/r.height*100))}%`}
 requestAnimationFrame(()=>{sc.classList.add('show');w.classList.add('show');const f=$('input:not([type=checkbox]):not([type=range]):not([type=hidden]),select,textarea',w);(f&&matchMedia('(hover:hover)').matches?f:$('[data-ui-close]',w)||w)?.focus?.()});
 return w;
}
function closeWindow(now){if(!W)return;const{w,sc,onClose}=W;W=null;if(now||R.classList.contains('rm')){w.remove();sc.remove()}else{w.classList.remove('show');sc.classList.remove('show');setTimeout(()=>{w.remove();sc.remove()},280)}onClose?.();lastFocus?.focus?.()}

/* ---------- context menu (right-click) / action sheet (press and hold) ---------- */
let CM=null,lpT=null;
const isTouchUI=()=>innerWidth<=640||matchMedia('(pointer:coarse)').matches;
/* items: [{label, icon, run, danger}] or null for a divider */
function menu(items,x,y){
 if(W||!items||!items.length)return;closeMenu();
 const btn=(it,i)=>it?`<button role="menuitem" data-mi="${i}" class="${it.danger?'danger':''}">${it.icon?icon(it.icon):''}${esc(it.label)}</button>`:'<hr>';
 if(x==null||isTouchUI()){const w=openWindow({body:`<div class="sheetmenu" role="menu">${items.map((it,i)=>it?btn(it,i):'').join('')}</div>`});
  $('.wb',w).onclick=e=>{const b=e.target.closest('[data-mi]');if(b){closeWindow(true);items[+b.dataset.mi].run?.()}};return}
 const m=document.createElement('div');m.className='cmenu';m.setAttribute('role','menu');m.innerHTML=items.map(btn).join('');document.body.append(m);
 const r=m.getBoundingClientRect();m.style.left=Math.max(8,Math.min(x,innerWidth-r.width-8))+'px';m.style.top=Math.max(8,Math.min(y,innerHeight-r.height-8))+'px';
 requestAnimationFrame(()=>m.classList.add('show'));CM=m;$('button',m)?.focus();
 m.onclick=e=>{const b=e.target.closest('[data-mi]');if(b){closeMenu();items[+b.dataset.mi].run?.()}};
}
function closeMenu(){if(CM){CM.remove();CM=null}}
const menuRules=[];
/* UI.contextMenu('.row[data-id]', el => [ {label:'Open',icon:'x',run(){...}}, null, {label:'Delete',danger:true,run(){...}} ]) */
function contextMenu(selector,getItems){menuRules.push([selector,getItems])}
const ruleFor=t=>{for(const [s,g] of menuRules){const el=t.closest(s);if(el&&!el.closest('.win'))return[el,g]}return null};
document.addEventListener('contextmenu',e=>{const m=ruleFor(e.target);if(!m)return;e.preventDefault();if(W)return;menu(m[1](m[0]),e.clientX,e.clientY)});
document.addEventListener('pointerdown',e=>{
 if(CM&&!e.target.closest('.cmenu'))closeMenu();
 const m=ruleFor(e.target);if(!m||e.pointerType==='mouse'||e.target.closest('a,button:not(.row):not(.site),input'))return;const el=m[0];
 el.classList.add('pressing');clearTimeout(lpT);
 lpT=setTimeout(()=>{el.classList.remove('pressing');if(W)return;suppress=true;setTimeout(()=>suppress=false,700);navigator.vibrate?.(8);menu(m[1](el))},480);
 const end=()=>{clearTimeout(lpT);el.classList.remove('pressing');['pointerup','pointerleave','pointercancel'].forEach(t=>el.removeEventListener(t,end))};
 ['pointerup','pointerleave','pointercancel'].forEach(t=>el.addEventListener(t,end));
});
document.addEventListener('click',e=>{if(suppress){suppress=false;e.preventDefault();e.stopPropagation()}},true);
addEventListener('scroll',closeMenu,true);addEventListener('resize',()=>{closeMenu();nav.move(false)});

/* ---------- toast with optional Undo ---------- */
let tEl,tT,undoFn=null;
function toast(msg,undo){
 if(!tEl){tEl=document.createElement('div');tEl.className='toast';tEl.setAttribute('role','status');tEl.innerHTML='<span></span><button type="button">Undo</button>';document.body.append(tEl);
  $('button',tEl).onclick=()=>{const f=undoFn;undoFn=null;tEl.classList.remove('show');f?.()}}
 $('span',tEl).textContent=msg;undoFn=undo||null;tEl.classList.toggle('undo',!!undo);tEl.classList.add('show');clearTimeout(tT);tT=setTimeout(()=>{tEl.classList.remove('show');undoFn=null},undo?5000:2400);
}

/* ---------- command palette (⌘K / Ctrl+K and /) ---------- */
let paletteSource=()=>[];
/* UI.setPalette(() => [{label, sub, kind, icon, run}]) */
function palette(){
 const w=openWindow({cls:'pal',body:`<div class="palin">${icon('search')}<input placeholder="Search or type a command" autocomplete="off" aria-label="Search"><kbd>Esc</kbd></div><div class="res" role="listbox"></div>`});
 $('.wb',w).style.padding='0';const q=$('input',w),res=$('.res',w);let sel=0,items=[];
 const draw=()=>{const t=q.value.toLowerCase().trim();items=paletteSource().filter(x=>!t||(x.label+' '+(x.sub||'')).toLowerCase().includes(t)).slice(0,30);sel=Math.min(sel,Math.max(0,items.length-1));
  res.innerHTML=items.map((x,i)=>`<button role="option" class="${i===sel?'on':''}" data-pi="${i}">${x.icon?icon(x.icon,20):''}<div class="who"><b style="font-weight:500">${esc(x.label)}</b>${x.sub?`<span>${esc(x.sub)}</span>`:''}</div>${x.kind?`<small>${esc(x.kind)}</small>`:''}</button>`).join('')||'<div class="empty">No matches</div>';
  $('.on',res)?.scrollIntoView({block:'nearest'})};
 const go=i=>{const r=items[i]?.run;closeWindow(true);r?.()};
 q.oninput=()=>{sel=0;draw()};
 q.onkeydown=e=>{if(e.key==='ArrowDown'){sel=Math.min(sel+1,items.length-1);draw();e.preventDefault()}else if(e.key==='ArrowUp'){sel=Math.max(sel-1,0);draw();e.preventDefault()}else if(e.key==='Enter')go(sel)};
 res.onclick=e=>{const b=e.target.closest('[data-pi]');if(b)go(+b.dataset.pi)};
 draw();setTimeout(()=>q.focus(),30);
}

/* ---------- keyboard: ⌘K, /, Esc, Tab stays in windows, arrows in menus ---------- */
document.addEventListener('keydown',e=>{
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();palette();return}
 if(CM){if(e.key==='Escape'){closeMenu();return}if(/Arrow(Down|Up)/.test(e.key)){e.preventDefault();const b=$$('button',CM),i=b.indexOf(document.activeElement);b[(i+(e.key==='ArrowDown'?1:-1)+b.length)%b.length].focus();return}}
 if(e.key==='Escape'&&W){closeWindow();return}
 if(e.key==='Tab'&&W){const f=$$('a[href],button:not([disabled]),input:not([type=hidden]),select,textarea,[tabindex="0"]',W.w).filter(x=>x.offsetParent!==null);if(f.length){const i=f.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();f.at(-1).focus()}else if(!e.shiftKey&&(i===f.length-1||i<0)){e.preventDefault();f[0].focus()}}return}
 const r=e.target.closest?.('[role=button]');if(r&&(e.key==='Enter'||e.key===' ')&&!/INPUT|TEXTAREA|SELECT|BUTTON|A/.test(e.target.tagName)){e.preventDefault();r.click();return}
 if(W||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.target.isContentEditable)return;
 if(e.key==='/'){e.preventDefault();palette()}
});
document.addEventListener('click',e=>{if(e.target.closest('[data-ui-close]'))closeWindow();if(e.target.closest('[data-ui-palette]'))palette();if(e.target.closest('[data-ui-fold]'))prefs.set({fold:!P.fold})});

/* ---------- motion helpers ---------- */
/* count a number up like a reel: <div data-roll="490000" data-format="lakh">…</div> */
const FORMATS={int:v=>String(Math.round(v)),lakh:n=>n>=1e7?'₹'+(+(n/1e7).toFixed(1))+'Cr':n>=1e5?'₹'+(+(n/1e5).toFixed(1))+'L':n>=1e3?'₹'+Math.round(n/1e3)+'K':'₹'+Math.round(n).toLocaleString('en-IN'),inr:n=>'₹'+Math.round(n).toLocaleString('en-IN')};
function roll(root=document){if(R.classList.contains('rm'))return;$$('[data-roll]',root).forEach(el=>{const v=+el.dataset.roll,f=FORMATS[el.dataset.format]||FORMATS.int,t0=performance.now();const step=t=>{const k=Math.min(1,(t-t0)/950);el.textContent=f(v*(1-Math.pow(1-k,4)));if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)})}
document.addEventListener('animationend',e=>{if(e.target.classList?.contains('rise'))e.target.classList.remove('rise')});
function enhance(){
 /* folded-dock magnify: icons grow up to 1.42× near the pointer */
 const navs=$('.navs');
 if(navs&&!navs.dataset.ui){navs.dataset.ui=1;
  navs.addEventListener('pointermove',e=>{if(R.classList.contains('rm')||e.pointerType!=='mouse'||!(R.classList.contains('fold')||innerWidth<=1180))return;
   $$('.nav svg',navs).forEach(sv=>{const r=sv.getBoundingClientRect(),d=Math.abs(r.top+r.height/2-e.clientY);sv.style.transform=`scale(${1+.42*Math.max(0,1-d/110)})`})});
  navs.addEventListener('pointerleave',()=>$$('.nav svg',navs).forEach(sv=>sv.style.transform=''));
  navs.addEventListener('click',e=>{const a=e.target.closest('.nav[href]');if(a)nav.set(a.getAttribute('href'))})}
 /* tilt: cards with data-tilt lean toward the mouse */
 const pn=$('.panel');
 if(pn&&!pn.dataset.ui){pn.dataset.ui=1;
  pn.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||R.classList.contains('rm'))return;const c=e.target.closest('[data-tilt]');
   $$('[data-tilt][style*=rotate]',pn).forEach(x=>{if(x!==c)x.style.transform=''});if(!c||c.classList.contains('rise'))return;
   const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;c.style.transform=`perspective(800px) rotateX(${(-y*7).toFixed(2)}deg) rotateY(${(x*7).toFixed(2)}deg) translateY(-3px)`});
  pn.addEventListener('pointerleave',()=>$$('[data-tilt]',pn).forEach(x=>x.style.transform=''));
  /* phone: big title collapses into the top bar */
  pn.addEventListener('scroll',()=>{const ph=$('.ph',pn);if(ph)ph.classList.toggle('stuck',pn.scrollTop>40)},{passive:true})}
}
/* opening animation: logo, name letter by letter, then a circle opens onto the room. Once per visit. */
function intro(name='Interior Dezign',mark='IDZ'){
 let seen=false;try{seen=sessionStorage.getItem(KEY+'-intro')}catch(e){}if(seen||R.classList.contains('rm'))return;
 const el=document.createElement('div');el.className='ui-intro';el.setAttribute('role','presentation');
 el.innerHTML=`<div class="mark">${esc(mark)}</div><div class="iname">${[...name].map((c,i)=>`<span style="animation-delay:${250+i*38}ms">${c===' '?'&nbsp;':esc(c)}</span>`).join('')}</div><small>Tap to skip</small>`;
 document.body.prepend(el);
 const done=()=>{if(el.classList.contains('open'))return;el.classList.add('open');try{sessionStorage.setItem(KEY+'-intro','1')}catch(e){}setTimeout(()=>el.remove(),1500)};
 el.onclick=done;setTimeout(done,1900);
}

/* ---------- icons (24px line icons, round caps); add your own <symbol id="i-…"> the same way ---------- */
const ICONS={home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
 users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.7.7 2.8 2.4 3 5.2"/>',
 doc:'<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
 bill:'<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
 site:'<path d="M3 21h18M5 21V10l7-5 7 5v11"/><path d="M9 21v-6h6v6"/>',
 cal:'<rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
 set:'<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',bell:'<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',x:'<path d="M6 6l12 12M18 6 6 18"/>',check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
 phone:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
 chat:'<path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.4A8.4 8.4 0 1 1 21 11.5z"/>',
 grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
 copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
 img:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
 side:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9.5 4v16M15 10l-2 2 2 2"/>',arrow:'<path d="M7 17 17 7M9 7h8v8"/>',
 folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'};
function addIcons(){if($('#ui-icons'))return;const d=document.createElement('div');d.id='ui-icons';d.style.display='none';
 d.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg">${Object.entries(ICONS).map(([k,v])=>$('#i-'+k)?'':`<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('')}</svg>`;document.body.prepend(d)}

/* ---------- init ---------- */
function init(o={}){
 if(o.storageKey)KEY=o.storageKey;
 const saved=store.get(KEY);if(saved)Object.assign(P,saved);if(o.defaults)P=Object.assign({},P,o.defaults,saved||{});
 try{WALL=localStorage.getItem(KEY+'-wall')||''}catch(e){}
 if(o.accents)Object.assign(ACCENTS,o.accents);
 addIcons();
 if(!$('.ui-wall'))document.body.prepend(Object.assign(document.createElement('div'),{className:'ui-wall'}));
 if(!$('.ui-fade')&&$('.dock'))document.body.append(Object.assign(document.createElement('div'),{className:'ui-fade'}));
 const navs=$('.navs');if(navs&&!$('.npill',navs))navs.prepend(Object.assign(document.createElement('div'),{className:'npill'}));
 new MutationObserver(apply).observe(R,{attributes:true,attributeFilter:['data-theme']});
 mq.addEventListener?.('change',apply);rmq.addEventListener?.('change',apply);
 apply();enhance();
 if(o.palette)paletteSource=o.palette;
 if(o.intro!==false)intro(o.name,o.mark);
 if(o.routeByHash!==false){const sync=()=>{const h=location.hash||($('.navs .nav[href]')?.getAttribute('href'))||'';if(h)nav.set(h)};addEventListener('hashchange',sync);sync()}
 requestAnimationFrame(()=>{nav.move(false);roll()});
 return UI;
}
const UI={init,prefs,nav,openWindow,closeWindow,menu,closeMenu,contextMenu,toast,palette,setPalette:f=>{paletteSource=f},roll,intro,icon,esc,ACCENTS,get windowOpen(){return !!W}};
window.UI=UI;
})();
