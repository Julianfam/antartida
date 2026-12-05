import * as THREE from 'three';
import { SNOW_TEX, ICE_TEX } from './phototex.js';
const _pt = {}; function photoTex(k) { if (!_pt[k]) { const t = new THREE.TextureLoader().load(k === 'snow' ? SNOW_TEX : ICE_TEX); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; _pt[k] = t; } return _pt[k]; }
// v1.4: texturas naturales procedurales + foto ambientCG (grano/bump) (sin UV): mapeo en espacio de objeto/mundo, variación de color, rugosidad y relieve (bump por derivadas).
// kind: 'fur' pelaje denso, 'skin' piel arrugada con pelos ralos, 'rings' foca anillada, 'spots' foca barbuda, 'feather' plumas, 'snow' nieve con ondas de viento y brillo, 'ice' hielo con grietas
const NZ = `
float dh(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
float dn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(dh(i),dh(i+vec3(1,0,0)),f.x),mix(dh(i+vec3(0,1,0)),dh(i+vec3(1,1,0)),f.x),f.y),mix(mix(dh(i+vec3(0,0,1)),dh(i+vec3(1,0,1)),f.x),mix(dh(i+vec3(0,1,1)),dh(i+vec3(1,1,1)),f.x),f.y),f.z); }
float dfb(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*dn(p); p=p*2.03+1.7; a*=0.5; } return s; }
vec2 dw(vec3 p){ vec3 i=floor(p), f=fract(p); float d1=9.0,d2=9.0; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z); vec3 o=vec3(dh(i+g),dh(i+g+11.3),dh(i+g+27.1)); float d=length(g+o-f); if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d; } return vec2(d1,d2); }
`;
export function addDetail(mat, kind, { scale = 1, bump = 1, world = false, tint = null } = {}) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r);
    sh.uniforms.uDScale = { value: scale }; sh.uniforms.uDBump = { value: bump }; const PH = (kind === 'snow' || kind === 'ice') && world; if (PH) sh.uniforms.uPhoto = { value: photoTex(kind) };
    sh.vertexShader = 'varying vec3 vDOP; varying vec3 vDON;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vDON = objectNormal; vDOP = ${world ? '(modelMatrix*vec4(transformed,1.0)).xyz' : 'transformed'};`);
    sh.fragmentShader = 'varying vec3 vDOP; varying vec3 vDON; uniform float uDScale, uDBump;\n' + (PH ? 'uniform sampler2D uPhoto;\n' : '') + NZ + `
float dpat(vec3 p, out vec3 cm, out float rf){ cm=vec3(1.0); rf=1.0; float h=0.0;
  ${kind === 'fur' ? `float cl=dfb(p*3.0); float tf=dfb(p*vec3(14.0,6.0,14.0)+cl*2.0); float fw=fwidth(p.x*14.0); float st=mix(tf,0.5,clamp(fw*1.5,0.0,1.0)); h=st*0.6+cl*0.4; cm=mix(vec3(0.88,0.83,0.72),vec3(1.03,1.01,0.96),cl*0.6+st*0.4)*mix(0.92,1.0,smoothstep(-0.2,0.6,p.y)); rf=0.85+0.25*st;` : ''}
  ${kind === 'skin' ? `vec2 w=dw(p*4.0+dfb(p*2.0)*0.8); float wr=mix(1.0,smoothstep(0.0,0.2,w.y-w.x),0.35); float fold=1.0-pow(abs(sin(p.y*26.0+dfb(p*3.0)*7.0)),0.35); h=wr*0.25+(1.0-fold)*0.55+dn(p*120.0)*0.12; float hair=step(0.985,dh(floor(p*220.0))); cm=mix(vec3(0.8,0.6,0.52),vec3(1.08,0.94,0.88),dfb(p*2.5))*mix(0.8,1.0,fold)*mix(0.9,1.0,wr); cm=mix(cm,vec3(1.1,1.0,0.85),hair*0.6); rf=0.75+0.35*(1.0-wr);` : ''}
  ${kind === 'rings' ? `vec2 w=dw(p*6.5+vec3(dfb(p*4.0))); float ring=smoothstep(0.08,0.0,abs(w.x-0.22)); float sp=smoothstep(0.2,0.1,w.x); float back=smoothstep(-0.02,0.12,p.y); cm=mix(vec3(1.3,1.3,1.27),vec3(0.62,0.65,0.68),back)*(1.0+ring*1.1*back)*(1.0-sp*0.4*back); h=ring*0.4+dn(p*40.0)*0.1; rf=0.7+0.3*dn(p*30.0);` : ''}
  ${kind === 'spots' ? `float b=dfb(p*4.0); cm=mix(vec3(0.85,0.82,0.78),vec3(1.1,1.05,1.0),b)*(1.0-0.2*smoothstep(0.55,0.7,dn(p*9.0))); h=dn(p*40.0)*0.12+b*0.2; rf=0.8+0.2*b;` : ''}
  ${kind === 'feather' ? `float bar=fract(p.z*38.0+dn(p*20.0)*0.6); float ft=smoothstep(0.0,0.15,bar)*smoothstep(1.0,0.75,bar); h=ft*0.5+dn(p*200.0)*0.2; cm=vec3(0.92+0.1*ft); rf=0.9;` : ''}
  ${kind === 'snow' ? `float rip=sin(p.x*1.6+p.z*0.7+dfb(p*0.35)*5.0)*0.5+0.5; float grain=dn(p*55.0)*0.55+dn(p*140.0)*0.3+dn(p*320.0)*0.15; float drift=dfb(p*0.18); h=rip*0.85*smoothstep(0.25,0.85,drift)+grain*0.22+dn(p*6.0)*0.28; cm=vec3(0.94,0.97,1.0)*(0.9+0.14*grain)*mix(vec3(0.86,0.91,0.97),vec3(1.0),rip*0.45+0.55); rf=0.78+0.28*grain;` : ''}
  ${kind === 'ice' ? `vec2 w=dw(p*0.35+vec3(dfb(p*0.6)*0.6)); float cr=smoothstep(0.04,0.0,w.y-w.x); vec2 w2=dw(p*1.3); float cr2=smoothstep(0.032,0.0,w2.y-w2.x)*0.7; float fr=dfb(p*1.5); float micro=dn(p*48.0); h=-(cr+cr2)*1.05+fr*0.4+micro*0.18; cm=mix(vec3(0.96,0.98,1.0),vec3(0.5,0.74,0.92),max(cr,cr2)*0.9)*(0.88+0.16*fr)*(0.92+0.12*micro); rf=0.55+0.7*fr+0.7*max(cr,cr2)+0.2*micro;` : ''}
  ${PH ? `{ vec3 bw=pow(abs(normalize(vDON)),vec3(4.0)); bw/=dot(bw,vec3(1.0)); float ts=${kind === 'snow' ? '0.18' : '0.1'}; vec3 A=texture2D(uPhoto,p.zy*ts).rgb*bw.x+texture2D(uPhoto,p.xz*ts).rgb*bw.y+texture2D(uPhoto,p.xy*ts).rgb*bw.z; vec3 B=texture2D(uPhoto,p.xz*ts*0.27+0.37).rgb; float ph=mix(A.r,B.r,0.4); h=h*0.4+ph*${kind === 'snow' ? '1.45' : '1.15'}; cm=mix(cm, A*1.05, 0.55)*mix(0.88,1.06,mix(A.b,B.b,0.3)); rf*=mix(0.85,1.2,A.b); }` : ''}
  return h; }
` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n vec3 dCM; float dRF; float dH = dpat(vDOP*uDScale, dCM, dRF); diffuseColor.rgb *= dCM${kind === 'fur' ? ' * mix(0.72, 1.0, smoothstep(-0.7, 0.45, normalize(vDON).y))' : ''}${tint ? ` * vec3(${tint.join(',')})` : ''};`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor*dRF, 0.03, 1.0);')
      .replace('#include <normal_fragment_maps>', (kind === 'ice' || kind === 'snow') ? `#include <normal_fragment_maps>
 { vec3 dpx=dFdx(-vViewPosition), dpy=dFdy(-vViewPosition); float hx=dFdx(dH), hy=dFdy(dH); vec3 r1=cross(dpy,normal), r2=cross(normal,dpx); float det=dot(dpx,r1); vec3 gr=sign(det)*(hx*r1+hy*r2); normal=normalize(abs(det)*normal - gr*uDBump*0.55); }` : `#include <normal_fragment_maps>
 { vec3 q=vDOP*uDScale; float e=0.02; vec3 cm2; float rf2; float hx=dpat(q+vec3(e,0,0),cm2,rf2)-dH, hy=dpat(q+vec3(0,e,0),cm2,rf2)-dH, hz=dpat(q+vec3(0,0,e),cm2,rf2)-dH; vec3 g=vec3(hx,hy,hz)/e; g=mat3(viewMatrix)*g; g-=normal*dot(g,normal); normal=normalize(normal - g*uDBump*0.015); }`);
  };
  const key = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.customProgramCacheKey = () => key() + 'det' + kind + (world ? 'w' : ''); mat.needsUpdate = true; return mat;
}
