// v1.5: zorro ártico de UNA sola malla: cuerpo definido como campo de distancia (SDF) con uniones suaves,
// convertido en malla con marching cubes y pesado (skinning) a 7 huesos: cuerpo, cuello/cabeza, cola y 4 patas.
import * as THREE from 'three';
import { edgeTable, triTable } from 'three/examples/jsm/objects/MarchingCubes.js';
import { furShells } from './creatures.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// partes: 0 cuerpo, 1 cuello/cabeza, 2 cola, 3..6 patas (dI, dD, tI, tD)
function prims() { const P = [];
  const ell = (c, r, g, k = 0.04) => P.push({ t: 0, c, r, g, k });
  const cap = (a, b, ra, rb, g, k = 0.03) => P.push({ t: 1, a, b, ra, rb, g, k });
  ell(V(0, 0.255, -0.01), V(0.118, 0.13, 0.19), 0);           // tronco
  ell(V(0, 0.245, 0.13), V(0.105, 0.13, 0.12), 0);             // pecho
  for (const s of [-1, 1]) ell(V(s * 0.055, 0.245, -0.12), V(0.068, 0.1, 0.095), 0, 0.05); // ancas
  ell(V(0, 0.315, 0.215), V(0.095, 0.105, 0.1), 1, 0.05);      // gorguera / cuello
  ell(V(0, 0.36, 0.285), V(0.072, 0.066, 0.07), 1, 0.04);      // cráneo
  for (const s of [-1, 1]) ell(V(s * 0.04, 0.338, 0.3), V(0.045, 0.04, 0.045), 1, 0.03); // mejillas
  cap(V(0, 0.352, 0.31), V(0, 0.337, 0.392), 0.034, 0.015, 1, 0.025); // hocico
  for (const s of [-1, 1]) cap(V(s * 0.043, 0.39, 0.268), V(s * 0.062, 0.455, 0.258), 0.03, 0.008, 1, 0.012); // orejas
  const L = [[-1, 0.14], [1, 0.14], [-1, -0.12], [1, -0.12]];
  L.forEach(([s, z], i) => { const f = z > 0; cap(V(s * 0.052, f ? 0.2 : 0.21, z + (f ? 0 : 0.02)), V(s * 0.052, 0.03, z + (f ? 0.01 : -0.01)), f ? 0.04 : 0.046, 0.026, 3 + i, 0.03);
    ell(V(s * 0.052, 0.02, z + (f ? 0.025 : 0.005)), V(0.026, 0.02, 0.036), 3 + i, 0.015); });
  cap(V(0, 0.25, -0.2), V(0, 0.18, -0.37), 0.045, 0.08, 2, 0.04); cap(V(0, 0.18, -0.37), V(0, 0.11, -0.53), 0.08, 0.025, 2, 0.04); // cola tupida
  return P; }
function dPrim(p, q, T) { if (p.t === 0) { const x = (q.x - p.c.x) / p.r.x, y = (q.y - p.c.y) / p.r.y, z = (q.z - p.c.z) / p.r.z; const k0 = Math.hypot(x, y, z); const k1 = Math.hypot(x / p.r.x, y / p.r.y, z / p.r.z); return k0 * (k0 - 1) / (k1 || 1e-6); }
  T.subVectors(q, p.a); const ba = p.b.clone().sub(p.a); const h = Math.min(1, Math.max(0, T.dot(ba) / ba.lengthSq())); return T.sub(ba.multiplyScalar(h)).length() - (p.ra + (p.rb - p.ra) * h); }
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export function arcticFoxSDF(U, shellsN = 0, step = 0.006) {
  const P = prims(), T = new THREE.Vector3(), Q = new THREE.Vector3();
  const field = (x, y, z) => { Q.set(x, y, z); let d = 1e9; for (const p of P) d = smin(d, dPrim(p, Q, T), p.k); return d; };
  const x0 = -0.14, y0 = -0.01, z0 = -0.66, nx = Math.ceil(0.28 / step) + 1, ny = Math.ceil(0.48 / step) + 1, nz = Math.ceil(1.1 / step) + 1;
  const F = new Float32Array(nx * ny * nz); const id = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[id(i, j, k)] = field(x0 + i * step, y0 + j * step, z0 + k * step);
  const pos = [], idx = [], emap = new Map(); const co = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], ed = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  const vert = (i, j, k, e) => { const [a, b] = ed[e], A = co[a], B = co[b]; const ia = id(i + A[0], j + A[1], k + A[2]), ib = id(i + B[0], j + B[1], k + B[2]); const key = ia < ib ? ia * 1e7 + ib : ib * 1e7 + ia; let v = emap.get(key); if (v !== undefined) return v;
    const fa = F[ia], fb = F[ib], t = fa / (fa - fb); v = pos.length / 3; pos.push(x0 + (i + A[0] + (B[0] - A[0]) * t) * step, y0 + (j + A[1] + (B[1] - A[1]) * t) * step, z0 + (k + A[2] + (B[2] - A[2]) * t) * step); emap.set(key, v); return v; };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let c = 0; for (let n = 0; n < 8; n++) if (F[id(i + co[n][0], j + co[n][1], k + co[n][2])] < 0) c |= 1 << n; if (!edgeTable[c]) continue;
    const o = c * 16; for (let t = 0; triTable[o + t] !== -1; t += 3) idx.push(vert(i, j, k, triTable[o + t]), vert(i, j, k, triTable[o + t + 2]), vert(i, j, k, triTable[o + t + 1])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  // normales por gradiente del campo; uv para las capas de pelo; pesos de skinning por distancia a cada grupo
  const nv = pos.length / 3, nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), e = step * 0.5;
  for (let v = 0; v < nv; v++) { const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]; const n = V(field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)).normalize(); nor.set([n.x, n.y, n.z], v * 3);
    uv[v * 2] = (x * 1.3 + z * 0.9) * 1.6; uv[v * 2 + 1] = (y * 1.4 + z * 0.4) * 1.6;
    Q.set(x, y, z); const dg = new Array(7).fill(1e9); for (const p of P) dg[p.g] = Math.min(dg[p.g], dPrim(p, Q, T)); const dm = Math.min(...dg);
    const w = dg.map((d, gi) => Math.exp(-(d - dm) / (gi >= 3 ? 0.008 : 0.016))); const ord = w.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]).slice(0, 4); const s = ord.reduce((a, b) => a + b[0], 0);
    ord.forEach(([x, i], k) => { si[v * 4 + k] = i; sw[v * 4 + k] = x / s; }); }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  // huesos
  const B = [V(0, 0.25, 0), V(0, 0.3, 0.17), V(0, 0.25, -0.19), V(-0.052, 0.2, 0.14), V(0.052, 0.2, 0.14), V(-0.052, 0.21, -0.1), V(0.052, 0.21, -0.1)];
  const bones = B.map(() => new THREE.Bone()); bones[0].position.copy(B[0]); for (let i = 1; i < 7; i++) { bones[i].position.copy(B[i]).sub(B[0]); bones[0].add(bones[i]); }
  const fur = new THREE.MeshPhysicalMaterial({ color: '#f4f2ee', roughness: 0.95, sheen: 1, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.8 });
  const mesh = new THREE.SkinnedMesh(g, fur); mesh.add(bones[0]); mesh.bind(new THREE.Skeleton(bones)); mesh.castShadow = true; mesh.frustumCulled = false;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.add(mesh);
  if (shellsN) for (const s of furShells(g, shellsN, 0.013, U, '#f7f5f1', { skeleton: mesh.skeleton, bindMatrix: mesh.bindMatrix })) body.add(s);
  // ojos y nariz pegados al hueso del cuello
  const nb = bones[1], loc = (x, y, z) => V(x, y, z).sub(B[1]);
  const eyeM = new THREE.MeshPhysicalMaterial({ color: '#2a1a0c', roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0 });
  for (const s of [-1, 1]) { const ey = new THREE.Mesh(new THREE.SphereGeometry(0.011, 14, 10), eyeM); ey.position.copy(loc(s * 0.046, 0.375, 0.347)); ey.scale.set(1, 0.8, 0.6); nb.add(ey);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.0025, 6, 4), new THREE.MeshBasicMaterial({ color: '#fff' })); hl.position.copy(ey.position).add(V(s * 0.002, 0.004, 0.006)); nb.add(hl); }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 14, 10), new THREE.MeshPhysicalMaterial({ color: '#111', roughness: 0.3, clearcoat: 1 })); nose.scale.set(1.15, 0.85, 0.8); nose.position.copy(loc(0, 0.344, 0.414)); nb.add(nose);
  const legs = [3, 4, 5, 6].map((i) => ({ l: bones[i], ph: (i < 5 ? 0 : Math.PI) + (i % 2 ? 0 : Math.PI * 0.5) }));
  return { root, body, neck: nb, legs, tail: bones[2], mats: [fur], mesh, tris: idx.length / 3 };
}
