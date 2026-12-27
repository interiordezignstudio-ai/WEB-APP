import {useSheetClose} from './PhoneMotion';
import { useEffect, useRef } from 'react';
import { Icon } from '../icons';

/** A window over the page: centred on laptops, a sheet from the bottom on phones. Esc or the scrim closes it. */
export default function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const motion=useSheetClose(box,onClose);
  const shut = useRef(onClose); shut.current = onClose;
  useEffect(() => {
    // Esc still closes when the focused row was removed (focus fell back to the page) — topmost window only.
    const k = (e: KeyboardEvent) => {
      const a = document.activeElement;
      if (e.key !== 'Escape' || (a && a !== document.body)) return;
      const all = document.querySelectorAll('.dlg-wrap');
      if (all[all.length - 1] === box.current?.parentElement) shut.current();
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, []);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    const el=box.current;
    const first=el?.querySelector<HTMLElement>('[autofocus], input:enabled:not([type=hidden]), select:enabled, textarea:enabled, button:enabled:not(.dlg-x)');
    (!matchMedia('(max-width:767px)').matches && first?.getClientRects().length ? first : el?.querySelector<HTMLElement>('.dlg-x'))?.focus();
    const cycle=(event: KeyboardEvent)=>{
      if(event.key!=='Tab' || !el || event.defaultPrevented) return;
      const modals=document.querySelectorAll('.dlg-wrap');
      if (modals[modals.length-1]!==el.parentElement || !el.contains(document.activeElement)) return;
      const targets=Array.from(el.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,summary,[tabindex]'))
        .filter(n=>n.tabIndex>=0&&!n.matches(':disabled,[hidden]')&&n.getClientRects().length && getComputedStyle(n).visibility!=='hidden');
      if(!targets.length) return;
      const start=targets[0],end=targets[targets.length-1];
      if(event.shiftKey && document.activeElement===start){event.preventDefault();end.focus()}
      if(!event.shiftKey && document.activeElement===end){event.preventDefault();start.focus()}
    };
    document.addEventListener('keydown',cycle);
    return ()=>{document.removeEventListener('keydown',cycle);back?.focus?.({preventScroll:true})};
  }, []);
  return (
    <div className="dlg-wrap" role="dialog" aria-modal="true" aria-label={title} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
      <button type="button" className="dlg-scrim" aria-label="Close" tabIndex={-1} onClick={motion.hide} />
      <div className={'dlg' + (wide ? ' wide' : '')} ref={box}>
        <div className="dlg-h">{motion.handle}<h2>{title}</h2><button type="button" className="btn icon dlg-x" onClick={motion.hide} aria-label="Close"><Icon name="close" size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}
