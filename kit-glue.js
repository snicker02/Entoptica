/* Entoptica on snicker-kit, the shared snicker02 desktop controls (loaded from the site root). Every pipeline
   section becomes a kit section (a floating palette on desktop, a tab on phones); the kit turns its sliders, toggles,
   lists and colours into compact fields that drive the original inputs, so main.js keeps working as it is.
   MIT License, Copyright (c) 2026 Brad Stefanov (snicker02) */
const $ = (id) => document.getElementById(id);
// shared by the kit glue files: fit a rendered canvas to the size picked in the kit's Export panel and save it
function skFit(src, w, h, smooth) {
  if (src.width === w && src.height === h) return src;
  let cur = src, cw = src.width, ch = src.height;
  if (smooth !== false) {
    while (cw / 2 >= w && ch / 2 >= h) {
      const t = document.createElement('canvas'); t.width = Math.round(cw / 2); t.height = Math.round(ch / 2);
      const g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, t.width, t.height);
      cur = t; cw = t.width; ch = t.height;
    }
  }
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const g = out.getContext('2d'); g.imageSmoothingEnabled = smooth !== false; g.imageSmoothingQuality = 'high';
  g.drawImage(cur, 0, 0, w, h);
  return out;
}
function skSave(canvas, o, base) {
  return new Promise((res, rej) => canvas.toBlob((b) => {
    if (!b) { rej(new Error('encode failed')); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = base + '.' + o.ext;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); res();
  }, o.mime, o.quality));
}

function start() {
  if (!window.SnickerKit) {
    document.body.insertAdjacentHTML('afterbegin', '<p style="padding:30px;font:15px system-ui;color:#ddd;background:#111;margin:0">The shared controls (snicker-kit.js) did not load from snicker02.github.io.</p>');
    return;
  }
  const E = window.entoptica;
  const secs = [...document.querySelectorAll('#panel > section.sec')];
  const out = secs.find((s) => s.dataset.sec === 'out');
  if (out) {
    // the kit's Export menu replaces the PNG size list and Save PNG; Confirm changes moves here from the old header
    const park = document.createElement('div'); park.hidden = true; document.body.append(park);
    const ps = out.querySelector('.ctl[data-k="png_size"]'); if (ps) park.append(ps);
    const pb = out.querySelector('button[data-k="png"]'); if (pb) { const r = pb.parentElement; park.append(pb); if (r && !r.children.length) r.remove(); }
    const cf = document.querySelector('#top .confirm'); if (cf) out.prepend(cf);
    out.append(document.querySelector('#side .credit'));
  }
  const ICONS = { layers: 'layers', photo: 'open', warp: 'warp', quasi: 'shape', fractal: 'sparkle', pattern: 'detail', rd: 'heal', phys: 'curve',
    sym: 'swap', maps: 'lens', fb: 'anim', pal: 'color', fx: 'post', post: 'light', motion: 'anim', out: 'render' };
  const sections = secs.map((s) => ({ id: s.dataset.sec, title: s.querySelector('h2 .ttl').textContent.trim(), icon: ICONS[s.dataset.sec] || 'dot', el: s }));
  const ps = $('preset');
  const presets = [...ps.options].filter((o) => o.value).map((o) => ({ name: o.textContent, run: () => { ps.value = o.value; ps.dispatchEvent(new Event('change')); } }));
  const kit = window.SnickerKit.create({
    app: 'Entoptica', version: '1.0.1',
    viewer: $('view'),
    sections,
    presets, presetFiles: false,
    accessory: '.lfo',   // the ~ (LFO) switch stays inside its slider's field
    history: { undo: () => E.undo(), redo: () => E.redo(), state: () => ({ undo: E.hi > 0, redo: E.hi < E.hist.length - 1 }), keys: false },
    actions: {
      open: () => $('file').click(),
      random: () => $('rand').click(),
      shelf: window.SnickerShelf ? () => $('shelfBtn').click() : null
    },
    export: {
      formats: ['png', 'jpg', 'webp'], maxSize: 8192,
      source: () => [E.T.W, E.T.H],
      run: async (o) => {
        try { await skSave(skFit(E.renderAt(o.w, o.h), o.w, o.h), o, 'entoptica'); kit.toast('Saved ' + o.w + ' × ' + o.h); }
        catch (e) { kit.toast('Export failed: ' + e.message); }
      }
    },
    keys: [['Space', 'Play / pause'], ['R', 'Randomize everything not locked'], ['M', 'Drag moves the view / the base image'], ['Enter', 'Apply pending changes'], ['Ctrl+Z / Ctrl+Shift+Z', 'Undo / redo']],
    about: 'Psychedelic layer pipeline: source layers (photo, warps, quasicrystals, fractals, reaction-diffusion, physarum) are stacked, bent by symmetry and conformal maps, fed back into themselves and palette-cycled. The Layers section shows the whole pipeline; click a name to open its settings. Created with help from Claude AI.'
  });
  window.__kit = kit;
  ['apply', 'play', 'dragmode', 'linkBtn'].forEach((id) => kit.addTop($(id)));
  $('apply').classList.add('primary');
  $('top').hidden = true; $('app').hidden = true;
  kit.syncHistory();
}
(function wait(n) { if ((window.entoptica && window.entoptica.T) || n > 400) start(); else setTimeout(() => wait(n + 1), 25); })(0);
