import { useLayoutEffect, useRef, type RefObject } from 'react';
import { canAnimate, ease } from './StudioMotion';

// Safari can move the visual viewport without changing the layout viewport.
// Size the shell and open sheets to that same visible rectangle on every page.
export function usePhoneFrame() {
  useLayoutEffect(()=>{
    const html=document.documentElement, vv=window.visualViewport;
    const phone=matchMedia('(max-width:767px)');
    let raf=0, retry=0;
    const clean=()=>{
      html.removeAttribute('data-editing');
      for(const key of ['--screen-h','--screen-y']) html.style.removeProperty(key);
    };
    const fit=()=>{
      if(!phone.matches || !vv || Math.abs(vv.scale-1)>.02){clean();return}
      const el=document.activeElement;
      const editing=!!el?.matches('input,textarea,[contenteditable=true],select') && innerHeight-vv.height>90;
      html.toggleAttribute('data-editing',editing);
      html.style.setProperty('--screen-h',Math.round(vv.height)+'px');
      html.style.setProperty('--screen-y',Math.round(vv.offsetTop)+'px');
      if(editing && el instanceof HTMLElement) {
        const host=el.closest('.dlg,.page,.signin,.sheet,.search-box');
        if(!host) return;
        const r=el.getBoundingClientRect(),p=host.getBoundingClientRect();
        const top=Math.max(vv.offsetTop,p.top)+(host.matches('.dlg')?75:16);
        const bottom=Math.min(vv.offsetTop+vv.height,p.bottom)-18;
        if(r.bottom>bottom)host.scrollTop+=r.bottom-bottom;
        else if(r.top<top)host.scrollTop+=r.top-top;
      }
    };
    const schedule=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(fit)};
    const focus=()=>{schedule();clearTimeout(retry);retry=window.setTimeout(schedule,320)};
    fit();vv?.addEventListener('resize',schedule);vv?.addEventListener('scroll',schedule);
    window.addEventListener('resize',schedule);document.addEventListener('focusin',focus);document.addEventListener('focusout',focus);
    return ()=>{clean();cancelAnimationFrame(raf);clearTimeout(retry);vv?.removeEventListener('resize',schedule);
      vv?.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);
      document.removeEventListener('focusin',focus);document.removeEventListener('focusout',focus)};
  },[]);
}

export function usePhoneTransition(page: RefObject<HTMLElement>,route:string) {
  const previous=useRef('');
  useLayoutEffect(()=>{
    const el=page.current, last=previous.current; previous.current=route;
    if(!el||!last||!matchMedia('(max-width:767px)').matches||!canAnimate()||el.hasAttribute('data-keyboard'))return;
    const order=['dashboard','leads','calendar','clients','boq','tasks'];
    const direction=order.indexOf(route)<order.indexOf(last)?-1:1;
    const animation=el.animate([{opacity:.35,transform:'translate3d('+direction*14+'px,5px,0)'},{opacity:1,transform:'none'}],{duration:245,easing:ease});
    return ()=>animation.cancel();
  },[page,route]);
}

// Only the handle captures vertical motion. The rest of the sheet scrolls normally.
export function useSheetClose(box:RefObject<HTMLElement>,close:()=>void) {
  const latest=useRef(close); latest.current=close;
  const closing=useRef(false);
  const hide=()=>{
    if(closing.current)return;
    const el=box.current;
    if(!el || !canAnimate() || !matchMedia('(max-width:767px)').matches){latest.current();return}
    closing.current=true;
    const scrim=el.previousElementSibling;
    scrim?.animate([{opacity:1},{opacity:0}],{duration:180,easing:ease,fill:'forwards'});
    const a=el.animate([{transform:getComputedStyle(el).transform},{transform:'translate3d(0,100%,0)'}],{duration:220,easing:ease,fill:'forwards'});
    a.onfinish=()=>{if(el.isConnected)latest.current();closing.current=false};
    a.oncancel=()=>{closing.current=false};
  };
  const drag=useRef({start:0,at:0,offset:0});
  return {hide,handle:<div className="phone-grabber" aria-hidden="true"
    onPointerDown={e=>{if(!e.isPrimary||e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);
      drag.current={start:e.clientY,at:performance.now(),offset:0}}}
    onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId)||!box.current)return;
      const dy=Math.max(0,e.clientY-drag.current.start);drag.current.offset=dy;
      box.current.style.transform='translate3d(0,'+dy+'px,0)'}}
    onLostPointerCapture={e=>{const el=box.current;if(!el||closing.current)return;
      const {offset,at}=drag.current;
      if(offset>Math.min(116,el.offsetHeight*.29)||(offset>44 && performance.now()-at<220)){hide();return}
      el.style.transform='';if(offset&&canAnimate())el.animate([{transform:'translateY('+offset+'px)'},{transform:'none'}],{duration:225,easing:ease})}}
  />};
}
