import {useEffect, useRef, type PointerEvent as PointerDown} from 'react';
import {moveItem,moveRoom} from '../lib/boq';
import {SAVED_EVENT} from '../lib/save';
import {Icon} from '../icons';
import {canAnimate, ease, enter} from './StudioMotion';

type Line = {id?:string; kidOf?:string; desc?:string};
type Room = {name:string;group?:string;items:Line[]};
type Props = {id:string; rooms:Room[]; room:number; item?:number; reorderDrafts?:(from:number,to:number)=>void};
type Target = {node:HTMLElement; to:number; after:boolean};
function blocks(lines:Line[]) {
  const output:{start:number;size:number}[]=[];
  lines.forEach((line,i)=>{
    const last=output[output.length-1];
    if (last && line.kidOf && line.kidOf===lines[last.start].id) last.size++;
    else output.push({start:i,size:1});
  });
  return output;
}

/** A long parent move is a chain of existing adjacent block moves. Children use the original sibling splice. */
function commitLine(id:string,room:number,lines:Line[],from:number,to:number) {
  if (lines[from].kidOf) return moveItem(id,room,from,to-from);
  const groups=blocks(lines);
  const start=groups.findIndex(x=>x.start===from), end=groups.findIndex(x=>x.start===to);
  if (start<0 || end<0 || start===end) return;
  const dir=Math.sign(end-start);
  let cursor=from;
  for (let i=start;i!==end;i+=dir) {
    if (!moveItem(id,room,cursor,dir)) break;
    cursor+=dir*groups[i+dir].size;
  }
}

/** Only a pointer on this grip can start a drag. Keyboard moves use the adjacent arrow buttons. */
export default function EstimateGrip({id,rooms,room,item,reorderDrafts}:Props) {
  const cancel = useRef<(()=>void)|null>(null);
  useEffect(()=>()=>cancel.current?.(),[id,room,item]);
  function start(event:PointerDown<HTMLSpanElement>) {
    if (!event.isPrimary || event.button!==0 || cancel.current) return;
    const grip=event.currentTarget, page=grip.closest<HTMLElement>('#page')!;
    const source=grip.closest<HTMLElement>(item===undefined ? '.bq-room' : 'tr')!;
    const root=source.closest<HTMLElement>('.bq-room')!;
    const lines=rooms[room].items;
    if (item===undefined ? rooms.length<2 : lines.length<2) return;
    event.preventDefault();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const pointer=event.pointerId, sx=event.clientX, sy=event.clientY;
    let x=sx,y=sy,frame=0,active=false,mark:Target|null=null;
    const groups=blocks(lines);
    const preview=document.createElement('div');
    preview.className='drag-float';
    preview.setAttribute('aria-hidden','true');
    const text=document.createElement('span');
    text.textContent=item===undefined ? rooms[room].name : lines[item].desc || 'Line item';
    preview.appendChild(text);
    const targetAt=():Target|null=>{
      const hit=document.elementFromPoint(x,y);
      if (!hit || !page.contains(hit)) return null;
      const section=hit.closest<HTMLElement>('.bq-room');
      if (!section) return null;
      if (item===undefined) {
        let to=Number(section.dataset.room);
        if (to===room || !rooms[to]) return null;
        const after=to>room;
        // Crossing a section adopts its group, then grpNormalize preserves the original stable order.
        if (rooms[to].group!==rooms[room].group) {
          const group=rooms[to].group;
          while (rooms[to+(after?-1:1)] && rooms[to+(after?-1:1)].group===group) to+=after?-1:1;
          return {node:page.querySelector<HTMLElement>('[data-room="'+to+'"]')!,to,after:!after};
        }
        return {node:section,to,after};
      }
      if (section!==root) return null;
      const row=hit.closest<HTMLElement>('tr[data-item]');
      if (!row) return null;
      const index=Number(row.dataset.item);
      if (index===item || !lines[index]) return null;
      if (lines[item].kidOf) return lines[index].kidOf===lines[item].kidOf ? {node:row,to:index,after:index>item} : null;
      const block=groups.find(g=>index>=g.start && index<g.start+g.size);
      if (!block || block.start===item) return null;
      const after=block.start>item;
      const edge=block.start+(after?block.size-1:0);
      return {node:root.querySelector<HTMLElement>('tr[data-item="'+edge+'"]')!,to:block.start,after};
    };
    function render() {
      frame=0;
      if (!active) return;
      const rect=page.getBoundingClientRect();
      const top=page.querySelector('.bq-choices')?.getBoundingClientRect();
      const limit=top && top.top<=rect.top+10 ? top.bottom : rect.top;
      const delta=y>rect.bottom-56 ? 12 : y<limit+56 ? -12 : 0;
      const target=targetAt();
      if (target?.node!==mark?.node) {
        mark?.node.removeAttribute('data-drop');
        mark=target;
        if (mark) mark.node.dataset.drop=mark.after?'after':'before';
      }
      preview.style.transform='translate3d('+Math.min(innerWidth-202,Math.max(8,x+12))+'px,'+Math.max(8,y-44)+'px,0)';
      if (delta && x>rect.left && x<rect.right && y>=rect.top && y<=rect.bottom) {
        const old=page.scrollTop;
        page.scrollTop+=delta;
        if (old!==page.scrollTop) frame=requestAnimationFrame(render);
      }
    }
    function move(e:PointerEvent) {
      if (e.pointerId!==pointer) return;
      x=e.clientX;y=e.clientY;
      if (!active && Math.hypot(x-sx,y-sy)>=5) {
        active=true;
        source.classList.add('drag-origin');
        document.body.appendChild(preview);
        document.body.classList.add('dragging');
      }
      if (active && !frame) frame=requestAnimationFrame(render);
    }
    const events=new AbortController();
    const opts={signal:events.signal};
    function stop() {
      if (!cancel.current) return;
      cancel.current=null;
      events.abort();
      cancelAnimationFrame(frame);
      if (grip.hasPointerCapture(pointer)) grip.releasePointerCapture(pointer);
      source.classList.remove('drag-origin');
      mark?.node.removeAttribute('data-drop');
      document.body.classList.remove('dragging');
      preview.remove();
    }
    function finish(e:PointerEvent) {
      if (e.pointerId!==pointer) return;
      x=e.clientX;y=e.clientY;
      const target=active && source.isConnected ? targetAt() : null;
      stop();
      if (!target) return;
      if (item===undefined) {
        moveRoom(id,room,target.to-room);
        reorderDrafts?.(room,target.to);
        requestAnimationFrame(()=>enter(page.querySelector('[data-room="'+target.to+'"] .bq-rh')));
      } else {
        commitLine(id,room,lines,item,target.to);
        if (canAnimate()) requestAnimationFrame(()=>{
          if (source.isConnected) source.animate([{opacity:.6,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:220,easing:ease});
        });
      }
    }
    cancel.current=stop;
    grip.setPointerCapture(pointer);
    grip.addEventListener('pointermove',move,opts);
    grip.addEventListener('pointerup',finish,opts);
    grip.addEventListener('pointercancel',stop,opts);
    grip.addEventListener('lostpointercapture',stop,opts);
    window.addEventListener('keydown',e=>{if (e.key==='Escape') stop();},opts);
    window.addEventListener('blur',stop,opts);
    window.addEventListener('storage',stop,opts);
    window.addEventListener(SAVED_EVENT,stop,opts);
    document.addEventListener('visibilitychange',stop,opts);
  }
  return <span aria-hidden="true" title={item===undefined?'Drag room':'Drag item within this room'} className="grip" onPointerDown={start}><Icon name="grip" size={17}/></span>;
}
