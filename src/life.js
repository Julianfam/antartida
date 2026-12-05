// Motor de "vida": miradas con pausas (sacadas), respiración, y helpers para escribir la deformación por instancia (root.userData.L)
const H = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// mirada: elige un objetivo, gira con amortiguación crítica, se queda mirando un rato; a veces se "fija" en algo
export function look(o, time, dt, { yaw = 0.7, pitch = 0.25, hold = [1.2, 4], speed = 5, seed = 0 } = {}) {
  const k = o.__lk || (o.__lk = { n: seed * 13.7, next: 0, y: 0, p: 0, vy: 0, vp: 0, ty: 0, tp: 0 });
  if (time > k.next) { k.n++; const r = H(k.n + seed); k.ty = (H(k.n * 1.7 + seed) * 2 - 1) * yaw * (r > 0.25 ? 1 : 0); k.tp = (H(k.n * 2.3 + seed) * 2 - 1) * pitch; k.next = time + hold[0] + H(k.n * 3.1 + seed) * (hold[1] - hold[0]); }
  const w = speed, d = Math.min(dt, 0.05); k.vy += (w * w * (k.ty - k.y) - 2 * w * k.vy) * d; k.y += k.vy * d; k.vp += (w * w * (k.tp - k.p) - 2 * w * k.vp) * d; k.p += k.vp * d; return k; }
export const breath = (time, rate, seed, amp) => amp * (0.5 + 0.5 * Math.sin(time * rate + seed * 5.1)) ** 1.5;
// pulso esporádico 0..1 (p. ej. aletear, bostezar, alzar la cabeza) con periodo aproximado y duración
export function burst(time, period, dur, seed) { const n = Math.floor((time + seed * 7.3) / period), t0 = n * period + H(n + seed) * (period - dur) - seed * 7.3, u = (time - t0) / dur; return u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0; }
export function setL(o, a0 = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0, a5 = 0) { const L = o.root.userData.L || (o.root.userData.L = [0, 0, 0, 0, 0, 0, 0, 0]); L[0] = a0; L[1] = a1; L[2] = a2; L[3] = a3; L[4] = a4; L[5] = a5; return L; }
export const hash = H;

