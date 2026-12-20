import * as T from 'three'

// Local-space triplanar scales stay attached when the head turns. The height
// gradient perturbs the lit normal without a UV seam at the throat or hips.
export function scaledHide() {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.535, metalness: 0.075 })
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
    p*=vec2(7.4,8.8);
    p.y+=.24*sin(p.x*1.68)+.18*sin(p.x*.94+p.y*.74);
    float row=floor(p.y);
    p.x+=.5*mod(row,2.);
    vec2 local=fract(p)-.5;
    float seed=fract(52.982*fract(dot(floor(p),vec2(.06711,.00584))));
    float h=local.x-.395+1.24*local.y*local.y;
    float rim=smoothstep(-.19,-.02,h)*(1.-smoothstep(.0,.036,h));
    float mound=1.-smoothstep(.16,.58,length(local*vec2(.89,1.04)));
    float cut=smoothstep(.42,.5,abs(local.y));
    return vec2(.54*mound+.14*rim-.08*cut, .91+seed*.14+.145*rim-.055*cut);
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
   float relief=detail.x*mask*.008;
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
