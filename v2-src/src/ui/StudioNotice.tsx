import { useLayoutEffect } from 'react';
import { Toaster, dynaura } from 'dynaura';
import type { ToastMsg } from '../lib/save';
import { Icon } from '../icons';

// The existing event is text plus an optional action. Icon selection is presentation-only.
// Leave ambiguous messages neutral, including messages that contain a customer or item name.
function tone({text,action}:ToastMsg) {
  if (/^(?:could not|couldn['’]t|failed to|unable to|error|cannot save|sync failed|upload failed|save failed|not connected:|not published:|the PDF could not|\d+ photos? could not)(?=\W|$)/i.test(text)) return 'error';
  if (action || /^(?:please |enter |select |choose |pick |tick |type |write |add at least |add the client|add a .* first|only (?:admin|the )|not enough |nothing |no |invalid |that .*(?:already|not |n’t )|you (?:need|must)|this .* already|external links are off)/i.test(text)
      || /\b(?:is required|are needed|cannot be empty|must keep|too (?:large|big) to keep)\b/i.test(text)) return 'warning';
  if (/^(?:paid|received|saved|created|added|restored|synced|duplicated|connected|imported|copied|updated|approved|password created|item added|rates synced)\b/i.test(text)
      || /\b(?:saved|restored|added|copied|updated|completed|approved|sent|created|undone)[.!]?$/i.test(text)) return 'success';
  return 'info';
}

export function presentNotice(message:ToastMsg, duration:number) {
  const {action,text}=message;
  // A swipe leaves an inline offset until the exit animation ends. A new message
  // can arrive during that interval, before the library resets its drag wrapper.
  const leaving=document.querySelector<HTMLElement>('.studio-notice[data-open="false"]');
  if (leaving?.parentElement?.classList.contains('dynaura-drag')) leaving.parentElement.style.transform='';
  let current=true;
  let paused=false;
  let titleObserver:ResizeObserver|undefined;
  const resume=()=>{
    if (paused) { paused=false; dynaura.resume(); }
  };
  // A trailing button stays visible for the full undo interval, even after a pointer leaves.
  const close=(run:boolean)=>{
    if (!current) return;
    // A successful undo can synchronously publish its own restoration notice.
    dynaura.dismiss(id,'button');
    if (run) action?.run();
  };
  const id=dynaura[tone(message)]({
    title:text,
    duration,
    className:action?'studio-notice actionable':'studio-notice',
    onDismiss:()=>{ current=false; titleObserver?.disconnect(); resume(); },
    trailing:<span className="studio-notice-tools"
      onFocus={()=>{if(current && !paused){paused=true;dynaura.pause()}}}
      onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)) resume()}}>
      {action && <button type="button" className="notice-action" onClick={()=>close(true)}>{action.label}</button>}
      <button type="button" className="notice-dismiss" aria-label="Dismiss notification" onClick={()=>close(false)}><Icon name="close" size={16}/></button>
    </span>
  });
  // Only messages that actually overflow should consume a vertical touch gesture.
  // Otherwise the browser cancels the library's swipe before the finger lifts.
  const title=document.querySelector<HTMLElement>('.studio-notice .dynaura-title');
  if (title) {
    title.scrollTop=0;
    titleObserver=new ResizeObserver(()=>{
      title.toggleAttribute('data-scrollable',title.scrollHeight > title.clientHeight + 1);
    });
    titleObserver.observe(title);
  }
}

export function StudioNotice() {
  useLayoutEffect(()=>{
    const page=document.getElementById('page');
    if (!page) return;
    const vv=window.visualViewport;
    // The bottom of #page already accounts for the phone navigation and live BOQ totals.
    // Observe this frame instead of guessing the height of either bar.
    const frame=()=>{
      const windowEdge=window.innerHeight;
      const visualEdge=vv && vv.scale===1 ? vv.height+vv.offsetTop : windowEdge;
      const inset=Math.ceil(windowEdge-Math.min(page.getBoundingClientRect().bottom,visualEdge,windowEdge));
      document.documentElement.style.setProperty('--studio-notice-inset',inset+'px');
    };
    const observer=new ResizeObserver(frame);
    observer.observe(page);
    vv?.addEventListener('resize',frame);
    vv?.addEventListener('scroll',frame);
    window.addEventListener('resize',frame);
    frame();
    return ()=>{
      observer.disconnect();
      vv?.removeEventListener('resize',frame);
      vv?.removeEventListener('scroll',frame);
      window.removeEventListener('resize',frame);
      document.documentElement.style.removeProperty('--studio-notice-inset');
    };
  },[]);
  return <Toaster position="bottom-center" offset={12} haptics={false} queue={false} swipe="both" timer theme="dark"/>;
}

export function clearNotices(){
  dynaura.clear();
  dynaura.resume();
}
