import { addDetail } from './detail.js';
// Entorno: cielo físico (Preetham), océano Gerstner con ventana de Snell, iceberg PBR translúcido, nieve con destellos,
// hielo marino, aurora en cortinas por capas, rayos de luz, cáusticas, partículas y fondo marino.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { fbm, noise, rng } from './noise.js';
export const R0 = 22; // radio del iceberg en la línea de flotación
const GLSL_NOISE = `
float hs(vec3 p){ p=fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z); }
float caus(vec2 p, float t){ float c=0.0; vec2 q=p; for(int i=0;i<3;i++){ q += vec2(sin(q.y*1.7+t*0.9), cos(q.x*1.5-t*0.8))*0.55; c += 1.0/ (1.0+18.0*abs(sin(q.x)*sin(q.y))); q*=1.6; } return c/3.0; }
`;
export const U = { uT: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 0.9, 0.8) }, uZen: { value: new THREE.Color('#2a5a9a') }, uHor: { value: new THREE.Color('#bcd4e8') },
  uUnder: { value: 0 }, uMelt: { value: 0 }, uSnow: { value: 0.55 }, uAlgae: { value: 0.5 }, uR: { value: R0 }, uNight: { value: 0 } };

export function makeSky(scene) { const sky = new Sky(); sky.scale.setScalar(2500); scene.add(sky); const u = sky.material.uniforms; u.turbidity.value = 0.9; u.rayleigh.value = 3.2; u.mieCoefficient.value = 0.0022; u.mieDirectionalG.value = 0.86; return sky; }
export function makeStars(scene, n) { const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), r = rng(7); for (let i = 0; i < n; i++) { const th = r() * 6.283, y = r() * 0.95 + 0.05, s = Math.sqrt(1 - y * y); p.set([Math.cos(th) * s * 3000, y * 3000, Math.sin(th) * s * 3000], i * 3); } g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }); const s = new THREE.Points(g, m); s.renderOrder = -1; scene.add(s); return s; }

// ---------- océano ----------
export function makeOcean(scene, tier) {
  const seg = [96, 192, 320][tier], g = new THREE.PlaneGeometry(900, 900, seg, seg); g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, transparent: true, depthWrite: true, fog: false,
    vertexShader: `uniform float uT; varying vec3 vW, vN; varying float vCrest;
      vec3 gw(vec2 d, float A, float L, float S, vec3 p, inout vec3 T, inout vec3 B, inout float cr){ float k=6.2831/L, c=sqrt(9.8/k), f=k*(dot(d,p.xz)-c*uT*S), a=A; 
        T += vec3(-d.x*d.x*a*k*sin(f), d.x*a*k*cos(f), -d.x*d.y*a*k*sin(f)); B += vec3(-d.x*d.y*a*k*sin(f), d.y*a*k*cos(f), -d.y*d.y*a*k*sin(f)); cr += a*k*sin(f);
        return vec3(d.x*a*cos(f), a*sin(f), d.y*a*cos(f)); }
      void main(){ vec3 p=(modelMatrix*vec4(position,1.0)).xyz; vec3 T=vec3(1,0,0), B=vec3(0,0,1), o=vec3(0); float cr=0.0;
        float fade = clamp(1.0 - length(p.xz-cameraPosition.xz)/420.0, 0.0, 1.0);
        o += gw(normalize(vec2(1.0,0.3)), 0.32, 34.0, 1.0, p, T, B, cr); o += gw(normalize(vec2(-0.4,1.0)), 0.18, 17.0, 1.0, p, T, B, cr);
        o += gw(normalize(vec2(0.7,-0.8)), 0.09, 8.0, 1.0, p, T, B, cr); o += gw(normalize(vec2(-1.0,-0.2)), 0.05, 4.3, 1.0, p, T, B, cr);
        p += o*fade; vW=p; vN=normalize(cross(B,T)); vCrest=cr; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }`,
    fragmentShader: `uniform vec3 uSunDir, uSunCol, uZen, uHor; uniform float uT, uR, uNight; varying vec3 vW, vN; varying float vCrest; ${GLSL_NOISE}
      void main(){ vec3 V=normalize(cameraPosition-vW); vec3 n=normalize(vN);
        vec2 q=vW.xz*0.35; n=normalize(n+vec3(vn(vec3(q,uT*0.6))-0.5,0.0,vn(vec3(q.yx+7.0,uT*0.5))-0.5)*0.18);
        float d=length(vW.xz); float ang=atan(vW.z,vW.x);
        float edge = uR*(1.0+0.16*sin(ang*3.0+1.3)+0.08*sin(ang*7.0)); float foam = smoothstep(edge+6.0, edge+0.5, d)*smoothstep(0.35,0.75,vn(vec3(vW.xz*0.7,uT*0.8)));
        foam += smoothstep(0.3,0.6,vCrest)*0.5*vn(vec3(vW.xz*1.3,uT));
        vec3 deep=mix(vec3(0.002,0.012,0.03), vec3(0.003,0.045,0.11), 1.0-uNight); deep=mix(deep, vec3(0.02,0.17,0.21), smoothstep(edge+16.0, edge+1.0, d)*(1.0-uNight)*0.8);
        if (cameraPosition.y >= 0.0) {
          float fr = 0.02 + 0.98*pow(1.0-max(dot(V,n),0.0), 5.0);
          vec3 R=reflect(-V,n); R.y=abs(R.y); vec3 sky=mix(uHor, uZen, pow(R.y,0.45));
          float sp = pow(max(dot(R,uSunDir),0.0), 380.0)*6.0*step(0.0,uSunDir.y);
          vec3 sss = vec3(0.0,0.25,0.22)*pow(max(dot(V,-uSunDir),0.0),3.0)*max(vCrest,0.0)*0.4*(1.0-uNight);
          vec3 c = mix(deep+sss, sky, fr) + uSunCol*sp; c = mix(c, vec3(0.85,0.92,0.96)*(1.0-uNight*0.8), clamp(foam,0.0,1.0)*0.85);
          float fogk = 1.0-exp(-length(cameraPosition-vW)*0.0035); c=mix(c, uHor, fogk*0.35);
          gl_FragColor=vec4(c, mix(0.86, 0.98, fr)); }
        else { // desde abajo: ventana de Snell (cono de ~97°) y reflexión total interna fuera de ella
          float cosv = abs(dot(V, n)); float win = smoothstep(0.62, 0.70, cosv);
          vec3 sky = mix(uHor, uZen, 0.6)*1.6 + uSunCol*pow(max(dot(-V,uSunDir),0.0),40.0)*2.0*step(0.0,uSunDir.y);
          vec3 tir = vec3(0.01,0.07,0.1)*(1.0-uNight*0.8); vec3 c = mix(tir, sky, win); c += foam*0.25;
          gl_FragColor=vec4(c, 1.0); }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.renderOrder = 1; scene.add(o); return o;
}

// ---------- iceberg ----------
export function makeIceberg(scene, tier) {
  let g = new THREE.IcosahedronGeometry(1, [5, 6, 7][tier]); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); const p = g.attributes.position, v = new THREE.Vector3();
  const N = 96, HM = new Float32Array(N * N).fill(-99), ext = 34;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const d = v.clone();
    const rr = R0 * (1 + 0.16 * Math.sin(Math.atan2(d.z, d.x) * 3 + 1.3) + 0.08 * Math.sin(Math.atan2(d.z, d.x) * 7) + 0.18 * fbm(d.x * 2, d.y * 2, d.z * 2));
    let y; let hr = rr;
    if (d.y > 0) { y = Math.pow(d.y, 0.7) * 8 * (1 + 0.5 * fbm(d.x * 2.5 + 5, 1, d.z * 2.5)); const cap = 5.2 + 2.6 * Math.max(0, fbm(d.x * 4, 3, d.z * 4)); if (y > cap) y = cap + (y - cap) * 0.25; if (d.y > 0.25) hr *= 1 - 0.08 * (d.y - 0.25); }
    else { y = d.y * 30 * (1 + 0.25 * fbm(d.x * 3, d.y * 3 + 9, d.z * 3)); hr *= 1.12 + 0.1 * fbm(d.x * 5, d.y * 5, d.z * 5); }
    const s = Math.sqrt(Math.max(0, 1 - d.y * d.y)); let x = d.x / (s || 1) * hr * s, z = d.z / (s || 1) * hr * s;
    const det = fbm(x * 0.35, y * 0.35, z * 0.35, 3) * 1.1 + noise(x * 1.3, y * 1.3, z * 1.3) * 0.25; const k = Math.hypot(x, z) || 1; x += x / k * det; z += z / k * det; y += det * 0.4 * Math.sign(y);
    p.setXYZ(i, x, y, z);
    if (y > 0) { const gx = Math.round((x + ext) / (2 * ext) * (N - 1)), gz = Math.round((z + ext) / (2 * ext) * (N - 1)); if (gx >= 0 && gz >= 0 && gx < N && gz < N) HM[gz * N + gx] = Math.max(HM[gz * N + gx], y); } }
  g.computeVertexNormals();
  // v1.2: rasterizar los triángulos de la superficie (antes solo vértices: en móvil quedaba casi vacío y los animales flotaban en el agua)
  { const ix = g.index.array, P = p.array, G = (x) => (x + ext) / (2 * ext) * (N - 1);
    for (let t = 0; t < ix.length; t += 3) { const A = ix[t] * 3, B = ix[t + 1] * 3, C = ix[t + 2] * 3; if (P[A + 1] <= 0 && P[B + 1] <= 0 && P[C + 1] <= 0) continue;
      const ax = G(P[A]), az = G(P[A + 2]), bx = G(P[B]), bz = G(P[B + 2]), cx = G(P[C]), cz = G(P[C + 2]); const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(den) < 1e-9) continue;
      for (let j = Math.max(0, Math.floor(Math.min(az, bz, cz))); j <= Math.min(N - 1, Math.ceil(Math.max(az, bz, cz))); j++) for (let i = Math.max(0, Math.floor(Math.min(ax, bx, cx))); i <= Math.min(N - 1, Math.ceil(Math.max(ax, bx, cx))); i++) {
        const w1 = ((bz - cz) * (i - cx) + (cx - bx) * (j - cz)) / den, w2 = ((cz - az) * (i - cx) + (ax - cx) * (j - cz)) / den, w3 = 1 - w1 - w2; if (w1 < -0.01 || w2 < -0.01 || w3 < -0.01) continue;
        const y = w1 * P[A + 1] + w2 * P[B + 1] + w3 * P[C + 1]; if (y > 0 && y > HM[j * N + i]) HM[j * N + i] = y; } } }
  // relleno del mapa de alturas (para que los animales caminen sobre el hielo)
  for (let it = 0; it < 6; it++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (HM[k] > -99) continue; let s = 0, c = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = (j + b) * N + i + a; if (i + a >= 0 && j + b >= 0 && i + a < N && j + b < N && HM[q] > -99) { s += HM[q]; c++; } } if (c >= 2) HM[k] = s / c; }
  const height = (x, z, sc = 1) => { x /= sc; z /= sc; const fx = (x + ext) / (2 * ext) * (N - 1), fz = (z + ext) / (2 * ext) * (N - 1), i = Math.floor(fx), j = Math.floor(fz); if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return -1; const a = HM[j * N + i], b = HM[j * N + i + 1], c = HM[(j + 1) * N + i], d = HM[(j + 1) * N + i + 1]; if (Math.min(a, b, c, d) < -50) return -1; const u = fx - i, w = fz - j; return ((a * (1 - u) + b * u) * (1 - w) + (c * (1 - u) + d * u) * w) * sc; };
  const ice = tier > 0 ? new THREE.MeshPhysicalMaterial({ color: '#dceef8', roughness: 0.52, metalness: 0, transparent: false, depthWrite: true, clearcoat: 0.22, clearcoatRoughness: 0.45, specularIntensity: 0.85, envMapIntensity: 0.85 })
    : new THREE.MeshStandardMaterial({ color: '#d8ebf6', roughness: 0.58, metalness: 0, envMapIntensity: 0.8, transparent: false, depthWrite: true });
  ice.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP=(modelMatrix*vec4(transformed,1.0)).xyz; vWN=normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader = 'uniform float uT, uUnder, uMelt, uAlgae, uNight; uniform vec3 uSunDir, uSunCol; varying vec3 vWP; varying vec3 vWN;\n' + GLSL_NOISE + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float dep = clamp(-vWP.y/26.0, 0.0, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06,0.28,0.42), smoothstep(-0.02,0.55,dep)*0.95);
        float grain = vn(vWP*1.4)*0.55 + vn(vWP*4.2)*0.28 + vn(vWP*11.0)*0.12;
        diffuseColor.rgb *= 0.82 + 0.22*grain; float band = smoothstep(0.85,1.0, sin(vWP.y*1.7+vn(vWP*0.2)*4.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45,0.72,0.9), band*0.2*(1.0-dep));
        if (vWP.y < -0.2) { float ug = vn(vWP*0.55)*0.5 + vn(vWP*2.8)*0.35; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.04,0.18,0.28), 0.35+0.4*ug); }
        float dayk = clamp(1.0-uNight, 0.0, 1.0); diffuseColor.rgb *= mix(0.28, 1.0, dayk*dayk*0.85+0.15);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor *= mix(0.35, 1.0, smoothstep(0.0, 1.6, abs(vWP.y))); roughnessFactor = max(roughnessFactor,0.03);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 Vv = normalize(cameraPosition - vWP); float fres = pow(1.0-max(dot(Vv, vWN),0.0), 3.0);
        float thin = pow(max(dot(-Vv, uSunDir), 0.0), 2.0)*0.5 + 0.5; float dayk = clamp(uSunDir.y*4.0+0.3, 0.0, 1.0);
        totalEmissiveRadiance += vec3(0.05,0.32,0.5)*(0.12 + 0.35*fres)*thin*dayk*(vWP.y>0.0?0.6:0.35);
        if (vWP.y < 0.0) { float ck = caus(vWP.xz*0.32 + vWP.y*0.05, uT*1.2)*smoothstep(-28.0,-1.0,vWP.y)*(1.0-uNight*0.85); totalEmissiveRadiance += vec3(0.25,0.6,0.75)*ck*ck*0.55*(0.4+0.6*uUnder);
          float al = smoothstep(0.1, -0.6, vWN.y)*smoothstep(-12.0,-1.0,vWP.y)*uAlgae*smoothstep(0.45,0.8,vn(vWP*0.9)); totalEmissiveRadiance += vec3(0.18,0.26,0.05)*al; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45,0.5,0.18), al*0.7); }
        float wet = smoothstep(1.4, 0.0, abs(vWP.y)); totalEmissiveRadiance += vec3(0.06,0.14,0.18)*wet*fres*dayk;`); };
  addDetail(ice, 'ice', { world: true, scale: 1.15, bump: 1.15 }); const berg = new THREE.Mesh(g, ice); berg.castShadow = true; berg.receiveShadow = true;
  const snowM = new THREE.MeshStandardMaterial({ color: '#eef6fc', roughness: 0.9, metalness: 0, envMapIntensity: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  snowM.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP=(modelMatrix*vec4(transformed,1.0)).xyz; vWN=normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader = 'uniform float uSnow, uMelt, uT, uNight; varying vec3 vWP; varying vec3 vWN;\n' + GLSL_NOISE + sh.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float nz = vn(vWP*0.6)*0.12 + vn(vWP*2.3)*0.06; float cov = smoothstep(uSnow*0.55, uSnow*0.55+0.2, vWN.y + nz*0.6) * smoothstep(0.15, 0.6, vWP.y + nz); if (cov < 0.5) discard;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float pond = uMelt*smoothstep(0.62,0.8, vn(vWP*0.25))*step(vWN.y,0.995); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2,0.6,0.85), pond*0.8);
        float sg = vn(vWP*2.2)*0.45 + vn(vWP*9.0)*0.35 + vn(vWP*28.0)*0.2; diffuseColor.rgb *= 0.88+0.16*sg; diffuseColor.rgb *= mix(0.32, 1.0, (1.0-uNight)*(1.0-uNight)*0.8+0.2);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.08, pond); roughnessFactor = clamp(roughnessFactor*(0.92+0.2*vn(vWP*6.0)), 0.08, 1.0);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 Vv = normalize(cameraPosition - vWP); vec3 cell = floor(vWP*28.0); float gl = hs(cell + floor(dot(Vv, vec3(13.0,7.0,5.0))));
        totalEmissiveRadiance += vec3(1.0,0.97,0.9) * pow(gl, 400.0) * 2.2 * (1.0-uNight*0.92) * max(dot(vWN, normalize(Vv + vec3(0.2,0.6,0.1))),0.0);`); };
  addDetail(snowM, 'snow', { world: true, scale: 1.25, bump: 0.85 }); const snow = new THREE.Mesh(g, snowM); snow.receiveShadow = true;
  const grp = new THREE.Group(); grp.add(berg, snow); scene.add(grp); return { grp, berg, snow, height, ice };
}

// ---------- hielo marino (témpanos) ----------
export function makeFloes(scene, tier) {
  const r = rng(11), list = [], n = [40, 70, 110][tier]; const m = new THREE.MeshStandardMaterial({ color: '#e4f2fa', roughness: 0.78, envMapIntensity: 0.7 }); addDetail(m, 'snow', { world: true, scale: 0.9, bump: 0.55 });
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = R0 + 9 + Math.pow(r(), 0.8) * 140, sz = 2 + r() * 7 * (0.5 + d / 150); const sh = new THREE.Shape(); const k = 7 + Math.floor(r() * 4);
    for (let j = 0; j < k; j++) { const t = j / k * Math.PI * 2, rr = sz * (0.7 + r() * 0.5); j ? sh.lineTo(Math.cos(t) * rr, Math.sin(t) * rr) : sh.moveTo(Math.cos(t) * rr, Math.sin(t) * rr); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.7, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.25, bevelSegments: 2 }); g.rotateX(-Math.PI / 2); g.translate(0, -0.45, 0);
    const o = new THREE.Mesh(g, m); o.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); o.rotation.y = r() * 6; o.receiveShadow = true; o.userData = { rank: (d - R0) / 150 + r() * 0.12, ph: r() * 6 }; scene.add(o); list.push(o); }
  return { list, update(t, extent) { for (const o of list) { const on = o.userData.rank < extent; const s = THREE.MathUtils.lerp(o.scale.x, on ? 1 : 0.001, 0.03); o.scale.set(s, 1, s); o.visible = s > 0.01; o.position.y = Math.sin(t * 0.7 + o.userData.ph) * 0.12; o.rotation.z = Math.sin(t * 0.5 + o.userData.ph) * 0.015; } } };
}

// ---------- aurora (cortinas volumétricas por capas) ----------
export function makeAurora(scene, tier) {
  const layers = [], nl = [2, 3, 5][tier];
  for (let i = 0; i < nl; i++) { const g = new THREE.PlaneGeometry(1400, 260, [80, 140, 220][tier], 1); const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k); p.setZ(k, Math.sin(x * 0.004 + i * 1.7) * 160 + Math.sin(x * 0.011 + i) * 40); }
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uT: U.uT, uI: { value: 0 }, uL: { value: i } },
      vertexShader: `uniform float uT, uL; varying vec2 vUv; varying float vX, vF;
        void main(){ vUv=uv; vec3 p=position; float x=p.x;
          float env = 0.55 + 0.45*sin(x*0.0023 + uL*2.1 + uT*0.05) * sin(x*0.0051 - uT*0.07 + uL);   // pliegues desiguales a lo largo de la cortina
          float fold = sin(x*0.006 + uT*0.38 + uL)*48.0*env + sin(x*0.019 - uT*0.85 + uL*3.0)*16.0*(1.0-env) + sin(x*0.047 + uT*1.4)*5.0;
          p.z += fold*(0.6 + 0.4*uv.y); p.x += sin(uT*0.08+uL)*30.0; p.y += sin(x*0.004 + uL)*18.0;
          vX=x; vF=fold/60.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
      fragmentShader: `uniform float uT, uI, uL; varying vec2 vUv; varying float vX, vF; ${GLSL_NOISE}
        void main(){ float x = vX*0.02; float y = vUv.y;
          float rays = pow(vn(vec3(x*3.0, uT*0.55+uL*3.0, uL)), 3.0)*1.6 + pow(vn(vec3(x*9.0, uT*1.25, uL+5.0)), 4.0)*0.8;
          float patchy = smoothstep(0.25, 0.75, vn(vec3(x*0.35 - uT*0.12, uL*1.7, 2.0)));                    // tramos encendidos y apagados
          float pulse = 0.55 + 0.45*sin(uT*1.3 + x*0.6 + uL*2.0)*vn(vec3(x*0.8, uT*0.5, uL+9.0)) + 0.35*pow(vn(vec3(x*0.25, uT*0.9, uL+3.0)), 4.0);
          float base = smoothstep(0.0, 0.05, y) * exp(-y*2.2);
          vec3 green = vec3(0.12,1.0,0.48), teal = vec3(0.1,0.85,0.75), mag = vec3(0.95,0.18,0.75), viol = vec3(0.55,0.25,1.0);
          vec3 col = mix(green, teal, smoothstep(0.15, 0.4, y)); col = mix(col, mix(mag, viol, vn(vec3(x*0.5,uL,uT*0.1))), smoothstep(0.35, 0.8, y));
          col = mix(col, vec3(1.0,0.35,0.55), smoothstep(0.04,0.0,y)*0.6);                                    // borde inferior rosado
          float inten = (base*(0.45+rays) + smoothstep(0.3,1.0,y)*exp(-(1.0-y)*1.2)*0.35*(0.4+rays)) * (0.35 + 0.65*patchy) * pulse * (0.75 + 0.5*abs(vF));
          float edge = smoothstep(0.0,0.15,vUv.x)*smoothstep(1.0,0.85,vUv.x);
          gl_FragColor = vec4(col*inten*uI*edge*0.42, 1.0); }` });
    const o = new THREE.Mesh(g, m); o.position.set(0, 120 + i * 22, -380 - i * 40); o.rotation.x = -0.1; o.frustumCulled = false; scene.add(o); layers.push(o); }
  return { layers, set(v) { for (const l of layers) l.material.uniforms.uI.value = v; } };
}

// ---------- bajo el agua: rayos, partículas, fondo ----------
export function makeUnder(scene, tier) {
  const grp = new THREE.Group(); scene.add(grp);
  const rayM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: { uT: U.uT, uK: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform float uT, uK; varying vec2 vUv; void main(){ float s = 0.5+0.5*sin(vUv.x*40.0+sin(vUv.x*13.0+uT*0.7)*3.0+uT*0.4); s*=0.5+0.5*sin(vUv.x*17.0-uT*0.3); float f = pow(vUv.y,1.6)*smoothstep(0.0,0.2,vUv.x)*smoothstep(1.0,0.8,vUv.x); gl_FragColor=vec4(vec3(0.45,0.8,0.9)*s*f*uK*0.22,1.0); }' });
  const rays = []; const r = rng(5);
  for (let i = 0; i < [3, 6, 10][tier]; i++) { const g = new THREE.CylinderGeometry(14 + r() * 10, 3, 55, 24, 1, true); g.translate(0, -27.5, 0); const o = new THREE.Mesh(g, rayM); const a = r() * 6.28, d = R0 + 12 + r() * 35; o.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); o.rotation.z = (r() - 0.5) * 0.4; grp.add(o); rays.push(o); }
  // partículas: nieve marina + fitoplancton (verde) + copépodos/kril (naranja)
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const r2 = g.createRadialGradient(16, 16, 0, 16, 16, 16); r2.addColorStop(0, 'rgba(255,255,255,1)'); r2.addColorStop(0.4, 'rgba(255,255,255,.35)'); r2.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r2; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const mk = (n, col, size, box, yr) => { const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([(r() - 0.5) * box, yr[0] + r() * (yr[1] - yr[0]), (r() - 0.5) * box], i * 3); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.PointsMaterial({ map: dot, color: col, size: size * 2.2, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }); const o = new THREE.Points(g, m); grp.add(o); return o; };
  const snowP = mk([800, 2000, 4000][tier], 0xc8e6ff, 0.09, 140, [-50, -0.5]), phyto = mk([600, 1500, 3000][tier], 0x7dffa0, 0.12, 120, [-12, -0.5]), krill = mk([300, 800, 1600][tier], 0xff9a5a, 0.16, 60, [-26, -6]);
  krill.position.set(30, 0, -10);
  // fondo marino
  const fg = new THREE.PlaneGeometry(500, 500, [80, 140, 200][tier], [80, 140, 200][tier]); fg.rotateX(-Math.PI / 2); const fp = fg.attributes.position;
  for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), z = fp.getZ(i); fp.setY(i, -52 + fbm(x * 0.02, 0, z * 0.02) * 9 + fbm(x * 0.15, 1, z * 0.15) * 1.2); } fg.computeVertexNormals();
  const fm = new THREE.MeshStandardMaterial({ color: '#4a5560', roughness: 0.95 }); fm.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = 'uniform float uT, uNight; varying vec3 vWP;\n' + GLSL_NOISE + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 0.7+0.5*vn(vWP*0.4); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55,0.5,0.42), smoothstep(0.4,0.7,vn(vWP*0.08)));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float ck=caus(vWP.xz*0.25, uT*1.1); totalEmissiveRadiance += vec3(0.1,0.25,0.3)*ck*ck*0.5*(1.0-uNight);'); };
  const floor = new THREE.Mesh(fg, fm); floor.receiveShadow = true; grp.add(floor);
  // almejas y estrellas quebradizas
  const cg = new THREE.SphereGeometry(0.25, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); cg.scale(1, 0.5, 0.8); const cm = new THREE.MeshStandardMaterial({ color: '#d8cbb4', roughness: 0.5 });
  const clams = new THREE.InstancedMesh(cg, cm, 160); const M = new THREE.Matrix4();
  for (let i = 0; i < 160; i++) { const x = -40 + (r() - 0.5) * 30, z = 30 + (r() - 0.5) * 30; M.makeRotationY(r() * 6).setPosition(x, -52 + fbm(x * 0.02, 0, z * 0.02) * 9 + fbm(x * 0.15, 1, z * 0.15) * 1.2 - 0.05, z); clams.setMatrixAt(i, M); } grp.add(clams);
  return { grp, rays, rayM, snowP, phyto, krill, floor, clamPos: new THREE.Vector3(-40, -50, 30) };
}
