import {MathUtils} from 'three'
import {Sculpt} from './sculpt.ts'
import {type V,Part,plus,grad} from './mesh.ts'
import {type DNA,random} from './dna.ts'
import type {Style} from './dragon.ts'
const {sin,cos,abs,max}=Math
const clamp=(t:number)=>MathUtils.clamp(t,0,1)

// The long axis runs from muzzle (-X) to tail (+X). Body, limbs and toes are
// all sculpted into the same field. Horns, claws and wings remain articulate.
export function anatomy(d:DNA,p:Part,c:Style,preview:boolean){
 const rnd=random(d.seed),wyrm=d.body===2,wyvern=d.body===1
 const titan=d.build===0,low=d.build===1
 const bulk=(titan?1.19:low?.84:.95)*Math.sqrt(d.size/100)
 const h=(wyvern?1.41:1.025)*(titan?.88:low?.85:1.19)+max(0,bulk-1)*.45
 const hx=wyrm?(low?-1.77:titan?-.96:-1.41):wyvern?(low?-1.98:-1.6):low?-1.78:-1.31
 const hy=(wyrm?(low?2.24:titan?2.39:3.27):h+(low?.558:titan?.944:1.62))+.14*rnd()
 const headSize=(wyrm?.82:wyvern?.813:.914)*(titan?1.15:low?.9:.98)
 const spine:V[]=wyrm?[
   [hx,hy,0],[hx+.58,hy-.262,-.167],[-.448,hy*.66,-.38],[-.886,hy*.4,-.149],
   [-.904,.55,.35],[-.18,.434,.99],[.93,.384,1.013],[1.932,.361,.42],
   [2.16,.462,-.532],[1.845,.647,-1.16],[1.305,.94,-1.367],[1.121,1.423,-1.324],[1.654,1.93,-1.096],[2.48,2.11,-.719],[2.858,2.581,-.422]
 ]:[
   [hx,hy,0],[hx+.228,hy-.267,0],[-.849,h+(low?.17:.446),0],[-.544,h+.072,0],[.11,h-.078,0],[.784,h-.052,0],
   [1.413,h*.712,-.104],[1.921,h*.416,.061],[2.36,.35,.49],[2.74,.42,.965],[2.992,.792,1.13],[2.975,1.313,1.01]
 ]
 const tailLength=.885+rnd()*.21
 const reach=(low?1.28:titan?.81:1.04)*(.91+rnd()*.18)
 for(let i=wyrm?9:6;i<spine.length;i++){
   const o=spine[i]
   o[0]=1+(o[0]-1)*tailLength
   if(wyrm)o[1]=.6+(o[1]-.6)*(low?.68:titan?.83:1.06)
   else o[1]*=reach
 }
 const radii=(wyrm?[.286,.381,.421,.489,.503,.416,.369,.33,.295,.273,.233,.21,.186,.154,.105]:
  [.344,.383,.491,.669,.605,.518,.353,.269,.211,.177,.141,.084]).map((r,i)=>r*(1+(bulk-1)*(i<6?.91:.41))*(wyvern?.87:1))
 const field=new Sculpt([-2.89,-.7,-2.12],[3.74,4.04,2.04],preview?.073:.044)
 field.stroke(spine,radii,.076)
 const {ink,dark,skin,light,belly,accent,gold}=c
 if(!wyrm){
  field.oval([-.365,h+.068,0],[.825*bulk,.714*bulk,.664*bulk],.273)
  field.oval([.649,h,0],[.686*bulk,.56*bulk,.57*bulk],.24)
  for(const s of [-1,1])for(const back of wyvern?[true]:[false,true]){
   const x=back?(wyvern?.34:.76):-.743,z=(back?.458:.493)*bulk
   const w=(wyvern?.414:back?.408:.313)*Math.sqrt(bulk)
   const lead=(s===1?1:-1)*(low?.229:.095)*(back?-1:1)
   const A=(dx:number,y:number,dz:number):V=>[x+dx,y,s*(z+dz)]
   const hip=A(back?.063:.062,h*.966,0)
   const knee=A(back?-.244:.123,h*.65,.097)
   const heel=A((back?.152:-.053)+lead,.321,.137)
   const paw=A((back?-.049:-.239)+lead,.191,.177)
   field.oval(hip,[w*1.19,w*1.084,w*1.053],.204)
   field.stroke([hip,knee,heel,paw],[w*.936,w*(back?.851:.776),w*.443,.194],.092)
   field.oval(paw,[.257,.144,.24],.09)
   for(let j=-1;j<=1;j++){
    const toe=plus(paw,[-.163+.042*abs(j),-.048,.165*j])
    field.oval(toe,[.191,.131,.113],.055)
    p.tube([toe,plus(toe,[-.16,-.022,.014*j]),plus(toe,[-(wyvern?.334:.266),-.13,.046*j])],[.059,.071,.001],[dark,gold,belly],.76,[0,0,1],'gold',10)
   }
   // Layered shoulder scales follow the curve of the shoulder muscle.
   for(let i=0;i<4;i++){
    const a=A(-.193+.116*i,h*.97+.061*sin(i*.95),w*.76)
    p.blade(a,plus(a,[.205,.252-.033*i,s*w*.41]),.107,[dark,skin,i===0?gold:light],[0,0,s],[0,.016,s*.046],.44)
   }
  }
 }
 const frequency=wyrm?5.5:6.9
 field.bake(p,(x,y,z,nx,ny,nz)=>{
   const front=clamp((-x-.34)*1.4)
   const tummy=clamp(.5+(.87*ny+.69*nx*front)*.52)
   const wave=wyrm?y*6.17+x*2.314+z*.718:x*frequency-y*1.932+z*.24
   const stripe=sin(wave+1.2*ny+.32*sin(y*7.23))
   const flank=clamp(1-abs(ny)*1.16)
   const base=grad([belly,light,skin,dark],tummy)
   const hatching=clamp(1.04-ny*1.26)
   const pale=clamp((.34-tummy)*6)
   if(d.pattern===0){
     const spot=sin(1.19*wave+2.32*ny)*cos(1.6*wave+7.9*y+2*nz)
     base.lerp(cos(wave)>.18?accent:belly,clamp((spot-.685)*4.6)*flank)
   }else if(d.pattern===1)base.lerp(ink,clamp((stripe+ny*.54-.467)*3.96)*(1-pale))
   else if(d.pattern===2){
     base.lerp(ink,.69*(1-pale))
     base.lerp(light,clamp((sin(wave*1.7+7*ny)*cos(15*z+8*y)-.749)*4))
   }else base.lerp(gold,clamp((cos(wave*1.5+abs(ny)*3.69)-.81)*5)*flank)
   base.lerp(belly,pale*.88)
   const rings=clamp((cos(wave*2.93)-.71)*3.4)
   base.multiplyScalar(1-rings*pale*.32)
   if(!wyrm)base.lerp(ink,.86*clamp((.54-y)*2.27)*clamp((1.43-x)*3.8))
   return base.multiplyScalar((.67+.33*clamp(y*2.3))*(1-.098*hatching))
 })
 const socket:V=wyrm?[spine[2][0],spine[2][1],radii[2]*.5]:[-.441,h+.361*bulk,.312*bulk]
 return {spine,radii,hx,hy,headSize,socket}
}

export function skull(p:Part,d:DNA,c:Style,nose:number,preview:boolean){
 const f=new Sculpt([-2.1,-1.08,-1.197],[1.172,1.095,1.197],preview?.056:.032)
 f.oval([0,0,0],[.914,.834,.919],.13)
 for(const side of [-1,1])f.oval([-.253,-.215,side*.606],[.449,.345,.316],.16)
 const hasSnout=d.face===0||d.face===3
 if(hasSnout)f.oval([-nose*.79,-.176,0],[nose*.635,.327,.66],.149)
 f.bake(p,(x,y,z,nx,ny,nz)=>{
  const t=clamp((y+.631)*.71)
  const core=grad([c.belly,c.skin,c.skin,c.light],t)
  if(hasSnout)core.lerp(c.light,clamp((-x-.83)*1.846)*.63)
  const m=abs(z)-.248+.186*cos(x*7+y*6)
  if(d.pattern===1||d.face===2)core.lerp(c.ink,clamp((sin(m*15+x*4)-.47)*2)*clamp(y*3.22)*.82)
  if(d.pattern===3||d.element===2)core.lerp(c.belly,clamp((.32-abs(z)-y*.22)*9)*clamp((y+.33)*3))
  return core.multiplyScalar(.956+ny*.104)
 })
}
