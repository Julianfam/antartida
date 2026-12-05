// Ruido de valor 3D y fbm (determinista) para modelar el hielo.
const P = new Uint8Array(512); { let s = 1337; const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const h = (x, y, z) => P[(P[(P[x & 255] + y) & 255] + z) & 255] / 255;
const f = (t) => t * t * (3 - 2 * t), l = (a, b, t) => a + (b - a) * t;
export function noise(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = f(x - X), v = f(y - Y), w = f(z - Z);
  return l(l(l(h(X, Y, Z), h(X + 1, Y, Z), u), l(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), u), v), l(l(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), u), l(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1; }
export function fbm(x, y, z, o = 4) { let a = 0.5, s = 0, fr = 1; for (let i = 0; i < o; i++) { s += a * noise(x * fr, y * fr, z * fr); fr *= 2.03; a *= 0.5; } return s; }
export function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
