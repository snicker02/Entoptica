// Entoptica — small changes to a look (Evolve, the mutation grid), new looks (Surprise me), and keeping the photo in one.
// MIT License, Copyright (c) 2026 Brad Stefanov (snicker02)
import { SCHEMA, CONTROLS, MAP_PARAMS, MAP_TYPES, PAL_IRIS, SYM_TYPES, LAYER_DEFAULT, defaults, normOrder, randomizeSection, rangeOf } from './params.js';

export const SOURCES = ['ph', 'dw', 'qc', 'rd', 'py', 'fr', 'pt'];
const SEC = { ph: 'photo', dw: 'warp', qc: 'quasi', rd: 'rd', py: 'phys', fr: 'fractal', pt: 'pattern' };
const rnd = (a, b) => a + Math.random() * (b - a), chance = (p) => Math.random() < p, pick = (a) => a[Math.floor(Math.random() * a.length)];
export const copyLook = (P) => JSON.parse(JSON.stringify(P));
const FX = ['fx_rip', 'fx_swirl', 'fx_liquid', 'fx_sol', 'fx_glitch'];   // each is off at 0

/** The same look with the photo at the bottom of the stack and its other layers blended over it. */
export function withPhoto(P) {
  if (P.ph_on) return P;
  const o = copyLook(P);
  Object.assign(o, { ph_on: true, ph_op: 1, ph_bl: 0, ph_edge: o.ph_edge === 2 ? 0 : o.ph_edge, lay: ['ph', ...normOrder(P.lay).filter((s) => s !== 'ph')] });
  for (const s of SOURCES) if (s !== 'ph' && o[s + '_on'] && [0, 1, 2, 5, 6].includes(o[s + '_bl'])) { o[s + '_bl'] = 4; o[s + '_op'] = Math.min(0.75, o[s + '_op']); }   // Difference shows on white skies and on shadows alike
  return o;
}

// keep whole numbers whole and everything inside its slider
function put(P, k, v) { const g = rangeOf(CONTROLS[k], P); v = Math.max(g.min, Math.min(g.max, v)); P[k] = g.step >= 1 ? Math.round(v) : +v.toFixed(5); }
const wrap1 = (v) => ((v % 1) + 1) % 1;
function setMap(P, i, t) {
  const d = MAP_PARAMS[t]; P[`m${i}_t`] = t;
  P[`m${i}_a`] = d[2]; P[`m${i}_b`] = d[3]; P[`m${i}_sc`] = +rnd(0.8, 1.25).toFixed(2); P[`m${i}_rot`] = 0; P[`m${i}_spin`] = 0;
  for (const c of ['a', 'b']) { const k = `m${i}_${c}`, g = rangeOf(CONTROLS[k], P); put(P, k, P[k] + rnd(-0.12, 0.12) * (g.max - g.min)); }
}
/** Which sections of a look do something right now. */
export function active(P) {
  const on = SOURCES.filter((s) => P[s + '_on']).map((s) => SEC[s]);
  for (let i = 1; i <= 4; i++) if (P[`m${i}_t`] > 0) on.push('map' + i);
  if (P.sy_mode > 0) on.push('sym'); if (P.fb_amt > 0) on.push('fb'); if (P.pc_amt > 0) on.push('pal');
  return on;
}
const plain = (P) => !active(P).some((s) => s !== 'photo') && !FX.some((k) => P[k]) && !(P.po_edge > 0);

/** The look P with some of it changed. strength 0..1. The photo stays where it is, and the view, motion and output too. */
export function evolveLook(P, strength) {
  const o = copyLook(P), on = active(P), s = strength;
  // numbers of the parts in use move a little
  for (const sec of SCHEMA) {
    if (['layers', 'motion', 'out', 'fx'].includes(sec.id)) continue;
    for (const c of sec.ctl) {
      if (c.t !== 'range' || c.norand || c.struct) continue;
      const mi = sec.id === 'maps' ? 'map' + c.k[1] : null;
      if (mi ? !on.includes(mi) : sec.id !== 'post' && !on.includes(sec.id)) continue;
      if (/_(op|off|hue|disp)$/.test(c.k) || /^(rd_|py_)(steps|feed|kill|speed|sa|sd|ra)/.test(c.k) || c.k === 'pc_post') continue;
      if (sec.id === 'post' && !(o[c.k] > 0 && c.k !== 'po_brad') || !chance(0.45)) continue;
      const g = rangeOf(c, o), r = c.dyn ? [g.min, g.max] : c.r || [c.min, c.max], w = r[1] - r[0];
      put(o, c.k, o[c.k] + rnd(-1, 1) * w * s * (c.k === 'fb_amt' || sec.id === 'post' ? 0.2 : 0.32));
      if (c.k === 'fb_amt') o.fb_amt = Math.min(0.9, Math.max(0.1, o.fb_amt));
    }
  }
  for (const k of FX) if (o[k]) put(o, k, o[k] * rnd(1 - 0.6 * s, 1 + 0.5 * s));
  // colors turn together
  if (chance(0.75)) { const d = rnd(-0.3, 0.3) * s * 1.6; for (const q of SOURCES) if (q !== 'ph' && o[q + '_on']) o[q + '_off'] = +wrap1(o[q + '_off'] + d).toFixed(3); if (o.pc_amt > 0) o.pc_off = +wrap1(o.pc_off + d).toFixed(3); if (o.ph_on && chance(0.4)) o.ph_hue = +wrap1(o.ph_hue + d * 0.7).toFixed(3); }
  for (const q of ['dw', 'qc', 'rd', 'py', 'fr', 'pt', 'pc']) if ((q === 'pc' ? o.pc_amt > 0 : o[q + '_on']) && chance(0.22 * s)) o[q + '_pal'] = Math.floor(Math.random() * PAL_IRIS);
  // and sometimes a part is swapped, added or dropped: more often in a look with few parts, where little else can change
  const few = on.length < 3 ? 1.8 : 1;
  if (o.qc_on && chance(0.4 * s)) o.qc_n = Math.round(rnd(3, 12)); if (o.pt_on && chance(0.2 * s)) o.pt_mode = Math.floor(Math.random() * 5);
  const maps = [1, 2, 3, 4].filter((i) => o[`m${i}_t`] > 0);
  if (chance(0.35 * s * few)) { if (maps.length && chance(0.6)) setMap(o, pick(maps), 1 + Math.floor(Math.random() * (MAP_TYPES.length - 1))); else if (maps.length < 2) setMap(o, [1, 2, 3, 4].find((i) => !maps.includes(i)), 1 + Math.floor(Math.random() * (MAP_TYPES.length - 1))); else { const i = pick(maps); o[`m${i}_t`] = o[`m${i}_a`] = o[`m${i}_b`] = 0; } }
  if (chance(0.3 * s * few)) { o.sy_mode = chance(0.25) ? 0 : 1 + Math.floor(Math.random() * (SYM_TYPES.length - 1)); }
  if (o.sy_mode > 0 && chance(0.4 * s)) o.sy_n = Math.round(rnd(3, 12));
  if (!(o.fb_amt > 0) && chance(0.2 * s * few)) { randomizeSection(o, 'fb'); o.fb_amt = +rnd(0.3, 0.7).toFixed(2); o.fb_loop = false; }
  if (!(o.pc_amt > 0) && chance(0.25 * s * few)) { o.pc_amt = +rnd(0.2, 0.6).toFixed(2); o.pc_pal = Math.floor(Math.random() * PAL_IRIS); o.pc_off = +Math.random().toFixed(2); }
  if (chance(0.15 * s)) { const k = pick(FX.slice(0, 4)); o[k] = o[k] ? 0 : +rnd(CONTROLS[k].r[0], CONTROLS[k].r[1]).toFixed(2); }
  if (plain(o)) start(o);
  return base(o);
}
// a look with nothing in it yet: give it something to work with
function start(o) {
  if (o.ph_edge === 2) o.ph_edge = 0;
  const w = Math.random();
  if (w < 0.4) setMap(o, 1, 1 + Math.floor(Math.random() * (MAP_TYPES.length - 1)));
  else if (w < 0.7) { o.sy_mode = 1 + Math.floor(Math.random() * (SYM_TYPES.length - 1)); o.sy_n = Math.round(rnd(3, 12)); }
  else { o.pc_amt = +rnd(0.4, 0.8).toFixed(2); o.pc_pal = Math.floor(Math.random() * PAL_IRIS); o.pc_src = Math.floor(Math.random() * 4); }
}
// the lowest layer is solid, so nothing blends onto black
function base(o) {
  const first = normOrder(o.lay).find((s) => o[s + '_on']);
  if (!first) o.ph_on = true; else { o[first + '_bl'] = 0; o[first + '_op'] = Math.max(0.85, o[first + '_op']); }
  return o;
}

/** A new look with a few parts rather than all of them. photo: it must have the photo in it. */
export function surpriseLook(photo, keep = {}) {
  const o = Object.assign(defaults(), keep), gen = ['dw', 'qc', 'fr', 'pt'];
  const src = photo || chance(0.45) ? ['ph', ...(chance(0.55) ? [pick(gen)] : [])] : chance(0.6) ? [pick(gen)] : [...gen].sort(() => Math.random() - 0.5).slice(0, 2);
  o.ph_on = false;
  src.forEach((s, i) => {
    if (s !== 'ph') randomizeSection(o, SEC[s]);
    o[s + '_on'] = true; o[s + '_route'] = 0; o[s + '_bl'] = i ? pick([1, 2, 4, 5, 6, 6]) : 0; o[s + '_op'] = i ? +rnd(0.4, 0.8).toFixed(2) : 1;
  });
  o.lay = [...src, ...LAYER_DEFAULT.filter((s) => !src.includes(s))]; o.ph_edge = chance(0.8) ? 0 : 1;
  if (src[0] === 'fr') o.fr_iter = Math.min(120, o.fr_iter);
  const any = () => 1 + Math.floor(Math.random() * (MAP_TYPES.length - 1));
  if (chance(0.7)) setMap(o, 1, any()); if (chance(0.25)) setMap(o, 2, any());
  if (o.m1_t && chance(0.4)) o.m1_spin = pick([-1, 1]);
  if (!o.m1_t || chance(0.4)) { randomizeSection(o, 'sym'); o.sy_mode = pick([1, 2, 3, 3, 3, 4, 4, 5, 6, 7]); }
  if (chance(0.45)) { randomizeSection(o, 'pal'); o.pc_amt = +rnd(0.2, 0.7).toFixed(2); o.pc_cyc = pick([-1, 1, 1, 2]); o.pc_post = 0; }
  if (chance(0.35)) { randomizeSection(o, 'fb'); o.fb_amt = +rnd(0.3, 0.8).toFixed(2); o.fb_loop = false; }
  if (chance(0.3)) { const k = pick(FX.slice(0, 4)); o[k] = +rnd(CONTROLS[k].r[0], CONTROLS[k].r[1]).toFixed(2); }
  Object.assign(o, { po_chroma: chance(0.6) ? 0.004 : 0, po_bloom: +rnd(0.2, 0.8).toFixed(2), po_sat: 1.15, po_con: 1.05, po_vig: 0.3, po_grain: 0.02 });
  return base(o);
}
