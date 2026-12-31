import React from 'react'
import {Img,staticFile} from 'remotion'
import type {ActorBeat, CharacterKey, VisemeName} from './types'
import {MouthLayer,poseAnchor} from './MouthLayer'
import {getLipSyncSpritePath} from './lipPath'

// Masks and pivots are measured on the trimmed source drawings.
const art:Record<number,{file:string;w:number;h:number}>={
  "4": {
    "file": "mascots/hai-nhan-vat/sprites/cau/acting/cau_acting_dialogue_v3_1/cau_acting_dialogue_v3_1__question.png",
    "w": 355,
    "h": 451
  },
  "10": {
    "file": "mascots/hai-nhan-vat/sprites/cau/dynamic_actions/cau_dynamic_actions_v3_2/cau_dynamic_actions_v3_2__point_dramatic.png",
    "w": 314,
    "h": 362
  },
  "21": {
    "file": "mascots/hai-nhan-vat/sprites/cau/motion/cau_motion_keyposes_v3_1/cau_motion_keyposes_v3_1__recovery.png",
    "w": 281,
    "h": 457
  },
  "58": {
    "file": "mascots/hai-nhan-vat/sprites/cung/acting/cung_acting_dialogue_v3_1/cung_acting_dialogue_v3_1__explain_one_hand.png",
    "w": 388,
    "h": 446
  }
}
type Drawing = {k:number; shape:VisemeName; prop?:string}
type PaperProps = {id:number;clip:string;rotate?:number;pivot?:string}
// One exposure at a time. Monotone tangents keep the reach moving through
// intermediate poses and flatten only at a reversal.
function cue(t:number,poses:number[][]){
 const j=poses.findIndex(p=>p[0]>=t)
 if(j<1)return poses[j===0?0:poses.length-1].slice(1)
 const a=poses[j-1],b=poses[j],dur=b[0]-a[0],u=(t-a[0])/dur
 return a.slice(1).map((x,i)=>{
  let n=i+1
  function slope(p:number[],q:number[],r:number[]){
   if(!p||!r)return 0
   const l=(q[n]-p[n])/(q[0]-p[0]),h=(r[n]-q[n])/(r[0]-q[0])
   return l*h<=0?0:2*l*h/(l+h)
  }
  return x+(b[n]-x)*u*u*(3-2*u)+dur*u*(1-u)*((1-u)*slope(poses[j-2],a,b)-u*slope(a,b,poses[j+1]))
 })
}
const abs:React.CSSProperties={position:'absolute',left:0,top:0}
const ink='#120f16'
function Paper({id,clip,rotate=0,pivot='center'}:PaperProps){
 const a=art[id]
 return <Img src={staticFile(a.file)} style={{...abs,width:a.w,height:a.h,clipPath:clip?'path("'+clip+'")':undefined,transformOrigin:pivot,transform:'rotate('+rotate+'deg)'}}/>
}
const Sheet=({children}:{children:React.ReactNode})=><svg width={500} height={475} style={{...abs,overflow:'visible'}} strokeLinejoin="round" strokeLinecap="round">{children}</svg>
const posed=(x:number,y:number,r:number,cx:number,cy:number)=>'translate('+x+'px,'+y+'px) rotate('+r+'deg) translate('+(-cx)+'px,'+(-cy)+'px)'
function detail(id:number,clip:string,x:number,y:number,r:number,cx:number,cy:number){
 return <div style={{...abs,transformOrigin:'0 0',transform:posed(x,y,r,cx,cy)}}><Paper id={id} clip={clip}/></div>
}

// Seam measured on the original 388 x 446 drawing. Every phoneme shares
// the dorsal edge. Only the lower contour and the tongue inside it change.
const seam='M145 86.7 C168 74.4 210 59 245 59.5'
const returns={
 small:'C213 62 176 79 145 86.7Z',
 ei:'C214 67 178 85 145 86.7Z',
 a:'C219 87 180 101 145 86.7Z',
 ou:'C226 61 225 77 209 85 Q191 94 173 85 Q165 81 145 86.7Z',
}
function WhaleLip({shape}:{shape:VisemeName}){
 const uid=React.useId()
 if(shape==='rest'||shape==='mbp')return shape==='mbp'?<path d={seam} stroke={ink} strokeWidth="2.1" fill="none"/>:null
 const depth={a:19,ou:16,ei:8,small:3}[shape]

 const d=seam+returns[shape]
 return <>
  <defs><clipPath id={uid}><path d={d}/></clipPath></defs>
  <path d={d} fill="#501f2b"/>
  <g clipPath={'url(#'+uid+')'}>
    <ellipse cx="194" cy={69+depth*1.23} rx={shape==='ou'?13:24} ry={depth*.49} transform="rotate(-15 194 79)" fill="#ef9083"/>
  </g>
  <path d={d} fill="none" stroke="#201620" strokeWidth="1.6"/>
 </>
}
const palm='M287 186L293 185L317 153L332 154L338 164L334 181L382 173L387 196L355 222L326 236L306 249L298 246Q271 246 270 222Q271 198 287 186Z'
// Rolled cuff of the reaching arm. Its front rim closes over the wrist, like the cuff above the watch.
const rim='M288 189Q299 217 299 249'
const cuff=rim+'Q290 268 272 268Q261 267 257 261Q251 239 256 212Q260 191 275 188Q283 186 288 189Z'
function Attention({k,whale=false}:{k:number;whale?:boolean}){
 const uid=React.useId()
 if(whale){
   const [open,x,y,rise]=cue(k,[[0,1,169,50,0],[120,1,169,50,0],[135,1,165,54,0],[157,1,164,54,0],[171,1,168,49,0],[175,0,169,48,0],[180,0,169,48,0],[183,1,168,51,0],[189,1,165,55,0],[194,.72,165,54,0],[198,1.1,164,54,1],[204,1.1,166,48,1],[211,1.03,169,48,.7],[220,.88,167,53,.14],[232,.71,164,54,0]])
   const a='M145 50Q'+(157-3*rise)+' '+(48-4*open-19*rise)+' 176 '+(50-6*open)+'Q169 '+(50+18*open)+' 151 '+(50+10*open)+'Q145 '+(50+6*open)+' 145 50Z'
   return <Sheet>
    <defs><linearGradient id={uid+'lidcoat'}><stop stopColor="#3577b5"/><stop offset="1" stopColor="#387ab8"/></linearGradient><clipPath id={uid+'eyeW'}><path d={a}/></clipPath></defs>
    <path d="M141 48Q159 40 178 43L176 56Q166 66 147 60Z" fill={'url(#'+uid+'lidcoat)'}/>
    {open>.05?<><path d={a} fill="#fff7ed" stroke={ink} strokeWidth="1.55"/>
    <g clipPath={'url(#'+uid+'eyeW)'}><ellipse cx={x} cy={y} rx={5.6-rise*2.2} ry={6.8-rise*2.3} fill="#0a0910"/><circle cx={x-1.2} cy={y-2} r="1.4" fill="white"/></g></>:<path d="M145 52Q159 42 176 48" fill="none" stroke={ink} strokeWidth="2.7"/>}
   </Sheet>
 }
 const [dx,dy]=cue(k,[[19,5,6],[27,6,7],[31,7,-2],[41,6,-3],[44,4,7],[51,4,7],[100,8,-1],[127,8,-1],[130,6,6],[139,5,7],[143,9,-2],[151,9,-2],[154,6,6],[165,8,-1]])
 return <Sheet>{[0,1].map(i=>{
   const d=i?'M198 48C200 36 215 42 222 60C228 76 204 71 198 48Z':'M135 76C135 52 163 50 170 72C179 101 137 104 135 76Z'
   const x=(i?210:153)+dx*(i?.67:1),y=(i?54:76)+dy*(i?.73:1)
   return <g key={i}>
    <clipPath id={uid+'look'+i}><path d={d}/></clipPath>
    <path d={d} fill="#fffbf5" stroke="#110e1b" strokeWidth={i?1.45:1.8}/>
    <g clipPath={'url(#'+uid+'look'+i+')'}><ellipse cx={x} cy={y} rx={i?6:8} ry={i?9:10.8} transform={'rotate(-27 '+x+' '+y+')'} fill="#08070b"/><circle cx={x-3.4} cy={y-4} r={i?1.9:2.4} fill="white"/></g>
   </g>
 })}</Sheet>
}

function Whale({k,shape,prop}:Drawing){
 // Elbow, wrist, wrist rotation, head inclination. Wrist and prop share a local anchor.
 const [ex,ey,wx,wy,r,tilt]=cue(k,[
  [0,264,230,291,222,3,2],[3,265,235,294,230,13,5],[10,260,246,293,247,21,8],
  [116,241,255,246,311,77,-2],[125,246,251,264,296,64,-4],
  [130,257,245,288,264,41,2],[134,262,238,297,234,17,4],
  [139,265,232,296,212,-3,6],[145,263,234,293,218,1,4],
  [153,267,235,303,222,3,5],[158,267,234,299,218,1,4],
  [166,260,229,290,209,-3,0],[173,257,236,290,227,4,3],
  [178,258,225,293,199,-7,-5],[183,258,230,291,208,-1,-2],
  [189,257,239,291,230,5,8],[194,257,243,292,240,10,12],
  [198,269,220,301,199,-6,-6],[203,265,230,292,213,0,-2],
  [208,264,229,291,211,2,3],[213,259,239,293,235,10,7],
  [218,257,246,291,257,30,10],[224,250,250,277,281,50,12],
  [232,244,255,257,302,66,13]])
 const [bx,by]=cue(k,[[0,0,0],[146,0,0],[154,-9,19],[160,-5,10],[166,0,0]])
 // The far arm sits behind the vest. The sleeve is drawn from the shoulder to the
 // rolled cuff. The original hand turns with the cuff, whose front rim is drawn last, so the
 // blue skin always comes out of the cuff instead of lying on top of it.
 const rad=r*Math.PI/180,cx=wx-25*Math.cos(rad)-8*Math.sin(rad),cy=wy-25*Math.sin(rad)+8*Math.cos(rad)
 const a='M200 186 L214 193 Q'+(ex*.7+214*.3-4)+' '+(ey*.8+193*.2)+' '+cx+' '+cy
 const hood='M0 0H388V145H221Q209 152 191 184Q141 152 65 131L0 127Z'
 return <>
  <Sheet>
   <path d={a} stroke={ink} strokeWidth="73" fill="none" strokeLinecap="butt"/>
   <path d={a} stroke="#fce7ce" strokeWidth="67" fill="none"/>
  </Sheet>
  {detail(58,palm,wx,wy,r,300,218)}
  <Sheet><g transform={'translate('+wx+' '+wy+') rotate('+r+') translate(-291 -219)'} fill="none">
   <path d="M294 199Q300 214 300 230" stroke="#123f78" strokeWidth="6" opacity=".4"/>
   <path d={cuff} fill="#ffe8cf" stroke={ink} strokeWidth="3.6"/>
   <path d="M257 240Q276 262 296 248Q289 266 272 266Q262 265 259 260Z" fill="#e6bf97" opacity=".75"/>
   <path d="M274 191Q283 218 279 262" stroke="#b98a62" strokeWidth="1.6" opacity=".8"/>
  </g></Sheet>
  <Sheet><path d="M64 143Q69 107 104 105L200 84L226 159L191 197L66 154Z" stroke={ink} strokeWidth="3" fill="#ffebd1"/></Sheet>
  <Paper id={58} clip="M0 132L66 135Q137 146 191 181L215 158L225 147Q241 166 248 211L248 228L250 271L247 285L271 344V446H0Z"/>
  <Sheet><path d="M227 154Q248 176 247 210L250 261" fill="none" stroke={ink} strokeWidth="3"/></Sheet>
  <div style={{...abs,transformOrigin:'189px 181px',transform:'rotate('+tilt+'deg)'}}>
   <Paper id={58} clip={hood}/><Attention k={k} whale/>
   <Sheet>
    <path d="M68 127Q132 140 191 180Q205 160 219 148" fill="none" stroke={ink} strokeWidth="2.7"/>
    <WhaleLip shape={shape}/>
   </Sheet>
  </div>
  {prop&&k>=155&&<div style={{...abs,transformOrigin:'0 0',transform:posed(wx,wy,r,0,0)}}>
    <Held src={prop} x={45+bx} y={-64+by} angle={4-r*.76-cue(k,[[155,5],[162,0]])[0]} width={100}/>
  </div>}
 </>
}

// Curved sleeve, with a single continuous exterior through the elbow.
// The source palm stays rigid and the cuff follows the forearm tangent.
function Sleeve({x,y,ex,ey,wx,wy,fat=1}:{x:number;y:number;ex:number;ey:number;wx:number;wy:number;fat?:number}){
 const v=Math.atan2(wy-ey,wx-ex),dx=Math.cos(v),dy=Math.sin(v)
 const p='M'+x+' '+y+' Q'+(ex*.82+x*.18)+' '+(ey*.82+y*.18)+' '+ex+' '+ey+' Q'+(ex+7*dx)+' '+(ey+7*dy)+' '+(wx-9*dx)+' '+(wy-9*dy)
 return <Sheet>
  <path d={p} fill="none" stroke="#0c0d1a" strokeWidth={54*fat}/>
  <path d={p} fill="none" stroke="#263153" strokeWidth={47*fat}/>
  <path d={p} transform="translate(-2 -4)" fill="none" stroke="#374568" strokeWidth={35*fat}/>
  <g transform={'translate('+wx+' '+wy+') rotate('+v*180/Math.PI+') scale('+fat+')'}>
   <path d="M-25 -23Q-18 -31 -3 -26Q4 1 -3 25Q-17 30 -25 24Q-31 -1 -25 -23Z" fill="#232c48" stroke={ink} strokeWidth="3.1"/>
   {[-17,-10,-3,4,11,18].map(y=><path key={y} d={'M-24 '+y+'h18'} fill="none" stroke="#101829" strokeWidth="1.4"/>)}
  </g>
 </Sheet>
}
function SharkLip({id,shape}:{id:number;shape:VisemeName}){
 const anchor=poseAnchor('cau',art[id].file)
 return <>
  <Sheet>{id===10?<path d="M104 74Q130 78 176 86L166 104L119 103Z" fill="#ffeddc"/>:
  <path d="M202 138Q199 121 225 109L230 118L218 142Z" fill="#ffeddb"/>}</Sheet>
  <MouthLayer character="cau" anchor={anchor!} src={getLipSyncSpritePath('cau','front',shape)} height={art[id].h} viseme={shape}/>
 </>
}
const nearHand='M0 151H81L90 184Q92 212 65 219L0 225Z'
const farHand='M268 146H355V213L296 217Q264 211 268 182Z'

// The soles are fixed on the ground as the hips settle and the knees travel forward.
function Bend({k}:Drawing){
 const [lower,lean,forward]=cue(k,[[52,0,0,0],[53,9,2,1],[54,28,5,2],[55,46,9,4]])
 const u=lower/46
 const thigh='#24304d'
 const back='M'+(145+forward)+' '+(266+lower)+' L'+(215+forward)+' '+(266+lower)+' Q'+(224+62*u)+' '+(308+lower*.31)+' '+(214+u*28)+' '+(360+13*u)+' L213 383 Q208 388 200 386 Q169 386 162 392 Q154 390 158 372 L155 '+(311+lower)+'Z'
 const front='M92 '+(259+lower)+' L183 '+(273+lower)+' Q'+(194+44*u)+' '+(298+lower*.46)+' '+(156+40*u)+' '+(327+lower*.43)+' Q'+(144+14*u)+' '+(336+lower*.72)+' 133 385 Q129 391 120 388 Q98 384 81 390 Q72 387 76 375 L'+(84+12*u)+' '+(319+lower*.65)+'Z'
 return <>
  <Paper id={21} clip="M0 400H60L78 383L120 381L145 397L161 387L210 378L244 391L281 414V457H0Z"/>
  <Sheet>
   <path d={back} stroke="#09090e" strokeWidth="4" fill={thigh}/>
   <path d={front} stroke="#09090e" strokeWidth="4" fill="#293656"/>
   <path d={'M'+(142+31*u)+' '+(339+16*u)+'q-13 -6 -30 -3'} stroke="#1b2641" strokeWidth="2" fill="none"/>
  </Sheet>
  {detail(21,'M0 0H281V338H226L224 288L213 294L190 292L148 281L142 298L104 300L95 328L78 334L75 342L29 381L0 358Z',150+forward,290+lower,lean,150,290)}
 </>
}
function Ask({k,shape,prop}:Drawing){
 const [ex,ey,wx,wy,r]=cue(k,[
 [15,67,242,60,280,-93],[24,70,238,55,264,-72],[29,72,239,49,247,-56],
 [33,82,236,53,213,-25],[38,94,232,76,197,2],[43,91,233,67,200,-11],[47,91,232,73,195,1],[52,73,244,51,233,-32],
 [99,80,235,58,253,-63],[105,86,238,65,214,-23],[111,92,232,75,196,0],[118,74,236,51,244,-49],
 [127,78,239,55,217,-27],[135,93,232,75,197,0],[141,88,235,67,210,-16],
 [150,81,240,55,238,-41],[156,72,239,50,263,-68],[169,67,241,57,278,-85]])
 const [fx,fy,hx,hy,q]=cue(k,[
 [15,266,231,277,278,86],[25,270,232,288,250,51],[31,271,231,300,213,28],
 [36,270,228,279,190,-2],[43,275,230,293,201,7],[50,264,232,287,235,40],
 [99,259,233,286,226,9],[104,259,227,284,194,-3],[113,264,231,286,201,0],
 [121,265,230,287,194,0],[133,267,233,292,198,1],[146,276,231,297,204,4],
 [154,278,230,310,197,4],[158,279,232,307,205,12],[165,272,240,289,254,52],[169,267,241,282,279,78]])
 const [ext]=cue(k,[[132,0],[146,6],[154,18]])
 return <>
  <Sleeve x={217} y={199} ex={fx} ey={fy} wx={hx} wy={hy} fat={.94}/>
  {detail(4,farHand,hx,hy,q,282,197)}
  <Sheet><path d="M90 225L110 178L211 154L252 258L244 273L98 269Z" fill="#293657" stroke={ink} strokeWidth="3"/></Sheet>
  <Paper id={4} clip={'M0 0H'+(k<55?355:280)+'V149H238L239 189L246 222L258 259L277 264V438H162V440H0V266L96 266L107 236L103 207L92 174L88 154L0 154Z'}/>
  <Sheet><path d="M236 185Q246 210 258 260" fill="none" stroke={ink} strokeWidth="3"/>
   <path d="M93 178Q94 161 114 160Q111 167 124 174Z" fill="#ffebd5"/><path d="M94 179Q121 172 139 197L108 214Z" fill="#304066"/><path d="M92 177 Q117 163 145 183" stroke={ink} strokeWidth="2.4" fill="none"/></Sheet>
  <Sleeve x={117} y={205} ex={ex} ey={ey} wx={wx} wy={wy} fat={1.06}/>
  {detail(4,nearHand,wx,wy,r,72,199)}
  <Attention k={k}/><SharkLip id={4} shape={shape}/>
  {prop&&k>=100&&k<155&&<Held src={prop} x={hx+24+ext} y={hy-44} angle={q*.5-2} width={110}/>}
 </>
}
function Point({k,shape}:Drawing){
 // The hand leads out from the chest, then the elbow opens and the wrist settles.
 const [ex,ey,wx,wy,r]=cue(k,[
 [232,210,160,232,114,-47],[237,209,162,227,107,-52],
 [243,211,162,239,134,-29],[246,213,155,249,118,-10],[251,220,139,260,107,0],
 [256,214,144,249,117,4],[260,219,140,259,105,0],[265,215,149,249,122,6],[271,205,165,232,147,12]])
 return <>
  <Sheet><path d="M140 117L166 112Q184 116 189 173L180 189L139 182Z" fill="#29375a" stroke={ink} strokeWidth="3"/></Sheet>
  <Paper id={10} clip="M0 0H220L223 89L190 100L196 112L184 119L159 148L189 174L192 187L314 189V362H0Z"/>
  <Sleeve x={176} y={148} ex={ex} ey={ey} wx={wx} wy={wy} fat={.95}/>
  {detail(10,'M241 83L313 64L314 149L257 142Q244 136 246 110L253 93Z',wx,wy,r,254,113)}
  <Sheet><path d="M188 101Q199 113 191 114L172 125" stroke={ink} strokeWidth="2.3" fill="#ffead3"/></Sheet>
  <SharkLip id={10} shape={shape}/>
 </>
}


function Held({src,x,y,angle,width}:{src:string;x:number;y:number;angle:number;width:number}){
 return <Img src={staticFile(src)} style={{position:'absolute',width,height:width*.66,objectFit:'contain',
   left:x-width/2,top:y-width*.33,transform:'rotate('+angle+'deg)'}}/>
}

// The source curves use 24 samples per second. Retiming a gesture does not retime speech.
const clips = {
 ask:[4,19,51], offer:[4,100,169], point:[10,232,271], bend:[21,52,55],
 reach:[58,116,153], receive:[58,116,169], react:[58,169,231],
} as const
export function gestureAt(character:CharacterKey, sprite:string|undefined, beat:ActorBeat|undefined, age:number) {
 const requested=beat?.gesture
 if(requested==='still') return undefined
 const name=requested ?? (sprite===art[4].file?'ask':sprite===art[10].file?'point':sprite===art[58].file?'reach':undefined)
 if(!name)return undefined
 const [id,first,last]=clips[name]
 if((id===58?'cung':'cau')!==character)throw Error('Sai nhân vật cho động tác '+name)
 const duration=beat?.gestureSec??(name==='receive'?69:last-first)/24
 if(!(duration>0&&Number.isFinite(duration)))throw Error('gestureSec phải dương.')
 // Use a common handoff time for both actors, including retimed shots.
 const progress=Math.min(1,Math.max(0,age/duration))
 const phase=69*progress
 const k=name==='receive' ? (phase<55 ? 116+39*(phase/55) : 100+phase) : first+(last-first)*progress
 return {...art[id],id,k,prop:beat?.propSprite}
}
export function GestureArt({clip,height,shape}:{clip:NonNullable<ReturnType<typeof gestureAt>>;height:number;shape:VisemeName}){
 const {id,k,w,h,prop}=clip
 const Drawing=id===58?Whale:id===4?Ask:id===10?Point:Bend
 return <div style={{position:'relative',width:w*height/h,height,flexShrink:0}}>
   <div style={{...abs,width:w,height:h,transformOrigin:'0 0',transform:'scale('+height/h+')'}}>
     <Drawing k={k} shape={shape} prop={prop}/>
   </div>
 </div>
}
