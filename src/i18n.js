// Idioma: ?lang=en o localStorage 'antartida_lang'. Todos los textos visibles pasan por t().
import { ES, EN } from './texts.js';
// Colección Micro Mundos: ?lang= manda (y se guarda); luego 'mm_lang' (compartido), luego 'antartida_lang'.
const q = new URLSearchParams(location.search).get('lang');
const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const ok = (l) => (l === 'en' || l === 'es' ? l : null);
export const LANG = ok(q) || ok(get('mm_lang')) || ok(get('antartida_lang')) || 'en';
try { localStorage.setItem('antartida_lang', LANG); localStorage.setItem('mm_lang', LANG); } catch (e) {}
export const isEN = LANG === 'en';
const D = isEN ? EN : ES;
export function t(k) { const v = D[k]; return v === undefined ? (ES[k] !== undefined ? ES[k] : k) : v; }
export function setLang(l) { try { localStorage.setItem('antartida_lang', l); localStorage.setItem('mm_lang', l); } catch (e) {} const u = new URL(location.href); u.searchParams.set('lang', l); location.href = u.toString(); }
export function nf(x, d = 0) { return x.toLocaleString(isEN ? 'en-US' : 'es-CO', { minimumFractionDigits: d, maximumFractionDigits: d }); }
export function applyDOM() { document.documentElement.lang = LANG; document.querySelectorAll('[data-t]').forEach((e) => { e.innerHTML = t(e.dataset.t); }); document.querySelectorAll('[data-tt]').forEach((e) => { e.title = t(e.dataset.tt); }); document.title = t('title'); }
