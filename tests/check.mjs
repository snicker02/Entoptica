// node tests/check.mjs   Presets, Evolve and Surprise me stay in range, the photo rules hold, and every look has its picture.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { PRESETS, CONTROLS, VERSION, defaults, rangeOf, normOrder } from '../engine/params.js';
import { evolveLook, surpriseLook, withPhoto, SOURCES } from '../engine/evolve.js';
const file = (p) => new URL('../' + p, import.meta.url);
const inside = (P, what) => {
  for (const k in CONTROLS) { const c = CONTROLS[k], v = P[k]; if (c.t === 'button') continue;
    if (c.t === 'range') { const g = rangeOf(c, P); assert(Number.isFinite(v) && v >= g.min - 1e-6 && v <= g.max + 1e-6, `${what}: ${k} = ${v}`); if (g.step >= 1) assert(Number.isInteger(v), `${what}: ${k} = ${v}`); }
    else if (c.t === 'select') assert(c.opts[v] !== undefined, `${what}: ${k} = ${v}`); }
};
const solid = (P, what) => { const f = normOrder(P.lay).find((s) => P[s + '_on']); assert(f && P[f + '_bl'] === 0 && P[f + '_op'] >= 0.85, what + ': the lowest layer is solid'); };
const FIXED = Object.keys(CONTROLS).filter((k) => ['motion', 'out'].includes(CONTROLS[k].sec) || /^ph_(x|y|rot|fx|fy)$/.test(k)).filter((k) => CONTROLS[k].t !== 'button').concat(['vx', 'vy', 'vz', 'vr']);
for (const [n, d] of Object.entries(PRESETS)) {
  for (const k in d) assert(k in defaults(), n + ': ' + k);
  const P = Object.assign(defaults(), d); inside(P, n);
  const w = withPhoto(P); assert(w.ph_on); if (!P.ph_on) { solid(w, n + ' with a photo'); assert.equal(normOrder(w.lay)[0], 'ph'); }
  assert(existsSync(file('thumbs/' + n.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.jpg')), 'no picture: ' + n);
  let same = 0;
  for (let i = 0; i < 200; i++) { const before = JSON.stringify(P), e = evolveLook(P, 0.1 + i / 220); inside(e, n + ' evolved'); assert.equal(JSON.stringify(P), before); for (const k of FIXED) assert.equal(e[k], P[k], n + ': ' + k + ' moved'); if (P.ph_on) assert(e.ph_on); assert(!e.rd_on || P.rd_on); assert(!e.py_on || P.py_on); if (JSON.stringify(e) === before) same++; }
  assert(same < 30, n + ': evolve changes something');
}
for (let i = 0; i < 1500; i++) { const p = surpriseLook(i % 2 === 0); inside(p, 'surprise'); solid(p, 'surprise'); if (i % 2 === 0) assert(p.ph_on); assert(!p.rd_on && !p.py_on && SOURCES.some((s) => p[s + '_on'])); }
const html = readFileSync(file('index.html'), 'utf8'), glue = readFileSync(file('kit-glue.js'), 'utf8'), readme = readFileSync(file('README.md'), 'utf8');   // one version everywhere
for (const m of html.matchAll(/(?:style|simple|kit|main|kit-glue)\.(?:css|js)\?v=([\d.]+)/g)) assert.equal(m[1], VERSION, m[0]);
assert(glue.includes(`version: '${VERSION}'`) && readme.includes(`# Entoptica v${VERSION}`) && readme.includes(`- **${VERSION}**`));
assert(/FLASHING LIGHTS WARNING/.test(html) && /FLASHING LIGHTS WARNING/.test(readme));
console.log('all checks passed');
