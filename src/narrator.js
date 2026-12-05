// Narrador opcional: voz natural del navegador (ranking igual a Cuerpo Humano), subtítulos y botón de silencio.
import { isEN, t } from './i18n.js';
export function speechText(s) {
  let x = String(s).replace(/<[^>]+>/g, '');
  x = isEN ? x.replace(/HCO₃⁻/g, 'bicarbonate').replace(/HCl/g, 'stomach acid').replace(/H⁺/g, 'hydrogen ions').replace(/CO₂/g, 'carbon dioxide').replace(/\bpH\b/g, 'P H').replace(/(\d)–(\d)/g, '$1 to $2').replace(/\bh\b/g, 'hours').replace(/\bmin\b/g, 'minutes').replace(/\bm²/g, 'square meters').replace(/\bcm\/s\b/g, 'centimeters per second').replace(/~/g, 'about ').replace(/×/g, ' times ')
    : x.replace(/HCO₃⁻/g, 'bicarbonato').replace(/HCl/g, 'ácido clorhídrico').replace(/H⁺/g, 'iones de hidrógeno').replace(/CO₂/g, 'dióxido de carbono').replace(/\bpH\b/g, 'pe hache').replace(/(\d)–(\d)/g, '$1 a $2').replace(/\bh\b/g, 'horas').replace(/\bmin\b/g, 'minutos').replace(/\bm²/g, 'metros cuadrados').replace(/\bcm\/s\b/g, 'centímetros por segundo').replace(/~/g, 'unos ').replace(/×/g, ' por ');
  return x.replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\u{FE0F}\u{200D}\u{20E3}\u{1F3FB}-\u{1F3FF}]/gu, '')
    .replace(/[^\p{L}\p{N}\s.,;:¡!¿?'"()\-]/gu, ' ').replace(/\s+/g, ' ').trim();
}
const pickers = new Map();
function pickI(arr) { let p = pickers.get(arr); if (!p || !p.length) { p = arr.map((_, i) => i).sort(() => Math.random() - 0.5); pickers.set(arr, p); } return p.pop(); }
// Clips grabados (voz propia): audio/manifest.js → window.VOICE_CLIPS (ES) / audio/en/manifest.js → window.VOICE_CLIPS_EN. ID = 'pn_' + clave + '_' + n.º (ver /workspace/voz). Sin clip: voz del navegador.
const PRE = 'an_';
export class Narrator {
  constructor(onSub) {
    this.onSub = onSub; this.voiceOn = true; this.subsOn = true; this.unlocked = false; this.q = []; this.cur = null; this.voice = null; this.log = (window.__voz = []);
    try { const s = JSON.parse(localStorage.getItem('antartida_narr') || '{}'); if (s.v === false) this.voiceOn = false; if (s.s === false) this.subsOn = false; } catch (e) {}
    const syn = window.speechSynthesis; this.syn = syn || null;
    const rank = isEN ? (v) => { const n = v.name, l = v.lang.replace('_', '-'); let r = 0;
      if (/Natural|Online|Neural/i.test(n)) r += 40; if (/Jenny|Aria|Guy|Ana|Michelle|Christopher|Eric|Ava|Andrew|Emma|Brian/i.test(n)) r += 10;
      if (/Google/i.test(n)) r += 25; if (/Samantha|Alex|Allison|Ava|Tom|Susan/i.test(n)) r += 20;
      if (/en-US/i.test(l)) r += 8; else if (/en-(CA|GB|AU|IE|NZ)/i.test(l)) r += 4;
      if (/eSpeak|compact|Zira|David|Mark|Hazel/i.test(n)) r -= 15; if (v.localService === false) r += 1; return r; }
      : (v) => { const n = v.name, l = v.lang.replace('_', '-'); let r = 0;
      if (/Natural|Online|Neural/i.test(n)) r += 40;
      if (/Salome|Gonzalo|Dalia|Jorge|Elena|Tomas|Paloma|Alonso|Camila|Lorenzo/i.test(n)) r += 10;
      if (/Google/i.test(n)) r += 25; if (/Paulina|M[oó]nica|Juan|Diego|Marisol|Ang[eé]lica/i.test(n)) r += 20;
      if (/es-CO/i.test(l)) r += 8; else if (/es-(419|MX|US)/i.test(l)) r += 6; else if (/es-(AR|CL|PE|VE)/i.test(l)) r += 4; else if (/es-ES/i.test(l)) r += 2;
      if (/eSpeak|compact|Sabina|Helena|Laura|Pablo|Raul/i.test(n)) r -= 15; if (v.localService === false) r += 1; return r; };
    const choose = () => { if (!syn) return; const V = syn.getVoices().filter((v) => (isEN ? /^en/i : /^es/i).test(v.lang)); this.voice = V.sort((a, b) => rank(b) - rank(a))[0] || null; window.__voice = this.voice ? this.voice.name : 'default'; };
    if (syn) { choose(); syn.onvoiceschanged = choose; }
  }
  save() { try { localStorage.setItem('antartida_narr', JSON.stringify({ v: this.voiceOn, s: this.subsOn })); } catch (e) {} }
  unlock() { if (this.unlocked) return; this.unlocked = true; if (this.syn) { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; this.syn.speak(u); } catch (e) {} } }
  setVoice(on) { this.voiceOn = on; if (!on) this.stop(); this.save(); }
  line(key, priority) { const L = t('N')[key]; if (!L) return; const i = pickI(L); this.say(L[i], priority, PRE + key + '_' + (i + 1)); }
  clip(id) { const c = id && ((typeof window !== 'undefined' && (isEN ? window.VOICE_CLIPS_EN : window.VOICE_CLIPS)) || {})[id]; return c && c.f ? c : null; }
  halt() { if (this.au) { try { this.au.pause(); } catch (e) {} this.au = null; } if (this.syn && (this.syn.speaking || this.syn.pending)) this.syn.cancel(); }
  say(text, priority, id) { const item = { text, id };
    // Acciones seguidas: corta lo que suena enseguida y espera un instante (debounce); sólo suena la última frase, limpia.
    if (priority) {
      this.q.length = 0; this.tok = (this.tok || 0) + 1; this.cur = null;
      this.halt();
      this.pend = item; clearTimeout(this.pT);
      this.pT = setTimeout(() => { const p = this.pend; this.pend = null; if (p) { this.q.unshift(p); if (!this.cur) this.next(); } }, 320);
      return;
    }
    if (this.pend) { if (this.q.length >= 2) this.q.shift(); this.q.push(item); return; }
    if (this.q.length >= 2) this.q.shift();
    this.q.push(item); if (!this.cur) this.next();
  }
  next() {
    const it = this.q.shift(); this.cur = it || null; if (!it) { return; } const text = it.text, clip = this.clip(it.id);
    if (this.subsOn) this.onSub(text); const sp = speechText(text); this.log.push(sp);
    const dur = sp.length / 13 + 1.2; let done = false; const tok = this.tok = (this.tok || 0) + 1; const fin = () => { if (done || tok !== this.tok) return; done = true; this.cur = null; setTimeout(() => this.next(), 300); };
    if (this.voiceOn && this.unlocked && clip) {
      try { const a = new Audio(clip.f); this.au = a; a.onended = fin; a.onerror = () => { this.au = null; this.ttsOr(sp, dur, fin); }; const pr = a.play(); if (pr && pr.catch) pr.catch(() => { this.au = null; this.ttsOr(sp, dur, fin); }); setTimeout(fin, ((clip.d || dur) + 3) * 1000); this.log.push('clip:' + it.id); } catch (e) { this.ttsOr(sp, dur, fin); }
    } else this.ttsOr(sp, dur, fin);
  }
  ttsOr(sp, dur, fin) {
    if (this.voiceOn && this.unlocked && this.syn) {
      try { const u = new SpeechSynthesisUtterance(sp); if (this.voice) { u.voice = this.voice; u.lang = this.voice.lang; } else u.lang = isEN ? 'en-US' : 'es-419';
        u.rate = this.voice && /Natural|Online|Google/i.test(this.voice.name) ? 1.0 : 0.95; u.pitch = 1.05; u.onend = fin; u.onerror = fin; this.syn.speak(u); setTimeout(fin, dur * 1600 + 2500); } catch (e) { setTimeout(fin, dur * 1000); }
    } else setTimeout(fin, dur * 1000);
  }
  stop() { this.q.length = 0; this.pend = null; clearTimeout(this.pT); this.tok = (this.tok || 0) + 1; this.cur = null; this.halt(); if (this.syn) this.syn.cancel(); }
}
