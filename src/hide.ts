import * as T from 'three'

// Local-space triplanar scales stay attached when the head turns. The height
// gradient perturbs the lit normal without a UV seam at the throat or hips.
export function scaledHide(nap = false, armor = false, pearl = false) {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: pearl ? 0.47 : 0.61,
    metalness: 0.034,
  })
  mat.customProgramCacheKey = () => (armor ? 'armor' : nap ? 'nap' : pearl ? 'pearl' : 'scales')
  if (nap || armor) mat.side = T.DoubleSide
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 skinP; varying vec3 skinN;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n skinP=position;skinN=normal;',
      )
    shader.fragmentShader =
      `
  varying vec3 skinP;
  varying vec3 skinN;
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
    for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){
      vec2 o=vec2(float(i),float(j));
      float seed=hashHair(cell+o);
      vec2 delta=o+.5+.68*(vec2(seed,hashHair(cell+o+13.77))-.5)-f;
      float d=dot(delta,delta);
      if(d<near1){near2=near1;near1=d;tint=seed;}
      else near2=min(near2,d);
    }
    float bevel=smoothstep(.0,.23,sqrt(near2)-sqrt(near1));
    return vec2(.53*bevel-.41*near1,.439+.491*bevel+.31*(tint-.5));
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
   ${pearl ? 'texP*=1.72;' : ''}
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
   vec2 st=vec2(fur.x+.76*fur.z, (fur.y-.12)*exp(-.43*fur.x)+.29*fur.z);
   st.y+=.007*sin(36.*fur.x+fur.z*22.)+.027*hair(st*14.);
   float hairs=hair(st*vec2(39.,133.))*.77+hair(st.yx*vec2(87.,26.))*.44;
   hairs+=hair(fur.zy*vec2(93.,110.))*.6;
   diffuseColor.rgb*=1.+visible*(.39+.19*fine)*hairs;
   float relief=hairs*.00127*visible;
   `
       : `
   vec3 weights=pow(abs(n),vec3(5.));
   weights/=max(.001,dot(weights,vec3(1.)));
   ${
     armor
       ? `
   // Separate fixed grids avoid stretching the scales at the jaw hinge.
   // Broader shields on the orbital arch give way to fine, soft lip scales.
   vec3 q=skinP+.006*sin(27.*skinP.zxy)+.013*sin(12.*skinP.yzx);
   float brow=smoothstep(.11,.39,q.y)*(1.-smoothstep(.71,1.06,q.y))
             *smoothstep(.04,.41,-q.x)*(1.-smoothstep(.91,1.25,-q.x));
   float lip=(1.-smoothstep(-.36,.04,q.y))*smoothstep(.46,1.11,-q.x);
   vec3 shield=q*vec3(8.6,10.4,9.4);
   vec3 fine=q*vec3(29.,36.,32.);
   vec3 mid=q*vec3(14.,19.,17.);
   vec2 detail=plates(mid.xy)*weights.z+plates(mid.zy)*weights.x+plates(mid.xz)*weights.y;
   vec2 large=plates(shield.xy)*weights.z+plates(shield.zy)*weights.x+plates(shield.xz)*weights.y;
   vec2 small=plates(fine.xy)*weights.z+plates(fine.zy)*weights.x+plates(fine.xz)*weights.y;
   detail=mix(detail,large*vec2(1.43,1.04),brow);
   detail=mix(detail,small*vec2(.38,.83)+vec2(0.,.15),lip);
   float grain=hair(q.xy*58.+q.z);
   float fold=q.y+.29+.24*(q.x+.92)+.022*sin(19.*q.x)+.013*grain;
   float crease=exp(-fold*fold*1100.)*smoothstep(.41,.72,-q.x)*(1.-smoothstep(.87,1.14,-q.x))
                *smoothstep(.27,.6,abs(q.z));
   detail.x+=.126*grain-.541*crease;
   detail.y*= (.946+.189*hair(q.xy*4.2))*(1.-.52*crease);
   `
       : `vec2 detail=scute(texP.xy)*weights.z+scute(texP.zy)*weights.x+scute(texP.xz)*weights.y;`
   }
   diffuseColor.rgb*=mix(1.,detail.y,mask);
   float relief=detail.x*mask*${armor ? '.012' : pearl ? '.0021' : '.005'};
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
   float sheen=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
   totalEmissiveRadiance+=vec3(.041,.087,.14)*sheen;
  `,
        )
  }
  return mat
}

// A single groom consists of curved ribbons rooted on the sculpt. The shaft,
// short barbs and breaks in the outer vane are evaluated in ribbon coordinates.
export function fibers(feather: boolean) {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.78 })
  mat.customProgramCacheKey = () => (feather ? 'plume' : 'pelt')
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 strand;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n strand=uv;')
    shader.fragmentShader =
      'varying vec2 strand;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    float s=abs(strand.x), t=strand.y;
    float phase=${feather ? '(t-.137*s-.116*s*s+.018*strand.x)*41.' : '(strand.x + .084*sin(t*4.+strand.x*1.94))*9.'};
    float slot=floor(phase);
    float noise=fract(sin(slot*37.12+1.87)*3589.43);
    float fine=1.-smoothstep(.24,1.48,fwidth(phase));
    float shaft=(1.-smoothstep(.016,.069,s))*(1.-smoothstep(.7,.98,t));
    float line=sin(6.283*phase);
    float gap=${feather ? 'smoothstep(.35,.96,s)*smoothstep(.43,1.,noise)' : 'smoothstep(.33,.94,t)*noise'};
    float border=${feather ? '1.-s+.42*(1.-t)' : '.49*(1.-s)+.19*(1.-t)'};
    if(gap*(.58+.24*fine)>border)discard;
    float filaments=(.163*line+.37*(noise-.5))*fine;
    diffuseColor.rgb*=.79+.22*t+filaments+${feather ? '.52*shaft-.063*s' : '.033*shaft'};
  `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    #include <normal_fragment_maps>
    float glint=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    totalEmissiveRadiance+=diffuseColor.rgb*.39*glint;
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
  float ring=t*(13.+4.*t)+.045*sin(angle*7.+t*15.)+.046*sin(angle*3.-t*7.);
  float trench=1.-smoothstep(.01,.108,abs(fract(ring+.5)-.5));
  float cut=1.-smoothstep(.005,.057,abs(fract(ring+.41)-.5));
  float striation=sin(angle*43.+sin(angle*17.+4.*t)+t*6.)*.108+.085*cos(angle*86.+t*19.);
  diffuseColor.rgb*=1.-.49*trench+.43*cut+striation*(1.-smoothstep(.025,.11,fwidth(hornUV.x)));
  `,
      )
  }
  return mat
}
