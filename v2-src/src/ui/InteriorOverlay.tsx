// Coordinates match the 1494 × 1052 room photograph. This drawing has no physical scale.
export default function InteriorOverlay(){
  const paper='var(--paper)';
  return <svg className="elevation overlay-drawing" viewBox="0 0 600 422.49" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" strokeWidth=".72" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <defs>
      <pattern id="oak-cut" width="18" height="7" patternUnits="userSpaceOnUse"><path strokeWidth=".35" opacity=".5" d="M0 1h11m2 0h5M3 3h7M0 5h8m2 0h8M6 6h11"/></pattern>
      <pattern id="board-hatch" width="5" height="5" patternUnits="userSpaceOnUse"><path d="m0 5 5-5" strokeWidth=".4" opacity=".45"/></pattern>
    </defs>
    <g opacity=".65" strokeWidth=".5">
      <path d="M0 248h25V0m1 315V0m0 196h496m-340-196v254M283 0v109m103-109v255M522 0v316M26 315h496m0-25h78m-78-274h78M0 304l26-9m0 18L0 331m522-17h78M522 304l78 16"/>
      <path d="M61 320l-37 103m57-112L50 427m86-110-22 106m91-105-12 115m151-118 6 108m80-110 21 110m56-112 27 112m20-110 31 110M0 349h600M0 378h600"/>
      <path fill="url(#board-hatch)" d="M0 41l25 13v186H0zm522-24h78v273h-78z"/>
    </g>
    <path d="M128 39h53v157h-53zM387 36h134v160H387z" fill="url(#board-hatch)" strokeWidth="1"/>
    <path d="M130 42h49v151h-49zm0 37h49v6h-49zm0 52h49v6h-49zm259-92h129v154H389zM389 79h129v6H389zm0 52h129v6H389z" fill={paper}/>
    <path d="M132 45h45m0 42h-44m0 51h44M393 46h123m-123 41h123m-123 51h123M149 78q-10-8-2-22l4-7h13l4 7q8 14-2 22zM137 130V99h5v31m3 0V92h4v38m8 0-6-32 4-1 7 32zm-14 46h23l-3 17h-17zm278-96v-5h39v5m-35-5v-5h31v5m19 57v-5h21v5m-17-5q-11-19-3-31t14 0q9 9-1 31zm5-8q-5-21 0-18 6 2 0 18z"/>
    <path d="M155 175l-7-23m8 25 8-29m-8 25q-23-13-17-17t17 17m-4-14q-10-10-3-10l4 10m5 6q17-19 14-10t-14 10m-2 10q14-12 16-8t-16 8"/>
    <path d="M199 109H434V234H199z" strokeWidth="1.25" fill={paper}/>
    <path d="M201 111h231v121H201zM215 211l63-75m-27 51 35-42m66 71 55-70m-23 39 21-26" strokeWidth=".55"/>
    <path d="M449 173h26l-1 21h-24zm9 22q-8-58-22-41 12-4 23 11m-1-8q-22-24-30-10 18 2 28 14m10 13q18-31 27-21-14 0-27 21m-3-11q8-24 16-19-3 9-14 15m-3 13q-18-20-20-10t18 10m16-11q16 29 3 55m0-44q16 0 12 15-10-2-12-15m1 23q-10 19-11 8t11-8m0 14q15 17 4 15l-4-15m-4 7q-13 15-14 9t14-9"/>
    <path d="M128 254h390v51H128z" strokeWidth="1.1" fill={paper}/>
    <path d="M130 260h385v41H130z" fill="url(#oak-cut)"/>
    <path d="M262 260v41m116 0v-41M161 253v-5h47v5m-32-6v-16q0-4 9-4t9 4v16m-17-15h16m244 21 3-11 6-2h9l6 9v4m-13-13-10-27m10 28 1-39m0 37 11-20"/>
    <path d="M522 140q13-6 35 8l-3 37q-19 2-40-9zM535 139l23-32h3v241h-3V109m-45 67q19-3 41 9M526 349q31-8 66 0v5h-66z" fill={paper}/>
    <g fill={paper} strokeWidth=".95">
      <path d="M58 321q0-36 10-40 39-15 88-4 11 3 10 18v31l-13 11H73zM69 327l-4 13h7l4-5m85-7 2 9h-7"/>
      <path d="M0 306q16-2 18 18l2 22q-6 8-20 9M18 318h35q11 1 13 22t-8 18H14zm13 4h9"/>
      <path d="M110 340q1-19 54-23 147-10 267-1 35 2 47 23l-1 7q-6 9-61 8H164q-48-1-54-8zM110 341q8 5 62 5h249q49-1 57-7"/>
      <path d="M140 353h29l-2 52q-11 9-23 0zm266 0h29l-3 53q-9 8-24-1z" fill="url(#oak-cut)"/>
      <path d="M250 330h56v6h-56zm-5-6h51v5h-51zm37 5h44l-8 7h-36zm71-17q1-5 14-4l7 4v20h-21zm24 1h15v17h-15zm-173-3h31l-3 14q-2 6-24 3z"/>
    </g>
    <path d="M219 310l-5-22m6 22 11-22m-12 21q-24-19-31-10 20 0 30 10m8-9q26-15 23-6t-21 7m-10-2q-25-19-10-16t9 12m4 13q11-13 25-3-4 7-25 3m-7-2q-18-6-15 4"/>
    <g opacity=".55" strokeWidth=".55">
      <path strokeDasharray="5 3 1 3" d="M316 0v423M0 171h600M25 261h569"/>
      <path d="M64 19h498M93 25v294m24-299v192m315-142v34M199 71v35m-34-23h290m-354-44H81m24 158H78m26 117H81M130 363v31m305-30v31m-325-15h350"/>
      <path strokeWidth="1.35" d="M86 44l12-11M86 203l12-12m-12 130 12-12M193 89l12-12m221 12 12-12M124 386l12-12m293 12 12-12M122 25l12-12m42 12 12-12m192 12 12-12m123 12 12-12"/>
    </g>
  </svg>
}
