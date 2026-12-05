// Animales con proporciones reales: cuerpos por "loft" de secciones anatómicas (no cápsulas), piel/pelaje por shader,
// pelaje por capas (shells) en el oso en escritorio, y movimiento tipo esqueleto (patas articuladas, ondulación de columna).
import * as THREE from 'three';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
// secciones: [t, medioAncho, medioAlto, yCentro]; eje a lo largo de +z (cabeza delante). Atributo aT = 0 cola → 1 cabeza.
export function loft(S, L, { seg = 18, n = 44, flat = 0 } = {}) {
  const at = (t) => { let i = 0; while (i < S.length - 2 && S[i + 1][0] < t) i++; const a = S[Math.max(0, i - 1)], b = S[i], c = S[i + 1], d = S[Math.min(S.length - 1, i + 2)]; const u = (t - b[0]) / ((c[0] - b[0]) || 1);
    const cr = (k) => { const p0 = a[k], p1 = b[k], p2 = c[k], p3 = d[k]; return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u); }; return [Math.max(0.002, cr(1)), Math.max(0.002, cr(2)), cr(3)]; };
  const pos = [], uv = [], aT = [], idx = [];
  for (let j = 0; j <= n; j++) { const t = j / n, [w, h, y] = at(t); for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; let sy = Math.cos(a); if (flat && sy < 0) sy *= 1 - flat; pos.push(Math.sin(a) * w, y + sy * h, (t - 0.5) * L); uv.push(i / seg, t); aT.push(t); } }
  for (let j = 0; j < n; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Ondulación de la columna en GPU. axis 0: lateral (peces), 1: vertical (cetáceos, focas nadando).
function spine(mat, U, axis) { mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
  sh.vertexShader = 'attribute float aT; uniform float uPh, uAmp, uFreq;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float w = uAmp * pow(1.0 - aT, 1.8) * sin(uPh - aT * 4.0); ${axis ? 'transformed.y += w;' : 'transformed.x += w;'}`); }; return mat; }
function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; }
const spots = (base, spot, n, ring) => tex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const x = Math.random() * w, y = Math.random() * h, r = 2 + Math.random() * 7; g.beginPath(); g.ellipse(x, y, r, r * 0.7, Math.random() * 3, 0, 7); if (ring) { g.strokeStyle = spot; g.lineWidth = 1.5; g.stroke(); } else { g.fillStyle = spot; g.fill(); } } });
const belly = (top, bot, mid = 0.5) => tex(64, 8, (g, w, h) => { const l = g.createLinearGradient(0, 0, w, 0); l.addColorStop(0, top); l.addColorStop(mid - 0.22, top); l.addColorStop(mid, bot); l.addColorStop(mid + 0.22, top); l.addColorStop(1, top); g.fillStyle = l; g.fillRect(0, 0, w, h); });
function limb(len, r0, r1, paw, mat) { const g = loft([[0, paw * 1.2, paw * 0.6, 0], [0.12, paw, paw * 0.8, 0], [0.3, r1, r1, 0], [0.75, r0 * 0.9, r0, 0], [1, r0 * 0.7, r0 * 0.7, 0]], len, { seg: 10, n: 12 }); g.rotateX(-Math.PI / 2); g.translate(0, len / 2, 0); g.translate(0, -len, 0); const m = new THREE.Mesh(g, mat); m.castShadow = true; const piv = new THREE.Group(); piv.add(m); return piv; }
function eye(r = 0.03) { return new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshPhysicalMaterial({ color: '#050505', roughness: 0.05, clearcoat: 1 })); }

// ---------- pelaje por capas ----------
export function furShells(geo, n, len, U, col, skin) { const out = [];
  for (let i = 1; i <= n; i++) { const m = new THREE.ShaderMaterial({ transparent: false, alphaToCoverage: true, side: THREE.FrontSide, uniforms: Object.assign({ uK: { value: i / n }, uLen: { value: len }, uCol: { value: new THREE.Color(col) } }, U),
    vertexShader: skin ? `#include <common>
#include <skinning_pars_vertex>
uniform float uK, uLen, uT; varying vec2 vUv; varying vec3 vN, vW; void main(){ vUv=uv; vec3 objectNormal = normal;
#include <skinbase_vertex>
#include <skinnormal_vertex>
vec3 transformed = position + normal*uK*uLen;
#include <skinning_vertex>
 vN=normalize(mat3(modelMatrix)*objectNormal); vW=(modelMatrix*vec4(transformed,1.0)).xyz + vec3(0.0,-1.0,0.0)*uK*uK*uLen*0.35; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.0); }` : 'uniform float uK, uLen, uT; varying vec2 vUv; varying vec3 vN, vW; void main(){ vUv=uv; vec3 p = position + normal*uK*uLen + vec3(0.0,-1.0,0.0)*uK*uK*uLen*0.35 + vec3(sin(uT*2.0+position.z*4.0),0.0,0.0)*uK*uK*uLen*0.15; vN=normalize(mat3(modelMatrix)*normal); vW=(modelMatrix*vec4(p,1.0)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.0); }',
    fragmentShader: `uniform float uK; uniform vec3 uCol, uSunDir, uSunCol, uZen, uHor; uniform float uNight; varying vec2 vUv; varying vec3 vN, vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      void main(){ vec2 cu = vUv*vec2(260.0, 520.0); vec2 c = floor(cu); float s = h(c); vec2 f = fract(cu)-0.5; float strand = 1.0 - smoothstep(0.25, 0.5, length(f)*(0.6+uK)); float a = clamp((s - uK*0.85) * 6.0, 0.0, 1.0) * strand; if (a < 0.02) discard;
        float lam = dot(vN, uSunDir)*0.5+0.5; lam = lam*lam; vec3 Vv=normalize(cameraPosition-vW); float rim = pow(1.0-max(dot(Vv,vN),0.0),2.0);
        float sky = 0.75 + 0.25*vN.y; vec3 col = uCol*(0.72+0.28*uK)*(uSunCol*lam*0.85 + mix(uHor,vec3(1.0),0.4)*1.0*sky) + uSunCol*rim*0.2*uK + vec3(0.04,0.025,0.0)*uK;
        col = mix(col, col*vec3(1.0,0.97,0.88), 0.4) * 1.35; gl_FragColor=vec4(col,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }); const s = skin ? new THREE.SkinnedMesh(geo, m) : new THREE.Mesh(geo, m); if (skin) { s.bind(skin.skeleton, skin.bindMatrix); s.frustumCulled = false; } s.renderOrder = i; out.push(s); }
  return out; }

// ---------- oso polar (2.4 m, 1.3 m a la cruz) — v1.4: proporciones de foto de referencia ----------
// cuello largo y grueso, cabeza pequeña y baja, grupa más alta que la cruz, patas gruesas como columnas con "faldón" de pelo, patas delanteras enormes.
function shells(target, geo, n, len, U, col) { if (n) for (const s of furShells(geo, n, len, U, col)) target.add(s); }
function wetEye(r) { const g = new THREE.Group(); const e = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshPhysicalMaterial({ color: '#1a0f08', roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0, ior: 1.4, specularIntensity: 1 })); g.add(e);
  const hl = new THREE.Mesh(new THREE.SphereGeometry(r * 0.28, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' })); hl.position.set(r * 0.35, r * 0.4, r * 0.75); g.add(hl); return g; }
function pad(r, mat) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), mat); m.scale.set(r, r * 0.25, r * 1.2); return m; }
function thickLimb(len, top, mid, paw, mat, U, sh, col) { const g = loft([[0, paw * 1.1, paw * 0.55, paw * 0.25], [0.07, paw * 1.15, paw * 0.85, paw * 0.1], [0.2, mid * 0.8, mid * 0.85, 0], [0.5, mid * 1.0, mid * 1.05, 0], [0.8, top * 1.05, top * 1.2, 0], [1, top * 0.95, top * 1.05, 0]], len, { seg: 22, n: 26 });
  g.rotateX(-Math.PI / 2); g.translate(0, -len / 2, 0); const m = new THREE.Mesh(g, mat); m.castShadow = true; const piv = new THREE.Group(); piv.add(m); shells(m, g, sh, 0.035, U, col);
  const pm = new THREE.MeshStandardMaterial({ color: '#7a7066', roughness: 0.95 }); const p0 = pad(paw * 0.42, pm); p0.position.set(0, -len - paw * 0.03, 0); piv.add(p0); return piv; }
export function polarBear(scale, U, shellsN) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); const COL = '#f1e9d6';
  const fur = new THREE.MeshPhysicalMaterial({ color: '#efe6d0', roughness: 0.9, sheen: 1, sheenColor: new THREE.Color('#fff4dc'), sheenRoughness: 0.75 });
  // torso: z de -0.95 (grupa) a +0.95 (cruz); grupa alta y redonda, vientre profundo
  const tg = loft([[0, 0.02, 0.02, 1.12], [0.02, 0.2, 0.2, 1.14], [0.07, 0.35, 0.36, 1.12], [0.17, 0.45, 0.47, 1.07], [0.4, 0.48, 0.52, 1.0], [0.62, 0.47, 0.52, 0.98], [0.8, 0.43, 0.49, 1.02], [0.92, 0.34, 0.41, 1.06], [0.985, 0.2, 0.27, 1.08], [1, 0.02, 0.02, 1.08]], 1.9, { seg: 32, n: 48 });
  const torso = new THREE.Mesh(tg, fur); torso.castShadow = true; body.add(torso); shells(torso, tg, shellsN, 0.032, U, COL);
  // cuello largo y grueso que baja hacia la cabeza
  const neck = new THREE.Group(); neck.position.set(0, 1.12, 0.84); body.add(neck);
  const ng = loft([[0, 0.3, 0.4, 0.02], [0.35, 0.25, 0.32, -0.01], [0.7, 0.2, 0.26, -0.04], [1, 0.17, 0.22, -0.07]], 0.7, { seg: 26, n: 18 }); const nm = new THREE.Mesh(ng, fur); nm.position.z = 0.16; nm.castShadow = true; neck.add(nm); shells(nm, ng, shellsN >> 1, 0.04, U, COL);
  const head = new THREE.Group(); head.position.set(0, -0.05, 0.56); head.scale.setScalar(1.22); neck.add(head);
  // cabeza: cráneo ancho y bajo, hocico largo y recto (perfil "romano")
  const hg = loft([[0, 0.17, 0.18, 0.02], [0.2, 0.19, 0.19, 0.02], [0.45, 0.16, 0.15, -0.01], [0.7, 0.1, 0.1, -0.04], [0.9, 0.075, 0.07, -0.05], [1, 0.04, 0.035, -0.05]], 0.5, { seg: 24, n: 28 });
  const hm = new THREE.Mesh(hg, fur); hm.position.z = 0.12; hm.castShadow = true; head.add(hm); shells(hm, hg, Math.max(2, shellsN >> 2), 0.02, U, COL);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 18, 12), new THREE.MeshPhysicalMaterial({ color: '#141210', roughness: 0.35, clearcoat: 0.9, clearcoatRoughness: 0.2 })); nose.position.set(0, -0.025, 0.37); nose.scale.set(1.15, 0.75, 0.6); head.add(nose);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 20, Math.PI), nose.material); lip.position.set(0, -0.07, 0.33); lip.rotation.set(Math.PI / 2 + 0.3, 0, Math.PI); head.add(lip);
  for (const s of [-1, 1]) { const e = wetEye(0.016); e.position.set(s * 0.09, 0.07, 0.13); head.add(e);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 10), fur); ear.scale.set(1, 0.9, 0.55); ear.position.set(s * 0.11, 0.19, -0.05); ear.rotation.y = s * 0.3; head.add(ear); }
  // patas: delanteras algo más cortas (grupa alta), gruesas y peludas
  const legs = []; for (const [x, z, f] of [[-0.25, 0.62, 1], [0.25, 0.62, 1], [-0.26, -0.6, 0], [0.26, -0.6, 0]]) { const l = thickLimb(f ? 0.98 : 1.04, f ? 0.17 : 0.18, f ? 0.19 : 0.19, f ? 0.2 : 0.18, fur, U, shellsN >> 1, COL); l.position.set(x, f ? 0.98 : 1.04, z); body.add(l); legs.push({ l, ph: (f ? 0 : Math.PI) + (x > 0 ? Math.PI * 0.5 : 0) }); }
  { const tl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), fur); tl.scale.set(1, 0.8, 0.7); tl.position.set(0, 1.02, -0.97); body.add(tl); }
  root.scale.setScalar(scale); return { root, body, neck, head, legs, mats: [fur] };
}
// marcha lateral (como los osos reales): patas del mismo lado casi en fase; balanceo de hombros y cabeza
const _AX = new THREE.Vector3(1, 0, 0);
export function walkPose(a, phase, speed, swim) { const k = Math.min(1, speed);
  if (a.skinned) { const f = (((phase / (Math.PI * 2)) % 1) + 1) % 1; if (a.act) { a.act.time = f * a.dur; a.mixer.update(0); } if (a.neckBones && a.neck) { const lw = (window.__lower ?? a.neck.rotation.x) * (window.__lsign ?? 1); for (const b of a.neckBones) b.rotateOnAxis(window.__lax || _AX, lw / a.neckBones.length); a.neck.rotation.x *= 0.9; } a.body.position.y = swim ? -0.75 * (a.size.y / 1.3) : 0; a.inner.scale.y = 1 + Math.sin(performance.now() * 0.0021) * 0.008; return; }
  for (const g of a.legs) { const sw = Math.sin(phase + g.ph); g.l.rotation.x = sw * 0.32 * k * (swim ? 1.4 : 1); g.l.position.y = (g.y0 ?? (g.y0 = g.l.position.y)) + Math.max(0, Math.cos(phase + g.ph)) * 0.05 * k; }
  a.body.position.y = swim ? -0.75 : Math.abs(Math.sin(phase)) * 0.025 * k; a.body.rotation.z += Math.sin(phase) * 0.035 * k; a.body.rotation.y = Math.sin(phase) * 0.03 * k;
  if (a.neck) a.neck.rotation.x = (a.head ? -0.12 : 0.1) + Math.sin(phase * 2) * 0.04 * k - (swim ? 0.35 : 0); if (a.neck) a.neck.rotation.y = Math.sin(phase) * 0.06 * k; }

// ---------- zorro ártico (compacto, orejas cortas redondeadas, hocico corto, cola enorme) ----------
export function arcticFox(U, shellsN = 0) { const root = new THREE.Group(), body = new THREE.Group(); root.add(body); const COL = '#f7f5f1';
  const fur = new THREE.MeshPhysicalMaterial({ color: '#f4f2ee', roughness: 0.95, sheen: 1, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.8 });
  const tg2 = loft([[0, 0.01, 0.01, 0.26], [0.05, 0.09, 0.1, 0.26], [0.25, 0.145, 0.16, 0.25], [0.6, 0.15, 0.175, 0.24], [0.85, 0.13, 0.16, 0.27], [0.97, 0.08, 0.1, 0.29], [1, 0.01, 0.01, 0.29]], 0.44, { seg: 24, n: 24 }); const t = new THREE.Mesh(tg2, fur); t.castShadow = true; body.add(t); shells(t, tg2, shellsN, 0.03, U, COL);
  const neck = new THREE.Group(); neck.position.set(0, 0.36, 0.22); neck.scale.setScalar(1.15); body.add(neck); { const rg = loft([[0, 0.13, 0.14, 0], [0.5, 0.12, 0.125, 0.04], [1, 0.085, 0.09, 0.08]], 0.2, { seg: 20, n: 20 }); const ruff = new THREE.Mesh(rg, fur); ruff.position.set(0, 0.26, 0.14); ruff.rotation.x = -0.45; body.add(ruff); shells(ruff, rg, shellsN, 0.03, U, COL); } 
  const hg = loft([[0, 0.06, 0.07, -0.02], [0.15, 0.095, 0.09, 0], [0.45, 0.1, 0.09, 0], [0.68, 0.06, 0.052, -0.02], [0.88, 0.032, 0.028, -0.03], [1, 0.012, 0.012, -0.032]], 0.15, { seg: 18, n: 20 }); const h = new THREE.Mesh(hg, fur); h.position.z = 0.07; neck.add(h); shells(h, hg, Math.max(3, shellsN), 0.014, U, COL);
  for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 10), fur); ear.scale.set(0.85, 1.3, 0.45); ear.position.set(s * 0.06, 0.085, -0.01); ear.rotation.z = -s * 0.45; ear.rotation.z = -s * 0.3; neck.add(ear);
    const e = wetEye(0.0105); e.position.set(s * 0.036, 0.022, 0.085); neck.add(e); }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), new THREE.MeshPhysicalMaterial({ color: '#111', roughness: 0.3, clearcoat: 1 })); nose.position.set(0, -0.022, 0.142); neck.add(nose);
  const tgT = loft([[0, 0.03, 0.03, 0], [0.25, 0.09, 0.09, 0], [0.6, 0.11, 0.11, 0], [0.9, 0.07, 0.07, 0], [1, 0.015, 0.015, 0]], 0.4, { seg: 18, n: 20 }); const tail = new THREE.Mesh(tgT, fur); tail.position.set(0, 0.18, -0.36); tail.rotation.x = 0.45; body.add(tail); shells(tail, tgT, shellsN, 0.03, U, COL);
  const legs = []; for (const [x, z, f] of [[-0.06, 0.17, 1], [0.06, 0.17, 1], [-0.065, -0.16, 0], [0.065, -0.16, 0]]) { const l = thickLimb(0.22, 0.055, 0.04, 0.034, fur, U, Math.max(2, shellsN >> 1), COL); l.position.set(x * 1.05, 0.22, z * 0.85); body.add(l); legs.push({ l, ph: (f ? 0 : Math.PI) + (x > 0 ? Math.PI * 0.5 : 0) }); }
  return { root, body, neck, legs, tail, mats: [fur] }; }

// ---------- focas, morsa (en hielo) ----------
export function seal(kind, U) { const bearded = kind === 'bearded', L = bearded ? 2.3 : 1.4, w = bearded ? 0.36 : 0.24;
  const map = bearded ? spots('#8d7a68', '#6d5c4e', 40) : spots('#7c8790', '#c5ccd2', 160, true);
  const m = spine(new THREE.MeshPhysicalMaterial({ map, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 }), Object.assign({ uPh: { value: 0 }, uAmp: { value: 0.0 }, uFreq: { value: 1 } }), 1);
  const g = loft([[0, 0.03, 0.02, 0], [0.08, w * 0.45, w * 0.35, 0], [0.3, w * 0.95, w * 0.8, 0.02], [0.55, w, w * 0.85, 0.03], [0.78, w * 0.75, w * 0.7, 0.04], [0.86, w * 0.55, w * 0.52, 0.06], [0.95, w * 0.5, w * 0.45, 0.07], [1, w * 0.1, w * 0.1, 0.06]], L, { seg: 18, n: 36, flat: 0.35 });
  const b = new THREE.Mesh(g, m); b.castShadow = true; b.position.y = w * 0.75; const root = new THREE.Group(); root.add(b);
  const fl = new THREE.MeshStandardMaterial({ color: bearded ? '#5e4f42' : '#545e66', roughness: 0.5 });
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), fl); f.scale.set(w * 0.5, 0.03, w * 0.25); f.position.set(s * w * 0.95, 0.08, L * 0.15); f.rotation.y = s * 0.5; root.add(f);
    const hf = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), fl); hf.scale.set(w * 0.35, 0.03, w * 0.5); hf.position.set(s * w * 0.18, w * 0.7, -L * 0.52); root.add(hf);
    const e = eye(w * 0.12); e.position.set(s * w * 0.32, w * 0.75 + w * 0.5, L * 0.44); root.add(e); }
  if (bearded) { const wh = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([...Array(16)].flatMap((_, i) => { const s = i % 2 ? 1 : -1, k = (i >> 1) * 0.02; return [v3(s * 0.05, w * 0.75 + 0.03 - k, L * 0.5), v3(s * 0.22, w * 0.75 - 0.08 - k * 2, L * 0.5 + 0.05)]; })), new THREE.LineBasicMaterial({ color: '#e8dccb' })); root.add(wh); }
  return { root, body: b, U: m, L }; }
export function walrus(U) { const L = 3.1, w = 0.86; const map = tex(256, 256, (g, W, H) => { g.fillStyle = '#a77560'; g.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(90,50,40,${Math.random() * 0.35})`; g.beginPath(); const x = Math.random() * W, y = Math.random() * H; g.moveTo(x, y); g.lineTo(x + 6 + Math.random() * 14, y + (Math.random() - 0.5) * 3); g.stroke(); } g.fillStyle = 'rgba(230,150,140,.25)'; g.fillRect(W * 0.35, 0, W * 0.3, H); });
  const m = new THREE.MeshPhysicalMaterial({ map, roughness: 0.7, sheen: 0.35, sheenColor: new THREE.Color('#ffd0c0') });
  const g = loft([[0, 0.05, 0.04, 0], [0.1, w * 0.5, w * 0.35, 0], [0.35, w, w * 0.8, 0.05], [0.6, w * 1.05, w * 0.9, 0.1], [0.82, w * 0.8, w * 0.8, 0.2], [0.92, w * 0.55, w * 0.52, 0.3], [1, w * 0.3, w * 0.3, 0.3]], L, { seg: 22, n: 40, flat: 0.3 });
  const b = new THREE.Mesh(g, m); b.castShadow = true; b.position.y = w * 0.7; const root = new THREE.Group(); root.add(b);
  const tusk = new THREE.MeshPhysicalMaterial({ color: '#f1e8d2', roughness: 0.3, clearcoat: 0.5 });
  for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.75, 14), tusk); t.position.set(s * 0.1, w * 0.7 - 0.12, L * 0.53); t.rotation.x = Math.PI - 0.12; t.rotation.z = s * 0.06; root.add(t); const e = eye(0.022); e.position.set(s * 0.27, w * 0.7 + 0.4, L * 0.43); root.add(e);
    const f = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), m); f.scale.set(0.32, 0.06, 0.2); f.position.set(s * 0.72, 0.1, L * 0.2); root.add(f); }
  const mus = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), m); mus.scale.set(1.45, 0.9, 0.8); mus.position.set(0, w * 0.7 + 0.18, L * 0.52); root.add(mus);
  { const pts = []; for (let i = 0; i < 70; i++) { const s = i % 2 ? 1 : -1, a = (i >> 1) / 35, x = s * (0.04 + a * 0.26), y = w * 0.7 + 0.24 - a * 0.18 * Math.random(); pts.push(new THREE.Vector3(x, y, L * 0.52 + 0.14 - a * 0.05), new THREE.Vector3(x * 1.08, y - 0.1, L * 0.52 + 0.2 - a * 0.05)); } root.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#e9dcc4' }))); }
  const head = mus;
  return { root, body: b, mat: m }; }

// ---------- cetáceos y peces ----------
function cetacean({ L, S, map, rough = 0.3, flip = 0.12, fluke = 0.25, color }) {
  const U2 = { uPh: { value: 0 }, uAmp: { value: L * 0.04 }, uFreq: { value: 1 } };
  const m = spine(new THREE.MeshPhysicalMaterial({ map, color: color || '#ffffff', roughness: rough, clearcoat: 0.5, clearcoatRoughness: 0.25 }), U2, 1);
  const g = loft(S, L, { seg: 22, n: 48 }); const b = new THREE.Mesh(g, m); b.castShadow = true; const root = new THREE.Group(); root.add(b);
  const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.bezierCurveTo(L * fluke * 0.6, -L * 0.02, L * fluke, -L * fluke * 0.35, L * fluke * 1.05, -L * fluke * 0.5); fs.bezierCurveTo(L * fluke * 0.6, -L * fluke * 0.28, L * fluke * 0.25, -L * fluke * 0.3, 0, -L * fluke * 0.12); fs.bezierCurveTo(-L * fluke * 0.25, -L * fluke * 0.3, -L * fluke * 0.6, -L * fluke * 0.28, -L * fluke * 1.05, -L * fluke * 0.5); fs.bezierCurveTo(-L * fluke, -L * fluke * 0.35, -L * fluke * 0.6, -L * 0.02, 0, 0);
  const fg = new THREE.ShapeGeometry(fs, 12); fg.rotateX(-Math.PI / 2); const flk = new THREE.Mesh(fg, m.clone()); flk.material.side = THREE.DoubleSide; flk.material.onBeforeCompile = () => {}; const fp = new THREE.Group(); fp.position.z = -L * 0.49; fp.add(flk); root.add(fp);
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), flk.material); f.scale.set(L * flip, L * 0.008, L * flip * 0.4); f.position.set(s * L * 0.11, -L * 0.05, L * 0.22); f.rotation.set(0.2, s * 0.5, s * -0.5); root.add(f); }
  return { root, body: b, U: U2, fluke: fp, L };
}
export function beluga() { const L = 4.5; const map = tex(64, 64, (g) => { g.fillStyle = '#f2f4f2'; g.fillRect(0, 0, 64, 64); });
  const c = cetacean({ L, map, rough: 0.25, S: [[0, 0.04, 0.02, 0], [0.12, 0.16, 0.13, 0], [0.4, 0.5, 0.5, 0.02], [0.66, 0.6, 0.58, 0.02], [0.82, 0.44, 0.46, 0.02], [0.9, 0.4, 0.45, 0.06], [0.96, 0.33, 0.36, 0.02], [1, 0.08, 0.08, -0.08]], flip: 0.1, fluke: 0.2 });
  for (const s of [-1, 1]) { const e = eye(0.04); e.position.set(s * 0.33, 0.02, L * 0.38); c.root.add(e); } return c; }
export function narwhal() { const L = 4.5; const map = spots('#9aa3a8', '#2f363b', 260);
  const c = cetacean({ L, map, rough: 0.3, S: [[0, 0.04, 0.02, 0], [0.12, 0.15, 0.12, 0], [0.4, 0.48, 0.5, 0], [0.66, 0.56, 0.56, 0], [0.86, 0.42, 0.42, 0], [0.96, 0.28, 0.28, -0.02], [1, 0.06, 0.06, -0.04]], flip: 0.09, fluke: 0.22 });
  const tg = new THREE.ConeGeometry(0.05, 2.2, 12, 24); const tp = tg.attributes.position; for (let i = 0; i < tp.count; i++) { const y = tp.getY(i), a = Math.atan2(tp.getZ(i), tp.getX(i)), r = Math.hypot(tp.getX(i), tp.getZ(i)) * (1 + 0.15 * Math.sin(a * 2 + y * 18)); tp.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r); } tg.computeVertexNormals();
  const tusk = new THREE.Mesh(tg, new THREE.MeshPhysicalMaterial({ color: '#eee6d0', roughness: 0.35, clearcoat: 0.6 })); tusk.rotation.x = Math.PI / 2; tusk.position.set(0.05, -0.05, L * 0.5 + 1.08); c.root.add(tusk);
  for (const s of [-1, 1]) { const e = eye(0.035); e.position.set(s * 0.3, -0.02, L * 0.36); c.root.add(e); } return c; }
export function bowhead() { const L = 15; const map = tex(256, 64, (g, w, h) => { g.fillStyle = '#121518'; g.fillRect(0, 0, w, h); const l = g.createLinearGradient(0, 0, w, 0); g.fillStyle = '#e8e8e4'; for (let i = 0; i < 40; i++) { g.globalAlpha = 0.7; g.beginPath(); g.ellipse(w * 0.5 + (Math.random() - 0.5) * 40, h * (0.82 + Math.random() * 0.15), 6 + Math.random() * 14, 3 + Math.random() * 4, 0, 0, 7); g.fill(); } });
  const c = cetacean({ L, map, rough: 0.35, S: [[0, 0.1, 0.06, 0], [0.12, 0.5, 0.35, 0], [0.35, 1.7, 1.7, 0], [0.55, 2.0, 2.0, 0.1], [0.68, 1.9, 2.1, 0.35], [0.82, 1.6, 2.0, 0.5], [0.93, 1.0, 1.45, 0.4], [1, 0.25, 0.4, 0.2]], flip: 0.1, fluke: 0.28 });
  for (const s of [-1, 1]) { const e = eye(0.09); e.position.set(s * 1.55, -0.6, L * 0.2); c.root.add(e); } return c; }
export function codSchool(n, tier) { const g = loft([[0, 0.002, 0.03, 0], [0.08, 0.008, 0.025, 0], [0.25, 0.025, 0.045, 0], [0.6, 0.035, 0.06, 0.005], [0.9, 0.025, 0.04, 0], [1, 0.005, 0.01, -0.005]], 0.3, { seg: 10, n: 16 });
  const U2 = { uPh: { value: 0 }, uAmp: { value: 0.05 }, uFreq: { value: 1 } };
  const m = new THREE.MeshStandardMaterial({ color: '#b8a98a', metalness: 0.45, roughness: 0.35 });
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U2); sh.vertexShader = 'attribute float aT; uniform float uPh, uAmp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float ip = float(gl_InstanceID)*1.37; transformed.x += uAmp*pow(1.0-aT,1.6)*sin(uPh*1.6+ip-aT*5.0);'); };
  const im = new THREE.InstancedMesh(g, m, n); im.frustumCulled = false; return { im, U: U2 }; }
export function bird(kind) { const tern = kind === 'tern'; const root = new THREE.Group(); const w = new THREE.MeshStandardMaterial({ color: tern ? '#f4f6f8' : '#f0f2f4', roughness: 0.7, side: THREE.DoubleSide });
  const g = new THREE.Mesh(loft([[0, 0.01, 0.01, 0], [0.2, 0.04, 0.03, 0], [0.55, 0.06, 0.06, 0], [0.85, 0.045, 0.045, 0.01], [1, 0.01, 0.01, 0.01]], tern ? 0.34 : 0.45, { seg: 10, n: 14 }), w); root.add(g);
  if (tern) { const cap = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 6, 0, 6.3, 0, 1.5), new THREE.MeshStandardMaterial({ color: '#111' })); cap.position.set(0, 0.012, 0.15); root.add(cap); }
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.06, 6), new THREE.MeshStandardMaterial({ color: tern ? '#d22' : '#e8c040' })); beak.rotation.x = Math.PI / 2; beak.position.z = (tern ? 0.17 : 0.24) + 0.02; root.add(beak);
  const wings = []; for (const s of [-1, 1]) { const sh = new THREE.Shape(); const sp = tern ? 0.4 : 0.55; sh.moveTo(0, 0.05); sh.quadraticCurveTo(s * sp * 0.6, 0.06, s * sp, -0.05); sh.quadraticCurveTo(s * sp * 0.5, -0.06, 0, -0.07); const wm = new THREE.Mesh(new THREE.ShapeGeometry(sh, 6), kind === 'gull' ? new THREE.MeshStandardMaterial({ color: '#b8c0c8', roughness: 0.7, side: THREE.DoubleSide }) : w); wm.rotation.x = -Math.PI / 2; const p = new THREE.Group(); p.add(wm); root.add(p); wings.push({ p, s }); }
  return { root, wings }; }
export function owl() { const root = new THREE.Group(); const map = spots('#f6f6f2', '#3a3530', 140); const m = new THREE.MeshPhysicalMaterial({ map, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color('#fff'), side: THREE.DoubleSide });
  const b = new THREE.Mesh(loft([[0, 0.02, 0.02, 0], [0.25, 0.12, 0.1, 0], [0.6, 0.16, 0.15, 0], [0.88, 0.14, 0.14, 0.02], [1, 0.03, 0.03, 0.02]], 0.6, { seg: 14, n: 16 }), m); root.add(b);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), new THREE.MeshPhysicalMaterial({ color: '#f2c200', emissive: '#553300', clearcoat: 1, roughness: 0.1 })); e.position.set(s * 0.06, 0.06, 0.29); root.add(e); }
  const wings = []; for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(0, 0.12); sh.bezierCurveTo(s * 0.4, 0.14, s * 0.7, 0.02, s * 0.75, -0.08); sh.bezierCurveTo(s * 0.5, -0.12, s * 0.25, -0.16, 0, -0.14); const wm = new THREE.Mesh(new THREE.ShapeGeometry(sh, 8), m); wm.rotation.x = -Math.PI / 2; const p = new THREE.Group(); p.add(wm); root.add(p); wings.push({ p, s }); }
  return { root, wings }; }
export function flap(b, t, amp = 0.6) { for (const w of b.wings) { const ph = w.s * 0.18; const a = Math.sin(t + ph); const a2 = Math.sin(t * 2.1 + ph * 1.7); w.p.rotation.z = w.s * (a * amp * 0.85 + a2 * amp * 0.12); w.p.rotation.y = w.s * a * amp * 0.08; w.p.rotation.x = -Math.abs(a) * amp * 0.1; } }
