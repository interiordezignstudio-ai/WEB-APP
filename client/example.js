// Fictitious project used exclusively by the downloadable demonstration.
import {publicView} from '../v2-src/src/lib/proposalCore.ts';
const list=[
  ['Living & dining',[
    ['TV & display unit','9 × 7 ft',63,'sq ft',1420,true,['Matte teak laminate with open display niches','Smoked oak laminate, fluted shutters and concealed wiring','Quarter-cut oak veneer, bronze inlay and a stone ledge']],
    ['Wall panelling','11 × 8 ft',88,'sq ft',580,false,['Natural oak laminate with shadow grooves','Ribbed oak panels and a satin PU border','Book-matched veneer with brushed brass accents']],
    ['Dining console','5 × 3 ft',1,'nos',34400,false,['Laminate shutters and two drawers','Soft-close drawers with acrylic fronts','Veneer shutters and a marble top']],
    ['Accent lighting','',4,'nos',3250,false,['Warm white wall lights','Dimmable wall washers','Hand-finished brass sconces']]
  ]],
  ['Kitchen',[
    ['Base cabinets','16 × 2.5 ft',40,'sq ft',1980,true,['BWP plywood with matte laminate','Gloss acrylic fronts with soft-close channels','Veneered fronts with concealed handles']],
    ['Wall cabinets','14 × 2 ft',28,'sq ft',1890,false,['White laminate fronts','Satin PU shutters','Bronze-framed glass shutters']],
    ['Tall pantry unit','2 × 7 ft',14,'sq ft',2750,false,['Adjustable shelves','Pull-out baskets','Integrated tandem pantry']],
    ['Electrical & plumbing','',1,'lump sum',47000,true,['Service points and isolation valves','Additional appliance points and premium fixtures','Concealed services and designer fixtures']]
  ]],
  ['Main bedroom',[
    ['Sliding wardrobe','10 × 8 ft',80,'sq ft',1425,true,['BWP carcass and woodgrain laminate','Acrylic fronts and soft-close sliding tracks','Natural veneer with fluted glass panels']],
    ['Queen bed & headboard','6 × 6.5 ft',1,'nos',76800,false,['Upholstered back and laminate frame','Hydraulic storage and woven headboard','Solid timber trim and upholstered wall panel']],
    ['Bedside tables','',2,'nos',15800,false,['Oak laminate','PU shutters and brass pulls','Veneer with stone tops']]
  ]],
  ['Study',[
    ['Study desk & shelves','7 × 3 ft',21,'sq ft',1640,false,['Oak laminate worktop','Soft-touch laminate and floating shelves','Veneered worktop with integrated task lighting']],
    ['Storage wall','8 × 7 ft',56,'sq ft',1250,false,['Matte shutters','Two-tone PU shutters','Bespoke veneer and glass']]
  ]]
];
export function fixture(banner){
  const tiers=['Essential','Premium','Luxury'].map((title,i)=>({title,description:['Matte laminate, BWP ply and warm oak tones','Acrylic, satin PU and soft-close fittings','Natural veneer, stone and brushed brass'][i],
    terms:{design:6,designFixed:false,execution:4,execFixed:false,combined:'',discount:3,fixed:false,work:true,hidden:false,gst:true,materialGST:false},
    rooms:list.map(([name,lines])=>({name,items:lines.map(([name,dim,qty,unit,base,locked,options])=>({name,dim,qty,unit,locked,spec:options[i],parent:-1,rate:Math.round(base*[1,1.2,1.45][i])}))}))
  }));
  return publicView({meta:{project:'Baner Residence',client:'Meera & Aarav',studio:'Interior Dezign Studio',date:'2026-12-26',reference:'IDS / 026',revision:'V1',whatsapp:''},
    start:1,pages:1,banner,stamp:'demo',expires:0,tiers,itemised:true,split:false});
}
