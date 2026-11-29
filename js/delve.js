// Deepdelve: a dwarf hold you check on once a day. UI, scene art and the live loop.
import { h, icon, iconBtn, store, sheet, toast, haptic } from './core.js';
import * as D from './delve-engine.js';

const KEY = 'dv:meta';
const f = D.fmtShort;
const SURFACE_H = 150, ROOMS_H = 190, LAYER_H = 100;

export function loadDelve() { return D.migrate(store.get(KEY)) || null; }

export function mount(view, params, ui) {
  let meta = loadDelve();
  const fresh = !meta;
  if (!meta) meta = D.newMeta();
  let destroyed = false;
  const save = () => { meta.lastSeen = D.now(); store.set(KEY, meta); };

  ui.setTitle(h('span', {}, 'Deepdelve', h('span', { class: 'mode-pill' }, 'Idle')));
  const hornBtn = h('button', { class: 'chip dv-horn', onclick: doHorn });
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

  // ----- scene -----
  const ctx = canvas.getContext('2d');
  let W = 300, VH = 200, dpr = 1;
  const totalH = () => SURFACE_H + ROOMS_H + (meta.depth + 2) * LAYER_H;
  function fit() {
    W = scroller.clientWidth; VH = scroller.clientHeight;
    dpr = Math.min(2.5, window.devicePixelRatio || 1);
    canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(VH * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = VH + 'px';
    spacer.style.height = Math.max(0, totalH() - VH) + 'px';
  }
  const ro = new ResizeObserver(fit);
  ro.observe(scroller);
  fit();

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
  const foes = [];   // live raid animation { layer, x, t, win, kind }
  let vein = null;   // { layer, x, t }
  let nextVeinAt = performance.now() + (60 + Math.random() * 120) * 1000;
  let clock = 0, last = performance.now(), raf = 0, shake = 0;

  const yLayer = (i) => SURFACE_H + ROOMS_H + i * LAYER_H;
  const ROOM_ORDER = ['smelter', 'forge', 'brewery', 'storeroom', 'halls', 'guard', 'runehall'];
  function roomRect(k) {
    const cols = 4, row = k < 4 ? 0 : 1, col = k < 4 ? k : k - 4;
    const n = row === 0 ? 4 : 3;
    const pad = 8, w = (W - pad * (cols + 1)) / cols, hh = 78;
    const x = row === 0 ? pad + col * (w + pad) : pad + (W - (n * w + (n - 1) * pad) - 2 * pad) / 2 + col * (w + pad);
    return { x, y: SURFACE_H + 12 + row * (hh + 12), w, h: hh };
  }

  function drawDwarf(x, y, s, hood, beard, phase, swing = false, flip = false) {
    ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -s : s, s);
    // legs
    const step = Math.sin(phase) * 1.5;
    ctx.fillStyle = '#3b2a1e'; ctx.fillRect(-3, 6, 2.5, 4 + step * 0.3); ctx.fillRect(0.5, 6, 2.5, 4 - step * 0.3);
    // body
    ctx.fillStyle = hood; ctx.beginPath(); ctx.ellipse(0, 3, 5, 5, 0, 0, Math.PI * 2); ctx.fill();
    // head
    ctx.fillStyle = '#f2c79b'; ctx.beginPath(); ctx.arc(0, -3, 3.2, 0, Math.PI * 2); ctx.fill();
    // beard
    ctx.fillStyle = beard; ctx.beginPath(); ctx.moveTo(-3.2, -2.5); ctx.lineTo(3.2, -2.5); ctx.lineTo(1, 4); ctx.lineTo(-1, 4); ctx.closePath(); ctx.fill();
    // helmet
    ctx.fillStyle = '#9aa3ad'; ctx.beginPath(); ctx.arc(0, -4, 3.6, Math.PI, 0); ctx.fill();
    ctx.fillRect(-4.2, -4.4, 8.4, 1.4);
    ctx.fillStyle = '#ffd34d'; ctx.fillRect(-0.6, -8.2, 1.2, 1.6);
    // pick
    if (swing) {
      ctx.save(); ctx.translate(3, 0); ctx.rotate(-1.2 + Math.max(0, Math.sin(phase * 2)) * 1.6);
      ctx.fillStyle = '#7a5536'; ctx.fillRect(0, -1, 9, 1.6);
      ctx.fillStyle = '#c9d1db'; ctx.beginPath(); ctx.moveTo(8, -4); ctx.quadraticCurveTo(11, 0, 8, 4); ctx.lineTo(9, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  function drawRoomArt(id, x, y, w, hh, lvl, locked) {
    const cx = x + w / 2, cy = y + hh / 2 + 4;
    if (locked) { ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.font = '700 18px system-ui'; ctx.textAlign = 'center'; ctx.fillText('🔒', cx, cy + 6); return; }
    const flick = 0.8 + 0.2 * Math.sin(clock * 9 + x);
    switch (id) {
      case 'smelter': {
        ctx.fillStyle = '#4a3b33'; ctx.fillRect(cx - 14, cy - 14, 28, 26);
        ctx.fillStyle = '#2b201b'; ctx.fillRect(cx - 8, cy - 22, 16, 9);
        const g = ctx.createRadialGradient(cx, cy + 2, 1, cx, cy + 2, 14);
        g.addColorStop(0, `rgba(255,220,120,${flick})`); g.addColorStop(1, 'rgba(255,90,20,0)');
        ctx.fillStyle = g; ctx.fillRect(cx - 16, cy - 12, 32, 28);
        ctx.fillStyle = '#ff7a2b'; ctx.fillRect(cx - 7, cy - 2, 14, 8);
        break;
      }
      case 'forge': {
        ctx.fillStyle = '#596270'; ctx.beginPath(); ctx.moveTo(cx - 16, cy - 4); ctx.lineTo(cx + 12, cy - 4); ctx.lineTo(cx + 18, cy - 9); ctx.lineTo(cx + 8, cy); ctx.lineTo(cx + 4, cy); ctx.lineTo(cx + 6, cy + 10); ctx.lineTo(cx - 8, cy + 10); ctx.lineTo(cx - 6, cy); ctx.lineTo(cx - 16, cy); ctx.closePath(); ctx.fill();
        for (let k = 0; k < 5; k++) { const a = clock * 3 + k * 1.3; const p = (a % 1); ctx.fillStyle = `rgba(255,${180 + k * 10},60,${1 - p})`; ctx.fillRect(cx + Math.cos(k * 2) * p * 14, cy - 6 - p * 14, 2, 2); }
        break;
      }
      case 'brewery': {
        for (const dx of [-11, 11]) {
          ctx.fillStyle = '#8b5a2b'; ctx.beginPath(); ctx.ellipse(cx + dx, cy + 2, 9, 11, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#3b2a1e'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx + dx - 9, cy - 3); ctx.lineTo(cx + dx + 9, cy - 3); ctx.moveTo(cx + dx - 9, cy + 7); ctx.lineTo(cx + dx + 9, cy + 7); ctx.stroke();
        }
        ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(cx, cy - 12 - Math.abs(Math.sin(clock * 2)) * 3, 2, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'storeroom': {
        const box = (bx, by, s) => { ctx.fillStyle = '#a0703c'; ctx.fillRect(bx, by, s, s); ctx.strokeStyle = '#5c3f27'; ctx.lineWidth = 1.2; ctx.strokeRect(bx, by, s, s); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + s, by + s); ctx.stroke(); };
        box(cx - 18, cy - 2, 14); box(cx - 3, cy - 2, 14); box(cx - 11, cy - 16, 14);
        ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(cx + 15, cy + 8, 4, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'halls': {
        ctx.fillStyle = '#6b4a2b'; ctx.fillRect(cx - 18, cy + 2, 16, 8); ctx.fillRect(cx + 2, cy + 2, 16, 8);
        ctx.fillStyle = '#c0392b'; ctx.fillRect(cx - 17, cy - 1, 14, 4); ctx.fillStyle = '#2e86de'; ctx.fillRect(cx + 3, cy - 1, 14, 4);
        const g = ctx.createRadialGradient(cx, cy - 12, 1, cx, cy - 12, 10);
        g.addColorStop(0, `rgba(255,200,90,${flick})`); g.addColorStop(1, 'rgba(255,120,30,0)');
        ctx.fillStyle = g; ctx.fillRect(cx - 12, cy - 24, 24, 22);
        break;
      }
      case 'guard': {
        ctx.fillStyle = '#b8c4d6'; ctx.beginPath(); ctx.moveTo(cx, cy - 16); ctx.lineTo(cx + 12, cy - 10); ctx.lineTo(cx + 10, cy + 6); ctx.lineTo(cx, cy + 14); ctx.lineTo(cx - 10, cy + 6); ctx.lineTo(cx - 12, cy - 10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#c0392b'; ctx.fillRect(cx - 2, cy - 12, 4, 22); ctx.fillRect(cx - 9, cy - 4, 18, 4);
        break;
      }
      case 'runehall': {
        ctx.fillStyle = '#5a6270'; ctx.fillRect(cx - 10, cy - 14, 20, 28);
        ctx.strokeStyle = `rgba(125,255,196,${0.6 + 0.4 * Math.sin(clock * 2)})`; ctx.lineWidth = 2; ctx.shadowColor = '#7dffc4'; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.moveTo(cx - 5, cy - 8); ctx.lineTo(cx + 5, cy - 8); ctx.moveTo(cx, cy - 8); ctx.lineTo(cx, cy + 8); ctx.moveTo(cx - 5, cy + 2); ctx.lineTo(cx + 5, cy + 8); ctx.stroke();
        ctx.shadowBlur = 0;
        break;
      }
    }
  }

  function draw() {
    const nowp = performance.now();
    const dt = Math.min(0.1, (nowp - last) / 1000); last = nowp; clock += dt;
    const top = scroller.scrollTop;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, VH);
    const sx = shake ? (Math.random() - 0.5) * shake : 0;
    shake = Math.max(0, shake - dt * 20);
    ctx.translate(sx, -top);
    // ----- surface: the hold is carved into the mountain; sky follows the time of day -----
    const hr = new Date().getHours() + new Date().getMinutes() / 60;
    const day = hr >= 6 && hr < 19;
    const sky = ctx.createLinearGradient(0, 0, 0, SURFACE_H);
    if (day) { sky.addColorStop(0, '#5aa8ff'); sky.addColorStop(1, '#ffd9a8'); } else { sky.addColorStop(0, '#0b1030'); sky.addColorStop(1, '#3a2a5c'); }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, SURFACE_H);
    if (!day) for (let k = 0; k < 30; k++) { ctx.fillStyle = `rgba(255,255,255,${0.4 + 0.4 * Math.sin(clock + k)})`; ctx.fillRect((k * 97) % W, (k * 37) % (SURFACE_H * 0.5), 1.5, 1.5); }
    ctx.fillStyle = day ? '#fff6c4' : '#e9eefc';
    ctx.beginPath(); ctx.arc(W * 0.12, 26, day ? 12 : 9, 0, Math.PI * 2); ctx.fill();
    // far range
    const far = [[0, 74], [0.12, 46], [0.24, 66], [0.36, 38], [0.5, 60], [0.7, 30], [0.84, 54], [1, 40]];
    ctx.fillStyle = day ? 'rgba(120,140,175,.55)' : 'rgba(40,44,70,.8)';
    ctx.beginPath(); ctx.moveTo(0, SURFACE_H); for (const [px, py] of far) ctx.lineTo(px * W, py); ctx.lineTo(W, SURFACE_H); ctx.closePath(); ctx.fill();
    // the hold's mountain
    const M = [[0, 132], [0.1, 110], [0.2, 118], [0.33, 62], [0.45, 38], [0.55, 14], [0.66, 44], [0.74, 38], [0.86, 74], [1, 100]];
    const mPath = () => { ctx.beginPath(); ctx.moveTo(0, SURFACE_H); for (const [px, py] of M) ctx.lineTo(px * W, py); ctx.lineTo(W, SURFACE_H); ctx.closePath(); };
    const mg = ctx.createLinearGradient(0, 10, 0, SURFACE_H);
    mg.addColorStop(0, day ? '#a39383' : '#4a4152'); mg.addColorStop(1, day ? '#6b5a4a' : '#3d3330');
    ctx.fillStyle = mg; mPath(); ctx.fill();
    ctx.save(); mPath(); ctx.clip();
    // rock strata and shading
    ctx.strokeStyle = 'rgba(40,25,15,.22)'; ctx.lineWidth = 2;
    for (let k = 0; k < 7; k++) { ctx.beginPath(); ctx.moveTo(-20, 60 + k * 18); ctx.quadraticCurveTo(W * 0.5, 40 + k * 18 + (k % 2 ? 14 : -6), W + 20, 70 + k * 16); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,.16)';
    ctx.beginPath(); ctx.moveTo(W * 0.55, 14); ctx.lineTo(W * 0.66, 44); ctx.lineTo(W * 0.74, 38); ctx.lineTo(W * 0.86, 74); ctx.lineTo(W, 100); ctx.lineTo(W, SURFACE_H); ctx.lineTo(W * 0.62, SURFACE_H); ctx.closePath(); ctx.fill();
    // snow cap
    ctx.fillStyle = day ? '#ffffff' : '#c9d3f0';
    ctx.beginPath(); ctx.moveTo(W * 0.45, 38); ctx.lineTo(W * 0.55, 14); ctx.lineTo(W * 0.66, 44); ctx.lineTo(W * 0.62, 40); ctx.lineTo(W * 0.595, 48); ctx.lineTo(W * 0.565, 38); ctx.lineTo(W * 0.53, 46); ctx.lineTo(W * 0.5, 40); ctx.lineTo(W * 0.475, 46); ctx.closePath(); ctx.fill();
    // the entry tunnel from the gate down into the halls, lit by lanterns
    ctx.strokeStyle = '#1a1210'; ctx.lineWidth = 12; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(W * 0.25, 110); ctx.lineTo(W * 0.56, 110); ctx.lineTo(W * 0.62, SURFACE_H + 4); ctx.stroke();
    ctx.lineCap = 'butt';
    for (const lx of [0.4, 0.5]) { const gl = ctx.createRadialGradient(W * lx, 110, 1, W * lx, 110, 14); gl.addColorStop(0, `rgba(255,200,110,${0.75 + 0.2 * Math.sin(clock * 8 + lx * 9)})`); gl.addColorStop(1, 'rgba(255,150,50,0)'); ctx.fillStyle = gl; ctx.fillRect(W * lx - 14, 96, 28, 28); }
    // forge vents near the summit
    ctx.fillStyle = '#1a1210'; ctx.fillRect(W * 0.7 - 3, 44, 6, 10);
    ctx.restore();
    // smoke from the vents
    for (let k = 0; k < 5; k++) {
      const p = ((clock * 0.18 + k / 5) % 1);
      ctx.fillStyle = `rgba(${day ? '230,230,235' : '150,150,170'},${0.5 * (1 - p)})`;
      ctx.beginPath(); ctx.arc(W * 0.7 + Math.sin(p * 6 + k) * 6 + p * 18, 44 - p * 40, 3 + p * 8, 0, Math.PI * 2); ctx.fill();
    }
    // path up the slope to a ledge, with pines at the foot
    ctx.strokeStyle = day ? '#c9a77a' : '#6e5a44'; ctx.lineWidth = 3; ctx.setLineDash([5, 3]);
    ctx.beginPath(); ctx.moveTo(0, 136); ctx.lineTo(W * 0.07, 126); ctx.lineTo(W * 0.03, 120); ctx.lineTo(W * 0.12, 118); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = day ? '#8c7a66' : '#3f3634';
    ctx.beginPath(); ctx.moveTo(W * 0.1, 118); ctx.lineTo(W * 0.31, 118); ctx.lineTo(W * 0.31, 124); ctx.lineTo(W * 0.12, 124); ctx.closePath(); ctx.fill();
    const pine = (x, y, s) => { ctx.fillStyle = day ? '#2f6b45' : '#1d3b2b'; ctx.beginPath(); ctx.moveTo(x, y - 16 * s); ctx.lineTo(x + 7 * s, y); ctx.lineTo(x - 7 * s, y); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#5c3f27'; ctx.fillRect(x - 1, y, 2, 3 * s); };
    pine(W * 0.05, 140, 1); pine(W * 0.11, 142, 0.8); pine(W * 0.9, 112, 0.9); pine(W * 0.95, 116, 1.1); pine(W * 0.84, 104, 0.7);
    // the great gate, carved into the mountain face
    const gx = W * 0.25, gb = 118;
    ctx.fillStyle = '#7b7f8f'; ctx.fillRect(gx - 22, gb - 40, 44, 40);
    ctx.fillStyle = '#6a6e7d'; for (let r2 = 0; r2 < 4; r2++) for (let c2 = 0; c2 < 4; c2++) if ((r2 + c2) % 2) ctx.fillRect(gx - 22 + c2 * 11, gb - 40 + r2 * 10, 11, 10);
    ctx.fillStyle = '#8f93a3'; ctx.beginPath(); ctx.moveTo(gx - 26, gb - 40); ctx.lineTo(gx, gb - 52); ctx.lineTo(gx + 26, gb - 40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1a1210'; ctx.beginPath(); ctx.moveTo(gx - 12, gb); ctx.lineTo(gx - 12, gb - 18); ctx.arc(gx, gb - 18, 12, Math.PI, 0); ctx.lineTo(gx + 12, gb); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(gx, gb - 18, 14, Math.PI, 0); ctx.stroke();
    const tg = (tx) => { const g2 = ctx.createRadialGradient(tx, gb - 22, 1, tx, gb - 22, 11); g2.addColorStop(0, `rgba(255,210,100,${0.8 + 0.2 * Math.sin(clock * 11 + tx)})`); g2.addColorStop(1, 'rgba(255,120,30,0)'); ctx.fillStyle = g2; ctx.fillRect(tx - 11, gb - 33, 22, 22); };
    tg(gx - 17); tg(gx + 17);
    ctx.fillStyle = '#5c3f27'; ctx.fillRect(gx - 1, gb - 72, 2, 22);
    ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.moveTo(gx + 1, gb - 72); ctx.lineTo(gx + 15 + Math.sin(clock * 4) * 2, gb - 67); ctx.lineTo(gx + 1, gb - 62); ctx.fill();
    // a guard on the ledge
    drawDwarf(gx - 34, gb - 8, 1.1, '#c0392b', '#8e5a2b', clock * 2, false);
    // ----- upper hold (rooms) -----
    const rock = ctx.createLinearGradient(0, SURFACE_H, 0, SURFACE_H + ROOMS_H);
    rock.addColorStop(0, day ? '#6b5a4a' : '#3d3330'); rock.addColorStop(1, '#55463a');
    ctx.fillStyle = rock; ctx.fillRect(0, SURFACE_H, W, ROOMS_H);
    ROOM_ORDER.forEach((id, k) => {
      const r = roomRect(k);
      const locked = !D.roomUnlocked(meta, id);
      ctx.fillStyle = locked ? '#3a3029' : '#2a1f19';
      roundRect(r.x, r.y, r.w, r.h, 10); ctx.fill();
      if (!locked) {
        const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
        g.addColorStop(0, 'rgba(255,190,110,.18)'); g.addColorStop(1, 'rgba(255,190,110,0)');
        ctx.fillStyle = g; roundRect(r.x, r.y, r.w, r.h, 10); ctx.fill();
      }
      drawRoomArt(id, r.x, r.y, r.w, r.h - 16, meta.rooms[id], locked);
      ctx.fillStyle = locked ? 'rgba(255,255,255,.35)' : '#f5e6c8'; ctx.font = '700 10.5px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(D.ROOM[id].name, r.x + r.w / 2, r.y + r.h - 16);
      if (!locked) { ctx.fillStyle = '#ffd34d'; ctx.font = '800 10px system-ui, sans-serif'; ctx.fillText(meta.rooms[id] ? `Lv ${meta.rooms[id]}` : 'Build', r.x + r.w / 2, r.y + r.h - 5); }
    });
    // ----- layers -----
    const R = D.rates(meta);
    const miners = meta.dwarves.filter((d) => d.role === 'miner');
    for (let i = 0; i <= meta.depth + 1; i++) {
      const y = yLayer(i);
      if (y > top + VH + 10 || y + LAYER_H < top - 10) continue;
      const L = D.layer(i);
      const open = i < meta.depth;
      const g = ctx.createLinearGradient(0, y, 0, y + LAYER_H);
      g.addColorStop(0, L.rock[0]); g.addColorStop(1, L.rock[1]);
      ctx.fillStyle = g; ctx.fillRect(0, y, W, LAYER_H);
      // rock texture
      const vs = veins(i);
      for (const v of vs) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(v.x * W, y + v.y * LAYER_H, v.s * 2, v.s); }
      if (!open) {
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, y, W, LAYER_H);
        ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '700 13px system-ui, sans-serif';
        if (i === meta.depth) {
          if (meta.dig) {
            const p = Math.min(1, (D.now() - meta.dig.startAt) / (meta.dig.endAt - meta.dig.startAt));
            ctx.fillText(`Digging toward ${L.name}`, W / 2, y + 34);
            ctx.fillStyle = 'rgba(255,255,255,.15)'; roundRect(W * 0.2, y + 48, W * 0.6, 10, 5); ctx.fill();
            ctx.fillStyle = L.color; roundRect(W * 0.2, y + 48, W * 0.6 * p, 10, 5); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '600 11.5px system-ui, sans-serif';
            ctx.fillText(D.fmtDur((meta.dig.endAt - D.now()) / 1000) + ' left', W / 2, y + 76);
            // the tunnel nose and a digging dwarf
            const tx = 30 + p * (W - 60);
            ctx.fillStyle = '#1b1412'; ctx.fillRect(0, y - 2, tx, 6);
            drawDwarf(tx, y + 14, 1.3, '#d35400', '#8e5a2b', clock * 8, true);
          } else {
            ctx.fillText(`${L.name} lies below`, W / 2, y + 40);
            ctx.font = '600 11.5px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.6)';
            ctx.fillText('Start a dig in the Hold tab', W / 2, y + 60);
          }
        } else { ctx.fillText('?', W / 2, y + 56); }
        continue;
      }
      // tunnel
      const ty = y + 30, th = 50;
      ctx.fillStyle = 'rgba(15,10,8,.75)'; roundRect(10, ty, W - 20, th, 16); ctx.fill();
      // glittering ore in the walls
      for (const v of vs) {
        const tw = 0.55 + 0.45 * Math.sin(clock * 2.2 + v.ph);
        ctx.fillStyle = L.color; ctx.globalAlpha = tw;
        ctx.beginPath(); ctx.arc(v.x * W, y + 6 + v.y * 20 + (v.y > 0.5 ? th + 18 : 0), v.s * 0.7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // hanging lanterns
      for (let k = 1; k <= 3; k++) {
        const lx = (W * k) / 4, ly = ty + 10;
        const gl = ctx.createRadialGradient(lx, ly, 1, lx, ly, 34);
        gl.addColorStop(0, `rgba(255,200,110,${0.32 + 0.06 * Math.sin(clock * 7 + k * 2 + i)})`); gl.addColorStop(1, 'rgba(255,160,60,0)');
        ctx.fillStyle = gl; ctx.fillRect(lx - 34, ty, 68, th);
        ctx.strokeStyle = '#3b2a1e'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(lx, ty); ctx.lineTo(lx, ly - 3); ctx.stroke();
        ctx.fillStyle = '#ffd27a'; ctx.fillRect(lx - 2.5, ly - 3, 5, 6);
      }
      // rails + cart
      ctx.strokeStyle = '#8b6b4a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(16, ty + th - 6); ctx.lineTo(W - 16, ty + th - 6); ctx.stroke();
      const cartX = 24 + ((clock * (18 + i * 2) + i * 70) % (W - 60));
      ctx.fillStyle = '#5a6270'; ctx.fillRect(cartX, ty + th - 18, 22, 10);
      ctx.fillStyle = L.color; ctx.beginPath(); ctx.arc(cartX + 7, ty + th - 18, 4, Math.PI, 0); ctx.arc(cartX + 15, ty + th - 18, 4, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(cartX + 5, ty + th - 6, 2.5, 0, Math.PI * 2); ctx.arc(cartX + 17, ty + th - 6, 2.5, 0, Math.PI * 2); ctx.fill();
      // miners: spread the clan's miners over the open shafts (at least one each)
      const here = miners.filter((_, k) => k % meta.depth === i);
      const crew = here.length ? here : [{ hood: '#7f8c8d', beard: '#5d4037', id: i }];
      crew.slice(0, 5).forEach((d, k) => {
        const x = W - 40 - k * 34;
        drawDwarf(x, ty + th - 18, 1.35, d.hood, d.beard, clock * 6 + k + d.id, true, false);
      });
      // labels
      ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '800 12px system-ui, sans-serif';
      ctx.fillText(L.name, 12, y + 18);
      ctx.fillStyle = L.color; ctx.font = '700 11px system-ui, sans-serif';
      ctx.fillText(`${L.metal} · Lv ${meta.shafts[i]} · ${f(R.ore[i] * D.layerValue(i) * R.goldMult)}/s`, 12 + ctx.measureText(L.name).width * 1.1 + 8, y + 18);
      // glittering vein bonus
      if (vein && vein.layer === i) {
        const vx = vein.x * W, vy = ty + th / 2;
        const p = 0.6 + 0.4 * Math.sin(clock * 8);
        const gg = ctx.createRadialGradient(vx, vy, 1, vx, vy, 22 * p);
        gg.addColorStop(0, '#ffffff'); gg.addColorStop(0.3, L.color); gg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gg; ctx.fillRect(vx - 24, vy - 24, 48, 48);
        star(vx, vy, 9 * p, '#fff');
      }
      // raiders
      for (const fo of foes) if (fo.layer === i) drawFoe(fo, ty + th - 14);
    }
    // left lift shaft
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(2, SURFACE_H + ROOMS_H, 6, meta.depth * LAYER_H);
    const lift = SURFACE_H + ROOMS_H + ((Math.sin(clock * 0.6) + 1) / 2) * Math.max(0, meta.depth * LAYER_H - 14);
    ctx.fillStyle = '#c9a227'; ctx.fillRect(1, lift, 8, 12);
    // floating numbers
    ctx.textAlign = 'center';
    for (let k = floats.length - 1; k >= 0; k--) {
      const fl = floats[k]; fl.t += dt;
      if (fl.t > 1.8) { floats.splice(k, 1); continue; }
      ctx.globalAlpha = fl.t < 1.2 ? 1 : 1 - (fl.t - 1.2) / 0.6;
      ctx.font = '800 16px system-ui, sans-serif'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,10,5,.85)';
      ctx.strokeText(fl.text, fl.x, fl.y - fl.t * 26); ctx.fillStyle = fl.col; ctx.fillText(fl.text, fl.x, fl.y - fl.t * 26);
    }
    ctx.globalAlpha = 1;
    // raid animation timing
    for (let k = foes.length - 1; k >= 0; k--) { foes[k].t += dt; if (foes[k].t > 4.5) foes.splice(k, 1); }
    // vein timing
    if (vein && (vein.t += dt) > 25) vein = null;
    raf = requestAnimationFrame(draw);
  }
  function roundRect(x, y, w, hh, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + hh, r); ctx.arcTo(x + w, y + hh, x, y + hh, r); ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function star(x, y, r, col) {
    ctx.fillStyle = col; ctx.beginPath();
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr = k % 2 ? r * 0.35 : r; ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  }
  function drawFoe(fo, y) {
    // raiders march in from the right; guards meet them; then they flee or loot
    const p = fo.t / 4.5;
    const x = fo.win ? W - 20 - Math.min(p, 0.5) * (W * 0.5) + Math.max(0, p - 0.55) * W * 1.2 : W - 20 - p * W * 0.7;
    for (let k = 0; k < 3; k++) {
      const fx = x + k * 16, fy = y + Math.sin(clock * 10 + k) * 1.5;
      if (fo.kind === 'spider' || fo.kind === 'crawler') {
        ctx.fillStyle = fo.col; ctx.beginPath(); ctx.ellipse(fx, fy, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = fo.col; ctx.lineWidth = 1.2;
        for (let l = -1; l <= 1; l += 2) for (let m = 0; m < 3; m++) { ctx.beginPath(); ctx.moveTo(fx + (m - 1) * 3, fy); ctx.lineTo(fx + (m - 1) * 4, fy + l * 6); ctx.stroke(); }
      } else {
        ctx.fillStyle = fo.col; ctx.beginPath(); ctx.ellipse(fx, fy, 4.5, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(fx, fy - 8, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff3b3b'; ctx.fillRect(fx - 2, fy - 9, 1.2, 1.2); ctx.fillRect(fx + 1, fy - 9, 1.2, 1.2);
      }
    }
    if (fo.t > 1.6 && fo.t < 2.8) { // clash
      for (let k = 0; k < 4; k++) { ctx.fillStyle = '#fff6c4'; ctx.fillRect(x - 6 + Math.random() * 10, y - 10 + Math.random() * 10, 2, 2); }
    }
  }
  raf = requestAnimationFrame(draw);

  // ----- taps on the scene -----
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top + scroller.scrollTop;
    if (vein) {
      const ty = yLayer(vein.layer) + 55;
      if (Math.hypot(x - vein.x * W, y - ty) < 34) {
        const r = D.tapVein(meta);
        floats.push({ x, y, text: `+${f(r.gold)}`, col: '#ffd34d', t: 0 });
        if (r.gems) floats.push({ x, y: y + 18, text: `+${r.gems} gem`, col: '#ff8fd0', t: 0 });
        haptic(20); vein = null; save(); refresh(); return;
      }
    }
    if (y >= SURFACE_H && y < SURFACE_H + ROOMS_H) {
      ROOM_ORDER.forEach((id, k) => { const r = roomRect(k); if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) showRoom(id); });
      return;
    }
    const i = Math.floor((y - SURFACE_H - ROOMS_H) / LAYER_H);
    if (i >= 0 && i < meta.depth) showShaft(i);
    else if (i === meta.depth) { tab = 'hold'; drawTabs(); renderBody(); }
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
  let tab = store.get('dv:tab', 'hold');
  let qty = 1;
  const TABS = [['hold', 'Hold'], ['dwarves', 'Dwarves'], ['runes', 'Runes'], ['relics', 'Relics'], ['ledger', 'Ledger']];
  function drawTabs() {
    tabsEl.replaceChildren(...TABS.map(([id, l]) => h('button', { 'aria-pressed': String(tab === id), onclick: () => { tab = id; store.set('dv:tab', id); drawTabs(); renderBody(); } }, l)));
  }
  const btnBuy = (label, can, on, sub) => h('button', { class: 'btn dv-buy' + (can ? '' : ' off'), disabled: !can, onclick: on }, label, sub ? h('small', {}, sub) : null);
  const costText = (gold, bc) => `${f(gold)} gold${bc ? ` + ${f(bc.bars)} ${D.layer(bc.metal).metal}` : ''}`;

  function renderBody() {
    const scrollY = body.scrollTop;
    if (tab === 'hold') body.replaceChildren(holdTab());
    else if (tab === 'dwarves') body.replaceChildren(dwarvesTab());
    else if (tab === 'runes') body.replaceChildren(runesTab());
    else if (tab === 'relics') body.replaceChildren(relicsTab());
    else body.replaceChildren(ledgerTab());
    body.scrollTop = scrollY;
  }
  function holdTab() {
    const r = D.rates(meta);
    const safe = r.defense >= r.threat * 1.4 ? 'Safe' : r.defense >= r.threat ? 'Holding' : 'At risk';
    const out = [h('div', { class: 'dv-stats' },
      stat('Gold', `${f(r.gold)}/s`), stat('Spirits', `${Math.round(r.morale * 100)}%`, r.morale < 1.2 ? 'warn' : ''),
      stat('Defense', safe, safe === 'At risk' ? 'warn' : ''), stat('Storerooms', `${+D.capHours(meta).toFixed(1)} h`))];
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
          btnBuy('Dig', cd.ok, () => { if (D.startDig(meta)) { haptic(25); toast(`Digging toward ${L.name}`); save(); refresh(); } }))));
    }
    // shafts
    out.push(h('div', { class: 'dv-head' }, h('span', {}, 'Mine shafts'),
      h('div', { class: 'seg dv-qty' }, ...[[1, '×1'], [10, '×10'], ['max', 'Max']].map(([v, l]) => h('button', { 'aria-pressed': String(qty === v), onclick: () => { qty = v; renderBody(); } }, l)))));
    for (let i = meta.depth - 1; i >= 0; i--) {
      const L = D.layer(i);
      const b = D.shaftBulk(meta, i, qty);
      const n = qty === 'max' ? Math.max(1, b.n) : b.n;
      const cost = qty === 'max' && !b.n ? D.shaftCost(i, meta.shafts[i]) : b.cost;
      out.push(h('div', { class: 'dv-item', style: { '--m': L.color } },
        h('div', { class: 'lbl' }, h('b', {}, L.name), h('span', { class: 'dv-lv' }, `Lv ${meta.shafts[i]}`),
          h('small', {}, `${f(r.ore[i] * D.layerValue(i) * r.goldMult)} gold/s · ${L.metal}${D.milestone(meta.shafts[i] + n) > D.milestone(meta.shafts[i]) ? ' · ×2 at next milestone!' : ''}`)),
        btnBuy(`${f(cost)}`, meta.gold >= cost && n > 0, () => { if (D.upgradeShaft(meta, i, n)) { haptic(8); save(); refresh(); } }, n > 1 ? `×${n}` : null)));
    }
    // rooms
    out.push(h('div', { class: 'dv-head' }, h('span', {}, 'Rooms')));
    for (const room of D.ROOMS) {
      const c = D.canUpgradeRoom(meta, room.id);
      const unlocked = D.roomUnlocked(meta, room.id);
      out.push(h('div', { class: 'dv-item' + (unlocked ? '' : ' locked') },
        h('div', { class: 'lbl' }, h('b', {}, room.name), h('span', { class: 'dv-lv' }, `Lv ${meta.rooms[room.id]}`), h('small', {}, unlocked ? roomEffect(room.id, r) : c.why)),
        unlocked ? (c.why && !c.ok && c.bc && c.bc.metal >= meta.depth ? h('small', { class: 'dv-need' }, c.why)
          : btnBuy(f(c.gold), c.ok, () => { if (D.upgradeRoom(meta, room.id)) { haptic(10); save(); refresh(); } }, c.bc ? `+${f(c.bc.bars)} ${D.layer(c.bc.metal).metal}` : null)) : null));
    }
    // new hold
    if (meta.depth >= D.PRESTIGE_DEPTH) {
      out.push(h('div', { class: 'dv-card hold' }, h('b', {}, 'Found a new hold'),
        h('small', {}, `Take the whole clan to a new mountain and start the hold anew. Renown +${D.renownGain(meta)} (now ${meta.renown}): every point gives +10% output and digs a little faster. Runes, relics and your dwarves come with you.`),
        h('div', { class: 'dv-row' }, h('span', {}), btnBuy('Choose a mountain', true, showPrestige))));
    } else out.push(h('p', { class: 'hint' }, `Reach ${D.layer(D.PRESTIGE_DEPTH - 1).name} to found new holds and earn renown.`));
    return h('div', {}, ...out);
  }
  const stat = (l, v, cls = '') => h('div', { class: 'dv-stat ' + cls }, h('small', {}, l), h('b', {}, v));
  function roomEffect(id, r) {
    const L = meta.rooms[id];
    switch (id) {
      case 'smelter': return L ? `Smelts ${f(r.smeltCap)} ore/s into bars (${Math.round(r.share * 100)}% of ore)` : 'Build it to start making bars';
      case 'brewery': return `Ale ${f(r.aleSupply)} for ${r.aleNeed} dwarves · spirits ${Math.round(r.morale * 100)}%`;
      case 'storeroom': return `The hold keeps working ${+D.capHours(meta).toFixed(1)} h while you’re away`;
      case 'halls': return `${meta.dwarves.length} of ${D.maxDwarves(meta)} beds filled`;
      case 'forge': return `Fine goods: ×${r.goldMult.toFixed(2)} gold from ore`;
      case 'guard': return `Defense ${f(r.defense)} against raids of about ${f(r.threat)}`;
      case 'runehall': return L ? `Rune carving ${10 * L}% faster` : 'Build it to carve runes';
    }
    return '';
  }
  function dwarvesTab() {
    const r = D.rates(meta);
    let role = store.get('dv:hireRole', 'miner');
    const can = meta.dwarves.length < D.maxDwarves(meta);
    const cost = D.recruitCost(meta);
    const roleSel = h('select', { class: 'dv-select', onchange: (e) => { role = e.target.value; store.set('dv:hireRole', role); } }, ...D.ROLES.map((x) => h('option', { value: x.id, selected: x.id === role }, x.name)));
    const out = [h('div', { class: 'dv-card' },
      h('b', {}, `The clan · ${meta.dwarves.length}/${D.maxDwarves(meta)} beds`),
      h('small', {}, `Miners ${r.miners.toFixed(1)} · Smiths ${r.smiths.toFixed(1)} · Guards ${r.guards.toFixed(1)} · Prospectors ${r.prospectors.toFixed(1)} (strength, counting levels)`),
      h('div', { class: 'dv-row' }, roleSel, btnBuy(can ? `Hire · ${f(cost)}` : 'No beds', can && meta.gold >= cost, () => { const d = D.hire(meta, role); if (d) { toast(`${d.name} joins the clan!`, 2000); haptic(20); save(); refresh(); } })),
      !can ? h('small', {}, 'Upgrade the Halls for more beds.') : null)];
    for (const d of meta.dwarves.slice().sort((a, b) => b.xp - a.xp)) {
      const L = D.dwarfLevel(d);
      const p = (d.xp - D.xpFor(L)) / (D.xpFor(L + 1) - D.xpFor(L));
      const sel = h('select', { class: 'dv-select', onchange: (e) => { D.setRole(meta, d.id, e.target.value); save(); refresh(); } }, ...D.ROLES.map((x) => h('option', { value: x.id, selected: x.id === d.role }, x.name)));
      out.push(h('div', { class: 'dv-dwarf' }, portrait(d),
        h('div', { class: 'lbl' }, h('b', {}, d.name), h('small', {}, `Lv ${L} · ${D.TRAITS[d.trait].name}: ${D.TRAITS[d.trait].desc}`),
          h('div', { class: 'dv-bar thin' }, h('i', { style: { width: (p * 100).toFixed(1) + '%' } }))), sel));
    }
    out.push(h('p', { class: 'hint' }, 'Dwarves gain experience all the time, even while you’re away. Each level makes them 8% better at their work.'));
    return h('div', {}, ...out);
  }
  function portrait(d) {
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
      h('p', { class: 'hint' }, `Hold #${meta.holdNo} beneath ${D.MOUNTAIN[meta.mountain].name} · renown ${meta.renown} · deepest ever: ${D.layer(meta.stats.deepest - 1).name} · raids won ${meta.stats.raidsWon}, lost ${meta.stats.raidsLost}`));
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
      h('div', { class: 'big-result' }, unlocked ? roomEffect(id, r) : c.why, h('b', {}, `Lv ${meta.rooms[id]}`)),
      unlocked ? h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, disabled: !c.ok, onclick: () => { if (D.upgradeRoom(meta, id)) { haptic(10); save(); refresh(); close(); showRoom(id); } } },
        c.why && c.bc && c.bc.metal >= meta.depth ? c.why : `Upgrade · ${costText(c.gold, c.bc)}`)) : null));
  }
  function showAway() {
    const p = meta.pending;
    if (!p) return;
    const kids = [h('p', { class: 'hint' }, `You were away ${D.fmtDur(p.away)}.${p.away > p.secs + 60 ? ` The storerooms filled after ${D.fmtDur(p.secs)}: build them up so the clan can keep working longer.` : ''}`),
      h('div', { class: 'big-result' }, 'Mined and sold', h('b', {}, `${f(p.gold)} gold`))];
    const bars = p.bars.map((b, i) => [b, i]).filter(([b]) => b >= 1);
    const line = (a, b) => h('div', { class: 'dv-ledger-line' }, h('span', {}, a), h('b', {}, b));
    const list = [];
    for (const [b, i] of bars) list.push(line(`${D.LAYERS[i].metal} bars`, f(b)));
    if (p.gems >= 1) list.push(line('Gems', f(p.gems)));
    const won = p.raids.filter((x) => x.win), lost = p.raids.filter((x) => !x.win);
    if (won.length) list.push(line(`Raids driven off (${[...new Set(won.map((x) => x.foe))].join(', ')})`, `${won.length}`));
    if (lost.length) list.push(line(`Raids that got through (${[...new Set(lost.map((x) => x.foe))].join(', ')})`, `−${f(lost.reduce((a, x) => a + x.lost, 0))} gold`));
    for (const id of p.relics) { const rel = D.RELICS.find((x) => x.id === id); list.push(line(`Relic found: ${rel.name}`, D.RELIC_TEXT[rel.stat](rel.v))); }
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
      h('p', { class: 'hint' }, `${D.layer(n.layer).metal} veins glitter in the dark. A new shaft is open.`),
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
            h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, onclick: () => { c2(); D.foundHold(meta, m.id); veinCache.clear(); save(); fit(); refresh(); scroller.scrollTop = 0; toast(`A new hold beneath ${m.name}!`, 2600); } }, 'Set out'))));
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
    toast('The war horn sounds! A double shift of work pours in.', 2400);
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
      const li = Math.max(0, meta.depth - 1 - Math.floor(Math.random() * Math.min(2, meta.depth)));
      const kind = /spider/i.test(res.foe) ? 'spider' : /crawler|worm/i.test(res.foe) ? 'crawler' : 'humanoid';
      const col = /goblin/i.test(res.foe) ? '#6abf4b' : /kobold/i.test(res.foe) ? '#c0703c' : /troll/i.test(res.foe) ? '#7f8c6d' : /drake|ember|ash/i.test(res.foe) ? '#ff5a2b' : '#9b8bd6';
      foes.push({ layer: li, t: 0, win: res.win, kind, col });
      setTimeout(() => toast(res.win ? `${res.foe} attacked and were driven off! +${f(res.gold)} gold` : `${res.foe} broke through and stole ${f(res.lost)} gold!`, 3000), 2200);
    }
    if (!vein && performance.now() > nextVeinAt) { vein = { layer: Math.floor(Math.random() * meta.depth), x: 0.2 + Math.random() * 0.6, t: 0 }; nextVeinAt = performance.now() + (120 + Math.random() * 180) * 1000; }
    renderRes(); renderHorn();
    if ((bodyT += dt) >= 2) { bodyT = 0; if (!document.querySelector('.dv-body select:focus')) renderBody(); }
    if ((saveT += dt) >= 5) { saveT = 0; store.set(KEY, meta); }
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
  if (fresh) {
    save();
    sheet('Welcome to Deepdelve', h('div', {},
      h('p', { class: 'hint' }, `${meta.dwarves[0].name} has struck the first copper vein beneath Greyhorn. Upgrade the shaft, build a smelter and dig deeper. The hold keeps working while you’re away.`),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, onclick: () => document.querySelector('.scrim')?.click() }, 'To work!'))));
  } else if (meta.pending) showAway();
  else showNews();

  return () => {
    destroyed = true; save();
    cancelAnimationFrame(raf); clearInterval(iv); ro.disconnect();
    document.removeEventListener('visibilitychange', onVis);
  };
}
