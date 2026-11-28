// Starlane Barons: UI, board art and turn flow.
import { h, icon, iconBtn, store, sheet, toast, haptic } from './core.js';
import * as B from './barons-engine.js';

const KEY = 'sb:game';
const STATS = 'sb:stats';
const fmt = (n) => Math.round(n).toLocaleString();
const cr = (n) => `${n < 0 ? '−' : ''}${fmt(Math.abs(n))} cr`;
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
const eraName = (g) => `Era ${ROMAN[B.eraOf(g)] || B.eraOf(g) + 1}`;

export function mount(view, params, ui) {
  return params[0] === 'play' ? mountGame(view, ui) : mountLobby(view, ui);
}

// =====================================================================
// Art: planets, stations, ships (procedural, cached as small canvases)
// =====================================================================
function seeded(n) {
  let a = (n * 2654435761) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const LOOKS = {
  desert: { a: ['#ffd27a', '#ff9f43', '#e0662b'], glow: '#ffb35c' },
  ice:    { a: ['#ffffff', '#bfefff', '#5fb8f0'], glow: '#9fe3ff' },
  ocean:  { a: ['#3ad1ff', '#1a7fe0', '#2ee6a6'], glow: '#5ff0d0' },
  lava:   { a: ['#ff8a3d', '#ff3d5e', '#3a0c25'], glow: '#ff5470' },
  ring:   { a: ['#e9c8ff', '#b77bff', '#6a3fd6'], glow: '#c99bff' },
  city:   { a: ['#fff1a8', '#ffd23f', '#d98a1a'], glow: '#ffe066' },
};
const spriteCache = new Map();
function planetSprite(i, px = 96) {
  const key = i + ':' + px;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const b = B.BOARD[i];
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const x = c.getContext('2d');
  const R = px * 0.34, cx = px / 2, cy = px / 2;
  const rand = seeded(i + 7);
  const look = b.type === 'planet' ? B.SYS[b.sys].look : null;
  const L = LOOKS[look] || LOOKS.ice;
  // atmosphere glow
  const gl = x.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 1.45);
  gl.addColorStop(0, L.glow + 'aa'); gl.addColorStop(1, L.glow + '00');
  x.fillStyle = gl; x.fillRect(0, 0, px, px);
  if (look === 'ring') { // back half of the ring
    x.save(); x.translate(cx, cy); x.rotate(-0.35); x.scale(1, 0.32);
    x.beginPath(); x.arc(0, 0, R * 1.55, Math.PI, Math.PI * 2); x.lineWidth = R * 0.22; x.strokeStyle = '#f3dcff'; x.globalAlpha = 0.85; x.stroke(); x.restore(); x.globalAlpha = 1;
  }
  x.save();
  x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.clip();
  const base = x.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  base.addColorStop(0, L.a[0]); base.addColorStop(0.5, L.a[1]); base.addColorStop(1, L.a[2]);
  x.fillStyle = base; x.fillRect(0, 0, px, px);
  if (look === 'desert') {
    for (let k = 0; k < 7; k++) { x.fillStyle = k % 2 ? '#ffe2a0' : '#c9541f'; x.globalAlpha = 0.28 + rand() * 0.2; x.beginPath(); x.ellipse(cx, cy - R + (k + 0.5) * (2 * R / 7) + (rand() - 0.5) * 4, R * 1.3, R * (0.06 + rand() * 0.06), (rand() - 0.5) * 0.3, 0, Math.PI * 2); x.fill(); }
  } else if (look === 'ice') {
    x.strokeStyle = '#3a9ad8'; x.lineWidth = px * 0.012; x.globalAlpha = 0.55;
    for (let k = 0; k < 9; k++) { x.beginPath(); let px0 = cx + (rand() - 0.5) * 2 * R, py0 = cy + (rand() - 0.5) * 2 * R; x.moveTo(px0, py0); for (let s = 0; s < 4; s++) { px0 += (rand() - 0.5) * R * 0.6; py0 += (rand() - 0.5) * R * 0.6; x.lineTo(px0, py0); } x.stroke(); }
    x.fillStyle = '#ffffff'; x.globalAlpha = 0.7; x.beginPath(); x.ellipse(cx, cy - R * 0.92, R * 0.7, R * 0.25, 0, 0, Math.PI * 2); x.fill();
  } else if (look === 'ocean') {
    x.fillStyle = '#35d67a';
    for (let k = 0; k < 6; k++) { x.globalAlpha = 0.85; x.beginPath(); const bx = cx + (rand() - 0.5) * 1.6 * R, by = cy + (rand() - 0.5) * 1.6 * R; for (let s = 0; s < 7; s++) { const a = (s / 7) * Math.PI * 2, rr = R * (0.12 + rand() * 0.2); s ? x.lineTo(bx + Math.cos(a) * rr, by + Math.sin(a) * rr) : x.moveTo(bx + Math.cos(a) * rr, by + Math.sin(a) * rr); } x.closePath(); x.fill(); }
    x.fillStyle = '#ffffff';
    for (let k = 0; k < 6; k++) { x.globalAlpha = 0.45; x.beginPath(); x.ellipse(cx + (rand() - 0.5) * 1.8 * R, cy + (rand() - 0.5) * 1.8 * R, R * (0.3 + rand() * 0.3), R * 0.07, rand() - 0.5, 0, Math.PI * 2); x.fill(); }
  } else if (look === 'lava') {
    x.fillStyle = '#2a0a1c'; x.globalAlpha = 0.6; x.fillRect(0, 0, px, px);
    x.strokeStyle = '#ffb03a'; x.lineWidth = px * 0.018; x.globalAlpha = 0.95; x.shadowColor = '#ff6a2b'; x.shadowBlur = px * 0.06;
    for (let k = 0; k < 8; k++) { x.beginPath(); let px0 = cx + (rand() - 0.5) * 2 * R, py0 = cy + (rand() - 0.5) * 2 * R; x.moveTo(px0, py0); for (let s = 0; s < 3; s++) { px0 += (rand() - 0.5) * R * 0.7; py0 += (rand() - 0.5) * R * 0.7; x.lineTo(px0, py0); } x.stroke(); }
    x.shadowBlur = 0;
  } else if (look === 'ring') {
    for (let k = 0; k < 5; k++) { x.fillStyle = k % 2 ? '#d7b4ff' : '#5a2fb8'; x.globalAlpha = 0.3; x.fillRect(0, cy - R + k * (2 * R / 5) + rand() * 4, px, R * 0.12); }
  } else if (look === 'city') {
    x.fillStyle = '#3b2a0c'; x.globalAlpha = 0.45; x.fillRect(0, 0, px, px);
    x.fillStyle = '#fff6c4'; x.globalAlpha = 1; x.shadowColor = '#ffd23f'; x.shadowBlur = px * 0.03;
    for (let k = 0; k < 90; k++) { const a = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * R; x.fillRect(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, px * 0.016, px * 0.016); }
    x.shadowBlur = 0;
  }
  // light and shadow
  x.globalAlpha = 1;
  const sh = x.createRadialGradient(cx - R * 0.45, cy - R * 0.5, R * 0.1, cx, cy, R * 1.15);
  sh.addColorStop(0, 'rgba(255,255,255,.45)'); sh.addColorStop(0.45, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(10,0,30,.65)');
  x.fillStyle = sh; x.fillRect(0, 0, px, px);
  x.restore();
  if (look === 'ring') { // front half of the ring
    x.save(); x.translate(cx, cy); x.rotate(-0.35); x.scale(1, 0.32);
    x.beginPath(); x.arc(0, 0, R * 1.55, 0, Math.PI); x.lineWidth = R * 0.22; x.strokeStyle = '#f3dcff'; x.globalAlpha = 0.95; x.stroke(); x.restore(); x.globalAlpha = 1;
  }
  spriteCache.set(key, c);
  return c;
}
// non-planet spaces
function iconSprite(i, px = 96) {
  const key = 'i' + i + ':' + px;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const b = B.BOARD[i];
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const x = c.getContext('2d');
  const cx = px / 2, cy = px / 2, R = px * 0.34;
  const glow = (col, r = R * 1.4) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col + 'cc'); g.addColorStop(1, col + '00'); x.fillStyle = g; x.fillRect(0, 0, px, px); };
  x.lineCap = 'round'; x.lineJoin = 'round';
  if (b.type === 'relay') {
    glow('#5ce1ff');
    x.strokeStyle = '#e6fbff'; x.lineWidth = px * 0.05;
    x.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; x[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * R * 0.9, cy + Math.sin(a) * R * 0.9); } x.closePath(); x.stroke();
    x.lineWidth = px * 0.03; x.strokeStyle = '#7fe8ff';
    for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; x.beginPath(); x.moveTo(cx - Math.cos(a) * R * 0.85, cy - Math.sin(a) * R * 0.85); x.lineTo(cx + Math.cos(a) * R * 0.85, cy + Math.sin(a) * R * 0.85); x.stroke(); }
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(cx, cy, R * 0.25, 0, Math.PI * 2); x.fill();
  } else if (b.type === 'signal') {
    glow('#ff6ad5');
    x.strokeStyle = '#ffe0f6'; x.lineWidth = px * 0.05;
    for (let k = 1; k <= 3; k++) { x.globalAlpha = 1 - k * 0.2; x.beginPath(); x.arc(cx - R * 0.35, cy + R * 0.35, R * 0.32 * k, -Math.PI / 2, 0); x.stroke(); }
    x.globalAlpha = 1; x.fillStyle = '#ffffff'; x.beginPath(); x.arc(cx - R * 0.35, cy + R * 0.35, R * 0.16, 0, Math.PI * 2); x.fill();
  } else if (b.type === 'anomaly') {
    glow('#9b5cff');
    for (let k = 0; k < 3; k++) {
      x.strokeStyle = ['#ffffff', '#ff6ad5', '#5ce1ff'][k]; x.lineWidth = px * 0.04; x.beginPath();
      for (let t = 0; t <= 1; t += 0.04) { const a = t * Math.PI * 3.2 + k * 2.1, rr = R * (1 - t) * 0.95; x[t ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
      x.stroke();
    }
  } else if (b.type === 'tax') {
    glow('#ff3d5e');
    x.fillStyle = '#ff4d6d'; x.strokeStyle = '#ffe1e6'; x.lineWidth = px * 0.04;
    x.beginPath(); x.moveTo(cx, cy - R); x.lineTo(cx + R, cy); x.lineTo(cx, cy + R); x.lineTo(cx - R, cy); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#fff'; x.font = `900 ${px * 0.38}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('¢', cx, cy + px * 0.02);
  } else if (b.type === 'gate') {
    glow('#3de0ff', R * 1.5);
    const g2 = x.createRadialGradient(cx, cy, 0, cx, cy, R);
    g2.addColorStop(0, '#ffffff'); g2.addColorStop(0.35, '#7fe8ff'); g2.addColorStop(0.75, '#3a5cff'); g2.addColorStop(1, '#1b1060');
    x.fillStyle = g2; x.beginPath(); x.arc(cx, cy, R * 0.85, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#d8f8ff'; x.lineWidth = px * 0.07; x.beginPath(); x.arc(cx, cy, R * 0.95, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#ffd23f'; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; x.beginPath(); x.arc(cx + Math.cos(a) * R * 0.95, cy + Math.sin(a) * R * 0.95, px * 0.035, 0, Math.PI * 2); x.fill(); }
  } else if (b.type === 'storm') {
    glow('#8a5cff', R * 1.5);
    x.fillStyle = '#5b3fa8'; for (const [dx, dy, r] of [[-0.35, 0, 0.45], [0.2, -0.15, 0.55], [0.45, 0.15, 0.4], [-0.05, 0.2, 0.5]]) { x.beginPath(); x.arc(cx + dx * R, cy + dy * R, r * R, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = '#ffe14d'; x.shadowColor = '#fff0a0'; x.shadowBlur = px * 0.08;
    x.beginPath(); x.moveTo(cx + R * 0.05, cy - R * 0.3); x.lineTo(cx - R * 0.3, cy + R * 0.25); x.lineTo(cx, cy + R * 0.25); x.lineTo(cx - R * 0.15, cy + R * 0.85); x.lineTo(cx + R * 0.35, cy + R * 0.05); x.lineTo(cx + R * 0.05, cy + R * 0.05); x.closePath(); x.fill();
    x.shadowBlur = 0;
  } else if (b.type === 'salvage') {
    glow('#ff9f43', R * 1.4);
    x.fillStyle = '#8b93a7'; x.strokeStyle = '#3a3f55'; x.lineWidth = px * 0.02;
    const parts = [[-0.5, -0.2, 0.55, 0.22, -0.4], [0.15, 0.25, 0.5, 0.18, 0.5], [0.35, -0.45, 0.3, 0.14, 1.2]];
    for (const [dx, dy, w, hh, rot] of parts) { x.save(); x.translate(cx + dx * R, cy + dy * R); x.rotate(rot); x.fillRect(-w * R, -hh * R, 2 * w * R, 2 * hh * R); x.strokeRect(-w * R, -hh * R, 2 * w * R, 2 * hh * R); x.restore(); }
    x.fillStyle = '#ffb35c'; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(cx + (Math.random() - 0.5) * R, cy + (Math.random() - 0.5) * R, px * 0.025, 0, Math.PI * 2); x.fill(); }
  } else if (b.type === 'lane') {
    glow('#5ce1ff', R * 1.5);
    x.strokeStyle = '#ffffff';
    for (let k = 0; k < 7; k++) { const yy = cy + (k - 3) * R * 0.25, len = R * (0.6 + ((k * 37) % 10) / 12); x.globalAlpha = 0.5 + ((k * 13) % 5) / 10; x.lineWidth = px * 0.03; x.beginPath(); x.moveTo(cx - len, yy); x.lineTo(cx + len * 0.6, yy); x.stroke(); }
    x.globalAlpha = 1; x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(cx + R, cy); x.lineTo(cx + R * 0.45, cy - R * 0.4); x.lineTo(cx + R * 0.45, cy + R * 0.4); x.closePath(); x.fill();
  }
  spriteCache.set(key, c);
  return c;
}
const spaceSprite = (i, px) => (B.BOARD[i].type === 'planet' ? planetSprite(i, px) : iconSprite(i, px));

// Ships: nose points along +x, length ~2 units, drawn with the faction colour
function shipPath(x, kind) {
  x.beginPath();
  if (kind === 'wedge') { x.moveTo(1.1, 0); x.lineTo(-0.9, -0.62); x.lineTo(-0.7, 0); x.lineTo(-0.9, 0.62); x.closePath(); }
  else if (kind === 'cathedral') { x.moveTo(1.15, 0); x.lineTo(0.55, -0.22); x.lineTo(0.3, -0.5); x.lineTo(0.1, -0.24); x.lineTo(-0.3, -0.62); x.lineTo(-0.45, -0.26); x.lineTo(-1, -0.3); x.lineTo(-1, 0.3); x.lineTo(-0.45, 0.26); x.lineTo(-0.3, 0.62); x.lineTo(0.1, 0.24); x.lineTo(0.3, 0.5); x.lineTo(0.55, 0.22); x.closePath(); }
  else if (kind === 'frigate') { x.moveTo(1.1, -0.12); x.lineTo(0.2, -0.18); x.lineTo(-0.2, -0.5); x.lineTo(-1, -0.4); x.lineTo(-0.8, 0); x.lineTo(-1, 0.4); x.lineTo(-0.2, 0.5); x.lineTo(0.2, 0.18); x.lineTo(1.1, 0.12); x.closePath(); }
  else if (kind === 'hammer') { x.moveTo(0.75, -0.6); x.lineTo(1.05, -0.6); x.lineTo(1.05, 0.6); x.lineTo(0.75, 0.6); x.lineTo(0.6, 0.18); x.lineTo(-1, 0.3); x.lineTo(-1, -0.3); x.lineTo(0.6, -0.18); x.closePath(); }
  else { x.moveTo(1, 0); x.quadraticCurveTo(0.1, -0.2, -0.9, -0.75); x.quadraticCurveTo(-0.3, -0.1, -0.6, 0); x.quadraticCurveTo(-0.3, 0.1, -0.9, 0.75); x.quadraticCurveTo(0.1, 0.2, 1, 0); x.closePath(); }
}
function drawShip(x, kind, color, size, t, glowAmt = 1) {
  x.save();
  x.scale(size, size);
  // engine glow
  const fl = 0.75 + 0.25 * Math.sin(t * 22);
  const eg = x.createRadialGradient(-1.05, 0, 0, -1.05, 0, 0.75 * fl);
  eg.addColorStop(0, 'rgba(255,255,255,' + 0.95 * glowAmt + ')'); eg.addColorStop(0.35, color); eg.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = eg; x.beginPath(); x.arc(-1.05, 0, 0.75 * fl, 0, Math.PI * 2); x.fill();
  shipPath(x, kind);
  const body = x.createLinearGradient(0, -0.6, 0, 0.6);
  body.addColorStop(0, '#ffffff'); body.addColorStop(0.45, color); body.addColorStop(1, shade(color, -0.45));
  x.fillStyle = body; x.fill();
  x.lineWidth = 0.08; x.strokeStyle = 'rgba(20,10,40,.7)'; x.stroke();
  x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.arc(0.15, 0, 0.12, 0, Math.PI * 2); x.fill();
  x.restore();
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
  const t = f < 0 ? 0 : 255, p = Math.abs(f);
  r = Math.round((t - r) * p + r); gg = Math.round((t - gg) * p + gg); b = Math.round((t - b) * p + b);
  return `rgb(${r},${gg},${b})`;
}
function shipCanvas(faction, px = 40) {
  const f = B.FACTION[faction];
  const c = document.createElement('canvas');
  c.width = c.height = px * 2;
  c.style.width = c.style.height = px + 'px';
  const x = c.getContext('2d');
  x.translate(px, px); x.rotate(-Math.PI / 4);
  drawShip(x, f.ship, f.color, px * 0.62, 0.3);
  return c;
}
// small inline SVG for the home card
export const BARONS_ART = '<svg viewBox="0 0 40 40"><circle cx="17" cy="21" r="10" fill="#fff" opacity=".95"/><ellipse cx="17" cy="21" rx="16" ry="4.5" fill="none" stroke="#fff" stroke-width="2" opacity=".7" transform="rotate(-18 17 21)"/><path d="M38 6 L28 9.5 L30.5 11 L28 12.5 Z" fill="#fff"/><circle cx="7" cy="7" r="1.2" fill="#fff"/><circle cx="33" cy="33" r="1" fill="#fff" opacity=".8"/><circle cx="35" cy="22" r=".9" fill="#fff" opacity=".7"/></svg>';

// =====================================================================
// Lobby
// =====================================================================
function mountLobby(view, ui) {
  ui.setTitle(h('span', {}, 'Starlane Barons'));
  ui.setActions([iconBtn('help', 'How to play', showHelp)]);
  const saved = store.get(KEY);
  const stats = store.get(STATS, { played: 0, won: 0 });
  const prefs = store.get('sb:setup', { rivals: 3, mode: 'quick', difficulty: 'normal', faction: 'solar' });
  const wrap = h('div', { class: 'sb-lobby' });
  wrap.append(h('div', { class: 'sb-hero' },
    h('div', { class: 'sb-hero-art', html: heroSvg() }),
    h('h2', {}, 'Starlane Barons'),
    h('p', {}, 'Claim planets, build citadels and bankrupt rival barons across the galaxy.')));
  if (saved && !saved.over) {
    const you = saved.players[0];
    wrap.append(h('section', { class: 'game-card sb-card' },
      h('h2', {}, 'Game in progress'),
      h('div', { class: 'sub' }, `Round ${saved.round} · ${saved.mode === 'quick' ? 'Quick' : 'Classic'} · You: ${cr(you.cash)} cash, ${cr(B.netWorth(saved, 0))} net worth`),
      h('div', { class: 'card-actions' }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--space)' }, onclick: () => ui.go('#/barons/play') }, icon('play'), 'Continue'))));
  }
  const setup = { ...prefs };
  const seg = (opts, val, on) => {
    const el = h('div', { class: 'seg' });
    const draw = (v) => el.replaceChildren(...opts.map(([k, l]) => h('button', { 'aria-pressed': String(k === v), onclick: () => { on(k); draw(k); } }, l)));
    draw(val);
    return el;
  };
  const row = (label, sub, ctl) => h('div', { class: 'set-item' }, h('div', { class: 'lbl' }, label, sub ? h('small', {}, sub) : null), ctl);
  const facWrap = h('div', { class: 'sb-factions' });
  const drawFac = () => facWrap.replaceChildren(...B.FACTIONS.map((f) => {
    const b = h('button', { class: 'sb-fac' + (setup.faction === f.id ? ' on' : ''), style: { '--f': f.color }, onclick: () => { setup.faction = f.id; drawFac(); } }, shipCanvas(f.id, 34), h('span', {}, f.name));
    return b;
  }));
  drawFac();
  wrap.append(h('div', { class: 'section-label' }, 'New game'));
  wrap.append(h('div', { class: 'set-group' },
    row('Rival barons', null, seg([[1, '1'], [2, '2'], [3, '3']], setup.rivals, (v) => (setup.rivals = v))),
    row('Game length', 'Quick: first to 3,500 net worth, or richest after 20 rounds. Classic: last baron standing.', seg([['quick', 'Quick'], ['classic', 'Classic']], setup.mode, (v) => (setup.mode = v))),
    row('Rival skill', null, seg([['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], setup.difficulty, (v) => (setup.difficulty = v))),
  ));
  wrap.append(h('div', { class: 'section-label' }, 'Your faction'), facWrap);
  const start = () => {
    store.set('sb:setup', setup);
    const g = B.newGame({ rivals: setup.rivals, mode: setup.mode, difficulty: setup.difficulty, faction: setup.faction });
    store.set(KEY, g);
    ui.go('#/barons/play');
  };
  wrap.append(h('div', { class: 'row', style: { marginTop: '16px' } }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--space)' }, onclick: () => {
    if (saved && !saved.over) {
      const close = sheet('Start a new game?', h('div', {}, h('p', { class: 'hint' }, 'Your game in progress will be lost.'),
        h('div', { class: 'row' }, h('button', { class: 'btn btn-soft', onclick: () => close() }, 'Keep playing'), h('button', { class: 'btn btn-primary', style: { '--c': 'var(--space)' }, onclick: () => { close(); start(); } }, 'New game'))));
    } else start();
  } }, 'Launch')));
  if (stats.played) wrap.append(h('p', { class: 'hint', style: { marginTop: '14px' } }, `Games played ${stats.played} · won ${stats.won}${stats.bestWorth ? ` · best net worth ${cr(stats.bestWorth)}` : ''}`));
  view.append(wrap);
}
function heroSvg() {
  return `<svg viewBox="0 0 320 120" preserveAspectRatio="xMidYMid slice">
  <defs><radialGradient id="neb1" cx="25%" cy="40%" r="60%"><stop offset="0" stop-color="#ff4fd8" stop-opacity=".75"/><stop offset="1" stop-color="#ff4fd8" stop-opacity="0"/></radialGradient>
  <radialGradient id="neb2" cx="80%" cy="70%" r="55%"><stop offset="0" stop-color="#2fd6ff" stop-opacity=".7"/><stop offset="1" stop-color="#2fd6ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="pl" cx="35%" cy="35%" r="70%"><stop offset="0" stop-color="#fff1a8"/><stop offset=".5" stop-color="#ff9f43"/><stop offset="1" stop-color="#7a1f3d"/></radialGradient>
  <linearGradient id="sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#8aa0ff"/></linearGradient></defs>
  <rect width="320" height="120" fill="#140a33"/><rect width="320" height="120" fill="url(#neb1)"/><rect width="320" height="120" fill="url(#neb2)"/>
  ${Array.from({ length: 40 }, (_, k) => `<circle cx="${(k * 73) % 320}" cy="${(k * 41) % 120}" r="${(k % 3) * 0.4 + 0.5}" fill="#fff" opacity="${0.4 + (k % 5) / 10}"/>`).join('')}
  <circle cx="262" cy="48" r="30" fill="url(#pl)"/><ellipse cx="262" cy="48" rx="52" ry="11" fill="none" stroke="#ffe7b0" stroke-width="4" opacity=".8" transform="rotate(-14 262 48)"/>
  <path d="M150 36 L240 18 L232 28 L270 32 L232 36 L240 46 Z" fill="url(#sh)" transform="translate(-120 0)"/><circle cx="26" cy="32" r="6" fill="#7fe8ff" opacity=".9"/>
  <path d="M168 14 L200 9 L196 14 L200 19 Z" fill="#ffd23f" opacity=".9"/><circle cx="165" cy="14" r="2.5" fill="#ffd23f"/>
  </svg>`;
}
function showHelp() {
  sheet('How to play', h('div', { class: 'sb-help' },
    h('p', {}, h('b', {}, 'Roll three, fly two. '), 'Each turn you roll three dice and choose which two to fly by, so you can steer toward planets you want and away from rivals’ rent.'),
    h('p', {}, h('b', {}, 'Claim planets. '), 'Land on an unowned planet or relay to buy it. If you pass, it goes to auction and everyone can bid.'),
    h('p', {}, h('b', {}, 'Complete systems. '), 'Own every planet of a coloured system to double its rent and develop it: Outpost, Colony, Metropolis, then Citadel. Rent soars with each level.'),
    h('p', {}, h('b', {}, 'Annex. '), 'Hold all but one planet of a system and you can force-buy the last one for 2.5× its price, paid to its owner (once per turn).'),
    h('p', {}, h('b', {}, 'Relays. '), 'Rent doubles with every relay you own.'),
    h('p', {}, h('b', {}, 'Eras. '), `Every ${B.ERA_ROUNDS} rounds a new era begins and all rents rise by ${Math.round(B.ERA_STEP * 100)}%.`),
    h('p', {}, h('b', {}, 'Special spaces. '), 'Pass the Jump Gate for +200. Transmissions are surprise events, Anomalies let you choose a gamble, the Ion Storm costs 50 or a turn, the Salvage Field pays out, and the Hyperspace Lane lets you pay 50 to jump anywhere.'),
    h('p', {}, h('b', {}, 'Short on credits? '), 'Sell developments for half their cost, or mothball a property for half its price (it earns no rent until you restore it).'),
    h('p', {}, h('b', {}, 'Trade. '), 'Offer planets and credits to rivals. They’ll tell you if they want more. They may also pitch deals to you.'),
    h('p', {}, h('b', {}, 'Winning. '), 'Quick games end when someone reaches 3,500 net worth or after 20 rounds. Classic games go on until one baron is left.')));
}

// =====================================================================
// Game
// =====================================================================
function mountGame(view, ui) {
  let g = store.get(KEY);
  if (!g) { ui.go('#/barons', { replace: true }); return; }
  let destroyed = false;
  let speed = store.get('sb:speed', 1);
  const save = () => store.set(KEY, g);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms / speed));

  ui.setTitle(h('span', {}, 'Starlane Barons'));
  const speedBtn = h('button', { class: 'chip ks-speed', onclick: () => { speed = speed >= 4 ? 1 : speed * 2; store.set('sb:speed', speed); speedBtn.textContent = speed + '×'; } }, speed + '×');
  ui.setActions([speedBtn, iconBtn('help', 'How to play', showHelp)]);

  // ----- layout -----
  const playersBar = h('div', { class: 'sb-players' });
  const canvas = h('canvas', { class: 'sb-canvas' });
  const center = h('div', { class: 'sb-center' });
  const stage = h('div', { class: 'sb-stage' }, canvas, center);
  const diceRow = h('div', { class: 'sb-dice' });
  const actions = h('div', { class: 'sb-actions' });
  const logEl = h('div', { class: 'sb-log' });
  const controls = h('div', { class: 'sb-controls' }, diceRow, actions, logEl);
  const root = h('div', { class: 'sb' }, playersBar, stage, controls);
  view.replaceChildren(root);

  // ----- board geometry -----
  const ctx = canvas.getContext('2d');
  let S = 300, dpr = 1;
  function fit() {
    const w = stage.clientWidth, hh = stage.clientHeight;
    S = Math.max(200, Math.floor(Math.min(w, hh)));
    dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = canvas.height = Math.floor(S * dpr);
    canvas.style.width = canvas.style.height = S + 'px';
    center.style.width = Math.round(S * 0.5) + 'px';
    center.style.maxHeight = Math.round(S * 0.52) + 'px';
    center.style.setProperty('--s', S + 'px');
  }
  const ro = new ResizeObserver(fit);
  ro.observe(stage);
  fit();
  const ringR = () => S * 0.405;
  const angOf = (f) => -Math.PI / 2 + (f / B.N) * Math.PI * 2;
  const posOf = (f, r = ringR()) => [S / 2 + Math.cos(angOf(f)) * r, S / 2 + Math.sin(angOf(f)) * r];
  const sizeOf = (i) => { const t = B.BOARD[i].type; return S * (['gate', 'storm', 'salvage', 'lane'].includes(t) ? 0.052 : t === 'planet' ? 0.036 : 0.03); };

  // ----- animation state -----
  const tokens = g.players.map((p) => ({ f: p.pos, alpha: 1, scale: 1 }));
  const floats = []; // { x, y, text, col, t }
  const bursts = []; // { i, col, t }
  let highlights = []; // space indexes to pulse
  let clock = 0, raf = 0, last = performance.now();
  const stars = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.3 + 0.3, ph: Math.random() * 6 }));
  const bgShips = [
    { kind: 'cathedral', col: '#ff4d6d', y: 0.18, size: 0.075, v: 0.006, x: Math.random() },
    { kind: 'wedge', col: '#ffc23d', y: 0.84, size: 0.09, v: -0.0045, x: Math.random() },
    { kind: 'frigate', col: '#33d6ff', y: 0.5, size: 0.05, v: 0.009, x: Math.random() },
  ];
  // nebula, drawn once per size
  let nebula = null, nebulaS = 0;
  function nebulaCanvas() {
    if (nebula && nebulaS === S) return nebula;
    nebula = document.createElement('canvas'); nebulaS = S;
    nebula.width = nebula.height = Math.floor(S * dpr);
    const x = nebula.getContext('2d'); x.scale(dpr, dpr);
    const bg = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.75);
    bg.addColorStop(0, '#2a1466'); bg.addColorStop(0.6, '#140a38'); bg.addColorStop(1, '#090420');
    x.fillStyle = bg; x.fillRect(0, 0, S, S);
    for (const [cx, cy, r, col] of [[0.2, 0.25, 0.5, '#ff3fd0'], [0.85, 0.7, 0.55, '#16c8ff'], [0.7, 0.15, 0.35, '#ff9f43'], [0.15, 0.85, 0.4, '#7b5cff']]) {
      const gr = x.createRadialGradient(cx * S, cy * S, 0, cx * S, cy * S, r * S);
      gr.addColorStop(0, col + '66'); gr.addColorStop(1, col + '00');
      x.fillStyle = gr; x.fillRect(0, 0, S, S);
    }
    return nebula;
  }

  function draw() {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000); last = now; clock += dt;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(nebulaCanvas(), 0, 0, S, S);
    // stars
    for (const s of stars) { ctx.globalAlpha = 0.35 + 0.35 * Math.sin(clock * 1.7 + s.ph); ctx.fillStyle = '#fff'; ctx.fillRect(s.x * S, s.y * S, s.r, s.r); }
    ctx.globalAlpha = 1;
    // background capital ships
    for (const sh of bgShips) {
      sh.x += sh.v * dt; if (sh.x > 1.3) sh.x = -0.3; if (sh.x < -0.3) sh.x = 1.3;
      ctx.save(); ctx.translate(sh.x * S, sh.y * S); if (sh.v < 0) ctx.scale(-1, 1); ctx.globalAlpha = 0.55;
      drawShip(ctx, sh.kind, sh.col, sh.size * S, clock, 0.7);
      // hull lights
      ctx.globalAlpha = 0.8; ctx.fillStyle = '#fff6c4';
      for (let k = 0; k < 6; k++) ctx.fillRect((-0.6 + k * 0.22) * sh.size * S, (k % 2 ? 0.08 : -0.1) * sh.size * S, 1.2, 1.2);
      ctx.restore();
    }
    // central star
    const cs = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.3);
    cs.addColorStop(0, 'rgba(255,240,200,.55)'); cs.addColorStop(0.3, 'rgba(255,140,220,.22)'); cs.addColorStop(1, 'rgba(120,80,255,0)');
    ctx.fillStyle = cs; ctx.beginPath(); ctx.arc(S / 2, S / 2, S * 0.3, 0, Math.PI * 2); ctx.fill();
    // orbit ring
    const R = ringR();
    ctx.strokeStyle = 'rgba(180,200,255,.25)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 5]);
    ctx.beginPath(); ctx.arc(S / 2, S / 2, R, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    // system arcs
    const step = (Math.PI * 2) / B.N;
    for (let i = 0; i < B.N; i++) {
      const b = B.BOARD[i];
      if (b.type !== 'planet') continue;
      ctx.strokeStyle = B.SYS[b.sys].color; ctx.globalAlpha = 0.85; ctx.lineWidth = S * 0.012; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(S / 2, S / 2, R + S * 0.05, angOf(i) - step * 0.38, angOf(i) + step * 0.38); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // spaces
    for (let i = 0; i < B.N; i++) {
      const [x, y] = posOf(i);
      const r = sizeOf(i);
      const o = g.owner[i];
      const hl = highlights.includes(i);
      if (hl) {
        const p = 0.5 + 0.5 * Math.sin(clock * 6);
        ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.5 + 0.5 * p; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(x, y, r * (1.5 + 0.2 * p), 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
      }
      if (o >= 0) {
        ctx.fillStyle = B.FACTION[g.players[o].faction].color; ctx.globalAlpha = g.mothballed[i] ? 0.25 : 0.4;
        ctx.beginPath(); ctx.arc(x, y, r * 1.35, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
      }
      const spr = spaceSprite(i, 96);
      ctx.globalAlpha = g.mothballed[i] ? 0.4 : 1;
      const bob = B.BOARD[i].type === 'planet' ? 0 : Math.sin(clock * 2 + i) * 0.04 * r;
      ctx.drawImage(spr, x - r * 1.45, y - r * 1.45 + bob, r * 2.9, r * 2.9);
      ctx.globalAlpha = 1;
      if (o >= 0) {
        const col = B.FACTION[g.players[o].faction].color;
        ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, S * 0.006);
        if (g.mothballed[i]) ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.arc(x, y, r * 1.12, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        // development pips inside the ring
        const L = g.level[i];
        for (let k = 0; k < L; k++) {
          const [px, py] = posOf(i + (k - (L - 1) / 2) * 0.22, R - r - S * 0.026);
          ctx.fillStyle = k === 3 ? '#ffffff' : col; ctx.strokeStyle = '#1a0d3d'; ctx.lineWidth = 1;
          ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI / 4); const q = S * (k === 3 ? 0.011 : 0.008); ctx.fillRect(-q, -q, 2 * q, 2 * q); ctx.strokeRect(-q, -q, 2 * q, 2 * q); ctx.restore();
        }
      }
    }
    // bursts
    for (let k = bursts.length - 1; k >= 0; k--) {
      const b = bursts[k]; b.t += dt;
      if (b.t > 0.8) { bursts.splice(k, 1); continue; }
      const [x, y] = posOf(b.i);
      ctx.strokeStyle = b.col; ctx.globalAlpha = 1 - b.t / 0.8; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, sizeOf(b.i) * (1.2 + b.t * 3), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // ships
    const groups = new Map();
    g.players.forEach((p, pid) => { if (p.out) return; const key = Math.round(tokens[pid].f * 4); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(pid); });
    g.players.forEach((p, pid) => {
      if (p.out) return;
      const tk = tokens[pid];
      const grp = groups.get(Math.round(tk.f * 4));
      const k = grp.indexOf(pid), n = grp.length;
      const f = tk.f + (k - (n - 1) / 2) * 0.32;
      const [x, y] = posOf(f, R + S * 0.083);
      const a = angOf(f) + Math.PI / 2;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = tk.alpha;
      const fac = B.FACTION[p.faction];
      if (pid === g.turn && !g.over) { ctx.fillStyle = fac.color; ctx.globalAlpha = 0.25 * tk.alpha * (0.7 + 0.3 * Math.sin(clock * 5)); ctx.beginPath(); ctx.arc(0, 0, S * 0.04, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = tk.alpha; }
      drawShip(ctx, fac.ship, fac.color, S * 0.022 * tk.scale, clock + pid);
      ctx.restore();
    });
    // floating numbers
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let k = floats.length - 1; k >= 0; k--) {
      const fl = floats[k]; fl.t += dt;
      if (fl.t > 1.6) { floats.splice(k, 1); continue; }
      ctx.globalAlpha = fl.t < 1.1 ? 1 : 1 - (fl.t - 1.1) / 0.5;
      ctx.font = `800 ${Math.round(S * 0.045)}px system-ui, sans-serif`;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,5,30,.85)'; ctx.strokeText(fl.text, fl.x, fl.y - fl.t * S * 0.05);
      ctx.fillStyle = fl.col; ctx.fillText(fl.text, fl.x, fl.y - fl.t * S * 0.05);
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(draw);
  }
  raf = requestAnimationFrame(draw);
  const floatAt = (i, text, col) => { const [x, y] = posOf(i, ringR() - S * 0.09); floats.push({ x, y, text, col, t: 0 }); };
  const floatShip = (pid, text, col) => { const [x, y] = posOf(tokens[pid].f, ringR() + S * 0.02); floats.push({ x, y, text, col, t: 0 }); };

  async function animateSteps(pid, from, steps) {
    const dir = Math.sign(steps), tk = tokens[pid];
    const per = Math.max(60, 150 - Math.abs(steps) * 4);
    for (let s = 0; s < Math.abs(steps); s++) {
      const start = from + s * dir;
      const t0 = performance.now(), dur = per / speed;
      await new Promise((res) => {
        const tick = () => {
          if (destroyed) return res();
          const p = Math.min(1, (performance.now() - t0) / dur);
          tk.f = (start + dir * p + B.N) % B.N;
          tk.scale = 1 + 0.25 * Math.sin(p * Math.PI);
          if (p < 1) requestAnimationFrame(tick); else res();
        };
        tick();
      });
      if ((start + dir + B.N) % B.N === 0 && dir > 0) { bursts.push({ i: 0, col: '#7fe8ff', t: 0 }); }
    }
    tk.f = (from + steps + B.N * 4) % B.N; tk.scale = 1;
  }
  async function animateJump(pid, to) {
    const tk = tokens[pid];
    for (let k = 0; k <= 8; k++) { tk.alpha = 1 - k / 8; tk.scale = 1 + k / 8; await sleep(25); }
    tk.f = to;
    bursts.push({ i: to, col: '#c99bff', t: 0 });
    for (let k = 0; k <= 8; k++) { tk.alpha = k / 8; tk.scale = 2 - k / 8; await sleep(25); }
    tk.alpha = 1; tk.scale = 1;
  }

  // ----- center card -----
  function card(opts) {
    const { title, sub, body, img, color, big, kind } = opts;
    center.replaceChildren(h('div', { class: 'sb-cardx' + (kind ? ' ' + kind : ''), style: { '--cc': color || '#7b5cff' } },
      img ? h('div', { class: 'sb-card-img' }, img) : null,
      title ? h('div', { class: 'sb-card-title' }, title) : null,
      sub ? h('div', { class: 'sb-card-sub' }, sub) : null,
      big ? h('div', { class: 'sb-card-big' }, big) : null,
      body ? h('div', { class: 'sb-card-body' }, body) : null));
  }
  function spriteImg(i, px = 64) {
    const c = document.createElement('canvas');
    c.width = c.height = px * 2; c.style.width = c.style.height = px + 'px';
    c.getContext('2d').drawImage(spaceSprite(i, 96), 0, 0, px * 2, px * 2);
    return c;
  }
  function spaceCard(i, extra = {}) {
    const b = B.BOARD[i];
    const o = g.owner[i];
    let sub = '';
    if (b.type === 'planet') sub = B.SYS[b.sys].name;
    else if (b.type === 'relay') sub = 'Hyperspace relay';
    let body = extra.body || '';
    if (!body && !B.isProperty(i)) body = describe(b);
    if (!body && B.isProperty(i)) {
      body = o < 0 ? `Unclaimed · ${cr(b.price)}` : `${g.players[o].name}${g.mothballed[i] ? ' · mothballed' : ` · rent ${cr(B.rentFor(g, i))}`}${b.type === 'planet' && g.level[i] ? ` · ${B.LEVELS[g.level[i]]}` : ''}`;
    }
    card({ title: b.name, sub, body, img: spriteImg(i, Math.round(S * 0.13)), color: b.type === 'planet' ? B.SYS[b.sys].color : '#5ce1ff', big: extra.big, kind: extra.kind });
  }
  function turnCard() {
    const p = B.cur(g);
    const f = B.FACTION[p.faction];
    card({
      title: p.ai ? `${p.name}` : 'Your turn',
      sub: p.ai ? B.PERSONAS[p.persona].label : f.name,
      body: `Round ${g.round}${g.mode === 'quick' ? ` of ${g.maxRounds}` : ''} · ${eraName(g)}${B.eraOf(g) ? ` (rents +${Math.round(B.ERA_STEP * B.eraOf(g) * 100)}%)` : ''}`,
      img: shipCanvas(p.faction, Math.round(S * 0.1)), color: f.color,
    });
  }

  // ----- players bar -----
  function renderPlayers() {
    playersBar.replaceChildren(...g.players.map((p, pid) => {
      const f = B.FACTION[p.faction];
      return h('button', { class: 'sb-pl' + (pid === g.turn && !g.over ? ' on' : '') + (p.out ? ' out' : ''), style: { '--f': f.color }, onclick: () => showPlayer(pid) },
        shipCanvas(p.faction, 22),
        h('div', {}, h('b', {}, p.ai ? p.name.split(' ').slice(-1)[0] : 'You'), h('span', { class: p.cash < 0 ? 'neg' : '' }, p.out ? 'Bankrupt' : cr(p.cash))));
    }));
  }

  // ----- dice -----
  let chosenPair = null;
  function renderDice(rolling = false) {
    if (!g.dice) { diceRow.replaceChildren(); return; }
    diceRow.replaceChildren(...g.dice.map((d, k) => h('div', { class: 'sb-die' + (chosenPair && chosenPair.includes(k) ? ' on' : '') + (rolling ? ' roll' : ''), html: dieFace(d) })));
  }
  async function rollAnim() {
    const real = g.dice.slice();
    for (let k = 0; k < 7; k++) {
      g.dice = real.map(() => 1 + Math.floor(Math.random() * 6));
      renderDice(true); await sleep(55);
    }
    g.dice = real; renderDice();
    haptic(12);
  }

  // ----- log -----
  function renderLog() {
    logEl.replaceChildren(...g.log.slice(-3).map((l) => h('div', {}, l)));
  }

  // ----- actions (human) -----
  let busy = false;
  let laneTarget = null;
  const btn = (label, onclick, primary = false, disabled = false, extra = '') => h('button', { class: 'btn ' + (primary ? 'btn-primary' : 'btn-soft') + extra, style: primary ? { '--c': 'var(--space)' } : null, disabled, onclick }, label);
  function renderActions() {
    renderPlayers(); renderLog();
    if (g.over) { actions.replaceChildren(btn('See results', showGameOver, true)); return; }
    const p = B.cur(g);
    if (busy || p.ai) {
      actions.replaceChildren(h('div', { class: 'sb-status' }, p.ai ? `${p.name} is playing…` : '…'));
      return;
    }
    if (g.auction) { actions.replaceChildren(h('div', { class: 'sb-status' }, 'Auction in progress…')); return; }
    const pd = g.pending;
    if (g.phase === 'roll') {
      highlights = [];
      actions.replaceChildren(btn('Roll the dice', doRoll, true), btn('Holdings', () => showHoldings()), btn('Trade', () => showTrade()));
      return;
    }
    if (g.phase === 'choose') {
      const opts = B.pairOptions(g);
      highlights = opts.map((o) => o.target);
      actions.replaceChildren(h('div', { class: 'sb-hint' }, 'Choose two dice to fly by:'), ...opts.map((o) => h('button', { class: 'btn btn-soft sb-opt', onclick: () => doChoose(o), onpointerenter: () => { chosenPair = o.pair; renderDice(); } },
        h('span', { class: 'sb-opt-n' }, `${g.dice[o.pair[0]]}+${g.dice[o.pair[1]]}`),
        h('span', {}, `→ ${B.BOARD[o.target].name}`, h('small', {}, spaceHint(o.target))))));
      return;
    }
    highlights = [];
    if (pd && pd.type === 'buy') {
      const b = B.BOARD[pd.pos];
      actions.replaceChildren(btn(`Claim for ${cr(b.price)}`, () => doBuy(true), true, p.cash < b.price), btn('Auction it', () => doBuy(false)));
      return;
    }
    if (pd && pd.type === 'storm') {
      actions.replaceChildren(btn(`Pay ${B.STORM_FEE} to escape`, () => { B.decideStorm(g, true); afterHuman(); }, true, p.cash < B.STORM_FEE), btn('Miss next turn', () => { B.decideStorm(g, false); afterHuman(); }));
      return;
    }
    if (pd && pd.type === 'lane') {
      highlights = laneTarget != null ? [laneTarget] : [];
      actions.replaceChildren(
        h('div', { class: 'sb-hint' }, laneTarget == null ? `Tap any space on the board to jump there for ${B.LANE_FEE}.` : `Jump to ${B.BOARD[laneTarget].name}?`),
        laneTarget != null ? btn(`Jump (${B.LANE_FEE})`, async () => { const t = laneTarget; laneTarget = null; const ev = B.decideLane(g, t); await humanEvents(ev); }, true, p.cash < B.LANE_FEE) : null,
        btn('Stay here', () => { laneTarget = null; B.decideLane(g, null); afterHuman(); }));
      return;
    }
    if (pd && pd.type === 'anomaly') {
      const c = B.ANOMALIES[pd.card];
      actions.replaceChildren(btn(c.a, async () => { const ev = B.decideAnomaly(g, true); await humanEvents(ev); }, true), btn(c.b, async () => { const ev = B.decideAnomaly(g, false); await humanEvents(ev); }));
      return;
    }
    // act phase
    if (p.cash < 0) {
      actions.replaceChildren(h('div', { class: 'sb-hint neg' }, `You owe ${cr(-p.cash)}. Sell developments or mothball holdings to cover it.`),
        btn('Raise funds', () => showHoldings(), true), btn('Declare bankruptcy', confirmBankrupt));
      return;
    }
    actions.replaceChildren(btn('End turn', doEndTurn, true), btn('Holdings', () => showHoldings()), btn('Trade', () => showTrade()));
  }
  function spaceHint(i) {
    const b = B.BOARD[i], o = g.owner[i];
    if (B.isProperty(i)) {
      if (o < 0) return ` · for sale ${cr(b.price)}`;
      if (o === 0) return ' · yours';
      return g.mothballed[i] ? ' · mothballed' : ` · rent ${cr(B.rentFor(g, i))}`;
    }
    return { gate: ' · +200', tax: ` · pay ${b.amount}`, storm: ' · storm!', salvage: ' · salvage', lane: ' · jump anywhere', signal: ' · event', anomaly: ' · gamble' }[b.type] || '';
  }

  async function doRoll() {
    if (busy) return;
    busy = true; renderActions();
    B.roll(g); chosenPair = null;
    await rollAnim();
    busy = false; save(); renderActions();
  }
  async function doChoose(o) {
    if (busy) return;
    busy = true; chosenPair = o.pair; highlights = []; renderDice(); renderActions();
    const ev = B.choose(g, o.steps);
    await playEvents(ev, 0);
    busy = false;
    afterHuman();
  }
  async function doBuy(yes) {
    const pos = g.pending.pos;
    const r = B.decideBuy(g, yes);
    if (r && r.bought) { bursts.push({ i: pos, col: B.FACTION[g.players[0].faction].color, t: 0 }); haptic(20); spaceCard(pos, { big: 'Claimed!' }); }
    if (g.auction) await runAuction();
    afterHuman();
  }
  async function humanEvents(ev) {
    busy = true; renderActions();
    if (ev) await playEvents(ev, 0);
    busy = false;
    afterHuman();
  }
  function afterHuman() {
    B.checkTarget(g);
    save();
    if (g.over) return finish();
    renderActions();
  }
  function doEndTurn() {
    if (!B.canEndTurn(g)) return;
    B.endTurn(g); chosenPair = null; g.dice = null; renderDice();
    save();
    runAIs();
  }
  function confirmBankrupt() {
    const close = sheet('Declare bankruptcy?', h('div', {}, h('p', { class: 'hint' }, 'You’ll be out of the game.'),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-soft', onclick: () => close() }, 'Keep trying'),
        h('button', { class: 'btn btn-primary', style: { '--c': 'var(--wrong)' }, onclick: () => { close(); B.declareBankrupt(g); save(); finish(); } }, 'Declare'))));
  }

  // ----- events playback -----
  async function playEvents(events, pid) {
    for (const e of events) {
      if (destroyed) return;
      switch (e.t) {
        case 'move':
          await animateSteps(pid, e.from, e.steps);
          if (e.passed) floatShip(pid, `+${B.GATE_PAY}`, '#7fe8ff');
          break;
        case 'jump':
          await animateJump(pid, e.to);
          if (e.passed) floatShip(pid, `+${B.GATE_PAY}`, '#7fe8ff');
          break;
        case 'land':
          spaceCard(e.pos);
          bursts.push({ i: e.pos, col: '#ffffff', t: 0 });
          renderPlayers();
          await sleep(350);
          break;
        case 'rent':
          spaceCard(e.pos, { big: `−${fmt(e.amount)}`, body: `${g.players[e.from].ai ? g.players[e.from].name : 'You'} paid ${e.to === 0 ? 'you' : g.players[e.to].name}`, kind: 'bad' });
          floatAt(e.pos, `−${fmt(e.amount)}`, '#ff6b8a');
          if (e.to === 0) haptic(15);
          renderPlayers();
          await sleep(1100);
          break;
        case 'shield':
          spaceCard(e.pos, { big: 'Deflected!', body: 'The deflector blocked the rent.' });
          await sleep(900);
          break;
        case 'tax':
          floatShip(pid, `−${e.amount}`, '#ff6b8a'); renderPlayers();
          await sleep(800);
          break;
        case 'salvage':
          card({ title: 'Salvage Field', sub: `Rolled a ${e.roll}`, big: `+${e.amount}`, img: spriteImg(16, Math.round(S * 0.11)), color: '#ff9f43' });
          floatShip(pid, `+${e.amount}`, '#ffd23f'); renderPlayers();
          await sleep(1000);
          break;
        case 'signal': {
          const c = B.SIGNALS[e.card];
          card({ title: 'Transmission', sub: c.text, big: c.sub, img: spriteImg(2, Math.round(S * 0.09)), color: '#ff6ad5', kind: 'signal' });
          renderPlayers();
          await sleep(1700);
          break;
        }
        case 'anomaly': {
          const c = B.ANOMALIES[e.card];
          card({ title: 'Anomaly', sub: c.text, body: c.hint, img: spriteImg(7, Math.round(S * 0.09)), color: '#9b5cff', kind: 'signal' });
          await sleep(400);
          break;
        }
        case 'result':
          card({ title: 'Anomaly', sub: B.cur(g).ai ? `${B.cur(g).name} ${e.text}` : `You ${B.youVerb(e.text)}`, color: '#9b5cff', kind: 'signal' });
          renderPlayers();
          await sleep(1300);
          break;
      }
    }
    renderPlayers(); renderLog();
  }

  // ----- auctions -----
  let auctionResolve = null;
  async function runAuction() {
    if (!g.auction) return;
    if (g.players[0].out) { B.finishAiAuction(g); return showAuctionResult(); }
    const pos = g.auction.pos;
    await new Promise((resolve) => {
      auctionResolve = resolve;
      const body = h('div', { class: 'sb-auction' });
      const close = sheet('Auction', body, { onClose: () => { if (g.auction) { B.auctionPass(g); } resolve(); } });
      const draw = () => {
        if (!g.auction) { close(); return; }
        const a = g.auction, you = g.players[0];
        body.replaceChildren(
          h('div', { class: 'sb-auc-top' }, spriteImg(pos, 56), h('div', {}, h('b', {}, B.BOARD[pos].name), h('small', {}, `${B.BOARD[pos].type === 'planet' ? B.SYS[B.BOARD[pos].sys].name + ' · ' : ''}list price ${cr(B.BOARD[pos].price)}`))),
          h('div', { class: 'big-result' }, a.leader >= 0 ? `High bid: ${g.players[a.leader].name}` : 'No bids yet', h('b', {}, cr(a.price))),
          h('div', { class: 'row' }, ...B.AUCTION_STEPS.map((s) => h('button', { class: 'btn btn-soft', disabled: a.price + s > you.cash, onclick: async (ev) => {
            ev.currentTarget.disabled = true;
            await sleep(250);
            B.auctionBid(g, s);
            draw();
          } }, `+${s}`))),
          h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--space)' }, onclick: () => { B.auctionPass(g); close(); } }, a.leader >= 0 ? 'Drop out' : 'Pass')),
          h('p', { class: 'hint' }, `You have ${cr(you.cash)}.`));
      };
      draw();
    });
    auctionResolve = null;
    await showAuctionResult();
  }
  async function showAuctionResult() {
    const r = g.lastAuction;
    if (!r) return;
    if (r.winner >= 0) {
      bursts.push({ i: r.pos, col: B.FACTION[g.players[r.winner].faction].color, t: 0 });
      spaceCard(r.pos, { big: cr(r.price), body: `Won at auction by ${r.winner === 0 ? 'you' : g.players[r.winner].name}` });
    } else spaceCard(r.pos, { body: 'No one bid. It stays unclaimed.' });
    renderPlayers(); renderLog();
    save();
    await sleep(1100);
  }

  // ----- AI turns -----
  let running = false;
  async function runAIs() {
    if (running) return;
    running = true;
    try {
      while (!destroyed && !g.over && B.cur(g).ai) await aiTurn();
    } finally { running = false; }
    if (destroyed) return;
    save();
    if (g.over) return finish();
    if (g.newEra != null) { const era = g.newEra; delete g.newEra; save(); toast(`${eraName(g)} begins: all rents +${Math.round(B.ERA_STEP * era * 100)}%`, 2600); }
    turnCard();
    renderActions();
  }
  async function aiTurn() {
    const pid = g.turn, p = B.cur(g);
    renderActions();
    if (g.phase === 'roll') {
      if (g.newEra != null) { const era = g.newEra; delete g.newEra; toast(`${eraName(g)} begins: all rents +${Math.round(B.ERA_STEP * era * 100)}%`, 2600); }
      turnCard(); renderPlayers();
      await sleep(700);
      B.roll(g); chosenPair = null;
      await rollAnim();
      await sleep(250);
    }
    if (destroyed) return;
    if (g.phase === 'choose') {
      const o = B.aiChoosePair(g);
      chosenPair = o.pair; renderDice();
      highlights = [o.target];
      await sleep(450);
      highlights = [];
      const ev = B.choose(g, o.steps);
      save();
      await playEvents(ev, pid);
    }
    while (!destroyed && !g.over && (g.pending || g.auction)) {
      if (g.auction) { await runAuction(); continue; }
      const pd = g.pending;
      if (pd.type === 'buy') {
        const yes = B.aiWantsBuy(g, pid, pd.pos);
        const pos = pd.pos;
        B.decideBuy(g, yes);
        if (yes) { bursts.push({ i: pos, col: B.FACTION[p.faction].color, t: 0 }); spaceCard(pos, { big: 'Claimed', body: `${p.name} buys it for ${cr(B.BOARD[pos].price)}` }); renderPlayers(); await sleep(900); }
        else { spaceCard(pos, { body: `${p.name} passes. To auction!` }); await sleep(700); }
      } else if (pd.type === 'storm') {
        const payIt = B.aiStorm(g);
        B.decideStorm(g, payIt);
        card({ title: 'Ion Storm', sub: payIt ? `${p.name} pays ${B.STORM_FEE} to escape.` : `${p.name} is stranded for a turn.`, img: spriteImg(8, Math.round(S * 0.11)), color: '#8a5cff' });
        renderPlayers(); await sleep(1000);
      } else if (pd.type === 'lane') {
        const t = B.aiLane(g);
        card({ title: 'Hyperspace Lane', sub: t == null ? `${p.name} stays put.` : `${p.name} jumps to ${B.BOARD[t].name}.`, img: spriteImg(24, Math.round(S * 0.11)), color: '#5ce1ff' });
        await sleep(800);
        const ev = B.decideLane(g, t);
        if (ev) await playEvents(ev, pid);
      } else if (pd.type === 'anomaly') {
        const c = B.ANOMALIES[pd.card];
        const yes = B.aiAnomaly(g);
        card({ title: 'Anomaly', sub: c.text, big: yes ? c.a : c.b, body: `${p.name} decides`, img: spriteImg(7, Math.round(S * 0.09)), color: '#9b5cff', kind: 'signal' });
        await sleep(1200);
        const ev = B.decideAnomaly(g, yes);
        await playEvents(ev, pid);
      }
      save();
    }
    if (destroyed || g.over) return;
    if (!p.out) {
      const lv = g.level.slice(), own = g.owner.slice();
      const done = B.aiManage(g, pid);
      if (done.length) {
        const annexed = done.filter((x) => x < 0).map((x) => -1 - x);
        const builtOn = [...new Set(done.filter((x) => x >= 0))];
        for (const i of annexed) { bursts.push({ i, col: '#ff4d6d', t: 0 }); spaceCard(i, { big: 'Annexed!', body: `${p.name} seizes it from ${own[i] === 0 ? 'you' : g.players[own[i]].name} for ${cr(B.annexPrice(i))}`, kind: own[i] === 0 ? 'bad' : '' }); renderPlayers(); await sleep(1500); }
        if (builtOn.length) {
          for (const i of builtOn) bursts.push({ i, col: B.FACTION[p.faction].color, t: 0 });
          const n = builtOn.reduce((a, i) => a + g.level[i] - lv[i], 0);
          card({ title: `${p.name} develops`, sub: builtOn.map((i) => `${B.BOARD[i].name} → ${B.LEVELS[g.level[i]]}`).join(' · '), big: `${n} level${n > 1 ? 's' : ''}`, img: shipCanvas(p.faction, Math.round(S * 0.09)), color: B.FACTION[p.faction].color });
          renderPlayers(); await sleep(1300);
        }
      }
      const offer = B.aiFindTrade(g, pid);
      if (offer) {
        if (offer.to === 0 && !g.players[0].out) await humanTradeOffer(offer);
        else if (g.players[offer.to].ai && B.evaluateTrade(g, offer).accept) {
          B.doTrade(g, offer);
          card({ title: 'Trade', sub: g.log[g.log.length - 1].replace(/^Trade: /, ''), img: shipCanvas(p.faction, Math.round(S * 0.08)), color: B.FACTION[p.faction].color });
          renderPlayers(); await sleep(1500);
        }
      }
    }
    B.checkTarget(g);
    save();
    if (!g.over) { B.endTurn(g); chosenPair = null; g.dice = null; renderDice(); }
    save();
  }
  function humanTradeOffer(o) {
    return new Promise((resolve) => {
      const from = g.players[o.from];
      const list = (arr) => arr.length ? arr.map((i) => h('div', { class: 'sb-trade-item' }, spriteImg(i, 22), B.BOARD[i].name)) : [];
      const youGive = list(o.take), youGet = list(o.give);
      if (o.cash > 0) youGet.push(h('div', { class: 'sb-trade-item cash' }, cr(o.cash)));
      if (o.cash < 0) youGive.push(h('div', { class: 'sb-trade-item cash' }, cr(-o.cash)));
      let answered = false;
      const close = sheet(`${from.name} proposes a deal`, h('div', {},
        h('div', { class: 'sb-trade-cols' },
          h('div', {}, h('h4', {}, 'You give'), ...youGive),
          h('div', {}, h('h4', {}, 'You get'), ...youGet)),
        h('p', { class: 'hint' }, completesHint(o)),
        h('div', { class: 'row' },
          h('button', { class: 'btn btn-soft', onclick: () => { answered = true; close(); toast('Deal declined'); g.lastTrade[o.from + '-' + o.to] = g.round; resolve(); } }, 'Decline'),
          h('button', { class: 'btn btn-primary', style: { '--c': 'var(--space)' }, onclick: () => { answered = true; B.doTrade(g, o); close(); toast('Deal done'); renderPlayers(); resolve(); } }, 'Accept'))),
      { onClose: () => { if (!answered) { g.lastTrade[o.from + '-' + o.to] = g.round; resolve(); } } });
    });
  }
  function completesHint(o) {
    const after = g.owner.slice();
    for (const i of o.give) after[i] = o.to;
    for (const i of o.take) after[i] = o.from;
    const sets = [];
    for (const s of B.SYSTEMS) {
      const sp = B.SYS_SPACES[s.id];
      for (const pid of [o.from, o.to]) if (sp.every((i) => after[i] === pid) && !sp.every((i) => g.owner[i] === pid)) sets.push(`${pid === 0 ? 'You' : g.players[pid].name} would complete the ${s.name}.`);
    }
    return sets.join(' ');
  }

  // ----- board taps -----
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left - S / 2, y = e.clientY - rect.top - S / 2;
    const r = Math.hypot(x, y);
    if (Math.abs(r - ringR()) > S * 0.09) return;
    let a = Math.atan2(y, x) + Math.PI / 2;
    if (a < 0) a += Math.PI * 2;
    const i = Math.round((a / (Math.PI * 2)) * B.N) % B.N;
    if (g.pending && g.pending.type === 'lane' && !B.cur(g).ai && !busy) { laneTarget = i; spaceCard(i); renderActions(); return; }
    showSpace(i);
  });

  // ----- sheets -----
  const myTurnAct = () => !g.over && g.turn === 0 && !busy && !g.pending && !g.auction && (g.phase === 'act' || g.phase === 'roll');
  function rentTable(i) {
    const b = B.BOARD[i];
    if (b.type === 'relay') return h('div', { class: 'sb-rents' }, ...[1, 2, 3, 4].map((n) => h('div', {}, `${n} relay${n > 1 ? 's' : ''}`, h('b', {}, cr(Math.round(B.relayRent(n) * B.eraMult(g)))))));
    const rows = [['Base rent', B.planetRent(i, 0, false)], ['Whole system', B.planetRent(i, 0, true)], ...[1, 2, 3, 4].map((L) => [B.LEVELS[L], B.planetRent(i, L, true)])];
    const curRow = g.owner[i] < 0 ? -1 : g.level[i] ? g.level[i] + 1 : B.ownsSet(g, g.owner[i], b.sys) ? 1 : 0;
    return h('div', { class: 'sb-rents' }, ...rows.map(([l, v], k) => h('div', { class: k === curRow ? 'on' : '' }, l, h('b', {}, cr(Math.round(v * B.eraMult(g)))))));
  }
  function showSpace(i) {
    const b = B.BOARD[i];
    const o = g.owner[i];
    const kids = [h('div', { class: 'sb-auc-top' }, spriteImg(i, 64), h('div', {}, h('b', {}, b.name), h('small', {}, b.type === 'planet' ? B.SYS[b.sys].name : b.type === 'relay' ? 'Hyperspace relay' : describe(b))))];
    if (b.type === 'planet') kids.push(h('p', { class: 'hint', style: { textAlign: 'left' } }, B.SYS[b.sys].desc));
    if (B.isProperty(i)) {
      kids.push(h('div', { class: 'sb-own' }, o < 0 ? `Unclaimed · price ${cr(b.price)}` : `Owned by ${o === 0 ? 'you' : g.players[o].name}${g.mothballed[i] ? ' (mothballed)' : ''}`));
      kids.push(rentTable(i));
      if (b.type === 'planet') kids.push(h('p', { class: 'hint' }, `Development costs ${cr(B.buildCost(i))} per level${B.eraOf(g) ? ` · rents include ${eraName(g)} +${Math.round(B.ERA_STEP * B.eraOf(g) * 100)}%` : ''}`));
      const acts = holdingActions(i, () => { close(); showSpace(i); });
      if (acts.length) kids.push(h('div', { class: 'row sb-acts' }, ...acts));
    }
    const close = sheet(null, h('div', {}, ...kids));
  }
  function describe(b) {
    return { gate: `Pass or land here to collect ${B.GATE_PAY}.`, storm: `Pay ${B.STORM_FEE} or miss your next turn.`, salvage: 'Roll a die and collect 25 × the roll.', lane: `Pay ${B.LANE_FEE} to jump to any space.`, signal: 'Draw a surprise transmission.', anomaly: 'Face a choice: gamble or play it safe.', tax: `Pay ${b.amount}.` }[b.type] || '';
  }
  function holdingActions(i, refresh) {
    if (!myTurnAct()) return [];
    const out = [];
    const me = g.players[0];
    const act = (label, fn, dis = false, primary = false) => h('button', { class: 'btn ' + (primary ? 'btn-primary' : 'btn-soft'), style: primary ? { '--c': 'var(--space)' } : null, disabled: dis, onclick: () => { if (fn()) { haptic(10); bursts.push({ i, col: '#fff', t: 0 }); save(); renderActions(); refresh(); } } }, label);
    if (g.owner[i] === 0) {
      if (B.canBuild(g, 0, i)) out.push(act(`Develop (${cr(B.buildCost(i))})`, () => B.buildLevel(g, 0, i), me.cash < B.buildCost(i), true));
      if (B.canSell(g, 0, i)) out.push(act(`Sell level (+${cr(Math.floor(B.buildCost(i) / 2))})`, () => B.sellLevel(g, 0, i)));
      if (B.canMothball(g, 0, i)) out.push(act(`Mothball (+${cr(B.mothballValue(i))})`, () => B.mothball(g, 0, i)));
      if (g.mothballed[i]) out.push(act(`Restore (${cr(B.unmothballCost(i))})`, () => B.unmothball(g, 0, i), me.cash < B.unmothballCost(i)));
    } else if (B.canAnnex(g, 0, i)) {
      out.push(act(`Annex (${cr(B.annexPrice(i))})`, () => { const ok = B.annex(g, 0, i); if (ok) toast(`${B.SYS[B.BOARD[i].sys].name} complete!`); return ok; }, me.cash < B.annexPrice(i), true));
    }
    return out;
  }
  function showHoldings() {
    const body = h('div', { class: 'sb-hold' });
    const close = sheet('Your holdings', body);
    const draw = () => {
      const mine = B.propsOf(g, 0);
      const me = g.players[0];
      const kids = [h('div', { class: 'sb-own' }, `Cash ${cr(me.cash)} · net worth ${cr(B.netWorth(g, 0))}${me.shield ? ` · deflector ×${me.shield}` : ''}`)];
      if (!mine.length) kids.push(h('p', { class: 'hint' }, 'You don’t own anything yet.'));
      const groups = [...B.SYSTEMS.map((s) => [s.name, s.color, B.SYS_SPACES[s.id]]), ['Relays', '#5ce1ff', B.RELAYS]];
      for (const [name, col, spaces] of groups) {
        const owned = spaces.filter((i) => g.owner[i] === 0);
        const annexable = spaces.filter((i) => B.canAnnex(g, 0, i));
        if (!owned.length && !annexable.length) continue;
        kids.push(h('div', { class: 'sb-hold-sys', style: { '--sc': col } }, name, h('small', {}, `${owned.length}/${spaces.length}`)));
        for (const i of [...owned, ...annexable]) {
          kids.push(h('div', { class: 'sb-hold-row' }, spriteImg(i, 30),
            h('div', { class: 'lbl' }, B.BOARD[i].name, h('small', {}, g.owner[i] !== 0 ? `Owned by ${g.players[g.owner[i]].name}` : g.mothballed[i] ? 'Mothballed' : `${B.BOARD[i].type === 'planet' ? B.LEVELS[g.level[i]] + ' · ' : ''}rent ${cr(B.rentFor(g, i))}`)),
            h('div', { class: 'sb-hold-acts' }, ...holdingActions(i, draw))));
        }
      }
      if (!myTurnAct()) kids.push(h('p', { class: 'hint' }, 'You can develop, sell or mothball during your turn.'));
      body.replaceChildren(...kids);
      if (me.cash >= 0 && me.debtTo !== undefined) delete me.debtTo;
    };
    draw();
  }
  function showPlayer(pid) {
    if (pid === 0) return showHoldings();
    const p = g.players[pid];
    const f = B.FACTION[p.faction];
    const mine = B.propsOf(g, pid);
    sheet(null, h('div', {},
      h('div', { class: 'sb-auc-top' }, shipCanvas(p.faction, 48), h('div', {}, h('b', {}, p.name), h('small', {}, `${f.name} · ${B.PERSONAS[p.persona].label}`))),
      h('div', { class: 'sb-own' }, p.out ? 'Bankrupt' : `Cash ${cr(p.cash)} · net worth ${cr(B.netWorth(g, pid))}`),
      ...mine.map((i) => h('div', { class: 'sb-hold-row' }, spriteImg(i, 26), h('div', { class: 'lbl' }, B.BOARD[i].name, h('small', {}, g.mothballed[i] ? 'Mothballed' : `${B.BOARD[i].type === 'planet' ? B.LEVELS[g.level[i]] + ' · ' : ''}rent ${cr(B.rentFor(g, i))}`)))),
      !mine.length ? h('p', { class: 'hint' }, 'No holdings yet.') : null,
      !p.out && myTurnAct() ? h('div', { class: 'row', style: { marginTop: '12px' } }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--space)' }, onclick: () => { closeTop(); showTrade(pid); } }, 'Propose a trade')) : null));
  }
  const closeTop = () => { const s = document.querySelectorAll('.scrim'); if (s.length) s[s.length - 1].click(); };
  function showTrade(withPid) {
    if (!myTurnAct()) { toast('You can trade during your turn'); return; }
    const rivals = B.alive(g).filter((j) => j !== 0);
    if (!rivals.length) return;
    let to = withPid ?? rivals[0];
    let give = new Set(), take = new Set(), cash = 0;
    const body = h('div', { class: 'sb-trade' });
    const close = sheet('Propose a trade', body);
    const tradable = (pid) => B.propsOf(g, pid).filter((i) => g.level[i] === 0 && (B.BOARD[i].type !== 'planet' || B.SYS_SPACES[B.BOARD[i].sys].every((j) => g.level[j] === 0)));
    const draw = (msg) => {
      const me = g.players[0], them = g.players[to];
      const pick = (set, i) => h('button', { class: 'sb-pick' + (set.has(i) ? ' on' : ''), onclick: () => { set.has(i) ? set.delete(i) : set.add(i); draw(); } }, spriteImg(i, 22), B.BOARD[i].name);
      const offer = { from: 0, to, give: [...give], take: [...take], cash };
      body.replaceChildren(
        h('div', { class: 'chips' }, ...rivals.map((j) => h('button', { class: 'chip', 'aria-pressed': String(j === to), style: { '--c': B.FACTION[g.players[j].faction].color }, onclick: () => { to = j; take = new Set(); draw(); } }, g.players[j].name))),
        h('div', { class: 'sb-trade-cols' },
          h('div', {}, h('h4', {}, 'You give'), ...tradable(0).map((i) => pick(give, i)), !tradable(0).length ? h('small', {}, 'Nothing tradable') : null),
          h('div', {}, h('h4', {}, 'You get'), ...tradable(to).map((i) => pick(take, i)), !tradable(to).length ? h('small', {}, 'Nothing tradable') : null)),
        h('div', { class: 'sb-cash' },
          h('span', {}, cash >= 0 ? 'You pay' : 'They pay'), h('b', {}, cr(Math.abs(cash))),
          h('div', { class: 'row' }, ...[-100, -10, 10, 100].map((d) => h('button', { class: 'btn btn-soft', onclick: () => { cash = Math.max(-them.cash, Math.min(me.cash, cash + d)); draw(); } }, d > 0 ? `+${d}` : `${d}`)))),
        h('p', { class: 'hint' }, msg || completesHint(offer) || 'Pick what to swap; positive credits are paid by you.'),
        h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--space)' }, disabled: !B.tradeValid(g, offer), onclick: () => {
          const r = B.evaluateTrade(g, offer);
          if (r.accept) { B.doTrade(g, offer); close(); toast(`${them.name} accepts!`, 2000); haptic(20); save(); renderActions(); return; }
          if (r.need) { draw(`${r.reason}`); body.append(h('div', { class: 'row' }, h('button', { class: 'btn btn-soft', onclick: () => { cash += r.need; draw(); } }, `Add ${cr(r.need)}`))); }
          else draw(r.reason);
        } }, 'Propose')));
    };
    draw();
  }

  // ----- game over -----
  function finish() {
    renderActions();
    showGameOver();
  }
  function showGameOver() {
    const youWon = g.winner === 0;
    if (!g.recorded) {
      const st = store.get(STATS, { played: 0, won: 0 });
      st.played++; if (youWon) st.won++;
      st.bestWorth = Math.max(st.bestWorth || 0, B.netWorth(g, 0));
      store.set(STATS, st);
      g.recorded = true; save();
    }
    const order = g.players.map((_, j) => j).sort((a, b) => (g.players[a].out - g.players[b].out) || B.netWorth(g, b) - B.netWorth(g, a));
    card({ title: youWon ? 'Victory!' : 'Game over', sub: g.winner >= 0 ? `${g.winner === 0 ? 'You' : g.players[g.winner].name} won` : '', img: shipCanvas(g.players[Math.max(0, g.winner)].faction, Math.round(S * 0.11)), color: youWon ? '#ffd23f' : '#ff4d6d' });
    sheet(youWon ? 'Victory!' : 'Game over', h('div', {},
      h('p', { class: 'hint' }, g.winner >= 0 ? `${g.winner === 0 ? 'You win' : g.players[g.winner].name + ' wins'}: ${g.whyOver}.` : ''),
      h('div', { class: 'sb-standings' }, ...order.map((j, k) => h('div', { class: j === 0 ? 'me' : '' }, h('span', {}, `${k + 1}.`), shipCanvas(g.players[j].faction, 22), h('b', {}, j === 0 ? 'You' : g.players[j].name), h('span', {}, g.players[j].out ? 'Bankrupt' : cr(B.netWorth(g, j)))))),
      h('p', { class: 'hint' }, `${g.round - 1} rounds · biggest rent paid ${cr(g.stats.biggestRent)}`),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-soft', onclick: () => closeTop() }, 'View board'),
        h('button', { class: 'btn btn-primary', style: { '--c': 'var(--space)' }, onclick: () => ui.go('#/barons') }, 'New game'))));
  }

  // ----- start -----
  renderDice();
  if (g.over) { turnCard(); finish(); }
  else if (B.cur(g).ai) { turnCard(); runAIs(); }
  else {
    if (g.newEra != null) { delete g.newEra; save(); }
    if (g.auction) { runAuction().then(afterHuman); }
    else if (g.pending) {
      const pd = g.pending;
      if (pd.type === 'buy') spaceCard(pd.pos);
      else if (pd.type === 'anomaly') { const c = B.ANOMALIES[pd.card]; card({ title: 'Anomaly', sub: c.text, body: c.hint, img: spriteImg(7, Math.round(S * 0.09)), color: '#9b5cff', kind: 'signal' }); }
      else spaceCard(B.cur(g).pos);
    } else turnCard();
    renderActions();
  }

  return () => { destroyed = true; cancelAnimationFrame(raf); ro.disconnect(); if (auctionResolve) auctionResolve(); };
}

function dieFace(n) {
  const P = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[25, 25], [50, 50], [75, 75]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]] }[n] || [];
  return `<svg viewBox="0 0 100 100">${P.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9"/>`).join('')}</svg>`;
}
