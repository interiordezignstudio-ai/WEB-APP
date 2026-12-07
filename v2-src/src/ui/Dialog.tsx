import { useEffect, useRef } from 'react';
import { Icon } from '../icons';

/** A window over the page: centred on laptops, a sheet from the bottom on phones. Esc or the scrim closes it. */
export default function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>('[autofocus], input, select, textarea, button:not(.dlg-x)')?.focus();
    return () => back?.focus?.();
  }, []);
  return (
    <div className="dlg-wrap" role="dialog" aria-modal="true" aria-label={title} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
      <button type="button" className="dlg-scrim" aria-label="Close" tabIndex={-1} onClick={onClose} />
      <div className={'dlg' + (wide ? ' wide' : '')} ref={box}>
        <div className="dlg-h"><h2>{title}</h2><button type="button" className="btn icon dlg-x" onClick={onClose} aria-label="Close"><Icon name="close" size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}
