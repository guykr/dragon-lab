import * as T from 'three'
import {Part, grad, plus, times, lerp, type V, type Materials, type Tint} from './mesh.ts'
import {random, swatches, type DNA} from './dna.ts'

const {sin,cos,PI}=Math
const sides=[-1,1]
const hex=(s:string)=>new T.Color('#'+s)
const mix=(a:T.Color,b:T.Color,t:number)=>a.clone().lerp(b,t)
function style(d:DNA){
 const [dark,skin,light,belly,accent,iris,ink]=swatches[d.element].map(s=>hex(s).offsetHSL(d.hue/360,0,0))
 const gold=hex('ffbd54'),white=hex('fffbea'),black=hex('100c22')
 return {dark,skin,light,belly,accent,iris,ink,gold,white,black}
}
type Style=ReturnType<typeof style>

function flower(p:Part,o:V,w:number,s:number,c:Style){
 for(let j=0;j<5;j++){
  const a=j*2*PI/5
  p.oval(plus(o,[cos(a)*w*.6,sin(a)*w*.6,0]),[w*.65,w*.45,w*.38],[c.accent,c.white],[0,0,a],'satin',10)
 }
 p.oval(plus(o,[0,0,s*w*.32]),[w*.43,w*.43,w*.32],c.gold,[0,0,0],'gold',10)
}

// Local space is centered between the eyes, facing toward negative X.
function face(d:DNA,c:Style,materials:Materials){
 const {dark,skin,light,belly,accent,iris,ink,gold,white,black}=c
 const h=new Part(),blink=new Part(),rng=random(d.seed+29)
 const long=d.body===2,raptor=d.body===1,M=d.horns/100
 const brow=raptor?.14:long?.03:0, nose=long?1.17:raptor?1.05:.93
 const fork=.84+rng()*.39, sweep=rng()*.29
 h.oval([0,0,0],[.918,.836,.92],[belly,skin,skin,light],[0,0,0],'satin',44)
 // Scooped lower jaw, dark lip and a soft muzzle.
 h.oval([-.51,-.397,0],[nose*.788,.342,.708],[belly,belly,light],[0,0,-.055],'satin',36)
 h.oval([-nose*.76,-.332,0],[nose*.63,.162,.616],ink,[0,0,.038],'satin',32)
 h.oval([-nose*.79,-.176,0],[nose*.635,.327,.66],[light,mix(light,skin,.58),skin],[0,0,-.062],'satin',40)
 for(const s of sides){
  const P=(x:number,y:number,z:number):V=>[x,y,s*z]
  h.oval(P(-.253,-.215,.606),[.449,.345,.316],[belly,skin,skin],[0,0,.18],'satin',28)
  h.oval(P(-nose*1.297,-.064,.345),[.075,.048,.089],dark,[0,s*.25,-.56],'satin',18)
  h.oval(P(-nose*1.32,-.051,.356),[.056,.034,.065],ink,[0,s*.25,-.56],'satin',16)
  h.tube([P(-.92,-.377,.565),P(-.89,-.485,.566),P(-.855,-.54,.54)],[.062,.04,0],white)
  for(let i=0;i<3;i++)h.oval(P(-.72-i*.133,.115-i*.039,.414-i*.017),[.029,.024,.026],belly,[0,0,0],'satin',10)
  // Glossy, nested iris with a permanent specular catchlight for small previews.
  const eye=P(-.59,.071,.636)
  const E=(x:number,y:number,z:number)=>plus(eye,P(x,y,z))
  const lens=(p:V,r:V,t:Tint)=>blink.oval(p,r,t,[0,-s*.76,-.05],'gloss',30)
  lens(eye,[.302,.344-brow*.35,.153],ink)
  lens(E(-.048,.001,.047),[.257,.297-brow*.34,.128],[iris,iris,mix(iris,ink,.26),ink])
  lens(E(-.096,.034,.072),[.195,.251-brow*.3,.108],black)
  blink.oval(E(-.204,.144,.091),[.071,.072,.07],white,[0,0,0],'light',16)
  blink.oval(E(-.129,-.084,.165),[.028,.028,.029],white,[0,0,0],'light',12)
  h.tube([P(-.86,.294-brow,.325),P(-.67,.404-brow,.516),P(-.46,.448-brow*.35,.707),P(-.18,.421,.815),P(.06,.465,.87)],[.025,.094,.108,.074,0],[skin,light,light],1,[0,0,1])
  for(let i=0;i<4;i++){
   const r=i===1?.062:.037
   h.oval(P(-.457+.136*i,-.241+.08*(i%2),.886+(i===1?.029:i===2?.017:-.002)),[r,r*.77,r*.55],i===1?accent:belly,[0,0,0],'satin',14)
  }
  // Swallow-shaped cheek fringe
  for(let j=0;j<3;j++){
   h.blade(P(.026,.135-j*.165,.736),P(1.04-j*.102,.26-j*.344,.96-j*.046),.203-j*.023,[skin,light,j===0?belly:light],P(-.23,0,1),P(0,-.075,.085),.52)
  }
  if(long){
   h.tube([P(-1.12,-.16,.51),P(-1.16,-.24,.96),P(-.49,-.52,1.26),P(.34,-.61,1.47),P(.92,-.36,1.49)],[.054,.042,.027,.021,0],[gold,belly,white],1,[0,1,0],'gold')
  }
  if(d.crown!==3){
   const ear=P(.85,d.crown===5?1.65:.7,1.16)
   h.blade(P(.04,.15,.62),ear,d.crown===5?.29:.23,[skin,dark,ink],P(-.7,0,.72),P(.018,.08,.056),.58)
   h.blade(P(.1,.21,.776),plus(ear,P(-.114,-.081,-.002)),d.crown===5?.173:.145,[light,accent,belly],P(-.7,0,.72),P(-.012,.068,.055),.43)
  }
  const C=(x:number,y:number,z:number)=>plus(P(.13,.535,.446),times(P(x+sweep*y,y,z),M))
  const horn=(points:V[],r:number[],color:Tint=[ink,gold,belly])=>h.tube(points,r.map(v=>v*M),color,1,[0,0,1],'gold',14)
  switch(d.crown){
   case 0:{
    horn([C(0,0,0),C(.067,.358,.147),C(.436,.656,.238),C(.626,1.05,.3),C(.58,1.39,.382)],[.175,.127,.085,.052,0])
    horn([C(.15,.439,.167),C(.002,.71,.185),C(-.016,fork,.265)],[.092,.055,0],[gold,belly])
    horn([C(.48,.719,.256),C(.84,.861,.39),C(1,1.13,.45)],[.081,.057,0],[gold,belly])
    h.blade(C(.56,.903,.288),C(.287,1.23,.44),.118*M,[dark,light,belly])
    if(d.element===0)flower(h,C(.19,.49,.266),.114*M,s,c)
    break
   }
   case 1:{
    const path:V[]=[],r=[]
    for(let j=0;j<=32;j++){
     const t=j/32,v=t*5.97-1.27,rad=.65-t*.43
     path.push(C(.28+rad*sin(v),.026+rad*cos(v),.142+.689*t))
     r.push((.23+.02*(j%2))*(1-t*t))
    }
    horn(path,r,[ink,dark,ink,gold,belly]);break
   }
   case 2:
    for(let i=0;i<4;i++){
     const p=P(-.27+i*.25,.664,.284+i*.083)
     h.tube([p,plus(p,P(.12,.33,.087)),plus(p,times(P(.36+i*.16,(i===1?1.13:.735),.184+i*.087),M))],[.102,.173,0],[dark,light,white],.86,[0,0,1],'facet',5,4)
    }break
   case 3:
    for(let j=0;j<5;j++){
     const a=P(.074,.421-j*.188,.652),b=plus(a,times(P(.48+.135*j,.88-.356*j,.746),M))
     h.blade(a,b,.177*M,[skin,accent,belly],P(-.72,0,.87),P(.01,.1,0),.53)
     h.tube([a,lerp(a,b,.73),b],[.046,.019,0],belly)
    }break
   case 4:
    horn([C(0,0,0),C(.37,.315,.145),C(.91,.57,.18),C(1.225,1.04,.113)],[.237,.185,.113,0],[dark,ink,ink,gold])
    horn([C(.24,.14,.069),C(.735,.202,.36),C(1,.46,.44)],[.132,.106,0],[dark,ink,gold])
    break
   case 5:horn([C(-.27,0,-.22),C(-.18,.482,-.16),C(-.1,.72,-.13)],[.104,.064,0],[gold,white])
  }
 }
 // Forehead gem and layered crest
 for(let j=0;j<3;j++)h.blade([-.52+j*.268,.58+j*.015,0],[.145+j*.37,1.047+.072*j,0],.177,[skin,light,j===2?accent:belly],[0,1,0],[0,.103,0],.63)
 h.oval([-.796,.381,0],[.064,.154,.112],gold,[0,0,-.53],'gold',8)
 h.oval([-.841,.414,0],[.038,.088,.069],accent,[0,0,-.53],'gloss',10)
 const head=h.finish(materials),eyes=blink.finish(materials);head.add(eyes)
 return {head,eyes}
}

// Curved, scalloped panels between finger bones, with pigment bands near the edge.
function wing(d:DNA,c:Style,s:number,materials:Materials){
 const p=new Part(),{ink,dark,skin,light,belly,accent,gold}=c
 const W=(x:number,y:number,z:number):V=>[x,y,s*z],N=W(-.46,0,1)
 const base=W(0,0,0),arm=W(.245,.782,.58),wrist=W(.466,1.22,.843)
 const span=.9+random(d.seed+158)()*.31
 function membrane(start:V,end:V,pole:V,shade:T.Color){
  const pos=[],uv=[],idx=[]
  for(let j=0;j<=12;j++){
   const t=j/12,rim=lerp(lerp(start,end,t),pole,sin(t*PI)*.153)
   for(let k=0;k<=10;k++){
    const a=k/10,point=lerp(pole,rim,a)
    point[2]+=s*sin(PI*t)*sin(PI*a)*.115
    pos.push(...point);uv.push(t,a)
    const i=j*11+k
    if(j*k)idx.push(i-12,i-1,i,i-12,i,i-11)
   }
  }
  p.surface(pos,uv,idx,(u,v)=>grad([dark,shade,shade,mix(shade,accent,.45),belly],v**2),'satin')
 }
 if(d.wings===1){
  const tip=W(1.986,1.924*span,1.69)
  const ribs=[tip,W(2.181,1.016,1.735),W(1.961,.288,1.482),W(1.394,-.11,.996),W(.84,-.23,.538),base]
  for(let j=1;j<ribs.length;j++){
   membrane(ribs[j-1],ribs[j],wrist,j%2?skin:mix(skin,light,.24))
   p.tube([wrist,lerp(wrist,ribs[j],.8),ribs[j]],[.071,.031,0],[ink,dark,belly])
  }
  p.tube([base,arm,wrist,W(1.183,1.671*span,1.284),tip],[.21,.15,.118,.087,0],[skin,dark,ink,gold])
  p.tube([wrist,W(.455,1.525,.932),W(.61,1.699,1.077)],[.102,.071,0],[ink,gold,belly])
 }else if(d.wings===2){
  for(const upper of [false,true]){
   const angle=upper?.785:.064,rad=upper?1.32:1.024
   const P=(x:number,y:number,z:number)=>W(x*cos(angle)-y*sin(angle),x*sin(angle)+y*cos(angle),x*.59+z)
   const o=P(rad,0,0),r=upper?.69:.629
   const edge=(t:number)=>P(rad+cos(t)*rad,r*sin(t)*(1+.088*cos(6*t)),.028)
   for(let j=0;j<12;j++){
    const a=PI*j/6
    membrane(edge(a),edge(a+PI/6),o,j%2?skin:dark)
    p.tube([edge(a),edge(a+PI/12),edge(a+PI/6)],[.048,.05,.048],ink)
    const pt=lerp(o,edge(a),.77)
    p.oval(pt,[.054,.055,.056],belly,[0,0,0],'gold',10)
   }
   for(const [k,col] of [[.31,ink],[.233,accent],[.139,belly],[.092,dark]] as const){
    const center=P(rad*1.23,0,0)
    p.oval(center,[k,k,k*.77],col,[0,0,0],'gloss')
   }
  }
 }else if(d.wings!==5){
  const fin=d.wings===3,leaf=d.wings===4
  const n=leaf?6:11
  for(let j=0;j<n;j++){
   const t=j/(n-1),root=lerp(wrist,base,t)
   const end=fin?W(1.234+.676*sin(PI*t),1.67-1.86*t,1.332-t*.58):
    W(1.93+.185*sin(PI*t)-t*.758,2.063*span*(1-t)-.26*t,1.79-t*.99)
   const bend=W(.029,.133,.033)
   const paint=leaf?[dark,skin,j%2?light:skin,belly]:fin?[dark,skin,accent,belly]:[dark,dark,j%2?skin:mix(light,skin,.25),light,belly]
   p.blade(root,end,leaf?.306:.21,paint,N,bend,.337)
   if(leaf||fin)p.tube([root,plus(lerp(root,end,.42),plus(bend,times(N,.079))),end],[.042,.021,.002],belly)
   if(!fin&&!leaf) p.blade(plus(root,W(-.07,-.03,.065)),plus(lerp(root,end,.665),W(-.052,.046,.17)),.2,[dark,skin,light],N,bend,.48)
  }
  p.tube([base,arm,wrist,W(.971,1.6,1.279)],[.227,.191,.146,0],[skin,skin,light])
  for(let j=0;j<6;j++){
   const a=lerp(arm,base,j/6)
   p.blade(a,plus(a,W(.905,.348,.557)),.158,[dark,skin,light],N,W(0,.046,.169),.5)
  }
 }
 const g=p.finish(materials)
 const k=d.span/100*(d.body===1?1.13:d.body===2?.77:1)
 g.scale.setScalar(k)
 return g
}

function growth(p:Part,d:DNA,c:Style,o:V,v:V,w:number){
 const {skin,dark,accent,light,belly,iris,white}=c
 const Q=(t:number)=>plus(o,times(v,t))
 switch(d.element){
  case 0:p.blade(o,Q(1),w,[dark,skin,light,belly],[0,0,1],[.063,.066,0],.63);break
  case 1:p.tube([o,Q(.24),plus(Q(.57),[w*.41,0,0]),plus(Q(.8),[-w*.29,0,0]),Q(1)],[.033,w,w*.67,w*.33,0],[dark,skin,light,accent]);break
  case 2:p.tube([o,Q(.32),Q(.72),Q(1)],[.038,w,w*.855,0],[skin,light,accent,white],1,[0,0,1],'facet',5,6);break
  case 3:p.tube([o,plus(Q(.48),[-w*.68,0,0]),plus(Q(.53),[w*.68,0,0]),Q(1)],[w*.67,w*.54,w*.48,0],[dark,accent,iris],.71,[0,0,1],'facet',6,7);break
  case 4:p.blade(o,Q(1),w,[dark,skin,accent,belly],[0,0,1],[0,.07,0],.27);break
 }
}
function tailTip(p:Part,d:DNA,c:Style,o:V){
 const {dark,skin,light,belly,accent,gold,ink}=c
 const P=(x:number,y:number,z:number):V=>plus(o,[x,y,z])
 p.oval(o,[.151,.135,.148],gold,[0,0,0],'gold')
 for(let i=-2;i<=2;i++){
  const a=i*.49,b=Math.abs(i)
  const end=P(sin(a)*.822,.964-b*.229,-.175+i*.072)
  switch(d.tail){
   case 0:p.blade(o,end,.165,[dark,skin,light,belly],[0,0,1],[.084,0,.066*b],.47);break
   case 1:p.tube([o,P(.15*i,.32,.057*b),P(.237*i-.089,.646-.09*b,.061*b),end],[.09,.153,.093,0],[ink,skin,accent,belly],.87);break
   case 2:if(i!==0)p.blade(o,P(i*.349,.247+b*.29,.012),.181,[skin,accent,belly],[0,0,1],[i*.1,-.06,0]);break
   case 3:p.tube([o,lerp(o,end,.29),lerp(o,end,.71),end],[.063,.167,.139,0],[dark,light,belly],1,[0,0,1],'facet',5,5);break
   case 4:p.tube([o,lerp(o,end,.3),end],[.18,.147,0],[ink,dark,gold]);break
   case 5:if(b<2)p.tube([o,P(.13*i+.16,.354,.12*i),P(.264*i-.093,.823,.156*i),P(.318*i+.072,1.261,.084*i)],[.082,.104,.057,0],[skin,light,accent,belly],.34);break
  }
 }
 if(d.tail===0&&d.element===0)flower(p,P(0,.191,.12),.156,1,c)
}

export function dragon(d:DNA,materials:Materials){
 const rng=random(d.seed), c=style(d)
 const {skin,dark,light,belly,accent,gold,ink}=c
 const wyrm=d.body===2,wyvern=d.body===1,bulk=d.size/100
 const h=wyrm?1.1:wyvern?1.36:1.03
 const hx=wyrm?-1.25:wyvern?-1.51:-1.102,hy=(wyrm?2.996:wyvern?2.33:2.145)+.143*rng()
 const body=new Part(),root=new T.Group()
 const spine:V[]=wyrm?
 [[hx,hy,0],[-.896,hy-.58,-.04],[-.637,1.615,-.156],[-.802,.874,0],[-.475,.516,.545],[.32,.427,.916],[1.29,.382,.787],[1.994,.355,.145],[2.036,.488,-.766],[1.518,.77,-1.287],[1.244,1.203,-1.39],[1.598,1.619,-1.431],[2.334,1.863,-1.262],[2.728,2.163,-1.094]]:
 [[hx,hy,0],[hx+.195,hy-.413,0],[-.655,h+.313,0],[-.419,h,.015],[.211,h-.054,0],[.875,h-.088,-.046],[1.415,.64,-.044],[1.888,.398,.232],[2.29,.326,.723],[2.731,.457,1.123],[2.956,.837,1.227],[2.883,1.284,1.166]]
 const radii=(wyrm?[.324,.438,.488,.557,.482,.419,.351,.325,.288,.254,.227,.201,.16,.107]:
 [.35,.472,.654,.809,.757,.572,.391,.308,.247,.195,.156,.107]).map((r,i)=>r*(1+(bulk-1)*(i<6?.74:.248))*(wyvern?.84:1))
 // The second section of the transported frame points down at the torso.
 body.tube(spine,radii,(u,t)=>{
  const side=sin(u*2*PI)
  const stripe=d.pattern===1?Math.pow(Math.max(0,cos(t*103+side*2.94)),4):0
  const base=grad([dark,skin,skin,light,belly,belly],(side+1)*.5)
  return mix(base,ink,stripe*.59*Math.min(1,Math.max(0,.53-side)*2))
 },.975,[0,0,1],'satin',54,(spine.length-1)*15)
 for(let j=3;j<spine.length-1;j++){
  const a=spine[j],r=radii[j],scale=Math.min(1,r*2.5)
  if(!wyrm||j<7||j>10)growth(body,d,c,plus(a,[0,r*.831,0]),times([.26,.493+rng()*.22,0],scale),.163*scale)
  if(wyrm&&j>6)continue
  for(const s of sides){
   for(let i=0;i<3;i++){
    const t=i/3, o=lerp(a,spine[j+1],t),w=T.MathUtils.lerp(r,radii[j+1],t)
    if(d.pattern===1)continue
    const rad=(d.pattern===2?.038:.078)*(i===1?1.16:.72)*scale
    const y=i===1?.383:.185
    const pt=plus(o,[0,w*y,s*w*(.963-.53*y*y)])
    body.oval(pt,[rad*1.31,rad,rad*.84],d.pattern===3?gold:i===1?accent:belly,[0,0,0],d.pattern===2?'light':'gold',12)
   }
  }
 }
 tailTip(body,d,c,spine.at(-1)!)
 if(!wyrm)for(const s of sides){
  for(const rear of wyvern?[true]:[true,false]){
   const x=rear?(wyvern?.33:.737):-.706,z=s*(rear?.493:.519)*bulk
   const w=(wyvern?.419:rear?.439:.322)*Math.sqrt(bulk)
   const knee:V=[x-(rear?.25:.03),h*.654,z+s*.084],ankle:V=[x+(rear?.156:.037),.346,z+s*.12]
   const paw:V=[x-.1,.19,z+s*.126]
   body.oval([x,h*.886,z],[w*1.087,h*.544,w],[dark,skin,light],[0,0,rear?-.343:.1])
   body.tube([[x,h,z],knee,ankle,paw],[w*.917,w*.887,w*.611,.246],[skin,skin,dark,ink])
   body.oval(paw,[.35,.177,.307],dark)
   for(let j=-1;j<=1;j++){
    const toe:V=plus(paw,[-.207+.067*Math.abs(j),-.043,.192*j])
    body.oval(toe,[.223,.144,.139],[ink,dark,skin])
    body.tube([toe,plus(toe,[-.161,-.012,0]),plus(toe,[-.296,-.115,0])],[.067,.083,0],[gold,belly])
   }
   for(let j=0;j<3;j++){
    const o:V=[x-.137+j*.137,h*.896+(j===1?.106:0),z+s*w*.961]
    body.oval(o,[.072,.057,.038],j===1?accent:belly,[0,0,0],'gloss',12)
   }
  }
 }
 const {head,eyes}=face(d,c,materials)
 head.position.set(hx,hy,0)
 head.scale.setScalar(wyvern?.889:wyrm?.927:1)
 const wings=sides.map(s=>{
  const g=wing(d,c,s,materials)
  g.position.set(wyrm?-.627:wyvern?-.544:-.35,wyrm?1.465:h+.443,s*(wyrm?.22:.32)*bulk)
  return g
 })
 root.add(body.finish(materials),head,...wings)
 function pose(t:number){
  const b=sin(t*1.83)
  head.position.y=hy+b*.032
  head.rotation.set(.032*sin(t*.86),.22+.087*sin(t*.763),.021*b-.031)
  const closed=Math.min(1,Math.max(0,(cos((t-2.2)*1.571)-.983)*61))
  eyes.scale.y=1-.949*closed
  wings.forEach((g,i)=>{g.rotation.x=sides[i]*b*.034;g.rotation.z=.033*b})
 }
 pose(0)
 return {root,pose,c}
}
