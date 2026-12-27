import {useState, useMemo} from 'react';
import { Icon } from '../icons';
import Dialog from './Dialog';
import {formatINR} from '../lib/home';
import {CLOSED, LEAD_STAGES, normalizeLead} from '../lib/leads';
import {scoped} from '../lib/access';
import {roomAmt, tierCfg} from '../lib/boq';

type LeadRow={id:string; stage:string; source?:string; name:string; location?:string; property?:string};
const hues = ['#A05B40','#477467','#C69B55','#647D95','#956989','#64745A','#6D5B50','#B46F68'];
const tone = (i:number) => hues[i%hues.length];

// The chart works on a role-scoped copy. Never normalize a record in place.
export function Pipeline({state,staff,onOpen,onSeeAll}:{state:any;staff:any;onOpen:(id:string)=>void;onSeeAll:()=>void}) {
  const [mode,change]=useState<'stage'|'source'>('stage');
  const [detail,inspect]=useState('');
  const [highlight,setHighlight]=useState('');
  const leads=useMemo<LeadRow[]>(()=>scoped(state,staff).leads.map((row:LeadRow)=>normalizeLead({...row})).filter((l:LeadRow)=>!CLOSED.includes(l.stage)),[state,staff]);
  const groups=useMemo(()=>{
    const byName=new Map<string,LeadRow[]>();
    for (const lead of leads) {
      const key = String(lead[mode] || '').trim() || 'Unspecified';
      const list=byName.get(key) ?? [];
      list.push(lead);
      byName.set(key,list);
    }
    return [...byName.entries()].sort(([a,x],[b,y])=>mode==='stage'?LEAD_STAGES.indexOf(a)-LEAD_STAGES.indexOf(b):y.length-x.length);
  },[mode,leads]);
  const focus = groups.find(([label])=>label===highlight);
  const current = groups.find(([label])=>label===detail);
  let offset=0;
  return <section className="card lead-lens" aria-labelledby="lens-title">
    <h3 id="lens-title"><Icon name="ring" size={18}/>Lead pipeline
      <span role="group" className="lens-keys" aria-label="Group open leads">
        {(['stage','source'] as const).map(x=><button type="button" key={x} aria-pressed={x===mode} onClick={()=>{change(x);setHighlight('')}}>{x==='stage'?'Stage':'Source'}</button>)}
      </span>
    </h3>
    {leads.length ? <div key={mode} className="lens-body">
      <button type="button" className="lens-figure" onClick={onSeeAll} aria-label={'Go to Leads, '+leads.length+' open'}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          {groups.map(([label,rows],i)=>{
            const part=100*rows.length/leads.length;
            const gap=groups.length>1?Math.min(0.85,part*.12):0;
            const start=offset+gap/2; offset+=part;
            return <circle key={label} className={focus&&highlight!==label?'muted-segment':''} cx="60" cy="60" r="52" pathLength={100} fill="none" stroke={tone(i)} strokeWidth="13" strokeDasharray={(part-gap)+' '+(100-part+gap)} strokeDashoffset={-start} transform="rotate(-90 60 60)"/>;
          })}
        </svg>
        <b>{focus?focus[1].length:leads.length}</b><small>{focus?'of '+leads.length:'Open'}</small>
      </button>
      <div className="lens-list">
        {groups.map(([label,rows],i)=><button key={label} type="button" aria-haspopup="dialog" onClick={()=>{setHighlight('');inspect(label)}} onMouseEnter={()=>setHighlight(label)} onFocus={()=>setHighlight(label)} onMouseLeave={()=>setHighlight('')} onBlur={()=>setHighlight('')}>
          <i style={{backgroundColor:tone(i)}} aria-hidden="true"/><span>{label}</span><b>{rows.length}</b><Icon name="next" size={14}/>
        </button>)}
      </div>
    </div> : <p className="none">No open leads. <button className="btn sm" type="button" onClick={onSeeAll}>View leads</button></p>}
    {current && <Dialog title={current[0]+' · Open leads'} onClose={()=>inspect('')}>
      <div className="lens-records">
        {current[1].map(l=><button key={l.id} type="button" onClick={()=>{inspect('');onOpen(l.id)}}>
          <Icon name="leads"/><span><b>{l.name || 'Unnamed enquiry'}</b><small>{[l.property,l.location,mode==='source'?l.stage:l.source].filter(Boolean).join(' · ')}</small></span><Icon name="arrow" size={16}/>
        </button>)}
      </div>
    </Dialog>}
  </section>
}

export function StageStrip({all,stage,setStage}:{all:LeadRow[];stage:string;setStage:(s:string)=>void}) {
  const items=useMemo(()=>{
    const tally=new Map<string,number>();
    for(const lead of all) if(!CLOSED.includes(lead.stage)) tally.set(lead.stage,(tally.get(lead.stage)||0)+1);
    return LEAD_STAGES.filter(name=>tally.has(name)).map(name=>[name,tally.get(name)!] as const);
  },[all]);
  if(!items.length) return null;
  return <div className="stage-strip" role="group" aria-label="Filter by stage. Counts cover all open leads visible to you.">
    <span>Open pipeline</span>
    {items.map(([label,n],i)=><button type="button" key={label} aria-pressed={stage===label} onClick={()=>setStage(stage===label?'ALL':label)}>
      <i style={{backgroundColor:tone(i)}} aria-hidden="true"/>{label}<b>{n}</b>
    </button>)}
  </div>;
}

// All monetary amounts come straight from the estimate editor. Only bar lengths are scaled here.
export function RoomCosts({state,boq,options,displayed,onClose,onRoom}:{state:any;boq:any;options:string[];displayed:(key:string)=>string;onClose:()=>void;onRoom:(r:number)=>void}) {
  const list=boq.versions[boq.activeVersion].rooms as {name:string;group?:string}[];
  const rows=list.map((room,index)=>{
    const amounts=options.map(x=>{
      const other=boq.versions[x].rooms[index];
      return other && other.name===room.name && (other.group||'')===(room.group||'')?roomAmt(other):null;
    });
    return {room,amounts};
  });
  const max=rows.reduce((m,r)=>Math.max(m,...r.amounts.map(v=>Math.abs(v || 0))),1);
  const mismatch=rows.some(r=>r.amounts.includes(null)) || options.some(x=>boq.versions[x].rooms.length!==rows.length);
  return <Dialog title="Room costs" wide onClose={onClose}>
    <div className="room-comparison">
      <p><b>{boq.clientName || 'New estimate'} · {boq.currentRevision || 'V1'}</b>Room prices exclude project fees, discounts and GST. Select a room to go to its items.</p>
      <div className="cost-grid" data-single={options.length===1} role="table" aria-label="Room cost comparison">
        <div role="row" className="cost-head"><b role="columnheader">Room</b>{options.map(key=><b role="columnheader" key={key} data-tier={key}>{options.length===1?'Estimate':tierCfg(state,key).name}</b>)}</div>
        {rows.map(({room,amounts},i)=><div role="row" className="cost-row" key={i}>
          <span role="rowheader"><button type="button" onClick={()=>onRoom(i)}>{room.group&&<small>{room.group}</small>}{room.name||'Room '+(i+1)} <Icon name="diagonal" size={13}/></button></span>
          {amounts.map((amount,j)=><span key={j} role="cell" data-tier={options[j]}>
            <em>{options.length===1?'Estimate':tierCfg(state,options[j]).name}</em>{amount==null?'—':formatINR(amount)}
            <i aria-hidden="true"><u style={{transform:'scaleX('+Math.abs(amount||0)/max+')'}}/></i>
          </span>)}
        </div>)}
        <div className="cost-total" role="row"><b role="rowheader">Grand total</b>{options.map(key=><b key={key} role="cell"><em>{options.length===1?'Total':tierCfg(state,key).name}</em>{displayed(key)}</b>)}</div>
      </div>
      {mismatch&&<p role="status">The options have different room lists. Only matching rooms in the same position are compared. Each grand total includes its full estimate.</p>}
      <p>Grand totals include all applied fees, discounts and taxes.</p>
    </div>
  </Dialog>
}
