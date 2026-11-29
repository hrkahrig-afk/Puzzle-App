// Deepdelve: a dwarf hold you check on once a day. UI, scene art and the live loop.
import { h, icon, iconBtn, store, sheet, toast, haptic } from './core.js';
import * as D from './delve-engine.js';

const KEY = 'dv:meta';
const f = D.fmtShort;
const SURFACE_H = 150, LAYER_H = 100;

export function loadDelve() { return D.migrate(store.get(KEY)) || null; }

// ---------- founder creation (first hold, and every new hold) ----------
export function founderForm({ intro, confirm, onDone }) {
  const pick = store.get('dv:lastFounder', null) || {};
  const st = { gender: pick.gender || 'm', look: pick.look || 'iron', skill: pick.skill || 'miner' };
  st.name = D.randomName(Math.random, st.gender);
  const box = h('div', { class: 'dv-found' });
  const draw = () => {
    const nameIn = h('input', { class: 'dv-input', value: st.name, maxlength: 32, oninput: (e) => { st.name = e.target.value; } });
    box.replaceChildren(
      intro ? h('p', { class: 'hint', style: { textAlign: 'left' } }, intro) : null,
      h('div', { class: 'dv-found-hero' }, bigPortrait({ ...D.LOOK[st.look], gender: st.gender, founder: true }, 84),
        h('div', { class: 'dv-found-name' }, h('small', {}, 'Founder'), h('div', { class: 'row' }, nameIn,
          h('button', { class: 'btn btn-soft dv-dice', 'aria-label': 'Random name', onclick: () => { st.name = D.randomName(Math.random, st.gender); draw(); } }, '🎲')))),
      h('div', { class: 'dv-head' }, h('span', {}, 'Gender')),
      h('div', { class: 'seg dv-seg2' }, ...[['m', 'Male'], ['f', 'Female']].map(([v, l]) => h('button', { 'aria-pressed': String(st.gender === v), onclick: () => { const fresh0 = st.gender !== v; st.gender = v; if (fresh0) st.name = D.randomName(Math.random, v); draw(); } }, l))),
      h('div', { class: 'dv-head' }, h('span', {}, 'Look')),
      h('div', { class: 'dv-looks' }, ...D.LOOKS.map((L) => h('button', { class: 'dv-look' + (st.look === L.id ? ' on' : ''), onclick: () => { st.look = L.id; draw(); } }, bigPortrait({ ...L, gender: st.gender }, 44), h('small', {}, L.name)))),
      h('div', { class: 'dv-head' }, h('span', {}, 'Specialty (boosts the whole hold)')),
      h('div', { class: 'dv-skills' }, ...D.FOUNDER_SKILLS.map((k) => h('button', { class: 'dv-skill' + (st.skill === k.id ? ' on' : ''), onclick: () => { st.skill = k.id; draw(); } }, h('b', {}, k.name), h('small', {}, k.desc)))),
      h('div', { class: 'row', style: { marginTop: '14px' } }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, onclick: () => {
        const f0 = { name: (st.name || '').trim() || D.randomName(Math.random, st.gender), gender: st.gender, look: st.look, skill: st.skill };
        store.set('dv:lastFounder', { gender: f0.gender, look: f0.look, skill: f0.skill });
        onDone(f0);
      } }, confirm || 'By pick and hammer!')));
  };
  draw();
  return box;
}
// a portrait for a dwarf or a look preset (gender and helmet aware)
export function bigPortrait(d, size = 40) {
  const c = document.createElement('canvas');
  c.width = c.height = 80; c.style.width = c.style.height = size + 'px'; c.className = 'dv-face';
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  const u = 6, px = (cx, cy, w, hh, col) => { x.fillStyle = col; x.fillRect(40 + cx * u - u / 2, 44 + cy * u, w * u, hh * u); };
  px(-3, 1, 7, 5, d.hood); px(-3, 4, 7, 1, '#00000040');
  px(-2, -4, 5, 3, '#f2c79b'); px(-1, -3, 1, 1, '#2b201b'); px(1, -3, 1, 1, '#2b201b');
  if (d.gender === 'f') { px(-3, -4, 1, 6, d.beard); px(3, -4, 1, 6, d.beard); px(-3, 2, 1, 1, '#c9a227'); px(3, 2, 1, 1, '#c9a227'); px(-1, -1, 3, 1, '#d9a47a'); }
  else { px(-2, -1, 5, 2, d.beard); px(-1, 1, 3, 2, d.beard); px(0, 3, 1, 1, d.beard); }
  px(-3, -6, 7, 2, d.helm || '#9aa3ad'); px(-2, -7, 5, 1, d.helm || '#9aa3ad'); px(-2, -7, 2, 1, '#ffffff55');
  if (d.founder) { px(0, -9, 1, 2, '#ffd34d'); px(-1, -8, 3, 1, '#ffd34d'); }
  return c;
}

export function mount(view, params, ui) {
  let meta = loadDelve();
  if (!meta) {
    // a brand new hold: choose the founder first
    ui.setTitle(h('span', {}, 'Deepdelve', h('span', { class: 'mode-pill' }, 'Idle')));
    ui.setActions([]);
    view.replaceChildren(h('div', { class: 'dv-founding' },
      h('h2', {}, 'Found your hold'),
      h('p', { class: 'dv-motto' }, 'By pick and hammer!'),
      founderForm({ intro: 'Every hold begins with a founder. Choose who leads your clan into Greyhorn mountain. Their specialty shapes the whole hold.', confirm: 'Strike the first vein', onDone: (f0) => {
        const m = D.newMeta(Math.random, f0);
        store.set(KEY, m);
        ui.go('#/delve', { replace: true });
      } })));
    return () => {};
  }
  const fresh = !meta.welcomed;
  let destroyed = false;
  let erased = false;
  const save = () => { if (erased) return; meta.lastSeen = D.now(); store.set(KEY, meta); };

  ui.setTitle(h('span', {}, 'Deepdelve', h('span', { class: 'mode-pill' }, 'Idle')));
  const hornBtn = h('button', { class: 'chip dv-horn', onclick: doHorn, 'data-tut': 'horn' });
  ui.setActions([hornBtn, iconBtn('help', 'How to play', showHelp)]);

  // ----- layout -----
  const resBar = h('div', { class: 'dv-res' });
  const canvas = h('canvas', { class: 'dv-canvas' });
  const spacer = h('div', {});
  const scroller = h('div', { class: 'dv-scroll' }, canvas, spacer);
  const collectBtn = h('button', { class: 'btn btn-primary dv-collect', style: { '--c': 'var(--dwarf)' }, onclick: () => showAway() }, 'Collect the haul');
  const sceneWrap = h('div', { class: 'dv-scene' }, scroller, collectBtn);
  const tabsEl = h('div', { class: 'seg dv-tabs' });
  const body = h('div', { class: 'dv-body' });
  const panel = h('div', { class: 'dv-panel' }, tabsEl, body);
  const root = h('div', { class: 'dv' }, resBar, sceneWrap, panel);
  view.replaceChildren(root);

  // ----- time away -----
  let digNews = [];
  function catchUp() {
    const secs = (D.now() - (meta.lastSeen || D.now())) / 1000;
    if (secs >= 60) D.away(meta, secs);
    else if (secs > 0) D.tick(meta, secs);
    for (;;) { const r = D.checkDig(meta); if (!r) break; digNews.push(r); }
    const rune = D.checkRune(meta);
    if (rune) digNews.push({ rune });
    meta.lastSeen = D.now();
    store.set(KEY, meta);
  }
  catchUp();

  // ----- scene (drawn at low resolution and scaled up for a crisp pixel-art look) -----
  const octx = canvas.getContext('2d');
  const pix = document.createElement('canvas');
  let ctx = pix.getContext('2d');
  // each art pixel is a whole number of device pixels, so nothing is ever blurred
  let PX = 2, DEV = 4;
  let W = 300, VH = 200, dpr = 1;
  const totalH = () => yLayer(meta.depth + 2);
  function fit() {
    W = scroller.clientWidth; VH = scroller.clientHeight;
    dpr = Math.min(2.5, window.devicePixelRatio || 1);
    canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(VH * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = VH + 'px';
    DEV = Math.max(2, Math.round(2 * dpr));
    PX = DEV / dpr;
    pix.width = Math.ceil((W * dpr) / DEV) + 1; pix.height = Math.ceil((VH * dpr) / DEV) + 2;
    ctx = pix.getContext('2d');
    spacer.style.height = Math.max(0, totalH() - VH) + 'px';
  }

  // decorations, stable per layer
  const rng = (n) => { let a = n * 9301 + 49297; return () => { a = (a * 233280 + 12345) % 2147483647; return a / 2147483647; }; };
  const veinCache = new Map();
  function veins(i) {
    if (veinCache.has(i)) return veinCache.get(i);
    const r = rng(i + 3);
    const v = Array.from({ length: 16 }, () => ({ x: r(), y: r(), s: 2 + r() * 4, ph: r() * 6 }));
    veinCache.set(i, v); return v;
  }
  const floats = []; // { x, y (world), text, col, t }
  const foes = [];   // live raid animation { layer, t, win, kind, col }
  let vein = null;   // { layer, x, t }
  let arriving = null; // a caravan rolling in { pid, t }
  let nextVeinAt = performance.now() + (60 + Math.random() * 120) * 1000;
  let clock = 0, last = performance.now(), raf = 0, shake = 0;
  let labels = [];
  const label = (text, x, y, font, color, align = 'left', stroke = true) => labels.push({ text, x, y, font, color, align, stroke });

  // layout: surface, the Great Hall, rows of rooms, then the mine layers
  const GREAT_H = 112, ROW_H = 88;
  const ROWS = [['smelter', 'forge', 'brewery', 'tavern'], ['storeroom', 'halls', 'guard', 'jail'], ['farm', 'workshop', 'depot', 'library'], ['museum', 'runehall']];
  const ROOMS_TOP = SURFACE_H + GREAT_H;
  const ROOMS_H = ROWS.length * ROW_H + 14;
  const yLayer = (i) => ROOMS_TOP + ROOMS_H + i * LAYER_H;
  const GATE_X = () => W * 0.5, GATE_B = 124;
  function roomRects() {
    const out = [];
    ROWS.forEach((row, ri) => {
      const pad = 8, cols = 4, w = (W - pad * (cols + 1)) / cols;
      const n = row.length, x0 = (W - (n * w + (n - 1) * pad)) / 2;
      row.forEach((id, ci) => out.push({ id, x: x0 + ci * (w + pad), y: ROOMS_TOP + 10 + ri * ROW_H, w, h: ROW_H - 12 }));
    });
    return out;
  }
  const ro = new ResizeObserver(fit);
  ro.observe(scroller);
  fit();

  // ----- sprites -----
  const snap = (v) => Math.round(v / PX) * PX;
  function rect(x, y, w, hh, c) {
    ctx.fillStyle = c;
    const x0 = snap(x), y0 = snap(y);
    ctx.fillRect(x0, y0, Math.max(PX, snap(x + w) - x0), Math.max(PX, snap(y + hh) - y0));
  }
  // filled shapes are drawn row by row on the pixel grid, with no smoothing
  function poly(points, c, yMin = -Infinity, yMax = Infinity) {
    let lo = Infinity, hi = -Infinity;
    for (const [, py] of points) { lo = Math.min(lo, py); hi = Math.max(hi, py); }
    lo = Math.max(lo, yMin); hi = Math.min(hi, yMax);
    ctx.fillStyle = c;
    for (let y = snap(lo); y < hi; y += PX) {
      const yc = y + PX / 2, xs = [];
      for (let i = 0; i < points.length; i++) {
        const [x1, y1] = points[i], [x2, y2] = points[(i + 1) % points.length];
        if ((y1 <= yc && y2 > yc) || (y2 <= yc && y1 > yc)) xs.push(x1 + ((yc - y1) * (x2 - x1)) / (y2 - y1));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) { const a = snap(xs[k]), b = snap(xs[k + 1]); if (b > a) ctx.fillRect(a, y, b - a, PX); }
    }
  }
  function disc(x, y, r, c, top = false) {
    ctx.fillStyle = c;
    for (let dy = -r; dy <= (top ? 0 : r); dy += PX) {
      const hw = Math.sqrt(Math.max(0, r * r - dy * dy));
      if (hw < PX / 2) continue;
      const a = snap(x - hw), b = snap(x + hw);
      ctx.fillRect(a, snap(y + dy), Math.max(PX, b - a), PX);
    }
  }
  // a doorway: straight sides with a round top
  function arch(x, bottom, hw, height, c) { rect(x - hw, bottom - height + hw, hw * 2, height - hw, c); disc(x, bottom - height + hw, hw, c, true); }
  function bands(y0, y1, cols) { const n = cols.length, hh = (y1 - y0) / n; cols.forEach((c, k) => rect(0, y0 + k * hh, W, hh + PX, c)); }
  // a little pixel dwarf, 7 art pixels wide and 11 tall, standing on (x, y)
  const drawD = (d, x, y, phase, swing = false, flip = false) => drawDwarf(x, y, 1, d.hood, d.beard, phase, swing, flip, d.helm, d.gender === 'f', !!d.founder);
  function drawDwarf(x, y, s, hood, beard, phase, swing = false, flip = false, helm = '#9aa3ad', fem = false, crest = false) {
    const u = PX, ox = snap(x), oy = snap(y + 6);
    const px = (cx, cy, w, hh, c) => { const xx = flip ? -cx - w + 1 : cx; ctx.fillStyle = c; ctx.fillRect(ox + xx * u, oy + cy * u, w * u, hh * u); };
    const walk = Math.sin(phase) > 0;
    px(-2, 3, 2, walk ? 2 : 1, '#3b2a1e'); px(1, 3, 2, walk ? 1 : 2, '#3b2a1e');      // legs
    px(-3, -2, 7, 5, hood); px(-3, 2, 7, 1, shade(hood, -0.35));                      // body and belt
    px(-2, -6, 5, 1, shade(helm || '#9aa3ad', 0.25)); px(-3, -5, 7, 1, helm || '#9aa3ad');  // helmet
    if (crest) px(0, -8, 1, 2, '#ffd34d');
    px(-2, -4, 5, 2, '#f2c79b'); px(-1, -4, 1, 1, '#2b201b'); px(1, -4, 1, 1, '#2b201b'); // face
    if (fem) { px(-3, -4, 1, 5, beard); px(3, -4, 1, 5, beard); px(-1, -2, 3, 1, '#e0b08a'); } // braids
    else { px(-2, -2, 5, 2, beard); px(-1, 0, 3, 1, beard); px(0, 1, 1, 1, beard); }      // beard
    if (swing) {
      if (Math.sin(phase * 2) > 0) { px(3, -4, 1, 4, '#7a5536'); px(2, -5, 3, 1, '#c9d1db'); }
      else { px(3, -1, 4, 1, '#7a5536'); px(6, -2, 1, 3, '#c9d1db'); }
    }
  }
  function shade(hex, f0) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const t = f0 < 0 ? 0 : 255, p = Math.abs(f0);
    return `rgb(${Math.round((t - r) * p + r)},${Math.round((t - g) * p + g)},${Math.round((t - b) * p + b)})`;
  }
  function glow(x, y, r, a = 0.8, col = '255,190,90') {
    disc(x, y, r, `rgba(${col},${a * 0.18})`);
    disc(x, y, r * 0.66, `rgba(${col},${a * 0.22})`);
    disc(x, y, r * 0.36, `rgba(${col},${a * 0.3})`);
  }
  function torch(x, y) { rect(x - 1, y, 2, 6, '#5c3f27'); const fl = Math.sin(clock * 13 + x) > 0; rect(x - 2, y - 4, 4, 4, fl ? '#ffb02e' : '#ff7a1e'); rect(x - 1, y - 6, 2, 2, '#ffe28a'); glow(x, y - 3, 14, 0.55 + 0.15 * Math.sin(clock * 9 + x)); }
  function statue(x, y, s, col = '#8f93a3') {
    // a stern dwarf statue holding an axe, standing on a plinth
    rect(x - 7 * s, y - 3 * s, 14 * s, 3 * s, shade(col, -0.25));
    rect(x - 5 * s, y - 15 * s, 10 * s, 12 * s, col);
    rect(x - 4 * s, y - 21 * s, 8 * s, 6 * s, shade(col, 0.15));
    rect(x - 4 * s, y - 17 * s, 8 * s, 5 * s, shade(col, -0.12)); // beard
    rect(x - 5 * s, y - 23 * s, 10 * s, 2 * s, shade(col, 0.25)); // helm
    rect(x + 5 * s, y - 20 * s, 1.5 * s, 17 * s, shade(col, -0.2)); // axe haft
    rect(x + 4 * s, y - 21 * s, 5 * s, 4 * s, shade(col, 0.3));
  }
  function column(x, y0, y1, w, col = '#9aa0b0') {
    rect(x - w / 2 - 2, y1 - 4, w + 4, 4, shade(col, -0.2));
    rect(x - w / 2, y0 + 4, w, y1 - y0 - 8, col);
    rect(x - w / 2 + 2, y0 + 4, 2, y1 - y0 - 8, shade(col, 0.25));
    rect(x + w / 2 - 3, y0 + 4, 2, y1 - y0 - 8, shade(col, -0.2));
    rect(x - w / 2 - 3, y0, w + 6, 5, shade(col, 0.15));
  }
  function wagon(x, y, col, flag) {
    rect(x, y - 8, 22, 7, '#7a5536');
    disc(x + 11, y - 8, 10, col, true);
    rect(x + 3, y - 2, 4, 4, '#2b201b'); rect(x + 15, y - 2, 4, 4, '#2b201b');
    rect(x - 10, y - 9, 9, 5, '#8b6b4a'); rect(x - 12, y - 11, 4, 4, '#8b6b4a'); rect(x - 9, y - 4, 2, 4, '#5c3f27'); rect(x - 4, y - 4, 2, 4, '#5c3f27');
    rect(x + 20, y - 26, 1, 14, '#5c3f27'); rect(x + 21, y - 26, 6, 4, flag);
  }

  // ----- the gatehouse, grander with every stage -----
  function drawGate(stage) {
    const gx = GATE_X(), gb = GATE_B;
    if (stage >= 3) { // colossal columns and a pediment, cut into the mountainside
      const top = 52;
      for (const dx of [-44, -26, 26, 44]) column(gx + dx, top + 10, gb, 10, '#a7adbd');
      poly([[gx - 54, top + 12], [gx, top - 6], [gx + 54, top + 12]], '#b5bbca');
      rect(gx - 54, top + 10, 108, 4, '#8d93a3');
      if (stage >= 5) rect(gx - 50, top + 5, 100, 2, '#ffd34d');
    }
    if (stage >= 4) { // the Founder: a giant bearded face carved into the peak above the gate
      const fy = 34;
      rect(gx - 16, fy - 26, 32, 8, '#9aa0b0'); rect(gx - 18, fy - 20, 36, 4, '#c9a227');
      rect(gx - 13, fy - 16, 26, 14, '#a7adbd');
      const eye = `rgba(255,211,77,${0.7 + 0.3 * Math.sin(clock * 2)})`;
      rect(gx - 8, fy - 11, 4, 2, eye); rect(gx + 4, fy - 11, 4, 2, eye);
      glow(gx - 6, fy - 10, 6, 0.4); glow(gx + 6, fy - 10, 6, 0.4);
      rect(gx - 14, fy - 4, 28, 10, '#8f95a5'); rect(gx - 10, fy + 6, 20, 8, '#8f95a5'); rect(gx - 5, fy + 14, 10, 5, '#8f95a5');
      for (let k = -12; k <= 12; k += 4) rect(gx + k, fy - 2, 1, 18 - Math.abs(k) * 0.6, '#7d8393');
    }
    if (stage === 0) { // a rough-cut tunnel with timber props
      arch(gx, gb, 9, 19, '#1a1210');
      rect(gx - 11, gb - 14, 3, 14, '#7a5536'); rect(gx + 8, gb - 14, 3, 14, '#7a5536'); rect(gx - 12, gb - 16, 24, 3, '#7a5536');
      torch(gx + 16, gb - 14);
      return;
    }
    // stone frame
    const fw = stage >= 2 ? 22 : 18, fh = stage >= 2 ? 42 : 36;
    rect(gx - fw, gb - fh, fw * 2, fh, '#7b7f8f');
    for (let r2 = 0; r2 < 4; r2++) for (let c2 = 0; c2 < 4; c2++) if ((r2 + c2) % 2) rect(gx - fw + c2 * (fw / 2), gb - fh + r2 * (fh / 4), fw / 2, fh / 4, '#6a6e7d');
    poly([[gx - fw - 4, gb - fh], [gx, gb - fh - 10], [gx + fw + 4, gb - fh]], '#8f93a3');
    // the doors
    const dw = stage >= 2 ? 12 : 10, dh = stage >= 2 ? 30 : 24;
    const door = stage >= 5 ? '#bfe8ff' : stage >= 2 ? '#4a4f5c' : '#1a1210';
    arch(gx, gb, dw, dh, door);
    if (stage >= 2) {
      rect(gx - 0.5, gb - dh, 1, dh, '#2b2f3a');
      for (const yy of [gb - 6, gb - 14, gb - 22]) rect(gx - dw, yy, dw * 2, 1.5, stage >= 5 ? '#ffd34d' : '#22252e');
      for (const xx of [gx - dw + 3, gx + dw - 4]) for (const yy of [gb - 4, gb - 12, gb - 20]) rect(xx, yy, 1, 1, '#c9d1db');
    }
    if (stage >= 5) glow(gx, gb - 14, 26, 0.45, '170,230,255');
    torch(gx - fw - 6, gb - 18); torch(gx + fw + 6, gb - 18);
    // banners
    if (stage < 3) {
      rect(gx - 1, gb - fh - 30, 2, 22, '#5c3f27');
      poly([[gx + 1, gb - fh - 30], [gx + 14 + (Math.sin(clock * 4) > 0 ? 2 : 0), gb - fh - 25], [gx + 1, gb - fh - 20]], '#c0392b');
    } else for (const dx of [-35, 35]) { rect(gx + dx - 4, 66, 8, 22, '#c0392b'); rect(gx + dx - 4, 66, 8, 2, '#ffd34d'); rect(gx + dx - 2, 82, 4, 2, '#ffd34d'); }
    if (stage >= 2) { // guardian statues flank the gate
      const sc = stage >= 4 ? 1.9 : 1.55, dx = stage >= 3 ? 62 : 44;
      statue(gx - dx, gb, sc, stage >= 5 ? '#c7b07a' : '#8f93a3'); statue(gx + dx, gb, sc, stage >= 5 ? '#c7b07a' : '#8f93a3');
    }
    if (stage >= 5) for (const dx of [-74, 74]) { rect(gx + dx - 4, gb - 8, 8, 8, '#3b3f4a'); torchFlame(gx + dx, gb - 8); }
  }

  // ----- the Great Hall -----
  function drawGreatHall(y) {
    const L = meta.rooms.greathall;
    bands(y, y + GREAT_H, ['#4a3d33', '#45392f', '#40352c', '#3a2f28']);
    const fy = y + GREAT_H - 14;
    rect(0, fy, W, 14, L >= 5 ? '#6b5a3a' : '#5a4a3c');
    for (let x = 0; x < W; x += 16) rect(x, fy, 1, 14, 'rgba(0,0,0,.25)');
    const top = y + 8;
    const n = 2 + 2 * L;
    const pw = 8 + L * 2.5;
    for (let k = 0; k < n; k++) {
      const x = ((k + 0.5) / n) * W;
      column(x, top, fy, pw, L >= 5 ? '#c7b07a' : '#9aa0b0');
      if (L >= 4) rect(x - pw / 2 - 3, top, pw + 6, 2, '#ffd34d');
    }
    if (L >= 2) for (let k = 0; k < n - 1; k++) { const x = ((k + 1) / n) * W; statue(x, fy, 0.9 + 0.1 * L); }
    if (L >= 3) for (let k = 0; k < n; k++) { const x = ((k + 0.5) / n) * W; const by = fy - 2; rect(x - 4, by - 6, 8, 6, '#3b3f4a'); torchFlame(x, by - 6); }
    if (L >= 5) { glow(W / 2, y + 40, 60, 0.25, '255,210,120'); statue(W / 2, fy, 2.2, '#d9c07a'); }
    // a few dwarves going about their day
    const walkers = meta.dwarves.filter((d) => !meta.founder || d.id !== meta.founder.dwarfId).slice(0, 6);
    walkers.forEach((d, k) => {
      const sp = 10 + (d.id % 5) * 3, span = W - 40;
      const t = (clock * sp + d.id * 53) % (span * 2);
      const x = 20 + (t < span ? t : span * 2 - t);
      drawD(d, x, fy - 10, clock * 7 + k, false, t >= span);
    });
    label(L ? `Great Hall · ${D.GRAND_STAGES.greathall[L - 1]}` : 'Great Hall · a plain hall', 8, y + 16, '800 11px system-ui, sans-serif', '#f5e6c8');
  }
  function torchFlame(x, y) { const fl = Math.sin(clock * 13 + x) > 0; rect(x - 2, y - 4, 4, 4, fl ? '#ffb02e' : '#ff7a1e'); rect(x - 1, y - 6, 2, 2, '#ffe28a'); glow(x, y - 3, 16, 0.5); }

  // ----- room interiors -----
  function drawRoomArt(id, x, y, w, hh, lvl, locked) {
    const cx = Math.round(x + w / 2), cy = Math.round(y + hh / 2 + 4);
    if (locked) { rect(cx - 5, cy - 4, 10, 8, 'rgba(255,255,255,.2)'); rect(cx - 3, cy - 9, 6, 6, 'rgba(255,255,255,.15)'); return; }
    const flick = Math.sin(clock * 9 + x) > 0;
    switch (id) {
      case 'smelter':
        rect(cx - 14, cy - 12, 28, 24, '#4a3b33'); rect(cx - 8, cy - 22, 16, 10, '#2b201b');
        rect(cx - 8, cy - 2, 16, 9, flick ? '#ff7a2b' : '#ff9a3b'); glow(cx, cy + 2, 18, 0.6);
        break;
      case 'forge':
        rect(cx - 14, cy - 2, 26, 5, '#596270'); rect(cx + 8, cy - 6, 8, 4, '#596270'); rect(cx - 6, cy + 3, 10, 8, '#4a515d');
        for (let k = 0; k < 4; k++) { const p = (clock * 2 + k * 0.25) % 1; rect(cx + Math.cos(k * 2) * p * 14, cy - 6 - p * 16, 2, 2, `rgba(255,${180 + k * 15},60,${1 - p})`); }
        if (meta.dwarves.some((d) => d.role === 'smith')) drawDwarf(cx - 16, cy - 2, 1.4, '#5d4037', '#3b2a1e', clock * 6, true);
        break;
      case 'brewery':
        for (const dx of [-11, 11]) { rect(cx + dx - 8, cy - 9, 16, 20, '#8b5a2b'); rect(cx + dx - 8, cy - 4, 16, 2, '#3b2a1e'); rect(cx + dx - 8, cy + 5, 16, 2, '#3b2a1e'); rect(cx + dx - 1, cy, 2, 2, '#c9a227'); }
        break;
      case 'tavern': {
        rect(cx - 20, cy + 2, 40, 6, '#7a5536'); rect(cx - 20, cy + 8, 40, 4, '#5c3f27');
        for (const dx of [-14, -4, 8]) { rect(cx + dx, cy - 3, 4, 5, '#ffd34d'); rect(cx + dx, cy - 4, 4, 2, '#fff6dc'); }
        glow(cx, cy - 10, 20, 0.35);
        const ent = meta.dwarves.filter((d) => d.role === 'musician' || d.role === 'poet');
        if (ent.length) { const d = ent[0]; drawD(d, cx + 16, cy - 8, clock * 3); rect(cx + 19, cy - 9, 5, 4, '#c9a227'); if (Math.sin(clock * 4) > 0) rect(cx + 22, cy - 18, 2, 3, '#fff'); }
        break;
      }
      case 'storeroom': {
        const box = (bx, by, s0) => { rect(bx, by, s0, s0, '#a0703c'); rect(bx, by, s0, 2, '#c08a4c'); rect(bx + s0 / 2 - 1, by, 2, s0, '#5c3f27'); };
        box(cx - 18, cy - 2, 14); box(cx - 3, cy - 2, 14); box(cx - 11, cy - 16, 14);
        rect(cx + 13, cy + 5, 7, 7, '#ffd34d'); rect(cx + 14, cy + 4, 5, 1, '#fff3b0');
        break;
      }
      case 'halls':
        rect(cx - 18, cy + 2, 16, 8, '#6b4a2b'); rect(cx + 2, cy + 2, 16, 8, '#6b4a2b');
        rect(cx - 17, cy - 1, 14, 4, '#c0392b'); rect(cx + 3, cy - 1, 14, 4, '#2e86de');
        rect(cx - 5, cy - 18, 10, 8, '#3b3f4a'); torchFlame(cx, cy - 18);
        break;
      case 'guard':
        rect(cx - 10, cy - 14, 20, 22, '#b8c4d6'); rect(cx - 8, cy + 8, 16, 3, '#b8c4d6'); rect(cx - 5, cy + 11, 10, 3, '#b8c4d6');
        rect(cx - 2, cy - 12, 4, 22, '#c0392b'); rect(cx - 8, cy - 4, 16, 4, '#c0392b');
        break;
      case 'jail': {
        rect(cx - 20, cy - 14, 40, 26, '#1c1614');
        const pr = D.prisonerCount(meta);
        for (let k = 0; k < Math.min(4, pr); k++) { const px = cx - 14 + k * 9; rect(px, cy - 2, 6, 8, '#6abf4b'); rect(px + 1, cy - 7, 4, 5, '#7fd35a'); rect(px + 1, cy - 6, 1, 1, '#ff3b3b'); rect(px + 3, cy - 6, 1, 1, '#ff3b3b'); }
        for (let k = -18; k <= 18; k += 6) rect(cx + k, cy - 14, 2, 26, '#8a8f9c');
        rect(cx - 20, cy - 14, 40, 2, '#8a8f9c'); rect(cx - 20, cy + 10, 40, 2, '#8a8f9c');
        break;
      }
      case 'workshop': {
        rect(cx - 18, cy + 2, 36, 5, '#8b6b4a'); rect(cx - 16, cy + 7, 3, 6, '#5c3f27'); rect(cx + 13, cy + 7, 3, 6, '#5c3f27');
        const id0 = D.slotGood(meta, 0, D.rates(meta));
        const col = id0 ? D.LAYERS[D.GOOD[id0].metal].color : '#c9d1db';
        rect(cx - 6, cy - 3, 12, 5, col); rect(cx - 4, cy - 5, 8, 2, shade(col, 0.3));
        const art = meta.dwarves.find((d) => d.role === 'artisan');
        if (art) drawD(art, cx + 14, cy - 6, clock * 6, true, true);
        if (Math.sin(clock * 6) > 0.6) { rect(cx - 2, cy - 10, 2, 2, '#fff6c4'); rect(cx + 3, cy - 12, 2, 2, '#ffd34d'); }
        break;
      }
      case 'depot': {
        rect(cx - 20, cy + 4, 12, 10, '#a0703c'); rect(cx - 6, cy + 6, 10, 8, '#a0703c'); rect(cx - 18, cy - 6, 9, 10, '#8b5a2b');
        D.PEOPLES.forEach((P, k) => { if (D.peopleUnlocked(meta, P.id)) { rect(cx + 8 + k * 5, cy - 16, 1, 22, '#5c3f27'); rect(cx + 9 + k * 5, cy - 16, 4, 3, P.color); } });
        break;
      }
      case 'library':
        for (let r2 = 0; r2 < 3; r2++) {
          rect(cx - 20, cy - 14 + r2 * 9, 40, 2, '#5c3f27');
          for (let k = 0; k < 9; k++) rect(cx - 19 + k * 4.2, cy - 21 + r2 * 9, 3, 7, ['#c0392b', '#2e86de', '#27ae60', '#f39c12', '#8e44ad'][(k + r2 * 2) % 5]);
        }
        break;
      case 'museum': {
        const shown = D.displayed(meta);
        const n = Math.max(3, Math.min(5, shown.length));
        for (let k = 0; k < n; k++) {
          const px = cx - (n - 1) * 8 + k * 16;
          rect(px - 4, cy + 2, 8, 10, '#b8bccb'); rect(px - 5, cy + 1, 10, 2, '#d5d8e2');
          if (k < shown.length) { const c0 = ['#ffd34d', '#8fe3ff', '#ff6a2b', '#c69bff', '#7dffc4'][k % 5]; rect(px - 2, cy - 5, 4, 6, c0); glow(px, cy - 2, 10, 0.5, '255,230,150'); }
        }
        break;
      }
      case 'farm': {
        // a cavern garden: glowing mushrooms in tilled beds
        rect(cx - 20, cy + 6, 40, 6, '#4a3020'); rect(cx - 20, cy + 6, 40, 1, '#6b4a2b');
        const crops = D.rates(meta).farm.crops;
        const cols = crops.map((id) => D.CROP[id].color);
        for (let k = 0; k < 6; k++) {
          const px = cx - 17 + k * 7, c0 = cols[k % Math.max(1, cols.length)] || '#c98a5c';
          rect(px, cy - 1, 2, 7, '#e9e2d4'); rect(px - 2, cy - 4, 6, 3, c0);
          if (Math.sin(clock * 2 + k) > 0.3) rect(px, cy - 6, 2, 1, '#fff6c4');
        }
        glow(cx, cy, 20, 0.2, '170,255,200');
        const fm = meta.dwarves.find((d) => d.role === 'farmer');
        if (fm) drawD(fm, cx + 16, cy - 4, clock * 3);
        break;
      }
      case 'runehall': {
        rect(cx - 10, cy - 14, 20, 28, '#5a6270');
        const on = 0.6 + 0.4 * Math.sin(clock * 2);
        const c0 = `rgba(125,255,196,${on})`;
        rect(cx - 5, cy - 9, 10, 2, c0); rect(cx - 1, cy - 9, 2, 16, c0); rect(cx - 5, cy + 1, 10, 2, c0);
        glow(cx, cy - 2, 16, 0.3 * on, '125,255,196');
        break;
      }
    }
  }

  function draw() {
    const nowp = performance.now();
    const dt = Math.min(0.1, (nowp - last) / 1000); last = nowp; clock += dt;
    const top = snap(scroller.scrollTop);
    labels = [];
    ctx.setTransform(1 / PX, 0, 0, 1 / PX, 0, 0);
    ctx.clearRect(0, 0, W, VH + PX * 2);
    const sx = shake ? Math.round((Math.random() - 0.5) * shake / PX) * PX : 0;
    shake = Math.max(0, shake - dt * 20);
    ctx.translate(sx, -top);
    const R = D.rates(meta);
    // ----- surface: the hold is carved into the mountain; sky follows the time of day -----
    const hr = new Date().getHours() + new Date().getMinutes() / 60;
    const day = hr >= 6 && hr < 19;
    if (top < SURFACE_H) {
      bands(0, SURFACE_H, day ? ['#3f97ff', '#5aa8ff', '#7ebcff', '#a8ccf0', '#d6d6d0', '#ffd9a8'] : ['#0b1030', '#141640', '#1d1c4a', '#272250', '#312656', '#3a2a5c']);
      if (!day) for (let k = 0; k < 30; k++) if (Math.sin(clock + k) > -0.3) rect((k * 97) % W, (k * 37) % (SURFACE_H * 0.5), 3, 3, '#fff');
      rect(W * 0.08, 16, 18, 18, day ? '#fff6c4' : '#e9eefc'); rect(W * 0.08 - 3, 19, 24, 12, day ? '#fff6c4' : '#e9eefc');
      // clouds
      if (day) for (let k = 0; k < 3; k++) { const cx0 = ((clock * 4 + k * 140) % (W + 80)) - 40; rect(cx0, 30 + k * 12, 30, 6, 'rgba(255,255,255,.85)'); rect(cx0 + 6, 25 + k * 12, 16, 6, 'rgba(255,255,255,.85)'); }
      const far = [[0, 74], [0.12, 46], [0.24, 66], [0.36, 38], [0.5, 60], [0.7, 30], [0.84, 54], [1, 40]];
      poly([[0, SURFACE_H], ...far.map(([px, py]) => [px * W, py]), [W, SURFACE_H]], day ? '#8a9ac0' : '#2a2d48');
      const M = [[0, 134], [0.08, 118], [0.18, 122], [0.33, 64], [0.45, 40], [0.55, 12], [0.66, 46], [0.74, 38], [0.86, 76], [1, 100]];
      const mPts = [[0, SURFACE_H], ...M.map(([px, py]) => [px * W, py]), [W, SURFACE_H]];
      poly(mPts, day ? '#9c8a78' : '#4a4152');
      // stylised rock bands
      for (let k = 0; k < 8; k++) poly(mPts, k % 2 ? (day ? '#8d7b69' : '#433a4a') : (day ? '#a8957f' : '#51475a'), 40 + k * 14, 46 + k * 14);
      poly([[W * 0.55, 12], [W * 0.66, 46], [W * 0.74, 38], [W * 0.86, 76], [W, 100], [W, SURFACE_H], [W * 0.62, SURFACE_H]], 'rgba(0,0,0,.18)');
      poly([[W * 0.45, 40], [W * 0.55, 12], [W * 0.66, 46], [W * 0.62, 40], [W * 0.595, 50], [W * 0.565, 38], [W * 0.53, 48], [W * 0.5, 40], [W * 0.475, 48]], day ? '#ffffff' : '#c9d3f0');
      // entry passage into the halls
      rect(GATE_X(), GATE_B - 14, W * 0.26, 12, '#1a1210');
      rect(W * 0.76, GATE_B - 14, 12, SURFACE_H - GATE_B + 16, '#1a1210');
      for (const lx of [0.64, 0.72]) torchFlame(W * lx, GATE_B - 6);
      rect(W * 0.7 - 3, 46, 6, 10, '#1a1210');
      for (let k = 0; k < 5; k++) { const p = ((clock * 0.18 + k / 5) % 1); const s0 = 3 + p * 8; rect(W * 0.7 + Math.sin(p * 6 + k) * 6 + p * 18 - s0 / 2, 46 - p * 40 - s0 / 2, s0, s0, `rgba(${day ? '230,230,235' : '150,150,170'},${0.55 * (1 - p)})`); }
      // ledge, path and pines
      poly([[W * 0.06, GATE_B], [W * 0.74, GATE_B], [W * 0.74, GATE_B + 6], [W * 0.08, GATE_B + 6]], day ? '#8c7a66' : '#3f3634');
      for (let k = 0; k < 6; k++) rect(W * (0.0 + k * 0.012), GATE_B + 18 - k * 3, 6, 2, day ? '#c9a77a' : '#6e5a44');
      const pine = (x, y, s0) => { const c = day ? '#2f6b45' : '#1d3b2b'; for (let k = 0; k < 4; k++) rect(x - (k + 1) * 2 * s0, y - 16 * s0 + k * 4 * s0, (k + 1) * 4 * s0, 4 * s0, c); rect(x - 1, y, 2, 3 * s0, '#5c3f27'); };
      pine(W * 0.9, 116, 0.9); pine(W * 0.95, 120, 1.1); pine(W * 0.84, 106, 0.7);
      // mountain fields for the crops that grow in the open
      if (meta.rooms.farm) {
        const open = D.rates(meta).farm.crops.filter((id) => id !== 'mushroom');
        [...new Set(open)].slice(0, 4).forEach((id, k) => {
          const fx = W * 0.8 + (k % 2) * 34 - 20, fy = SURFACE_H - 6 - Math.floor(k / 2) * 12;
          const c0 = D.CROP[id].color;
          rect(fx, fy, 30, 8, day ? '#6b8f3a' : '#2f4a22');
          if (id === 'goats') { for (let g0 = 0; g0 < 3; g0++) { const gx0 = fx + 4 + g0 * 9 + (Math.sin(clock * 0.5 + g0) > 0 ? 1 : 0); rect(gx0, fy - 2, 5, 3, c0); rect(gx0 + 4, fy - 4, 2, 2, c0); } }
          else if (id === 'bees') { for (let b0 = 0; b0 < 3; b0++) { rect(fx + 3 + b0 * 9, fy - 4, 6, 6, '#c98a2c'); rect(fx + 3 + b0 * 9, fy - 2, 6, 1, '#7a5536'); } if (Math.sin(clock * 5) > 0) rect(fx + 12, fy - 9, 1, 1, '#ffd34d'); }
          else for (let k2 = 0; k2 < 7; k2++) rect(fx + 2 + k2 * 4, fy - 3 - (Math.sin(clock * 1.5 + k2) > 0.6 ? 1 : 0), 2, 4, c0);
        });
      }
      drawGate(meta.rooms.gatehouse);
      // caravans at the foot of the mountain
      const here = D.PEOPLES.filter((P) => { const c = meta.caravans && meta.caravans[P.id]; return c && c.last && D.now() - c.last.at < 6 * 3600000; });
      here.forEach((P, k) => {
        let x = 8 + k * 34;
        if (arriving && arriving.pid === P.id) x = Math.min(x, -40 + arriving.t * 40);
        wagon(x + 10, SURFACE_H - 4, P.color, P.color);
      });
      if (meta.rooms.gatehouse) drawDwarf(GATE_X() - (meta.rooms.gatehouse >= 3 ? 84 : 64), GATE_B - 8, 1.6, '#c0392b', '#8e5a2b', clock * 2, false);
      const fd = meta.founder && meta.dwarves.find((d) => d.id === meta.founder.dwarfId);
      if (fd) drawD(fd, GATE_X() + (meta.rooms.gatehouse >= 3 ? 84 : 64), GATE_B - 8, clock * 1.5, false, true);
    }
    // ----- Great Hall -----
    if (top < SURFACE_H + GREAT_H && top + VH > SURFACE_H) drawGreatHall(SURFACE_H);
    // ----- rooms -----
    if (top < ROOMS_TOP + ROOMS_H && top + VH > ROOMS_TOP) {
      bands(ROOMS_TOP, ROOMS_TOP + ROOMS_H, ['#6b5a4a', '#655446', '#5f4f42', '#5a4a3e', '#55463a']);
      for (let k = 0; k < 40; k++) rect((k * 73) % W, ROOMS_TOP + (k * 41) % ROOMS_H, 6, 3, 'rgba(0,0,0,.12)');
      for (const r of roomRects()) {
        const locked = !D.roomUnlocked(meta, r.id);
        rect(r.x, r.y, r.w, r.h, locked ? '#3a3029' : '#2a1f19');
        rect(r.x, r.y, r.w, 3, locked ? '#4a3d33' : '#5a4636');
        if (!locked) { rect(r.x + 2, r.y + 3, r.w - 4, r.h * 0.4, 'rgba(255,190,110,.08)'); }
        drawRoomArt(r.id, r.x, r.y, r.w, r.h - 16, meta.rooms[r.id], locked);
        label(D.ROOM[r.id].name, r.x + r.w / 2, r.y + r.h - 17, '700 10.5px system-ui, sans-serif', locked ? 'rgba(255,255,255,.4)' : '#f5e6c8', 'center');
        if (!locked) label(meta.rooms[r.id] ? `Lv ${meta.rooms[r.id]}` : 'Build', r.x + r.w / 2, r.y + r.h - 5, '800 10px system-ui, sans-serif', '#ffd34d', 'center');
      }
    }
    // ----- layers -----
    const miners = meta.dwarves.filter((d) => d.role === 'miner');
    for (let i = 0; i <= meta.depth + 1; i++) {
      const y = yLayer(i);
      if (y > top + VH + 10 || y + LAYER_H < top - 10) continue;
      const L = D.layer(i);
      const open = i < meta.depth;
      const vs = veins(i);
      rect(0, y, W, LAYER_H, L.rock[0]);
      rect(0, y + LAYER_H * 0.55, W, LAYER_H * 0.45, L.rock[1]);
      for (const v of vs) rect(v.x * W, y + v.y * LAYER_H, v.s * 3, v.s * 1.5, 'rgba(0,0,0,.18)');
      if (!open) {
        rect(0, y, W, LAYER_H, 'rgba(0,0,0,.55)');
        if (i === meta.depth) {
          if (meta.dig) {
            const p = Math.min(1, (D.now() - meta.dig.startAt) / (meta.dig.endAt - meta.dig.startAt));
            label(`Digging toward ${L.name}`, W / 2, y + 34, '700 13px system-ui, sans-serif', 'rgba(255,255,255,.85)', 'center');
            rect(W * 0.2, y + 48, W * 0.6, 9, 'rgba(255,255,255,.15)');
            rect(W * 0.2, y + 48, W * 0.6 * p, 9, L.color);
            label(D.fmtDur((meta.dig.endAt - D.now()) / 1000) + ' left', W / 2, y + 76, '600 11.5px system-ui, sans-serif', 'rgba(255,255,255,.75)', 'center');
            const tx = 30 + p * (W - 60);
            rect(0, y - 3, tx, 7, '#1b1412');
            drawDwarf(tx, y + 16, 1.8, '#d35400', '#8e5a2b', clock * 8, true);
          } else {
            label(`${L.name} lies below`, W / 2, y + 40, '700 13px system-ui, sans-serif', 'rgba(255,255,255,.8)', 'center');
            label('Start a dig in the Hold tab', W / 2, y + 60, '600 11.5px system-ui, sans-serif', 'rgba(255,255,255,.6)', 'center');
          }
        } else label('?', W / 2, y + 56, '700 16px system-ui, sans-serif', 'rgba(255,255,255,.5)', 'center');
        continue;
      }
      const ty = y + 30, th = 50;
      rect(10, ty, W - 20, th, 'rgba(15,10,8,.8)');
      rect(10, ty, W - 20, 3, 'rgba(0,0,0,.4)');
      for (const v of vs) if (Math.sin(clock * 2.2 + v.ph) > -0.2) rect(v.x * W, y + 4 + v.y * 20 + (v.y > 0.5 ? th + 20 : 0), 3 + v.s * 0.6, 3 + v.s * 0.6, L.color);
      for (let k = 1; k <= 3; k++) { const lx = (W * k) / 4; rect(lx, ty, 1, 7, '#3b2a1e'); rect(lx - 2, ty + 7, 5, 5, '#ffd27a'); glow(lx, ty + 10, 30, 0.28); }
      rect(16, ty + th - 6, W - 32, 2, '#8b6b4a');
      const cartX = 24 + ((clock * (18 + i * 2) + i * 70) % (W - 60));
      rect(cartX, ty + th - 18, 22, 10, '#5a6270'); rect(cartX + 3, ty + th - 22, 16, 4, L.color);
      rect(cartX + 3, ty + th - 8, 4, 4, '#222'); rect(cartX + 15, ty + th - 8, 4, 4, '#222');
      const here = miners.filter((_, k) => k % meta.depth === i);
      const crew = here.length ? here : [{ hood: '#7f8c8d', beard: '#5d4037', id: i }];
      crew.slice(0, 4).forEach((d, k) => drawD(d, W - 40 - k * 36, ty + th - 22, clock * 6 + k + d.id, true));
      label(L.name, 12, y + 18, '800 12px system-ui, sans-serif', '#fff');
      label(`${L.metal} · Lv ${meta.shafts[i]} · ${f(R.ore[i] * D.layerValue(i) * R.goldMult)}/s`, 12, y + 18, '700 11px system-ui, sans-serif', L.color, 'after');
      if (vein && vein.layer === i) {
        const vx = vein.x * W, vy = ty + th / 2;
        const big = Math.sin(clock * 8) > 0;
        glow(vx, vy, 26, 0.8, '255,255,255');
        rect(vx - (big ? 9 : 6), vy - 1, big ? 18 : 12, 3, '#fff'); rect(vx - 1, vy - (big ? 9 : 6), 3, big ? 18 : 12, '#fff');
      }
      for (const fo of foes) if (fo.layer === i) drawFoe(fo, ty + th - 14);
    }
    // the lift shaft down the left side
    const liftTop = ROOMS_TOP + ROOMS_H;
    rect(2, liftTop, 6, meta.depth * LAYER_H, 'rgba(0,0,0,.35)');
    const lift = liftTop + ((Math.sin(clock * 0.6) + 1) / 2) * Math.max(0, meta.depth * LAYER_H - 14);
    rect(1, lift, 8, 12, '#c9a227');

    // ----- blit the pixel layer, then crisp text on top -----
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.imageSmoothingEnabled = false;
    octx.clearRect(0, 0, canvas.width, canvas.height);
    octx.drawImage(pix, 0, 0, pix.width, pix.height, 0, 0, pix.width * DEV, pix.height * DEV);
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.translate(sx, -top);
    octx.textBaseline = 'alphabetic';
    let lastEnd = 0;
    for (const l of labels) {
      octx.font = l.font;
      let x = l.x;
      if (l.align === 'after') { x = lastEnd + 8; octx.textAlign = 'left'; } else octx.textAlign = l.align;
      if (l.stroke) { octx.lineWidth = 3; octx.strokeStyle = 'rgba(15,8,4,.8)'; octx.strokeText(l.text, x, l.y); }
      octx.fillStyle = l.color; octx.fillText(l.text, x, l.y);
      if (octx.textAlign === 'left') lastEnd = x + octx.measureText(l.text).width;
    }
    octx.textAlign = 'center';
    for (let k = floats.length - 1; k >= 0; k--) {
      const fl = floats[k]; fl.t += dt;
      if (fl.t > 1.8) { floats.splice(k, 1); continue; }
      octx.globalAlpha = fl.t < 1.2 ? 1 : 1 - (fl.t - 1.2) / 0.6;
      octx.font = '800 16px system-ui, sans-serif'; octx.lineWidth = 4; octx.strokeStyle = 'rgba(20,10,5,.85)';
      octx.strokeText(fl.text, fl.x, fl.y - fl.t * 26); octx.fillStyle = fl.col; octx.fillText(fl.text, fl.x, fl.y - fl.t * 26);
    }
    octx.globalAlpha = 1;
    for (let k = foes.length - 1; k >= 0; k--) { foes[k].t += dt; if (foes[k].t > 4.5) foes.splice(k, 1); }
    if (vein && (vein.t += dt) > 25) vein = null;
    if (arriving && (arriving.t += dt) > 6) arriving = null;
    raf = requestAnimationFrame(draw);
  }
  function drawFoe(fo, y) {
    const p = fo.t / 4.5;
    const x = fo.win ? W - 20 - Math.min(p, 0.5) * (W * 0.5) + Math.max(0, p - 0.55) * W * 1.2 : W - 20 - p * W * 0.7;
    for (let k = 0; k < 3; k++) {
      const fx = Math.round(x + k * 18), fy = Math.round(y + (Math.sin(clock * 10 + k) > 0 ? 1 : 0));
      if (fo.kind === 'spider' || fo.kind === 'crawler') {
        rect(fx - 6, fy - 3, 12, 6, fo.col);
        for (let m = -1; m <= 1; m++) { rect(fx + m * 4 - 1, fy + 3, 2, 4, fo.col); rect(fx + m * 4 - 1, fy - 7, 2, 4, fo.col); }
        rect(fx - 5, fy - 2, 1, 1, '#ff3b3b');
      } else {
        rect(fx - 4, fy - 5, 8, 10, fo.col); rect(fx - 3, fy - 11, 6, 6, fo.col);
        rect(fx - 2, fy - 9, 1, 1, '#ff3b3b'); rect(fx + 1, fy - 9, 1, 1, '#ff3b3b');
        rect(fx + 4, fy - 8, 1, 10, '#8b8f9c');
      }
    }
    if (fo.t > 1.6 && fo.t < 2.8) for (let k = 0; k < 4; k++) rect(x - 6 + Math.random() * 10, y - 10 + Math.random() * 10, 2, 2, '#fff6c4');
  }
  raf = requestAnimationFrame(draw);

  // ----- taps on the scene -----
  canvas.addEventListener('click', (e) => {
    const rect0 = canvas.getBoundingClientRect();
    const x = e.clientX - rect0.left, y = e.clientY - rect0.top + scroller.scrollTop;
    if (vein) {
      const ty = yLayer(vein.layer) + 55;
      if (Math.hypot(x - vein.x * W, y - ty) < 34) {
        const r = D.tapVein(meta);
        floats.push({ x, y, text: `+${f(r.gold)}`, col: '#ffd34d', t: 0 });
        if (r.gems) floats.push({ x, y: y + 18, text: `+${r.gems} gem`, col: '#ff8fd0', t: 0 });
        haptic(20); vein = null; save(); refresh(); return;
      }
    }
    if (y < SURFACE_H) {
      if (Math.abs(x - GATE_X()) < 70 && y > 20) return showRoom('gatehouse');
      if (x < W * 0.4 && y > SURFACE_H - 30) { setTab('trade'); return; }
      return;
    }
    if (y < ROOMS_TOP) return showRoom('greathall');
    if (y < ROOMS_TOP + ROOMS_H) {
      for (const r of roomRects()) if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) showRoom(r.id);
      return;
    }
    const i = Math.floor((y - ROOMS_TOP - ROOMS_H) / LAYER_H);
    if (i >= 0 && i < meta.depth) showShaft(i);
    else if (i === meta.depth) setTab('hold');
  });

  // ----- resource bar -----
  function renderRes() {
    const r = D.rates(meta);
    const kids = [
      h('div', { class: 'dv-chip gold' }, h('i', {}), h('b', {}, f(meta.gold)), h('small', {}, `${f(r.gold)}/s`)),
      h('div', { class: 'dv-chip gem' }, h('i', {}), h('b', {}, f(meta.gems))),
    ];
    for (let i = 0; i < Math.min(meta.depth, D.NAMED_LAYERS); i++) {
      kids.push(h('div', { class: 'dv-chip bar', style: { '--m': D.LAYERS[i].color } }, h('i', {}), h('b', {}, f(meta.bars[i])), h('small', {}, D.LAYERS[i].metal)));
    }
    resBar.replaceChildren(...kids);
  }
  function renderHorn() {
    const ready = D.hornReady(meta);
    hornBtn.classList.toggle('ready', ready);
    hornBtn.textContent = ready ? '📯 Horn' : `📯 ${D.fmtDur((meta.horn.readyAt - D.now()) / 1000)}`;
  }
  collectBtn.hidden = !meta.pending;

  // ----- panel -----
  let tab = { dwarves: 'clan', runes: 'lore', relics: 'treasures' }[store.get('dv:tab', 'hold')] || store.get('dv:tab', 'hold');
  let qty = store.get('dv:qty', 1);
  const TABS = [['hold', 'Hold'], ['clan', 'Clan'], ['farms', 'Farms'], ['craft', 'Craft'], ['trade', 'Trade'], ['lore', 'Lore'], ['treasures', 'Treasures'], ['ledger', 'Ledger']];
  function setTab(id) { tab = id; store.set('dv:tab', id); drawTabs(); renderBody(); }
  function drawTabs() {
    tabsEl.replaceChildren(...TABS.map(([id, l]) => h('button', { 'aria-pressed': String(tab === id), onclick: () => { tab = id; store.set('dv:tab', id); drawTabs(); renderBody(); } }, l)));
  }
  const btnBuy = (label, can, on, sub, tut) => h('button', { class: 'btn dv-buy' + (can ? '' : ' off'), disabled: !can, onclick: on, 'data-tut': tut || null }, label, sub ? h('small', {}, sub) : null);
  const costText = (gold, bc) => `${f(gold)} gold${bc ? ` + ${f(bc.bars)} ${D.layer(bc.metal).metal}` : ''}`;

  function tutorialCard() {
    const st = D.tutorialStep(meta);
    if (!st) return null;
    const waiting = st.needs && !st.needs(meta);
    return h('div', { class: 'dv-tut' },
      h('div', { class: 'dv-tut-head' }, h('small', {}, st.final ? 'Guide' : `Guide · step ${meta.tut + 1} of ${D.TUTORIAL.length - 1}`), h('button', { class: 'dv-tut-skip', onclick: () => { meta.tut = D.TUTORIAL.length; save(); renderBody(); } }, st.final ? '' : 'Skip guide')),
      h('b', {}, st.title), h('p', {}, waiting ? `${st.text} (Unlocks when you reach the ${D.layer(1).name}.)` : st.text),
      h('div', { class: 'row' }, st.final ? h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, onclick: () => { meta.tut = D.TUTORIAL.length; save(); renderBody(); toast('The Deep provides.', 2200); } }, 'Got it')
        : waiting ? null : h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, onclick: () => showMe(st) }, 'Show me')));
  }
  function showMe(st) {
    if (st.tab && st.tab !== tab) setTab(st.tab);
    requestAnimationFrame(() => {
      const el = st.target && document.querySelector(`[data-tut="${st.target}"]`);
      if (!el) { toast('Not available just yet: keep mining!'); return; }
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.remove('dv-pulse'); void el.offsetWidth; el.classList.add('dv-pulse');
      setTimeout(() => el.classList.remove('dv-pulse'), 4000);
    });
  }
  function renderBody() {
    const scrollY = body.scrollTop;
    if (tab === 'hold') body.replaceChildren(holdTab());
    else if (tab === 'clan') body.replaceChildren(dwarvesTab());
    else if (tab === 'craft') body.replaceChildren(craftTab());
    else if (tab === 'farms') body.replaceChildren(farmsTab());
    else if (tab === 'trade') body.replaceChildren(tradeTab());
    else if (tab === 'lore') body.replaceChildren(h('div', {}, libraryPart(), h('div', { class: 'dv-head' }, h('span', {}, 'Runes')), runesTab()));
    else if (tab === 'treasures') body.replaceChildren(h('div', {}, museumPart(), h('div', { class: 'dv-head' }, h('span', {}, 'Relics')), relicsTab()));
    else body.replaceChildren(ledgerTab());
    const tc = tutorialCard();
    if (tc) body.prepend(tc);
    body.scrollTop = scrollY;
  }
  function holdTab() {
    const r = D.rates(meta);
    const safe = r.defense >= r.threat * 1.4 ? 'Safe' : r.defense >= r.threat ? 'Holding' : 'At risk';
    const out = [h('div', { class: 'dv-stats' },
      stat('Gold', `${f(r.gold)}/s`), stat('Spirits', `${Math.round(r.morale * 100)}%`, r.morale < 1.2 ? 'warn' : ''),
      stat('Defense', safe, safe === 'At risk' ? 'warn' : ''), stat('Storerooms', `${+D.capHours(meta).toFixed(1)} h`))];
    if (r.defense < r.threat) out.push(h('div', { class: 'dv-card warn' }, h('p', { class: 'dv-motto dark' }, meta.depth > D.DEEP_FOES ? D.SAYING_STIR : 'Raiders grow bold.'),
      h('small', {}, `Raids now hit as hard as ${f(r.threat)} and your defense is ${f(r.defense)}. Strengthen the Guardhouse, hire guards or carve the Rune of Warding, or raiders will carry off gold.`)));
    if (D.prisonerCount(meta)) out.push(h('p', { class: 'hint' }, `${D.prisonerCount(meta)} raiders in the jail: raids are ${Math.round((1 - D.jailMult(meta)) * 100)}% weaker.`));
    // dig
    if (meta.dig) {
      const p = Math.min(1, (D.now() - meta.dig.startAt) / (meta.dig.endAt - meta.dig.startAt));
      out.push(h('div', { class: 'dv-card dig' }, h('b', {}, `Digging toward ${D.layer(meta.dig.layer).name}`),
        h('div', { class: 'dv-bar' }, h('i', { style: { width: (p * 100).toFixed(1) + '%' } })),
        h('small', {}, `${D.fmtDur((meta.dig.endAt - D.now()) / 1000)} left`)));
    } else {
      const cd = D.canDig(meta), L = D.layer(meta.depth);
      out.push(h('div', { class: 'dv-card dig' },
        h('b', {}, `Dig to ${L.name}`), h('small', {}, `Opens ${L.metal} veins · takes ${D.fmtDur(D.digTime(meta, meta.depth))}`),
        h('div', { class: 'dv-row' }, h('span', { class: 'dv-cost' }, costText(cd.c.gold, { metal: cd.c.metal, bars: cd.c.bars })),
          btnBuy('Dig', cd.ok, () => { if (D.startDig(meta)) { haptic(25); toast(`Digging toward ${L.name}`); save(); refresh(); } }, null, 'dig'))));
    }
    // shafts
    out.push(h('div', { class: 'dv-head' }, h('span', {}, 'Mine shafts'),
      h('div', { class: 'dv-qty-wrap' }, h('small', {}, 'Buy'), h('div', { class: 'seg dv-qty' }, ...[[1, '×1'], [10, '×10'], ['max', 'Max']].map(([v, l]) => h('button', { 'aria-pressed': String(qty === v), onclick: () => { qty = v; store.set('dv:qty', v); renderBody(); } }, l))))));
    for (let i = meta.depth - 1; i >= 0; i--) {
      const L = D.layer(i);
      const b = D.shaftBulk(meta, i, qty);
      const n = qty === 'max' ? Math.max(1, b.n) : b.n;
      const cost = qty === 'max' && !b.n ? D.shaftCost(i, meta.shafts[i]) : b.cost;
      out.push(h('div', { class: 'dv-item', style: { '--m': L.color } },
        h('div', { class: 'lbl' }, h('b', {}, L.name), h('span', { class: 'dv-lv' }, `Lv ${meta.shafts[i]}`),
          h('small', {}, `${f(r.ore[i] * D.layerValue(i) * r.goldMult)} gold/s · ${L.metal}${D.milestone(meta.shafts[i] + n) > D.milestone(meta.shafts[i]) ? ' · ×2 at next milestone!' : ''}`)),
        btnBuy(`${f(cost)}`, meta.gold >= cost && n > 0, () => { if (D.upgradeShaft(meta, i, n)) { haptic(8); save(); refresh(); } }, n > 1 ? `×${n}` : null, 'shaft' + i)));
    }
    // rooms
    out.push(h('div', { class: 'dv-head' }, h('span', {}, 'Rooms'), h('small', { class: 'dv-qty-note' }, qty === 1 ? '' : qty === 'max' ? 'buying max' : `buying ×${qty}`)));
    for (const room of D.ROOMS) {
      const c = D.canUpgradeRoom(meta, room.id);
      const unlocked = D.roomUnlocked(meta, room.id);
      const lvTxt = room.grand ? `Stage ${meta.rooms[room.id]}/${D.grandMax(room.id)}` : `Lv ${meta.rooms[room.id]}`;
      out.push(h('div', { class: 'dv-item' + (unlocked ? '' : ' locked') + (room.grand ? ' grand' : '') },
        h('div', { class: 'lbl' }, h('b', {}, room.name), h('span', { class: 'dv-lv' }, lvTxt), h('small', {}, unlocked ? roomEffect(room.id, r) : c.why)),
        unlocked ? (c.max ? h('small', { class: 'dv-need' }, 'Complete') : c.why && !c.ok && c.bc && c.bc.metal >= meta.depth ? h('small', { class: 'dv-need' }, c.why)
          : roomBuyBtn(room, c)) : null));
    }
    // new hold
    if (meta.depth >= D.PRESTIGE_DEPTH) {
      out.push(h('div', { class: 'dv-card hold' }, h('b', {}, 'Found a new hold'),
        h('small', {}, `Take the whole clan to a new mountain and start the hold anew. Renown +${D.renownGain(meta)} (now ${meta.renown}): every point gives +10% output and digs a little faster. Runes, relics and your dwarves come with you.`),
        h('div', { class: 'dv-row' }, h('span', {}), btnBuy('Choose a mountain', true, showPrestige))));
    } else out.push(h('p', { class: 'hint' }, `Reach ${D.layer(D.PRESTIGE_DEPTH - 1).name} to found new holds and earn renown.`));
    return h('div', {}, ...out);
  }
  // a room's buy button, following the ×1 / ×10 / Max picker
  function roomBuyBtn(room, c) {
    const b = D.roomBulk(meta, room.id, qty);
    const one = b.n <= 1;
    const gold = one ? c.gold : b.gold;
    const barsTxt = (bars) => bars.map((v, i) => [v, i]).filter(([v]) => v > 0).map(([v, i]) => `+${f(v)} ${D.layer(i).metal}`).join(' ');
    const metals = b.bars.filter((v) => v > 0).length;
    const sub0 = one ? (c.bc ? `+${f(c.bc.bars)} ${D.layer(c.bc.metal).metal}` : null) : `×${b.n}${metals === 1 ? ' ' + barsTxt(b.bars) : metals > 1 ? ' + bars' : ''}`;
    const can = one ? c.ok : b.n > 0 && meta.gold >= b.gold && b.bars.every((v, i) => meta.bars[i] >= v);
    return btnBuy(f(gold), can, () => { const k = D.upgradeRoomN(meta, room.id, one ? 1 : b.n); if (k) { haptic(10); save(); refresh(); if (k > 1) toast(`${room.name} +${k} levels`); } }, sub0, 'room-' + room.id);
  }
  const stat = (l, v, cls = '') => h('div', { class: 'dv-stat ' + cls }, h('small', {}, l), h('b', {}, v));
  function roomEffect(id, r) {
    const L = meta.rooms[id];
    switch (id) {
      case 'smelter': return L ? `Smelts ${Math.round(r.share * 100)}% of all ore into bars (${f(r.smeltCap)} ore/s), without reducing gold` : 'Build it to start making bars';
      case 'brewery': return `Ale ${f(r.aleSupply)} for ${r.aleNeed} dwarves · spirits ${Math.round(r.morale * 100)}%`;
      case 'storeroom': return `The hold keeps working ${+D.capHours(meta).toFixed(1)} h while you’re away`;
      case 'halls': return `${meta.dwarves.length} of ${D.maxDwarves(meta)} beds filled`;
      case 'forge': return `Fine goods: ×${r.goldMult.toFixed(2)} gold from ore`;
      case 'guard': return `Defense ${f(r.defense)} against raids of about ${f(r.threat)}`;
      case 'runehall': return L ? `Rune carving ${10 * L}% faster` : 'Build it to carve runes';
      case 'farm': return L ? `${D.farmPlots(meta)} plots · food ${Math.round(r.farm.frac.food * 100)}% · grain ${Math.round(r.farm.frac.grain * 100)}%` : 'Build it to grow food, grain, paper, honey and flax';
      case 'tavern': return L ? `Cheer ${f(r.cheer)}: spirits +${Math.round(r.tavernBonus * 100)}% (more with ale, musicians and poets)` : 'Build it for music, poetry and higher spirits';
      case 'workshop': return L ? `${D.craftSlots(meta)} crafting bench${D.craftSlots(meta) > 1 ? 'es' : ''} · each works ${Math.round(D.craftSpeed(meta, r) * 100)}% of its metal’s bars` : 'Build it to craft goods for caravans';
      case 'depot': return L ? `Each caravan buys up to ${Math.round(D.depotCapacity(meta) * 100)}% of the goods it wants` : 'Build it so caravans come to trade';
      case 'jail': return L ? `${D.prisonerCount(meta)} of ${D.jailCapacity(meta)} cells full` : 'Build it to keep captured raiders';
      case 'library': return L ? `${D.shelves(meta)} shelves · knowledge ${D.knowledge(meta)}` : 'Build it to keep the scribes’ books';
      case 'museum': return L ? `${D.displayed(meta).length} of ${D.museumSlots(meta)} plinths filled` : 'Build it to display legendary artifacts';
      case 'gatehouse': return `${L ? D.GRAND_STAGES.gatehouse[L - 1] : 'A rough-cut tunnel'} · defense +${30 * L}%, caravans pay +${6 * L}%${L < D.grandMax('gatehouse') ? ` · next: ${D.GRAND_STAGES.gatehouse[L]}` : ''}`;
      case 'greathall': return `${L ? D.GRAND_STAGES.greathall[L - 1] : 'A plain hall'} · spirits and caravan prices rise${L < D.grandMax('greathall') ? ` · next: ${D.GRAND_STAGES.greathall[L]}` : ''}`;
    }
    return '';
  }
  function chooseFounderForOldHold() {
    let close = null;
    const form = founderForm({ confirm: 'Make them founder', onDone: (f0) => { close(); D.adoptFounder(meta, f0); save(); refresh(); toast(`${meta.founder.name} leads the clan. By pick and hammer!`, 2600); } });
    close = sheet('Choose your founder', form);
  }
  function dwarvesTab() {
    const r = D.rates(meta);
    let role = store.get('dv:hireRole', 'miner');
    const can = meta.dwarves.length < D.maxDwarves(meta);
    const cost = D.recruitCost(meta);
    const roleSel = h('select', { class: 'dv-select', onchange: (e) => { role = e.target.value; store.set('dv:hireRole', role); } }, ...D.ROLES.map((x) => h('option', { value: x.id, selected: x.id === role }, x.name)));
    const fd = meta.founder && meta.dwarves.find((d) => d.id === meta.founder.dwarfId);
    const fcard = fd ? h('div', { class: 'dv-card founder' }, h('div', { class: 'dv-row', style: { justifyContent: 'flex-start' } }, bigPortrait(fd, 48),
      h('div', {}, h('b', {}, fd.name), h('small', {}, `Founder of hold #${meta.founder.hold} · ${D.FOUNDER_SKILL[meta.founder.skill].name}: ${D.FOUNDER_SKILL[meta.founder.skill].desc}`))))
      : h('div', { class: 'dv-card founder' }, h('b', {}, 'Your hold has no recorded founder'), h('small', {}, 'Choose one now: they join the clan and their specialty boosts the whole hold.'),
        h('div', { class: 'dv-row' }, h('span', {}), btnBuy('Choose a founder', true, chooseFounderForOldHold)));
    const out = [fcard, h('div', { class: 'dv-card' },
      h('b', {}, `The clan · ${meta.dwarves.length}/${D.maxDwarves(meta)} beds`),
      h('small', {}, `Strength by role (counting levels): miners ${r.miners.toFixed(1)} · smiths ${r.smiths.toFixed(1)} · guards ${r.guards.toFixed(1)} · prospectors ${r.prospectors.toFixed(1)} · artisans ${r.artisans.toFixed(1)} · entertainers ${r.entertainers.toFixed(1)} · scribes ${r.scribes.toFixed(1)}`),
      D.libraryStartLevel(meta) ? h('small', {}, `Thanks to the library, new dwarves arrive at level ${D.libraryStartLevel(meta)}.`) : null,
      h('div', { class: 'dv-row' }, roleSel, btnBuy(can ? `Hire · ${f(cost)}` : 'No beds', can && meta.gold >= cost, () => { const d = D.hire(meta, role); if (d) { toast(`${d.name} joins the clan!`, 2000); haptic(20); save(); refresh(); } }, null, 'hire')),
      !can ? h('small', {}, 'Upgrade the Halls for more beds.') : null)];
    for (const d of meta.dwarves.slice().sort((a, b) => b.xp - a.xp)) {
      const L = D.dwarfLevel(d);
      const p = (d.xp - D.xpFor(L)) / (D.xpFor(L + 1) - D.xpFor(L));
      const sel = h('select', { class: 'dv-select', onchange: (e) => { D.setRole(meta, d.id, e.target.value); save(); refresh(); } }, ...D.ROLES.map((x) => h('option', { value: x.id, selected: x.id === d.role }, x.name)));
      out.push(h('div', { class: 'dv-dwarf' }, portrait(d),
        h('div', { class: 'lbl' }, h('b', {}, d.name, d.founder ? h('span', { class: 'dv-lv' }, `Founder · hold ${d.founder}`) : null), h('small', {}, `Lv ${L} · ${D.TRAITS[d.trait].name}: ${D.TRAITS[d.trait].desc}`),
          h('div', { class: 'dv-bar thin' }, h('i', { style: { width: (p * 100).toFixed(1) + '%' } }))), sel));
    }
    out.push(h('p', { class: 'hint' }, 'Dwarves gain experience all the time, even while you’re away. Each level makes them 8% better at their work.'));
    return h('div', {}, ...out);
  }
  function portrait(d) { return bigPortrait(d, 40); }
  function portraitOld(d) {
    const c = document.createElement('canvas');
    c.width = c.height = 80; c.style.width = c.style.height = '40px'; c.className = 'dv-face';
    const x = c.getContext('2d');
    x.translate(40, 46); x.scale(3.6, 3.6);
    x.fillStyle = d.hood; x.beginPath(); x.ellipse(0, 5, 7, 6, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#f2c79b'; x.beginPath(); x.arc(0, -3, 4.2, 0, Math.PI * 2); x.fill();
    x.fillStyle = d.beard; x.beginPath(); x.moveTo(-4.2, -2.4); x.lineTo(4.2, -2.4); x.lineTo(1.5, 6); x.lineTo(-1.5, 6); x.closePath(); x.fill();
    x.fillStyle = '#2b201b'; x.fillRect(-2.2, -4.2, 1.2, 1.2); x.fillRect(1, -4.2, 1.2, 1.2);
    x.fillStyle = '#9aa3ad'; x.beginPath(); x.arc(0, -4.5, 4.6, Math.PI, 0); x.fill(); x.fillRect(-5.4, -5, 10.8, 1.6);
    return c;
  }
  function runesTab() {
    if (meta.depth < 3 || !meta.rooms.runehall) {
      return h('div', {}, h('p', { class: 'hint' }, meta.depth < 3 ? `Runes are carved in the Rune Hall, which can be built once you reach ${D.layer(2).name}.` : 'Build the Rune Hall (in the Hold tab) to start carving runes.'));
    }
    const out = [];
    if (meta.rune) {
      const R0 = D.RUNE[meta.rune.id];
      const p = Math.min(1, (D.now() - meta.rune.startAt) / (meta.rune.endAt - meta.rune.startAt));
      out.push(h('div', { class: 'dv-card rune' }, h('b', {}, `Carving ${R0.name} ${D.runeLv(meta, R0.id) + 1}`),
        h('div', { class: 'dv-bar' }, h('i', { style: { width: (p * 100).toFixed(1) + '%' } })),
        h('small', {}, `${D.fmtDur((meta.rune.endAt - D.now()) / 1000)} left`)));
    } else out.push(h('p', { class: 'hint' }, 'Pick a rune to carve. One at a time; runes are kept forever, even in new holds.'));
    for (const R0 of D.RUNES) {
      const c = D.runeCost(meta, R0.id);
      const L = D.runeLv(meta, R0.id);
      out.push(h('div', { class: 'dv-item' },
        h('div', { class: 'lbl' }, h('b', {}, R0.name), h('span', { class: 'dv-lv' }, `Lv ${L}${R0.max ? '/' + R0.max : ''}`), h('small', {}, `${R0.desc} per level${c ? ` · takes ${D.fmtDur(D.runeTime(meta, R0.id))}` : ''}`)),
        !c ? h('small', { class: 'dv-need' }, 'Max') : btnBuy(`${f(c.gems)} gems`, !meta.rune && meta.gems >= c.gems && meta.gold >= c.gold, () => { if (D.startRune(meta, R0.id)) { haptic(15); save(); refresh(); } }, `+${f(c.gold)} gold`)));
    }
    return h('div', {}, ...out);
  }
  function relicsTab() {
    const out = [h('p', { class: 'hint' }, `${meta.relics.length} of ${D.RELICS.length} relics found. One waits in each new layer you break into; prospectors turn up the rest. Relics are kept forever.`)];
    for (let li = 0; li < D.NAMED_LAYERS; li++) {
      const rel = D.RELICS.filter((r) => r.layer === li);
      out.push(h('div', { class: 'dv-head' }, h('span', { style: { color: D.LAYERS[li].color } }, D.LAYERS[li].name)));
      out.push(h('div', { class: 'dv-relics' }, ...rel.map((r) => {
        const found = meta.relics.includes(r.id);
        return h('div', { class: 'dv-relic' + (found ? ' found' : ''), style: { '--m': D.LAYERS[li].color } }, h('b', {}, found ? r.name : '???'), h('small', {}, found ? D.RELIC_TEXT[r.stat](r.v) : li < meta.depth ? 'Not found yet' : 'Deeper still'));
      })));
    }
    return h('div', {}, ...out);
  }
  function ledgerTab() {
    const out = meta.ledger.slice().reverse().map((e) => h('div', { class: 'dv-log' }, h('small', {}, ago(e.t)), h('span', {}, e.text)));
    return h('div', {}, ...(out.length ? out : [h('p', { class: 'hint' }, 'Nothing has happened yet.')]),
      h('p', { class: 'dv-motto' }, 'The Deep provides.'),
      h('div', { class: 'row dv-danger' },
        h('button', { class: 'btn btn-soft', onclick: () => { meta.tut = 0; save(); setTab('hold'); toast('The guide is back at the top of the panel.'); } }, 'Replay the guide'),
        h('button', { class: 'btn btn-soft danger', onclick: confirmStartOver }, 'Start over')),
      h('p', { class: 'hint' }, `Hold #${meta.holdNo} beneath ${D.MOUNTAIN[meta.mountain].name} · renown ${meta.renown} · deepest ever: ${D.layer(meta.stats.deepest - 1).name} · raids won ${meta.stats.raidsWon}, lost ${meta.stats.raidsLost}`));
  }
  function craftTab() {
    if (!meta.rooms.workshop) return h('div', {}, h('p', { class: 'hint' }, D.roomUnlocked(meta, 'workshop') ? 'Build the Craft Hall (Hold tab) and assign artisans to start crafting goods for trade.' : `The Craft Hall can be built once you reach ${D.layer(1).name}.`));
    const r = D.rates(meta);
    const odds = D.qualityOdds(meta);
    const keep = D.keepBars(meta);
    const out = [h('div', { class: 'dv-card' },
      h('b', {}, `Craft Hall · ${D.craftSlots(meta)} bench${D.craftSlots(meta) > 1 ? 'es' : ''}`),
      h('small', {}, `Each bench works through ${Math.round(D.craftSpeed(meta, r) * 100)}% of the bars smelted from its metal (more with hall levels, artisans and high spirits). Quality: ${D.QUALITY.map((q, k) => `${q} ${(odds[k] * 100).toFixed(odds[k] < 0.1 ? 1 : 0)}%`).join(' · ')}`),
      h('small', {}, 'Benches on Auto craft the most valuable goods your bars can keep up with. The crafters never touch bars set aside for your next dig and room upgrades.'))];
    const goods = D.slotGoods(meta, r);
    for (let k = 0; k < D.craftSlots(meta); k++) {
      const cur = meta.slots[k] || 'auto';
      const making = goods[k];
      const g = making ? D.GOOD[making] : null;
      const sharing = goods.filter((x) => x && g && D.GOOD[x].metal === g.metal).length || 1;
      const perHour = g ? D.benchRate(meta, r, g, D.craftSpeed(meta, r), sharing) * 3600 : 0;
      const sel = h('select', { class: 'dv-select', onchange: (e) => { meta.slots[k] = e.target.value; save(); renderBody(); } },
        h('option', { value: 'auto', selected: cur === 'auto' }, 'Auto (best seller)'),
        ...D.GOODS.filter((x) => !x.farm && D.goodUnlocked(meta, x)).map((x) => h('option', { value: x.id, selected: cur === x.id }, x.name)));
      const short = g && meta.bars[g.metal] - keep[g.metal] < g.bars;
      out.push(h('div', { class: 'dv-item', style: { '--m': g ? D.LAYERS[g.metal].color : 'transparent' } },
        h('div', { class: 'lbl' }, h('b', {}, `Bench ${k + 1}`), h('small', {}, g ? `${g.name}: ${perHour >= 10 ? f(perHour) : perHour.toFixed(1)}/h · ${g.bars} ${D.LAYERS[g.metal].metal} bars${g.gems ? ` + ${g.gems} gems` : ''} each · worth ${f(D.goodValue(g, r.goldMult))}${short ? ' · waiting for bars' : ''}` : 'Nothing to craft yet: smelt more bars')), sel));
    }
    out.push(h('div', { class: 'dv-head' }, h('span', {}, 'Stockpile')));
    const stock = Object.entries(meta.stock).filter(([, s0]) => s0.n > 0);
    if (!stock.length) out.push(h('p', { class: 'hint' }, 'Nothing in store. Finished goods wait here for the next caravan.'));
    for (const [id, s0] of stock) {
      const g = D.GOOD[id];
      out.push(h('div', { class: 'dv-item', style: { '--m': D.LAYERS[g.metal].color } }, h('div', { class: 'lbl' }, h('b', {}, g.name), h('small', {}, `${f(s0.n)} in store${s0.mw ? ` (${f(s0.mw)} masterwork)` : ''} · worth ${f(s0.value)} · ${g.kind}`))));
    }
    out.push(h('div', { class: 'set-item dv-toggle' }, h('div', { class: 'lbl' }, 'Sell masterworks to caravans', h('small', {}, 'Off keeps them in the stockpile (they still count toward your treasures).')), toggleEl(meta.sellMasterworks, (v) => { meta.sellMasterworks = v; save(); })));
    return h('div', {}, ...out);
  }
  function farmsTab() {
    if (!meta.rooms.farm) return h('div', {}, h('p', { class: 'hint' }, 'Build the Farms (Hold tab) to grow food, grain, paper, honey and flax. Everything they grow is a bonus on top of what the hold already does.'));
    const r = D.rates(meta), F = r.farm;
    const crops = F.crops;
    const out = [h('div', { class: 'dv-card' }, h('b', {}, `Farms · ${crops.length} plot${crops.length > 1 ? 's' : ''}`),
      h('small', {}, `Each plot yields ×${F.yield.toFixed(1)} (farm level and farmers). Plots on Auto grow whatever the hold is shortest of.`))];
    const need = (key, label, effect) => {
      const n = F.need[key];
      if (!n) return null;
      const p = F.frac[key];
      return h('div', { class: 'dv-need-row' }, h('div', {}, h('b', {}, label), h('small', {}, effect(p))),
        h('div', { class: 'dv-bar thin' }, h('i', { style: { width: (p * 100).toFixed(0) + '%' } })), h('small', {}, `${f(F.made[key])} / ${f(n)} per hour`));
    };
    out.push(h('div', { class: 'dv-card' }, h('b', {}, 'What the farms provide'),
      need('food', 'Food', (p) => `A well-fed clan: spirits +${Math.round(15 * p)}%`),
      need('grain', 'Barley for the brewery', (p) => `Ale +${Math.round(50 * p)}%`),
      need('honey', 'Honey for mead', (p) => `Tavern cheer +${Math.round(30 * p)}%`),
      need('paper', 'Paper for scribes', (p) => `Books written ${Math.round(100 * p)}% faster`),
      need('wax', 'Wax for library candles', (p) => `Books written ${Math.round(30 * p)}% faster`),
      need('vellum', 'Vellum', (p) => `Finer books (like +${Math.round(4 * p)} scribe levels)`),
      F.made.flax ? h('div', { class: 'dv-need-row' }, h('div', {}, h('b', {}, 'Linen garments'), h('small', {}, `${f(F.made.flax)} per hour go to the stockpile for caravans`))) : null));
    out.push(h('div', { class: 'dv-head' }, h('span', {}, 'Plots')));
    crops.forEach((id, k) => {
      const cur = meta.plots[k] || 'auto';
      const c = D.CROP[id];
      const sel = h('select', { class: 'dv-select', onchange: (e) => { meta.plots[k] = e.target.value; save(); renderBody(); } },
        h('option', { value: 'auto', selected: cur === 'auto' }, 'Auto'), ...D.CROPS.map((x) => h('option', { value: x.id, selected: cur === x.id }, x.name)));
      out.push(h('div', { class: 'dv-item', style: { '--m': c.color } }, h('div', { class: 'lbl' }, h('b', {}, `Plot ${k + 1}: ${c.name}`), h('small', {}, c.desc)), sel));
    });
    if (!meta.dwarves.some((d) => d.role === 'farmer')) out.push(h('p', { class: 'hint' }, 'Assign farmers in the Clan tab for bigger harvests.'));
    return h('div', {}, ...out);
  }
  function toggleEl(value, onChange) {
    const input = h('input', { type: 'checkbox' }); input.checked = value;
    input.addEventListener('change', () => onChange(input.checked));
    return h('label', { class: 'switch' }, input, h('span'));
  }
  function tradeTab() {
    if (!meta.rooms.depot) return h('div', {}, h('p', { class: 'hint' }, D.roomUnlocked(meta, 'depot') ? 'Build the Trade Depot (Hold tab) and caravans will start to visit.' : `The Trade Depot can be built once you reach ${D.layer(1).name}.`));
    const out = [h('div', { class: 'dv-card' }, h('b', {}, 'Trade Depot'),
      h('small', {}, `Caravans arrive on their own, buy what they like from your stockpile and pay on the spot. Each buys up to ${Math.round(D.depotCapacity(meta) * 100)}% of every good it wants. Your gate, Great Hall and museum impress them: +${Math.round(D.impression(meta) * 100)}% on every price.`))];
    for (const P of D.PEOPLES) {
      const on = D.peopleUnlocked(meta, P.id);
      const fl = D.favorLevel(meta, P.id), pts = meta.favor[P.id] || 0;
      const nextPts = (fl + 1) ** 2, prevPts = fl ** 2;
      const want = D.seasonWant(P.id);
      const likes = Object.entries(P.likes).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v ? '×' + v : '✗'}`).join(' · ');
      const c = meta.caravans[P.id];
      const next = D.nextCaravan(meta, P.id);
      const last = c && c.last;
      out.push(h('div', { class: 'dv-card people', style: { '--p': P.color } },
        h('b', {}, P.name, on ? h('span', { class: 'dv-lv' }, `Favor ${fl}`) : null),
        !on ? h('small', {}, `They will come once you reach ${D.layer(P.unlock - 1).name}.`) : h('div', { class: 'dv-bar thin' }, h('i', { style: { width: (((pts - prevPts) / (nextPts - prevPts)) * 100).toFixed(0) + '%' } })),
        on ? h('small', {}, `This week they crave ${want} (×1.5). Prices: ${likes}.`) : null,
        on ? h('small', {}, P.perk) : null,
        on ? h('small', {}, `${next ? (next <= D.now() ? 'A caravan is arriving now' : `Next caravan in about ${D.fmtDur((next - D.now()) / 1000)}`) : 'The first caravan is on its way'}${last ? ` · last time: ${last.sold ? `bought ${f(last.sold)} goods for ${f(last.gold)}` : 'bought nothing'}` : ''}`) : null));
    }
    return h('div', {}, ...out);
  }
  function libraryPart() {
    if (!meta.rooms.library) return h('div', {}, h('p', { class: 'hint' }, D.roomUnlocked(meta, 'library') ? 'Build the Library (Hold tab) and assign scribes to write books that train your dwarves.' : `The Library can be built once you reach ${D.layer(2).name}.`));
    const b = meta.books;
    const total = b.reduce((a, x) => a + x, 0);
    return h('div', { class: 'dv-card' }, h('b', {}, `Library · ${f(Math.min(total, D.shelves(meta)))} of ${D.shelves(meta)} shelves`),
      h('small', {}, `Knowledge ${f(D.knowledge(meta))}: dwarves learn ${Math.round((D.libraryXp(meta) - 1) * 100)}% faster${D.libraryStartLevel(meta) ? `, and new dwarves arrive at level ${D.libraryStartLevel(meta)}` : ''}. The best books are kept on the shelves; masterwork and legendary books count for much more.`),
      h('small', {}, D.BOOK_Q.map((q, k) => `${q} ${f(b[k] || 0)}`).join(' · ')),
      h('div', { class: 'dv-bar thin' }, h('i', { style: { width: ((meta.bookProgress || 0) * 100).toFixed(0) + '%' } })),
      h('small', {}, D.rates(meta).scribes ? 'The scribes are writing the next book.' : 'Assign scribes in the Clan tab to write books.'));
  }
  function museumPart() {
    const shown = D.displayed(meta), vault = meta.artifacts.slice(D.museumSlots(meta));
    const out = [h('div', { class: 'dv-card' }, h('b', {}, `Museum · ${shown.length} of ${D.museumSlots(meta)} plinths`),
      h('small', {}, meta.rooms.museum ? 'Legendary artifacts on display give their bonus to the whole hold and impress visiting caravans. Artifacts travel with the clan to new holds.' : D.roomUnlocked(meta, 'museum') ? 'Build the Museum (Hold tab) to display legendary artifacts.' : `The Museum can be built once you reach ${D.layer(3).name}.`),
      !meta.artifacts.length ? h('small', {}, 'No legendary artifacts yet. A master artisan (level 5+) at the Craft Hall may one day forge one.') : null)];
    const art = (a, on) => h('div', { class: 'dv-item' + (on ? '' : ' locked') }, h('div', { class: 'lbl' }, h('b', {}, `${a.name} · ${a.item}`), h('small', {}, `By ${a.maker}. ${D.ART_TEXT[a.stat](a.v)}${on ? '' : ' when displayed'}.`)));
    shown.forEach((a) => out.push(art(a, true)));
    if (vault.length) { out.push(h('div', { class: 'dv-head' }, h('span', {}, 'In the vault'))); vault.forEach((a) => out.push(art(a, false))); }
    return h('div', {}, ...out);
  }
  function confirmStartOver() {
    const close = sheet('Start over completely?', h('div', {},
      h('p', { class: 'hint' }, 'This erases the whole clan: every hold, dwarf, rune, relic, artifact and book. It can’t be undone. (Your other games are not affected.)'),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-soft', onclick: () => close() }, 'Keep my hold'),
        h('button', { class: 'btn btn-primary', style: { '--c': 'var(--wrong)' }, onclick: () => {
          close();
          const c2 = sheet('Are you sure?', h('div', {}, h('p', { class: 'hint' }, 'Last chance: everything in Deepdelve will be gone.'),
            h('div', { class: 'row' }, h('button', { class: 'btn btn-soft', onclick: () => c2() }, 'No, keep it'),
              h('button', { class: 'btn btn-primary', style: { '--c': 'var(--wrong)' }, onclick: () => { c2(); erased = true; destroyed = true; store.del(KEY); store.del('dv:tab'); ui.go('#/delve', { replace: true }); } }, 'Erase and start over'))));
        } }, 'Start over'))));
  }
  const ago = (t) => { const s = (D.now() - t) / 1000; return s < 60 ? 'just now' : `${D.fmtDur(s)} ago`; };

  // ----- sheets -----
  function showShaft(i) {
    const L = D.layer(i), r = D.rates(meta);
    sheet(L.name, h('div', {},
      h('p', { class: 'hint', style: { textAlign: 'left' } }, `${L.metal} veins. Shaft level ${meta.shafts[i]}: ${f(r.ore[i])} ore/s, worth ${f(r.ore[i] * D.layerValue(i) * r.goldMult)} gold/s. Every 25 levels the output doubles.`),
      h('p', { class: 'hint', style: { textAlign: 'left' } }, `Raiders here: ${L.foes.join(', ')}.`)));
  }
  function showRoom(id) {
    const room = D.ROOM[id], r = D.rates(meta);
    const c = D.canUpgradeRoom(meta, id);
    const unlocked = D.roomUnlocked(meta, id);
    const close = sheet(room.name, h('div', {},
      h('p', { class: 'hint', style: { textAlign: 'left' } }, room.desc + '.'),
      h('div', { class: 'big-result' }, unlocked ? roomEffect(id, r) : c.why, h('b', {}, room.grand ? `Stage ${meta.rooms[id]} of ${D.grandMax(id)}` : `Lv ${meta.rooms[id]}`)),
      unlocked ? h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, disabled: !c.ok, onclick: () => { if (D.upgradeRoom(meta, id)) { haptic(10); save(); refresh(); close(); showRoom(id); } } },
        c.max ? 'Complete' : c.why && c.bc && c.bc.metal >= meta.depth ? c.why : `${room.grand ? 'Build next stage' : 'Upgrade'} · ${costText(c.gold, c.bc)}`)) : null));
  }
  function showAway() {
    const p = meta.pending;
    if (!p) return;
    const kids = [h('p', { class: 'hint' }, `You were away ${D.fmtDur(p.away)}.${p.away > p.secs + 60 ? ` The storerooms filled after ${D.fmtDur(p.secs)}: build them up so the clan can keep working longer.` : ''}`),
      h('p', { class: 'dv-motto' }, 'The Deep provides.'),
      h('div', { class: 'big-result' }, 'Mined and sold', h('b', {}, `${f(p.gold)} gold`))];
    const bars = p.bars.map((b, i) => [b, i]).filter(([b]) => b >= 1);
    const line = (a, b) => h('div', { class: 'dv-ledger-line' }, h('span', {}, a), h('b', {}, b));
    const list = [];
    for (const [b, i] of bars) list.push(line(`${D.LAYERS[i].metal} bars`, f(b)));
    if (p.gems >= 1) list.push(line('Gems', f(p.gems)));
    const won = p.raids.filter((x) => x.win), lost = p.raids.filter((x) => !x.win);
    if (p.raids.some((x) => x.deep)) kids.splice(1, 0, h('p', { class: 'dv-motto dark' }, D.SAYING_STIR));
    if (lost.length) kids.push(h('p', { class: 'dv-motto loss' }, D.SAYING_LOSS));
    if (won.length) list.push(line(`Raids driven off (${[...new Set(won.map((x) => x.foe))].join(', ')})`, `${won.length}`));
    if (lost.length) list.push(line(`Raids that got through (${[...new Set(lost.map((x) => x.foe))].join(', ')})`, `−${f(lost.reduce((a, x) => a + x.lost, 0))} gold`));
    for (const id of p.relics) { const rel = D.RELICS.find((x) => x.id === id); list.push(line(`Relic found: ${rel.name}`, D.RELIC_TEXT[rel.stat](rel.v))); }
    const crafted = Object.entries(p.crafted || {}).filter(([, n]) => n > 0);
    if (crafted.length) list.push(line(`Crafted: ${crafted.map(([id, n]) => `${f(n)} ${D.GOOD[id].name.toLowerCase()}`).join(', ')}`, p.masterworks ? `${f(p.masterworks)} masterwork${p.masterworks > 1 ? 's' : ''}` : ''));
    for (const a of (p.artifacts || [])) { const art = meta.artifacts.find((x) => x.id === a); if (art) list.push(line(`LEGENDARY: ${art.name}, a ${art.item.toLowerCase()} by ${art.maker}`, D.ART_TEXT[art.stat](art.v))); }
    for (const c of (p.caravans || [])) list.push(line(`${D.PEOPLE[c.pid].short} caravan${c.sold ? ` bought ${f(c.sold)} goods` : ' bought nothing'}${c.joined ? ` · ${c.joined} joined the clan` : ''}`, c.sold ? `+${f(c.gold)}${c.gems ? ` · ${c.gems} gems` : ''}` : '—'));
    const books = (p.books || []).reduce((a, b) => a + b, 0);
    if (books > 0) list.push(line('Books written by the scribes', f(books)));
    for (const lv of p.levels.slice(0, 6)) list.push(line(lv.name, `reached level ${lv.level}`));
    if (p.levels.length > 6) list.push(line(`and ${p.levels.length - 6} more dwarves`, 'levelled up'));
    for (const n of digNews) list.push(n.rune ? line('Rune finished', D.RUNE[n.rune].name) : line(`Broke through into ${D.layer(n.layer).name}`, n.relic ? `+ ${n.relic.name}` : '🎉'));
    kids.push(h('div', { class: 'dv-ledger' }, ...list));
    let done = false;
    const take = () => {
      if (done) return; done = true;
      const got = D.collect(meta);
      digNews = [];
      save(); refresh();
      if (got) { floats.push({ x: W / 2, y: scroller.scrollTop + VH * 0.4, text: `+${f(got.gold)}`, col: '#ffd34d', t: 0 }); shake = 6; haptic(30); }
    };
    kids.push(h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, onclick: () => { take(); close(); } }, 'Collect')));
    const close = sheet('While you were away', h('div', {}, ...kids), { onClose: () => { collectBtn.hidden = !meta.pending; } });
  }
  function showNews() {
    if (!digNews.length) return;
    const n = digNews.shift();
    if (n.rune) toast(`${D.RUNE[n.rune].name} is finished!`, 2600);
    else sheet(`Broke through into ${D.layer(n.layer).name}!`, h('div', {},
      h('p', { class: 'dv-motto' }, 'By pick and hammer!'),
      h('p', { class: 'hint' }, `${D.layer(n.layer).metal} veins glitter in the dark. A new shaft is open.`),
      n.layer >= D.DEEP_FOES ? h('p', { class: 'dv-motto dark' }, D.SAYING_STIR) : null,
      n.layer >= D.DEEP_FOES ? h('p', { class: 'hint' }, `${D.layer(n.layer).foes.join(', ')} prowl these depths. Look to your Guardhouse.`) : null,
      n.relic ? h('div', { class: 'big-result' }, 'Relic found', h('b', {}, n.relic.name), D.RELIC_TEXT[n.relic.stat](n.relic.v)) : null));
    refresh();
  }
  function showPrestige() {
    const gain = D.renownGain(meta);
    const close = sheet('Found a new hold', h('div', {},
      h('p', { class: 'hint' }, `The clan packs up and sets out for a new mountain. The hold, its gold and bars start over, but you gain ${gain} renown (+${gain * 10}% output, faster digging). Runes, relics and every dwarf come along; the Halls must be rebuilt before anyone new can join.`),
      ...D.MOUNTAINS.map((m) => h('button', { class: 'dv-mountain', onclick: () => {
        close();
        const c2 = sheet(`Settle beneath ${m.name}?`, h('div', {}, h('p', { class: 'hint' }, m.desc),
          h('div', { class: 'row' }, h('button', { class: 'btn btn-soft', onclick: () => c2() }, 'Not yet'),
            h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, onclick: () => {
              c2();
              const c3 = sheet(`Who founds the hold beneath ${m.name}?`, founderForm({ intro: 'Each new hold has its own founder. Their specialty shapes this hold; your old founders stay on as veterans of the clan.', confirm: 'Set out', onDone: (f0) => {
                c3(); D.foundHold(meta, m.id, f0); veinCache.clear(); save(); fit(); refresh(); scroller.scrollTop = 0; toast(`By pick and hammer! ${meta.founder.name} founds a new hold beneath ${m.name}.`, 3000);
              } }));
            } }, 'Choose a founder'))));
      } }, h('b', {}, m.name), h('small', {}, m.desc)))));
  }
  function showHelp() {
    sheet('How to play', h('div', { class: 'sb-help' },
      h('p', {}, h('b', {}, 'Your hold works without you. '), 'Dwarves mine every open shaft and the ore is sold for gold. Come back once or twice a day, collect the haul, spend it and leave.'),
      h('p', {}, h('b', {}, 'Storerooms '), 'decide how long the hold keeps working while you’re away. Build them up until they cover the time between your visits.'),
      h('p', {}, h('b', {}, 'Dig deeper. '), 'Each new layer has richer ore. Digs cost gold and bars of the metal above, and take real time: minutes at first, days and then weeks further down.'),
      h('p', {}, h('b', {}, 'Bars '), 'come from the Smelter. Rooms past level 10 also need bars of deeper metals.'),
      h('p', {}, h('b', {}, 'Dwarves '), 'have roles: miners dig more ore, smiths smelt and craft, brewers keep spirits up, guards fight off raids and prospectors find gems and relics. They level up over time, even while you’re away.'),
      h('p', {}, h('b', {}, 'Raids. '), 'Goblins, kobolds and cave spiders raid the upper halls; worse things come from below. A strong Guardhouse and guards drive them off and win loot; if they break through, they carry off some gold.'),
      h('p', {}, h('b', {}, 'War horn. '), `Sound it every few hours for an instant double shift (${Math.round(D.hornHaulSecs(meta) / 60)} minutes of output). Glittering veins sometimes appear while you watch: tap them for a bonus.`),
      h('p', {}, h('b', {}, 'Crafting and trade. '), 'Artisans in the Craft Hall turn bars into goods. Caravans from human kingdoms, dwarven kingdoms and elven realms visit on their own, buy what they like and pay on the spot. Trading earns their favor, with better prices and special perks.'),
      h('p', {}, h('b', {}, 'Tavern. '), 'Ale plus musicians and poets lift spirits, which speeds up everything. Poets’ songs also win favor with traders.'),
      h('p', {}, h('b', {}, 'Library. '), 'Scribes write books. A well-stocked library makes every dwarf learn faster and lets new dwarves arrive already skilled.'),
      h('p', {}, h('b', {}, 'Museum. '), 'Master artisans sometimes forge legendary artifacts. Put them on display for permanent bonuses.'),
      h('p', {}, h('b', {}, 'Jail. '), 'Raiders captured in battle give away their kin’s plans: each prisoner makes raids weaker.'),
      h('p', {}, h('b', {}, 'Gatehouse and Great Hall. '), 'Build them up stage by stage into colossal columns, statues and gates of starsilver. They strengthen defenses, lift spirits and awe visiting traders.'),
      h('p', {}, h('b', {}, 'Runes and relics '), 'are permanent bonuses that you keep forever.'),
      h('p', {}, h('b', {}, 'New holds. '), `Once you reach ${D.layer(D.PRESTIGE_DEPTH - 1).name}, you can found a new hold on another mountain for renown, which makes every hold after stronger.`)));
  }

  // ----- horn -----
  function doHorn() {
    if (!D.hornReady(meta)) { toast(`The horn can sound again in ${D.fmtDur((meta.horn.readyAt - D.now()) / 1000)}`); return; }
    const haul = D.soundHorn(meta);
    if (!haul) return;
    shake = 8; haptic(40);
    floats.push({ x: W / 2, y: scroller.scrollTop + VH * 0.35, text: `+${f(haul.gold)}`, col: '#ffd34d', t: 0 });
    toast('By pick and hammer! The war horn sounds and a double shift of work pours in.', 2600);
    save(); refresh();
  }

  // ----- live loop -----
  function refresh() {
    renderRes(); renderHorn(); renderBody();
    collectBtn.hidden = !meta.pending;
    spacer.style.height = Math.max(0, totalH() - VH) + 'px';
  }
  let lastTick = performance.now(), saveT = 0, bodyT = 0;
  const iv = setInterval(() => {
    if (document.hidden || destroyed) return;
    const t = performance.now();
    const dt = Math.min(5, (t - lastTick) / 1000); lastTick = t;
    D.tick(meta, dt);
    meta.lastSeen = D.now();
    const dug = D.checkDig(meta);
    if (dug) { digNews.push(dug); fit(); showNews(); }
    const rune = D.checkRune(meta);
    if (rune) { digNews.push({ rune }); showNews(); }
    if (D.raidDue(meta)) {
      const res = D.liveRaid(meta);
      const li = res.layer;
      if (res.deep) toast(`${D.SAYING_STIR} ${res.foe} are coming up from ${D.layer(li).name}…`, 2100);
      const kind = /spider/i.test(res.foe) ? 'spider' : /crawler|worm/i.test(res.foe) ? 'crawler' : 'humanoid';
      const col = /goblin/i.test(res.foe) ? '#6abf4b' : /kobold/i.test(res.foe) ? '#c0703c' : /troll/i.test(res.foe) ? '#7f8c6d' : /drake|ember|ash/i.test(res.foe) ? '#ff5a2b' : '#9b8bd6';
      foes.push({ layer: li, t: 0, win: res.win, kind, col });
      setTimeout(() => toast(res.win ? `${res.foe} attacked and were driven off! +${f(res.gold)} gold` : `${D.SAYING_LOSS} ${res.foe} broke through and stole ${f(res.lost)} gold.`, 3400), 2200);
    }
    for (const cv of D.caravansDue(meta)) {
      arriving = { pid: cv.pid, t: 0 };
      toast(cv.sold ? `A caravan of ${D.PEOPLE[cv.pid].short.toLowerCase()} bought ${f(cv.sold)} goods for ${f(cv.gold)} gold${cv.gems ? ` and ${cv.gems} gems` : ''}!` : `A caravan of ${D.PEOPLE[cv.pid].short.toLowerCase()} found nothing it wanted.`, 3200);
    }
    if (!vein && performance.now() > nextVeinAt) { vein = { layer: Math.floor(Math.random() * meta.depth), x: 0.2 + Math.random() * 0.6, t: 0 }; nextVeinAt = performance.now() + (120 + Math.random() * 180) * 1000; }
    const doneSteps = D.advanceTutorial(meta);
    if (doneSteps.length) { haptic(20); toast(`✓ ${doneSteps[doneSteps.length - 1].title}`, 1800); save(); renderBody(); }
    renderRes(); renderHorn();
    if ((bodyT += dt) >= 2) { bodyT = 0; if (!document.querySelector('.dv-body select:focus')) renderBody(); }
    if ((saveT += dt) >= 5) { saveT = 0; save(); }
  }, 500);
  const onVis = () => {
    if (document.hidden) { save(); return; }
    lastTick = performance.now();
    catchUp();
    if (meta.pending) showAway();
    showNews();
    refresh();
  };
  document.addEventListener('visibilitychange', onVis);

  // ----- start -----
  drawTabs(); refresh();
  if (fresh && meta.founder && meta.holdNo === 1 && meta.tut === 0) {
    meta.welcomed = true; save();
    sheet('Welcome to Deepdelve', h('div', {},
      h('p', { class: 'dv-motto' }, 'By pick and hammer!'),
      h('p', { class: 'hint' }, `${meta.founder.name} has struck the first copper vein beneath Greyhorn. The guide at the top of the panel will show you what to build first. The hold keeps working while you’re away.`),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, onclick: () => document.querySelector('.scrim')?.click() }, 'By pick and hammer!'))));
  } else {
    if (!meta.welcomed) { meta.welcomed = true; save(); }
    if (meta.pending) showAway();
    else showNews();
  }

  return () => {
    destroyed = true; save();
    cancelAnimationFrame(raf); clearInterval(iv); ro.disconnect();
    document.removeEventListener('visibilitychange', onVis);
  };
}
