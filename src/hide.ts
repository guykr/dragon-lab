import * as T from 'three'

// Local-space triplanar scales stay attached when the head turns. The height
// gradient perturbs the lit normal without a UV seam at the throat or hips.
export function scaledHide(nap = false, armor: boolean | 'face' | 'bill' = false, pearl = false) {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: pearl ? 0.399 : nap ? 0.83 : 0.61,
    metalness: 0.034,
  })
  mat.customProgramCacheKey = () =>
    typeof armor === 'string' ? armor : armor ? 'armor' : nap ? 'nap' : pearl ? 'pearl' : 'scales'
  if (nap || armor) mat.side = T.DoubleSide
  const portrait = typeof armor === 'string'
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      (portrait ? 'attribute float pigmentPhase; varying float identity;\n' : '') +
      'varying vec3 skinP; varying vec3 skinN;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n skinP=position;skinN=normal;' +
          (portrait ? 'identity=pigmentPhase;' : ''),
      )
    shader.fragmentShader =
      `
  varying vec3 skinP;
  varying vec3 skinN;
  ${portrait ? 'varying float identity;' : ''}
  // Short directional fibers around the eyes and on the muzzle.
  float hashHair(vec2 p) {
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float hair(vec2 p){
    vec2 q=floor(p), f=smoothstep(vec2(0.),vec2(1.),fract(p));
    return mix(mix(hashHair(q),hashHair(q+vec2(1.,0.)),f.x),
      mix(hashHair(q+vec2(0.,1.)),hashHair(q+vec2(1.)),f.x),f.y)-.5;
  }
  // Rounded, interlocking facial scales. The difference between the two
  // closest growth centers places the crease at the edge of each plate.
  vec2 plates(vec2 p){
    vec2 cell=floor(p),f=fract(p);
    float near1=4.,near2=4.,tint=0.;
    vec2 center=vec2(0.);
    for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){
      vec2 o=vec2(float(i),float(j));
      float seed=hashHair(cell+o);
      vec2 delta=o+.5+.874*(vec2(seed,hashHair(cell+o+13.77))-.5)-f;
      float d=dot(delta,delta);
      if(d<near1){near2=near1;near1=d;tint=seed;center=-delta;}
      else near2=min(near2,d);
    }
    float gap=sqrt(near2)-sqrt(near1);
    float bevel=smoothstep(.0,.21,gap);
    float edge=smoothstep(.03,.13,gap)*(1.-smoothstep(.13,.27,gap));
    ${
      armor === 'face'
        ? `
    // The free edge sweeps back over the next plate. Each plate has
    // its own shallow central keel, a polished margin and a shaded root.
    float sweep=smoothstep(-.39,.42,center.x+.32*center.y*center.y);
    float spine=1.-smoothstep(.02,.39,abs(center.y+.15*center.x));
    float lobe=bevel*(.34*sweep+.126*spine-.236);
    float rimLight=edge*sweep;
    return vec2(.54*bevel-.33*near1+.13*rimLight+lobe,
                .43+.49*bevel+.18*rimLight+.37*(tint-.5)+.57*lobe);
    `
        : `
    return vec2(.58*bevel-.47*near1+.083*edge,.36+.61*bevel+.119*edge+.427*(tint-.5));
    `
    }
  }
  vec2 scute(vec2 p){
    p*=vec2(15.2,17.4);
    p.y+=.24*sin(p.x*1.68)+.18*sin(p.x*.94+p.y*.74);
    float row=floor(p.y);
    p.x+=.5*mod(row,2.);
    vec2 local=fract(p)-.5;
    float seed=fract(52.982*fract(dot(floor(p),vec2(.06711,.00584))));
    float h=local.x-.395+1.24*local.y*local.y;
    float rim=smoothstep(-.19,-.02,h)*(1.-smoothstep(.0,.036,h));
    float mound=1.-smoothstep(.16,.58,length(local*vec2(.89,1.04)));
    float cut=smoothstep(.42,.5,abs(local.y));
    return vec2(.54*mound+.14*rim-.08*cut, .89+seed*.184+.143*rim-.083*cut);
  }
  ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
   #include <color_fragment>
   vec3 n=normalize(skinN);
   vec3 texP=skinP+.041*sin(skinP.zxy*5.3);
   ${pearl ? 'texP*=1.76; texP+=.006*sin(texP.yzx*29.)+.003*sin(texP.zxy*67.);' : ''}
   float visible=1.-smoothstep(.024,.108,length(fwidth(skinP)));
   float mask=visible*(1.-.58*smoothstep(.3,.95,-n.y));

   float pore=fract(sin(dot(floor(texP*211.),vec3(12.9898,78.233,39.347)))*4375.54);
   diffuseColor.rgb*=1.+(pore-.5)*.17*mask;

   ${
     nap
       ? `
   vec3 fur=skinP;
   fur.z=abs(fur.z);
   float fine=1.-smoothstep(.003,.016,length(fwidth(skinP)));
   // A combed part along the bridge, widening around the brows. Fade
   // from the frontal projection to the sweep along the cheek.
   vec2 st=vec2(fur.x+.76*fur.z, (fur.y-.12)*exp(-.43*fur.x)+.29*fur.z);
   st.y+=.007*sin(36.*fur.x+fur.z*22.)+.027*hair(st*14.);
   float hairs=hair(st*vec2(39.,133.))*.77+hair(st.yx*vec2(87.,26.))*.44;
   float angle=atan(fur.z+.001,fur.y+.28);
   vec2 brow=vec2(angle*max(.33,.82+.28*fur.y),fur.y-.71*fur.x);
   brow.x+=.026*hair(brow*11.)+.017*sin(brow.y*17.+brow.x*7.);
   float down=hair(brow*vec2(139.,16.))+.64*hair(brow*vec2(217.,44.));
   hairs=mix(hairs,down,smoothstep(.22,.79,-n.x)*smoothstep(-.34,.18,fur.y));
   hairs+=hair(fur.zy*vec2(93.,110.))*.33;
   diffuseColor.rgb*=1.+visible*(.46+.32*fine)*hairs;
   float relief=hairs*.00178*visible;
   `
       : `
   vec3 weights=pow(abs(n),vec3(5.));
   weights/=max(.001,dot(weights,vec3(1.)));
   ${
     armor === 'face'
       ? facialRelief
       : armor === 'bill'
         ? billRelief
         : armor
           ? `
   // Separate fixed grids avoid stretching the scales at the jaw hinge.
   // Broader shields on the orbital arch give way to fine, soft lip scales.
   vec3 q=skinP+.005*sin(39.*skinP.zxy)+.017*sin(11.*skinP.yzx);
   float mottle=hair(q.xy*3.7+q.z)+.66*hair(q.zy*8.+q.x)+.33*hair(q.xz*18.-q.y);
   q+=.018*mottle;
   q.y+=.009*sin(q.x*23.+q.z*7.);
   q.x-=.147*q.y;
   float brow=smoothstep(.11,.39,q.y)*(1.-smoothstep(.71,1.06,q.y))
             *smoothstep(.04,.41,-q.x)*(1.-smoothstep(.91,1.25,-q.x));
   float lip=(1.-smoothstep(-.36,.04,q.y))*smoothstep(.46,1.11,-q.x);
   vec3 shield=q*vec3(10.,12.,11.);
   vec3 fine=q*vec3(36.,43.,39.);
   vec3 mid=q*vec3(15.,19.,17.);
   vec2 detail=plates(mid.xy)*weights.z+plates(mid.zy)*weights.x+plates(mid.xz)*weights.y;
   vec2 large=plates(shield.xy)*weights.z+plates(shield.zy)*weights.x+plates(shield.xz)*weights.y;
   vec2 small=plates(fine.xy)*weights.z+plates(fine.zy)*weights.x+plates(fine.xz)*weights.y;
   detail=mix(detail,large*vec2(1.28,1.02),max(brow*.55,smoothstep(.065,.47,mottle)*.78));
   detail+=vec2(.18,.25)*(small-vec2(.3,.85));
   detail=mix(detail,small*vec2(.38,.83)+vec2(0.,.15),lip);
   float grain=hair(q.xy*58.+q.z);
   float fold=q.y+.29+.24*(q.x+.92)+.022*sin(19.*q.x)+.013*grain;
   float crease=exp(-fold*fold*1100.)*smoothstep(.41,.72,-q.x)*(1.-smoothstep(.87,1.14,-q.x))
                *smoothstep(.27,.6,abs(q.z));
   detail.x+=.182*grain-.541*crease+.117*mottle;
   detail.y*=1.+.257*mottle+.099*grain;
   detail.y*= (.946+.189*hair(q.xy*4.2))*(1.-.52*crease);
   `
           : `vec2 detail=scute(texP.xy)*weights.z+scute(texP.zy)*weights.x+scute(texP.xz)*weights.y;`
   }
   diffuseColor.rgb*=mix(1.,detail.y,mask);
   ${
     pearl
       ? `
    // Pearl sheen breaks into many small flecks around the scales.
    float ripple=hair(texP.xy*7.+texP.z*2.)+.48*hair(texP.zy*29.+texP.x);
    float fleck=smoothstep(.30,.52,hair(texP.xy*91.+texP.z*5.));
    diffuseColor.rgb*=1.+mask*(.109*ripple+.197*fleck);
    detail.x+=.28*fleck+.27*hair(texP.yz*62.+texP.x*5.);
    `
       : ''
   }
   float relief=detail.x*mask*${armor === 'face' ? '.011' : armor === 'bill' ? '.0024' : armor ? '.012' : pearl ? '.0021' : '.005'};
   `
   }
  `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
   #include <normal_fragment_maps>
   vec3 du=dFdx(-vViewPosition), dv=dFdy(-vViewPosition);
   vec3 ca=cross(dv,normal),cb=cross(normal,du);
   float area=dot(du,ca);
   vec3 slope=ca*dFdx(relief)+cb*dFdy(relief);
   normal=normalize(normal-sign(area)*slope/max(abs(area),.0000001));
   float sheen=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
   ${
     armor === 'bill'
       ? `
   roughnessFactor=clamp(.684-.223*sheath-.073*grain+.043*mottle,.34,.84);
   totalEmissiveRadiance+=sqrt(diffuseColor.rgb)*sheen*.095;
   `
       : armor
         ? `
   float scaleEdge=smoothstep(.24,.64,detail.x)*mask;
   roughnessFactor=clamp(.672-.172*scaleEdge-.11*grain+.124*mottle,.296,.817);
   totalEmissiveRadiance+=sqrt(diffuseColor.rgb)*(.025*scaleEdge+.115*sheen);
   ${
     armor === 'face'
       ? `
   roughnessFactor=clamp(roughnessFactor+.058*weather-.076*polish-.037*lip,.382,.83);
   totalEmissiveRadiance+=sqrt(diffuseColor.rgb)*(.073*sheen+.023*polish);
   `
       : ''
   }
   `
         : ''
   }
   totalEmissiveRadiance+=${nap ? 'vec3(.012,.009,.008)' : 'vec3(.023,.043,.057)'}*sheen;
   ${
     pearl
       ? `
   roughnessFactor=clamp(roughnessFactor+.129*ripple+.067*(1.-mask)-.137*fleck,.255,.62);
   totalEmissiveRadiance+=diffuseColor.rgb*sheen*vec3(.11,.26,.34);
   `
       : ''
   }
   // Warm light diffusion around the nose and jaw. Approximate scattering
   // with a wider diffuse lobe near the terminator and a thin rim.
   float muzzle=smoothstep(.51,1.08,-skinP.x)*(1.-smoothstep(-.15,.25,skinP.y));
   float scatter=.011+.048*muzzle;
   #if NUM_DIR_LIGHTS > 0
   for(int i=0;i<NUM_DIR_LIGHTS;i++){
     float nl=dot(normal,directionalLights[i].direction);
     float wrap=max(0.,1.-abs(nl)*1.74);
     totalEmissiveRadiance+=directionalLights[i].color*sqrt(diffuseColor.rgb)*
        vec3(1.,.59,.39)*scatter*(.52*wrap+.62*sheen*max(0.,-nl));
   }
   #endif
  `,
        )
  }
  return mat
}

// Keratin grows forwards in fine strands. No scale cells on either mandible.
const billRelief = `
   float sheath=smoothstep(.82,1.27,-skinP.x);
   vec2 st=vec2(-skinP.x,skinP.y-.46*skinP.x+.29*abs(skinP.z));
   st+=.009*sin(st.yx*22.+5.*identity);
   float mottle=hair(st*11.+identity*47.);
   float focus=1.-smoothstep(.007,.026,length(fwidth(skinP)));
   float grain=hair(st*vec2(12.,169.)+13.*identity)+.44*hair(st*vec2(26.,331.));
   float nap=hair(st*vec2(34.,76.)+.54*mottle)+.69*hair(st.yx*101.);
   float textureHeight=mix(nap,grain*.315,sheath)*focus;
   // A fine nap fades into the polished cere along the feather line.
   float root=1.-smoothstep(.98,1.28,-skinP.x+.028*nap);
   float barbs=hair(st*vec2(18.,133.)+7.*identity+.56*mottle);
   textureHeight+=1.41*root*barbs*focus;
   diffuseColor.rgb*=1.+root*(.57*barbs+.34*mottle)*focus;
   vec2 detail=vec2(textureHeight,.955+.33*textureHeight+.19*mottle);
   diffuseColor.rgb*=mix(vec3(.96,.91,1.),vec3(1.09,1.,.94),sheath);
`

// The three projections use the same rest-space coordinates on the skull,
// mobile brows and jaw. Keep separate pitches so a changing density never
// stretches an individual scale across a joint.
const facialRelief = `
   vec3 q=vec3(skinP.xy,abs(skinP.z));
   // Rotate pigmentation through a signed field. The ridge stays continuous
   // while the two cheeks get different patches and growth centers.
   vec3 field=skinP+vec3(13.,27.,19.)*identity;
   float mottle=hair(field.xy*4.+field.z)+.6*hair(field.zy*9.+field.x)+.38*hair(field.xz*19.-field.y);
   float weather=hair(field.xz*5.-2.*field.y)+.68*hair(field.yz*14.+field.x);
   float grain=hair(q.xy*85.+q.z*21.)+.5*hair(q.xz*124.-q.y*33.);
   vec3 orbit=q-vec3(-.632,.107,.68);
   float along=dot(orbit.xz,vec2(.684,.729));
   float across=orbit.y-.31*along;
   float socket=length(vec3(along,1.49*across,.64*(orbit.x-orbit.z)));
   float rim=1.-smoothstep(.165,.36,socket);
   float lip=(1.-smoothstep(-.37,-.03,q.y))*smoothstep(.44,1.2,-q.x);
   float nose=smoothstep(1.,1.55,-q.x);
   float crest=smoothstep(.12,.51,q.y)*(1.-rim);
   float fine=max(rim,max(lip,.57*nose));
   // Sweep the cheek backward and curve the rows above and below the eye.
   vec3 p=q+.003*sin(q.zxy*46.)+.01*mottle;
   p.y-=.36*q.x+.042*sin(q.x*6.+q.z*2.);
   p.y+=.096*rim*tanh(9.*across)*along;
   p.x+=.22*q.y+.13*q.z;
   p.z-=.31*q.x*smoothstep(.05,.45,q.z);
   p+=vec3(.69,.53,.77)*identity+vec3(.046,-.02,.009)*skinP.z;
   vec3 mid=p*vec3(14.,25.,20.);
   vec3 ridge=p*vec3(8.,17.,13.);
   vec3 fineP=p*vec3(29.,45.,36.);
   vec2 detail=plates(mid.xy)*weights.z+plates(mid.zy)*weights.x+plates(mid.xz)*weights.y;
   vec2 large=plates(ridge.xy)*weights.z+plates(ridge.zy)*weights.x+plates(ridge.xz)*weights.y;
   vec2 small=plates(fineP.xy)*weights.z+plates(fineP.zy)*weights.x+plates(fineP.xz)*weights.y;
   float focus=1.-smoothstep(.009,.031,length(fwidth(skinP)));
   // Rank overlapping scales along the lift of the cheekbone.
   vec2 rows=scute(p.xy*vec2(.89,1.65))*weights.z+scute(p.xz*vec2(.92,1.57))*weights.y+scute(p.zy*vec2(.93,1.7))*weights.x;
   float overlap=smoothstep(.16,.65,q.z)*(1.-fine);
   detail=mix(detail,large*vec2(1.39,1.),crest*.86);
   detail+=vec2(.64,.67)*(rows-vec2(.28,.96))*overlap;
   detail=mix(detail,small*vec2(.73,.91)+vec2(.02,.075),fine*.9);
   detail+=(small-vec2(.29,.86))*vec2(.14,.25)*focus;
   detail.x+=.14*mottle+.121*grain*focus;
   detail.y=clamp(1.+(detail.y-1.)*(.68+.375*focus),.48,1.42);
   detail.y*=1.+.294*mottle+.13*grain*focus;
   detail.y*=1.-.28*rim*smoothstep(-.02,.09,across);
   // Two fine folds follow the bony outer corner, fading before the temple.
   float outer=smoothstep(-.055,.095,along)*(1.-smoothstep(.2,.5,along))
     *(1.-smoothstep(.19,.38,abs(orbit.z)));
   float fold=across+.016*sin(along*18.)+.006*grain;
   float crimp=exp(-pow(abs(fold+.099-.20*along)*81.,2.))
      +.72*exp(-pow(abs(fold+.132+.06*along)*116.,2.));
   detail.x-=.53*outer*crimp;
   detail.y*=1.-.33*outer*crimp;
   // Worn scale edges have a cleaner gloss. Warmer flecks collect on the
   // cheekbone and at the sides of the bridge, well clear of the eye.
   float polish=smoothstep(.35,.67,detail.x)*smoothstep(-.44,.27,weather+.3*grain)*mask;
   float cheek=smoothstep(.17,.28,socket)*(1.-smoothstep(.43,.72,socket))*smoothstep(.04,.36,q.z);
   float freckles=smoothstep(.26,.55,weather-.29*mottle)*cheek;
   // Faint bands of differently pigmented scales follow the cheekbone.
   // Their angle and intensity vary with each side of a particular face.
   float flank=skinP.z*sin(identity*39.8+.9);
   float arc=across+.156+.041*sin(8.*along+6.*identity)+flank*.047;
   float band=exp(-abs(arc)*14.)*cheek;
   float marking=band*smoothstep(.08,.48,.28+weather+.32*mottle);
   float accent=marking*smoothstep(.55,1.12,detail.y);
   float kohl=exp(-abs(across+.082+.02*mottle)*13.)*smoothstep(.02,.18,along)*(1.-smoothstep(.28,.73,along));
   diffuseColor.rgb*=1.-mask*(.49*kohl+.24*marking);
   diffuseColor.rgb+=sqrt(diffuseColor.rgb)*vec3(.36,.265,.167)*accent*mask;
   float fleck=smoothstep(.84,1.14,small.y)*freckles;
   float flecks=focus*(.29*fleck+.08*freckles);
   float glaze=clamp(.50*mottle+.38*weather+.21*grain*focus,-.45,.57);
   diffuseColor.rgb*=1.+vec3(.64,.13,-.29)*glaze*mask;
   diffuseColor.rgb+=sqrt(diffuseColor.rgb)*vec3(.48,.36,.19)*flecks;
   detail.y*=1.+(.15*polish-.21*freckles+.14*weather)*mask;
   detail.x+=.084*focus*hair(field.xy*vec2(121.,207.)+field.z*81.);
   // Fine creases in the scales collect darker pigment. The raised
   // center catches a softer highlight. Filter both out at long range.
   float edgeDye=smoothstep(.22,.55,1.-detail.y);
   float worn=smoothstep(.045,.36,weather+.2*grain)*edgeDye;
   detail.y*=1.-.31*edgeDye*focus;
   diffuseColor.rgb*=1.-vec3(.08,.15,.23)*worn*mask;
   detail.x+=.091*polish-.098*edgeDye;
   detail.x*=.53+.47*focus;
`

// Diffuse transmission through thin surfaces, weighted by the studio lamps.
// Keep the depth buffer intact where many overlapping vanes meet.
const backlight = `
  vec3 transmitted=vec3(0.);
  #if NUM_DIR_LIGHTS > 0
  for(int lamp=0;lamp<NUM_DIR_LIGHTS;lamp++){
    vec3 l=directionalLights[lamp].direction;
    float through=max(0.,-dot(normal,l));
    transmitted+=directionalLights[lamp].color*through*(.45+.55*max(0.,-l.z));
  }
  #endif
`

export function membrane() {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.56 })
  mat.onBeforeCompile = (shader) => {
    const varying = 'varying vec2 web;\n'
    shader.vertexShader =
      varying +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n web=uv;')
    shader.fragmentShader =
      varying +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
     #include <color_fragment>
     float u=web.x,v=web.y;
     float thin=pow(max(0.,sin(3.14159*u)),.72)*smoothstep(.07,.87,v);
     float grain=fract(52.982*fract(dot(floor(web*vec2(181.,386.)),vec2(.06711,.00584))));
     float stretch=sin(u*94.+2.*sin(12.*u+v*4.)+v*14.);
     float pleat=sin(41.*u+v*5.+sin(u*16.+v*5.))+.48*stretch;
     float vein=u*4.7+.16*sin(v*7.+u*16.)+.025*sin(v*28.+u*11.);
     float branch=fract(vein+.5)-.5;
     float mainVein=exp(-abs(branch)*24.);
     float twig=abs(fract(v*9.-abs(branch)*1.4+.31*sin(vein*5.))-.5);
     float capillary=exp(-twig*26.)*(1.-smoothstep(.12,.47,abs(branch)));
     float fold=sin(vein*11.+sin(v*7.))+.52*sin(vein*24.-v*11.);
     float blood=.42*mainVein+.263*capillary;
     float edgeFold=smoothstep(.79,1.,v);
     float ripple=sin(53.*u+10.*v+.8*fold);
     float freckle=fract(54.123*fract(dot(floor(web*vec2(62.,100.)),vec2(.0659,.0053))));
     float fleck=smoothstep(.969,.998,freckle)*thin;
     diffuseColor.rgb*=1.+.091*ripple*edgeFold+.296*fleck;
     diffuseColor.rgb+=edgeFold*edgeFold*sqrt(diffuseColor.rgb)*.11;
     float membraneLight=thin*(1.-blood)*(.94+.068*pleat+.11*(grain-.5));
     diffuseColor.rgb*=.79+.14*thin+.149*(grain-.5)+thin*(.061*fold+.064*pleat-blood);
   `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
     #include <normal_fragment_maps>
     vec3 rib=dFdx(-vViewPosition)*dFdy(v)-dFdy(-vViewPosition)*dFdx(v);
     rib*=inversesqrt(max(1.e-14,dot(rib,rib)));
     normal=normalize(normal+rib*(.097*pleat+.051*fold+.069*ripple*edgeFold)*thin);
     ${backlight}
     vec3 tint=mix(vec3(1.,.72,.53),vec3(.63,.88,1.),smoothstep(-.05,.10,diffuseColor.b-diffuseColor.r));
     totalEmissiveRadiance+=sqrt(diffuseColor.rgb)*transmitted*(.011+.367*membraneLight)*tint;
   `,
        )
  }
  return mat
}

// Both the long flight feathers and the short coat use longitudinal UVs.
// A raised rachis divides each vane. Individual barbs leave tapered gaps.
export function fibers(feather: boolean, physical = false) {
  const mat = physical
    ? new T.MeshPhysicalMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        roughness: 0.5,
        sheen: 0.29,
        sheenColor: 0xffeddb,
        sheenRoughness: 0.57,
        anisotropy: 0.64,
        anisotropyRotation: Math.PI / 2,
      })
    : new T.MeshStandardMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        roughness: feather ? 0.68 : 0.86,
      })
  mat.customProgramCacheKey = () => (physical ? 'vane' : feather ? 'plume' : 'pelt')
  mat.onBeforeCompile = (shader) => {
    const varying = 'varying vec2 strand;\n'
    if (physical)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_physical_fragment>',
        `
      #include <lights_physical_fragment>
      material.sheenColor*=sqrt(diffuseColor.rgb)*(.48+.52*s);
      material.roughness=clamp(material.roughness+.08*ridge*fine-.18*shaft,.24,.84);
      material.anisotropy*=1.-loose;
      // The guide fibers have constant U, so their UV tangent is zero.
      // Reconstruct a stable frame for them and for edge-on vanes.
      if(dot(material.anisotropyT,material.anisotropyT)<.01){
        vec3 up=abs(normal.y)>.93?vec3(1.,0.,0.):vec3(0.,1.,0.);
        material.anisotropyT=normalize(cross(up,normal));
        material.anisotropyB=cross(normal,material.anisotropyT);
      }
    `,
      )
    if (physical)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      // Bound grazing glints on the thin edges before accumulating HDR samples.
      outgoingLight=min(outgoingLight, 1.52*sqrt(max(vec3(.01),diffuseColor.rgb))+.059);
      #include <opaque_fragment>
    `,
      )
    shader.vertexShader =
      varying +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n strand=uv;')
    shader.fragmentShader =
      varying +
      `
    float fiberNoise(float x) {
      vec2 q=fract(vec2(x)*vec2(.1031,.1193));
      q+=dot(q,q.yx+31.71);
      return fract(q.x*q.y);
    }
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      float loose=step(1.5,strand.x);
      float x=strand.x*(1.-loose), s=abs(x), t=strand.y;
      float phase=${feather ? '(t-(.089*s+.071*s*s)*(.47+.53*sin(3.14159*t))+.018*x+.006*sin(16.*t+3.*x))*29.' : '(x+.128*sin(t*4.4+1.5*x)+.032*sin(12.*t+3.*x))*6.'};
      // Keep the broad splits in the vane while resolving finer, irregular
      // barbs on the long primaries in the high-fidelity material.
      float coarse=phase;
      ${physical ? `phase=phase*2.26+.12*sin(2.36*phase+3.*x)+.091*sin(phase*4.1-1.62*x);` : ''}
      float pitch=fwidth(phase);
      float fine=(1.-smoothstep(.24,1.13,pitch))*(1.-loose);
      float slot=floor(phase);
      float noise=fiberNoise(slot+41.);
      float vane=fiberNoise(floor(coarse*.38+11.));
      float ridge=sin(6.283185*phase);
      float shaft=(1.-smoothstep(.011,.047+.69*fwidth(x),s))*(1.-smoothstep(.54,.96,t))*(1.-loose);
      ${
        feather
          ? `
      // A few separations reach well into the vane. Preserve the fine
      // fringe but attenuate subpixel barbs when the dragon is distant.
      float group=coarse*.51+.47*sign(x);
      float split=smoothstep(.6,.96,fiberNoise(floor(group)+1.))*
        (1.-smoothstep(.005,.14,abs(fract(group)-.47)));
      float nick=.407*split+.129*noise+.057*ridge*fine;
      if(s>1.023-nick && loose<.5)discard;
      float grooves=(.063*sin(6.283185*coarse)+.037*cos(12.56637*coarse))*
         (1.-smoothstep(.36,1.14,fwidth(coarse)))*(1.-loose);
      float bevel=(.143*ridge+.39*(noise-.5))*fine+.49*shaft-.121*s;
      float seam=exp(-s*11.)*(1.-shaft)*(1.-loose);
      diffuseColor.rgb*=max(.21,.625+.43*t+.196*(vane-.5)+bevel+grooves-.32*seam);

      `
          : `
      float fray=smoothstep(.33,1.,t);
      if(loose<.5 && .33*s+.89*fray+.53*mix(.5,noise,.4+.6*fine)>1.24)discard;
      float bevel=(.24*ridge+.34*(noise-.5))*fine;
      diffuseColor.rgb*=.83+.39*t+bevel+.32*(vane-.5);
      `
      }
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 tangent=dx*dFdy(x)-dy*dFdx(x);
      tangent*=inversesqrt(max(1.e-14,dot(tangent,tangent)));
      vec3 across=cross(normal,tangent);
      normal=normalize(normal+across*(.128*fine*ridge));
      float edge=1.-abs(normal.z);
      float glint=pow(edge,2.6);
      float silk=pow(max(0.,1.-abs(tangent.z-.12)),6.)*fine;
      ${backlight}
      // Toward the vane tips, light passes between barbs. The thick
      // rachis and the roots remain darker, even against a bright rim.
      float distal=smoothstep(.23,1.,t);
      float fringe=${feather ? '(.28+.72*s)*(1.-shaft)' : '(.54+.46*edge)'};
      vec3 tint=mix(diffuseColor.rgb,sqrt(diffuseColor.rgb),.39);
      totalEmissiveRadiance+=diffuseColor.rgb*(.244*glint+.152*silk);
      totalEmissiveRadiance+=transmitted*tint*(.018+.162*fringe+.062*edge)*distal;
      ${feather ? 'totalEmissiveRadiance += tint*(.064+.21*fringe*distal+.082*glint)*max(0.,diffuseColor.b-diffuseColor.g)*2.;' : ''}
    `,
        )
  }
  return mat
}

// A hard horn grows in rings with finer longitudinal striations. Keep
// angular detail periodic around the seam of the tapered sweep.
export function keratin() {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.468, metalness: 0.152 })
  mat.onBeforeCompile = (shader) => {
    const varying = 'varying vec2 hornUV;\n'
    shader.vertexShader =
      varying +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n hornUV=uv;')
    shader.fragmentShader =
      varying +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
  #include <color_fragment>
  float angle=6.283185*hornUV.x;
  float t=hornUV.y;
  float ring=t*(13.+4.*t)+.084*sin(angle*7.+t*15.)+.083*sin(angle*3.-t*7.)+.019*sin(angle*23.+4.*t);
  float trench=1.-smoothstep(.01,.108,abs(fract(ring+.5)-.5));
  float cut=1.-smoothstep(.005,.057,abs(fract(ring+.41)-.5));
  float striation=sin(angle*43.+sin(angle*17.+4.*t)+t*6.)*.108+.085*cos(angle*86.+t*19.);
  float ridges=sin(173.*angle+18.*t+1.42*sin(29.*angle+11.*t));
  float split=smoothstep(.81,.993,cos(18.*angle+1.75*sin(7.*angle+12.*t)))*smoothstep(.25,.87,sin(14.*ring+3.*angle));
  float grain=sin(angle*137.+t*214.)*sin(4.*angle+t*217.);
  diffuseColor.rgb*=1.+(.13*ridges+.079*grain-.34*split)*(1.-smoothstep(.012,.052,fwidth(hornUV.x)));
  diffuseColor.rgb*=1.-.55*trench+.46*cut+.097*cos(6.283*ring)+striation*(1.-smoothstep(.025,.11,fwidth(hornUV.x)));
  `,
      )
  }
  return mat
}
