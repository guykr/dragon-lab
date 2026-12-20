import * as T from 'three'

// Local-space triplanar scales stay attached when the head turns. The height
// gradient perturbs the lit normal without a UV seam at the throat or hips.
export function scaledHide() {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.61, metalness: 0.034 })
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
   vec3 weights=pow(abs(n),vec3(5.));
   weights/=max(.001,dot(weights,vec3(1.)));
   vec3 texP=skinP+.041*sin(skinP.zxy*5.3);
   vec2 detail=scute(texP.xy)*weights.z+scute(texP.zy)*weights.x+scute(texP.xz)*weights.y;
   float visible=1.-smoothstep(.024,.108,length(fwidth(skinP)));
   float mask=visible*(1.-.58*smoothstep(.3,.95,-n.y));
   diffuseColor.rgb*=mix(1.,detail.y,mask);
   float pore=fract(sin(dot(floor(texP*211.),vec3(12.9898,78.233,39.347)))*4375.54);
   diffuseColor.rgb*=1.+(pore-.5)*.17*mask;
   float relief=detail.x*mask*.005;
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
    float phase=${feather ? '(t-.22*s-.068*s*s)*52.' : '(strand.x + .047*sin(t*5.+strand.x))*15.'};
    float noise=fract(sin(floor(phase)*37.12)*3589.43);
    float fine=1.-smoothstep(.25,1.6,fwidth(phase));
    float shaft=1.-smoothstep(.014,.055,s);
    float notches=${feather ? 'smoothstep(.58,1.,s)*.55' : 'smoothstep(.04,1.,t)*.57'};
    if(noise*notches*fine > (1.-s)*.54+(1.-t)*${feather ? '.23' : '.43'}) discard;
    float filaments=.23*sin(6.283*phase)+.35*(noise-.5);
    diffuseColor.rgb*=.86+.15*t+fine*filaments+${feather ? '.41*shaft' : '.035*shaft'};
  `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    #include <normal_fragment_maps>
    float glint=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    totalEmissiveRadiance+=diffuseColor.rgb*.21*glint;
  `,
        )
  }
  return mat
}
