import * as T from 'three'

// Finishes for the sculpted adults. Scale shapes are real geometry, so these
// shaders only add what is smaller than a plate: pores, wear and wet sheen.
const noise = `
  float h31(vec3 p){p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
  float n3(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);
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

export function plated(kind: 'crust' | 'slick' | 'claw') {
  const wet = kind === 'slick',
    claw = kind === 'claw'
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: wet ? 0.44 : claw ? 0.6 : 0.66,
    metalness: 0.02,
  })
  mat.customProgramCacheKey = () => 'plated-' + kind
  mat.onBeforeCompile = (shader) => {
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
        float width=length(fwidth(restP));
        float focus=1.-smoothstep(.004,.02,width);
        float broad=n3(restP*7.)*.6+n3(restP*17.)*.4;
        float pore=n3(restP*${claw ? 'vec3(60.,46.,60.)' : '92.'})*.62+n3(restP*188.)*.38;
        float grime=1.+(broad-.5)*${claw ? '.3' : '.42'}+(pore-.5)*.4*focus;
        diffuseColor.rgb*=grime;
        vec3 bump=vec3(0.);
        float relief=(pore*.003+n3(restP*41.)*.004)*focus*${claw ? '.55' : '1.'};
        // Hide between the plates: small scales whose size and strength vary
        // over the body. uv.x is the strength, uv.y picks fine or coarse grain.
        if(fine.x>.01){
          vec3 q=restP+(vec3(n3(restP*9.),n3(restP*9.+7.),n3(restP*9.+15.))-.5)*.07;
          vec3 ss,sl;float is,il;
          float gs=grain(q*44.,.03,.34,is,ss),gl=grain(q*25.,.02,.28,il,sl);
          float near=1.-smoothstep(.006,.022,width),mid=1.-smoothstep(.014,.05,width);
          float g=mix(mix(1.,gs,near),mix(1.,gl*mix(1.,.8+.2*gs,near),mid),fine.y);
          diffuseColor.rgb*=mix(1.,(.62+.42*g)*(.88+.24*mix(is,il,fine.y)),fine.x);
          bump=fine.x*(ss*near*mix(.3,.08,fine.y)+sl*mid*.36*fine.y);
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
        if(fine.x>.01){
          vec3 tilt=normalMatrix*bump;
          tilt*=length(bump)/max(length(tilt),1.e-5);
          tilt-=normal*dot(normal,tilt);
          normal=normalize(normal-tilt*smoothstep(.0,.3,dot(normal,eyeward)));
        }
        float tone=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
        // Creases stay matte, or warm key light would muddy them.
        roughnessFactor=clamp(roughnessFactor+.45*(1.-smoothstep(.0,.16,tone))+(broad-.5)*.3+(pore-.5)*.22,.42,1.);
        float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.5);
        totalEmissiveRadiance+=heat+sqrt(diffuseColor.rgb)*rim*${wet ? 'vec3(.05,.085,.11)' : 'vec3(.06,.04,.03)'};
      `,
        )
  }
  return mat
}

// Taut skin between the wing fingers. Veins branch outward from each seam and
// light passes through where the web is thinnest.
export function sail() {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.55 })
  mat.customProgramCacheKey = () => 'sail'
  mat.onBeforeCompile = (shader) => {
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
