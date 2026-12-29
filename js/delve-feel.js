// Deepdelve: how the hold feels. Sounds made on the spot (no files to load), and pixel sparks, coins and
// numbers on a layer above everything. Nothing here touches the hold itself or its art.
import { store, haptic } from './core.js';

const KEY = 'dv:sound';
export const soundOn = () => store.get(KEY, true);
export const calmMotion = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

export function makeFeel() {
  let ac = null, on = soundOn(), gone = false;
  const live = () => on && ac && !document.hidden;
  const tone = (hz, len = 0.09, type = 'square', vol = 0.05, at = 0, to = hz) => {
    if (!live()) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
  };
  const noise = (len, vol, cut, at = 0) => {
    if (!live()) return;
    const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    const n = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = b; q.type = 'lowpass'; q.frequency.value = cut; g.gain.value = vol;
    n.connect(q).connect(g).connect(ac.destination); n.start(ac.currentTime + at);
  };
  const SND = {
    buy: (k = 0) => { noise(0.05, 0.25, 2600); tone(330 * 1.06 ** k, 0.1, 'triangle', 0.16); tone(660 * 1.06 ** k, 0.08, 'square', 0.025, 0.04); },
    build: () => [0, 0.14, 0.28].forEach((at, k) => { noise(0.06, 0.35, 1800, at); tone(210 + k * 30, 0.09, 'triangle', 0.14, at); }),
    double: () => [392, 494, 587, 784].forEach((n, i) => { tone(n, 0.32, 'triangle', 0.16, i * 0.08); tone(n * 2, 0.2, 'square', 0.02, i * 0.08); }),
    vein: () => { tone(1200, 0.25, 'triangle', 0.08); tone(1600, 0.3, 'triangle', 0.06, 0.1); },
    hit: (k) => { noise(0.07, 0.4, 3800); tone(520 + k * 110, 0.12, 'triangle', 0.16); },
    coins: () => [0, 1, 2, 3, 4].forEach((i) => tone(900 + i * 130, 0.08, 'square', 0.03, i * 0.05)),
    count: (p) => tone(700 + p * 700, 0.04, 'square', 0.02),
    crack: () => { noise(0.35, 0.6, 700); tone(80, 0.3, 'sine', 0.3, 0, 40); },
    boom: () => { noise(1.1, 0.9, 520); tone(70, 0.9, 'sine', 0.45, 0, 28); [196, 294, 392, 587].forEach((n, i) => tone(n, 1.3, 'triangle', 0.12, 0.45 + i * 0.12)); },
    tick: () => { noise(0.02, 0.18, 3000); },
    // the cage: chain clicks, then it sets down
    lift: (down) => { if (!down) for (let k = 0; k < 6; k++) noise(0.025, 0.16, 2600, k * 0.06); const at = down ? 0 : 0.4; noise(0.09, 0.3, 700, at); tone(120, 0.14, 'triangle', 0.14, at, 80); },
    horn: () => { for (const [hz, at, len] of [[147, 0, 0.5], [196, 0.42, 1.2]]) { tone(hz, len, 'sawtooth', 0.07, at); tone(hz / 2, len, 'triangle', 0.16, at); } },
  };

  // ----- the layer above everything -----
  const cv = document.createElement('canvas');
  cv.className = 'dv-feel'; cv.setAttribute('aria-hidden', 'true');
  document.body.append(cv);
  const g = cv.getContext('2d');
  let parts = [], raf = 0, last = 0, dpr = 1;
  function run(t) {
    const dt = Math.max(0, Math.min(0.05, (t - last) / 1000)); last = t;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      if ((p.t += dt) < 0) continue;
      const k = Math.max(0, 1 - p.t / p.life);
      if (p.to) {
        const e = Math.min(1, p.t / p.life), X = p.x + (p.to.x - p.x) * e * e, Y = p.y + (p.to.y - p.y) * e - Math.sin(e * Math.PI) * 60;
        g.fillStyle = '#241a24'; g.fillRect(X - 5, Y - 5, 10, 10); g.fillStyle = '#ffd35a'; g.fillRect(X - 4, Y - 4, 8, 8); g.fillStyle = '#fff2a8'; g.fillRect(X - 3, Y - 3, 3, 3);
      } else if (p.txt) {
        if (!calmMotion()) p.y -= 34 * dt;
        g.globalAlpha = Math.min(1, k * 3); g.font = `800 ${p.size}px system-ui, sans-serif`; g.textAlign = 'center';
        const X = Math.max(p.w / 2 + 8, Math.min(innerWidth - p.w / 2 - 8, p.x));
        g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = 'rgba(20,10,5,.9)'; g.strokeText(p.txt, X, p.y); g.fillStyle = p.c; g.fillText(p.txt, X, p.y); g.globalAlpha = 1;
      } else {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt;
        const z = Math.ceil(p.z * Math.min(1, k * 2)); g.fillStyle = p.c; g.fillRect(Math.round(p.x / 2) * 2, Math.round(p.y / 2) * 2, z, z);
      }
    }
    parts = parts.filter((p) => p.t < p.life);
    if (parts.length && !gone) raf = requestAnimationFrame(run); else { raf = 0; cv.hidden = true; }
  }
  function add(list) {
    if (gone || document.hidden || !list.length) return;
    parts.push(...list); if (parts.length > 400) parts = parts.slice(-400);
    if (raf) return;
    dpr = Math.min(3, devicePixelRatio || 1); cv.hidden = false;
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    last = performance.now(); raf = requestAnimationFrame(run);
  }
  const sparks = (x, y, c, n = 12, pow = 1) => {
    if (calmMotion()) return; // less movement: words and sound only
    add(Array.from({ length: n }, () => ({ x, y, vx: (Math.random() - 0.5) * 340 * pow, vy: -(60 + Math.random() * 240) * pow, t: 0, life: 0.4 + Math.random() * 0.5, c: Array.isArray(c) ? c[Math.floor(Math.random() * c.length)] : c, z: 3 + Math.floor(Math.random() * 3) * 2 })));
  };
  const say = (x, y, txt, c = '#ffd35a', size = 18, wait = 0) => { g.font = `800 ${size}px system-ui, sans-serif`; add([{ x, y, txt, c, size, w: g.measureText(txt).width, t: -wait, life: 1.2 }]); };
  const coins = (from, toEl, n = 10) => {
    SND.coins();
    if (calmMotion() || !toEl) return;
    const b = toEl.getBoundingClientRect(), to = { x: b.left + Math.min(16, b.width / 2), y: b.top + b.height / 2 };
    add(Array.from({ length: n }, (_, k) => ({ x: from.x + (Math.random() - 0.5) * 50, y: from.y + (Math.random() - 0.5) * 20, to, t: -k * 0.035, life: 0.6 })));
  };

  // ----- where the last tap was: a purchase answers right there, even though its button is drawn anew -----
  let tap = { x: innerWidth / 2, y: innerHeight / 2 }, combo = 0, comboAt = 0;
  const wake = () => { if (!on) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { /* no sound here */ } };
  const onDown = (e) => { wake(); tap = { x: e.clientX, y: e.clientY }; };
  const onKey = (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; wake(); const b = document.activeElement && document.activeElement.getBoundingClientRect(); if (b && b.width) tap = { x: b.left + b.width / 2, y: b.top + b.height / 2 }; };
  document.addEventListener('pointerdown', onDown, true);
  document.addEventListener('keydown', onKey, true);

  return {
    snd: SND, sparks, say, coins, tapAt: () => tap,
    // something was bought: a knock that climbs with quick taps, sparks, and what it gave
    buy(txt, c = '#ffd35a') {
      const t = performance.now(); combo = t - comboAt < 900 ? Math.min(14, combo + 1) : 0; comboAt = t;
      SND.buy(combo); haptic(10); sparks(tap.x, tap.y, [c, '#fff2a8'], 10 + combo); if (txt) say(tap.x, tap.y - 26, txt);
    },
    // the builders start
    build(txt) { SND.build(); haptic(15); sparks(tap.x, tap.y, ['#c68a52', '#8a7765', '#f3e6cc'], 14); if (txt) say(tap.x, tap.y - 26, txt, '#f3e6cc'); },
    big(txt, c = '#ffd35a') { SND.double(); haptic([20, 40, 60]); sparks(tap.x, tap.y, [c, '#fff2a8', '#fff'], 46, 1.5); if (txt) say(tap.x, tap.y - 34, txt, '#fff2a8', 28); },
    setSound(v) { on = v; store.set(KEY, v); if (v) { wake(); SND.buy(0); } },
    destroy() {
      gone = true; cancelAnimationFrame(raf); cv.remove();
      document.removeEventListener('pointerdown', onDown, true); document.removeEventListener('keydown', onKey, true);
      try { if (ac) ac.close(); } catch { /* already closed */ }
    },
  };
}
