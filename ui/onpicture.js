// Entoptica — the controls on the picture for Simple and My setup (kit-glue.js decides which show), the gallery of
// looks, the mutation grid, and small renders of other looks beside the main one.
// MIT License, Copyright (c) 2026 Brad Stefanov (snicker02)
import { h, buildBar, Gallery, MutationGrid, look, apart } from './simple.js';
import { VERSION, PRESETS, BASE_PRESET, CONTROLS, defaults } from '../engine/params.js';
import { evolveLook, surpriseLook, withPhoto, copyLook } from '../engine/evolve.js';

const $ = (id) => document.getElementById(id), LS = 'entoptica.keepphoto';
export const fileOf = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-');
// how much is going on in a small picture: the spread of its brightness
const detail = (l) => { let m = 0, v = 0; const q = l.px, N = q.length / 4; for (let i = 0; i < q.length; i += 4) { const y = (q[i] + q[i + 1] + q[i + 2]) / 765; m += y; v += y * y; } return Math.sqrt(Math.max(0, v / N - (m / N) ** 2)); };
// enough on screen, and not washed out
const worth = (l) => l.mean > 0.04 && l.mean < 0.86 && l.hot < 0.5 && l.off > 0.12 && detail(l) > 0.035;

export class OnPicture {
  constructor(app) {
    this.app = app; this.sims = new Set(); this.probe = h('canvas');
    this.keep = true; try { this.keep = localStorage.getItem(LS) !== '0'; } catch (e) { /* private mode */ }
    const view = $('view'), slot = document.createDocumentFragment();
    const T = (id, text, title, fn) => (this.strip[id] = h('button', { type: 'button', text, title, onclick: fn })); this.strip = {};
    this.stripEl = h('div', { class: 'sb-strip', role: 'group', 'aria-label': 'Photo', hidden: true },
      T('open', 'Choose a photo…', 'Your own photo or video', () => $('file').click()),
      T('cam', 'Camera', 'Use the camera live', () => app.toggleCamera().then(() => this.sync())),
      T('test', 'Built-in', 'Go back to the built-in picture', () => app.action('ph_test')),
      T('orig', 'Original photo', 'Go back to the photo you started from', () => this.original()),
      T('keep', 'Keep in every look', 'Looks made without a photo get yours too', () => this.setKeep(!this.keep)));
    const { bar, btn } = buildBar(slot, [
      ['photo', 'photo', 'Photo', 'Use your own photo, a video or the camera', () => { this.stripEl.hidden = !this.stripEl.hidden; this.sync(); }],
      ['looks', 'pictures', 'Looks', 'Pick a look by its picture', () => this.gallery.open()],
      ['more', 'more', 'More like this', 'See eight variations of this and pick the one you like', () => this.openGrid(true)],
      ['evolve', 'evolve', 'Evolve', 'Change this a little', () => this.evolve()],
      ['surprise', 'surprise', 'Surprise me', 'A brand-new look', () => this.surprise()],
      ['apply', 'apply', 'Apply', 'Make this picture your photo, and carry on from it', () => this.applyIt()],
      ['view', 'view', 'Reset view', 'Center the picture again', () => app.action('mo_view')]
    ]);
    this.bar = bar; this.btn = btn; btn.view.hidden = true;
    this.start = h('div', { class: 'sb-start' }, h('b', { text: 'Start with a picture' }),
      h('div', {}, h('button', { type: 'button', class: 'go', text: 'Choose a photo…', onclick: () => $('file').click() }), h('button', { type: 'button', text: 'Use this one', onclick: () => { this.touched(); this.gallery.open(); } })));
    view.append(slot, this.stripEl, this.start);
    this.gallery = new Gallery({ host: view, title: 'Looks', version: VERSION, current: () => this.current, onPick: (n) => this.pick(n),
      groups: () => [['', Object.keys(PRESETS).map((n) => ({ key: n, name: n === BASE_PRESET ? 'Just the picture' : n, file: fileOf(n) }))]] });
    // with a photo of your own the pictures are redrawn from it
    const open = this.gallery.open.bind(this.gallery), close = this.gallery.close.bind(this.gallery);
    this.gallery.open = () => { if (!this.free()) return; open(); if (app.ownPhoto) { this.queue = [...this.gallery.list.querySelectorAll('.sb-t')]; this.job = null; this.busy = true; } };
    this.gallery.close = () => { close(); if (this.queue) { this.queue = null; if (this.job) this.freeSim(this.job.s); this.job = null; this.done(); } };
    this.grid = new MutationGrid({ host: view, aspect: () => view.clientWidth / Math.max(1, view.clientHeight), parent: () => copyLook(app.P),
      breed: (p, s) => evolveLook(p, s), apply: (p) => { this.current = null; app.P = copyLook(p); app.afterBigChange(false); },
      begin: () => { for (const s of [...this.sims]) this.freeSim(s); this.turn = 0; this.per = 6; }, end: () => { for (const s of [...this.sims]) this.freeSim(s); this.done(); },
      frame: () => {} });   // frame() below draws the tiles, on the app's own clock
    // the flashing-lights warning: it stays above the gallery and the grid
    const warn = $('warn'); view.append(warn);
    $('warnClose').onclick = () => { warn.hidden = true; };   // hidden for this visit only
    new ResizeObserver(() => view.style.setProperty('--sb-top', warn.offsetHeight + 'px')).observe(warn);
  }
  inUse() { return document.body.matches('.sk-simple, .sk-mysetup'); }
  free() { const a = this.app; if (a.glLost || a.offline || a.live) { a.toast(a.live ? 'Stop the recording first' : 'Not ready yet'); return false; } return true; }
  play() { if (!this.app.playing) this.app.togglePlay(); }
  touched() { this.start.remove(); this.sync(); }
  sync() {
    const a = this.app, P = a.P, on = !this.stripEl.hidden;
    this.btn.view.hidden = !(P.vx || P.vy || P.vz !== 1 || P.vr);
    this.btn.photo.classList.toggle('on', on); this.btn.photo.setAttribute('aria-expanded', String(on));
    this.strip.cam.classList.toggle('on', !!a.camStream); this.strip.test.hidden = !a.ownPhoto; this.strip.keep.hidden = !a.ownPhoto;
    this.strip.orig.hidden = !a.applied; this.strip.keep.classList.toggle('on', this.keep); this.strip.keep.setAttribute('aria-pressed', String(this.keep));
  }
  // Apply: this picture becomes the photo, seen as it is, ready for the next look
  applyIt() {
    if (!this.free() || this.busy) return; const a = this.app; this.touched();
    try { a.applyPicture(); } catch (e) { console.error(e); a.toast('That did not work: ' + e.message); return; }
    const o = Object.assign(defaults(), PRESETS[BASE_PRESET]); for (const k in CONTROLS) if (CONTROLS[k].sec === 'out' && k in a.P) o[k] = a.P[k];
    Object.assign(o, { ph_on: true, ph_scale: +Math.min(1, a.T.W / a.T.H).toFixed(3), ph_edge: 0, po_bloom: 0, po_chroma: 0, po_vig: 0, po_grain: 0, po_sat: 1, po_con: 1 });   // exactly what you saw
    this.current = null; a.P = o; a.clearFeedback(); a.afterBigChange(true); this.stripEl.hidden = false; this.sync(); a.toast('This is your photo now');
  }
  original() { if (!this.free() || this.busy) return; this.app.originalPhoto(); this.sync(); this.app.toast('Back to the original photo'); }
  setKeep(on) {
    this.keep = on; try { localStorage.setItem(LS, on ? '1' : '0'); } catch (e) { /* private mode */ }
    if (on && !this.app.P.ph_on) { this.app.P = withPhoto(this.app.P); this.app.afterBigChange(false); }
    this.sync();
  }
  mine(P) { return this.app.ownPhoto && this.keep ? withPhoto(P) : P; }
  // a look by name, laid over the defaults; motion and output settings are not part of a look
  // Folds and maps show one part of the photo over and over. If that part is empty sky, slide the photo until there is
  // something in it. Remembered per look until the photo changes.
  aim(P, n) {
    const a = this.app; if (!a.ownPhoto || !P.ph_on || !(P.sy_mode > 0 || [1, 2, 3, 4].some((i) => P[`m${i}_t`] > 0))) return P;
    if (this.aimedFor !== a.photoSrc && !a.video) { this.aimed = {}; this.aimedFor = a.photoSrc; }
    let spot = !a.video && n && this.aimed && this.aimed[n];
    if (!spot) {
      const score = (l) => detail(l) - Math.max(0, l.hot - 0.2);
      const at = (x, y, r) => score(this.tryOut({ ...P, ph_x: x, ph_y: y, ph_rot: r })); let best = at(0, 0, 0) + 0.04; spot = [0, 0, 0];   // where it is wins a near tie
      for (const c of [[0, 0.45, 0], [0, -0.45, 0], [0, 0.8, 0], [0, -0.8, 0], [0.45, 0, 0], [-0.45, 0, 0], [0.35, 0.35, 0], [-0.35, 0.35, 0], [0, 0, 90], [0, 0, 180], [0, 0, -90]]) { const s = at(...c); if (s > best) { best = s; spot = c; } }
      if (n && !a.video && this.aimed) this.aimed[n] = spot;
    }
    return Object.assign(P, { ph_x: spot[0], ph_y: spot[1], ph_rot: spot[2] });
  }
  named(n) { const o = Object.assign(defaults(), PRESETS[n]); for (const k in CONTROLS) if (['motion', 'out'].includes(CONTROLS[k].sec) && k in this.app.P) o[k] = this.app.P[k]; return this.mine(o); }
  pick(n) { this.touched(); this.play(); this.current = n; const a = this.app, P = this.aim(this.named(n), n); this.done(); a.P = P; a.clearFeedback(); a.afterBigChange(true); }

  // ---------- small renders of other looks ----------
  // own: with reaction-diffusion and physarum of its own; otherwise it shows the main picture's
  makeSim(P, w, hh, own) {
    const a = this.app, s = { P: copyLook(P), A: {}, w, h: hh, own };
    if (own) Object.assign(s.P, { rd_res: 0, py_n: 0, py_res: 0, rd_seedm: s.P.rd_seedm === 3 ? 0 : s.P.rd_seedm });   // fine noise dies out on a grid this small
    for (const k in CONTROLS) if (CONTROLS[k].struct) s.A[k] = s.P[k];
    s.sims = own ? a.sims.fork() : a.sims;
    s.prog = a.composer(s.P, s.A); s.T = a.makeTargets(w, hh, true);
    if (own) { if (s.A.rd_on && s.sims.rdOk) s.sims.ensureRD(256, s.P, a.photoTex); if (s.A.py_on && s.sims.pyOk) s.sims.ensurePY(128, 256, s.P); }
    this.sims.add(s); return s;
  }
  freeSim(s) { if (!this.sims.delete(s)) return; this.app.freeTargets(s.T); if (s.own) s.sims.release(); }
  uses(p) { for (const s of this.sims) if (s.prog === p) return true; return false; }
  stepSim(s, dt) {
    const a = this.app, was = { P: a.P, A: a.A, pComp: a.pComp, sims: a.sims, T: a.T };
    if (a.canvas.width !== s.w || a.canvas.height !== s.h) { a.canvas.width = s.w; a.canvas.height = s.h; }
    Object.assign(a, { P: s.P, A: s.A, pComp: s.prog, sims: s.sims, T: s.T });
    try { if (s.own) { if (s.A.rd_on) s.sims.stepRD(s.P, a.photoTex, a.time); if (s.A.py_on) s.sims.stepPY(s.P, a.photoTex); } a.renderLive(dt); } finally { Object.assign(a, was); }
  }
  drawSim(s, cv) { if (cv.width !== s.w || cv.height !== s.h) { cv.width = s.w; cv.height = s.h; } cv.getContext('2d').drawImage(this.app.canvas, 0, 0); }
  done() {   // hand the canvas back to the main picture
    const a = this.app; this.busy = false; a.canvas.width = a.T.W; a.canvas.height = a.T.H; a.trimComposers(); a.resize(); if (!a.glLost) a.renderLive();
  }
  tryOut(P) { const T = this.app.T, k = 101 / Math.sqrt(T.W * T.H), s = this.makeSim(P, Math.max(24, Math.round(T.W * k)), Math.max(24, Math.round(T.H * k)), false);   // the view's own shape
    for (let i = 0; i < (P.fb_amt > 0 ? 24 : 2); i++) this.stepSim(s, 1 / 60); this.drawSim(s, this.probe); const l = look(this.probe); this.freeSim(s); return l; }
  evolve() {
    if (!this.free()) return; this.touched(); this.play(); const a = this.app, P0 = copyLook(a.P), was = this.tryOut(P0); let o;
    for (let i = 0; i < 7; i++) { o = evolveLook(P0, 0.45 + i * 0.05); const l = this.tryOut(o); if (worth(l) && apart(l, was) > 0.025) break; }
    this.done(); this.current = null; a.P = o; a.afterBigChange(false);
  }
  surprise() {
    if (!this.free()) return; this.touched(); this.play(); const a = this.app, keep = {}; let o;
    for (const k in CONTROLS) if (['motion', 'out'].includes(CONTROLS[k].sec) && k in a.P) keep[k] = a.P[k];
    for (let i = 0; i < 7; i++) { o = this.aim(surpriseLook(a.ownPhoto && this.keep, keep)); if (worth(this.tryOut(o))) break; }
    this.done(); this.current = null; a.P = o; a.clearFeedback(); a.afterBigChange(false);
  }
  openGrid(simple) { if (!this.free() || this.busy) return; this.touched(); this.play(); this.busy = true; this.grid.open(simple); }

  // while the gallery or the grid is open, instead of the main picture
  frame(dt) {
    const a = this.app; if (a.glLost) { this.grid.close(); if (this.gallery.isOpen) this.gallery.close(); return; }
    a.advance(dt);
    if (this.grid.isOpen) this.tiles(dt); else if (this.queue) this.thumb();
  }
  tiles(dt) {
    const g = this.grid, tiles = g.tiles, home = tiles.find((t) => t.mine); if (!home) return;
    if (dt > 0.045) this.per = Math.max(2, this.per - 1); else if (dt < 0.024) this.per = Math.min(tiles.length, this.per + 1);   // a slow device moves fewer tiles a frame
    let built = 0;
    for (let k = 0; k < Math.min(this.per, tiles.length); k++) {
      const t = home.ready ? tiles[this.turn++ % tiles.length] : home;
      if (t.sim && t.simOf !== t.look) { this.freeSim(t.sim); t.sim = null; }
      if (!t.sim) { if (built++) continue; t.sim = this.makeSim(t.look, g.tw, g.th, false); t.simOf = t.look; }   // one new shader a frame
      const need = t.look.fb_amt > 0 ? 24 : 2;
      for (let i = t.ready ? 1 : Math.min(6, need); i > 0; i--) { this.stepSim(t.sim, t.ready ? Math.min(0.066, dt * Math.max(1, tiles.length / this.per)) : 1 / 60); t.n++; }
      if (!t.ready && t.n < need) continue;
      this.drawSim(t.sim, t.cv);
      if (!t.ready) {
        const l = look(t.cv); if (t.mine) t.seen = l;
        if (!t.mine && t.tries < 5 && !(worth(l) && apart(l, home.seen || l) > 0.02)) { if (t.tries < 4) g.again(t); else { t.tries++; g.set(t, evolveLook(g.parent(), 0.2)); } } else g.ready(t);   // the last try stays close to yours
      }
      if (t.mine && !home.seen) home.seen = look(t.cv);
    }
    if (this.app.progs.size > 40) this.app.trimComposers(24);
  }
  thumb() {   // the gallery's pictures from your own photo, one after another
    const j = this.job;
    if (!j) { const b = this.queue.shift(); if (!b) return; const P = this.aim(this.named(b.dataset.key), b.dataset.key), slow = P.rd_on || P.py_on; this.job = { b, s: this.makeSim(P, 240, 150, true), left: slow ? 110 : P.fb_amt > 0 ? 40 : 2 }; return; }
    for (let i = 0; i < 5 && j.left > 0; i++, j.left--) this.stepSim(j.s, 1 / 60);
    if (j.left > 0) return;
    const cv = h('canvas'), old = j.b.querySelector('img, canvas'); this.drawSim(j.s, cv); if (old) old.replaceWith(cv); else j.b.prepend(cv);
    this.freeSim(j.s); this.job = null; this.app.trimComposers();
  }
}
