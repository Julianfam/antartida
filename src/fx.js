// Salpicaduras: gotas balísticas (Points) + anillo de espuma que se abre en la superficie. Barato: un solo draw call para las gotas.
import * as THREE from 'three';
export function makeFX(scene, tier) {
  const N = [160, 320, 480][tier] || 240, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N); let head = 0;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); for (let i = 0; i < N; i++) pos[i * 3 + 1] = -999;
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), r = x.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(235,245,255,.7)'); r.addColorStop(1, 'rgba(235,245,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c); const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: tex, size: 0.18, transparent: true, depthWrite: false, opacity: 0.9, sizeAttenuation: true })); pts.frustumCulled = false; scene.add(pts);
  const rings = [...Array(4)].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.6, 1, 32), new THREE.MeshBasicMaterial({ map: tex, color: '#f4fbff', transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.visible = false; m.__t = 9; scene.add(m); return m; });
  function splash(p, s = 1, up = 1) { const n = Math.round(40 * s * (tier ? 1 : 0.5)); for (let k = 0; k < n; k++) { const i = head; head = (head + 1) % N; const a = Math.random() * 6.283, h = Math.random(); pos[i * 3] = p.x + Math.cos(a) * 0.3 * s; pos[i * 3 + 1] = Math.max(p.y, 0.02); pos[i * 3 + 2] = p.z + Math.sin(a) * 0.3 * s; const sp = (0.8 + Math.random() * 2.2) * Math.sqrt(s); vel[i * 3] = Math.cos(a) * sp; vel[i * 3 + 1] = (2 + h * 4.5) * Math.sqrt(s) * up; vel[i * 3 + 2] = Math.sin(a) * sp; life[i] = 0.6 + Math.random() * 0.9; }
    const m = rings.find((q) => q.__t > 1.6) || rings[0]; m.__t = 0; m.__s = s; m.position.set(p.x, 0.04, p.z); m.visible = true; }
  function update(dt) { for (let i = 0; i < N; i++) { if (life[i] <= 0) continue; life[i] -= dt; vel[i * 3 + 1] -= 9.8 * dt; pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt; if (life[i] <= 0 || pos[i * 3 + 1] < -0.1) { life[i] = 0; pos[i * 3 + 1] = -999; } } g.attributes.position.needsUpdate = true;
    for (const m of rings) { if (m.__t > 1.6) { m.visible = false; continue; } m.__t += dt; const u = m.__t / 1.6, k = m.__s * (0.6 + u * 2.2); m.scale.set(k, k, 1); m.material.opacity = 0.7 * (1 - u); } }
  return { splash, update };
}
