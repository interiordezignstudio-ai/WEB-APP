import { useState } from 'react';
import Dialog from './Dialog';

/** Big view of one or more photos, with Prev / Next and Download — as the studio app's photo viewer. */
export default function PhotoViewer({ list, start = 0, close }: { list: string[]; start?: number; close: () => void }) {
  const [i, setI] = useState(Math.max(0, Math.min(start, list.length - 1)));
  return (
    <Dialog title="Photo" onClose={close} wide>
      <div className="phv-img"><img src={list[i]} alt={`Photo ${i + 1}`} /></div>
      <div className="phv-bar">
        {list.length > 1 ? <span className="phv-nav"><button type="button" className="btn sm" disabled={i === 0} onClick={() => setI(i - 1)}>‹ Prev</button> {i + 1} / {list.length} <button type="button" className="btn sm" disabled={i === list.length - 1} onClick={() => setI(i + 1)}>Next ›</button></span> : <span />}
        <a className="btn sm" href={list[i]} download={`receipt-${i + 1}.jpg`}>Download</a>
      </div>
    </Dialog>
  );
}
