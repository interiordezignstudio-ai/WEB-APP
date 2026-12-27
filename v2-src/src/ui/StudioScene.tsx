import InteriorOverlay from './InteriorOverlay';
import {useState} from 'react';
import {Icon} from '../icons';

// An illustrative elevation of the studio photograph. No client dimensions are assumed.
function Elevation() {
  return <svg viewBox="0 0 700 325" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="elevation" aria-hidden="true">
    <defs>
      <pattern id="ids-section" width="6" height="6" patternUnits="userSpaceOnUse">
        <path d="M0 6 6 0" strokeWidth=".55" opacity=".6"/>
      </pattern>
      <pattern id="ids-oak" width="5" height="24" patternUnits="userSpaceOnUse">
        <path d="M0 0v24M2 9v12" strokeWidth=".55" opacity=".4"/>
      </pattern>
    </defs>
    <g opacity=".5" strokeWidth=".75">
      <path d="M20 56H670M24 269H674M75 18v284M626 18v284M50 28h601M50 294h604M52 32v250M649 48v230M213 18v204M473 18v204"/>
      <path d="M79 24l-8 8m146-8-8 8m268-8-8 8m161-8-8 8M79 290l-8 8m559-8-8 8M48 60l8-8m-8 221 8-8m589-209 8-8m-8 221 8-8" strokeWidth="1.5"/>
      <path d="M343 16v268M26 198h648" strokeDasharray="6 4 1 4"/>
    </g>
    <path d="M75 269V56h551v213M66 269h566" strokeWidth="1.65"/>
    <path d="M80 269V61h541v208M81 66h540M115 68v174M213 68v131m260 0V68m113 0v174"/>
    <path fill="url(#ids-oak)" d="M116 68h44v131h-44zM550 68h35v131h-35zM213 69h260v129H213z" opacity=".8"/>
    <g fill="url(#ids-section)" strokeWidth=".9">
      <path d="M160 68h53v132h-53zm313 0h77v132h-77z" opacity=".6"/>
      <path d="M160 103h53v3h-53zm0 33h53v3h-53zm0 31h53v3h-53zm313-64h77v3h-77zm0 33h77v3h-77zm0 31h77v3h-77z"/>
    </g>
    <path d="M180 102c-11-9 3-14 3-17v-4h7v4c0 3 11 9 2 17zM170 135v-21h4v21m3 0v-19h4v19m4-19 8 19 5-2-9-19zM177 166c-7-8-6-17-2-20h12c5 4 5 15-1 20zM183 197v-16h8v16m2 0v-19h5v19M485 101v-5h31v5m-28-6v-4h30v4m4-10h12v16h-12zm2 50c-8-9-5-16 2-18v-4h6v4q10 8 3 18zm-34 31v-20h6v20m2 0v-24h5v24m6 0v-18h3v18m10 0-6-19 3-1 6 20m-23 31v-5h27v5m-22-6v-5h23v5"/>
    <path d="M242 94h202v93H242z" strokeWidth="1.8" fill="var(--paper)"/>
    <path d="M246 98h194v85H246zM264 165l59-59m-45 54 31-31m99-11-55 55m29-17-14 14" strokeWidth=".7" opacity=".7"/>
    <path d="M158 199h398v8H158zm4 8h390v39H162zm0 34h390m-316-34v34m80-34v34m80-34v34m80-34v34m-287-45v-6h28v6m-21-7v-5h24v5"/>
    <path d="M295 199v-6h95v6" fill="url(#ids-section)"/>
    <path d="M83 269v-46m0-69 15-34 16 34zm15-34v-7m0 41v56"/>
    <g fill="var(--paper)" strokeWidth="1.3">
      <path d="M101 251v-33q0-13 13-13h98q11 0 11 13v33m-104-22q44-6 87 0v19h-87z"/>
      <path d="M97 254q-6-40 12-39 15-2 15 17v10q33 5 78 0v-10q1-18 14-17 18 2 12 39zM103 254v15h5l3-15m105 0 3 15h5v-15"/>
      <path d="M244 239h193v7H244zm20 7-6 23h6l7-23m138 0 5 23h7l-6-23m-118-8v-4h39v4m-34-5v-5h36v5"/>
      <path d="M367 239q-14-13-2-20l3-3v-5h7v5l4 3q12 7-2 20zM468 268v-10q0-12 26-12h14q24 0 24 12v10z"/>
    </g>
    <path d="M372 211l-6-19-7-1m10 9 9-12m-9 12-14-2m17 13 11-11 6 1m-7 1 4-9"/>
    <path d="M577 269v-48m0 15q-22-38-38-39 8 25 38 39zm0-7q6-45 29-54-4 28-29 54zm-1-4q-23-46-10-67 14 18 10 67zm1 16q13-38 38-33-3 12-38 33zm-5-2q-21-18-39-14 12 13 39 14z"/>
    <path d="M558 238h39l-5 31h-29z" fill="var(--paper)"/>
    <path d="M562 243h30m-28 21h26m-19-21 1 17m11-17-1 17"/>
    <path d="M100 282h499m-438 5h405" opacity=".4"/>
  </svg>
}

export default function StudioScene({cover=false}:{cover?:boolean}) {
  const [photo,setPhoto]=useState(true);
  const [compare,split]=useState(()=>cover && matchMedia('(min-width:951px)').matches);
  const [divider,move]=useState(37);
  return <div className={'scene '+(cover?'scene-cover':'scene-home')} data-photo={photo} data-compare={compare || undefined} style={compare?{'--split':divider+'%'} as React.CSSProperties:undefined}>
    <div className="scene-picture" aria-hidden="true"/>
    {compare ? <InteriorOverlay/> : <Elevation/>}
    {compare&&<>
      <div className="compare-line" aria-hidden="true"><Icon name="compare" size={20}/></div>
      <input type="range" min="4" max="96" value={divider} className="compare-handle" aria-label="Reveal the interior and elevation" aria-valuetext={divider+'% elevation'} onChange={e=>move(Number(e.target.value))}/>
    </>}
    {cover && <div className="scene-caption">
      <small>Studio study &nbsp; / &nbsp; 01</small>
      <span>Living room</span>
    </div>}
    <div role="group" className="scene-control" aria-label="Living room view">
      {([['photo','Interior'],['drawing','Elevation']] as const).map(([key,label]) =>
        <button type="button" key={key} title={label} aria-label={label} aria-pressed={!compare&&photo===(key==='photo')} onClick={()=>{split(false);setPhoto(key==='photo')}}>
          <Icon name={key==='photo'?'portfolio':'ruler'} size={16}/>{cover && <span>{label}</span>}
        </button>)}
      {cover && <button type="button" aria-label="Compare" title="Compare" aria-pressed={compare} onClick={()=>{split(!compare);setPhoto(true)}}><Icon name="compare" size={16}/><span>Compare</span></button>}
    </div>
  </div>
}
