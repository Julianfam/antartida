// Antártida — v1.6. Vida en especies: jorobada (boca/cámara), breach orca, elefante, págalo, Weddell, kril/peces sueltos, petrel.
import { isEN, t, nf, setLang, applyDOM, LANG } from './i18n.js';
import * as THREE from 'three';
import { look, breath, burst, setL, hash } from './life.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { U, R0, makeSky, makeStars, makeOcean, makeIceberg, makeFloes, makeAurora, makeUnder } from './world.js';
import { polarBear, walkPose, arcticFox, seal, walrus, beluga, narwhal, bowhead, codSchool, bird, owl, flap } from './creatures.js';
import { Narrator } from './narrator.js';
import { loadAll, make, makeSkinned } from './gltf.js';
import { arcticFoxSDF } from './foxsdf.js';
import { addDetail } from './detail.js';
import { makeFX } from './fx.js';

window.__errors = []; addEventListener('error', (e) => window.__errors.push(String(e.message)));
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search), QA = params.has('qa');
const TOUCH = params.has('movil') || params.has('tablet') || matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || navigator.userAgent));
const shortSide = () => Math.min(innerWidth, innerHeight);
const TABLET = params.has('tablet') || (TOUCH && !params.has('movil') && shortSide() >= 700);
const MOBILE = TOUCH && !TABLET;
document.documentElement.classList.toggle('mobile', MOBILE); document.documentElement.classList.toggle('tablet', TABLET); document.documentElement.classList.toggle('touch', TOUCH);
let TIER = params.has('q') ? { baja: 0, media: 1, alta: 2 }[params.get('q')] ?? 2 : MOBILE ? 0 : TABLET ? 1 : 2;
const TARGET = [30, 45, 60][TIER];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, v3 = (x, y, z) => new THREE.Vector3(x, y, z);
if (params.has('noui')) document.documentElement.classList.add('noui');
applyDOM(); document.querySelector('meta[name=description]').content = t('desc');

// ---------- render ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: QA, logarithmicDepthBuffer: false });
const PR_MAX = Math.min(devicePixelRatio, [1.75, 1.75, 1.75][TIER]); let pr = PR_MAX; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('view').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(innerHeight > innerWidth ? 62 : 48, innerWidth / innerHeight, 0.1, 9000);
camera.position.set(52, 22, 58);
const sky = makeSky(scene), stars = makeStars(scene, [600, 1200, 2000][TIER]);
const sun = new THREE.DirectionalLight(0xffffff, 2.5); sun.castShadow = true; sun.shadow.mapSize.set(TIER === 2 ? 4096 : TIER ? 2048 : 512, TIER === 2 ? 4096 : TIER ? 2048 : 512);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 260 }); sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.02; sun.shadow.radius = TIER === 0 ? 2.2 : 5; sun.shadow.blurSamples = TIER === 0 ? 4 : 12; scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbcd8ff, 0x203040, 0.6); scene.add(hemi);
const moon = new THREE.DirectionalLight(0x8fb0ff, 0.0); moon.castShadow = true; moon.shadow.mapSize.set(TIER === 0 ? 512 : 1024, TIER === 0 ? 512 : 1024); Object.assign(moon.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 1, far: 220 }); moon.shadow.bias = -0.0003; moon.shadow.normalBias = 0.03; moon.shadow.radius = 3; moon.position.set(-80, 120, 60); scene.add(moon);
const auroraLight = new THREE.DirectionalLight(0x40ffa0, 0); auroraLight.position.set(0, 100, -300); scene.add(auroraLight);
// entorno HDR desde el cielo físico
const pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene(), envSky = makeSky(envScene); let envRT = null, envT = -99;
function updateEnv(force) { if (params.has("noenv") && !force) return; if (!force && clock.elapsedTime - envT < [10, 5, 2.5][TIER]) return; envT = clock.elapsedTime; Object.keys(sky.material.uniforms).forEach((k) => envSky.material.uniforms[k].value = sky.material.uniforms[k].value);
  const old = envRT; envRT = pmrem.fromScene(envScene, 0, 1, 5000); scene.environment = params.has("noibl") ? null : envRT.texture; if (old) old.dispose(); }

// ---------- mundo ----------
const WT = params.has("wt") ? +params.get("wt") : TIER; const ocean = makeOcean(scene, WT), ice = makeIceberg(scene, WT), floes = makeFloes(scene, WT), aurora = makeAurora(scene, WT), under = makeUnder(scene, WT);
const hgt = (x, z) => ice.height(x, z, ice.grp.scale.x); window.__h = hgt;
// v1.6.2: altura de superficie sólida (campo de hielo + malla del iceberg) en rejilla precalculada, para que las aves nunca la atraviesen.
let _bg = null; function bergGrid() { if (_bg) return _bg; ice.grp.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(ice.grp), st = 1.25, nx = Math.ceil((bb.max.x - bb.min.x) / st) + 1, nz = Math.ceil((bb.max.z - bb.min.z) / st) + 1, H = new Float32Array(nx * nz).fill(-99), rc = new THREE.Raycaster(), tgt = ice.grp; const t0 = performance.now();
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { rc.set(v3(bb.min.x + i * st, bb.max.y + 5, bb.min.z + k * st), v3(0, -1, 0)); const h = rc.intersectObject(tgt, true); if (h.length) H[i * nz + k] = h[0].point.y; }
  // dilatar 1 celda (máximo vecino) para margen
  const D = H.slice(); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { let m = H[i * nz + k]; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const ii = i + a, kk = k + b; if (ii >= 0 && kk >= 0 && ii < nx && kk < nz) m = Math.max(m, H[ii * nz + kk]); } D[i * nz + k] = m; }
  window.__bgms = performance.now() - t0; return (_bg = { bb, st, nx, nz, H, D }); }
function solidH(x, z, dil) { let h = Math.max(hgt(x, z), 0); const g = bergGrid(), i = Math.round((x - g.bb.min.x) / g.st), k = Math.round((z - g.bb.min.z) / g.st); if (i >= 0 && k >= 0 && i < g.nx && k < g.nz) h = Math.max(h, (dil ? g.D : g.H)[i * g.nz + k]); return h; }
// altura mínima segura en una trayectoria: muestrea por delante (fn(t) -> [x,z]) y devuelve suelo máx + holgura
function flightFloor(fn, clr) { let m = 0; for (let t = 0; t <= 1.0001; t += 0.25) { const [x, z] = fn(t); m = Math.max(m, solidH(x, z, true)); } return m + clr; }
window.__solidH = solidH; window.__birds = () => [...gulls, owlB].filter(Boolean).map((b) => { const bx = new THREE.Box3().setFromObject(b.root); let g = 0; for (const x of [bx.min.x, bx.max.x]) for (const z of [bx.min.z, bx.max.z]) g = Math.max(g, solidH(x, z)); return +(bx.min.y - g).toFixed(2); }).concat([+(window.__bgms||0).toFixed(0)]);
// v1.2: los animales terrestres solo pisan hielo
const onIce = (x, z, m = 0.5) => hgt(x, z) > m && hgt(x + 1.2, z) > 0.2 && hgt(x - 1.2, z) > 0.2 && hgt(x, z + 1.2) > 0.2 && hgt(x, z - 1.2) > 0.2;
const _sb = new THREE.Box3();
function seat(a, hl, hw, tiltO) { const P = a.root.position, ry = a.root.rotation.y, fx = Math.sin(ry) * hl, fz = Math.cos(ry) * hl, rx = Math.cos(ry) * hw, rz = -Math.sin(ry) * hw;
  const hf = hgt(P.x + fx, P.z + fz), hb = hgt(P.x - fx, P.z - fz), hr = hgt(P.x + rx, P.z + rz), hL = hgt(P.x - rx, P.z - rz), hc = hgt(P.x, P.z);
  const t = tiltO || a.body; if (t) { t.rotation.x = clamp(-Math.atan2(hf - hb, 2 * hl), -0.4, 0.4); t.rotation.z = clamp(Math.atan2(hr - hL, 2 * hw), -0.3, 0.3); }
  return Math.max(hc, (hf + hb) / 2, (hr + hL) / 2); }
function bottomOff(o) { if (o.__off === undefined) { const q = o.root.quaternion.clone(), y = o.root.position.y; o.root.quaternion.identity(); o.root.updateMatrixWorld(true); _sb.setFromObject(o.root, true); o.__off = y - _sb.min.y; o.root.quaternion.copy(q); } return o.__off; }
const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, 'rgba(4,10,18,.95)'); r.addColorStop(0.35, 'rgba(8,16,28,.62)'); r.addColorStop(0.7, 'rgba(10,20,35,.22)'); r.addColorStop(1, 'rgba(10,20,35,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const blobs = []; function blob(get, w, l) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false })); m.rotation.x = -Math.PI / 2; m.scale.set(w, l, 1); m.renderOrder = 2; scene.add(m); blobs.push({ m, get, w0: w, l0: l }); }
function updBlobs() { const nightK = U.uNight.value; for (const b of blobs) { const o = b.get(); if (!o || !o.root) { b.m.visible = false; continue; } const P = o.root.position, h = hgt(P.x, P.z); b.m.visible = o.root.visible && h > 0.1 && Math.abs(P.y - h) < 1.6; b.m.position.set(P.x, h + 0.035, P.z); b.m.rotation.z = o.root.rotation.y; b.m.material.opacity = lerp(0.95, 0.72, nightK); const sc = lerp(1.08, 0.95, nightK); b.m.scale.set(b.w0 * sc, b.l0 * sc, 1); } }
const toIce = (v, m) => { let k = 0; while (k++ < 40 && !onIce(v.x, v.z, m)) { v.x *= 0.93; v.z *= 0.93; } return v; };

// ---------- post ----------
let composer = null, bloom = null, gtao = null, film = null, steps = 0;
function buildPost() { composer = null; bloom = gtao = film = null; if (TIER === 0 || params.has('sinpost')) return;
  composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  if (TIER >= 1 && steps < 1) { gtao = new GTAOPass(scene, camera, innerWidth, innerHeight); gtao.blendIntensity = TIER === 2 ? 0.78 : 0.55; gtao.updateGtaoMaterial({ radius: TIER === 2 ? 1.2 : 0.9, distanceExponent: 1.6, thickness: 2, scale: 1 }); composer.addPass(gtao); }
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.5, 0.92); composer.addPass(bloom); composer.addPass(new OutputPass());
  film = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGrain: { value: 0.025 }, uVig: { value: 0.18 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; uniform float uTime, uGrain, uVig; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime*61.7) * 43758.5453); } void main(){ vec2 d=vUv-0.5; vec3 c=texture2D(tDiffuse,vUv).rgb; c*=1.0-uVig*smoothstep(0.1,0.55,dot(d,d)); float l=dot(c,vec3(0.2126,0.7152,0.0722)); c=mix(vec3(l),c,1.18); c=clamp((c-0.5)*1.1+0.5,0.0,1.0); c+=(h(vUv*913.0)-0.5)*uGrain*(1.1-dot(c,vec3(0.33))); gl_FragColor=vec4(c,1.0); }' });
  composer.addPass(film); }
buildPost();

// ---------- animales ----------
const SH = params.has('noshell') ? 0 : TIER === 2 ? 16 : TIER === 1 ? 10 : 5;
const bear = polarBear(1, U, SH), cubs = [polarBear(0.48, U, SH >> 1), polarBear(0.45, U, SH >> 1)], fox = arcticFox(U, 4);
scene.add(bear.root, fox.root); cubs.forEach((c) => scene.add(c.root)); [bear, fox, ...cubs].forEach((a) => (a.root.visible = false));
// Antártida: pingüinos (emperador + polluelos + Adelia), foca leopardo cazadora y enjambre de kril; se crean cuando cargan los modelos
const emps = [], chicks = [], adel = []; let leoSwim = null, krillIM = null; const NEMP = [10, 18, 26][TIER], NCH = [4, 7, 10][TIER], NAD = [5, 8, 11][TIER], NKR = [150, 320, 600][TIER];
const COL = v3(2.5, 0, 2.5); let colC = null; const EA = 0.9, EB = 0.45; window.__peng = () => ({ emps: emps.length, chicks: chicks.length, adel: adel.length, col: colC && colC.toArray().map((v) => +v.toFixed(1)), a0: adel[0] && adel[0].root.position.toArray().map((v) => +v.toFixed(1)) });
const holes = [v3(9, 0, -6), v3(-7, 0, 10)];
const holeM = new THREE.MeshPhysicalMaterial({ color: '#0a2638', roughness: 0.05, clearcoat: 1 });
const holeMesh = holes.map((h) => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.75, 24), holeM); m.rotation.x = -Math.PI / 2; scene.add(m); const r = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.12, 8, 24), new THREE.MeshStandardMaterial({ color: '#e8f4ff', roughness: 0.5 })); m.add(r); r.position.z = 0; return m; });
const ringed = [seal('ringed', U), seal('ringed', U)], bearded0 = seal('bearded', U); let bearded = bearded0; ringed.forEach((s) => scene.add(s.root)); scene.add(bearded.root);
const walri = [walrus(U), walrus(U), walrus(U)]; walri.forEach((w) => scene.add(w.root));
let owlB = owl(), owlPerch = false; scene.add(owlB.root); const gulls = [...Array(TIER ? 6 : 3)].map((_, i) => bird(i % 2 ? 'tern' : 'gull')); gulls.forEach((b, i) => { b.root.scale.setScalar(i === 0 ? 1.7 : 1.4); scene.add(b.root); });
const bel = [beluga(), beluga(), beluga()], nar = [narwhal(), narwhal()]; let bow = bowhead(); [...bel, ...nar, bow].forEach((c) => scene.add(c.root));
[bear, ...cubs, fox].forEach((a) => addDetail(a.mats[0], 'fur', { bump: 0.35 })); walri.forEach((w) => w.mat && addDetail(w.mat, 'skin', { bump: 1 }));
gulls.forEach((b) => b.root.traverse((o) => { if (o.isMesh && o.material.color && o.material.color.r > 0.5 && !o.material.__d) { o.material.__d = 1; addDetail(o.material, 'feather', { bump: 0.5 }); } }));
bear.mats[0].color.set('#eadfc8'); bear.mats[0].emissive = new THREE.Color('#2a1c10'); bear.mats[0].emissiveIntensity = 0.45; bear.mats[0].sheenRoughness = 0.8;
[0, 1].forEach((i) => blob(() => ringed[i], 0.8, 1.8)); blob(() => bearded, 1.1, 2.8); [0, 1, 2].forEach((i) => blob(() => walri[i], 2, 3.6));
const NCOD = [90, 200, 360][TIER], cod = codSchool(NCOD, TIER); scene.add(cod.im);
// v1.1: modelos glTF (CC-BY) cuando cargan; los procedurales quedan como respaldo (?procedural)
const OFF = params.get('off') || '';
const ELE_YAW = +(params.get('ey') ?? 0), ORCA_YAW = +(params.get('oy') ?? 0), SKUA_YAW = +(params.get('sy') ?? 0), EMP_YAW = +(params.get('py') ?? 0), ADE_YAW = +(params.get('ay') ?? 0), CHK_YAW = +(params.get('chy') ?? 0), LEO_YAW = +(params.get('ly') ?? 0), WALRUS_YAW = 0, BOW_YAW = +(params.get('by') ?? Math.PI / 2), COD_YAW = +(params.get('cy') ?? Math.PI / 2), WHISK = [0.5, 0.97];
let MODELS = 'procedural', perchGull = null; const GULL_YAW = 0;
if (!params.has('procedural')) loadAll(TIER === 0).then((names) => { if (!names.length) return; MODELS = 'gltf';
  const P = (o) => (m) => new THREE.MeshPhysicalMaterial(Object.assign({ roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.45, sheen: 0.4, sheenRoughness: 0.7, sheenColor: new THREE.Color('#fff2e6') }, o, o.keepMap && m && m.map ? { map: m.map } : {}));
  const swap = (arr, i, n) => { if (!n) return; n.root.position.copy(arr[i].root.position); n.root.quaternion.copy(arr[i].root.quaternion); scene.remove(arr[i].root); arr[i] = n; scene.add(n.root); };
  for (let i = 0; i < 2; i++) if (!OFF.includes('rs')) swap(ringed, i, make('seal', { L: 2.8, ground: true, smooth: false, mat: (m) => addDetail(P({ color: '#6d7078', keepMap: true, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.3, sheen: 0.25 })(m), 'spots', { bump: 0.5, scale: 0.9 }) }));
  { const b = [bearded]; if (!OFF.includes('bs')) swap(b, 0, make('leopard', { L: 3.2, ground: true, smooth: false, mat: (m) => addDetail(P({ color: '#5a6168', keepMap: true, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3, sheen: 0.2 })(m), 'spots', { bump: 0.5, scale: 0.8 }) })); bearded = b[0]; if (bearded.body) bearded.body.scale.set(0.85, 0.85, 1.12); }
  for (let i = 0; i < 3 && !OFF.includes('wa'); i++) { swap(walri, i, make('elephant', { L: i === 0 ? 4.6 : 3.0, yaw: ELE_YAW, ground: true, mat: (m) => { const mm = addDetail(P({ color: i === 0 ? '#6e5a48' : '#7d6a56', roughness: 0.62, clearcoat: 0.15, sheen: 0.3, sheenColor: new THREE.Color('#d8c0a8') })(m), 'skin', { bump: 1.2, scale: 1.1 }); return mm; } }));
    const w = walri[i]; if (w.size && false) { const H = w.size.y, Lz = w.size.z; w.body.children.forEach((c) => { c.receiveShadow = true; });
      const pts = []; for (let k = 0; k < 140; k++) { const sg = k % 2 ? 1 : -1, a = (k >> 1) / 70, x = sg * (0.03 + a * 0.13), y = H * WHISK[0] - Math.random() * 0.1, z = Lz * 0.5 * WHISK[1] - a * a * 0.06; pts.push(v3(x, y, z), v3(x * 1.06, y - 0.05, z + 0.03)); }
      w.body.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#e2d3b8' }))); } }
  for (let i = 0; i < 3; i++) swap(bel, i, make('orca', { L: i ? 6.2 : 7.5, yaw: ORCA_YAW, spine: 1, smooth: false, mat: P({ color: '#ffffff', keepMap: true, roughness: 0.25, clearcoat: 0.7, clearcoatRoughness: 0.2, sheen: 0 }) }));
  
  { const b = [bow]; if (!OFF.includes('bw')) swap(b, 0, make('humpback', { L: 14, yaw: BOW_YAW, spine: 1, smooth: false, mat: (m) => addDetail(P({ color: '#ffffff', keepMap: true, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.3, sheen: 0 })(m), 'spots', { bump: 0.3, scale: 0.35 }) })); bow = b[0]; if (bow) closeWhaleMouth(bow, 0.9); }
  { const o = make('skua', { L: 0.6, yaw: SKUA_YAW, ground: true, smooth: false, mat: P({ color: '#ffffff', keepMap: true, roughness: 0.9, clearcoat: 0, sheen: 0.5, sheenColor: new THREE.Color('#e8dccb') }) }); if (o) { scene.remove(owlB.root); o.root.scale.setScalar(0.42 / o.size.y); o.wings = []; owlB = o; owlPerch = true; scene.add(o.root); } }
  { const c = params.has('nocod') ? null : make('cod', { L: 0.3, yaw: COD_YAW, smooth: false, mat: (m) => P({ color: '#ffffff', keepMap: true })(m) }); if (c) { const k = c.body.children[0], g = k.geometry; cod.im.geometry.dispose(); cod.im.geometry = g; const cm = cod.im.material; if (k.material.map) { cm.map = k.material.map; cm.color.set('#d9dde0'); cm.metalness = 0.3; cm.roughness = 0.4; cm.needsUpdate = true; } } }
  // v1.4: oso y oseznos con modelo realista animado (cedes, CC BY-SA 4.0)
  const bswap = (a, L) => { const n = makeSkinned('bear', { L, mat: (m) => { const mm = m.clone(); mm.roughness = 0.88; mm.metalness = 0; return addDetail(mm, 'fur', { bump: 0.2 }); } }); if (!n) return; n.root.position.copy(a.root.position); n.root.rotation.copy(a.root.rotation); scene.remove(a.root); for (const k of Object.keys(a)) delete a[k]; Object.assign(a, n); scene.add(n.root); };
  
  // v1.4: gaviotas realistas (FreddyFoxFreddy y MangyMedusa, CC BY 4.0); aleteo por shader
  for (let i = 0; i < gulls.length; i += 2) { const fl = { value: 0 }, L = i === 0 ? 1.45 : 1.0, xb = 0.09 * L;
    const n = make('gullfly', { L, yaw: window.__gy ?? GULL_YAW, mat: (m) => { const mm = new THREE.MeshStandardMaterial({ map: m && m.map, color: m && m.map ? '#8a7258' : '#6e5a48', roughness: 0.8, side: THREE.DoubleSide });
      mm.onBeforeCompile = (sh) => { sh.uniforms.uFl = fl; sh.vertexShader = 'uniform float uFl;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float ax = abs(transformed.x); float kk = smoothstep(${xb.toFixed(3)}, ${(xb * 3).toFixed(3)}, ax); float ang = (-0.75 + sin(uFl) * 0.55) * kk; float sx = sign(transformed.x);
        vec2 q = vec2(ax - ${xb.toFixed(3)}, transformed.y); float cs = cos(ang), sn = sin(ang); transformed.x = sx * (q.x * cs - q.y * sn + ${xb.toFixed(3)}); transformed.y = q.x * sn + q.y * cs;`); };
      mm.customProgramCacheKey = () => 'gullflap' + i; return mm; } });
    if (n) { n.wings = []; n.fl = fl; n.root.position.copy(gulls[i].root.position); scene.remove(gulls[i].root); gulls[i] = n; scene.add(n.root); } }
  buildPenguins(P);
  if (false) { const g = make('gullstand', { L: 0.62, ground: true, smooth: false, mat: (m) => { const mm = m.clone(); mm.roughness = 0.8; return mm; } }); if (g) { const p = toIce(v3(-2.5, 0, 6).multiplyScalar(ice.grp.scale.x), 0.5); g.root.position.set(p.x, Math.max(solidH(p.x, p.z), 0.2), p.z); scene.add(g.root); perchGull = g; blob(() => g, 0.3, 0.5); } }
  [...bel, bow].forEach((c) => { if (c.U && !c.U.uAmp.value) c.U.uAmp.value = c.L * 0.025; }); nar.forEach((c) => (c.root.visible = false)); window.__models = names;
});
window.__modelsMode = () => MODELS; window.__pn = () => { const r = (o) => { const b = new THREE.Box3().setFromObject(o.root); return { p: o.root.position.toArray().map((v) => +v.toFixed(1)), min: b.min.toArray().map((v) => +v.toFixed(1)), max: b.max.toArray().map((v) => +v.toFixed(1)), vis: o.root.visible }; }; return { tour: tourKey, cam: camera.position.toArray().map((v) => +v.toFixed(1)), walri: walri.map(r), ringed: ringed.map(r), bearded: r(bearded), fox: r(fox), gull: r(gulls[0]), gvis: (()=>{let v=1;gulls[0].root.traverseAncestors(a=>{if(!a.visible)v=0});return v&&gulls[0].root.visible})(), look: camLook.toArray().map(v=>+v.toFixed(1)) }; }; if (params.has('lower')) window.__lower = +params.get('lower'); if (params.has('lax')) window.__lax = new THREE.Vector3(...params.get('lax').split(',').map(Number)); window.__nb = () => bear.neckBones && bear.neckBones.map((b) => b.name); window.__pos = () => ({ fox: fox.root.position.toArray().map(v=>+v.toFixed(2)), cubs: cubs.map(c => c.root.position.toArray().map(v=>+v.toFixed(2))), bear: bear.root.position.toArray().map(v=>+v.toFixed(2)) }); window.__seal = () => [new THREE.Box3().setFromObject(ringed[0].root, true).min.y - ringed[0].root.position.y, ringed[0].__off, ringed[0].body.position.y, ringed[0].body.children.length,(() => { const rc = new THREE.Raycaster(v3(9.9, 50, -6), v3(0, -1, 0)); const h = rc.intersectObject(ice.berg); return h.length ? h[0].point.y : null; })(),new THREE.Box3().setFromObject(ringed[0].root).min.y - ringed[0].root.position.y, new THREE.Box3().setFromObject(bear.root).min.y - bear.root.position.y, hgt(ringed[0].root.position.x, ringed[0].root.position.z),ringed[0].root.position.toArray(), ringed[0].root.visible, ringed[0].root.scale.x, holeMesh[0].position.toArray(), camera.position.toArray()];
const codP = [...Array(NCOD)].map(() => ({ p: v3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 10), v: v3(), ph: Math.random() * 6 })); const codC = v3(0, -9, 28);


// ---------- pingüinos, foca leopardo nadadora y kril (Antártida) ----------
function edgeAt(a, sc) { let last = 0; for (let r = 0; r < R0 * 1.6 * sc; r += 0.4) { if (hgt(Math.cos(a) * r, Math.sin(a) * r) > 0.35) last = r; } return v3(Math.cos(a) * last, 0, Math.sin(a) * last); }
function buildPenguins(P) {
  colC = toIce(COL.clone(), 0.8); const rnd = (() => { let x = 7; return () => (x = (x * 16807) % 2147483647) / 2147483647; })();
  const mk = (name, H, yaw, mat) => { const b = make(name, { L: 1, yaw, ground: true, smooth: false, mat, up: true }); if (!b) return null; b.root.scale.setScalar(H / b.size.y); b.H = H; return b; };
  const empM = (m) => P({ color: '#f4f6f8', keepMap: true, roughness: 0.68, clearcoat: 0.08, clearcoatRoughness: 0.65, sheen: 0.28, sheenRoughness: 0.75, sheenColor: new THREE.Color('#e8eef2'), envMapIntensity: 0.75 })(m);
  const be = mk('emperor', 1.15, EMP_YAW, empM);
  if (be) for (let i = 0; i < NEMP; i++) { const r = Math.sqrt(rnd()) * (2.1 + NEMP * 0.2), a = rnd() * 6.283; const root = be.root.clone(); const s = 0.88 + rnd() * 0.12; root.scale.multiplyScalar(s); scene.add(root); emps.push({ root, r, a, ph: rnd() * 6, yaw: -0.4 + rnd() * 0.8, H: be.H * s, sc0: root.scale.x }); }
  const bc = mk('chick', 0.55, CHK_YAW, (m) => { const mm = (m && m.clone()) || new THREE.MeshStandardMaterial({ color: '#9a9a9a' }); mm.roughness = 0.95; mm.metalness = 0; return addDetail(mm, 'fur', { bump: 0.25 }); });
  if (bc) for (let i = 0; i < NCH; i++) { const e = emps[(i * 2 + 1) % Math.max(1, emps.length)]; const root = bc.root.clone(); const s = 0.85 + rnd() * 0.22; root.scale.multiplyScalar(s); scene.add(root); chicks.push({ root, par: e, da: 0.55 + rnd() * 0.6, dr: 0.72, ph: rnd() * 6 }); }
  // Adelia: el escaneo es de pingüino de El Cabo; se repinta en el shader: cabeza negra entera, sin banda en el pecho, anillo ocular blanco
  const adM = (m) => { const mm = P({ color: '#f2f4f6', keepMap: true, roughness: 0.62, clearcoat: 0.1, sheen: 0.22, sheenColor: new THREE.Color('#e6ecef'), envMapIntensity: 0.7 })(m); const u = { uH: { value: 1 }, uF: { value: +(params.get('af') ?? 1) } }; mm.__u = u;
    mm.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = 'varying vec3 vOP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOP = position;');
      sh.fragmentShader = 'varying vec3 vOP; uniform float uH, uF;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
       float hy = vOP.y / uH; float fr = vOP.z * uF; float lum = dot(diffuseColor.rgb, vec3(0.33));
       float head = smoothstep(0.70, 0.74, hy); float chest = (1.0 - head) * smoothstep(0.0, 0.05 * uH, fr) * smoothstep(0.12, 0.2, hy);
       diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.9, 0.88), chest * step(lum, 0.55) * 0.95);
       diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.04, 0.05), head * (1.0 - step(0.86, hy) * 0.0));`); };
    mm.customProgramCacheKey = () => 'adelie'; return mm; };
  const ba = mk('adelie', 0.7, ADE_YAW, adM);
  if (ba) { ba.body.children.forEach((c) => c.material.__u && (c.material.__u.uH.value = ba.size.y)); for (let i = 0; i < NAD; i++) { const root = ba.root.clone(); scene.add(root); adel.push({ root, u0: i / NAD, ph: rnd() * 6 }); } for (let i = 0; i < 3; i++) { const root = ba.root.clone(); root.visible = false; scene.add(root); fle.push({ root, body: root.children[0] }); } for (let i = 0; i < 4; i++) { const root = ba.root.clone(); scene.add(root); pk.push({ root, body: root.children[0] }); } }
  const ls = make('leopard', { L: 3.2, yaw: LEO_YAW, smooth: false, mat: P({ color: '#5a6168', keepMap: true, roughness: 0.3, clearcoat: 0.7 }) }); if (ls) { leoSwim = ls; scene.add(ls.root); }
  const kr = make('krill', { L: 0.09, smooth: false, mat: () => new THREE.MeshStandardMaterial({ color: '#ff7a55', emissive: '#5a1408', roughness: 0.45, transparent: true, opacity: 0.92 }) });
  if (kr) { const k = kr.body.children[0]; krillIM = new THREE.InstancedMesh(k.geometry, k.material, NKR); krillIM.frustumCulled = false; krillIM.__p = [...Array(NKR)].map(() => [Math.random() * 6.28, Math.random() * 6.28, 0.3 + Math.random() * 0.7, Math.random()]); scene.add(krillIM); }
  for (const e of emps) blob(() => e, 0.58, 0.7);
  for (const c of chicks) blob(() => c, 0.32, 0.4);
  for (const a of adel) blob(() => a, 0.36, 0.42);
}
const _kc = v3(14, -7, 12);
function updKrill(time, dt = 0.016) { _kc.set(Math.cos(time * 0.03) * 31, -7 + Math.sin(time * 0.1) * 1.5, Math.sin(time * 0.03) * 31); under.krill.position.copy(_kc).add(v3(0, 14, 0)); const ps = krillIM.__p;
  // v1.6: nube suelta — cada kril con posición/velocidad propia; se agrupa y reforma sin bloque en V
  if (!krillIM.__cloud) {
    krillIM.__cloud = ps.map((row, i) => {
      const a = row[0], b = row[1], r = 3.2 * row[2];
      return { p: v3(Math.cos(a) * r * Math.cos(b), Math.sin(b) * r * 0.45, Math.sin(a) * r * Math.cos(b)),
        v: v3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.4), ph: Math.random() * 6.28, w: row[3] };
    });
  }
  const cloud = krillIM.__cloud;
  const bites = []; for (const q of pk) { if (q.root.visible && q.__bite && time - q.__bite.t < 0.55) bites.push(q.__bite); }
  for (let i = 0; i < cloud.length; i++) {
    const k = cloud[i];
    if (ps[i].eatenUntil && time < ps[i].eatenUntil) { dummy.scale.setScalar(0.001); dummy.position.set(_kc.x, _kc.y - 20, _kc.z); dummy.updateMatrix(); krillIM.setMatrixAt(i, dummy.matrix); continue; }
    if (ps[i].eatenUntil && time >= ps[i].eatenUntil) {
      ps[i].eatenUntil = 0;
      const a = Math.random() * 6.28, b = (Math.random() - 0.5) * 1.8, r = 1.2 + Math.random() * 2.5;
      k.p.set(Math.cos(a) * r, Math.sin(b) * 1.2, Math.sin(a) * r); k.v.set(0, 0, 0);
    }
    // atracción suave al centro + ruido individual + cohesión local ligera
    const home = v3(Math.sin(time * 0.11 + k.ph) * 1.8, Math.sin(time * 0.17 + k.ph * 1.3) * 0.7, Math.cos(time * 0.13 + k.ph * 0.7) * 1.8);
    const toH = home.clone().sub(k.p); k.v.addScaledVector(toH, dt * 0.55);
    k.v.x += Math.sin(time * 1.7 + k.ph * 3) * dt * 0.9; k.v.y += Math.cos(time * 1.3 + k.ph * 2) * dt * 0.45; k.v.z += Math.sin(time * 1.5 + k.ph * 4) * dt * 0.9;
    k.v.multiplyScalar(0.97); if (k.v.length() > 2.4) k.v.setLength(2.4);
    k.p.addScaledVector(k.v, dt);
    // límites blandos de la nube
    const rad = Math.hypot(k.p.x, k.p.z); if (rad > 4.2) k.p.multiplyScalar(4.2 / rad); k.p.y = clamp(k.p.y, -1.8, 1.8);
    let px = _kc.x + k.p.x, py = _kc.y + k.p.y, pz = _kc.z + k.p.z;
    for (const q of pk) { if (!q.root.visible) continue; const dx = px - q.root.position.x, dy = py - q.root.position.y, dz = pz - q.root.position.z, L = Math.hypot(dx, dy, dz);
      if (L < 1.6 && L > 1e-3) { const push = (1.6 - L) / L * (q.__eat ? 0.55 : 0.28); px += dx * push; py += dy * push * 0.5; pz += dz * push; k.v.addScaledVector(v3(dx, dy, dz).normalize(), 0.8); } }
    for (const bite of bites) { const L = Math.hypot(px - bite.x, py - bite.y, pz - bite.z); if (L < 0.55) { ps[i].eatenUntil = time + 2.8 + Math.random() * 1.5; dummy.scale.setScalar(0.001); dummy.position.set(px, py - 5, pz); dummy.updateMatrix(); krillIM.setMatrixAt(i, dummy.matrix); px = null; break; } }
    if (px == null) continue;
    const yaw = Math.atan2(k.v.x, k.v.z);
    dummy.position.set(px, py, pz); dummy.rotation.set(Math.sin(time * 2.4 + k.ph) * 0.25, yaw, Math.cos(time * 1.8 + k.ph) * 0.15); dummy.scale.setScalar(1); dummy.updateMatrix(); krillIM.setMatrixAt(i, dummy.matrix);
  }
  krillIM.instanceMatrix.needsUpdate = true; krillIM.material.opacity = 0.92 * (1 - S.warm * 0.5); krillIM.count = Math.round(ps.length * (1 - S.warm * 0.55) * (1 - S.winter * 0.3)); }
let _edgeT = -99, _eB = null, _eC = null;
function updPenguins(time, dt, bs) { if (!emps.length && !adel.length) return; if (time - _edgeT > 3) { _edgeT = time; colC = toIce(COL.clone().multiplyScalar(bs), 0.8); _eB = edgeAt(EA, bs); _eC = edgeAt(EB, bs); }
  // colonia: se apiña más en invierno y rota despacio (se turnan el centro)
  // colonia: suelta en verano; en invierno (o en el evento del recorrido) se apiña y rota: los de barlovento salen por el flanco y entran por sotavento
  { const hon = S.cam === 'tour' && tourI >= 0 && TOUR[tourI] && TOUR[tourI].ix === 'huddle'; HB = lerp(HB, Math.max(S.winter, hon ? 1 : 0), QA && hon ? 1 : Math.min(1, dt * 0.35)); if (!HUD && emps.length) HUD = hudLayout(emps.length); }
  const tight = lerp(1, 0.7, S.winter); emps.forEach((e, i) => { const a = e.a + time * 0.012 * (1.5 - e.r / 4), r = e.r * tight; let x = colC.x + Math.cos(a) * r, z = colC.z + Math.sin(a) * r, yaw = e.yaw + 2.3 + Math.sin(time * 0.2 + e.ph) * 0.15, roll = Math.sin(time * 1.1 + e.ph) * 0.03;
    if (HB > 0.01 && HUD) { const h = hudPos(i, time * (QA ? 1 : 1)); x = lerp(x, h.x, HB); z = lerp(z, h.z, HB); const toC = Math.atan2(colC.x - x, colC.z - z); const hy = h.walk ? Math.atan2(h.fx, h.fz) : toC + Math.sin(time * 0.45 + e.ph) * 0.18; yaw = angL(yaw, hy, HB); roll = lerp(roll, h.walk ? Math.sin(time * 6 + e.ph) * 0.09 : Math.sin(time * 0.9 + e.ph) * 0.02, HB); e.walk = h.walk * HB; const pack = lerp(1, h.walk ? 0.96 : 0.9, HB); if (e.sc0) e.root.scale.setScalar(e.sc0 * pack); } else { e.walk = 0; if (e.sc0) e.root.scale.setScalar(e.sc0); }
    e.root.position.set(x, Math.max(hgt(x, z), 0.2) + (e.walk ? Math.abs(Math.sin(time * 6 + e.ph)) * 0.02 : 0), z); e.root.rotation.set(0, yaw, roll); });
  chicks.forEach((c, ci) => { const e = c.par, P = e.root.position, a = e.root.rotation.y + c.da; let x = P.x + Math.sin(a) * c.dr, z = P.z + Math.cos(a) * c.dr; if (HB > 0.01) { const lw = hudR() + 0.9, ca = WA + Math.PI + (ci - (chicks.length - 1) / 2) * 0.28, cr = lw + (ci % 2) * 0.35; x = lerp(x, colC.x + Math.cos(ca) * cr, HB); z = lerp(z, colC.z + Math.sin(ca) * cr, HB); } c.root.position.set(x, Math.max(hgt(x, z), 0.2) + Math.abs(Math.sin(time * 2 + c.ph)) * 0.015, z); c.root.rotation.set(0, e.root.rotation.y + Math.sin(time * 0.8 + c.ph) * 0.4, Math.sin(time * 3 + c.ph) * 0.04); });
  // v1.5 Adelia: waddle → belly lean → push → entrada limpia → porpoising suave → salida al hielo
  if (!_eB) return; const A = colC.clone().add(v3(Math.cos(EA) * 3.2, 0, Math.sin(EA) * 3.2)), rw = Math.max(_eB.length(), _eC.length()) + 3.2;
  for (const p of adel) {
    const u = (time * 0.0095 + p.u0 * 0.28) % 1, P = p.root.position; let x, z, y, yaw, pitch = 0, roll = 0, sw = 0, phase = 'walk';
    if (u < 0.30) {
      // caminata al borde (waddle con peso)
      const k = u / 0.30; x = lerp(A.x, _eB.x, sm(0, 1, k)); z = lerp(A.z, _eB.z, sm(0, 1, k));
      y = Math.max(hgt(x, z), 0.15); yaw = Math.atan2(_eB.x - A.x, _eB.z - A.z);
      const steps = Math.sin(k * 22 + p.ph); roll = steps * 0.055; y += Math.abs(steps) * 0.012; phase = 'walk';
    } else if (u < 0.36) {
      // inclinación de pecho + carrera corta al borde
      const k = (u - 0.30) / 0.06; x = lerp(_eB.x, _eB.x * 1.02, k); z = lerp(_eB.z, _eB.z * 1.02, k);
      const edgeH = Math.max(hgt(_eB.x, _eB.z), 0.12); y = lerp(edgeH, edgeH * 0.55 + 0.02, sm(0, 1, k));
      yaw = Math.atan2(_eB.x, _eB.z); pitch = lerp(0, 0.55, sm(0.15, 1, k)); roll = Math.sin(k * 10 + p.ph) * 0.03; phase = 'lean';
    } else if (u < 0.40) {
      // impulso y entrada (streamline, splash una vez)
      const k = (u - 0.36) / 0.04; const out = v3(_eB.x, 0, _eB.z).normalize();
      x = _eB.x + out.x * (0.4 + k * 1.8); z = _eB.z + out.z * (0.4 + k * 1.8);
      const edgeH = Math.max(hgt(_eB.x, _eB.z), 0.1); y = lerp(edgeH * 0.4, -0.55, sm(0.25, 1, k)) + Math.sin(Math.min(k, 1) * Math.PI) * 0.12;
      yaw = Math.atan2(out.x, out.z); pitch = lerp(0.55, 1.15, sm(0, 1, k)); roll = 0; sw = 1; phase = 'entry';
      if (!p.__entSplash && k > 0.55) { p.__entSplash = 1; fx.splash(v3(x, 0, z), 0.42); }
    } else if (u < 0.74) {
      // nado: trayectoria curva con porpoising biológico (crestas ~0.18 m, no pop)
      p.__entSplash = 0; const k = (u - 0.40) / 0.34; const ang = lerp(EA, EB, k);
      const rr = lerp(_eB.length() + 0.6, rw, sm(0, 1, Math.sin(k * Math.PI) * 0.85 + k * 0.15));
      x = Math.cos(ang) * rr; z = Math.sin(ang) * rr;
      const porp = Math.sin(k * Math.PI * 3.2 + p.ph); // 1.5–2 crestas por tramo
      const crest = Math.max(0, porp); y = -0.55 + crest * 0.18 - (1 - crest) * 0.08;
      const nx = Math.cos(ang + 0.02) * rr, nz = Math.sin(ang + 0.02) * rr;
      yaw = Math.atan2(nx - x, nz - z);
      // pitch sigue la trayectoria (sube/baja suave), no snap a 1.35
      pitch = 1.05 - crest * 0.55 + Math.sin(k * 9 + p.ph) * 0.04; roll = Math.sin(k * 6 + p.ph) * 0.04; sw = 1; phase = 'swim';
      if (p.__py !== undefined && ((p.__py < 0) !== (y < 0)) && crest > 0.7) fx.splash(v3(x, 0, z), 0.22);
    } else if (u < 0.80) {
      // salida: tobogán hacia el hielo + splash
      const k = (u - 0.74) / 0.06; const iceH = Math.max(hgt(_eC.x, _eC.z), 0.15);
      x = lerp(_eC.x * 1.08, _eC.x, sm(0, 1, k)); z = lerp(_eC.z * 1.08, _eC.z, sm(0, 1, k));
      y = lerp(-0.45, iceH, sm(0.2, 1, k)) + Math.sin(Math.min(k, 1) * Math.PI) * 0.28;
      yaw = Math.atan2(A.x - _eC.x, A.z - _eC.z); pitch = lerp(1.0, 0.15, sm(0.35, 1, k)); roll = 0; sw = k < 0.55 ? 1 : 0; phase = 'exit';
      if (!p.__exSplash && k > 0.35) { p.__exSplash = 1; fx.splash(v3(x, 0, z), 0.38); }
    } else {
      p.__exSplash = 0; const k = (u - 0.80) / 0.20; x = lerp(_eC.x, A.x, sm(0, 1, k)); z = lerp(_eC.z, A.z, sm(0, 1, k));
      y = Math.max(hgt(x, z), 0.15); yaw = Math.atan2(A.x - _eC.x, A.z - _eC.z);
      const steps = Math.sin(k * 18 + p.ph); roll = steps * 0.05; y += Math.abs(steps) * 0.01; phase = 'walk';
    }
    p.__py = y; P.set(x, y, z);
    // amortiguar pitch/roll (nada de snap de goma)
    p.__pt = lerp(p.__pt ?? pitch, pitch, 0.22); p.__rl = lerp(p.__rl ?? roll, roll, 0.2); p.__yw = angL(p.__yw ?? yaw, yaw, 0.18);
    p.root.rotation.set(p.__pt, p.__yw, p.__rl, 'YXZ'); p.__sw = sw; p.__phase = phase;
  }
  if (leoSwim) { const e = _eB, a0 = Math.atan2(e.z, e.x) + Math.sin(time * 0.15) * 0.5, r = e.length() + 2.5 + Math.sin(time * 0.3) * 1.2, x = Math.cos(a0) * r, z = Math.sin(a0) * r, P = leoSwim.root.position; const nx = x - P.x, nz = z - P.z; P.set(x, -0.9 + Math.sin(time * 0.7) * 0.25, z); if (Math.hypot(nx, nz) > 1e-4) leoSwim.root.rotation.y = Math.atan2(nx, nz); leoSwim.body.rotation.y = Math.sin(time * 3) * 0.12;
    if (S.cam !== 'tour' && Math.floor(time / 45) !== S.__lh && time > 20) { S.__lh = Math.floor(time / 45); if (S.cam === 'auto') narr.line('hunt_leopard'); } }
}

// ---------- vida: miradas, respiración, aletas, galope, soplidos (deformación por vértices en gltf.js) ----------
const spoutTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.85)'); r.addColorStop(0.5, 'rgba(240,245,250,.35)'); r.addColorStop(1, 'rgba(240,245,250,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const spouts = [...Array(4)].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: spoutTex, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.__t = 9; scene.add(s); return s; });
function spout(p, h) { const s = spouts.find((x) => x.__t > 2.6) || spouts[0]; s.__t = 0; s.__h = h; s.__p = p.clone(); s.visible = true; }
function updSpouts(dt) { for (const s of spouts) { if (s.__t > 2.6) { s.visible = false; continue; } s.__t += dt; const u = s.__t / 2.6; s.position.copy(s.__p).add(v3(0, s.__h * Math.min(1, u * 3) * 0.6, 0)); s.scale.set(s.__h * (0.35 + u * 0.9), s.__h * (0.9 + u * 0.4), 1); s.material.opacity = 0.8 * (1 - u) * Math.min(1, u * 8); } }
function galumph(o, dt, v, gain) { const a = Math.min(1, Math.abs(v) * gain); o.__gp = (o.__gp || 0) + dt * (2.5 + Math.abs(v) * 10) * (a > 0.05 ? 1 : 0); return Math.max(0, Math.sin(o.__gp)) * a; }
// v1.6: cierra la boca abierta del mesh de jorobada; amount 1 = cerrada, 0 = abierta de fábrica
function closeWhaleMouth(o, amount = 0.88) {
  if (!o || !o.body) return;
  o.body.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.geometry || !mesh.geometry.attributes.position) return;
    const g = mesh.geometry, p = g.attributes.position, aT = g.attributes.aT; if (!aT) return;
    // guardar abiertos una vez
    if (!mesh.userData.openPos) mesh.userData.openPos = Float32Array.from(p.array);
    const open = mesh.userData.openPos;
    // centro Y de la cabeza (aT alto)
    let sy = 0, n = 0, yMin = 1e9, yMax = -1e9;
    for (let i = 0; i < p.count; i++) if (aT.getX(i) > 0.72) { const y = open[i * 3 + 1]; sy += y; n++; yMin = Math.min(yMin, y); yMax = Math.max(yMax, y); }
    if (n < 8) return; const mid = sy / n, gap = yMax - yMin;
    for (let i = 0; i < p.count; i++) {
      const t = aT.getX(i); if (t < 0.68) { p.setXYZ(i, open[i*3], open[i*3+1], open[i*3+2]); continue; }
      const x = open[i*3], y = open[i*3+1], z = open[i*3+2];
      // labio inferior (bajo mid) se eleva; superior baja un poco → boca casi cerrada
      const w = Math.min(1, (t - 0.68) / 0.22);
      let ny = y;
      if (y < mid) ny = lerp(y, mid - gap * 0.04, amount * w);
      else ny = lerp(y, mid + gap * 0.06, amount * w * 0.45);
      p.setXYZ(i, x, ny, z);
    }
    p.needsUpdate = true; g.computeVertexNormals();
  });
  o.__mouth = amount;
}
function setWhaleMouth(o, open01) { closeWhaleMouth(o, 1 - clamp(open01, 0, 1) * 0.75); }


// ---------- interacciones v1.2 (comunes): reloj de escena, salpicaduras y gaviota que se zambulle por un pez ----------
const fx = makeFX(scene, TIER);
const sm = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const angL = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const _cy = {}, _fo = new THREE.Object3D();
// reloj de una escena: en el recorrido arranca al entrar al evento; fuera, se repite cada Pbg s (activa los primeros P s)
const _fr = new THREE.Frustum(), _pm = new THREE.Matrix4(), _fk = { krill: 'krillfeed', orca: 'orcahunt' };
function inView(p) { _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); _fr.setFromProjectionMatrix(_pm); return camera.position.distanceTo(p) < 70 && _fr.containsPoint(p); }
function cyc(key, P, time, off = 0, Pbg = P) { const on = S.cam === 'tour' && tourI >= 0 && TOUR[tourI] && TOUR[tourI].ix === key, Q = on ? P : Pbg, c = _cy[key] || (_cy[key] = {});
  let tt = on ? tourT : time + off - (c.lag || 0), n = (on ? 'T' : 'B') + Math.floor(tt / Q), s = tt - Math.floor(tt / Q) * Q;
  // sin apariciones/desapariciones a la vista: los reinicios y finales de ciclo en segundo plano esperan a que la zona salga de cámara
  if (!on && c.on === false && c.tt !== undefined && (c.n !== n || (c.s0 < P && s >= P))) { const f = ixFocus[_fk[key] || key]; let p = null; try { p = f && f().c; } catch (e) {} if (p && inView(p)) { tt = c.tt; c.lag = time + off - tt; n = c.n; s = c.s0; } }
  c.tt = tt; c.s0 = s; const fresh = c.n !== n || c.on !== on; c.n = n; c.on = on; if (fresh) c.ps = undefined; return { s, act: s < P, fresh, on, st: c }; }
const crossed = (st, s, t) => st.ps !== undefined && st.ps < t && s >= t;
function waterR(a, bs, extra) { let r = R0 * bs * 0.6; while (r < R0 * 3 && solidH(Math.cos(a) * r, Math.sin(a) * r, true) > 0.02) r += 0.5; return r + extra; }
const fishM = (() => { const g = new THREE.SphereGeometry(0.5, 12, 8); g.scale(0.09, 0.05, 0.26); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#b9c6cf', metalness: 0.6, roughness: 0.3 })); const t = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.08, 4), m.material); t.rotation.x = Math.PI / 2; t.position.z = -0.15; m.add(t); m.visible = false; return m; })();
function ixGull(time, dt, bs) { const b = gulls[0]; if (!b || !b.fl) return; const c = cyc('gull', 16, time, 5, 32), s = c.s, st = c.st, R = b.root;
  if (!fishM.parent || fishM.parent !== R) { R.add(fishM); const z = b.size ? b.size.z * 0.42 : 0.25; fishM.position.set(0, -0.03, z); fishM.rotation.set(0, Math.PI / 2, 0.2); fishM.scale.setScalar(1 / Math.max(R.scale.x, 1e-3)); }
  if (c.fresh) { const p = R.position, aw = Math.atan2(p.z, p.x) + 1.3, rw = waterR(aw, bs, 4); st.W = v3(Math.cos(aw) * rw, 0, Math.sin(aw) * rw); st.aw = aw; st.prev = null; }
  if (!c.act || !st.W) { fishM.visible = false; R.rotation.order = 'XYZ'; return; }
  const W = st.W, ph0 = st.aw + Math.PI, circ = (x) => { const q = ph0 + (x - 4.5) * 0.9, p = v3(W.x + Math.cos(q) * 3.5, 7 - (x - 4.5) * 0.15, W.z + Math.sin(q) * 3.5); p.y = Math.max(p.y, solidH(p.x, p.z, true) + 2); return p; };
  let P, pitch = 0, roll = 0, wing = 'flap';
  if (s < 8.5) { P = circ(Math.max(s, 4.5)); roll = -0.45; wing = Math.sin(s * 0.9) > 0.2 ? 'glide' : 'flap'; }
  else if (s < 9.4) { const k = (s - 8.5) / 0.9, P1 = circ(8.5); P = P1.clone().lerp(W, k * k); P.y = P1.y * (1 - k * k) + 0.12; pitch = 1.25 * sm(0, 0.35, k); wing = 'fold'; }
  else if (s < 10.6) { P = W.clone(); P.y = 0.12 + Math.sin(time * 3) * 0.02; pitch = -0.08; wing = 'rest'; }
  else { const k = (s - 10.6) / 3.4, d = v3(-Math.sin(st.aw), 0, Math.cos(st.aw)); P = W.clone().addScaledVector(d, k * 10); P.y = 0.12 + 7.5 * Math.pow(k, 1.3); P.y = Math.max(P.y, Math.min(k * 40, 1) * (solidH(P.x, P.z, true) + 1.5)); pitch = -0.35 * (1 - k); wing = 'beat'; }
  if (crossed(st, s, 9.4)) fx.splash(W, 0.8); if (crossed(st, s, 10.6)) fx.splash(W, 0.45);
  const v = st.prev ? P.clone().sub(st.prev) : v3(); st.prev = P.clone(); if (v.lengthSq() > 1e-6 && s < 9.4 || s > 10.6) st.yaw = Math.atan2(v.x, v.z); const yaw = st.yaw ?? R.rotation.y;
  const k = sm(3.2, 5, s) * (1 - sm(12.5, 15.5, s)); R.rotation.order = 'YXZ'; R.position.lerp(P, k); R.rotation.set(lerp(R.rotation.x, pitch, k), angL(R.rotation.y, yaw, k), lerp(R.rotation.z, roll, k));
  if (k > 0.5) { if (wing === 'fold' || wing === 'rest') { const tg = Math.round((b.__fp - 4.712) / 6.283) * 6.283 + 4.712; b.__fp += (tg - b.__fp) * Math.min(1, dt * 10); } else if (wing === 'beat') b.__fp += dt * 9; b.fl.value = b.__fp; }
  fishM.visible = s > 9.7 && s < 14.5; st.ps = s; }
// ---------- interacciones de la Antártida ----------
const fle = [], pk = []; let sealSw = null, HB = 0, HUD = null; const VIN = 0.045, VOUT = 0.32, WA = 0.6;
function hudLayout(N) { const sp = 0.7; for (let Rh = 0.85; Rh < 9; Rh += 0.05) { const nL = Math.max(1, Math.round(2 * Rh / sp)), lanes = []; let tot = 0;
  for (let k = 0; k < nL; k++) { const y = (k - (nL - 1) / 2) * sp; if (Math.abs(y) >= Rh - 0.05) continue; const xw = Math.sqrt(Rh * Rh - y * y), arc = (Math.PI - 2 * Math.asin(Math.abs(y) / Rh)) * (Rh + 0.55), L = 2 * xw + arc * VIN / VOUT, n = Math.max(1, Math.floor(L / sp)); lanes.push({ y, xw, arc, L, n }); tot += n; }
  if (tot >= N) { const slots = []; lanes.forEach((l) => { for (let j = 0; j < l.n; j++) slots.push({ l, p0: j * l.L / l.n + (Math.abs(l.y) * 1.7) % (l.L / l.n) }); }); const pick = []; for (let i = 0; i < N; i++) pick.push(slots[Math.floor(i * slots.length / N)]); return { Rh, pick }; } } return null; }
const hudR = () => (HUD ? HUD.Rh : 2);
// posición en el apiñamiento: dentro avanzan despacio de sotavento a barlovento; los de barlovento salen y caminan por el flanco hasta sotavento
function hudPos(i, time) { const q = HUD.pick[i], l = q.l, s = ((q.p0 + time * VIN) % l.L + l.L) % l.L; let x, y, fx, fy, walk = 0;
  if (s < 2 * l.xw) { x = -l.xw + s; y = l.y; fx = -1; fy = 0; }
  else { const u = (s - 2 * l.xw) / (l.arc * VIN / VOUT), tw = Math.atan2(l.y, l.xw), tl = Math.atan2(l.y, -l.xw), th = tw + (tl - tw) * u, r = HUD.Rh + 0.85 * Math.sin(u * Math.PI); x = Math.cos(th) * r; y = Math.sin(th) * r; const d = Math.sign(tl - tw) || 1; fx = -Math.sin(th) * d; fy = Math.cos(th) * d; walk = 1; }
  const c = Math.cos(WA), sn = Math.sin(WA); return { x: colC.x + x * c - y * sn, z: colC.z + x * sn + y * c, fx: fx * c - fy * sn, fz: fx * sn + fy * c, walk }; }
function ixChase(time, dt, bs) { if (!leoSwim || !fle.length || !_eB) return; const c = cyc('chase', 14, time, 3, 26), s = c.s, st = c.st;
  if (c.fresh) { const p = leoSwim.root.position; st.a0 = Math.atan2(p.z, p.x); st.E = edgeAt(st.a0 + 0.95, bs); st.rc = Math.max(waterR(st.a0 + 0.5, bs, 2.2), st.E.length() + 2.2); st.py = fle.map(() => -1); }
  if (!c.act) { fle.forEach((p) => (p.root.visible = false)); st.ps = s; return; }
  const { a0, rc, E } = st, Lr = E.length(), A = (j, x) => a0 + 0.1 + 0.85 * Math.min(x, 11) / 11 - 0.04 * j;
  const swimP = (j, x) => { const a = A(j, x), r = rc - 0.45 * j + Math.sin(x * 1.1 + j) * 0.28, ph = x * 2.1 + j * 1.7, leap = Math.max(0, (Math.sin(ph) - 0.45) / 0.55); return v3(Math.cos(a) * r, -0.5 + leap * 0.22 - (1 - sm(0, 1.4, x)) * 0.55, Math.sin(a) * r); };
  fle.forEach((p, j) => { const sj = s - j * 0.3, R = p.root; let P, pitch = 1.35, yaw, roll = 0, up = 0;
    const T = v3(Math.cos(A(j, 11) + 0.02) * (Lr - 1.3 - 0.35 * j), 0, Math.sin(A(j, 11) + 0.02) * (Lr - 1.3 - 0.35 * j)); T.y = Math.max(hgt(T.x, T.z), 0.15);
    if (sj < 11) { P = swimP(j, Math.max(sj, 0)); const Q = swimP(j, Math.max(sj, 0) + 0.05); yaw = Math.atan2(Q.x - P.x, Q.z - P.z); const climb = clamp(Math.atan2(Q.y - P.y, Math.hypot(Q.x - P.x, Q.z - P.z)), -0.7, 0.7); pitch = 1.05 - climb * 0.7; roll = Math.sin(time * 3.5 + j) * 0.04; }
    else if (sj < 12.3) { const k = (sj - 11) / 1.3, P0 = swimP(j, 11); P = P0.clone().lerp(T, k); P.y = lerp(P0.y, T.y, sm(0, 1, k)) + Math.sin(k * Math.PI) * 0.35; yaw = Math.atan2(T.x - P0.x, T.z - P0.z); pitch = lerp(1.05, 0.1, sm(0.35, 1, k)); up = sm(0.55, 1, k); }
    else { const inw = T.clone().setY(0).normalize().multiplyScalar(-1); P = T.clone().addScaledVector(inw, (sj - 12.3) * 0.28); P.y = Math.max(hgt(P.x, P.z), 0.15) + Math.abs(Math.sin(time * 5 + j)) * 0.015; yaw = Math.atan2(inw.x, inw.z); pitch = 0; roll = Math.sin(time * 4 + j) * 0.05; up = 1; }
    R.position.copy(P); R.rotation.set(pitch, yaw, roll, 'YXZ'); R.visible = s < 13.8;
    if ((st.py[j] > 0) !== (P.y > 0) && sj < 11.6 && sj > 0.5) fx.splash(v3(P.x, 0, P.z), 0.28); st.py[j] = P.y;
    if (up) setL(p, 0.15 * up, 0.08, breath(time, 2.2, j, 0.03), 0, FLP * 0.25, 0); else setL(p, 0, -0.08, 0, 0, FLP * (0.3 + 0.35 * Math.sin(time * 6 + j)), 0); });
  const L = leoSwim.root, x = Math.min(s, 11), gap = lerp(6, 1.7, x / 11), aL = A(0, x) - gap / rc; let P = v3(Math.cos(aL) * (rc + 0.3), -0.55 + Math.sin(time * 0.9) * 0.08, Math.sin(aL) * (rc + 0.3)), pitch = 0, lunge = 0;
  if (s > 11) { const tgt = v3(Math.cos(A(0, 11)) * (Lr + 0.7), 0, Math.sin(A(0, 11)) * (Lr + 0.7)), k = clamp((s - 11) / 1.5, 0, 1); P = P.lerp(tgt, sm(0, 1, k)); lunge = Math.sin(Math.min(k, 1) * Math.PI); P.y = -0.55 + lunge * 0.6; pitch = -0.55 * lunge; if (s > 12.5) { const k2 = (s - 12.5) / 1.5, o = tgt.clone().setY(0).normalize(); P.addScaledVector(o, k2 * 2.5); P.y = -0.55 - k2 * 0.7; pitch = 0.35 * Math.sin(k2 * Math.PI); } }
  if (crossed(st, s, 11.75)) fx.splash(v3(P.x, 0, P.z), 1.2);
  const v = st.lp ? P.clone().sub(st.lp) : v3(0, 0, 1); st.lp = P.clone(); const yaw = v.lengthSq() > 1e-7 ? Math.atan2(v.x, v.z) : L.rotation.y; const k = sm(0, 1.5, s) * (1 - sm(12.6, 14, s));
  L.position.lerp(P, k); L.rotation.order = 'YXZ'; L.rotation.set(lerp(0, pitch, k), angL(L.rotation.y, yaw, k), 0); if (k > 0.3) setL(leoSwim, -0.15, -lunge * 0.3, 0, 0, 0.8 * Math.sin(time * 2.8), Math.sin(time * 3.6) * 0.9); st.ps = s; }
function ixKrill(time, dt) {
  // v1.5: caza biológica — acercamiento → picado corto al enjambre → scoop con pico → tragar en superficie (sin trompos ni picoteo a 14 Hz)
  if (!pk.length) return; const N = TIER ? Math.min(pk.length, TIER === 1 ? 3 : 4) : 2;
  const c = cyc('krillfeed', 11, time, 2.5, 28), s = c.s, st = c.st, active = c.act && (!S.winter || S.winter < 0.85);
  if (c.fresh) { st.hits = []; st.side = (st.side || 0) + 1; }
  pk.forEach((p, j) => {
    const R = p.root; if (j >= N || !active) { R.visible = false; return; } R.visible = true;
    const sj = (s - j * 0.85 + 11) % 11; // desfase entre individuos
    // órbita base del enjambre
    const baseA = (st.side || 1) * 0.7 + j * 1.9;
    let P, pitch = 1.05, yaw, roll = 0, headY = 0, headP = 0, flp = 0.25, eat = 0;
    if (sj < 2.4) {
      // rodear el enjambre a distancia, mirando al centro
      const k = sj / 2.4, ang = baseA + k * 0.55, r = lerp(5.2, 3.4, sm(0, 1, k));
      P = v3(_kc.x + Math.cos(ang) * r, _kc.y + 0.35 + Math.sin(time * 0.8 + j) * 0.12, _kc.z + Math.sin(ang) * r);
      const to = v3(_kc.x - P.x, 0, _kc.z - P.z); yaw = Math.atan2(to.x, to.z); pitch = 1.0; flp = 0.3 + 0.2 * Math.sin(time * 4.5 + j);
    } else if (sj < 4.0) {
      // acelerón / picado hacia el núcleo del enjambre
      const k = (sj - 2.4) / 1.6, ang = baseA + 0.55, r = lerp(3.4, 0.55, sm(0, 1, k));
      P = v3(_kc.x + Math.cos(ang) * r, lerp(_kc.y + 0.3, _kc.y - 0.15, sm(0.2, 1, k)), _kc.z + Math.sin(ang) * r);
      const to = v3(_kc.x - P.x, _kc.y - P.y, _kc.z - P.z); yaw = Math.atan2(to.x, to.z);
      pitch = lerp(1.0, 1.25, sm(0, 1, k)); headP = -0.35 * sm(0.4, 1, k); flp = 0.55 + 0.25 * Math.sin(time * 7 + j); eat = sm(0.55, 0.85, k);
    } else if (sj < 5.6) {
      // scoop: cruza el enjambre con pico bajo; kril cercano se “atrapa”
      const k = (sj - 4.0) / 1.6, ang = baseA + 0.55 + k * 0.9, r = lerp(0.55, 1.8, sm(0, 1, k));
      P = v3(_kc.x + Math.cos(ang) * r, _kc.y - 0.1 + Math.sin(k * Math.PI) * 0.08, _kc.z + Math.sin(ang) * r);
      const to = v3(-Math.sin(ang), 0, Math.cos(ang)); yaw = Math.atan2(to.x, to.z);
      pitch = 1.2; headP = -0.45 + 0.15 * Math.sin(k * Math.PI * 2); flp = 0.4; eat = 1;
      // atrapar: marca bites para updKrill (scatter + desaparición breve)
      if (!st.hits) st.hits = []; if (st.hits[j] !== Math.floor(sj * 3)) { st.hits[j] = Math.floor(sj * 3); p.__bite = { x: P.x, y: P.y, z: P.z, t: time }; }
    } else if (sj < 7.4) {
      // sube a tragar: cabeza un poco arriba, cuerpo nivelado
      const k = (sj - 5.6) / 1.8, ang = baseA + 1.45, r = lerp(1.8, 2.6, sm(0, 1, k));
      P = v3(_kc.x + Math.cos(ang) * r, lerp(_kc.y - 0.05, _kc.y + 0.85, sm(0, 1, k)), _kc.z + Math.sin(ang) * r);
      yaw = Math.atan2(-Math.sin(ang), Math.cos(ang)); pitch = lerp(1.15, 0.55, sm(0.2, 1, k));
      headP = lerp(-0.2, 0.35, sm(0.3, 1, k)); flp = 0.22; roll = Math.sin(k * Math.PI) * 0.04;
    } else {
      // deriva corta fuera del enjambre antes del siguiente ciclo
      const k = (sj - 7.4) / 3.6, ang = baseA + 1.45 + k * 0.4, r = lerp(2.6, 4.8, sm(0, 1, k));
      P = v3(_kc.x + Math.cos(ang) * r, _kc.y + 0.5 + Math.sin(time * 0.6 + j) * 0.1, _kc.z + Math.sin(ang) * r);
      yaw = Math.atan2(_kc.x - P.x, _kc.z - P.z); pitch = 0.85; headP = 0.05; flp = 0.28 + 0.12 * Math.sin(time * 4 + j);
    }
    // suavizado de pose (evita trompos)
    p.__yw = angL(p.__yw ?? yaw, yaw, Math.min(1, dt * 4.5));
    p.__pt = lerp(p.__pt ?? pitch, pitch, Math.min(1, dt * 5));
    p.__rl = lerp(p.__rl ?? 0, roll, Math.min(1, dt * 4));
    R.position.lerp(P, Math.min(1, dt * 6)); R.rotation.set(p.__pt, p.__yw, p.__rl, 'YXZ');
    setL(p, headY, headP, breath(time, 2.2, j, 0.015), 0, FLP * flp, 0);
    p.__eat = eat;
  });
  st.ps = s;
}
function ixOrca(time, dt, bs) { const o = bel[2]; if (!o || !sealSw || !o.U) return; const c = cyc('orcahunt', 16, time, 7, 40), s = c.s, st = c.st, SR = sealSw.root;
  if (c.fresh) { const k = (st.k = ((st.k || 0) + 1) % 3); st.a = [2.0, 5.3, 1.5][k]; st.E = edgeAt(st.a, bs); st.out = v3(Math.cos(st.a), 0, Math.sin(st.a)); st.tan = v3(-st.out.z, 0, st.out.x); }
  if (!c.act) { SR.visible = false; st.ps = s; return; }
  const { E, out, tan } = st, S0 = E.clone().addScaledVector(out, 13).addScaledVector(tan, 5), S1 = E.clone().addScaledVector(out, 0.9), S2 = E.clone().addScaledVector(out, -1.5), off = bottomOff(sealSw);
  const yI = (p) => Math.max(hgt(p.x, p.z), 0.2) + off + 0.12; let sp, spitch = 0, sdir = S1.clone().sub(S0).normalize();
  if (s < 8.5) { sp = S0.clone().lerp(S1, s / 8.5); sp.y = -0.3 + Math.sin(time * 1.6) * 0.05; }
  else if (s < 9.7) { const k = (s - 8.5) / 1.2; sp = S1.clone().lerp(S2, k); sp.y = lerp(-0.3, yI(S2), sm(0, 1, k)) + Math.sin(k * Math.PI) * 0.35; spitch = -0.3 * Math.sin(k * Math.PI); sdir = S2.clone().sub(S1).normalize(); }
  else { sp = S2.clone().addScaledVector(out, -0.6 * sm(9.7, 11.5, s)); sp.y = yI(sp); sdir = out.clone().multiplyScalar(-1); }
  SR.visible = s < 15.6; SR.position.copy(sp); SR.rotation.set(spitch, Math.atan2(sdir.x, sdir.z), 0, 'YXZ');
  if (s < 8.5) setL(sealSw, 0, 0.1, 0, 0, 0.5 * Math.sin(time * 5), Math.sin(time * 4) * 0.6); else { const k2 = look(sealSw, time, dt, { yaw: 0.5, pitch: 0.1, seed: 99, hold: [0.5, 1.5], speed: 8 }); setL(sealSw, s > 10 ? 1.2 + k2.y * 0.3 : 0, 0.4, breath(time, 2, 0, 0.04), 0, 0, 0); }
  const L = o.L || 6.2, SP = E.clone().addScaledVector(out, 2.6); let P, pitch = 0, yaw = Math.atan2(sdir.x, sdir.z), look2 = 0;
  if (s < 8.5) { const k = s / 8.5; P = sp.clone().addScaledVector(sdir, -lerp(10, 3.2, k)); P.y = lerp(-2.6, -0.75, sm(0, 1, k)); }
  else if (s < 9.6) { const k = (s - 8.5) / 1.1, P0 = S1.clone().addScaledVector(S1.clone().sub(S0).normalize(), -3.2); P0.y = -0.75; P = P0.lerp(SP.clone().setY(-1.4), sm(0, 1, k)); pitch = -1.3 * sm(0.45, 1, k); yaw = Math.atan2(-out.x, -out.z); }
  else if (s < 12.6) { P = SP.clone(); P.y = -1.4 + Math.sin((s - 9.6) * 1.8) * 0.15; pitch = -1.3; yaw = Math.atan2(-out.x, -out.z) + Math.sin((s - 9.6) * 1.2) * 0.35; look2 = Math.sin((s - 9.6) * 2) * 0.2; }
  else { const k = clamp((s - 12.6) / 1.6, 0, 1); P = SP.clone().addScaledVector(out, k * 3); P.y = lerp(-1.4, -3.5, k); pitch = lerp(-1.3, 0.3, sm(0, 1, k)); yaw = Math.atan2(-out.x, -out.z) + k * Math.PI; }
  if (crossed(st, s, 8.6)) fx.splash(S1, 0.5); if (crossed(st, s, 9.3)) fx.splash(SP, 1.4); if (crossed(st, s, 12.9)) fx.splash(SP, 1.0);
  const k = sm(0, 2, s) * (1 - sm(14, 16, s)), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')); o.root.position.lerp(P, k); o.root.quaternion.slerp(q, k); if (k > 0.5) { o.body.rotation.z = 0; setL(o, look2, 0, 0, 0, Math.sin(time * 1.3) * 0.25, 0); } st.ps = s; }
function ixBreach(time, dt, bs) { const o = bel[0]; if (!o || !o.U) return; const c = cyc('breach', 14, time, 11, 34), s = c.s, st = c.st;
  // v1.6: arco corporal, splash salida/entrada, sin congelar en el aire ni corte duro del plano de agua
  if (c.fresh) { const p = o.root.position, a = Math.atan2(p.z, p.x) - 0.25; st.out = v3(Math.cos(a), 0, Math.sin(a)); st.h = v3(Math.sin(a), 0, -Math.cos(a)); st.B = st.out.clone().multiplyScalar(waterR(a, bs, 12)); st.side = (Math.random() > 0.5 ? 1 : -1); }
  if (!c.act) { st.ps = s; return; }
  const { B, h } = st, T = 2.05; let P, pitch = 0, roll = 0, bend = 0;
  if (s < 5) { P = B.clone().addScaledVector(h, -(6 + (5 - s) * 3.2)); P.y = -5.5; bend = -0.08; }
  else if (s < 6.15) { const k = (s - 5) / 1.15; P = B.clone().addScaledVector(h, -(6 - 5.2 * k)); P.y = -5.5 + 3.1 * k * k; pitch = -1.15 * sm(0, 1, k); bend = -0.25 * sm(0, 1, k); }
  else if (s < 6.15 + T) {
    const t = s - 6.15, u = t / T;
    // parábola suave; y nunca se queda colgada: pico ~4.2 y reentrada continua
    P = B.clone().addScaledVector(h, -0.8 + 3.6 * t); P.y = -2.6 + 8.6 * t - 4.15 * t * t;
    pitch = lerp(-1.15, 1.05, sm(0, 1, u)); roll = 1.15 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * st.side;
    bend = 0.55 * Math.sin(Math.PI * u); // arco dorsal en el aire
  } else {
    const t2 = s - 6.15 - T;
    P = B.clone().addScaledVector(h, -0.8 + 3.6 * T + 2.8 * Math.min(t2, 2.4));
    // reentrada suave bajo el agua (sin snap al plano y=0)
    P.y = -2.6 - 3.2 * sm(0, 2.2, t2);
    pitch = lerp(1.05, 0.05, sm(0, 2.2, t2)); roll = lerp(0.4 * st.side, 0, sm(0, 1.6, t2)); bend = 0.18 * (1 - sm(0, 1.8, t2));
  }
  if (crossed(st, s, 6.12)) fx.splash(B.clone().addScaledVector(h, -0.9).setY(0.05), 1.8);
  if (crossed(st, s, 6.15 + T * 0.92)) fx.splash(P.clone().setY(0.02), 3.4);
  if (crossed(st, s, 6.15 + T + 0.35)) fx.splash(P.clone().setY(0).addScaledVector(h, 1.2), 2.2);
  // control hasta estar de nuevo bajo el agua (evita congelar pose en el aire)
  const k = sm(0, 2.2, s) * (1 - sm(12.2, 14, s));
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, Math.atan2(h.x, h.z), roll, 'YXZ'));
  o.root.position.lerp(P, Math.max(k, 0.35)); o.root.quaternion.slerp(q, Math.max(k, 0.35));
  if (k > 0.25) { o.body.rotation.z = 0; setL(o, 0, pitch * 0.12, 0, bend, Math.sin(time * 2.2) * 0.22, Math.sin(time * 3.1) * 0.45); if (o.U) { o.U.uAmp.value = 0.22 + Math.abs(bend) * 0.55; o.U.uPh.value = time * 3.8; } }
  st.ps = s; }
function interact(time, dt, bs) { if (!sealSw && window.__models && ringed[0]) { const root = ringed[0].root.clone(); root.visible = false; scene.add(root); sealSw = { root, body: root.children[0] }; } ixChase(time, dt, bs); ixKrill(time, dt); ixOrca(time, dt, bs); ixBreach(time, dt, bs); ixGull(time, dt, bs); fx.update(dt); }
const ixFocus = {
  chase: () => { const st = _cy.chase || {}, a = leoSwim ? leoSwim.root.position : v3(), b = fle[0] && fle[0].root.visible ? fle[0].root.position : a, cc = a.clone().lerp(b, 0.5); cc.y = 0.4; const am = Math.atan2(cc.z, cc.x); return { c: cc, r: Math.max(1.1, Math.min(2.2, a.distanceTo(b) / 2 + 0.3)), d: v3(Math.cos(am + 0.5), 0.45, Math.sin(am + 0.5)) }; },
  krillfeed: () => { const cc = v3(); let n = 0; pk.forEach((p) => { if (p.root.visible) { cc.add(p.root.position); n++; } }); if (n) cc.divideScalar(n); else cc.copy(_kc); cc.y += 0.15; const ka = Math.atan2(cc.z, cc.x) + 1.15; return { c: cc, r: 1.15, d: v3(Math.cos(ka) * 0.85, 0.12, Math.sin(ka) * 0.85) }; },
  orcahunt: () => { const st = _cy.orcahunt || {}, a = bel[2].root.position, b = sealSw && sealSw.root.visible ? sealSw.root.position : a, cc = a.clone().lerp(b, 0.5); cc.y = Math.max(cc.y, 0.3); const o = st.out || v3(1, 0, 0), tn = st.tan || v3(0, 0, 1); return { c: cc, r: Math.max(3.5, a.distanceTo(b) / 2 + 2), d: o.clone().multiplyScalar(0.7).addScaledVector(tn, 0.7).setY(0.45) }; },
  breach: () => { const st = _cy.breach || {}; if (!st.B) return { c: bel[0].root.position.clone(), r: 5 }; return { c: st.B.clone().addScaledVector(st.h, 1.5).setY(1.2), r: 3.0, d: st.out.clone().setY(0.18) }; },
  gull: () => { const st = _cy.gull || {}, g = gulls[0].root.position; if (!st.W) return { c: g.clone(), r: 3 }; const cc = g.clone().lerp(st.W, 0.5); return { c: cc, r: Math.max(3, g.distanceTo(st.W) / 2 + 1.5), d: st.W.clone().setY(0).normalize().setY(0.3) }; },
  huddle: () => ({ c: (() => { const c = colPos(); c.y = Math.max(hgt(c.x, c.z), 0.2) + 0.7; return c; })(), r: hudR() + 0.9, d: v3(Math.cos(WA + 2.2), 0.6, Math.sin(WA + 2.2)) }) };

function animLife(time, dt) { const lo = TIER === 0;
  emps.forEach((e, i) => { if (lo && i > 7) return; const k = look(e, time, dt, { yaw: 0.65, pitch: 0.15, seed: i, hold: [1.5, 5] }); const call = burst(time, 38, 3.5, i * 1.3), pre = burst(time, 23, 2.6, i * 2.1 + 5), fl = burst(time, 17, 1.4, i * 0.7 + 3);
    setL(e, k.y * (1 - call) * (1 - HB * 0.7), (k.p + call * 0.85) * (1 - HB * 0.5) - HB * 0.12 - pre * 0.7, breath(time, 1.5, i, 0.022), 0, FLP * (fl * 0.45 + fl * 0.12 * Math.sin(time * 15)), 0); e.root.rotation.z += Math.sin(time * 0.9 + e.ph) * 0.025 + Math.sin(time * 2.1 + e.ph * 2) * 0.012; });
  chicks.forEach((c, i) => { const k = look(c, time, dt, { yaw: 0.8, pitch: 0.2, seed: 20 + i, hold: [0.6, 2.5], speed: 7 }), beg = burst(time, 11, 3, i * 1.9);
    setL(c, k.y * (1 - beg), k.p + beg * 0.6, breath(time, 2.6, i, 0.03), 0, FLP * beg * (0.45 + 0.3 * Math.sin(time * 17)), 0); c.root.rotation.z += Math.sin(time * 2.4 + c.ph) * 0.05; });
  adel.forEach((p, i) => { const sw = !!p.__sw || p.root.rotation.x > 0.7; const ph = p.__phase || ''; const k = look(p, time, dt, { yaw: sw ? 0.05 : 0.4, pitch: sw ? 0.05 : 0.1, seed: 40 + i, hold: [1.2, 3.5], speed: 5 });
    if (ph === 'entry' || ph === 'exit') setL(p, 0, ph === 'entry' ? -0.15 : 0.1, 0, ph === 'lean' ? 0.25 : 0, FLP * 0.15, 0);
    else if (sw) setL(p, 0, -0.05, 0, 0, FLP * (0.28 + 0.35 * Math.sin(time * 5.5 + p.ph)), 0);
    else { const wad = Math.sin(time * 5.2 + p.ph); setL(p, k.y * 0.6, k.p * 0.5, breath(time, 1.8, i, 0.018), 0, FLP * (0.22 + wad * 0.04), 0); } });
  ringed.forEach((s, i) => { if (!s.root.visible || s.root.rotation.x) return; const ry = s.root.rotation.y, d = 0.18 * Math.sin(time * 0.09 + i * 2), v = 0.18 * 0.09 * Math.cos(time * 0.09 + i * 2); s.root.position.x += Math.sin(ry) * d; s.root.position.z += Math.cos(ry) * d;
    const k = look(s, time, dt, { yaw: 0.45, pitch: 0.15, seed: 60 + i, hold: [2, 6], speed: 4 }), lift = Math.pow(Math.max(0, Math.sin(time * 0.5 + i * 3.1)), 3);
    // v1.6: raspa/muerde el borde del agujero (coincide con ev_seal)
    const scrapePulse = Math.pow(Math.max(0, Math.sin(time * 2.4 + i * 1.7)), 5), scrapeBout = 0.35 + 0.65 * Math.max(0, Math.sin(time * 0.18 + i * 2.2));
    const scrape = scrapePulse * scrapeBout;
    setL(s, k.y * (1 - scrape * 0.7), k.p * 0.35 + lift * 0.25 - scrape * 0.65, breath(time, 1.1, i, 0.03), galumph(s, dt, v, 60) * 0.7 + scrape * 0.15, Math.sin(time * 0.7 + i) * 0.12, Math.sin(time * 0.6 + i) * 0.25);
    s.body.rotation.x -= scrape * 0.28; });
  if (bearded) { const k = look(bearded, time, dt, { yaw: 0.7, pitch: 0.2, seed: 70, hold: [2, 5], speed: 4 }), yawn = burst(time, 26, 2.5, 3); setL(bearded, k.y, k.p + yawn * 0.6, breath(time, 1, 0, 0.03), 0, burst(time, 19, 1.5, 9) * 0.5 * Math.sin(time * 8), Math.sin(time * 0.5) * 0.3); }
  if (leoSwim) setL(leoSwim, Math.sin(time * 0.6) * 0.15, 0, 0, 0, 0.55 * Math.sin(time * 1.6), Math.sin(time * 2.4) * 0.8);
  walri.forEach((w, i) => { if (!w.root.visible) return; const k = look(w, time, dt, { yaw: 0.4, pitch: 0.12, seed: 80 + i, hold: [2.5, 7], speed: 3 }), rear = i === 0 ? burst(time, 34, 4, 2) : 0, flick = burst(time, 11, 1.6, i * 4 + 1);
    const spd = w.__crawlSp || 0.4;
    setL(w, k.y * (1 - rear) * 0.7, k.p * 0.5 + rear * 0.45, breath(time, 0.8, i, 0.035), rear * 0.3 + galumph(w, dt, spd, 45) * 1.1, (0.25 + flick * 0.55) * Math.sin(time * (4.5 + spd * 3) + i) * spd, Math.sin(time * 0.55 + i) * 0.25 * spd); });
  if (owlPerch && owlB.root) { const k = look(owlB, time, dt, { yaw: 1.15, pitch: 0.35, seed: 90, hold: [0.5, 2.8], speed: 14 });
    // v1.6: alas plegadas en hielo; solo estirón raro; aleteo solo si vuela
    const stretch = burst(time, 42, 0.9, 6) * 0.18, walk = burst(time, 20, 3.2, 1);
    setL(owlB, k.y, k.p, breath(time, 3, 0, 0.02), walk * 0.08, stretch, Math.sin(time * 1.2) * 0.04); }
  for (const c of bel) { const t = c.__pt || 0, q = c.root.quaternion; const yaw = Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)); let dy = yaw - (c.__py ?? yaw); dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.__py = yaw; c.__turn = lerp(c.__turn || 0, dy / Math.max(dt, 1e-3), dt * 2); c.body.rotation.z = clamp(-c.__turn * 1.2, -0.3, 0.3); setL(c, clamp(c.__turn * 0.6, -0.25, 0.25), 0, 0, 0, Math.sin(time * 1.3 + t) * 0.25, 0);
    if (c.root.position.y > -1.1 && time - (c.__sp || -99) > 9) { c.__sp = time; spout(c.root.position.clone().add(v3(0, 0.6, 0).addScaledVector(v3(0, 0, 1).applyQuaternion(q), c.L * 0.25)), 2.2); } }
  if (bow && bow.root) { const q = bow.root.quaternion; if (bow.root.position.y > -2 && time - (bow.__sp || -99) > 7) { bow.__sp = time; spout(bow.root.position.clone().add(v3(0, 1.2, 0).addScaledVector(v3(0, 0, 1).applyQuaternion(q), bow.L * 0.22)), 4.5); }
    // v1.6: nado natural; boca casi cerrada con ritmo leve (nunca trabada abierta)
    const near = bow.root.position.y > -5, feed = near ? (0.06 + 0.1 * Math.max(0, Math.sin(time * 0.42))) : 0.02;
    if (time - (bow.__mouthT || 0) > 0.15) { bow.__mouthT = time; setWhaleMouth(bow, feed); }
    setL(bow, Math.sin(time * 0.28) * 0.06, feed * 0.2, breath(time, 0.35, 0, 0.015), Math.sin(time * 0.38) * 0.14, Math.sin(time * 0.55) * 0.32, Math.sin(time * 0.7) * 0.22); if (bow.U) { bow.U.uAmp.value = 0.18 + Math.abs(Math.sin(time * 0.38)) * 0.12; bow.U.uPh.value = time * 1.1; } }
  updSpouts(dt); }
const FLP = +(params.get('flp') ?? 1); window.__simT = () => S.__st || 0;

// ---------- estado ----------
const S = window.__S = { pauseT: 0, warm: 0, warmT: 0, winter: 0, winterT: 0, aurora: 0, auroraT: 0, auroraBtn: false, dive: 0, diveT: 0, web: false, cam: 'tour', day: 0.2, bearE: 0.8, iceExt: 1, temp: -12, mode: 'above', hunt: null, huntT: 0 };
if (params.has('invierno')) S.winter = S.winterT = 1; if (params.has('aurora')) { S.auroraBtn = true; } if (params.has('calor')) S.warm = S.warmT = 1; if (params.has('buceo')) S.dive = S.diveT = 1; if (params.has('red')) S.web = true;
if (params.has('cam')) S.cam = params.get('cam');
const narr = new Narrator((s) => { const el = $('sub'); el.textContent = s; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 4200); });
const toast = (s) => { const el = $('toast'); el.innerHTML = s; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 2600); };

// ---------- red alimenticia ----------
const sp = t('sp'); const colPos = () => (colC ? colC.clone() : COL.clone()); const anchors = {
  emperor: () => (emps[0] ? topOf(emps[0].root, 0.3) : colPos().add(v3(0, 2, 0))), chick: () => (chicks[0] ? topOf(chicks[0].root, 0.2) : colPos().add(v3(1, 1, 0))), adelie: () => (adel[0] ? topOf(adel[0].root, 0.2) : colPos().add(v3(3, 1, 0))),
  weddell: () => topOf(ringed[0].root, 0.15), leopard: () => topOf(bearded.root, 0.15), elephant: () => topOf(walri[0].root, 0.2),
  skua: () => owlB.root.position.clone().add(v3(0, 0.7, 0)), petrel: () => gulls[1].root.position.clone(),
  algae: () => v3(4, -6, 6), phyto: () => v3(-30, -3, -12), krill: () => under.krill.position.clone().add(v3(0, -14, 0)), fish: () => codC.clone(),
  orca: () => bel[0].root.position.clone(), leoS: () => (leoSwim ? topOf(leoSwim.root, 0.3) : v3()), orcaH: () => topOf(bel[2].root, 0.4), orcaB: () => topOf(bel[0].root, 0.4), adeS: () => (pk[0] ? pk[0].root.position.clone().add(v3(0, 0.6, 0)) : v3()), gullD: () => gulls[0].root.position.clone().add(v3(0, 0.6, 0)), humpback: () => bow.root.position.clone(), clam: () => under.clamPos.clone() };
const EDGES = [['algae', 'krill'], ['phyto', 'krill'], ['krill', 'fish'], ['krill', 'humpback'], ['krill', 'adelie'], ['krill', 'petrel'], ['fish', 'emperor'], ['fish', 'weddell'], ['fish', 'elephant'], ['krill', 'leopard'], ['adelie', 'leopard'], ['emperor', 'leopard'], ['weddell', 'orca'], ['leopard', 'orca'], ['fish', 'orca'], ['chick', 'skua'], ['clam', 'weddell']];
const webGeo = new THREE.BufferGeometry(); webGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(EDGES.length * 6), 3)); webGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(EDGES.length * 6), 3));
for (let i = 0; i < EDGES.length; i++) webGeo.attributes.color.array.set([0.4, 1, 0.5, 1, 0.45, 0.35], i * 6);
const webLines = new THREE.LineSegments(webGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthTest: false, fog: false })); webLines.renderOrder = 10; webLines.visible = false; scene.add(webLines);
const pulseTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(0.35, 'rgba(255,240,160,.6)'); r.addColorStop(1, 'rgba(255,240,160,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
const pulseM = new THREE.PointsMaterial({ map: pulseTex, color: 0xfff0a0, size: 0.9, transparent: true, depthTest: false, blending: THREE.AdditiveBlending, fog: false }); const pulses = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(EDGES.length * 9), 3)), pulseM); pulses.renderOrder = 11; pulses.visible = false; scene.add(pulses);
const _tb = new THREE.Box3(); function topOf(o, m) { _tb.setFromObject(o); return v3((_tb.min.x + _tb.max.x) / 2, _tb.max.y + m, (_tb.min.z + _tb.max.z) / 2); }
const tagBox = $('tags'); const tags = {}; for (const k in anchors) { const d = document.createElement('div'); d.className = 'tag'; d.textContent = sp[k]; tagBox.appendChild(d); tags[k] = d; }
let tourKey = null;

// ---------- cámaras ----------
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.dampingFactor = 0.08; controls.target.set(0, 2, 0); controls.minDistance = 4; controls.maxDistance = 220;
renderer.domElement.addEventListener('pointerdown', () => { if (S.cam !== 'free') { S.pauseT = 6; controls.enabled = true; } });
const _bx = new THREE.Box3(), _bs = new THREE.Sphere(), _cs = new THREE.Sphere();
const camGoal = { pos: null, look: null }; let camLook = v3(0, 2, 0);
const TOUR = [
  { k: 'ev_colony', sp: 'emperor', side: 1, off: v3(6, 2.2, 6), obj: () => (emps[0] ? emps[0].root : bear.root) }, { k: 'ev_chick', sp: 'chick', side: 1, off: v3(3, 1.0, 3), obj: () => (chicks[0] ? chicks[0].root : bear.root) },
  { k: 'ev_adelie', sp: 'adelie', off: v3(3, 1.4, 4), obj: () => (adel[0] ? adel[0].root : bear.root), follow: 1 }, { k: 'hunt_leopard', sp: 'leopard', side: 1, off: v3(6, 2.5, 5), obj: () => bearded.root },
  { k: 'hunt_bird', sp: 'skua', off: v3(-4, 1.5, 6), obj: () => gulls[0].root, follow: 1 }, { k: 'ev_seal', sp: 'weddell', off: v3(-4, 3, 5), obj: () => ringed[0].root }, { k: 'ev_elephant', sp: 'elephant', side: 1, off: v3(8, 4, 7), obj: () => walri[0].root },
  { k: 'ev_skua', sp: 'skua', side: 1, off: v3(2.5, 0.8, -2.5), obj: () => owlB && owlB.root }, { k: 'ev_petrel', sp: 'petrel', off: v3(5, 1.5, 5) }, { k: 'ev_algae', sp: 'algae', off: v3(10, -4, 12) }, { k: 'ev_krill', sp: 'krill', off: v3(12, -3, 12) }, { k: 'ev_fish', sp: 'fish', get off() { const d = v3(codC.x, 0, codC.z).normalize(); return v3(-d.z * 8 - d.x * 3, -3, d.x * 8 - d.z * 3); } },
  { k: 'hunt_orca', sp: 'orca', off: v3(-12, 3, 12), obj: () => bel[0] && bel[0].root }, { k: 'ev_humpback', sp: 'humpback', off: v3(-1.4, 0.35, 1.6), obj: () => bow && bow.root, follow: 1 }, { k: 'ev_floor', sp: 'clam', off: v3(10, 5, 10) },
  { k: 'ix_huddle', sp: 'emperor', ix: 'huddle', dur: 14, off: v3(1, 0.6, 1), focus: () => ixFocus.huddle() }, { k: 'ix_chase', sp: 'leoS', ix: 'chase', dur: 14, track: 1, off: v3(1, 0.5, 1), focus: () => ixFocus.chase() },
  { k: 'ix_krill', sp: 'adeS', ix: 'krillfeed', dur: 12, track: 1, off: v3(1, 0.1, 1), focus: () => ixFocus.krillfeed() }, { k: 'ix_gull', sp: 'gullD', ix: 'gull', dur: 16, track: 1, off: v3(1, 0.3, 1), focus: () => ixFocus.gull() },
  { k: 'ix_orca', sp: 'orcaH', ix: 'orcahunt', dur: 16, track: 1, off: v3(1, 0.4, 1), focus: () => ixFocus.orcahunt() }, { k: 'ix_breach', sp: 'orcaB', ix: 'breach', dur: 14, off: v3(1, 0.2, 1), focus: () => ixFocus.breach() }];
let tourI = -1, tourT = 0;
function setCam(m) { S.cam = m; document.querySelectorAll('#camSeg button').forEach((b) => b.classList.toggle('on', b.dataset.c === m)); controls.enabled = m === 'free'; S.pauseT = 0; tourKey = null; if (m === 'tour') { tourI = -1; tourT = 99; } }

// ---------- acciones ----------
const sayP = (k) => narr.line(k, true);
const ACT = {
  aWarm() { S.warmT = S.warmT ? 0 : 1; sayP(S.warmT ? 'warm' : 'cool'); toast(S.warmT ? '🌡️ ' + t('warmOn') : '❄️'); },
  aAurora() { S.auroraBtn = !S.auroraBtn; if (S.auroraBtn) sayP('aurora'); },
  aSeason() { S.winterT = S.winterT ? 0 : 1; sayP(S.winterT ? 'winter' : 'summer'); toast(S.winterT ? '🌌 ' + t('winter') : '☀️ ' + t('summer')); },
  aDive() { S.diveT = S.diveT ? 0 : 1; if (S.cam === 'tour') setCam('auto'); sayP(S.diveT ? 'dive' : 'surface'); },
  aWeb() { S.web = !S.web; if (S.web) sayP('web'); },
};
for (const id in ACT) $(id).addEventListener('click', () => { narr.unlock(); ACT[id](); syncBtns(); });
function syncBtns() { $('aWarm').classList.toggle('on', !!S.warmT); $('aAurora').classList.toggle('on', S.auroraBtn); $('aSeason').classList.toggle('on', !!S.winterT); $('aDive').classList.toggle('on', !!S.diveT); $('aWeb').classList.toggle('on', S.web); $('aSeason').querySelector('i').textContent = S.winterT ? '🌌' : '☀️'; }
document.querySelectorAll('#camSeg button').forEach((b) => b.addEventListener('click', () => { narr.unlock(); setCam(b.dataset.c); }));
$('aMore').onclick = () => $('menu').classList.toggle('open'); $('menu').onclick = (e) => { if (e.target.id === 'menu') $('menu').classList.remove('open'); };
$('mVoice').onclick = () => { narr.unlock(); narr.setVoice(!narr.voiceOn); $('mVoice').classList.toggle('off', !narr.voiceOn); };
$('mSubs').onclick = () => { narr.subsOn = !narr.subsOn; narr.save(); $('mSubs').classList.toggle('off', !narr.subsOn); };
$('mFull').onclick = () => { const d = document.documentElement; (document.fullscreenElement ? document.exitFullscreen() : (d.requestFullscreen || d.webkitRequestFullscreen || (() => {})).call(d)); };
$('mLang').onclick = () => setLang(isEN ? 'es' : 'en');
$('mInfo').onclick = () => { $('about').classList.remove('hidden'); $('menu').classList.remove('open'); }; $('abOk').onclick = () => $('about').classList.add('hidden');
$('mHow').onclick = () => { introI = 0; showIntro(); $('menu').classList.remove('open'); };
$('mVoice').classList.toggle('off', !narr.voiceOn); $('mSubs').classList.toggle('off', !narr.subsOn);
$('abP').innerHTML = t('about');
addEventListener('keydown', (e) => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); const m = { c: 'aWarm', a: 'aAurora', i: 'aSeason', b: 'aDive', r: 'aWeb' }[k]; if (m) { narr.unlock(); ACT[m](); syncBtns(); } if (k === '1') setCam('free'); if (k === '2') setCam('auto'); if (k === '3') setCam('tour'); });
// intro
const INTRO = t('intro'); let introI = 0;
function showIntro() { const m = $('intro'); m.classList.remove('hidden'); $('introT').textContent = INTRO[introI][0]; $('introP').innerHTML = INTRO[introI][1]; $('introDots').innerHTML = INTRO.map((_, i) => `<i class="${i === introI ? 'on' : ''}"></i>`).join(''); $('introNext').textContent = introI < INTRO.length - 1 ? t('next') : t('ok'); }
$('introNext').onclick = () => { narr.unlock(); if (++introI >= INTRO.length) { $('intro').classList.add('hidden'); narr.line('intro', true); } else showIntro(); };
$('introSkip').onclick = () => { narr.unlock(); $('intro').classList.add('hidden'); narr.line('intro', true); };
if (QA) $('intro').classList.add('hidden'); else showIntro();
let factI = 0; const FACTS = t('facts'); const nextFact = () => { $('factTxt').textContent = FACTS[factI++ % FACTS.length]; }; nextFact(); setInterval(nextFact, 14000);

// ---------- simulación ----------
const clock = new THREE.Clock(); let frames = 0, fpsT = 0, lowFor = 0; window.__fps = 0;
const sunV = new THREE.Vector3(), tmp = v3(0, 0, 0), M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), dummy = new THREE.Object3D();
let bearPh = 0, bearA = 0, bearWp = v3(4, 0, 2), bearSwim = 0, lastHunt = 0, birdDive = -1;
function place(o, x, z, yOff = 0) { const h = hgt(x, z); o.position.set(x, (h > 0 ? h : 0) + yOff, z); return h; }
function face(o, dx, dz, k = 0.08) { const a = Math.atan2(dx, dz); let d = a - o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); o.rotation.y += d * k; }
function wander(time) { const a = time * 0.05; return v3(Math.cos(a) * 9 + Math.sin(a * 2.3) * 4, 0, Math.sin(a) * 8 + Math.cos(a * 1.7) * 3); }

function tick() {
  const STEP = params.has('step'), dt = STEP ? 1 / 24 : Math.min(clock.getDelta(), 0.05), time = STEP ? (S.__st || 0) + 5 : clock.elapsedTime; U.uT.value = time; S.__st = (S.__st || 0) + dt;
  // transiciones suaves
  S.warm = lerp(S.warm, S.warmT, dt * 0.35); S.winter = lerp(S.winter, S.winterT, dt * 0.5); S.dive = lerp(S.dive, S.diveT, dt * 0.6);
  S.day = (S.day + dt / 90) % 1;
  // sol: verano = día polar (bajo pero no se oculta); invierno = noche polar (bajo el horizonte)
  const elev = lerp(lerp(4, 22, 0.5 + 0.5 * Math.sin(S.day * 6.283)), lerp(-14, -5, 0.5 + 0.5 * Math.sin(S.day * 6.283)), S.winter) * Math.PI / 180, az = S.day * 6.283 + 0.6;
  sunV.set(Math.cos(elev) * Math.cos(az), Math.sin(elev), Math.cos(elev) * Math.sin(az)); sky.material.uniforms.sunPosition.value.copy(sunV); U.uSunDir.value.copy(sunV);
  const dayK = clamp(sunV.y * 6 + 0.25, 0, 1), night = 1 - dayK; U.uNight.value = night;
  const sunCol = new THREE.Color().setHSL(0.08 + 0.05 * clamp(sunV.y * 4, 0, 1), 0.7, 0.65 + 0.2 * clamp(sunV.y * 3, 0, 1)); U.uSunCol.value.copy(sunCol).multiplyScalar(dayK);
  U.uZen.value.setRGB(lerp(0.012, 0.16, dayK), lerp(0.02, 0.32, dayK), lerp(0.05, 0.6, dayK)); U.uHor.value.setRGB(lerp(0.03, 0.5, dayK), lerp(0.05, 0.66, dayK), lerp(0.1, 0.84, dayK));
  sun.position.copy(sunV).multiplyScalar(150); sun.intensity = 3.0 * dayK; sun.color.copy(sunCol); sun.castShadow = renderer.shadowMap.enabled && dayK > 0.04; sun.shadow.intensity = lerp(0.35, 0.85, dayK);
  hemi.intensity = lerp(0.035, 0.62, dayK); moon.intensity = 0.16 * night; moon.castShadow = renderer.shadowMap.enabled && night > 0.55 && dayK <= 0.08; moon.shadow.intensity = 0.45 * night; stars.material.opacity = clamp(night * 1.2 - 0.1, 0, 1); scene.environmentIntensity = lerp(0.05, 1.0, dayK * dayK);
  // v1.4: noche polar OSCURA (antes exposure subía de noche y dejaba hielo/animales de día)
  renderer.toneMappingExposure = lerp(0.48, 1.05, Math.pow(dayK, 0.85));
  S.aurora = lerp(S.aurora, S.auroraBtn ? 1 : (S.winter > 0.5 && night > 0.6 ? 0.45 : 0), dt * 0.8); aurora.set(S.aurora * (0.35 + 0.65 * night)); auroraLight.intensity = S.aurora * night * 0.35;
  updateEnv(!envRT);
  // hielo / clima
  S.iceExt = clamp(lerp(0.55, 1.05, S.winter) - S.warm * 0.55, 0.02, 1.05); floes.update(time, S.iceExt);
  const bs = 1 - S.warm * 0.28; ice.grp.scale.setScalar(lerp(ice.grp.scale.x, bs, dt)); U.uR.value = R0 * ice.grp.scale.x; U.uMelt.value = clamp(S.warm + (1 - S.winter) * 0.25, 0, 1); U.uSnow.value = lerp(0.5, 0.3, S.winter) + S.warm * 0.25;
  U.uAlgae.value = lerp(0.9, 0.25, S.winter) * (1 - S.warm * 0.5); S.temp = lerp(1, -32, S.winter) + S.warm * 7;
  under.phyto.material.opacity = 0.2 + 0.7 * (1 - S.winter) * (1 - S.warm * 0.3); under.krill.material.opacity = 0.35 + 0.5 * (1 - S.winter);
  under.phyto.rotation.y = time * 0.004; under.snowP.position.y = (time * -0.25) % 6; under.krill.rotation.y = time * 0.05;
  const uw = camera.position.y < 0; if (uw !== S.__uw) { S.__uw = uw; const f = $('fade'); if (f && !QA) { f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 350); } } U.uUnder.value = uw ? 1 : 0; under.rayM.uniforms.uK.value = uw ? dayK : 0; under.rays.forEach((r, i) => { r.visible = uw; r.lookAt(camera.position.x, r.position.y, camera.position.z); r.rotation.x = 0; });
  scene.fog = uw ? (scene.__uf || (scene.__uf = new THREE.FogExp2(0x042838, 0.032))) : null; if (uw) { scene.fog.density = lerp(0.045, 0.028, dayK); scene.fog.color.setRGB(0.008 + 0.02 * dayK, 0.04 + 0.12 * dayK, 0.07 + 0.16 * dayK); }
  sky.visible = !uw; stars.visible = !uw; scene.background = uw ? scene.fog.color : null;
  // oso: camina con oseznos; caza en agujero; con calentamiento nada buscando hielo
  S.bearE = clamp(S.bearE + dt * (S.warm > 0.5 ? -0.02 : 0.006) * (S.warm > 0.5 ? 1 : 1 - S.winter * 0.5), 0.05, 1);
  const swim = S.warm > 0.6; bearSwim = lerp(bearSwim, swim ? 1 : 0, dt);
  let goal;
  if (swim) { const a = time * 0.06; goal = v3(Math.cos(a) * (R0 * bs + 10), 0, Math.sin(a) * (R0 * bs + 10)); }
  else if (time - lastHunt > 38 || S.hunt === 'bear') { goal = holes[0].clone().multiplyScalar(bs).add(v3(1.6, 0, 0)); if (!S.hunt) { S.hunt = 'bear'; S.huntT = time; } }
  else goal = toIce(wander(time).multiplyScalar(bs), 0.6);
  const bp = bear.root.position, dx = goal.x - bp.x, dz = goal.z - bp.z, dist = Math.hypot(dx, dz), spd = dist > 0.6 ? (swim ? 1.2 : 1.1) * (0.6 + 0.4 * S.bearE) : 0;
  if (spd && !swim && !onIce(bp.x + dx / dist * 0.8, bp.z + dz / dist * 0.8, 0.4)) { toIce(goal, 0.6); }
  if (spd) { bp.x += dx / dist * spd * dt; bp.z += dz / dist * spd * dt; face(bear.root, dx, dz); bearPh += dt * spd * 4.2; }
  { const h = hgt(bp.x, bp.z); if (!swim && h < 0.4) { const c = toIce(bp.clone(), 0.5); bp.x = lerp(bp.x, c.x, dt * 3); bp.z = lerp(bp.z, c.z, dt * 3); } const yT = swim ? -0.15 + Math.sin(time * 2) * 0.05 : seat(bear, 0.75, 0.3); if (swim) bear.body.rotation.set(0, 0, 0); bp.y = lerp(bp.y, yT, dt * 6); }
  walkPose(bear, bearPh, spd, swim);
  if (S.hunt === 'bear' && dist < 0.8) { if (!S.__hs) { S.__hs = time; } bear.neck.rotation.x = 0.5 + Math.max(0, Math.sin((time - S.__hs) * 3)) * 0.4; if (time - S.__hs > 7) { S.hunt = 'bearOk'; S.__hs = 0; lastHunt = time; setTimeout(() => S.hunt === 'bearOk' && (S.hunt = null), 9000); S.bearE = clamp(S.bearE + 0.3, 0, 1); } }
  cubs.forEach((c, i) => { const tg = bp.clone().add(v3(-Math.sin(bear.root.rotation.y + 0.5 * (i ? 1 : -1)) * 2.2, 0, -Math.cos(bear.root.rotation.y + 0.5 * (i ? 1 : -1)) * 2.2)); const cp = c.root.position, ddx = tg.x - cp.x, ddz = tg.z - cp.z, d = Math.hypot(ddx, ddz), s = d > 0.4 ? Math.min(2.2, d * 1.2) : 0;
    if (!swim) toIce(tg, 0.5); if (s) { cp.x += ddx / d * s * dt; cp.z += ddz / d * s * dt; if (!swim && !onIce(cp.x, cp.z, 0.3)) toIce(cp, 0.5); face(c.root, ddx, ddz, 0.12); c.__ph = (c.__ph || i) + dt * s * 7; } const h = hgt(cp.x, cp.z); cp.y = lerp(cp.y, swim ? -0.1 : Math.max(seat(c, 0.36, 0.14), 0.3), dt * 6); walkPose(c, c.__ph || 0, s, swim); });
  // zorro: sigue al oso a distancia (carroñero)
  { const tg = toIce(bp.clone().add(v3(Math.sin(time * 0.3) * 7, 0, Math.cos(time * 0.3) * 7)), 0.5); const fp = fox.root.position, ddx = tg.x - fp.x, ddz = tg.z - fp.z, d = Math.hypot(ddx, ddz), s = d > 0.5 ? Math.min(2.5, d) : 0; if (s) { fp.x += ddx / d * s * dt; fp.z += ddz / d * s * dt; face(fox.root, ddx, ddz, 0.15); fox.__ph = (fox.__ph || 0) + dt * s * 11; } const h = hgt(fp.x, fp.z); if (!onIce(fp.x, fp.z, 0.3)) toIce(fp, 0.5); fp.y = Math.max(seat(fox, 0.2, 0.06), 0.1); walkPose(fox, fox.__ph || 0, s, false); fox.tail.rotation.y = Math.sin(time * 3) * 0.2;
    fox.mats[0].color.lerp(new THREE.Color(S.winter > 0.5 ? '#f6f4f0' : '#8a7660'), dt); }
  // focas en sus agujeros: suben a respirar
  ringed.forEach((s, i) => { const h = toIce(holes[i].clone().multiplyScalar(bs), 1.0); const ht = hgt(h.x, h.z); const hm = Math.max(ht, hgt(h.x + 0.8, h.z), hgt(h.x - 0.8, h.z), hgt(h.x, h.z + 0.8), hgt(h.x, h.z - 0.8)); holeMesh[i].position.set(h.x, hm + 0.08, h.z); let up = i === 0 && S.hunt === 'bear' && S.__hs ? Math.max(0, Math.sin((time - S.__hs) * 0.9)) : 0.5 + 0.5 * Math.sin(time * 0.35 + i * 2);
    s.root.position.set(h.x + 1.9, ht + 0, h.z); s.root.rotation.y = i * 2 + 1.6; if (i === 0 && !(S.hunt === 'bear' && S.__hs)) up = 1; s.root.visible = up > 0.15 || i === 0; if (up > 0.15) { const P = s.root.position, ry = s.root.rotation.y, sx = Math.sin(ry) * 0.7, sz = Math.cos(ry) * 0.7; s.root.rotation.x = 0; const off = bottomOff(s); P.y = Math.max(seat(s, 0.6, 0.18), ht) + off + 0.22;
      const ph = time * 0.5 + i * 3.1, lift = Math.pow(Math.max(0, Math.sin(ph)), 3), roll = Math.pow(Math.max(0, Math.sin(time * 0.13 + i)), 12);
      const scrape = Math.pow(Math.max(0, Math.sin(time * 2.4 + i * 1.7)), 5) * (0.35 + 0.65 * Math.max(0, Math.sin(time * 0.18 + i * 2.2)));
      // inclina la cabeza hacia el borde del agujero al raspar
      s.body.rotation.x -= lift * 0.18 + scrape * 0.32; s.body.rotation.y = Math.sin(time * 0.37 + i) * 0.25 * lift + scrape * 0.08 * Math.sin(time * 6);
      s.body.rotation.z += roll * 0.7 + Math.sin(time * 9) * 0.03 * Math.pow(Math.max(0, Math.sin(time * 0.21 + i * 2)), 20);
      s.body.scale.set(1 + Math.sin(time * 1.3 + i) * 0.015, 1 + Math.sin(time * 1.3 + i) * 0.02, 1);
      // micro avance hacia el agujero al morder
      P.x += Math.sin(ry) * (-0.12 * scrape); P.z += Math.cos(ry) * (-0.12 * scrape);
    } else if (i === 0) { s.root.position.set(h.x, ht - 0.35, h.z); s.root.rotation.x = -0.9; } });
  { const q = toIce(v3(-14 * bs, 0, -9 * bs), 0.3); bearded.root.rotation.y = 0.8; bearded.root.position.set(q.x, 0, q.z); const off = bottomOff(bearded); bearded.root.position.y = Math.max(seat(bearded, 1, 0.3), 0.3) + off + 0.22; bearded.body.rotation.x -= Math.pow(Math.max(0, Math.sin(time * 0.4 + 1)), 3) * 0.18; bearded.body.scale.y = 1 + Math.sin(time * 1.1) * 0.02; }
  walri.forEach((w, i) => {
    // v1.6: gateo/ondulación en hielo con aletas — no estatua en rieles
    if (!w.__crawl) w.__crawl = { a0: 3.7 + i * 0.3, r0: (R0 * 0.62 - i * 1.6), ph: i * 2.3 };
    const cr = w.__crawl, crawlWave = 0.5 + 0.5 * Math.sin(time * (0.55 + i * 0.08) + cr.ph);
    w.__crawlSp = 0.25 + crawlWave * 0.85;
    const a = cr.a0 + Math.sin(time * 0.045 + cr.ph) * 0.42, r = (cr.r0 + Math.sin(time * 0.06 + i) * 1.1) * bs;
    const q = toIce(v3(Math.cos(a) * r, 0, Math.sin(a) * r), 0.4), x = q.x, z = q.z;
    const yawT = -a + 0.55 + Math.sin(time * 0.2 + i) * 0.15;
    w.root.rotation.y = lerp(w.root.rotation.y || yawT, yawT, 1 - Math.exp(-dt * 2.5));
    w.root.visible = i < 2 || TIER > 0;
    w.root.position.x = lerp(w.root.position.x || x, x, 1 - Math.exp(-dt * 1.8));
    w.root.position.z = lerp(w.root.position.z || z, z, 1 - Math.exp(-dt * 1.8));
    w.root.position.y = Math.max(seat(w, 1.2, 0.5, w.__d || (w.__d = new THREE.Object3D())), 0.3) + (w.size ? 0.15 : -0.05);
    const gph = time * (1.6 + w.__crawlSp * 1.4) + cr.ph, gal = Math.max(0, Math.sin(gph));
    w.body.scale.set(1 + Math.sin(time * 0.9 + i) * 0.02, 1 + Math.sin(time * 0.9 + i) * 0.025 + gal * 0.04 * w.__crawlSp, 1);
    w.body.rotation.x = -0.06 - gal * 0.28 * w.__crawlSp;
    w.body.rotation.z = Math.sin(gph * 2) * 0.08 * w.__crawlSp;
  });
  updPenguins(time, dt, bs);
  animLife(time, dt);
  updBlobs();
  // aves
  if (owlPerch) {
    if (!owlB.perchP) { const p = toIce(v3(-7, 0, 5).multiplyScalar(ice.grp.scale.x), 0.6); owlB.perchP = v3(p.x, Math.max(solidH(p.x, p.z), 0.1), p.z); owlB.__walk = 0; blob(() => owlB, 0.25, 0.5); }
    // paseo corto ocasional + mirar alrededor; alas quietas
    const walk = burst(time, 20, 3.2, 1); owlB.__walk = (owlB.__walk || 0) + dt * walk * 0.55;
    const ox = Math.sin(owlB.__walk) * 0.55 * walk, oz = Math.cos(owlB.__walk * 0.7) * 0.4 * walk;
    const px = owlB.perchP.x + ox, pz = owlB.perchP.z + oz;
    owlB.root.position.set(px, Math.max(solidH(px, pz), 0.1), pz);
    owlB.root.rotation.y = Math.sin(time * 0.35) * 0.9 + Math.sin(time * 1.1) * 0.2 + walk * Math.atan2(ox, oz + 1e-3) * 0.3;
    owlB.body.scale.y = 1 + Math.sin(time * 2.2) * 0.012; owlB.body.rotation.z = Math.sin(time * 0.9) * 0.03; owlB.body.rotation.x = walk * Math.sin(time * 5) * 0.04;
  } else { const a = time * 0.12; owlB.root.position.set(Math.cos(a) * 26, Math.max(16 + Math.sin(time * 0.3) * 2, flightFloor((t) => [Math.cos(a + t * 0.3) * 26, Math.sin(a + t * 0.3) * 26], 3)), Math.sin(a) * 26); owlB.root.rotation.set(0, -a, Math.sin(time * 0.3) * 0.2); flap(owlB, time * 3.4, Math.sin(time * 0.5) > 0.3 ? 0.06 : 0.42); }
  gulls.forEach((b, i) => {
    // v1.6: petrel (i>=1) banca + radio/altitud variables — no vuelo láser
    const wobA = Math.sin(time * (0.13 + i * 0.02) + i * 2.1) * (0.12 + (i === 1 ? 0.22 : 0.08));
    const wobR = Math.sin(time * (0.17 + i * 0.03) + i) * (1.6 + (i === 1 ? 3.2 : 1.0));
    const a = time * (0.22 + i * 0.03) + i * 1.1 + wobA, r = 14 + i * 4 + wobR; let y = 10 + i * 1.5 + Math.sin(time * 0.9 + i) * 1.2 + Math.sin(time * 0.27 + i * 1.7) * (i === 1 ? 1.8 : 0.6);
    const rr = i === 0 ? R0 * 0.55 : R0 + r; if (i === 0) y = Math.max(y * 0.8, 1.2); const sp = 0.22 + i * 0.03, fl0 = flightFloor((t) => { const aa = a + sp * 2.5 * t; return [Math.cos(aa) * rr, Math.sin(aa) * rr]; }, i === 0 ? 1.6 : 2.5) * b.root.scale.x / Math.max(b.root.scale.x, 1); if (b.__fy === undefined) b.__fy = Math.max(y, fl0); const yt = Math.max(y, fl0); b.__fy = yt > b.__fy ? yt : lerp(b.__fy, yt, 1 - Math.exp(-dt * 1.5)); y = Math.max(b.__fy, solidH(Math.cos(a) * rr, Math.sin(a) * rr, true) + 1.2);
    const bank = Math.sin(time * (0.33 + i * 0.05) + i * 1.4) * (0.22 + (i === 1 ? 0.28 : 0.1));
    b.root.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr); b.root.rotation.set(bank * 0.35, -a + wobA * 0.4, 0.22 + bank);
    flap(b, time * (i % 2 ? 8.2 : 6.6) + i * 0.4, 0.42 + Math.abs(bank) * 0.15);
    if (b.fl) { const g = Math.min(1, Math.max(0, Math.sin(time * 0.31 + i * 2.2) * 2.2 - 0.6)); b.__fp = (b.__fp ?? i) + dt * (i === 0 ? 7 : 5.5) * (1 - g); const tg = Math.round((b.__fp - 1.2) / 6.283) * 6.283 + 1.2; b.__fp += (tg - b.__fp) * Math.min(1, dt * 3) * g; b.fl.value = b.__fp; b.root.position.y += Math.sin(b.__fp) * 0.04 * (1 - g) - g * 0.15; b.root.rotation.z = 0.22 + bank + Math.sin(time * 0.23 + i) * 0.12 + g * 0.12; b.root.rotation.x = bank * 0.35 + g * 0.06; }
  });
  if (perchGull) { perchGull.body.rotation.y = Math.sin(time * 0.7) * 0.6 + Math.sin(time * 2.3) * 0.15; perchGull.body.scale.y = 1 + Math.sin(time * 3) * 0.01; }
  // bajo el agua: belugas persiguen al bacalao; narvales; ballena de Groenlandia filtrando kril
  const ca = time * 0.09; codC.lerp(v3(Math.cos(ca) * 32, -8 + Math.sin(time * 0.2) * 2, Math.sin(ca) * 32), dt * 0.5);
  bel.forEach((c, i) => { const a = -time * 0.05 - i * 0.12, r = R0 * bs + 9 + i * 2.5, surf = Math.pow(Math.max(0, Math.sin(time * 0.5 + i * 1.7)), 6); swimTo(c, v3(Math.cos(a) * r, lerp(-3.5 - i * 0.8, -0.6, surf), Math.sin(a) * r), time, 1.7, dt); });
  
  { const a = time * 0.025 + 2, r = 70; const sf = Math.min(1, Math.max(0, Math.sin(time * 0.07 - 1) * 3 - 1.8)); swimTo(bow, v3(Math.cos(a) * r, lerp(-22 + Math.sin(time * 0.1) * 3, -0.9, sf), Math.sin(a) * r), time, 0.6 + sf * 0.4, dt); under.krill.position.lerp(bow.root.position.clone().add(v3(Math.cos(a + 0.4) * 8, 14, Math.sin(a + 0.4) * 8)), dt * 0.05); }
  if (krillIM) updKrill(time, dt);
  interact(time, dt, bs); cod.U.uPh.value = time * 7.5; const pred = bel[0].root.position;
  for (let i = 0; i < NCOD; i++) { const f = codP[i];
    // v1.6: banco suelto — cada pez con radio/fase propia (no V rígida); cola ya por instancia en shader
    const rx = 4.2 + Math.sin(f.ph * 3.1) * 3.2, ry = 2.0 + Math.cos(f.ph * 2.4) * 1.6, rz = 4.2 + Math.cos(f.ph * 1.7) * 3.2;
    const to = (v3(Math.sin(f.ph + time * (0.22 + (f.ph % 1) * 0.15)) * rx, Math.cos(f.ph * 2 + time * 0.18) * ry, Math.cos(f.ph + time * (0.22 + (f.ph % 1) * 0.12)) * rz)).sub(f.p);
    const wp = f.p.clone().add(codC); const away = wp.clone().sub(pred); const ad = away.length(); const acc = to.multiplyScalar(0.55);
    acc.x += Math.sin(time * 1.3 + f.ph * 5) * 0.35; acc.y += Math.cos(time * 1.1 + f.ph * 3) * 0.2; acc.z += Math.sin(time * 1.5 + f.ph * 4) * 0.35;
    if (ad < 9) acc.add(away.multiplyScalar(14 / (ad * ad + 1)));
    // separación suave de vecinos cercanos (muestra)
    if (i % 3 === 0) { const n = codP[(i + 7) % NCOD]; const d = f.p.clone().sub(n.p); const L = d.length(); if (L < 1.1 && L > 1e-3) acc.addScaledVector(d, (1.1 - L) * 2.2); }
    f.v.addScaledVector(acc, dt).multiplyScalar(0.955); if (f.v.length() > 5.5) f.v.setLength(5.5); f.p.addScaledVector(f.v, dt);
    // límites blandos del banco
    const rad = Math.hypot(f.p.x, f.p.z); if (rad > 9) f.p.multiplyScalar(9 / rad); f.p.y = clamp(f.p.y, -4.5, 3.5);
    dummy.position.copy(f.p).add(codC); tmp.copy(dummy.position).add(f.v); dummy.lookAt(tmp); dummy.updateMatrix(); cod.im.setMatrixAt(i, dummy.matrix); }
  cod.im.instanceMatrix.needsUpdate = true; 
  // red alimenticia
  const wv = S.web || tourKey; webLines.visible = pulses.visible = !!S.web; if (S.web) { const pa = webGeo.attributes.position.array, pp = pulses.geometry.attributes.position.array; EDGES.forEach(([a, b], i) => { const A = anchors[a](), B = anchors[b](); pa.set([A.x, A.y, A.z, B.x, B.y, B.z], i * 6); const k = (time * 0.4 + i * 0.13) % 1; const P = A.clone().lerp(B, k); pp.set([P.x, P.y, P.z], i * 3); }); webGeo.attributes.position.needsUpdate = true; pulses.geometry.attributes.position.needsUpdate = true; }
  { S.__tagT = (S.__tagT || 0) + dt; const vis = []; for (const k in tags) { const el = tags[k]; const show = S.web || tourKey === k; if (!show) { el.style.opacity = 0; continue; } const p = anchors[k](); const dist = camera.position.distanceTo(p); const big = (k === 'humpback' || k === 'orca' || k === 'orcaH' || k === 'orcaB'); if (dist < (big ? 5.5 : 1.8) || dist > 220) { el.style.opacity = 0; continue; } p.project(camera); if (p.z > 1 || Math.abs(p.x) > 1.02 || Math.abs(p.y) > 1.02 || (S.cam === 'tour' && (S.__tagT || 0) < 0.4)) { el.style.opacity = 0; continue; } vis.push({ el, x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight, w: (el._w || (el._w = el.offsetWidth || 90)) + 6, z: p.z }); }
    // etiquetas sin solaparse: las más cercanas se quedan, las demás suben en escalones
    vis.sort((a, b) => a.z - b.z); const placed = [];
    for (const v of vis) { let y = v.y, n = 0; while (n++ < 12 && placed.some((q) => Math.abs(q.x - v.x) < (q.w + v.w) / 2 && Math.abs(q.y - y) < 24)) y -= 26; v.y2 = y; placed.push({ x: v.x, y, w: v.w });
      v.el.style.opacity = 1; { const hw = v.w / 2 + 6; v.x = Math.min(Math.max(v.x, hw), innerWidth - hw); y = Math.min(Math.max(y, 70), innerHeight - 20); } v.el.style.transform = `translate(${v.x}px,${y}px) translate(-50%,-130%)`; v.el.classList.toggle('lead', y !== v.y); } }
  // cámara
  if (S.cam === 'free') { if (Math.abs(S.diveT - (controls.target.y < -1 ? 1 : 0)) > 0.5 && !S.__dv) { S.__dv = 1; } if (S.__dv) { controls.target.lerp(v3(0, S.diveT ? -12 : 2, 0), dt * 2); camera.position.y = lerp(camera.position.y, S.diveT ? -10 : 18, dt * 1.5); if (Math.abs(controls.target.y - (S.diveT ? -12 : 2)) < 0.3) S.__dv = 0; } controls.update(); }
  else { let pos, look;
    if (S.cam === 'tour') { tourT += dt; if (tourT > (QA ? 1e9 : (TOUR[tourI] && TOUR[tourI].dur) || 10) || tourI < 0) { if (tourI < 0 && params.has('ev')) tourI = +params.get('ev') - 1; tourT = 0; tourI = (tourI + 1) % TOUR.length; tourKey = TOUR[tourI].sp; narr.line(TOUR[tourI].k, true); S.__cut = 1; S.__tagT = 0; } const e = TOUR[tourI]; look = anchors[e.sp](); const F = e.focus && e.focus(); if (F || e.obj) { const o = F ? _fo : e.obj(); if (F) { look = F.c.clone(); _bs.radius = F.r; } else { _bx.setFromObject(o); if (!_bx.isEmpty()) { _bx.getBoundingSphere(_bs); look = _bs.center.clone(); } else _bs.radius = 1; }
        const r = Math.max(_bs.radius, 0.4), big = (e.sp === 'humpback' || e.sp === 'orca' || e.sp === 'orcaB' || e.sp === 'orcaH') ? 1 : 0, fovH = Math.min(camera.fov, 2 * Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) * 180 / Math.PI) * Math.PI / 180, dd = Math.max(r / Math.sin(fovH / 2) * (F ? 1.0 : e.follow ? 1.35 : 1.55) * (big ? 1.35 : 1), F ? r + 1.0 : r + 2.5, big ? r * 2.4 + 6 : (F ? 2.0 : 5.5)) * (params.has('zoom') ? +params.get('zoom') : 1);
        const dir = (F && F.d ? F.d.clone() : e.off.clone()).normalize(); if (e.side && !F) dir.applyAxisAngle(v3(0, 1, 0), o.rotation.y + (params.has('yaw') ? +params.get('yaw') : 0)); if (e.follow) { const ga = time * 0.22; dir.set(-Math.sin(ga) * 0.3 + Math.cos(ga) * 0.9, 0.25, Math.cos(ga) * 0.3 + Math.sin(ga) * 0.9).normalize(); } pos = look.clone().addScaledVector(dir, dd); pos.y = Math.max(pos.y, Math.max(hgt(pos.x, pos.z), 0) + 1.5, look.y + r * 0.25); if (F) { for (const f of [0.35, 0.6, 0.85]) { const m = look.clone().lerp(pos, f), hm = Math.max(hgt(m.x, m.z), 0) + 0.35; if (m.y < hm) pos.y += (hm - m.y) / f; } }
          if (look.y > -1 && !F) { const occ = [walri[0], walri[1], bearded, ...emps.slice(0, 6)].filter((c) => c && c.root !== o && c.root.visible).map((c) => { _bx.setFromObject(c.root); const sp2 = new THREE.Sphere(); _bx.getBoundingSphere(sp2); return sp2; }); const blocked = (P) => occ.some((q) => { const d = look.clone().sub(P), L = d.length(); d.divideScalar(L); const t = THREE.MathUtils.clamp(q.center.clone().sub(P).dot(d), 0, L); return P.clone().addScaledVector(d, t).distanceTo(q.center) < q.radius * 0.9 + 0.2; });
            if (blocked(pos)) { const base = pos.clone().sub(look); for (const ang of [0.7, -0.7, 1.4, -1.4, 2.1, -2.1, 2.8]) { const P = look.clone().add(base.clone().applyAxisAngle(v3(0, 1, 0), ang)); P.y = Math.max(P.y, Math.max(hgt(P.x, P.z), 0) + 1.5); if (!blocked(P)) { pos = P; break; } } } } } else pos = look.clone().add(e.off); }
    else { const au = S.auroraBtn && !S.diveT ? 1 : 0; S.__au = lerp(S.__au || 0, au, QA ? 1 : dt * 0.6); const a = lerp(time * 0.04, Math.PI / 2 + Math.sin(time * 0.05) * 0.3, S.__au), d = (S.diveT ? 72 : lerp(62, 70, S.__au)) * (innerHeight > innerWidth ? 1.45 : 1); look = v3(0, lerp(lerp(2, 34, S.__au), -14, S.dive), lerp(0, -90, S.__au)); pos = v3(Math.cos(a) * d, lerp(lerp(20 + Math.sin(time * 0.07) * 8, 9, S.__au), -11, S.dive), Math.sin(a) * d);
      const cyc = time % 30; if (!S.diveT && !S.auroraBtn && cyc > 18) { const o = (Math.floor(time / 30) % 2 || !emps[0] ? gulls[0] : emps[0]).root; _bx.setFromObject(o); _bx.getBoundingSphere(_bs); look = _bs.center.clone(); const dir = pos.clone().sub(look).setY(0).normalize(); dir.y = 0.45; pos = look.clone().addScaledVector(dir.normalize(), Math.max(_bs.radius * 6, 9)); tourKey = o === gulls[0].root ? 'skua' : 'emperor'; } else if (S.cam === 'auto') tourKey = null; }
    if (S.cam === 'tour' && S.diveT === 0 && look.y < -1 && pos.y > -2) pos.y = Math.min(pos.y, look.y + 3);
    if (look.y > -1 && !S.diveT) { pos.y = Math.max(pos.y, Math.max(hgt(pos.x, pos.z), 0) + 1.5); for (const o of [walri[0] && walri[0].root, walri[1] && walri[1].root, bearded && bearded.root, gulls[0] && gulls[0].root, gulls[1] && gulls[1].root]) { if (!o || !o.visible) continue; _bx.setFromObject(o); if (_bx.isEmpty()) continue; _bx.getBoundingSphere(_cs); const rr = _cs.radius * 1.25 + camera.near + 0.3, d = pos.distanceTo(_cs.center); if (d < rr) pos.add(pos.clone().sub(_cs.center).setLength(rr - d + 0.01)); } }
    // v1.6: nunca meter la cámara dentro de cetáceos (malla hueca)
    for (const o of [bow && bow.root, bel[0] && bel[0].root, bel[1] && bel[1].root, bel[2] && bel[2].root]) {
      if (!o || !o.visible) continue; _bx.setFromObject(o); if (_bx.isEmpty()) continue; _bx.getBoundingSphere(_cs);
      const rr = _cs.radius * 1.2 + 2.2 + camera.near, d = pos.distanceTo(_cs.center);
      if (d < rr && d > 1e-4) pos.add(pos.clone().sub(_cs.center).setLength(rr - d + 0.02));
    }
    if (S.pauseT > 0) { S.pauseT -= dt; controls.update(); if (S.pauseT <= 0) controls.enabled = false; } else {
    const cut = S.__cut && S.cam === 'tour'; S.__cut = 0; const fol = S.cam === 'tour' && TOUR[tourI] && (TOUR[tourI].follow || TOUR[tourI].track), ck = QA || cut ? 1 : 1 - Math.exp(-dt * (fol ? 3 : 1.1)); camera.position.lerp(pos, ck); camLook.lerp(look, QA || cut ? 1 : 1 - Math.exp(-dt * (fol ? 10 : 2.2))); if (!QA && !cut && look.y > -1 && !S.diveT) camera.position.y = Math.max(camera.position.y, Math.max(hgt(camera.position.x, camera.position.z), 0) + 1.2); if (look.y > -1 && !S.diveT) { const cp = camera.position; for (const c of [walri[0], walri[1], bearded, gulls[0], gulls[1]]) { if (!c || !c.root.visible) continue; _bx.setFromObject(c.root); if (_bx.isEmpty()) continue; _bx.getBoundingSphere(_cs); const rr = _cs.radius * 1.3 + 0.4, d = cp.distanceTo(_cs.center); if (d < rr) cp.add(cp.clone().sub(_cs.center).setLength(rr - d + 0.01)); } }
    { const cp = camera.position; for (const c of [bow, bel[0], bel[1], bel[2]]) { if (!c || !c.root || !c.root.visible) continue; _bx.setFromObject(c.root); if (_bx.isEmpty()) continue; _bx.getBoundingSphere(_cs); const rr = _cs.radius * 1.25 + 2.4, d = cp.distanceTo(_cs.center); if (d < rr && d > 1e-4) cp.add(cp.clone().sub(_cs.center).setLength(rr - d + 0.02)); } }
    camera.lookAt(camLook); controls.target.copy(camLook); } }
  if (Math.abs(camera.position.y) < 0.35) camera.position.y = camera.position.y < 0 ? -0.35 : 0.35;
  // HUD
  $('vIce').style.width = Math.round(S.iceExt / 1.05 * 100) + '%'; $('vBear').style.width = Math.round(S.bearE * 100) + '%'; $('vFood').style.width = Math.round((1 - S.winter * 0.7) * (1 - S.warm * 0.3) * 100) + '%';
  $('vTemp').textContent = nf(S.temp, 0) + ' °C'; $('bState').textContent = (S.winter > 0.5 ? t('winter') : t('summer')) + (S.warm > 0.5 ? ' · ' + t('warmOn') : ''); $('where').textContent = uw ? t('below') : t('above');
  $('vBear').classList.toggle('low', S.bearE < 0.35);
  // render
  if (film) film.uniforms.uTime.value = time;
  if (!window.__noR) { if (composer) composer.render(); else renderer.render(scene, camera); }
  // fps y bajada automática de calidad
  frames++; fpsT += dt; if (fpsT >= 1) { window.__fps = Math.round(frames / fpsT); frames = 0; fpsT = 0; if (!QA && window.__fps < TARGET * 0.75) { if (++lowFor >= 3) { lowFor = 0; degrade(); } } else lowFor = 0; }
  window.__ready = true; if (!STEP) requestAnimationFrame(tick);
}
window.__step = (n) => { window.__noR = 1; for (let i = 0; i < n - 1; i++) tick(); window.__noR = 0; tick();
}
const DEG = [() => { steps = 1; buildPost(); }, () => { pr = Math.max(0.75, pr * 0.8); renderer.setPixelRatio(pr); onResize(); }, () => { bear.root.traverse((o) => { if (o.material && o.material.isShaderMaterial && o.material.uniforms.uK && o.material.uniforms.uK.value > 0.5) o.visible = false; }); }, () => { renderer.shadowMap.enabled = false; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }, () => { bloom = null; composer = null; }, () => { pr = Math.max(0.6, pr * 0.8); renderer.setPixelRatio(pr); onResize(); }];
let degI = 0; function degrade() { if (degI >= DEG.length) return; DEG[degI++](); window.__deg = degI; }
window.__degrade = degrade;
function swimTo(c, goal, time, speed, dt) { const p = c.root.position, d = goal.clone().sub(p), L = d.length(); if (L > 0.1) { p.addScaledVector(d.normalize(), Math.min(L, speed * dt * 3)); const m = new THREE.Matrix4().lookAt(goal, p, v3(0, 1, 0)); const q = new THREE.Quaternion().setFromRotationMatrix(m); c.root.quaternion.slerp(q, dt * 1.5); }
  c.U.uPh.value = time * (2.2 / Math.sqrt(c.L / 4.5)) ; c.fluke.rotation.x = Math.sin(c.U.uPh.value - 4.0) * 0.35; }
function onResize() { camera.aspect = innerWidth / innerHeight; camera.fov = innerHeight > innerWidth ? 62 : 48; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); if (composer) { composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); } }
addEventListener('resize', onResize);
// posiciones iniciales
place(bear.root, 4, 2); cubs.forEach((c, i) => place(c.root, 2 + i, 0)); place(fox.root, -3, 5); [...bel, ...nar].forEach((c, i) => c.root.position.set(30 + i * 3, -10, 10 * i)); bow.root.position.set(60, -22, 0);
setCam(S.cam); syncBtns();
$('loading').classList.add('gone'); requestAnimationFrame(tick);
window.__tier = () => ({ TIER, pr, shells: SH, gtao: !!gtao, composer: !!composer, shadows: renderer.shadowMap.enabled, deg: degI });
window.__dbg = () => ({ sun: [sun.intensity, sun.color.getHexString(), sun.position.toArray()], hemi: hemi.intensity, moon: moon.intensity, aur: auroraLight.intensity, ex: renderer.toneMappingExposure, ei: scene.environmentIntensity, env: !!scene.environment, bs: ice.grp.scale.x, progs: renderer.info.programs.map((p) => [p.name, p.diagnostics ? 1 : 0]), lights: (() => { const o = []; scene.traverse((x) => x.isLight && o.push(x.type + ":" + x.intensity)); return o; })() });
