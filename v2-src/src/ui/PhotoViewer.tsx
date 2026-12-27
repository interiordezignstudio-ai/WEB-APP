import { useRef, useState } from 'react';
import Dialog from './Dialog';

/** Big view of one or more photos, with Prev / Next and Download — as the studio app's photo viewer. */
export default function PhotoViewer({ list, start = 0, close, filename='receipt' }: { list: string[]; filename?:string; start?: number; close: () => void }) {
  const [i, setI] = useState(Math.max(0, Math.min(start, list.length - 1)));
  const prev = useRef<HTMLButtonElement>(null), next = useRef<HTMLButtonElement>(null);
  // at either end the pressed button turns off: move focus to the other one so Esc still closes
  const go = (n: number) => { setI(n); setTimeout(() => { if (n === 0) next.current?.focus(); else if (n === list.length - 1) prev.current?.focus(); }); };
  return (
    <Dialog title="Photo" onClose={close} wide>
      <div className="phv-img"><img src={list[i]} alt={`Photo ${i + 1}`} /></div>
      <div className="phv-bar">
        {list.length > 1 ? <span className="phv-nav"><button type="button" ref={prev} className="btn sm" disabled={i === 0} onClick={() => go(i - 1)}>‹ Prev</button> {i + 1} / {list.length} <button type="button" ref={next} className="btn sm" disabled={i === list.length - 1} onClick={() => go(i + 1)}>Next ›</button></span> : <span />}
        <a className="btn sm" href={list[i]} download={`${filename}-${i + 1}.jpg`}>Download</a>
      </div>
    </Dialog>
  );
}
