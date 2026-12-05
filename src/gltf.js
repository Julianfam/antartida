// Animales glTF (Poly Pizza, CC-BY 3.0): se orientan (cabeza a +z), se escalan a la talla real y reciben materiales PBR propios.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const b64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
export const SCENES = {}, ANIMS = {};
export async function loadAll(lod) { const G = window.PN_GLB || {}; const names = [...new Set(Object.keys(G).map((k) => k.replace(/_lod$/, '')))];
  await Promise.all(names.map((n) => new Promise((res) => { const k = lod && G[n + '_lod'] ? n + '_lod' : n; try { loader.parse(b64(G[k]), '', (g) => { SCENES[n] = g.scene; ANIMS[n] = g.animations; res(); }, () => res()); } catch (e) { res(); } })));
  return Object.keys(SCENES); }
// opts: L (m), yaw (rad para que la cabeza mire a +z), mat(original)->material, ground (apoyar en y=0), spine (eje de ondulación 0/1)
const Z8 = [0, 0, 0, 0, 0, 0, 0, 0];
// L de vida por instancia (root.userData.L): [giroCabeza, alzarCabeza, respiración, joroba|inclinación, aletas, cola, -, -]
export function make(name, { L, yaw = 0, pitch = 0, mat, ground = false, spine = null, smooth = true, life = true, up = false }) {
  const src = SCENES[name]; if (!src) return null;
  const geos = []; src.updateMatrixWorld(true);
  src.traverse((o) => { if (!o.isMesh) return; let g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const a = o.geometry.attributes[k]; if (!a) continue; const n = a.itemSize, arr = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let j = 0; j < n; j++) arr[i * n + j] = a.getComponent ? a.getComponent(i, j) : [a.getX(i), a.getY(i), a.getZ(i)][j]; g.setAttribute(k, new THREE.BufferAttribute(arr, n)); } if (o.geometry.index) g.setIndex(Array.from(o.geometry.index.array)); g.applyMatrix4(o.matrixWorld); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); geos.push({ g, m: o.material }); });
  const root = new THREE.Group(), inner = new THREE.Group(); root.add(inner); const U = { uPh: { value: 0 }, uAmp: { value: 0 }, uFreq: { value: 1 }, uL: { value: new THREE.Vector4() }, uL2: { value: new THREE.Vector4() } };
  const box = new THREE.Box3(); for (const { g } of geos) { g.rotateY(yaw); g.rotateX(pitch); g.computeBoundingBox(); box.union(g.boundingBox); }
  const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), s = L / size.z;
  for (const x of geos) { let g = x.g; g.translate(-c.x, ground ? -box.min.y : -c.y, -c.z); g.scale(s, s, s);
    if (!smooth && !g.attributes.normal) g.computeVertexNormals();
    if (smooth) { g.deleteAttribute('normal'); if (!(x.m && x.m.map)) g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4 * L); g.computeVertexNormals(); }
    const p = g.attributes.position, aT = new Float32Array(p.count); for (let i = 0; i < p.count; i++) aT[i] = p.getZ(i) / L + 0.5; g.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
    const m = mat(x.m); const pb = m.onBeforeCompile; const HH = size.y * s, WW = size.x * s, Y0 = ground ? 0 : -HH / 2, f = (v) => v.toFixed(5);
    // "vida": deformación de vértices común (cabeza que mira/levanta, respiración, joroba al galopar, aletas, cola) + ondulación de columna
    const LIFE = up ? `{ float h = (transformed.y - (${f(Y0)})) / ${f(HH)}; vec3 Q = transformed;
       float br = 1.0 + uL.z * sin(3.1416 * clamp(h, 0.0, 1.0)); Q.x *= br; Q.z *= br;
       float fw = smoothstep(${f(WW * 0.2)}, ${f(WW * 0.38)}, abs(Q.x)) * smoothstep(0.25, 0.42, h) * smoothstep(0.8, 0.66, h);
       vec2 pv = vec2(sign(Q.x) * ${f(WW * 0.2)}, ${f(Y0 + HH * 0.68)}); float a = uL2.x * fw * sign(Q.x); vec2 d = Q.xy - pv; Q.xy = pv + vec2(d.x * cos(a) - d.y * sin(a), d.x * sin(a) + d.y * cos(a));
       float hw = smoothstep(0.66, 0.84, h); float yp = ${f(Y0 + HH * 0.72)}; float ay = uL.x * hw; Q.xz = vec2(Q.x * cos(ay) + Q.z * sin(ay), -Q.x * sin(ay) + Q.z * cos(ay));
       float ap = uL.y * hw; vec2 e = vec2(Q.y - yp, Q.z); Q.y = yp + e.x * cos(ap) + e.y * sin(ap); Q.z = -e.x * sin(ap) + e.y * cos(ap);
       Q.z += uL.w * pow(clamp(h, 0.0, 1.0), 2.0) * ${f(HH * 0.25)}; transformed = Q; }`
     : `{ float t = aT; vec3 Q = transformed; float yc = ${f(Y0 + HH * 0.5)}; float st = sin(3.1416 * clamp(t, 0.0, 1.0));
       Q.xy = vec2(0.0, yc) + (Q.xy - vec2(0.0, yc)) * (1.0 + uL.z * st);
       Q.y += uL.w * st * ${f(L * 0.07)}; Q.z -= uL.w * (t - 0.5) * ${f(L * 0.06)};
       float fw = smoothstep(${f(WW * 0.2)}, ${f(WW * 0.42)}, abs(Q.x)) * smoothstep(0.42, 0.52, t) * smoothstep(0.8, 0.66, t);
       vec2 pv = vec2(sign(Q.x) * ${f(WW * 0.18)}, ${f(Y0 + HH * 0.35)}); float a = uL2.x * fw * sign(Q.x); vec2 d = Q.xy - pv; Q.xy = pv + vec2(d.x * cos(a) - d.y * sin(a), d.x * sin(a) + d.y * cos(a));
       float tw = smoothstep(0.32, 0.0, t); Q.x += uL2.y * tw * tw * ${f(L * 0.14)};
       float hw = smoothstep(0.6, 0.9, t); float z0 = ${f(L * 0.1)}, yp = ${f(Y0 + HH * 0.55)}; float ay = uL.x * hw; vec2 c = vec2(Q.x, Q.z - z0); Q.x = c.x * cos(ay) + c.y * sin(ay); Q.z = z0 - c.x * sin(ay) + c.y * cos(ay);
       float ap = uL.y * hw; vec2 e = vec2(Q.y - yp, Q.z - z0); Q.y = yp + e.x * cos(ap) + e.y * sin(ap); Q.z = z0 - e.x * sin(ap) + e.y * cos(ap); transformed = Q; }`;
    const SP = spine !== null ? ` float w = uAmp * pow(1.0 - aT, 1.8) * sin(uPh - aT * 4.0); transformed.${spine ? 'y' : 'x'} += w;` : '';
    m.onBeforeCompile = (sh, r) => { if (pb && pb.toString().length > 20) pb(sh, r); Object.assign(sh.uniforms, U); sh.vertexShader = 'attribute float aT; uniform float uPh, uAmp; uniform vec4 uL, uL2;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${life ? LIFE : ''}${SP}`); };
    { const k0 = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => ''; const key = 'pnlife' + name + (life ? 1 : 0) + spine + (up ? 'u' : ''); m.customProgramCacheKey = () => k0() + key; }
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; inner.add(mesh);
    if (life) mesh.onBeforeRender = function () { const r = this.parent && this.parent.parent, A = (r && r.userData.L) || Z8; U.uL.value.set(A[0], A[1], A[2], A[3]); U.uL2.value.set(A[4], A[5], A[6] || 0, A[7] || 0); this.material.uniformsNeedUpdate = true; }; }
  return { root, body: inner, U, fluke: new THREE.Group(), L, size: size.multiplyScalar(s) };
}

// v1.4: modelo con esqueleto y animación (oso CC-BY-SA). Devuelve root (posición/rumbo), body (inclinación) y mixer con el ciclo de marcha.
export function makeSkinned(name, { L, mat }) {
  const src = SCENES[name]; if (!src) return null; const o = skClone(src); const root = new THREE.Group(), body = new THREE.Group(), inner = new THREE.Group(); root.add(body); body.add(inner); inner.add(o);
  const mats = []; o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; if (mat) m.material = mat(m.material); mats.push(m.material); } });
  o.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(o, true), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), s = L / size.z;
  o.position.set(-c.x * s, -box.min.y * s, -c.z * s); o.scale.multiplyScalar(s);
  const mixer = new THREE.AnimationMixer(o), clip = (ANIMS[name] || [])[0]; let act = null, dur = 1; if (clip) { act = mixer.clipAction(clip); act.play(); dur = clip.duration; }
  const nb = []; o.traverse((b) => { if (b.isBone && /^spine\.?0(08|09|10|11)/.test(b.name)) nb.push(b); });
  return { root, body, inner, mixer, act, dur, legs: [], neck: new THREE.Object3D(), neckBones: nb, mats, size: size.multiplyScalar(s), skinned: true };
}
