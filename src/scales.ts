import * as T from 'three'

// Finishes for the sculpted adults. Scale shapes are real geometry, so these
// shaders only add what is smaller than a plate: pores, wear and wet sheen.
// Noise is read from a small block of random numbers that repeats after `block` cells,
// which is far cheaper than working out eight of them for every sample.
const block = 64
let grains: T.Data3DTexture | undefined
function grainBlock() {
  if (grains) return grains
  const data = Uint16Array.from({ length: block ** 3 }, (_, i) => {
    // Neighbors in all three directions have to be unrelated, so mix every bit.
    let h = Math.imul(i + 1, 0x9e3779b1)
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
    return T.DataUtils.toHalfFloat(((h ^ (h >>> 16)) >>> 0) / 2 ** 32)
  })
  grains = new T.Data3DTexture(data, block, block, block)
  grains.format = T.RedFormat
  grains.type = T.HalfFloatType
  grains.wrapS = grains.wrapT = grains.wrapR = T.RepeatWrapping
  grains.minFilter = grains.magFilter = T.LinearFilter
  grains.needsUpdate = true
  return grains
}
// Every shader that includes `noise` needs this.
const grainy = (shader: { uniforms: Record<string, T.IUniform> }) => {
  shader.uniforms.grains = { value: grainBlock() }
  shader.uniforms.afar = afar
}
// Shades the live view as if it were this many times farther away. Whatever would be too
// small to see from there is never worked out. One is the full look, and everything but the
// live view draws with that.
export const afar = { value: 1 }
const noise = `
  uniform highp sampler3D grains;
  uniform float afar;
  // One random number for a whole cell.
  float h31(vec3 p){return texelFetch(grains,ivec3(floor(p))&${block - 1},0).r;}
  float n3(vec3 p){
    vec3 i=floor(p),f=fract(p);
    return texture(grains,(i+f*f*(3.-2.*f)+.5)/${block}.).r;
  }
  // Small scales as cells. Returns the groove, a random value for the cell and
  // the slope of the raised edge, which needs no screen-space derivatives.
  float grain(vec3 p,float lo,float hi,out float id,out vec3 slope){
    vec3 i=floor(p-.5),da=vec3(0.),db=vec3(0.);
    float a=9.,b=9.;id=0.;
    for(int k=0;k<8;k++){
      vec3 c=i+vec3(float(k&1),float((k>>1)&1),float(k>>2));
      float r=h31(c);
      vec3 o=p-(c+.5+(vec3(r,fract(r*57.3),fract(r*113.7))-.5)*.72);
      float d=dot(o,o);
      if(d<a){b=a;db=da;a=d;da=o;id=r;}else if(d<b){b=d;db=o;}
    }
    a=sqrt(a);b=sqrt(b);
    float t=clamp((b-a-lo)/(hi-lo),0.,1.);
    slope=(db/max(b,.01)-da/max(a,.01))*4.*t*(1.-t)-da*.7;
    return t*t*(3.-2.*t);
  }
`

// How silky a young skin is, from zero to one, and whether it wears a nap, as an offset
// to its uv. It has to be the same for a whole triangle.
export const silken = (much: number, nap = false): [number, number] => [2 * Math.round(8 * much), nap && much > 0 ? 2 : 0]

const stillSkin = `
        vec3 cs;float cid;
        float cell=grain(restP*96.+(broad-.5)*2.,.02,.3,cid,cs);
        float close=1.-smoothstep(.0012,.004,width);
        float mottle=n3(restP*29.)*.55+n3(restP*61.)*.45;
        float fleck=smoothstep(.68,.86,n3(restP*47.+11.));
        float polish=smoothstep(.3,.7,broad*.6+mottle*.4);
        // Pigment pools between the cells and lightens over their crowns.
        float raw=1.-.72*silk;
        diffuseColor.rgb*=mix(1.,(.78+.29*cell)*(.9+.2*cid),close*raw);
        diffuseColor.rgb*=1.+(mottle-.5)*.7*raw;
        diffuseColor.rgb+=sqrt(diffuseColor.rgb)*fleck*.05*raw;
        relief+=mottle*.0045*(1.-.85*silk);
        bump+=cs*close*.2*raw;
        // Settle dark into the creases and lift the worn crowns, relative to
        // the light the sculpt already baked into them.
        float lit=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
        diffuseColor.rgb*=.66+.56*smoothstep(.0,.3,lit);
`
const stillHorn = `
        // Keratin: fine growth fibers under worn, polished patches.
        float fiber=n3(restP*vec3(150.,26.,150.))*.6+n3(restP*vec3(260.,60.,260.))*.4;
        float stain=n3(restP*vec3(19.,8.,19.)+3.);
        float close=1.-smoothstep(.002,.007,width);
        float polish=smoothstep(.3,.7,broad*.7+stain*.3);
        diffuseColor.rgb*=(1.+(fiber-.5)*.5*close)*(.8+.4*stain);
        relief+=fiber*.0016*close;
`

// The `still` finishes are for high fidelity. Its sixteen samples resolve
// detail that would shimmer in motion, under a coat that catches the room.
export function plated(kind: 'crust' | 'slick' | 'claw', still = false) {
  const wet = kind === 'slick',
    claw = kind === 'claw'
  const look = {
    vertexColors: true,
    side: T.DoubleSide,
    roughness: wet ? 0.44 : claw ? 0.6 : 0.66,
    metalness: 0.02,
  }
  const mat = still
    ? new T.MeshPhysicalMaterial({
        ...look,
        clearcoat: wet ? 0.85 : claw ? 0.6 : 0.34,
        clearcoatRoughness: wet ? 0.16 : claw ? 0.27 : 0.36,
      })
    : new T.MeshStandardMaterial(look)
  mat.customProgramCacheKey = () => 'plated-' + kind + (still ? '-still' : '')
  mat.onBeforeCompile = (shader) => {
    grainy(shader)
    shader.vertexShader =
      'varying vec3 restP; varying vec2 fine;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n restP=position;fine=uv;')
    shader.fragmentShader =
      'uniform mat3 normalMatrix; varying vec3 restP; varying vec2 fine;\n' +
      noise +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        // Vertex colors above one carry heat or bioluminescence.
        vec3 heat=max(vColor.rgb-1.,vec3(0.));
        diffuseColor.rgb*=min(vColor.rgb,vec3(1.));
        float width=length(fwidth(restP))${still ? '*.25' : '*afar'};
        bool whole=afar<1.01;
        float focus=1.-smoothstep(.004,.02,width);
        float broad=n3(restP*7.)*.6+n3(restP*17.)*.4;
        float pore=.5;
        if(whole||focus>0.)pore=n3(restP*${claw ? 'vec3(60.,46.,60.)' : '92.'})*.62+n3(restP*188.)*.38;
        // Every whole two of uv.x is an eighth of silk: the soft skin of the very young,
        // see silken(). Two more on uv.y make it velvet.
        float silk=${claw ? '0.' : 'floor(fine.x*.5+.001)*.125'};
        float hide=${claw ? 'fine.x' : 'max(0.,fine.x-16.*silk)'},pick=mod(fine.y+.001,2.),rough=1.-silk;
        float velvet=silk*step(1.9,mod(fine.y+.001,4.)),beaded=silk*step(3.9,fine.y);
        float grime=1.+(broad-.5)*${claw ? '.3' : `mix(.42,${wet ? '.2' : '.1'},silk)`}+(pore-.5)*.4*focus*rough;
        diffuseColor.rgb*=grime;
        vec3 bump=vec3(0.);
        float relief=focus<=0.?0.:(pore*.003+n3(restP*41.)*.004)*focus*${claw ? '.55' : `(1.-${wet ? '.7' : '.95'}*silk)`};
        float slack=1.;
        ${wet ? `if(beaded>.01){
          // Where a lifted arm draws the skin out in one direction, its scales would
          // turn to streaks, so they flatten there.
          vec3 rx=dFdx(restP),ry=dFdy(restP),wx=dFdx(vViewPosition),wy=dFdy(vViewPosition);
          vec4 pull=vec4(length(rx)/max(length(wx),1.e-7),length(ry)/max(length(wy),1.e-7),length(rx+ry)/max(length(wx+wy),1.e-7),length(rx-ry)/max(length(wx-wy),1.e-7));
          slack=smoothstep(.45,.8,min(min(pull.x,pull.y),min(pull.z,pull.w))/max(max(pull.x,pull.y),max(pull.z,pull.w)));
          relief*=slack;
        }` : ''}
        ${claw ? '' : `if(velvet>.01&&width<.016){
          // A nap too short to draw as locks, brushed away from the nose.
          float near=1.-smoothstep(.003,.016,width);
          float nap=n3(restP*vec3(70.,150.,150.))*.6+n3(restP*vec3(150.,260.,260.))*.4;
          diffuseColor.rgb*=1.+velvet*(nap-.5)*.55*near;
          relief+=velvet*nap*.0022*near;
        }`}
        // Hide between the plates: small scales whose size and strength vary
        // over the body. uv.x is the strength, uv.y picks fine or coarse grain.
        float near=1.-smoothstep(.006,.022,width),mid=1.-smoothstep(.014,.05,width);
        if(hide>.01&&!whole&&mid<=0.)diffuseColor.rgb*=mix(1.,1.04,hide);
        else if(hide>.01){
          vec3 q=restP+(vec3(n3(restP*9.),n3(restP*9.+7.),n3(restP*9.+15.))-.5)*.07;
          vec3 ss=vec3(0.),sl;float is=.5,il,gs=1.;
          if(whole||near>0.)gs=grain(q*44.,.03,.34,is,ss);
          float gl=grain(q*25.,.02,.28,il,sl);
          float g=mix(mix(1.,gs,near),mix(1.,gl*mix(1.,.8+.2*gs,near),mid),pick);
          diffuseColor.rgb*=mix(1.,(.62+.42*g)*(.88+.24*mix(is,il,pick)),hide);
          bump=hide*(ss*near*mix(.3,.08,pick)+sl*mid*.36*pick);
        }
        ${wet ? `if(silk-velvet>.01&&width<.018){
          // A wet young skin is finely pebbled, but not on the pale belly.
          float pid;vec3 ps;
          float bead=grain(restP*82.+(broad-.5)*1.5,.0,.45,pid,ps);
          float seen=slack*silk*(1.-smoothstep(.005,.017,width))*smoothstep(.0,.16,diffuseColor.b-diffuseColor.r);
          diffuseColor.rgb*=1.+seen*((bead-.7)*.13+(pid-.5)*.09);
          bump+=ps*seen*.12;
          if(beaded>.01){
            // Uneven little scales, thickest where the light falls: over brow, shoulders and back.
            float tid;vec3 ts;
            float tile=grain(restP*44.+(broad-.5)*2.2,.03,.36,tid,ts);
            float thick=slack*beaded*(1.-smoothstep(.006,.018,width))*smoothstep(.03,.14,diffuseColor.b-diffuseColor.r)*(.35+.65*smoothstep(.38,.62,broad));
            diffuseColor.rgb*=1.+thick*((tile-.75)*.2+(tid-.5)*.1);
            bump+=ts*thick*.22;
          }
        }` : ''}
        ${still ? (claw ? stillHorn : stillSkin) : ''}
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        vec3 du=dFdx(-vViewPosition),dv=dFdy(-vViewPosition);
        vec3 ca=cross(dv,normal),cb=cross(normal,du);
        float area=dot(du,ca);
        vec3 slope=ca*dFdx(relief)+cb*dFdy(relief);
        slope*=sign(area)/max(abs(area),1.e-7)*smoothstep(.04,.42,abs(dot(normal,normalize(vViewPosition))));
        normal=normalize(normal-slope/max(1.,length(slope)*1.2));
        // Keep bumps on the horizon from flipping away and catching stray light.
        vec3 eyeward=normalize(vViewPosition);
        normal=normalize(normal+eyeward*max(0.,.12-dot(normal,eyeward)));
        if(${still ? 'dot(bump,bump)>1.e-8' : wet ? 'dot(bump,bump)>1.e-9' : 'hide>.01'}){
          vec3 tilt=normalMatrix*bump;
          tilt*=length(bump)/max(length(tilt),1.e-5);
          tilt-=normal*dot(normal,tilt);
          normal=normalize(normal-tilt*smoothstep(.0,.3,dot(normal,eyeward)));
        }
        float tone=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
        // Creases stay matte, or warm key light would muddy them.
        roughnessFactor=clamp(roughnessFactor+.45*(1.-smoothstep(.0,.16,tone))+((broad-.5)*.3+(pore-.5)*.22)*rough+silk*${wet ? '.03' : '.12'}+velvet*.2,.42,1.);
        float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.5);
        totalEmissiveRadiance+=heat+sqrt(diffuseColor.rgb)*rim*${wet ? 'vec3(.05,.085,.11)' : 'vec3(.06,.04,.03)'};
        // Light soaks into young skin and softens the edge of every shadow.
        ${claw ? `if(fine.y>5.9){
          // Brushed metal, which mirrors the same room in its own color.
          vec3 room=reflect(-eyeward,normal);
          float shine=smoothstep(.1,.42,room.y)*(1.-smoothstep(.5,.95,room.y))+.6*smoothstep(.74,.97,room.x*.5+room.z*.75+.12);
          float brush=n3(restP*vec3(24.,210.,24.))-.5;
          vec3 sheen=mix(diffuseColor.rgb,vec3(1.),.22);
          roughnessFactor=.36+.16*brush;metalnessFactor=.5;
          diffuseColor.rgb*=1.+.16*brush*focus;
          totalEmissiveRadiance+=heat*.6+diffuseColor.rgb*(.1+.5*shine)+sheen*shine*(.15+.1*brush);
        }else if(fine.y>3.9){
          // Polished metal, for crowns: it mirrors a bright room above and a warm floor.
          vec3 room=reflect(-eyeward,normal);
          float shine=smoothstep(.15,.45,room.y)*(1.-smoothstep(.55,.95,room.y))+.7*smoothstep(.8,.97,room.x*.5+room.z*.75+.12);
          roughnessFactor=.3;metalnessFactor=.45;
          totalEmissiveRadiance+=diffuseColor.rgb*(.12+.75*shine)+vec3(1.,.86,.55)*.16*shine;
        }` : ''}
        #if NUM_DIR_LIGHTS > 0
        if(silk>.01) for(int i=0;i<NUM_DIR_LIGHTS;i++){
          float nl=dot(normal,directionalLights[i].direction);
          totalEmissiveRadiance+=directionalLights[i].color*diffuseColor.rgb*silk*.085*max(0.,1.-abs(nl-.05)*1.7);
        }
        #endif
        totalEmissiveRadiance+=diffuseColor.rgb*velvet*rim*.5;
      `,
        )
    // The head of a hatchling hangs right over its belly. On soft skin its shadow is
    // wide and faint, or its edge would look like a crease.
    if (!claw)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_begin>',
        T.ShaderChunk.lights_fragment_begin.replace(
          /(directionalLightShadow\.shadowIntensity)(, directionalLightShadow\.shadowBias, )(directionalLightShadow\.shadowRadius)/,
          '$1*(1.-.88*(silk-velvet))$2$3*(1.+2.*(silk-velvet))',
        ),
      )
    if (still)
      shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <lights_physical_fragment>',
        `
        #include <lights_physical_fragment>
        // The coat wears off in the creases and over broad patches.
        material.clearcoat*=smoothstep(.02,.2,tone)*(.45+.55*polish);
      `,
      )
      // Bend the coat with the scales, so each one catches its own highlight.
      .replace(
        '#include <clearcoat_normal_fragment_maps>',
        'clearcoatNormal=normalize(mix(clearcoatNormal,normal,.7));',
      )
  }
  return mat
}

// Taut skin between the wing fingers. Veins branch outward from each seam and
// light passes through where the web is thinnest.
export function sail(still = false) {
  const look = { vertexColors: true, side: T.DoubleSide, roughness: 0.55 }
  const mat = still
    ? new T.MeshPhysicalMaterial({ ...look, clearcoat: 0.3, clearcoatRoughness: 0.38 })
    : new T.MeshStandardMaterial(look)
  mat.customProgramCacheKey = () => (still ? 'sail-still' : 'sail')
  mat.onBeforeCompile = (shader) => {
    grainy(shader)
    shader.vertexShader =
      'varying vec2 web; varying vec3 restP;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n web=uv;restP=position;',
      )
    shader.fragmentShader =
      'varying vec2 web; varying vec3 restP;\n' +
      noise +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        vec3 heat=max(vColor.rgb-1.,vec3(0.));
        diffuseColor.rgb*=min(vColor.rgb,vec3(1.));
        float seam=min(fract(web.x),1.-fract(web.x));
        float bend=(n3(restP*3.)-.5)*.5+(n3(restP*9.)-.5)*.16;
        vec3 run=vec3(fract(web.x)*4.6+bend*2.2,web.y*2.1-abs(fract(web.x)-.5)*1.6,floor(web.x)*7.+.5);
        float veinA=abs(n3(run)-.5),veinB=abs(n3(run*vec3(3.1,2.4,1.)+vec3(5.3,2.7,4.))-.5);
        float vein=(1.-smoothstep(.0,.055,veinA))*.6+(1.-smoothstep(.0,.09,veinB))*.3;
        float cloud=n3(restP*2.6+4.);
        float thin=smoothstep(.0,.3,seam)*(1.-.55*vein);
        diffuseColor.rgb*=.72+.5*cloud+.16*(n3(restP*60.)-.5);
        // Warm webs carry dark veins, cool ones pale veins.
        diffuseColor.rgb*=1.+vein*mix(-.34,.6,step(vColor.r,vColor.b));
        float relief=n3(restP*vec3(16.))*.012;
        ${
          still
            ? `
        // Capillaries between the veins, and taut wrinkles fanning from the seams.
        float hairline=abs(n3(vec3(restP.xy*13.+restP.z*9.,web.y*7.)+bend*3.)-.5);
        float capillary=(1.-smoothstep(.0,.07,hairline))*thin;
        float wrinkle=n3(vec3(fract(web.x)*15.+bend*9.,web.y*5.,floor(web.x)*5.));
        diffuseColor.rgb*=(1.+capillary*mix(-.26,.2,step(vColor.r,vColor.b)))*(.95+.1*wrinkle);
        thin*=1.-.4*capillary;
        relief+=wrinkle*.008+vein*.007+capillary*.003;
        `
            : ''
        }
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        vec3 du=dFdx(-vViewPosition),dv=dFdy(-vViewPosition);
        vec3 ca=cross(dv,normal),cb=cross(normal,du);
        float area=dot(du,ca);
        vec3 slope=ca*dFdx(relief)+cb*dFdy(relief);
        slope*=sign(area)/max(abs(area),1.e-7)*smoothstep(.04,.42,abs(dot(normal,normalize(vViewPosition))));
        normal=normalize(normal-slope/max(1.,length(slope)*1.2));
        // Keep bumps on the horizon from flipping away and catching stray light.
        vec3 eyeward=normalize(vViewPosition);
        normal=normalize(normal+eyeward*max(0.,.12-dot(normal,eyeward)));
        vec3 through=vec3(0.);
        #if NUM_DIR_LIGHTS > 0
        for(int i=0;i<NUM_DIR_LIGHTS;i++)
          through+=directionalLights[i].color*max(0.,-dot(normal,directionalLights[i].direction));
        #endif
        totalEmissiveRadiance+=heat*thin*(.45+cloud)+diffuseColor.rgb*through*(.1+.34*thin);
      `,
        )
  }
  return mat
}

// Water thrown from a tail: clear in the middle, bright at every edge.
export function water() {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    roughness: 0.16,
  })
  mat.customProgramCacheKey = () => 'water'
  mat.onBeforeCompile = (shader) => {
    grainy(shader)
    shader.vertexShader =
      'varying vec3 restP;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n restP=position;')
    shader.fragmentShader =
      'varying vec3 restP;\n' +
      noise +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        vec3 swirl=vec3(n3(restP*7.),n3(restP*7.+13.),n3(restP*7.+29.))-.5;
        normal=normalize(normal+swirl*.9);
        float rim=1.-abs(dot(normal,normalize(vViewPosition)));
        float strand=1.-smoothstep(.0,.12,abs(n3(restP*vec3(9.,5.,9.))-.5));
        diffuseColor.rgb*=.55+.4*rim+.75*strand;
        diffuseColor.a=clamp(.2+.75*pow(rim,1.6)+.36*strand,0.,.94);
        totalEmissiveRadiance+=diffuseColor.rgb*(.12+.2*strand*rim);
      `,
        )
  }
  return mat
}

// Feathers, leaves and tufts of fur. uv.x runs across the vane from -1 to 1
// plus four times a seed, uv.y along it plus twice the kind: 0 feather, 1 leaf,
// 2 fur, 3 the down of a pup, where one strip carries a whole lock of fine hairs.
export function plume(still = false) {
  const look = { vertexColors: true, side: T.DoubleSide, roughness: 0.92 }
  const mat = still
    ? new T.MeshPhysicalMaterial({ ...look, roughness: 0.72, sheen: 0.24, sheenColor: 0xffeddb, sheenRoughness: 0.5 })
    : new T.MeshStandardMaterial(look)
  mat.customProgramCacheKey = () => (still ? 'adult-plume-still' : 'adult-plume')
  mat.onBeforeCompile = (shader) => {
    grainy(shader)
    shader.vertexShader =
      'varying vec2 vane; varying vec3 restP;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vane=uv;restP=position;')
    shader.fragmentShader =
      'varying vec2 vane; varying vec3 restP;\n' +
      noise +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        vec3 heat=max(vColor.rgb-1.,vec3(0.));
        diffuseColor.rgb*=min(vColor.rgb,vec3(1.));
        float seed=floor((vane.x+2.)*.25),x=vane.x-seed*4.;
        float kind=floor(vane.y*.5+.0001),y=vane.y-kind*2.,ax=abs(x);
        float slope=0.;
        if(kind<.5){
          float barb=(y-ax*.15)*30.;
          float id=floor(barb*.34+seed*3.7+step(0.,x)*11.);
          float gap=h31(vec3(id,seed,7.));
          // Barbs part near the rim, as on a worn feather.
          float along=fract(barb*.34+seed*3.7+step(0.,x)*11.);
          if(gap>.74&&ax>.5+.4*fract(gap*17.)&&abs(along-.5)<.5*(ax-.4))discard;
          float near=1.-smoothstep(.07,.26,fwidth(barb)${still ? '*.25' : ''});
          float line=sin(barb*12.566);
          diffuseColor.rgb*=1.+.2*line*near+(h31(vec3(id,seed,2.))-.5)*.2;
          slope=cos(barb*12.566)*.32*near;
          float shaft=1.-smoothstep(.025,.075,ax);
          diffuseColor.rgb=mix(diffuseColor.rgb,sqrt(diffuseColor.rgb)*.72,shaft*.6*(1.-y));
          diffuseColor.rgb*=1.-.26*(1.-smoothstep(.06,.24,ax))*(1.-shaft);
          ${still ? `diffuseColor.rgb*=(.74+.5*n3(vec3(barb*2.6,ax*3.,seed)))*(.8+.34*y);` : ''}
        }else if(kind<1.5){
          float rib=(y-ax*.3)*8.;
          float vein=1.-smoothstep(.0,.13,abs(fract(rib)-.5)*(1.+ax));
          float mid=1.-smoothstep(.02,.08,ax);
          float net=1.-smoothstep(.0,.07,abs(n3(vec3(x*6.,y*16.,seed))-.5));
          diffuseColor.rgb*=.94-.12*vein*(1.-ax)+.1*n3(restP*40.)-.08*net;
          diffuseColor.rgb=mix(diffuseColor.rgb,sqrt(diffuseColor.rgb)*.7,mid*.55+.16*vein*(1.-ax));
          slope=(fract(rib)-.5)*.5;
        }else if(kind>2.5){
          // As many hairs as there is room to draw. From afar a lock is one soft wisp.
          float room=1./max(fwidth(vane.x)${still ? '*.4' : ''},1.e-4);
          float n=room>21.?13.:room>11.?9.:room>5.5?5.:room>2.7?3.:1.;
          float u=(x*.5+.5)*n+(n>1.?.7*(n3(vec3(x*2.+seed*3.,y*2.2,seed+n))-.5):0.);
          float id=clamp(floor(u),0.,n-1.),off=abs(u-id-.5);
          float own=h31(vec3(id+1.,seed+3.,n));
          // The ones in the middle are longest, so the lock ends in a soft point.
          float tall=(n>1.?.5+.5*own:1.)*(1.-.42*pow(abs((id+.5)/n*2.-1.),1.5));
          float thin=.56*(1.-pow(clamp((y-.22*tall)/(tall*.78),0.,1.),n<4.?1.05:1.6));
          // Roots thin out as well, or each lock would start with an edge.
          if(y>tall||off>thin*smoothstep(-.05,.3,y+.12*own-.04))discard;
          float round1=1.-off/max(thin,.05);
          diffuseColor.rgb*=(.8+.34*own)*(.8+.27*round1);
        }else{
          float strand=n3(vec3(x*9.+seed*5.,y*2.4,seed));
          diffuseColor.rgb*=.66+.68*strand;
          slope=(strand-.5)*1.1;
          ${
            still
              ? `
          float hair=n3(vec3(x*31.+seed*5.,y*3.1,seed+4.));
          diffuseColor.rgb*=.68+.64*hair;
          slope+=(hair-.5)*1.4;`
              : ''
          }
          if(y>.55&&n3(vec3(x*7.+seed,seed,3.))>1.45-y)discard;
        }
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        // Down is lit like the round body it covers, whichever side of a strip shows.
        if(kind>2.5)normal*=faceDirection;
        vec3 across=normalize(cross(normal,normalize(dFdx(-vViewPosition)*dFdy(vane.x)-dFdy(-vViewPosition)*dFdx(vane.x)+1.e-7)));
        normal=normalize(normal+across*slope*.5);
        vec3 eyeward=normalize(vViewPosition);
        normal=normalize(normal+eyeward*max(0.,.12-dot(normal,eyeward)));
        vec3 through=vec3(0.);
        #if NUM_DIR_LIGHTS > 0
        for(int i=0;i<NUM_DIR_LIGHTS;i++)
          through+=directionalLights[i].color*max(0.,-dot(normal,directionalLights[i].direction));
        #endif
        float rim=pow(1.-clamp(dot(normal,eyeward),0.,1.),3.);
        totalEmissiveRadiance+=heat+diffuseColor.rgb*through*(kind<1.5&&kind>.5?.3:.13)+sqrt(diffuseColor.rgb)*rim*.05;
        // Fine tips glow where the light comes through them.
        if(kind>2.5)totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.72)*y*y*(.1+.75*rim);
        #if NUM_DIR_LIGHTS > 0
        if(kind>2.5){
          // Hair shines in a band across its length, after Kajiya and Kay.
          vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
          vec3 strand=px*dFdy(vane.x)-py*dFdx(vane.x);
          strand/=max(length(strand),1.e-7);
          for(int i=0;i<NUM_DIR_LIGHTS;i++){
            vec3 l=directionalLights[i].direction;
            float th=dot(strand,normalize(l+eyeward));
            float facing=smoothstep(-.1,.5,dot(normal,l));
            totalEmissiveRadiance+=directionalLights[i].color*sqrt(diffuseColor.rgb)*facing*pow(max(0.,1.-th*th),24.)*.022*smoothstep(.15,.8,y);
          }
        }
        #endif
      `,
        )
    // Shadows between the locks of down are wide and faint, or they would look like dirt.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_begin>',
      T.ShaderChunk.lights_fragment_begin.replace(
        /(directionalLightShadow\.shadowIntensity)(, directionalLightShadow\.shadowBias, )(directionalLightShadow\.shadowRadius)/,
        '$1*(kind>2.5?.32:1.)$2$3*(kind>2.5?2.5:1.)',
      ),
    )
    if (still)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_physical_fragment>',
        '#include <lights_physical_fragment>\n material.sheenColor*=diffuseColor.rgb;',
      )
  }
  return mat
}

// Cut crystal: hard facets over a lit core.
export function gem(still = false) {
  const look = { vertexColors: true, flatShading: true, roughness: 0.16, metalness: 0.05 }
  const mat = still
    ? new T.MeshPhysicalMaterial({ ...look, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.7 })
    : new T.MeshStandardMaterial(look)
  mat.customProgramCacheKey = () => (still ? 'gem-still' : 'gem')
  mat.onBeforeCompile = (shader) => {
    grainy(shader)
    shader.vertexShader =
      'varying vec3 restP;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n restP=position;')
    shader.fragmentShader =
      'varying vec3 restP;\n' +
      noise +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
        #include <normal_fragment_maps>
        float facing=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
        float vein=1.-smoothstep(.0,.05,abs(n3(restP*vec3(8.,3.,8.))-.5));
        float cloud=n3(restP*6.);
        diffuseColor.rgb*=.5+.5*facing+.3*cloud;
        totalEmissiveRadiance+=diffuseColor.rgb*(.12+.5*pow(1.-facing,1.5)+.22*vein+.2*cloud);
      `,
      )
  }
  return mat
}

// Tongues of fire. uv.y climbs from the root to the tip and the clock moves
// them. At time zero the shape is always the same.
export function flame() {
  const clock = { value: 0 }
  const mat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false })
  mat.userData.clock = clock
  mat.customProgramCacheKey = () => 'flame'
  mat.onBeforeCompile = (shader) => {
    grainy(shader)
    shader.uniforms.clock = clock
    shader.vertexShader =
      'uniform float clock; varying vec2 climb; varying vec3 restP,eyeN,eyeP;\n' +
      shader.vertexShader
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        climb=uv;restP=position;
        float lick=uv.y*uv.y*.16;
        transformed.x+=lick*(sin(clock*5.1+position.y*5.+position.z*7.)-sin(position.y*5.+position.z*7.));
        transformed.z+=lick*(sin(clock*4.3+position.y*6.+position.x*6.)-sin(position.y*6.+position.x*6.));`,
        )
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n eyeN=normalMatrix*normal;eyeP=mvPosition.xyz;',
        )
    shader.fragmentShader =
      'uniform float clock; varying vec2 climb; varying vec3 restP,eyeN,eyeP;\n' +
      noise +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        float facing=abs(dot(normalize(eyeN),normalize(eyeP)));
        float wisp=n3(restP*vec3(7.,3.4,7.)-vec3(0.,clock*2.2,0.));
        float body=smoothstep(.08,.7,facing+.3*(wisp-.5));
        // Bright inside, deep at the rim, in threads that rise and tear off near the top.
        float thread=n3(restP*vec3(15.,5.,15.)-vec3(0.,clock*3.4,0.))*.6+wisp*.4;
        float heat=clamp(body*1.15-climb.y*.72+(thread-.5)*1.1,0.,1.);
        vec3 deep=vColor.rgb*vColor.rgb*vec3(.95,.5,.55)+vColor.rgb*vec3(.12,.04,.05);
        vec3 core=mix(vColor.rgb,min(sqrt(vColor.rgb)*1.12+vec3(.12,.08,.02),vec3(1.12)),smoothstep(.45,.95,heat));
        diffuseColor.rgb=mix(deep,core,smoothstep(.02,.5,heat));
        float torn=smoothstep(-.16,.1,thread-.92*smoothstep(.45,1.05,climb.y)+.22*body);
        diffuseColor.a=clamp(body*(1.35-.4*climb.y)*(.72+.6*wisp),0.,.98)*torn;
      `,
      )
  }
  return mat
}

// Insect wings: a clear film over dark veins, turning color with the view.
export function gauze() {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    roughness: 0.22,
  })
  mat.customProgramCacheKey = () => 'gauze'
  mat.onBeforeCompile = (shader) => {
    grainy(shader)
    shader.vertexShader =
      'varying vec2 film; varying vec3 restP;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n film=uv;restP=position;')
    shader.fragmentShader =
      'varying vec2 film; varying vec3 restP;\n' +
      noise +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
        #include <normal_fragment_maps>
        float facing=abs(dot(normal,normalize(vViewPosition)));
        // Long veins fan out from the root, joined by irregular cross veins.
        float wander=.5*n3(vec3(film.x*5.,film.y*9.,3.));
        float lane=film.x*6.+.5*sin(film.y*4.)+wander*1.3;
        float longv=1.-smoothstep(.02,.02+.05*(1.4-film.y),abs(fract(lane)-.5)*.9);
        float rung=film.y*(9.+9.*h31(vec3(floor(lane+.5),1.,2.)))+h31(vec3(floor(lane+.5),4.,2.))*3.+wander*2.2;
        float crossv=1.-smoothstep(.0,.07,abs(fract(rung)-.5));
        float rim=1.-smoothstep(.0,.035,min(min(film.x,1.-film.x)*1.4,1.-film.y));
        // A dark cell near the tip, and a dusky band behind it.
        float cellmark=smoothstep(.1,.05,length(vec2((film.y-.84)*1.1,(film.x-.1)*.42)));
        float dusk=.4*smoothstep(.1,.0,abs(film.y+.08*sin(film.x*9.)-.7))*smoothstep(1.,.3,film.x);
        float vein=clamp(longv+.45*crossv+rim*1.3+cellmark,0.,1.);
        vec3 tint=.5+.5*cos(6.283*(facing*1.1+film.y*.7+vec3(.0,.33,.62)));
        vec3 base=diffuseColor.rgb;
        diffuseColor.rgb=mix(mix(base*.62+tint*.42,base*.4,dusk),base*.17,vein);
        diffuseColor.a=mix(.5+.3*(1.-facing)+.3*dusk,.96,vein);
        totalEmissiveRadiance+=(base*.08+tint*tint*.16)*(1.-vein);
      `,
      )
  }
  return mat
}

// Reads the extra numbers of a painted sheet. `cell` counts veins across it and runs from
// zero at the root to one at the hem, `ink` is its second color.
const sheeted = (shader: { vertexShader: string }) =>
  (shader.vertexShader =
    'attribute vec3 dye; attribute vec2 mark; varying vec2 cell,spot; varying vec3 ink,restP;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n cell=uv;ink=dye;spot=mark;restP=position;'))
const painted = 'varying vec2 cell,spot; varying vec3 ink,restP;\n'
const lit = `
        vec3 through=vec3(0.);
        #if NUM_DIR_LIGHTS > 0
        for(int i=0;i<NUM_DIR_LIGHTS;i++)
          through+=directionalLights[i].color*max(0.,-dot(normal,directionalLights[i].direction));
        #endif
`

// The powdery wing of a moth, painted pixel by pixel: veins, zigzag bands, a dark hem with
// pale crescents and an eye. `mark` is the way from the middle of that eye, whose radius is one.
export function dust(still = false) {
  const look = { vertexColors: true, side: T.DoubleSide, roughness: 0.8 }
  const mat = still
    ? new T.MeshPhysicalMaterial({ ...look, sheen: 0.4, sheenColor: 0xfff0e0, sheenRoughness: 0.42 })
    : new T.MeshStandardMaterial(look)
  mat.customProgramCacheKey = () => (still ? 'dust-still' : 'dust')
  mat.onBeforeCompile = (shader) => {
    grainy(shader)
    sheeted(shader)
    shader.fragmentShader =
      painted +
      noise +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        vec3 ground=min(vColor.rgb,vec3(1.)),dark=ground*vec3(.1,.075,.09)+.004,pale=mix(sqrt(ground),vec3(1.,.96,.88),.6);
        float s=cell.y,lane=fract(cell.x),seam=min(lane,1.-lane),own=h31(vec3(floor(cell.x),3.,9.));
        float cloud=n3(restP*2.4),px=max(fwidth(cell.x),1.e-4),py=max(fwidth(s),1.e-4);
        // Scales lie in rows like shingles, and catch the light one by one.
        float width=length(fwidth(restP))${still ? '*.3' : '*afar'},near=1.-smoothstep(.004,.022,width);
        float grit=n3(restP*64.)*.45+n3(restP*158.)*.55;
        vec3 c=ground*(.84+.34*cloud);
        // Every band turns at a vein.
        float zig=s+.035*abs(lane-.5)*2.+.07*(cloud-.5);
        float inner=smoothstep(.024+py,.024,abs(zig-.31)),wide=smoothstep(.055,.0,abs(zig-.735)),line=smoothstep(.009+py,.009,abs(zig-.79));
        c=mix(c,dark*2.2,.5*smoothstep(.31,.02,zig));
        c=mix(c,dark,.72*inner);
        c=mix(c,pale,.5*smoothstep(.03+py,.03,abs(zig-.365)));
        c=mix(c,mix(ink,pale,.25),.62*wide);
        c=mix(c,dark,.75*line);
        // The hem, with a crescent in every cell.
        float hem=smoothstep(.862,.862+.02+py,zig-.018*own);
        c=mix(c,dark,.88*hem);
        vec2 bow=vec2((lane-.5)*1.25,(s-.935)*9.5);
        float rim=max(.03,fwidth(bow.y)+fwidth(bow.x));
        float moon=smoothstep(.36+rim,.36,length(bow))*smoothstep(.3,.3+rim,length(bow-vec2(0.,.17)));
        c=mix(c,mix(ink,pale,.55),.95*moon);
        // Veins thin out toward the hem and fork before they reach it.
        float thick=mix(.05,.018,s);
        float vein=smoothstep(thick+px,thick,seam)+smoothstep(.62,.72,s)*(1.-hem)*smoothstep(.016+px,.016,abs(lane-.5-.12*(1.-s)*(own-.5)));
        c=mix(c,dark*1.6,.7*min(1.,vein)*(1.-.5*hem));
        // The eye: a pale and a dark ring around a colored iris, with a light in it.
        float r=length(spot)*(1.+.05*(n3(restP*7.)-.5)),e=max(fwidth(length(spot)),.012);
        if(r<1.4){
          vec3 iris=mix(ink*1.15,pale,smoothstep(.36,.84,r)*.45)*(.8+.4*n3(vec3(atan(spot.y,spot.x)*7.,r*2.,3.)));
          vec3 eye=mix(iris,dark*.6,smoothstep(.44+e,.44,r));
          eye=mix(eye,mix(ink,vec3(.5,.7,1.),.45),.8*smoothstep(.36+e,.36,r)*smoothstep(.2,.2+e*2.,length(spot-vec2(.1,.12))));
          eye=mix(eye,vec3(1.,.98,.94),smoothstep(.1+e,.1,length(spot-vec2(-.17,-.17))));
          eye=mix(eye,dark*.6,smoothstep(.8,.8+e,r));
          eye=mix(eye,pale,smoothstep(1.,1.+e,r));
          c=mix(eye,c,smoothstep(1.12,1.12+e*2.,r));
        }
        c*=mix(1.,.68+.64*grit,.35+.65*near);
        ${still ? 'float shingle=n3(vec3(cell.x*46.,s*190.,1.));c*=.82+.36*shingle;' : ''}
        diffuseColor.rgb=c;
        float relief=vein*.012+grit*.004*near;
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        vec3 du=dFdx(-vViewPosition),dv=dFdy(-vViewPosition);
        vec3 ca=cross(dv,normal),cb=cross(normal,du);
        float area=dot(du,ca);
        vec3 slope=ca*dFdx(relief)+cb*dFdy(relief);
        slope*=sign(area)/max(abs(area),1.e-7);
        vec3 eyeward=normalize(vViewPosition);
        slope*=smoothstep(.04,.42,abs(dot(normal,eyeward)));
        normal=normalize(normal-slope/max(1.,length(slope)*1.4));
        ${lit}
        // The powder turns color toward the edge of what you see.
        float graze=pow(1.-clamp(abs(dot(normal,eyeward)),0.,1.),2.);
        totalEmissiveRadiance+=c*through*.26+mix(ink,vec3(1.),.3)*graze*(.05+.13*grit)+c*.05;
      `,
        )
  }
  return mat
}

// Clear, flowing sheets. mark.y picks the fin of a koi (0) or a piece of night sky (1), and
// mark.x moves its pattern, so every dragon has its own. The clock makes stars twinkle.
export function veil() {
  const clock = { value: 0 }
  const mat = new T.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, roughness: 0.34 })
  mat.userData.clock = clock
  mat.customProgramCacheKey = () => 'veil'
  mat.onBeforeCompile = (shader) => {
    grainy(shader)
    sheeted(shader)
    shader.uniforms.clock = clock
    shader.fragmentShader =
      'uniform float clock;' +
      painted +
      noise +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
        #include <normal_fragment_maps>
        vec3 ground=min(vColor.rgb,vec3(1.)),eyeward=normalize(vViewPosition);
        float s=cell.y,lane=fract(cell.x),px=max(fwidth(cell.x),1.e-4),facing=abs(dot(normal,eyeward));
        ${lit}
        if(spot.y<.5){
          vec3 at=restP+spot.x;
          // Fine rays that split twice on their way to the hem.
          float seam=min(lane,1.-lane),half1=abs(lane-.5),quarter=abs(abs(lane-.5)-.25);
          float ray=smoothstep(.05+px,.045*(1.-.6*s),seam)+.8*smoothstep(.28,.36,s)*smoothstep(.028+px,.026,half1)+.6*smoothstep(.56,.66,s)*smoothstep(.02+px,.018,quarter);
          ray=min(1.,ray);
          // Red on white, with a few drops of ink.
          float wash=n3(at*.95)*.68+n3(at*2.3+9.)*.24+n3(at*7.)*.08;
          float red=smoothstep(.45,.485,wash+.12*(.45-s)),sumi=smoothstep(.655,.69,n3(at*1.35+31.)*.8+n3(at*4.6+5.)*.2);
          vec3 c=mix(ground,ink,red*.95);
          c=mix(c,vec3(.018,.02,.035),sumi*.92);
          // Scales over the fleshy root, rimmed with light.
          vec2 tile=vec2(cell.x*2.,s*30.);
          tile.x+=.5*mod(floor(tile.y),2.);
          vec2 q=fract(tile)-vec2(.5,.0);
          float dome=length(q*vec2(1.,.92)),scaly=1.-smoothstep(.2,.46,s+.1*(wash-.5));
          float edge=smoothstep(.36,.5,dome)*(1.-smoothstep(.5,.62,dome));
          c*=1.+scaly*(.5*edge-.36*smoothstep(.5,.75,dome));
          c=mix(c,vec3(1.),.22*scaly*edge);
          c*=(.8+.42*n3(vec3(cell.x*4.,s*3.,2.)))*(1.-.24*ray*(1.-s));
          c=mix(c,mix(c,vec3(1.),.5),.5*ray*s);
          float frayed=smoothstep(1.02,.985,s+.03*n3(vec3(cell.x*9.,1.,1.)));
          // The hem is dipped in the darker color.
          c=mix(c,ink*.62,.8*smoothstep(.9,.975,s+.05*(wash-.5)));
          diffuseColor.rgb=c;
          diffuseColor.a=clamp(mix(1.,.74,smoothstep(.3,.96,s))+.26*ray+.2*max(red,sumi)+.2*(1.-facing),0.,1.)*(.35+.65*frayed);
          float gloss=pow(1.-facing,2.5);
          totalEmissiveRadiance+=c*through*(.12+.14*s)+mix(c,vec3(1.),.4)*gloss*.1;
        }else{
          // A window on the night: slow clouds of light, near and far stars, a bright hem.
          vec3 at=restP+spot.x;
          float drift=clock*.02;
          float fog=n3(at*1.3+vec3(drift,0.,-drift))*.6+n3(at*3.1+vec3(7.,-drift*2.,2.))*.3+n3(at*8.)*.1;
          float band=smoothstep(.42,.74,fog);
          vec3 c=mix(ground*.55,ink,band*.8);
          c=mix(c,vec3(1.,.93,1.),.55*smoothstep(.68,.86,fog));
          float stars=0.;
          for(int k=0;k<2;k++){
            vec3 p=at*(k==0?5.5:12.)+float(k)*17.,id=floor(p);
            float roll=h31(id),roll2=h31(id+19.);
            vec3 o=fract(p)-.5-(vec3(roll2,fract(roll*71.),fract(roll*133.))-.5)*.5;
            float beat=.62+.38*sin(clock*(1.2+3.*roll2)+roll*40.);
            stars+=step(k==0?.62:.7,roll)*beat*(k==0?1.:.7)*exp(-dot(o,o)*(k==0?150.:110.));
          }
          float seam=min(lane,1.-lane),rib=smoothstep(.05,.0,seam)*(1.-s*.4);
          float hem=smoothstep(.9,1.,s);
          diffuseColor.rgb=c*.4;
          diffuseColor.a=clamp(.9+.1*band-.08*s+.2*hem+.2*rib+stars,0.,.98);
          totalEmissiveRadiance+=c*(.42+.4*band)+mix(ink,vec3(1.),.45)*(.85*hem*hem+.35*rib)+vec3(1.,.96,.9)*stars*1.7+ink*.35*pow(1.-facing,2.);
        }
      `,
      )
  }
  return mat
}
