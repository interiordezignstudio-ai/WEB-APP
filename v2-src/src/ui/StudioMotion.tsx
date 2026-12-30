import {useLayoutEffect, useRef, useState, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {Icon} from '../icons';

export const ease = 'cubic-bezier(.22,1,.36,1)';
export function canAnimate() {
  return typeof Element.prototype.animate === 'function' && document.documentElement.dataset.motion !== 'reduced'
    && !matchMedia('(prefers-reduced-motion: reduce), print').matches;
}
export function enter(el: Element | null, duration = 220) {
  if (el && !el.closest('[data-keyboard]') && canAnimate()) el.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration,easing:ease});
}

/** Keep formatted values in the normal text flow. Only the tint behind the value animates. */
export function LiveValue({value}: {value:string}) {
  const prev = useRef(value), tint = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (prev.current === value) return;
    prev.current = value;
    if (!canAnimate()) return;
    const frame = requestAnimationFrame(() => {
      const layer = tint.current;
      if (!layer) return;
      layer.getAnimations().forEach(a => a.cancel());
      layer.animate([{opacity:.95},{opacity:0}],{duration:260,easing:ease});
    });
    return () => cancelAnimationFrame(frame);
  },[value]);
  return <span className="live-value"><span ref={tint} aria-hidden="true"/>{value}</span>;
}

export function MoreActions({children, onClose}: {children: ReactNode; onClose?: () => void}) {
  const box = useRef<HTMLDetailsElement>(null);
  const closed = useRef(onClose); closed.current = onClose;
  useLayoutEffect(() => {
    const el = box.current!;
    const outside = (e: Event) => { if (el.open && !el.contains(e.target as Node)) el.open = false; };
    const escape = (e: KeyboardEvent) => {
      if (el.open && e.key === 'Escape') { el.open = false; el.querySelector('summary')?.focus(); }
    };
    // On phones the page ends above the totals bar and tab bar, which cut off a menu that opens low on the screen
    // (its last items, such as Delete estimate, could not be tapped). Open it upwards then, or scroll it into view.
    const fit = () => {
      delete el.dataset.up;
      if (!el.open) closed.current?.();
      const menu = el.querySelector<HTMLElement>(':scope>div'); if (!el.open || !menu) return;
      const page = el.closest<HTMLElement>('.page') || document.scrollingElement as HTMLElement;
      const area = page.getBoundingClientRect(); const bottom = Math.min(innerHeight, area.bottom) - 8, top = Math.max(0, area.top) + 8;
      const m = menu.getBoundingClientRect(), s = el.getBoundingClientRect();
      if (m.bottom <= bottom) return;
      if (s.top - 8 - m.height >= top) { el.dataset.up = ''; return; }
      page.scrollBy({top: m.bottom - bottom});
    };
    el.addEventListener('toggle',fit);
    document.addEventListener('pointerdown',outside);
    document.addEventListener('focusin',outside);
    document.addEventListener('keydown',escape);
    return () => {
      el.removeEventListener('toggle',fit);
      document.removeEventListener('pointerdown',outside);
      document.removeEventListener('focusin',outside);
      document.removeEventListener('keydown',escape);
    };
  },[]);
  return <details className="bq-menu" ref={box}>
    <summary className="btn sm"><Icon name="more" size={16}/>More</summary>
    <div onClick={e => {if ((e.target as Element).closest('button,a') && !(e.target as Element).closest('[data-keep-open]') && box.current) box.current.open = false;}}>{children}</div>
  </details>;
}

/** A fourth grid row in the app shell reserves real space for totals and the phone keyboard. */
export function Pocket({children}: {children:ReactNode}) {
  const [host,setHost] = useState<HTMLElement|null>(null);
  useLayoutEffect(() => {
    const shell = document.querySelector<HTMLElement>('.os');
    const page = document.getElementById('page');
    if (!shell || !page) return;
    const phone=matchMedia('(max-width:767px)');
    const adjust=()=>setHost(phone.matches?page.parentElement:null);
    adjust();
    phone.addEventListener('change',adjust);
    return ()=>phone.removeEventListener('change',adjust);
  },[]);
  return host && createPortal(<div className="bq-pocket" aria-label="Estimate totals">{children}</div>,host);
}

/** Measure once around a disclosure change. Content is never cloned or scaled. */
export function RoomFold({name}: {name:string}) {
  const [closed,setClosed] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  useLayoutEffect(()=>{
    const fold=(event:Event)=>setClosed((event as CustomEvent<boolean>).detail);
    window.addEventListener('ids-fold-rooms',fold);
    return ()=>window.removeEventListener('ids-fold-rooms',fold);
  },[]);
  const before = useRef<Map<HTMLElement,number>|null>(null);
  useLayoutEffect(() => {
    const room = ref.current?.closest<HTMLElement>('.bq-room');
    const panel = room?.querySelector<HTMLElement>('.bq-scroll');
    if (!panel || !room) return;
    panel.hidden = closed;
    if (before.current && canAnimate()) {
      if (!closed) enter(panel,240);
      const offset = [...before.current].map(([node,y]) => ({node,dy:y-node.getBoundingClientRect().top}));
      for (const {node,dy} of offset) {
        if (Math.abs(dy)>1) node.animate([{transform:'translateY('+dy+'px)'},{transform:'translateY(0)'}],{duration:240,easing:ease});
      }
    }
    before.current = null;
  },[closed]);
  function toggle() {
    if (canAnimate()) {
      let node = ref.current?.closest('.bq-room')?.nextElementSibling;
      const positions = new Map<HTMLElement,number>();
      while (node instanceof HTMLElement && positions.size < 6) {
        positions.set(node,node.getBoundingClientRect().top);
        node = node.nextElementSibling;
      }
      before.current = positions;
    }
    setClosed(!closed);
  }
  return <button type="button" className="fold" ref={ref} onClick={toggle} aria-expanded={!closed}
    aria-label={(closed ? 'Expand ' : 'Collapse ') + name}><Icon name="fold" size={18}/></button>;
}
