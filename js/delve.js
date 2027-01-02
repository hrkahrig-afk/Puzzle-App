// Deepdelve: a dwarf hold you check on once a day. UI, scene art and the live loop.
import { h as dom, store, sheet as bareSheet, toast as bareToast, haptic } from './core.js';
import * as D from './delve-engine.js';
import * as HN from './delve-honor.js';
import { makeFeel, soundOn, calmMotion } from './delve-feel.js';
import { setPlan, onFlush, catOn, setCat, notifySettings, notifySupported, notifyNeedsUpdate, enableNotify, disableNotify, upcoming, APK_URL } from './notify.js';
// text saved by an earlier version may say "the The Hollow Below": every sentence is shown with one "the", the save stays as it is
const said = (k) => (typeof k === 'string' ? D.oneThe(k) : k);
const h = (tag, attrs, ...kids) => dom(tag, attrs, ...kids.flat().map(said));
const toast = (text, ...rest) => bareToast(said(text), ...rest);
const sheet = (title, ...rest) => bareSheet(said(title), ...rest);

const KEY = 'dv:meta';
const f = D.fmtShort;

export function loadDelve() { return D.migrate(store.get(KEY)) || null; }

// puts new things in place of the old, leaving out what is not there
const fill = (el, ...kids) => el.replaceChildren(...kids.flat().filter((k) => k != null && k !== false));

// ---------- founder creation (first hold, and every new hold) ----------
export function founderForm({ intro, confirm, onDone, askHold = false, holdNot = [] }) {
  const pick = store.get('dv:lastFounder', null) || {};
  const st = { gender: pick.gender || 'm', look: pick.look || 'iron', skill: pick.skill || 'miner' };
  st.name = D.randomName(Math.random, st.gender);
  st.hold = D.randomHoldName(Math.random, holdNot);
  const box = h('div', { class: 'dv-found' });
  const draw = () => {
    const nameIn = h('input', { class: 'dv-input', value: st.name, maxlength: 32, oninput: (e) => { st.name = e.target.value; } });
    fill(box,
      intro ? h('p', { class: 'hint', style: { textAlign: 'left' } }, intro) : null,
      askHold ? h('div', { class: 'dv-found-hold' }, h('small', {}, 'Name your hold'), h('div', { class: 'row' },
        h('input', { class: 'dv-input', value: st.hold, maxlength: 28, 'aria-label': 'Hold name', oninput: (e) => { st.hold = e.target.value; } }),
        h('button', { class: 'btn btn-soft dv-dice', 'aria-label': 'Random hold name', onclick: () => { st.hold = D.randomHoldName(Math.random, holdNot); draw(); } }, '🎲'))) : null,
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
        if (askHold) f0.holdName = (st.hold || '').trim().slice(0, 28) || D.randomHoldName(Math.random, holdNot);
        store.set('dv:lastFounder', { gender: f0.gender, look: f0.look, skill: f0.skill });
        onDone(f0);
      } }, confirm || 'By pick and hammer!')));
  };
  draw();
  return box;
}
// a portrait for a dwarf or a look preset (gender and helmet aware)
const STONE_SHORT = ['Grey', 'Sand', 'White', 'Green', 'Gold-vein'];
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
    // a brand new hold: choose the founder first (an older hold is refounded, keeping its treasures)
    const carry = D.legacyCarry(store.get(KEY));
    const mother = D.randomHoldName(Math.random);
    ui.setTitle(h('span', {}, 'Deepdelve', h('span', { class: 'mode-pill' }, 'Idle')));
    ui.setActions([]);
    const kept = carry ? [
      Object.values(carry.runes || {}).some((v) => v > 0) ? 'your runes' : null,
      (carry.relics || []).length ? `${carry.relics.length} relic${carry.relics.length > 1 ? 's' : ''}` : null,
      (carry.artifacts || []).length ? `${carry.artifacts.length} legendary artifact${carry.artifacts.length > 1 ? 's' : ''}` : null,
      carry.books && carry.books.some((n) => n > 0) ? 'your library’s books' : null].filter(Boolean) : [];
    view.replaceChildren(h('div', { class: 'dv-founding' },
      h('h2', {}, carry ? 'A new age of the hold' : 'Found your hold'),
      h('p', { class: 'dv-motto' }, 'By pick and hammer!'),
      carry ? h('div', { class: 'card dv-note' },
        h('b', {}, 'Deepdelve has been rebuilt'),
        h('p', {}, 'The whole economy was reworked to be slower and deeper: building stone, companies of workers, migrants and a much longer road to riches. Your old hold could not carry over, so you found a new one.'),
        h('p', {}, kept.length ? `Your clan keeps ${kept.join(', ')}.` : 'Your old hold had no runes, relics or artifacts to carry over.')) : null,
      founderForm({ askHold: true, holdNot: [mother], intro: `The great hold of ${mother} is sending out colonists to settle beneath Greyhorn mountain. Name the new hold and choose the founder who leads them; their specialty shapes the whole hold. ${mother} will send supplies as word of your progress reaches them.`, confirm: 'Strike the first vein', onDone: (f0) => {
        const m = D.newMeta(Math.random, { ...f0, motherHold: mother }, carry);
        store.set(KEY, m);
        ui.go('#/delve', { replace: true });
      } })));
    return () => {};
  }
  const fresh = !meta.welcomed;
  let destroyed = false;
  let erased = false;
  const save = () => { if (erased) return; meta.lastSeen = D.now(); store.set(KEY, meta); };
  // what the phone should say while the app is closed
  const catDef = (id) => (D.NOTIFY_CATS.find((c) => c.id === id) || {}).def !== false;
  const planNotify = () => { if (!erased) setPlan('delve', { name: 'Deepdelve', route: '#/delve', items: D.notifyPlan(meta, (c) => catOn('delve', c, catDef(c))) }); };
  const offFlush = onFlush(() => { save(); planNotify(); });

  ui.setTitle(h('span', {}, 'Deepdelve', h('span', { class: 'mode-pill' }, 'Idle')));
  const hornBtn = h('button', { class: 'dv-fab dv-horn', onclick: doHorn, 'data-tut': 'horn', 'aria-label': 'War horn' });
  ui.setActions([]);
  document.body.classList.add('dv-fs');

  // ----- layout: the hold fills the screen; its places open full-screen pages over it -----
  const SCENE_PAD = 150; // room to scroll the deepest layer above the tab bar
  const resBar = h('div', { class: 'dv-res dv-tap', role: 'button', 'aria-label': 'Your stores and what they make each hour', onclick: () => showStores() });
  const topBar = h('div', { class: 'dv-top' },
    h('button', { class: 'dv-round', 'aria-label': 'Back', onclick: () => document.getElementById('backBtn')?.click() }, '‹'),
    resBar, h('button', { class: 'dv-round', 'aria-label': 'Help and settings', onclick: () => openPage('help') }, '?'));
  const advBtn = h('button', { class: 'dv-adv', onclick: () => showNow() });
  const ticker = h('button', { class: 'dv-ticker', onclick: () => showNow() });
  const tutBox = h('div', { class: 'dv-tutbox' });
  const evPill = h('button', { class: 'dv-evpill', onclick: () => showEvent() });
  const canvas = h('canvas', { class: 'dv-canvas' });
  const spacer = h('div', {});
  const tagLayer = h('div', { class: 'dv-tags-on', hidden: true }); // prices on the hold
  // the picture and its prices stay put on the screen; draw() moves both in the same frame, so they never drift apart
  const stage = h('div', { class: 'dv-stage' }, canvas, tagLayer);
  const scroller = h('div', { class: 'dv-scroll' }, stage, spacer);
  const veinBtn = h('button', { class: 'dv-evpill dv-veinpill', hidden: true, onclick: () => { if (vein) lookAt(vein.layer); } });
  const breakBtn = h('button', { class: 'btn btn-primary dv-break', style: { '--c': 'var(--dwarf)' }, hidden: true, onclick: () => breakThrough() }, 'Break through!');
  const aimPill = h('button', { class: 'dv-aimpill', hidden: true, onclick: () => { if (meta.aim) (meta.aim.k === 'shaft' ? openLayer : openRoom)(meta.aim.id); } });
  const collectBtn = h('button', { class: 'btn btn-primary dv-collect', style: { '--c': 'var(--dwarf)' }, onclick: () => showAway() }, 'Collect the haul');
  const sceneWrap = h('div', { class: 'dv-scene' }, scroller);
  // the mine lift: a strip at the edge with stops for the parts of the hold
  const liftCar = h('i', { class: 'dv-lift-car' }), liftAt = h('span', { class: 'dv-lift-at', 'aria-hidden': 'true' });
  const LIFT = [['⛰️', 'Peak'], ['🏛️', 'Hall'], ['🚪', 'Rooms'], ['⛏️', 'Mines']];
  const liftStops = LIFT.map(([ic, name], k) => h('button', { class: 'dv-lift-stop', style: { top: `${k * 20}%` }, 'aria-label': `Lift to: ${name}`, onclick: () => { if (performance.now() - liftUp > 500) rideTo(k); } }, h('span', {}, ic), h('small', {}, name)));
  const lift = h('div', { class: 'dv-lift' }, h('div', { class: 'dv-lift-in' }, h('i', { class: 'dv-lift-rail' }), ...liftStops, liftCar, liftAt));
  let liftUp = -1e9; // when a finger last left the lift: the click that follows it is not a second ride
  const buildBar = h('div', { class: 'dv-buildbar', hidden: true });
  const hud = h('div', { class: 'dv-hud' }, topBar, h('div', { class: 'dv-hud-row' }, advBtn, hornBtn), h('div', { class: 'dv-hud-mid' }, breakBtn), lift, h('div', { class: 'dv-hud-bottom' }, tutBox, veinBtn, aimPill, evPill, ticker, collectBtn), buildBar);
  const pageGold = h('span', { class: 'dv-pgold' });
  const pageTitle = h('h3', {});
  const secsEl = h('div', { class: 'dv-secs' });
  const body = h('div', { class: 'dv-body' }), footEl = h('div', { class: 'dv-foot' });
  const pageEl = h('div', { class: 'dv-page' }, h('div', { class: 'dv-phead' }, h('button', { class: 'dv-x', 'aria-label': 'Close', onclick: () => closePage() }, '✕'), pageTitle, pageGold), secsEl, body, footEl);
  pageEl.hidden = true;
  const tabBar = h('nav', { class: 'dv-tabbar' });
  const root = h('div', { class: 'dv dv-fs' }, sceneWrap, hud, pageEl, tabBar);
  view.replaceChildren(root);
  const feel = makeFeel(); // sounds, sparks and coins, on a layer above the hold

  // ----- time away -----
  // (layers dug but not yet broken into were kept with the hold)
  let digNews = (Array.isArray(meta.walls) ? meta.walls : []).filter((n) => n && Number.isInteger(n.layer) && n.layer > 0 && n.layer < meta.depth);
  // the first layer that is still behind a wall, or the depth of the hold when none is
  const shutFrom = () => { let i = veil ? Math.min(veil.layer, meta.depth) : meta.depth; for (const n of digNews) if (n.layer != null && n.layer < i) i = n.layer; return i; };
  function catchUp() {
    const secs = (D.now() - (meta.lastSeen || D.now())) / 1000;
    if (secs >= 60) { meta.lastAway = { secs, cap: D.capHours(meta) * 3600, at: D.now() }; D.away(meta, secs); }
    else if (secs > 0) D.tick(meta, secs);
    { const fd = D.digFinds(meta); if (fd.length) digNews.push({ finds: fd }); }
    for (;;) { const r = D.checkDig(meta); if (!r) break; digNews.push(r); }
    const rune = D.checkRune(meta);
    if (rune) digNews.push({ rune });
    meta.lastSeen = D.now();
    store.set(KEY, meta);
  }
  catchUp();

  // ----- scene: cozy pixel art, drawn in art pixels and scaled up by a whole number of device pixels -----
  const octx = canvas.getContext('2d');
  const pix = document.createElement('canvas');
  let x = pix.getContext('2d');
  let W = 300, VH = 200, dpr = 1, DEV = 4, U = 2, AW = 180, AH = 100; // U = css px per art px, AW/AH = art size of the view
  const CUT = 34; // the top of the sky is trimmed so the gate and the hall sit in view
  const TOP_RAW = 180, TOP_H = TOP_RAW - CUT, ROOMS_Y = TOP_H + 4, CH = 58, CGAP = 4, LAYER_H = 60;
  const ROOM_LIST = ['tavern', 'brewery', 'smelter', 'forge', 'workshop', 'depot', 'storeroom', 'halls', 'farm', 'library', 'guard', 'jail', 'museum', 'runehall', 'guildhall', 'infirmary', 'tomb'];
  const ROOMS_H = Math.ceil(ROOM_LIST.length / 2) * (CH + CGAP) + 4;
  const LAYERS_Y = ROOMS_Y + ROOMS_H;
  const artH = () => LAYERS_Y + (meta.depth + 2) * LAYER_H;
  const totalH = () => artH() * U;
  function fit() {
    const again = fitted;
    W = scroller.clientWidth; VH = scroller.clientHeight;
    dpr = Math.min(3, window.devicePixelRatio || 1);
    DEV = Math.max(2, Math.round((W * dpr) / 180));
    U = DEV / dpr;
    AW = Math.ceil((W * dpr) / DEV); AH = Math.ceil((VH * dpr) / DEV) + 2;
    canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(VH * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = VH + 'px'; stage.style.height = VH + 'px';
    pix.width = AW; pix.height = AH;
    x = pix.getContext('2d');
    bgCache.clear();
    spacer.style.height = Math.max(0, totalH() + UP * U + SCENE_PAD - VH) + 'px';
    // open at the hall, with the mountain rising above
    // (or wherever the player last stood in this hold)
    if (!fitted) { fitted = true; const at = store.get('dv:at', null); scroller.scrollTop = Math.round((at && at.hold === meta.holdNo && Number.isFinite(at.y) ? at.y : UP) * U); }
    lift.style.right = `${scroller.offsetWidth - W}px`; lift.hidden = VH < 440; // (no room for it on a phone held sideways)
    liftSync();
    if (again) renderTags(); // the prices move with the hold
  }
  const keepPlace = () => { if (fitted && !erased) store.set('dv:at', { hold: meta.holdNo, y: Math.round(scroller.scrollTop / U) }); };
  let fitted = false;
  const layerTop = (i) => (LAYERS_Y + i * LAYER_H + UP) * U - scroller.scrollTop; // where a layer sits on the screen
  let liftCoast = 0; // a swipe on the lift still rolling
  function lookAt(i) { cancelAnimationFrame(liftCoast); scroller.scrollTo({ top: (LAYERS_Y + (i + 0.5) * LAYER_H + UP) * U - VH * 0.42, behavior: calmMotion() ? 'auto' : 'smooth' }); }

  // ---------- the mine lift ----------
  // Its four stops are evenly spaced however deep the hold is; the rest of the rail below Mines is the depth of the mine.
  const LIFT_MINES = 0.6;
  const liftMax = () => Math.max(1, scroller.scrollHeight - VH);
  const liftPoints = () => { const m = liftMax(); return [0, UP * U, (UP + ROOMS_Y) * U - 126, (UP + LAYERS_Y) * U - 126, m].map((v) => Math.min(v, m)); };
  function liftPos(s) { // scroll place -> place on the rail, 0 to 1
    const p = liftPoints();
    for (let k = 0; k < 4; k++) if (s <= p[k + 1] && p[k + 1] > p[k]) return k < 3 ? (k + (s - p[k]) / (p[k + 1] - p[k])) * 0.2 : LIFT_MINES + (s - p[3]) / (p[4] - p[3]) * (1 - LIFT_MINES);
    return p[4] > p[3] ? 1 : LIFT_MINES;
  }
  function liftScroll(q) { // and back
    const p = liftPoints();
    if (q >= LIFT_MINES) return p[3] + (p[4] - p[3]) * (q - LIFT_MINES) / (1 - LIFT_MINES);
    const k = Math.floor(q / 0.2); return p[k] + (p[k + 1] - p[k]) * (q / 0.2 - k);
  }
  function placeName() {
    const y = (scroller.scrollTop + VH * 0.42) / U - UP;
    if (y < 0) return 'The peak';
    if (y < TOP_H) return 'Great Hall';
    if (y < LAYERS_Y) { const k = Math.max(0, Math.min(Math.ceil(ROOM_LIST.length / 2) - 1, Math.floor((y - ROOMS_Y) / (CH + CGAP)))); return ROOM_LIST.slice(k * 2, k * 2 + 2).map((id) => D.ROOM[id].name).join(' · '); }
    const i = Math.floor((y - LAYERS_Y) / LAYER_H);
    return i < shutFrom() ? D.layer(i).name : 'Unbroken rock';
  }
  let liftName = '', liftTo = '', liftK = 0, liftHush = 0;
  function liftSync() {
    const at = liftPos(scroller.scrollTop);
    liftCar.style.top = `${at * 100}%`;
    liftCar.classList.toggle('between', at > LIFT_MINES + 0.03 || Math.abs(at / 0.2 - Math.round(at / 0.2)) > 0.15);
    const call = !!(veil || vein);
    liftStops[3].classList.toggle('call', call);
    liftStops[3].setAttribute('aria-label', call ? 'Lift to: Mines, something waits there' : 'Lift to: Mines');
    if (!lift.classList.contains('on')) return;
    // a stop's name stands beside the stop; a place passed on a ride is named where it is on the screen
    liftAt.style.top = liftTo ? `${LIFT_MINES * 100 * liftK / 3}%` : `${VH * 0.42 - lift.offsetTop - 16}px`;
    const n = liftTo || placeName();
    if (n !== liftName) { liftName = n; liftAt.textContent = n; if (lift.classList.contains('held')) { feel.snd.tick(); haptic(5); } }
  }
  function liftShow(held, name) { // a name given is where a tapped ride is going
    lift.classList.add('on'); lift.classList.toggle('held', held); liftTo = name || ''; liftName = name || placeName(); liftAt.textContent = liftName;
    clearTimeout(liftHush); if (!held) liftHush = setTimeout(() => lift.classList.remove('on'), 1700);
    liftSync();
  }
  function rideTo(k, q) {
    feel.snd.lift(); haptic(12);
    const call = k === 3 && (veil || vein); // straight to what waits
    liftK = k || 0;
    if (call || k == null) liftShow(false, call ? (veil ? 'The last wall' : 'Rich vein') : ''); // a stop carries its own name
    if (call) return lookAt(call.layer);
    scroller.scrollTo({ top: k == null ? liftScroll(q) : liftPoints()[k], behavior: calmMotion() ? 'auto' : 'smooth' });
  }
  {
    // a tap rides to the nearest stop; holding, or taking the cage, moves it by hand; a quick swipe scrolls as anywhere else
    let d = null;
    const rail = lift.firstChild;
    const at = (e) => { const b = rail.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientY - b.top) / b.height)); };
    const hold = () => { if (!d) return; clearTimeout(d.wait); d.mode = 'ride'; liftShow(true); };
    const ride = (q) => { scroller.scrollTop = liftScroll(Math.max(0, Math.min(1, q))); };
    lift.addEventListener('pointerdown', (e) => {
      if (d || e.button > 0) return;
      cancelAnimationFrame(liftCoast);
      const q = at(e), car = liftPos(scroller.scrollTop), onCar = Math.abs(q - car) * rail.clientHeight < 16;
      d = { id: e.pointerId, y: e.clientY, q, last: e.clientY, t: e.timeStamp, v: 0, mode: '', off: onCar ? car - q : 0, onCar };
      d.wait = setTimeout(() => { if (d && !d.mode) { hold(); ride(d.q + d.off); } }, 260);
      try { lift.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ }
    });
    lift.addEventListener('pointermove', (e) => {
      if (!d || e.pointerId !== d.id) return;
      d.q = at(e);
      if (!d.mode && Math.abs(e.clientY - d.y) > 8) { if (d.onCar) hold(); else { clearTimeout(d.wait); d.mode = 'scroll'; } }
      if (d.mode === 'ride') ride(d.q + d.off);
      if (d.mode === 'scroll') { const dy = d.last - e.clientY, dt = Math.max(1, e.timeStamp - d.t); scroller.scrollTop += dy; d.v = d.v * 0.6 + dy / dt * 0.4; }
      d.last = e.clientY; d.t = e.timeStamp;
    });
    const end = (e) => {
      if (!d || e.pointerId !== d.id) return;
      const g = d; d = null; clearTimeout(g.wait); liftUp = performance.now();
      if (g.mode === 'ride') { feel.snd.lift(true); return liftShow(false); }
      if (g.mode === 'scroll') {
        let v = e.timeStamp - g.t > 80 || calmMotion() ? 0 : g.v, y = scroller.scrollTop, was = performance.now();
        const roll = (t) => { const dt = Math.max(0, Math.min(40, t - was)); was = t; y += v * dt; v *= 0.996 ** dt; scroller.scrollTop = y; if (Math.abs(v) > 0.02 && !d && !destroyed) liftCoast = requestAnimationFrame(roll); };
        if (v) liftCoast = requestAnimationFrame(roll);
        return;
      }
      if (e.type === 'pointercancel') return;
      if (g.q > LIFT_MINES + 0.08) rideTo(null, g.q); else rideTo(Math.min(3, Math.round(g.q / 0.2)));
    };
    lift.addEventListener('pointerup', end); lift.addEventListener('pointercancel', end);
    scroller.addEventListener('pointerdown', () => cancelAnimationFrame(liftCoast), { passive: true });
    scroller.addEventListener('scroll', liftSync, { passive: true });
  }

  // ---------- palette and materials ----------
  const P = {
    ink: '#241a24', ink2: '#3b2b35',
    sky: ['#5b8fd6', '#84b3e6', '#b7d4ea', '#f3d9b1'], night: ['#0d1233', '#171a45', '#231f52', '#33285c'],
    far0: '#7d8bb3', farN: '#2b2d4f',
    grass0: '#7fb24a', grass1: '#5a8f3a', grass2: '#3f6b33', leaf0: '#4d8a42', leaf1: '#2f5a37',
    rock0: '#a8957f', rock1: '#8a7765', rock2: '#6b5a4e', rock3: '#4d4039', rock4: '#352b29',
    snow: '#f4f1ea', snow1: '#cdd6e6',
    wood0: '#c68a52', wood1: '#9a6239', wood2: '#6e4229', wood3: '#4a2c1e',
    gold: '#ffd35a', gold1: '#d9962e', fire0: '#fff2a8', fire1: '#ffbf3a', fire2: '#ff7b2a', fire3: '#c2402a',
    steel0: '#d6dde6', steel1: '#9aa4b1', steel2: '#6b7380',
    skin: '#f2c2a0', skin1: '#d99a78', red: '#c83c3c', red1: '#8f2a33', blue: '#3f6fc4', green: '#4f9a50', purple: '#7a4fa0',
    cream: '#f0e2c4', ale: '#e8a83a', foam: '#fff8e8', gem: '#ff5fa8', ore: '#ffb85a', crys: '#8fe3ff', crys1: '#3f9ac4',
  };
  // wall materials, from rough rock up to gold-veined marble
  const MATS = [
    { name: 'Rough rock',   b: ['#7d7068', '#6a5e57', '#554a45'], m: '#3a312e', hi: '#90827a', col: '#7d7068' },
    { name: 'Grey stone',   b: ['#8f7f78', '#76665f', '#5a4c47'], m: '#3e3431', hi: '#a2938c', col: '#8f7f78' },
    { name: 'Sandstone',    b: ['#d8b27a', '#c49a62', '#a67f4c'], m: '#6e5232', hi: '#ecc994', col: '#d8b27a' },
    { name: 'White marble', b: ['#f1ede6', '#ddd7cc', '#c8c0b5'], m: '#9e958c', hi: '#ffffff', col: '#ece6dc', vein: '#b9b0c6' },
    { name: 'Green marble', b: ['#5f8f79', '#4d7a66', '#3c6353'], m: '#22382f', hi: '#7fae97', col: '#e9e3d6', vein: '#a9d1bd', trim: '#ffd35a' },
    { name: 'Gold marble',  b: ['#f7f2e6', '#eae0cb', '#d9cbb0'], m: '#d9962e', hi: '#ffffff', col: '#ffd35a', vein: '#e6c27a', trim: '#ffd35a' },
  ];
  const roomTier = (L) => (L <= 0 ? 0 : L < 10 ? 1 : L < 25 ? 2 : L < 50 ? 3 : L < 100 ? 4 : 5);
  const hash = (a, b) => { let h0 = (a * 374761393 + b * 668265263) | 0; h0 = (h0 ^ (h0 >>> 13)) * 1274126177; return ((h0 ^ (h0 >>> 16)) >>> 0) / 4294967296; };
  const shade = (hex, k = 0.7) => { const n = parseInt(hex.slice(1), 16); return `rgb(${((n >> 16) * k) | 0},${(((n >> 8) & 255) * k) | 0},${((n & 255) * k) | 0})`; };

  // ---------- drawing helpers (art pixels) ----------
  const px = (X, Y, w, h0, col) => { x.fillStyle = col; x.fillRect(Math.round(X), Math.round(Y), Math.round(w), Math.round(h0)); };
  function spr(rows, X, Y, map, flip = false) {
    X = Math.round(X); Y = Math.round(Y);
    for (let j = 0; j < rows.length; j++) { const r = rows[j]; for (let i = 0; i < r.length; i++) { const k = r[flip ? r.length - 1 - i : i]; if (k !== '.' && map[k]) { x.fillStyle = map[k]; x.fillRect(X + i, Y + j, 1, 1); } } }
  }
  function bricks(X, Y, w, h0, mat, seed = 0) {
    px(X, Y, w, h0, mat.m);
    for (let row = 0; row * 5 < h0; row++) {
      const off = row % 2 ? 4 : 0;
      for (let col = -1; col * 9 < w; col++) {
        const bx = X + col * 9 + off, by = Y + row * 5;
        const sx = Math.max(X, bx), ex = Math.min(X + w, bx + 8);
        if (ex <= sx) continue;
        const t = hash(col + seed, row + seed * 7);
        px(sx, by, ex - sx, Math.min(4, Y + h0 - by), mat.b[t < 0.33 ? 0 : t < 0.7 ? 1 : 2]);
        px(sx, by, ex - sx, 1, t < 0.33 ? mat.hi : mat.b[0]);
        if (mat.vein && t > 0.75) px(sx + 2, by + 2, 3, 1, mat.vein);
      }
    }
  }
  function planks(X, Y, w, h0) { for (let j = 0; j < h0; j += 3) { px(X, Y + j, w, Math.min(3, h0 - j), j % 6 ? P.wood1 : P.wood0); px(X, Y + j + 2, w, 1, P.wood2); for (let i = (j * 7) % 13; i < w; i += 13) px(X + i, Y + j, 1, 2, P.wood2); } }
  function tiles(X, Y, w, h0, mat) { for (let i = 0; i < w; i += 6) for (let r0 = 0; r0 * 3 < h0; r0++) { px(X + i, Y + r0 * 3, Math.min(6, w - i), 3, ((i / 6 + r0) % 2) ? mat.b[1] : mat.b[2]); px(X + i, Y + r0 * 3, Math.min(6, w - i), 1, mat.b[0]); } }
  function rockFill(X, Y, w, h0, c0, c1, c2, seed) {
    px(X, Y, w, h0, c1);
    const n = Math.floor((w * h0) / 26);
    for (let k = 0; k < n; k++) { const rx = X + hash(k, seed) * w, ry = Y + hash(seed, k) * h0, rw = 3 + hash(k, k + seed) * 6, rh = 2 + hash(k + 3, seed) * 3; px(rx, ry, rw, rh, c2); px(rx, ry, Math.max(1, rw - 1), 1, c0); }
  }
  // stepped light: a warm glow on the image and a hole in the darkness
  function glow(X, Y, r) {
    for (const [k, a] of [[1, 0.06], [0.6, 0.08], [0.3, 0.12]]) {
      x.fillStyle = `rgba(255,190,90,${a})`; const rr = r * k;
      for (let j = -rr; j <= rr; j++) { const hw = Math.floor(Math.sqrt(rr * rr - j * j)); x.fillRect(Math.round(X - hw), Math.round(Y + j), hw * 2, 1); }
    }
    lights.push([X, Y + lyOff, r * 1.3]);
  }
  let lights = [], lyOff = 0;

  // ---------- sprites ----------
  const DWARF = ['...oooo...', '..ohhhho..', '.ohhhhhho.', '.oHHHHHHo.', '.osseesso.', '.ossssSso.', 'obbbsSbbbo', 'obbBbbBbbo', 'ocbbbbbbco', 'occbbbbcco', 'occcbbccco', 'oCcccccCco', '.oPPooPPo.', '.oKKooKKo.'];
  const DWARF_F = ['...oooo...', '..ohhhho..', '.ohhhhhho.', '.oHHHHHHo.', 'bosseesob.', 'bossssSsob', 'bosssssso.', 'b.oSSSSo.b', 'ocbcccbcco', 'occccccco.'.slice(0, 10), 'occcccccco', 'oCcccccCco', '.oPPooPPo.', '.oKKooKKo.'];
  function dwarf(X, Y, d, opts = {}) {
    const bob = opts.bob ? (Math.sin(clock * 6 + X) > 0 ? 1 : 0) : 0;
    const map = { o: P.ink, h: d.helm ? shadeUp(d.helm) : P.steel0, H: d.helm || P.steel2, s: P.skin, S: P.skin1, e: P.ink, b: d.beard, B: shade(d.beard), c: d.hood, C: shade(d.hood), P: P.wood2, K: P.ink2 };
    spr(d.gender === 'f' ? DWARF_F : DWARF, X, Y - bob, map, opts.flip);
    if (d.founder) { px(X + 4, Y - 2 - bob, 2, 2, P.gold); px(X + 3, Y - 1 - bob, 4, 1, P.gold1); }
    if (opts.pick) {
      const up = Math.sin(clock * 5 + X) > 0, hx = opts.flip ? X - 4 : X + 9;
      if (up) { px(hx + (opts.flip ? 2 : 0), Y + 2, 1, 7, P.wood2); px(hx - 1, Y + 1, 5, 1, P.steel1); px(hx - 1, Y + 1, 1, 2, P.steel0); px(hx + 3, Y + 1, 1, 2, P.steel0); }
      else { px(hx, Y + 8, 6, 1, P.wood2); px(hx + 5, Y + 6, 1, 5, P.steel1); px(hx + 5, Y + 6, 1, 1, P.steel0); }
    }
    if (opts.hammer) { const up = Math.sin(clock * 8 + X) > 0; px(X + 9, Y + (up ? 3 : 7), 4, 1, P.wood2); px(X + 12, Y + (up ? 1 : 6), 2, 3, P.steel1); }
    if (opts.mug) { px(X + 9, Y + 8, 3, 4, P.ale); px(X + 9, Y + 7, 3, 1, P.foam); px(X + 12, Y + 9, 1, 2, P.cream); px(X + 8, Y + 7, 1, 5, P.ink); }
    if (opts.lute) { px(X - 3, Y + 8, 5, 4, P.wood0); px(X - 3, Y + 8, 5, 1, P.wood1); px(X + 1, Y + 6, 4, 1, P.wood2); if (Math.sin(clock * 3) > 0) { px(X - 3, Y - 4, 1, 3, P.cream); px(X - 2, Y - 4, 2, 1, P.cream); } }
    if (opts.book) { px(X + 8, Y + 8, 4, 3, P.cream); px(X + 8, Y + 8, 4, 1, P.red1); }
  }
  function shadeUp(hex) { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.min(255, v + 50); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
  const anon = (k) => ({ hood: ['#c0392b', '#2e86de', '#27ae60', '#8e44ad', '#d35400'][k % 5], beard: ['#8e5a2b', '#3b2a1e', '#cfd4d8', '#e67e22', '#c0392b'][(k * 3) % 5] });
  const PINE = ['.....o.....', '....oLo....', '...oLLlo...', '...oLlLo...', '..oLLLlLo..', '..olLLLlo..', '.oLLlLLLlo.', '.oLLLLlLLo.', 'oLlLLLLLlLo', 'oooooTooooo', '.....T.....'];
  const BARREL = ['.oooooo.', 'oWwwwwWo', 'oBBBBBBo', 'oWwwwwWo', 'oWwwgwWo', 'oWwwwwWo', 'oBBBBBBo', 'oWwwwwWo', '.oooooo.'];
  const barrelMap = { o: P.ink, W: P.wood1, w: P.wood0, B: P.steel2, g: P.gold1 };
  const LANTERN = ['.o.', 'oho', 'ofo', 'oFo', 'ooo'];
  const lanternMap = { o: P.ink, h: P.steel2, f: P.fire0, F: P.fire1 };
  const ANVIL = ['oooooooooo', 'oSssssssso', '.ooSssooo.', '...oSso...', '..oSSSSo..', '.oooooooo.'];
  const CRATE = ['oooooooo', 'oWwwwwWo', 'owWwwWwo', 'owwWWwwo', 'owwWWwwo', 'owWwwWwo', 'oWwwwwWo', 'oooooooo'];
  const crateMap = { o: P.ink, W: P.wood2, w: P.wood0 };
  const GOBLIN = ['..o..o..', '.oGooGo.', '.oGGGGo.', '.oGrGrG.', '.oGGGGo.', 'oGgggggo', 'oggggggo', '.oo..oo.'];
  const SPIDER = ['o..oo..o', '.oGGGGo.', 'oGrGGrGo', '.oGGGGo.', 'o.o..o.o', 'o......o'];
  const TROLL = ['...oooo...', '..oGGGGo..', '.oGrGGrGo.', '.oGGGGGGo.', 'oGGGggGGGo', 'oGgggggggo', 'oGgggggggo', '.oGGooGGo.', '.oGo..oGo.', '.oo....oo.'];
  function lantern(X, Y) { px(X + 1, Y - 5, 1, 5, P.ink2); spr(LANTERN, X, Y, lanternMap); glow(X + 1, Y + 3, 20); }
  function torch(X, Y) { px(X, Y, 2, 5, P.wood2); const fl = Math.sin(clock * 12 + X) > 0; px(X - 1, Y - 3, 4, 3, fl ? P.fire1 : P.fire2); px(X, Y - 4, 2, 2, P.fire0); glow(X + 1, Y - 2, 14); }
  function fire(X, Y, w) { const fl = Math.sin(clock * 9 + X) > 0; px(X, Y, w, 4, fl ? P.fire2 : P.fire3); px(X + 1, Y - 2, w - 2, 3, P.fire1); px(X + Math.floor(w / 2) - 1, Y - 3, 2, 2, P.fire0); }

  // ---------- cached backgrounds ----------
  const bgCache = new Map();
  function cached(key, w, h0, paint) {
    let c0 = bgCache.get(key);
    if (!c0) {
      c0 = document.createElement('canvas'); c0.width = Math.max(1, w); c0.height = Math.max(1, h0);
      const keep = x; x = c0.getContext('2d'); paint(); x = keep;
      bgCache.set(key, c0);
    }
    return c0;
  }
  const veinCache = bgCache; // cleared on new holds too

  // ---------- the mountain: the hold is cut into the foot of a great peak that rises far above ----------
  // UP art pixels of mountain lie above the usual view; the scene opens at the hall and scrolls up to the summit
  const UP = 300;
  // the ridge: x as a share of the width, y in art pixels (negative is above the usual view)
  // the left flank comes well out past the hall, so its corner sits deep in the rock
  const RIDGE = [[0, 100], [0.03, 88], [0.06, 92], [0.09, 70], [0.12, 76], [0.15, 50], [0.18, 56], [0.21, 24], [0.24, 30], [0.28, -6], [0.31, 2], [0.35, -34], [0.38, -28],
    [0.42, -60], [0.45, -52], [0.48, -92], [0.51, -84], [0.54, -126], [0.57, -118], [0.6, -164], [0.63, -156], [0.66, -198], [0.69, -190], [0.72, -212], [0.75, -194],
    [0.78, -200], [0.81, -160], [0.84, -166], [0.88, -122], [0.91, -128], [0.95, -88], [1, -96]];
  let mShape = null, mKey = 0;
  const M = () => { if (mKey !== AW) { mKey = AW; mShape = RIDGE.map(([a, b]) => [a * AW, b]).concat([[AW, TOP_RAW], [0, TOP_RAW]]); } return mShape; };
  function ridgeY(X) { const m = M(); for (let i = 0; i + 1 < m.length - 2; i++) { const [a, b] = m[i], [c2, d] = m[i + 1]; if (X >= a && X <= c2) return b + ((X - a) / (c2 - a)) * (d - b); } return TOP_RAW; }
  const GX = 30, GB = 168;
  const HX = 52, HY = 92, HH = 84;
  const HWf = () => AW - HX - 2;
  // painted into a canvas UP + TOP_RAW tall (the painter shifts down by UP itself)
  // the time of day: dawn and dusk paint the sky warm and light the windows
  const phaseNow = () => { const d0 = new Date(), hr = d0.getHours() + d0.getMinutes() / 60; return hr < 5.5 || hr >= 20 ? 'night' : hr < 7.5 ? 'dawn' : hr < 18 ? 'day' : 'dusk'; };
  const SKIES = {
    day: ['#3f6fc0', '#4f80cc', '#5b8fd6', '#84b3e6', '#b7d4ea', '#f3d9b1'],
    dawn: ['#2b2a5c', '#4a3f7a', '#8a5d8f', '#d98a8f', '#f2b38a', '#f6d6a0'],
    dusk: ['#1c1a44', '#3a2a62', '#7a3f72', '#c8566a', '#ec8a5a', '#f5b866'],
    night: ['#080b24', '#0b0f2c', '#0d1233', '#171a45', '#231f52', '#33285c'],
  };
  function paintMountain(phase) {
    x.translate(0, UP);
    const day = phase !== 'night', warm = phase === 'dawn' || phase === 'dusk';
    const sky = SKIES[phase];
    const band = (UP + TOP_RAW) / sky.length;
    for (let k = 0; k < sky.length; k++) { const y0 = -UP + k * band; px(0, y0, AW, band + 1, sky[k]); if (k + 1 < sky.length) for (let i = 0; i < AW; i++) if ((i + k) % 2 === 0) px(i, y0 + band - 2, 1, 2, sky[k + 1]); }
    if (!day) for (let k = 0; k < 90; k++) px(hash(k, 1) * AW, -UP + hash(1, k) * (UP + 60), 1, 1, k % 7 ? '#ffffff' : '#ffe9a8');
    if (warm) for (let k = 0; k < (phase === 'dusk' ? 34 : 18); k++) px(hash(k, 1) * AW, -UP + hash(1, k) * 110, 1, 1, `rgba(255,255,255,${0.4 + 0.4 * hash(k, 9)})`); // the first or last stars
    // the sun or the moon, large and high in the open sky, behind every mountain
    { const cx = Math.round(AW * 0.3), cy = -188;
      const disc = (r, col, dx = 0, dy = 0) => { for (let j = -r; j <= r; j++) { const w = Math.floor(Math.sqrt(r * r - j * j)); px(cx + dx - w, cy + dy + j, 2 * w + 1, 1, col); } };
      if (warm) { // low on the horizon, sinking behind the far range
        const lx = Math.round(AW * (phase === 'dawn' ? 0.09 : 0.07)) - cx, ly = (phase === 'dawn' ? 28 : 34) - cy;
        const c0 = phase === 'dawn' ? ['rgba(255,214,150,0.18)', 'rgba(255,196,130,0.3)', '#f4a54e', '#ffd27a'] : ['rgba(255,150,90,0.2)', 'rgba(255,120,70,0.32)', '#e0603a', '#f59a4e'];
        disc(30, c0[0], lx, ly); disc(20, c0[1], lx, ly); disc(13, c0[2], lx, ly); disc(11, c0[3], lx, ly);
        for (let k = 0; k < 4; k++) px(0, cy + ly - 18 + k * 9, AW, 1, `rgba(255,${phase === 'dawn' ? 220 : 170},${phase === 'dawn' ? 170 : 120},0.18)`); // long bands of light
      } else if (day) { disc(19, 'rgba(255,240,180,0.16)'); disc(15, 'rgba(255,228,150,0.26)'); disc(11, '#f2b84e'); disc(10, '#f6c66a'); disc(7, '#fff1b0', -1, -1); }
      else {
        disc(18, 'rgba(210,222,255,0.08)'); disc(13, 'rgba(210,222,255,0.12)'); disc(10, '#cdd6ef'); disc(9, '#e9eefc');
        for (const [dx, dy, r] of [[-3, -3, 2], [3, 2, 3], [4, -4, 1], [-4, 4, 1], [0, 6, 1]]) disc(r, '#c3cbe3', dx, dy);
      } }
    // a far range behind, jagged and pale
    x.fillStyle = phase === 'dawn' ? '#8a7aa8' : phase === 'dusk' ? '#6a4f78' : day ? P.far0 : P.farN; x.beginPath(); x.moveTo(0, 60);
    [[0.05, 30], [0.09, 40], [0.14, 6], [0.19, 20], [0.24, -8], [0.3, 12], [0.36, -20], [0.4, -10], [0.5, -40], [0.58, -24], [0.66, -50], [0.72, -36], [0.8, -62], [0.86, -40], [0.93, -56], [1, -30]].forEach(([a, b]) => x.lineTo(a * AW, b));
    x.lineTo(AW, TOP_RAW); x.lineTo(0, TOP_RAW); x.fill();
    const m = M();
    const R = day ? [P.rock0, P.rock1, P.rock2, P.rock3, P.rock4] : ['#6a5f74', '#4a4152', '#3d3442', '#2e2733', '#231d27'];
    x.fillStyle = R[1]; x.beginPath(); m.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.fill();
    // the far side of the summit lies in shadow
    const pk = m.slice(0, -2).reduce((a, b) => (b[1] < a[1] ? b : a));
    for (let X = Math.round(pk[0]) - 30; X < AW; X++) { const fade = Math.min(0.55, Math.max(0, (X - pk[0] + 30) / 70)); for (let Y = Math.ceil(ridgeY(X)) + 1; Y < HY - 4; Y++) if (hash(X, Y) < fade) px(X, Y, 1, 1, 'rgba(36,26,36,0.22)'); }
    // light from the left: faces that climb to the right catch it, faces that fall away are in shadow
    for (let X = 0; X < AW; X++) {
      const ry = Math.ceil(ridgeY(X)), sl = ridgeY(Math.min(AW, X + 2)) - ridgeY(Math.max(0, X - 2));
      const lit = sl < -1, dark = sl > 1, bd = 12 + Math.round(hash(X, 3) * 10);
      for (let Y = ry + 1; Y < Math.min(TOP_RAW, ry + bd + 16); Y++) {
        const dpt = Y - ry;
        if (lit && (dpt < bd || (dpt < bd + 8 && (X + Y) % 2 === 0))) px(X, Y, 1, 1, R[0]);
        else if (dark && (dpt < bd + 4 || (dpt < bd + 14 && (X + Y) % 2 === 0))) px(X, Y, 1, 1, R[2]);
      }
      px(X, ry, 1, 1, P.ink2);
    }
    // great cliffs: tall dark buttresses and ledges down the face
    for (let k = 0; k < 9; k++) {
      const bx = Math.round(AW * (0.32 + 0.07 * k + 0.03 * hash(k, 41))), by = Math.ceil(ridgeY(bx)) + 14 + Math.round(hash(41, k) * 20), bh = 30 + Math.round(hash(k, 42) * 50);
      for (let j = 0; j < bh && by + j < HY - 6; j++) { const w0 = 2 + ((j >> 3) % 2); px(bx, by + j, 1, 1, R[3]); px(bx + 1, by + j, w0 - 1, 1, R[2]); px(bx - 1, by + j, 1, 1, R[0]); }
    }
    for (let k = 0; k < 14; k++) {
      const lx = Math.round(hash(k, 51) * AW), ly = Math.ceil(ridgeY(lx)) + 10 + Math.round(hash(51, k) * 90), lw = 6 + Math.round(hash(k, 52) * 12);
      if (ly > HY - 8) continue;
      px(lx, ly, lw, 1, R[0]); px(lx + 1, ly + 1, lw - 1, 1, R[3]);
    }
    // cracks
    for (let k = 0; k < Math.round(AW / 2); k++) {
      const cx = Math.round(hash(k, 21) * AW), top = Math.ceil(ridgeY(cx)) + 4 + Math.round(hash(21, k) * 120), len = 4 + Math.round(hash(k, 22) * 10);
      if (top + len > HY - 4 && cx > HX - 4) continue;
      if (top + len > TOP_RAW) continue;
      for (let j = 0; j < len; j++) px(cx + (j % 4 === 3 ? 1 : 0) * Math.sign(hash(k, 23) - 0.5), top + j, 1, 1, R[3]);
      px(cx - 1, top, 1, Math.min(3, len), R[0]);
    }
    // snow: a heavy cap on the summit, lighter on the high crags
    for (let i = 1; i < m.length - 3; i++) {
      const [pxx, py] = m[i];
      if (py > -100 || !(py < m[i - 1][1] && py < m[i + 1][1])) continue;
      const depth = 7 + Math.round((-100 - py) / 11);
      for (let X = Math.round(pxx - 26); X <= Math.round(pxx + 26); X++) {
        if (X < 0 || X >= AW) continue;
        const ry = Math.ceil(ridgeY(X)), bot = Math.round(py + depth + 3 * Math.sin(X * 0.7 + i) + 2 * Math.sin(X * 1.9) - Math.abs(X - pxx) * 0.45);
        if (ry >= bot) continue;
        const sl = ridgeY(Math.min(AW, X + 2)) - ridgeY(Math.max(0, X - 2));
        for (let Y = ry; Y < bot; Y++) px(X, Y, 1, 1, X > pk[0] + 2 || (sl > 1 && Y - ry > 2) ? (day ? P.snow1 : '#9aa6c8') : (day ? P.snow : '#c9d3f0'));
        if (hash(X, 33) < 0.12) px(X, bot, 1, 2 + Math.round(hash(33, X) * 4), day ? P.snow1 : '#9aa6c8'); // snow in the gullies
      }
    }
    // pines on the lower left slopes
    for (const [tx, ty] of [[0.02, 118], [0.09, 104], [0.15, 92]]) { const X0 = Math.round(tx * AW); if (ty > ridgeY(X0 + 5) + 2) spr(PINE, X0, ty, { o: P.ink, L: day ? P.leaf0 : '#2a4a2e', l: P.leaf1, T: P.wood2 }); }
    // grass by the gate
    px(0, 168, HX, 12, day ? P.grass1 : '#2f4a22'); for (let i = 0; i < HX; i += 2) px(i, 168, 1, 1, day ? P.grass0 : '#3f5f2c'); px(0, 178, HX, 2, P.grass2);
    for (let k = 0; k < 6; k++) px(2 + hash(k, 9) * 40, 171 + hash(9, k) * 6, 1, 1, [P.red, P.gold, P.cream][k % 3]);
    spr(PINE, -4, 157, { o: P.ink, L: day ? P.leaf0 : '#2a4a2e', l: P.leaf1, T: P.wood2 });
    // warm light on the rock at dawn and dusk (and a long shadow creeping up the far side at dusk)
    if (warm) {
      x.save(); x.beginPath(); m.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.clip();
      x.fillStyle = phase === 'dawn' ? 'rgba(255,170,150,0.17)' : 'rgba(255,120,70,0.2)'; x.fillRect(0, -UP, AW, UP + TOP_RAW);
      x.fillStyle = phase === 'dawn' ? 'rgba(60,40,90,0.12)' : 'rgba(50,30,80,0.22)'; x.fillRect(0, 40, AW, TOP_RAW);
      x.restore();
    }
  }
  // ---------- the hold grows: the mountain fills with life as the clan does ----------
  const GROW = [0, 15, 50, 150, 400];
  const GROW_NAME = ['a lonely outpost', 'a small settlement', 'a bustling hold', 'a great hold', 'a mountain kingdom'];
  const growStage = () => { const n = D.population(meta); let g = 0; for (let k = 0; k < GROW.length; k++) if (n >= GROW[k]) g = k; return g; };
  // windows and balconies cut into the mountain above the hall, banners, the road at the foot
  const spotMemo = new Map();
  function winSpots(g) {
    const key = `${g}:${AW}`;
    if (spotMemo.has(key)) return spotMemo.get(key);
    const HW = HWf(), nWin = [0, 5, 10, 16, 24][g], spots = [];
    for (let k = 0, tries = 0; spots.length < nWin && tries < 400; tries++, k++) {
      const wx = Math.round(HX + 6 + hash(k, 77) * (HW - 14)), top = Math.max(Math.ceil(ridgeY(wx)) + 7, HY - [0, 40, 70, 110, 160][g]), bot = HY - 8;
      if (bot - top < 6) continue;
      const wy = Math.round(top + hash(77, k) * (bot - top - 5));
      if (spots.some(([a, b]) => Math.abs(a - wx) < 8 && Math.abs(b - wy) < 8)) continue;
      if ((g >= 2) && [0.25, 0.75, 0.15, 0.38, 0.62, 0.85].some((f0) => Math.abs(HX + HW * f0 - wx) < 6 && wy > HY - 18)) continue; // leave room for banners
      spots.push([wx, wy]);
    }
    spotMemo.set(key, spots);
    return spots;
  }
  function paintFace(g, day, hood) {
    x.translate(0, UP);
    const HW = HWf();
    // the road to the gate
    if (g >= 1) { for (let X = 0; X < GX + 6; X++) { px(X, 174, 1, 3, (X % 4) ? '#9a8a78' : '#7d6e60'); if (X % 4 === 0) px(X, 174, 1, 1, '#b5a592'); } px(0, 177, GX + 6, 1, P.rock3); }
    if (g >= 2) for (const lx of [6, 20]) { px(lx, 162, 1, 12, P.ink2); px(lx - 1, 160, 3, 3, P.ink); px(lx, 161, 1, 1, day ? P.gold1 : P.fire0); if (!day) glow(lx, 161, 10); }
    // carved windows: more of them as the hold grows, lit warm at night
    const spots = winSpots(g);
    spots.forEach(([wx, wy], k) => {
      const big = g >= 3 && k % 3 === 0, lit = !day || hash(k, 5) < 0.3;
      if (big) { // a balcony: an arched alcove cut into the rock, with a stone rail
        px(wx - 1, wy - 2, 7, 10, P.ink); px(wx, wy - 3, 5, 1, P.ink);
        px(wx, wy - 2, 5, 8, lit ? (day ? '#a8682e' : '#c9732e') : '#2a1f28');
        px(wx - 2, wy + 6, 9, 1, P.rock0); px(wx - 2, wy + 7, 9, 1, P.rock3); for (let i = 0; i < 9; i += 2) px(wx - 2 + i, wy + 4, 1, 2, P.rock0);
        if (lit && !day) glow(wx + 2, wy + 1, 8);
        return;
      }
      px(wx - 1, wy - 1, 5, 6, P.ink);
      px(wx, wy, 3, 4, lit ? (day ? '#d9962e' : P.fire1) : '#2a1f28');
      if (lit) { px(wx, wy, 3, 1, day ? P.gold : P.fire0); if (!day) glow(wx + 1.5, wy + 2, 7); }
    });
    // banners in the clan's colors
    if (g >= 2) for (const f0 of g >= 4 ? [0.15, 0.38, 0.62, 0.85] : [0.25, 0.75]) {
      const bx = Math.round(HX + HW * f0), by = HY - 14;
      px(bx - 3, by - 1, 8, 1, P.wood2); px(bx - 2, by, 6, 11, P.ink); px(bx - 1, by, 4, 10, hood); px(bx - 1, by, 4, 1, P.gold); px(bx, by + 4, 2, 2, P.gold);
      px(bx - 1, by + 10, 1, 1, hood); px(bx + 2, by + 10, 1, 1, hood);
    }
    return spots;
  }
  function paintHall(stage) {
    const HW = HWf(), mat = MATS[Math.min(5, stage + (stage >= 2 ? 1 : 0)) % 6] || MATS[1];
    const wallMat = MATS[[1, 1, 2, 3, 4, 5][stage]], colMat = MATS[[1, 1, 2, 3, 3, 5][stage]];
    const FLOOR = HY + HH - 6;
    px(HX - 2, HY - 2, HW + 4, HH + 4, P.ink);
    bricks(HX, HY, HW, HH - 6, wallMat, 3);
    for (let X = 0; X < HW; X++) { const t = (X / HW) * 2 - 1, depth = Math.round(10 * (1 - Math.sqrt(1 - t * t * 0.96))) + 2; px(HX + X, HY, 1, depth, P.rock3); px(HX + X, HY + depth, 1, 1, P.ink2); }
    tiles(HX, FLOOR, HW, 6, stage >= 3 ? MATS[3] : MATS[1]);
    px(HX, FLOOR - 1, HW, 1, P.ink);
    if (stage >= 4) { px(HX + 10, FLOOR + 1, HW - 20, 3, P.red1); px(HX + 10, FLOOR + 1, HW - 20, 1, P.red); px(HX + 10, FLOOR + 4, HW - 20, 1, P.gold1); }
    px(HX - 6, FLOOR - 16, 8, 16, P.ink); px(HX - 5, FLOOR - 15, 7, 15, '#1d161c');
    const nCol = 2 + stage, colW = 3 + Math.min(4, stage), cap = stage >= 4 ? P.gold : colMat.hi;
    const colX = [];
    for (let k = 0; k < nCol; k++) {
      const cx = HX + Math.round(((k + 0.5) / nCol) * HW); colX.push(cx);
      px(cx - colW / 2 - 1, HY + 8, colW + 2, FLOOR - HY - 8, P.ink);
      px(cx - colW / 2, HY + 9, colW, FLOOR - HY - 9, colMat.col);
      px(cx - colW / 2, HY + 9, 1, FLOOR - HY - 9, colMat.hi);
      px(cx + colW / 2 - 1, HY + 9, 1, FLOOR - HY - 9, shade(colMat.col, 0.8));
      if (colMat.vein) for (let yy = HY + 14; yy < FLOOR - 4; yy += 7) px(cx - 1, yy, 2, 1, colMat.vein);
      if (stage >= 1) { px(cx - colW / 2 - 2, HY + 8, colW + 4, 3, P.ink); px(cx - colW / 2 - 1, HY + 9, colW + 2, 1, cap); px(cx - colW / 2 - 2, FLOOR - 3, colW + 4, 3, P.ink); px(cx - colW / 2 - 1, FLOOR - 2, colW + 2, 1, cap); }
    }
    if (stage >= 1) for (let k = 0; k + 1 < nCol; k += 2) { const bx = Math.round((colX[k] + colX[k + 1]) / 2); px(bx - 3, HY + 14, 7, 16, P.ink); px(bx - 2, HY + 14, 5, 14, P.red); px(bx - 2, HY + 14, 5, 1, P.gold); px(bx - 1, HY + 19, 3, 3, P.gold1); }
    if (stage >= 2) for (let k = 1; k + 1 < nCol; k += 2) {
      const sx = Math.round((colX[k] + colX[k + 1]) / 2), g = stage >= 5 ? [P.gold, P.gold1] : stage >= 3 ? ['#f1ede6', '#c8c0b5'] : [P.steel1, P.steel2];
      px(sx - 5, FLOOR - 5, 11, 5, P.ink); px(sx - 4, FLOOR - 4, 9, 3, colMat.col);
      px(sx - 4, FLOOR - 24, 9, 19, P.ink); px(sx - 3, FLOOR - 23, 7, 17, g[1]); px(sx - 3, FLOOR - 23, 7, 5, g[0]); px(sx - 3, FLOOR - 18, 7, 6, g[0]);
      px(sx + 4, FLOOR - 26, 1, 20, P.ink); px(sx + 3, FLOOR - 27, 4, 3, g[0]);
    }
    if (stage >= 5) { // the Founder's colossus
      const fx = Math.round(HX + HW / 2);
      px(fx - 12, FLOOR - 8, 25, 8, P.ink); px(fx - 11, FLOOR - 7, 23, 6, P.gold1); px(fx - 11, FLOOR - 7, 23, 1, P.gold);
      px(fx - 9, HY + 14, 19, FLOOR - HY - 22, P.ink); px(fx - 8, HY + 15, 17, FLOOR - HY - 24, P.gold1);
      px(fx - 9, HY + 13, 19, 4, P.gold); px(fx - 6, HY + 11, 13, 2, P.gold); px(fx - 1, HY + 8, 3, 3, P.gold);   // helm
      px(fx - 6, HY + 18, 13, 6, '#f6d98a'); px(fx - 4, HY + 21, 2, 1, P.ink); px(fx + 3, HY + 21, 2, 1, P.ink);    // face
      px(fx - 8, HY + 24, 17, 10, P.gold); px(fx - 6, HY + 34, 13, 8, P.gold); px(fx - 3, HY + 42, 7, 4, P.gold); px(fx - 1, HY + 46, 3, 2, P.gold); // beard
      for (let yy = HY + 26; yy < HY + 44; yy += 4) px(fx - 4, yy, 9, 1, P.gold1);
      px(fx + 10, HY + 20, 2, FLOOR - HY - 28, P.ink); px(fx + 8, HY + 17, 7, 6, P.gold); px(fx + 8, HY + 17, 7, 1, '#fff2a8'); // axe
    }
    return colX;
  }

  // ---------- room chambers ----------
  function roomRect(k) {
    const cw = Math.floor((AW - 3 * CGAP) / 2);
    const col = k % 2, row = Math.floor(k / 2);
    return { x: CGAP + col * (cw + CGAP), y: ROOMS_Y + row * (CH + CGAP), w: cw, h: CH };
  }
  function paintChamber(id, w, tier, locked) {
    const mat = MATS[tier];
    px(0, 0, w, CH, P.ink);
    if (locked) { rockFill(1, 1, w - 2, CH - 2, P.rock2, P.rock3, P.rock4, id.length * 7); return; }
    bricks(1, 1, w - 2, CH - 13, mat, id.length);
    const fy = CH - 12;
    if (['tavern', 'halls', 'library', 'storeroom', 'depot', 'brewery', 'workshop'].includes(id)) planks(1, fy, w - 2, 11);
    else if (id === 'farm') { px(1, fy, w - 2, 11, '#4a3020'); for (let i = 2; i < w - 2; i += 3) px(i, fy + 1 + (i % 2), 1, 1, '#6b4a2b'); }
    else tiles(1, fy, w - 2, 11, tier >= 3 ? MATS[3] : MATS[1]);
    px(1, fy - 1, w - 2, 1, P.ink);
    if (mat.trim) { px(1, 1, w - 2, 1, mat.trim); px(1, fy - 2, w - 2, 1, mat.trim); }
  }
  // ---------- construction ----------
  const STAGE_NAME = { survey: 'Survey', framing: 'Framing', raising: 'Raising', carving: 'Carving', finishing: 'Finishing', queued: 'Queued' };
  function scaffold(X, Y, w, h0, levels) {
    for (let k = 0; k <= 2; k++) { const sx = X + Math.round(k * (w - 2) / 2); px(sx, Y, 2, h0, P.wood2); px(sx, Y, 1, h0, P.wood1); }
    for (let l = 1; l <= levels; l++) { const by = Y + h0 - Math.round(l * h0 / (levels + 0.6)); px(X - 1, by, w + 2, 2, P.wood0); px(X - 1, by + 2, w + 2, 1, P.wood3); }
    for (let k = 0; k < 2; k++) { const sx = X + Math.round(k * (w - 2) / 2); for (let j = 0; j < h0 - 4; j += 2) px(sx + 2 + Math.round(j * ((w - 2) / 2 - 2) / (h0 - 4)), Y + 2 + j, 1, 1, P.wood3); }
  }
  function crane(X, Y, h0, by) { const sw = Math.round(Math.sin(clock * 1.2) * 2); px(X, Y, 2, h0, P.wood2); px(X, Y, 14, 2, P.wood2); px(X + 13, Y + 2, 1, by + sw - Y - 2, '#c9b89c'); px(X + 10, by + sw, 8, 5, MATS[1].b[0]); px(X + 10, by + sw, 8, 1, MATS[1].hi); }
  function stonePile(X, Y, mat) { for (const [dx, dy] of [[0, 0], [9, 0], [4, -5]]) { px(X + dx, Y + dy, 8, 5, mat.b[1]); px(X + dx, Y + dy, 8, 1, mat.hi); px(X + dx, Y + dy + 4, 8, 1, mat.m); } }
  function stakes(X, Y, w) { const step = Math.max(4, Math.floor(w / 3)); for (let i = 0; i <= w; i += step) { px(X + i, Y - 4, 1, 5, P.wood0); px(X + i - 1, Y - 5, 3, 1, P.red); } for (let i = 0; i < w; i += 2) px(X + i, Y - 2, 1, 1, '#e9e4d8'); }
  function dustPuff(X, Y, n, seed) { for (let k = 0; k < n; k++) { const a = (hash(k, seed) + clock * 0.3) % 1; px(X + hash(seed, k) * 30 - 15, Y - a * 10, 2, 2, `rgba(230,225,215,${0.5 - a * 0.45})`); } }
  function plan(X, Y) { px(X - 4, Y + 7, 6, 5, P.cream); px(X - 4, Y + 7, 6, 1, P.blue); px(X - 3, Y + 9, 4, 1, P.blue); }
  // builders on a scaffold and a block being hauled (re-facing)
  function buildCrew(X, Y, w, bp, rise, nt) {
    const fy = Y + CH - 13;
    if (bp.stage === 'survey') { stakes(X + w / 2 - 10, fy, 36); stonePile(X + w - 26, fy - 5, MATS[nt] || MATS[3]); dwarf(X + w / 2 - 6, fy - 13, anon(0), { flip: true }); plan(X + w / 2 - 6, fy - 13); }
    else if (bp.stage === 'raising') { scaffold(X + w - 44, Y + 6, 40, CH - 19, 3); dwarf(X + w - 34, Math.min(fy - 13, fy - rise - 14), anon(2), { hammer: true }); dustPuff(X + w - 30, fy - rise + 2, 6, 11); }
    else { scaffold(X + w - 22, Y + 14, 18, CH - 27, 1); }
  }
  // a new chamber cut from the rock, stage by stage
  function drawNewBuild(id, X, Y, w, bp) {
    const fy = Y + CH - 13, wallH = CH - 13;
    px(X, Y, w, CH, P.ink);
    if (bp.stage === 'survey') {
      rockFill(X + 1, Y + 1, w - 2, CH - 2, P.rock2, P.rock3, P.rock4, id.length * 7);
      const tTop = fy - 21;
      px(X + 1, tTop, w - 2, 22, '#2a2120');
      for (let i = 1; i < w - 1; i += 3) { const bump = Math.floor(hash(i, 4) * 4); px(X + i, tTop, 3, bump, P.rock3); px(X + i, tTop + bump, 3, 1, P.rock4); }
      px(X + 1, fy + 1, w - 2, 10, P.rock3); for (let i = 2; i < w - 2; i += 4) px(X + i, fy + 2 + Math.floor(hash(i, 6) * 3), 3, 1, P.rock2);
      px(X + 4, tTop, 2, 22, P.wood2); px(X + 2, tTop - 1, 16, 2, P.wood1); px(X + 14, tTop, 2, 22, P.wood2);
      for (let i = 22; i < w - 8; i += 2) { px(X + i, Y + 4, 1, 1, '#e9e4d8'); px(X + i, tTop - 2, 1, 1, '#e9e4d8'); }
      for (let j = Y + 4; j < tTop - 2; j += 2) { px(X + 22, j, 1, 1, '#e9e4d8'); px(X + w - 9, j, 1, 1, '#e9e4d8'); }
      stakes(X + 24, fy + 1, Math.max(12, w - 40)); stonePile(X + w - 28, fy - 4, MATS[1]);
      dwarf(X + 26, fy - 12, anon(0), {}); plan(X + 26, fy - 12);
      lantern(X + Math.round(w * 0.55), tTop + 1);
    } else if (bp.stage === 'framing') {
      rockFill(X + 1, Y + 1, w - 2, CH - 2, P.rock2, P.rock3, P.rock4, id.length * 7);
      px(X + 6, Y + 8, w - 12, fy - Y - 8, '#2a2120'); tiles(X + 1, fy, w - 2, 11, MATS[1]); px(X + 1, fy - 1, w - 2, 1, P.ink);
      scaffold(X + 10, Y + 10, Math.round(w * 0.5), fy - Y - 10, 2); crane(X + w - 26, Y + 6, fy - Y - 6, Y + 20); stonePile(X + w - 24, fy - 5, MATS[1]);
      dwarf(X + 20, fy - 13, anon(1), { hammer: true }); dustPuff(X + w / 2, fy - 4, 6, 3); lantern(X + Math.round(w * 0.4), Y + 5);
    } else {
      // raising and finishing: the walls climb from the floor up
      const rise = bp.stage === 'finishing' ? wallH : Math.round(wallH * Math.min(1, (bp.pct - 0.5) / 0.4));
      rockFill(X + 1, Y + 1, w - 2, CH - 2, P.rock2, P.rock3, P.rock4, id.length * 7);
      x.save(); x.beginPath(); x.rect(X, Y + wallH - rise, w, rise + 13); x.clip();
      x.drawImage(cached(`room:${id}:1:false:${w}`, w, CH, () => paintChamber(id, w, 1, false)), X, Y); x.restore();
      if (rise < wallH) { tiles(X + 1, fy, w - 2, 11, MATS[1]); px(X + 1, Y + wallH - rise, w - 2, 1, P.ink); }
      if (bp.stage === 'raising') { scaffold(X + 8, Y + 6, Math.round(w * 0.6), fy - Y - 6, 3); crane(X + w - 22, Y + 4, fy - Y - 4, Y + 10); dwarf(X + 18, Math.max(Y + 2, fy - rise - 13), anon(2), { hammer: true }); dwarf(X + Math.round(w * 0.5), fy - 13, anon(3), {}); dustPuff(X + w / 2, Y + wallH - rise + 3, 8, 9); }
      else { scaffold(X + w - 24, Y + 12, 20, fy - Y - 12, 2); for (const bx of [X + 10, X + Math.round(w / 2)]) { px(bx, Y + 4, 6, 1, P.wood2); px(bx + 1, Y + 5, 4, 8, P.purple); px(bx + 2, Y + 8, 2, 2, P.gold); } dwarf(X + Math.round(w * 0.45), fy - 13, anon(4), { flip: true }); }
      lantern(X + Math.round(w * 0.5), Y + 3);
    }
  }
  function drawRoomProps(id, X, Y, w, L) {
    const fy = Y + CH - 13; // feet line
    const byRole = (role) => meta.dwarves.filter((d) => d.role === role);
    const who = (role, k = 0) => byRole(role)[k] || null;
    switch (id) {
      case 'tavern': {
        px(X + 6, fy - 9, 34, 10, P.ink); px(X + 7, fy - 8, 32, 2, P.wood0); px(X + 7, fy - 6, 32, 6, P.wood1);
        for (let k = 0; k < 3; k++) { px(X + 10 + k * 10, fy - 11, 3, 3, P.ale); px(X + 10 + k * 10, fy - 12, 3, 1, P.foam); }
        px(X + 6, Y + 14, 34, 1, P.wood2); for (let k = 0; k < 6; k++) px(X + 8 + k * 5, Y + 10, 3, 4, [P.green, P.ale, P.red, P.cream][k % 4]);
        const ent = meta.dwarves.filter((d) => d.role === 'skald');
        dwarf(X + 12, fy - 13, meta.dwarves[1] || anon(1), { mug: true, bob: true });
        if (meta.dwarves.length > 3) dwarf(X + 28, fy - 13, meta.dwarves[3] || anon(3), { mug: true, bob: true, flip: true });
        if (ent[0]) dwarf(X + w - 16, fy - 13, ent[0], { lute: true, bob: true, flip: true });
        spr(BARREL, X + w - 30, fy - 8, barrelMap);
        lantern(X + w / 2, Y + 6);
        break;
      }
      case 'brewery': {
        spr(BARREL, X + 6, fy - 8, barrelMap); spr(BARREL, X + 15, fy - 8, barrelMap); spr(BARREL, X + 10, fy - 16, barrelMap);
        px(X + 34, fy - 16, 20, 17, P.ink); px(X + 35, fy - 15, 18, 15, '#c97a3a'); px(X + 35, fy - 15, 18, 2, '#e8a060'); px(X + 41, fy - 22, 6, 7, P.ink); px(X + 42, fy - 21, 4, 6, '#c97a3a');
        fire(X + 38, fy - 2, 12);
        for (let k = 0; k < 3; k++) { const p0 = (clock * 0.5 + k / 3) % 1; px(X + 44 + Math.sin(k * 4) * 3, fy - 24 - p0 * 10, 2, 2, `rgba(230,230,235,${0.6 * (1 - p0)})`); }
        if (who('farmer', 1)) dwarf(X + w - 16, fy - 13, who('farmer', 1), { bob: true, flip: true });
        glow(X + 44, fy - 4, 18);
        break;
      }
      case 'smelter': {
        px(X + 6, fy - 22, 26, 23, P.ink); bricks(X + 7, fy - 21, 24, 22, MATS[1], 5);
        px(X + 12, fy - 11, 14, 11, P.ink); fire(X + 13, fy - 5, 12);
        px(X + 14, fy - 30, 10, 9, P.ink); bricks(X + 15, fy - 29, 8, 8, MATS[1], 9);
        for (let k = 0; k < 3; k++) { const p0 = (clock * 0.6 + k / 3) % 1; px(X + 18 + Math.sin(k * 3) * 3, fy - 32 - p0 * 10, 2, 2, `rgba(200,200,210,${0.6 * (1 - p0)})`); }
        for (let k = 0; k < 4; k++) { px(X + 40 + k * 7, fy - 3, 6, 3, P.ink); px(X + 41 + k * 7, fy - 2, 4, 1, k % 2 ? '#d9823b' : P.steel1); }
        glow(X + 19, fy - 5, 24);
        if (who('smith')) dwarf(X + w - 16, fy - 13, who('smith'), { flip: true });
        break;
      }
      case 'forge': {
        spr(ANVIL, X + 24, fy - 5, { o: P.ink, S: P.steel2, s: P.steel1 });
        for (let k = 0; k < 5; k++) { const sp = (clock * 2 + k / 5) % 1; if (sp < 0.7) px(X + 30 + Math.cos(k * 1.7) * sp * 12, fy - 7 - sp * 10 + sp * sp * 8, 1, 1, k % 2 ? P.fire0 : P.fire1); }
        dwarf(X + 12, fy - 13, who('smith') || anon(2), { hammer: true });
        px(X + w - 30, Y + 12, 26, 2, P.wood2); for (let k = 0; k < 4; k++) { px(X + w - 28 + k * 6, Y + 14, 1, 12, P.steel1); px(X + w - 29 + k * 6, Y + 14, 3, 3, P.steel0); }
        torch(X + w - 8, Y + 22);
        break;
      }
      case 'workshop': {
        px(X + 8, fy - 7, 34, 3, P.ink); px(X + 9, fy - 7, 32, 2, P.wood0); px(X + 11, fy - 4, 2, 5, P.wood2); px(X + 37, fy - 4, 2, 5, P.wood2);
        const id0 = D.slotGood(meta, 0, R0); const col = id0 ? D.LAYERS[D.GOOD[id0].metal].color : P.steel1;
        px(X + 18, fy - 10, 8, 3, col); px(X + 28, fy - 9, 4, 2, P.gold);
        if (who('smith', 1)) dwarf(X + w - 18, fy - 13, who('smith', 1), { hammer: true, flip: true });
        lantern(X + 24, Y + 6);
        break;
      }
      case 'depot': {
        spr(CRATE, X + 6, fy - 7, crateMap); spr(CRATE, X + 14, fy - 7, crateMap); spr(CRATE, X + 10, fy - 14, crateMap);
        D.PEOPLES.forEach((Pp, k) => { if (!D.peopleUnlocked(meta, Pp.id)) return; const fx = X + 34 + k * 12; px(fx, Y + 8, 1, 24, P.wood2); px(fx + 1, Y + 8, 7, 5, Pp.color); px(fx + 1, Y + 12, 7, 1, shade(Pp.color)); });
        lantern(X + w - 12, Y + 6);
        break;
      }
      case 'storeroom': {
        spr(CRATE, X + 6, fy - 7, crateMap); spr(CRATE, X + 15, fy - 7, crateMap); spr(CRATE, X + 24, fy - 7, crateMap); spr(CRATE, X + 10, fy - 14, crateMap); spr(CRATE, X + 19, fy - 14, crateMap);
        for (let k = 0; k < 3; k++) { px(X + 40 + k * 6, fy - 6, 5, 7, P.ink); px(X + 41 + k * 6, fy - 5, 3, 5, '#d9c08a'); }
        px(X + w - 16, fy - 4, 10, 5, P.ink); px(X + w - 15, fy - 3, 8, 3, P.gold1); px(X + w - 15, fy - 3, 8, 1, P.gold);
        lantern(X + w / 2, Y + 6);
        break;
      }
      case 'halls': {
        for (let k = 0; k < 2; k++) { const bx = X + 6 + k * 24; px(bx, fy - 5, 20, 6, P.ink); px(bx + 1, fy - 4, 18, 4, P.wood1); px(bx + 1, fy - 6, 6, 2, P.cream); px(bx + 7, fy - 6, 12, 2, [P.red, P.blue][k]); }
        px(X + w - 22, fy - 18, 18, 19, P.ink); bricks(X + w - 21, fy - 17, 16, 18, MATS[1], 4); px(X + w - 17, fy - 8, 8, 8, P.ink); fire(X + w - 16, fy - 4, 6);
        glow(X + w - 13, fy - 5, 22);
        break;
      }
      case 'guard': {
        for (let k = 0; k < 3; k++) { const rx = X + 8 + k * 7; px(rx, Y + 12, 1, 22, P.wood2); px(rx - 1, Y + 10, 3, 3, P.steel0); }
        px(X + 30, Y + 12, 10, 12, P.ink); px(X + 31, Y + 13, 8, 10, '#b8c4d6'); px(X + 34, Y + 13, 2, 10, P.red); px(X + 31, Y + 17, 8, 2, P.red);
        const gs = byRole('guard');
        dwarf(X + w - 30, fy - 13, gs[0] || anon(0), {}); if (gs[1]) dwarf(X + w - 16, fy - 13, gs[1], { flip: true });
        torch(X + w - 6, Y + 18);
        break;
      }
      case 'jail': {
        px(X + 4, Y + 8, w - 8, CH - 20, '#1c1614');
        const pr = D.prisonerCount(meta);
        for (let k = 0; k < Math.min(4, pr); k++) spr(GOBLIN, X + 8 + k * 14, fy - 7, { o: P.ink, G: '#6abf4b', g: '#3f7f3a', r: P.red });
        for (let k = X + 4; k < X + w - 4; k += 5) px(k, Y + 8, 1, CH - 20, P.steel2);
        px(X + 4, Y + 8, w - 8, 2, P.steel2);
        torch(X + w / 2, Y + 4);
        break;
      }
      case 'library': {
        for (let r0 = 0; r0 < 3; r0++) { px(X + 4, Y + 10 + r0 * 9, 40, 1, P.wood2); for (let k = 0; k < 13; k++) px(X + 5 + k * 3, Y + 4 + r0 * 9, 2, 6, [P.red, P.blue, P.green, P.ale, P.purple][(k + r0 * 2) % 5]); }
        px(X + w - 30, fy - 6, 20, 3, P.wood0); px(X + w - 28, fy - 3, 2, 4, P.wood2); px(X + w - 14, fy - 3, 2, 4, P.wood2); px(X + w - 22, fy - 9, 2, 3, P.cream); px(X + w - 22, fy - 10, 2, 1, P.fire1);
        glow(X + w - 21, fy - 9, 16);
        if (who('skald')) dwarf(X + w - 16, fy - 13, who('skald'), { book: true, flip: true });
        break;
      }
      case 'museum': {
        const shown = D.displayed(meta), n = 4;
        for (let k = 0; k < n; k++) {
          const px0 = X + 8 + k * ((w - 16) / n);
          px(px0, fy - 8, 9, 9, P.ink); px(px0 + 1, fy - 7, 7, 7, '#e6e0d6'); px(px0 + 1, fy - 7, 7, 1, '#ffffff');
          if (k < shown.length) { const c0 = [P.gold, P.crys, P.fire2, '#c69bff'][k % 4]; px(px0 + 2, fy - 14, 5, 6, P.ink); px(px0 + 3, fy - 13, 3, 4, c0); glow(px0 + 4, fy - 11, 10); }
        }
        break;
      }
      case 'infirmary': {
        // cots with the wounded, a herb shelf and a kettle
        const hurt = meta.dwarves.filter(D.isHurt);
        for (let k = 0; k < 3; k++) {
          const bx = X + 4 + k * 16;
          px(bx, fy - 5, 14, 6, P.ink); px(bx + 1, fy - 4, 12, 4, P.wood1); px(bx + 1, fy - 6, 4, 2, P.cream); px(bx + 5, fy - 6, 8, 2, '#d9d3c7');
          const d = hurt[k];
          if (d) { px(bx + 1, fy - 8, 3, 2, '#f2c79b'); px(bx + 1, fy - 9, 3, 1, d.helm || P.steel1); px(bx + 4, fy - 7, 1, 1, d.beard); px(bx + 5, fy - 7, 8, 1, d.hood); if (Math.sin(clock * 1.5 + k) > 0.6) px(bx + 3, fy - 13, 2, 2, 'rgba(255,255,255,0.6)'); }
        }
        px(X + w - 20, Y + 10, 16, 1, P.wood2); for (let k = 0; k < 4; k++) px(X + w - 19 + k * 4, Y + 6, 3, 4, [P.green, '#8fbf6a', P.ale, '#c69bff'][k]);
        px(X + w - 14, fy - 6, 7, 6, P.ink); px(X + w - 13, fy - 5, 5, 4, P.steel1); fire(X + w - 13, fy - 1, 5);
        lantern(X + w / 2 + 4, Y + 4);
        break;
      }
      case 'tomb': {
        // a sarcophagus for each of the honored dead (the greatest gilded), candles burning
        const lay = D.entombed(meta).slice(-4);
        const n = Math.max(2, lay.length);
        for (let k = 0; k < n; k++) {
          const sx = X + 4 + k * Math.floor((w - 8) / n), rec = lay[k];
          const top = rec ? (rec.renown >= 70 ? P.gold : rec.renown >= 15 ? '#c9c2b8' : '#8a8178') : '#3a332e';
          px(sx, fy - 7, 13, 8, P.ink); px(sx + 1, fy - 6, 11, 6, rec ? '#9a8f88' : '#2a2420'); px(sx + 1, fy - 8, 11, 2, top);
          if (rec) { px(sx + 5, fy - 4, 3, 1, P.ink2); px(sx + 6, fy - 5, 1, 3, P.ink2); }
        }
        for (const cx of [X + 3, X + w - 5]) { px(cx, fy - 4, 2, 5, P.cream); px(cx, fy - 6, 2, 2, Math.sin(clock * 6 + cx) > 0 ? P.fire1 : P.fire0); glow(cx + 1, fy - 5, 10); }
        if (D.unburied(meta)) for (let k = 0; k < Math.min(3, D.unburied(meta)); k++) px(X + 10 + k * 12, Y + 12, 8, 3, '#5a4a40');
        break;
      }
      case 'guildhall': {
        // a company banner for each charter, a long table, and the masters at it
        const cs = Object.keys(meta.companies || {});
        const cols = [P.red, P.blue, P.green, P.ale, P.purple, '#d9823b', '#3fbf8f', P.gold, '#c69bff', '#8a6a4a', '#7a8aa0'];
        for (let k = 0; k < Math.min(6, Math.max(2, cs.length)); k++) {
          const bx = X + 6 + k * 9, on = k < cs.length, c0 = on ? cols[D.ROLES.findIndex((r0) => r0.id === cs[k]) % cols.length] : '#5a4a40';
          px(bx, Y + 6, 7, 1, P.wood2); px(bx + 1, Y + 7, 5, 11, P.ink); px(bx + 2, Y + 7, 3, 9, c0); px(bx + 3, Y + 16, 1, 2, c0);
          if (on) px(bx + 3, Y + 10, 1, 2, P.gold);
        }
        px(X + 8, fy - 6, w - 30, 3, P.ink); px(X + 9, fy - 6, w - 32, 2, P.wood0); px(X + 11, fy - 3, 2, 4, P.wood2); px(X + w - 26, fy - 3, 2, 4, P.wood2);
        px(X + 16, fy - 8, 3, 2, P.ale); px(X + 26, fy - 8, 4, 1, P.cream);
        const ms = cs.map((r0) => D.masterOf(meta, r0)).filter(Boolean);
        if (ms[0]) dwarf(X + w - 18, fy - 13, ms[0], { flip: true });
        if (ms[1]) dwarf(X + w - 30, fy - 13, ms[1], { bob: true });
        lantern(X + w / 2, Y + 4);
        break;
      }
      case 'runehall': {
        px(X + w / 2 - 8, fy - 26, 16, 27, P.ink); px(X + w / 2 - 7, fy - 25, 14, 26, '#6b7380');
        const on = Math.sin(clock * 2) > -0.3 ? '#7dffc4' : '#3fbf8f';
        px(X + w / 2 - 4, fy - 20, 8, 1, on); px(X + w / 2 - 1, fy - 20, 2, 14, on); px(X + w / 2 - 4, fy - 10, 8, 1, on);
        lights.push([X + w / 2, fy - 14, 20]);
        if (who('skald', 1)) dwarf(X + 6, fy - 13, who('skald', 1), { hammer: true });
        break;
      }
      case 'farm': {
        const crops = R0.farm.crops;
        for (let k = 0; k < 8; k++) {
          const mx = X + 5 + k * 6, c0 = crops.length ? D.CROP[crops[k % crops.length]].color : '#c98a5c';
          px(mx + 1, fy - 3, 1, 4, '#e9e2d4'); px(mx - 1, fy - 5, 5, 2, P.ink); px(mx, fy - 5, 3, 1, c0);
          if (Math.sin(clock * 2 + k) > 0.4) px(mx + 1, fy - 7, 1, 1, '#fff6c4');
        }
        lights.push([X + 26, fy - 4, 26]);
        if (crops.includes('goats')) { const gx0 = X + w - 26 + (Math.sin(clock * 0.5) > 0 ? 1 : 0); spr(['..o.o', '.oWWWo', 'oWWWWo', '.o..o.'], gx0, fy - 3, { o: P.ink, W: '#e9e2d4' }); }
        if (crops.includes('bees')) { px(X + w - 14, fy - 7, 7, 8, P.ink); px(X + w - 13, fy - 6, 5, 6, '#c98a2c'); px(X + w - 13, fy - 4, 5, 1, P.wood2); if (Math.sin(clock * 5) > 0) px(X + w - 10, fy - 11, 1, 1, P.gold); }
        if (who('farmer')) dwarf(X + w - 34, fy - 13, who('farmer'), { bob: true });
        break;
      }
    }
  }

  // ---------- mine layers ----------
  function paintLayer(i, open) {
    const L = D.layer(i);
    const w = AW, c1 = L.rock[0], c2 = L.rock[1];
    rockFill(0, 0, w, LAYER_H, shadeUp(c1), c1, c2, i * 31 + 5);
    if (!open) { px(0, 0, w, LAYER_H, 'rgba(10,6,12,0.55)'); return; }
    px(3, 12, w - 6, 38, P.ink); px(4, 13, w - 8, 36, '#1d161c');
    for (let i2 = 0; i2 < w - 8; i2 += 2) if (hash(i2, i) < 0.5) px(4 + i2, 13, 1, 3, '#2a2129');
    for (let k = 0; k < 18; k++) { const vx = 6 + hash(k, i + 40) * (w - 12), vy = k % 2 ? 51 + hash(i, k) * 6 : 2 + hash(i, k) * 8; px(vx, vy, 2, 2, L.color); }
    for (const bx of [w * 0.15, w * 0.5, w * 0.85]) { const b = Math.round(bx); px(b, 13, 4, 36, P.wood2); px(b + 1, 13, 1, 36, P.wood1); px(b - 6, 12, 16, 3, P.wood1); px(b - 6, 12, 16, 1, P.wood0); }
    px(4, 47, w - 8, 1, P.wood2); for (let i2 = 6; i2 < w - 6; i2 += 6) px(i2, 48, 3, 1, P.wood3);
  }
  function drawFoe(fo, X, Y) {
    const big = /troll|horror|wyrm|Hollow|Nameless/i.test(fo.name || '');
    const map = { o: P.ink, G: fo.col, g: shade(fo.col), r: P.red };
    if (fo.kind === 'spider' || fo.kind === 'crawler') spr(SPIDER, X, Y + 2, map);
    else if (big) spr(TROLL, X - 1, Y - 2, map);
    else spr(GOBLIN, X, Y, map);
  }

  // ---------- frame ----------
  let canNow = new Set(); // what the hold can pay for right now: marked with a small arrow
  const floats = [], foes = [];
  let veil = null, flash = 0; // a layer just reached, still behind its last wall of rock
  let grit = []; // sparks where picks strike
  const VEIN_HITS = 5;
  let vein = null, arriving = null;
  let nextVeinAt = performance.now() + D.veinGap(meta, true) * 1000;
  let clock = 0, last = performance.now(), raf = 0, shake = 0;
  let labels = [], tagsAt = '';
  let R0 = D.rates(meta);
  const darkC = document.createElement('canvas');
  const label = (text, ax, ay, size, color, align = 'left') => labels.push({ text, ax, ay, size, color, align });
  function draw() {
    const nowp = performance.now();
    const dt = Math.min(0.1, (nowp - last) / 1000); last = nowp; clock += dt;
    if (page) { raf = requestAnimationFrame(draw); return; }
    R0 = D.rates(meta);
    const top = Math.round(scroller.scrollTop / U) - UP; // in scene pixels: negative while looking up the mountain
    labels = []; lights = [];
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, AW, AH);
    const sx = shake && !calmMotion() ? Math.round((Math.random() - 0.5) * shake / U) : 0;
    shake = Math.max(0, shake - dt * 20);
    x.translate(sx, -top);
    const phase = phaseNow(), day = phase === 'day', warm = phase === 'dawn' || phase === 'dusk';
    const vis = (y0, h0) => y0 < top + AH && y0 + h0 > top;
    // mountain and hall
    if (vis(-UP, TOP_H + UP)) {
      x.save(); x.translate(0, -CUT); lyOff = -CUT;
      x.drawImage(cached(`mtn:${phase}:${AW}`, AW, UP + TOP_RAW, () => paintMountain(phase)), 0, -UP);
      // clouds
      if (day || warm) { const cc = phase === 'dawn' ? ['#f7c9c0', '#c98aa0'] : phase === 'dusk' ? ['#f29a7a', '#9a4f78'] : ['#fff', '#dfe9f2'];
        for (const [cx, cy] of [[AW * 0.04, 50], [AW * 0.1, -70], [AW * 0.8, -205], [AW * 0.2, -170]]) { const cx2 = Math.round(cx + (clock * 2) % 30); px(cx2, cy, 18, 4, cc[0]); px(cx2 + 4, cy - 3, 9, 3, cc[0]); px(cx2 + 1, cy + 3, 16, 1, cc[1]); } }
      for (let k = 0; k < 3; k++) { const my = -40 - k * 9, mx = ((clock * (3 + k) + k * 70) % (AW + 80)) - 60; px(mx, my, 50 + k * 10, 3, `rgba(255,${warm ? 220 : 255},${warm ? 210 : 255},${day ? 0.32 : warm ? 0.22 : 0.12})`); px(mx + 8, my - 2, 30, 2, `rgba(255,255,255,${day ? 0.22 : warm ? 0.14 : 0.08})`); }
      // forge smoke from the peak vents
      { const vx = Math.round(AW * 0.8), vy = Math.ceil(ridgeY(vx)) + 2; px(vx, vy, 3, 4, P.ink);
        for (let k = 0; k < 4; k++) { const p0 = (clock * 0.18 + k / 4) % 1; px(vx + Math.sin(p0 * 6 + k) * 3 + p0 * 10, vy - 2 - p0 * 22, 2 + p0 * 3, 2 + p0 * 3, `rgba(220,220,228,${0.5 * (1 - p0)})`); } }
      // the hold grows: windows, balconies, banners, road
      const g = growStage(), clanHood = (meta.founder && meta.dwarves.find((d) => d.id === meta.founder.dwarfId) || meta.dwarves[0] || { hood: P.red }).hood || P.red;
      x.drawImage(cached(`face:${g}:${day}:${AW}:${clanHood}`, AW, UP + TOP_RAW, () => paintFace(g, day, clanHood)), 0, -UP); // windows are lit from dusk to dawn
      // a dwarf steps out on a balcony now and then
      if (g >= 3) winSpots(g).filter((_, k) => k % 3 === 0).slice(0, 4).forEach(([wx, wy], k) => {
        if (Math.sin(clock * 0.35 + k * 2.1) < 0.1) return;
        const d = anon(k + 5), bx = wx + 1, by = wy - 1; // a small figure at the rail: helm, face, beard, hood
        px(bx, by, 3, 1, P.steel1); px(bx, by + 1, 3, 1, P.skin); px(bx, by + 2, 3, 2, d.beard); px(bx - (k % 2 ? 0 : 0), by + 4, 3, 1, d.hood);
        px(wx - 2, wy + 4, 9, 1, P.rock0); for (let i = 0; i < 9; i += 2) px(wx - 2 + i, wy + 5, 1, 1, P.rock0); // the rail in front
      });
      // the peak: a flag once the hold is known, a beacon fire for a great one
      { const pk = M().slice(0, -2).reduce((a, b) => (b[1] < a[1] ? b : a)), pkx = Math.round(pk[0]), pky = Math.round(pk[1]);
        if (g >= 4) { px(pkx - 3, pky - 3, 7, 3, P.ink); px(pkx - 2, pky - 3, 5, 2, P.rock2); fire(pkx - 2, pky - 7, 5); for (let k = 0; k < 3; k++) { const p0 = (clock * 0.25 + k / 3) % 1; px(pkx + p0 * 8, pky - 10 - p0 * 16, 2 + p0 * 2, 2 + p0 * 2, `rgba(200,200,210,${0.5 * (1 - p0)})`); } glow(pkx, pky - 6, 16); }
        else if (g >= 2) { px(pkx, pky - 12, 1, 12, P.ink2); const wv = Math.sin(clock * 4) > 0 ? 1 : 0; px(pkx + 1, pky - 12, 7, 4, clanHood); px(pkx + 1, pky - 12, 7, 1, P.gold); px(pkx + 8, pky - 11 + wv, 1, 2, clanHood); } }
      // ravens fly in and out of a roost above the hall: one always, more while parties are out on the road
      { const out0 = meta.exped && meta.exped.parties ? meta.exped.parties.length : 0;
        const rsx = Math.round(AW * 0.45), rsy = HY - 9;
        px(rsx - 6, rsy + 2, 13, 1, P.rock0); px(rsx - 6, rsy + 3, 13, 1, P.rock3); px(rsx - 3, rsy, 7, 2, P.wood2); px(rsx - 2, rsy + 1, 5, 1, P.wood1); // a ledge with a nest of sticks
        const bird = (bx, by, flap, left) => { bx = Math.round(bx); by = Math.round(by); px(bx, by, 3, 1, P.ink); px(bx + (left ? 1 : 0), by + 1, 2, 1, P.ink); const wy = flap ? -1 : 1; px(bx - 2, by + wy, 2, 1, P.ink); px(bx + 3, by + wy, 2, 1, P.ink); px(left ? bx - 1 : bx + 3, by, 1, 1, P.gold1); };
        const n = 1 + Math.min(2, out0);
        for (let k = 0; k < n; k++) {
          const T = 16 + k * 3, ph = ((clock + k * 6.3) % T) / T;
          if (ph < 0.12) { // perched on the ledge
            const bx = rsx - 4 + k * 4; px(bx, rsy - 2, 3, 2, P.ink); px(bx + (k % 2 ? -1 : 3), rsy - 2, 1, 1, P.gold1); continue;
          }
          const out = ph < 0.5, t = out ? (ph - 0.12) / 0.38 : 1 - (ph - 0.5) / 0.5;
          // out over the road to the west and back again, rising in an arc
          const bx = rsx + (-30 - rsx) * t, by = rsy - 4 - Math.sin(t * Math.PI) * (26 + k * 8) + t * 18;
          bird(bx, by, Math.sin(clock * 12 + k) > 0, out);
        }
      }
      const hs = meta.rooms.greathall;
      x.drawImage(cached(`hall:${hs}:${AW}`, AW, TOP_RAW, () => paintHall(hs)), 0, 0);
      const hb = D.buildOf(meta, 'greathall'), hbp = hb && hb.start != null ? D.buildProgress(hb) : null;
      if (hbp) { const cut = Math.round((HH + 4) * hbp.pct); x.save(); x.beginPath(); x.rect(HX - 2, HY - 2, HWf() + 4, cut); x.clip(); x.drawImage(cached(`hall:${hs + 1}:${AW}`, AW, TOP_RAW, () => paintHall(hs + 1)), 0, 0); x.restore(); }
      drawGate(meta.rooms.gatehouse);
      // guards at the gate
      if (g >= 1) { const gs = meta.dwarves.filter((d) => d.role === 'guard' && !d.away && !D.isHurt(d)); [GX + 12, GX - 22].slice(0, g >= 3 ? 2 : 1).forEach((gx, k) => { const gd = gs[k] || { ...anon(k + 7), hood: '#6b7380' }; dwarf(gx, GB - 14, gd, { flip: k === 0 }); px(k === 0 ? gx - 1 : gx + 10, GB - 18, 1, 18, P.wood2); px(k === 0 ? gx - 2 : gx + 9, GB - 20, 3, 2, P.steel0); }); }
      // fireflies drift about the gate at dusk (a few linger into the night)
      if (phase === 'dusk' || phase === 'night') {
        const n = phase === 'dusk' ? 18 : 6;
        for (let k = 0; k < n; k++) {
          const bx = 4 + hash(k, 61) * (HX + 10), by = 138 + hash(61, k) * 34;
          const fx = bx + Math.sin(clock * (0.4 + hash(k, 62) * 0.5) + k) * 7, fy = by + Math.sin(clock * (0.6 + hash(k, 63) * 0.6) + k * 2) * 4;
          const lit = Math.sin(clock * (1.6 + hash(k, 64) * 1.4) + k * 1.7);
          if (lit < -0.2) continue;
          const a = Math.min(1, (lit + 0.2) * 1.2);
          px(fx - 2, fy - 1, 5, 3, `rgba(210,255,110,${0.16 * a})`); px(fx - 1, fy - 2, 3, 5, `rgba(210,255,110,${0.16 * a})`);
          px(fx - 1, fy - 1, 3, 3, `rgba(225,255,140,${0.35 * a})`); px(fx, fy, 1, 1, `rgba(250,255,190,${a})`);
        }
      }
      const gb = D.buildOf(meta, 'gatehouse'), gbp = gb && gb.start != null ? D.buildProgress(gb) : null;
      if (gbp) { const top = 86, bot = GB + 2, cut = Math.round((bot - top) * gbp.pct); x.save(); x.beginPath(); x.rect(0, top, HX - 3, cut); x.clip(); drawGate(meta.rooms.gatehouse + 1); x.restore(); scaffold(GX - 24, top + cut, 48, Math.max(6, bot - top - cut), 2); dustPuff(GX, top + cut + 2, 6, 5); }
      // hall life: braziers, chandeliers, dwarves
      const HW = HWf(), FLOOR = HY + HH - 6, nCol = 2 + hs;
      if (hs >= 3) for (let k = 0; k < nCol; k++) { const bx = HX + Math.round(((k + 0.5) / nCol) * HW) + 6; if (bx > HX + HW - 4) continue; px(bx - 2, FLOOR - 6, 5, 6, P.ink); px(bx - 1, FLOOR - 5, 3, 4, P.steel2); fire(bx - 1, FLOOR - 9, 3); glow(bx, FLOOR - 8, 12); }
      else { torch(HX + 12, HY + 34); torch(HX + HW - 14, HY + 34); }
      if (hs >= 4) for (const f0 of [0.3, 0.7]) { const ccx = Math.round(HX + HW * f0); px(ccx, HY + 8, 1, 10, P.ink2); px(ccx - 6, HY + 18, 13, 2, P.ink); px(ccx - 5, HY + 18, 11, 1, P.gold1); for (const d0 of [-5, 0, 5]) { px(ccx + d0, HY + 16, 1, 2, P.cream); px(ccx + d0, HY + 15, 1, 1, P.fire1); } glow(ccx, HY + 19, 18); }
      if (hs >= 5) { const fx = Math.round(HX + HW / 2); const eye = Math.sin(clock * 2) > -0.5 ? '#fff2a8' : P.gold; px(fx - 4, HY + 21, 2, 1, eye); px(fx + 3, HY + 21, 2, 1, eye); glow(fx, HY + 36, 34); }
      // the hall fills up as the hold grows: stores by the door, a long table, lanterns, a feast
      if (g >= 1) { spr(CRATE, HX + 4, FLOOR - 8, crateMap); spr(BARREL, HX + 13, FLOOR - 9, barrelMap); if (g >= 2) spr(CRATE, HX + 5, FLOOR - 16, crateMap); }
      const tables = g >= 4 ? [0.38, 0.7] : g >= 2 ? [0.55] : [];
      for (const f0 of tables) {
        const tx = Math.round(HX + HW * f0) - 16;
        [0, 1, 2].forEach((k) => dwarf(tx + 2 + k * 11, FLOOR - 19, anon(k + Math.round(f0 * 10)), { mug: k === 1, bob: true }));
        px(tx - 1, FLOOR - 10, 36, 4, P.ink); px(tx, FLOOR - 9, 34, 2, P.wood0); px(tx, FLOOR - 7, 34, 1, P.wood2);
        px(tx + 2, FLOOR - 6, 2, 6, P.wood2); px(tx + 30, FLOOR - 6, 2, 6, P.wood2);
        for (let k = 0; k < 4; k++) { px(tx + 4 + k * 8, FLOOR - 12, 2, 2, k % 2 ? P.ale : P.cream); if (k % 2) px(tx + 4 + k * 8, FLOOR - 13, 2, 1, P.foam); }
        if (g >= 4) { px(tx + 14, FLOOR - 14, 6, 3, P.ink); px(tx + 15, FLOOR - 13, 4, 2, '#c9733a'); }
      }
      if (g >= 3) { // a string of lanterns across the hall
        for (let X = HX + 6; X < HX + HW - 6; X++) px(X, HY + 14 + Math.round(3 * Math.sin(((X - HX) / (HW - 12)) * Math.PI)), 1, 1, P.ink2);
        for (let k = 1; k < 8; k++) { const lx = Math.round(HX + 6 + (k / 8) * (HW - 12)), ly = HY + 15 + Math.round(3 * Math.sin((k / 8) * Math.PI)); px(lx - 1, ly, 3, 3, P.ink); px(lx, ly + 1, 1, 1, Math.sin(clock * 3 + k) > -0.6 ? P.fire0 : P.fire1); glow(lx, ly + 1, 7); }
      }
      if (g >= 4) { const mx = Math.round(HX + HW * 0.15); px(mx - 4, FLOOR - 3, 16, 3, P.ink); px(mx - 3, FLOOR - 2, 14, 2, P.wood1); dwarf(mx, FLOOR - 17, anon(9), { lute: true, bob: true }); }
      const nWalk = [4, 6, 9, 12, 15][g];
      const walkers = meta.dwarves.filter((d) => !meta.founder || d.id !== meta.founder.dwarfId).slice(0, nWalk);
      const folk = Math.max(0, Math.min(nWalk - walkers.length, Math.floor(Object.values(meta.companies || {}).reduce((a, c) => a + c.workers, 0) / 4)));
      for (let k = 0; k < folk; k++) walkers.push({ ...anon(k + 11), id: 500 + k * 13 });
      walkers.forEach((d, k) => { const sp = 6 + (d.id % 4) * 2, span = HW - 24, t = (clock * sp + d.id * 37) % (span * 2); dwarf(HX + 8 + (t < span ? t : span * 2 - t), FLOOR - 14 - (k % 3 === 2 ? 2 : 0), d, { flip: t >= span, bob: k % 4 === 1 }); });
      // caravans by the foot of the mountain
      const here = D.PEOPLES.filter((Pp) => { const c0 = meta.caravans && meta.caravans[Pp.id]; return c0 && c0.last && D.now() - c0.last.at < 6 * 3600000; });
      here.slice(0, g >= 3 ? 2 : 1).forEach((Pp, k) => {
        let wx = 2 - k * 15; if (arriving && arriving.pid === Pp.id) wx = Math.min(wx, -30 + arriving.t * 10);
        spr(['....oooooo....', '...oCCCCCCo...', '..oCCCCCCCCo..', '.oWWWWWWWWWWo.', '.oWwwwwwwwwWo.', '.oooooooooooo.', '..oKo....oKo..'], wx, 160, { o: P.ink, C: Pp.color, W: P.wood1, w: P.wood0, K: P.ink2 });
      });
      if (hbp) { const HW0 = HWf(), cut = Math.round((HH + 4) * hbp.pct); scaffold(HX + 6, HY - 2 + cut, HW0 - 12, Math.max(8, HH - cut - 4), 3); dwarf(HX + Math.round(HW0 * 0.35), Math.min(HY + HH - 20, HY + cut - 12), anon(2), { hammer: true }); dustPuff(HX + HW0 / 2, HY + cut, 9, 4); }
      label(hbp ? `Great Hall · ${STAGE_NAME[hbp.stage]} ${Math.round(hbp.pct * 100)}% · ${D.fmtDur(hbp.left)}` : hs ? `Great Hall · ${D.GRAND_STAGES.greathall[hs - 1]}` : 'Great Hall', HX + 3, HY + 6 - CUT, 10, hbp ? '#ffbf3a' : '#f5e6c8');
      if (gbp) label(`Gatehouse · ${STAGE_NAME[gbp.stage]} ${Math.round(gbp.pct * 100)}% · ${D.fmtDur(gbp.left)}`, 3, 84 - CUT, 9, '#ffbf3a');
      x.restore(); lyOff = 0;
    }
    // rooms
    ROOM_LIST.forEach((id, k) => {
      const r = roomRect(k);
      if (!vis(r.y, r.h)) return;
      const L = meta.rooms[id], locked = !D.roomUnlocked(meta, id), tier = locked ? 0 : roomTier(L);
      const B = !locked && D.buildOf(meta, id), bp = B && B.start != null ? D.buildProgress(B) : null;
      if (bp && B.kind === 'new') drawNewBuild(id, r.x, r.y, r.w, bp);
      else {
        x.drawImage(cached(`room:${id}:${tier}:${locked}:${r.w}`, r.w, CH, () => paintChamber(id, r.w, tier, locked)), r.x, r.y);
        // re-facing: the new stone climbs the wall from the floor up
        if (bp && B.kind === 'reface') { const nt = roomTier(L + 1), rise = Math.round((CH - 13) * bp.pct); x.save(); x.beginPath(); x.rect(r.x, r.y + CH - 13 - rise, r.w, rise + 13); x.clip(); x.drawImage(cached(`room:${id}:${nt}:false:${r.w}`, r.w, CH, () => paintChamber(id, r.w, nt, false)), r.x, r.y); x.restore(); if (rise > 0 && rise < CH - 13) px(r.x + 1, r.y + CH - 13 - rise, r.w - 2, 1, P.ink); }
        if (!locked && L > 0) drawRoomProps(id, r.x, r.y, r.w, L);
        else if (!locked && !B) { label('Not built yet', r.x + r.w / 2, r.y + CH / 2 + 8, 9, 'rgba(255,255,255,.65)', 'center'); }
        if (bp && B.kind === 'reface') buildCrew(r.x, r.y, r.w, bp, (CH - 13) * bp.pct, roomTier(L + 1));
      }
      if (B && !bp && !locked) label('Waiting for builders', r.x + r.w / 2, r.y + CH / 2 + 8, 9, 'rgba(255,255,255,.75)', 'center');
      label(D.ROOM[id].name, r.x + 4, r.y + 9, 10, locked ? 'rgba(255,255,255,.45)' : '#f5e6c8');
      if (bp) label(`${STAGE_NAME[bp.stage]} ${Math.round(bp.pct * 100)}% · ${D.fmtDur(bp.left)}`, r.x + r.w - 4, r.y + 9, 9, '#ffbf3a', 'right');
      else if (!locked && L > 0) label(`${canNow.has(id) ? '▲ ' : ''}Lv ${L}`, r.x + r.w - (r.x > AW / 3 && !lift.hidden ? 21 : 4), r.y + 9, 10, '#ffd34d', 'right'); // clear of the lift
      if (locked) label(`🔒 ${D.layer(D.ROOM[id].unlock).name}`, r.x + r.w / 2, r.y + CH / 2 + 8, 9, 'rgba(255,255,255,.55)', 'center');
    });
    if (selRoom && ROOM_LIST.includes(selRoom)) {
      const r = roomRect(ROOM_LIST.indexOf(selRoom)), c = Math.sin(clock * 5) > 0 ? '#ffd35a' : '#fff2a8';
      px(r.x - 1, r.y - 1, r.w + 2, 1, c); px(r.x - 1, r.y + r.h, r.w + 2, 1, c); px(r.x - 1, r.y - 1, 1, r.h + 2, c); px(r.x + r.w, r.y - 1, 1, r.h + 2, c);
    }
    // mine layers
    const shut = shutFrom();
    const miners = meta.dwarves.filter((d) => d.role === 'miner');
    for (let i = 0; i <= meta.depth + 1; i++) {
      const y = LAYERS_Y + i * LAYER_H;
      if (!vis(y, LAYER_H)) continue;
      const L = D.layer(i), veiled = !!veil && veil.layer === i, open = i < shut;
      x.drawImage(cached(`layer:${i}:${open}:${AW}`, AW, LAYER_H, () => paintLayer(i, open)), 0, y);
      px(0, y, AW, 1, P.ink);
      if (veiled) {
        for (let b = 0; b < 5; b++) { let cx = AW * (0.15 + b * 0.17), cy = y + 30; for (let k = 0; k < veil.crack * 12 + 4; k++) { cx += hash(k, b) < 0.5 ? -2 : 2; cy += (b % 2 ? 1 : -1); if (cy > y + 1 && cy < y + LAYER_H - 2) px(cx, cy, 3, 2, veil.crack ? '#fff2a8' : P.rock0); } }
        lights.push([AW / 2, y + 30, 16 + veil.crack * 14]);
        if (!veil.busy) label('The rock is about to give', AW / 2, y + 16, 11, '#fff', 'center');
        continue;
      }
      if (!open) {
        if (i === meta.depth && meta.dig) {
          const p0 = Math.min(1, (D.now() - meta.dig.startAt) / (meta.dig.endAt - meta.dig.startAt));
          const tx = 10 + p0 * (AW - 30);
          px(0, y + 26, tx, 14, P.ink); px(0, y + 27, tx, 12, '#1d161c');
          dwarf(tx - 4, y + 25, { hood: '#d35400', beard: '#8e5a2b' }, { pick: true });
          px(AW * 0.2, y + 48, AW * 0.6, 3, 'rgba(255,255,255,.18)'); px(AW * 0.2, y + 48, AW * 0.6 * p0, 3, L.color);
          label(`Digging toward ${L.name} · ${D.fmtDur((meta.dig.endAt - D.now()) / 1000)} left`, AW / 2, y + 16, 11, '#fff', 'center');
          lights.push([tx, y + 32, 18]);
        } else if (i === meta.depth && shut === meta.depth) label(`${L.name} lies below · tap to start a dig`, AW / 2, y + 32, 10.5, 'rgba(255,255,255,.75)', 'center');
        else label('?', AW / 2, y + 34, 14, 'rgba(255,255,255,.5)', 'center');
        continue;
      }
      // twinkling ore, lanterns, cart, miners
      for (let k = 0; k < 6; k++) if (Math.sin(clock * 3 + k + i) > 0.7) px(6 + hash(k, i + 40) * (AW - 12), y + (k % 2 ? 52 : 3), 1, 1, '#fff6d0');
      lantern(Math.round(AW * 0.5) + 1, y + 16);
      const cx0 = 12 + Math.round((clock * (10 + i) + i * 40) % (AW - 40));
      spr(['.oooooooooo.', 'oSssssssssSo', 'oSOOOOOOOOSo', 'oSssssssssSo', 'oooooooooooo', '..oKo..oKo..'], cx0, y + 41, { o: P.ink, S: P.steel2, s: P.steel1, O: L.color, K: P.ink2 });
      const here = miners.filter((_, k) => k % meta.depth === i);
      const crew = here.length ? here.slice(0, 3) : [anon(i)];
      // the miners' company swells the crews as the hold grows
      const mc = meta.companies && meta.companies.miner ? meta.companies.miner.workers : 0;
      for (let k = 0, extra = Math.min(5 - crew.length, Math.floor(mc / (12 * meta.depth))); k < extra; k++) crew.push(anon(i * 5 + k + 2));
      crew.forEach((d, k) => {
        const dx = AW - 22 - k * 22; dwarf(dx, y + 34, d, { pick: true, flip: k >= 3 });
        // the pick comes down: a few sparks of ore
        const a = Math.sin(clock * 5 + dx), b = Math.sin((clock - dt) * 5 + dx);
        if (a <= 0 && b > 0 && !calmMotion()) for (let q = 0; q < 3; q++) grit.push({ x: k >= 3 ? dx - 4 : dx + 14, y: y + 42, vx: (k >= 3 ? 1 : -1) * (4 + Math.random() * 16), vy: -12 - Math.random() * 22, t: 0, c: q ? L.color : '#fff2a8' });
      });
      lights.push([AW - 30, y + 38, 22]);
      if (vein && vein.layer === i) { const vx = Math.round(vein.x * AW), vy = y + 30, big = Math.sin(clock * 8) > 0; 
        // a knot of gems in the wall, smaller with every strike
        const rr = 7 - vein.n; for (let q = -rr; q <= rr; q++) { const hw = rr - Math.abs(q); px(vx - hw - 1, vy + q, hw * 2 + 3, 1, P.ink); px(vx - hw, vy + q, hw * 2 + 1, 1, q < 0 ? '#ff9fd6' : '#d9408f'); } px(vx - 2, vy - 3, 2, 2, '#fff');
        px(vx - (big ? 11 : 9), vy, 3, 1, '#fff'); px(vx + (big ? 9 : 7), vy, 3, 1, '#fff'); px(vx, vy - (big ? 11 : 9), 1, 3, '#fff'); px(vx, vy + (big ? 9 : 7), 1, 3, '#fff'); lights.push([vx, vy, 20]);
        label(vein.n ? `${VEIN_HITS - vein.n} more` : 'Strike it!', vx, vy + 19, 11, '#ffd1ea', 'center'); }
      for (const fo of foes) if (fo.layer === i) {
        const p0 = fo.t / 4.5;
        const fx = fo.win ? AW - 12 - Math.min(p0, 0.5) * (AW * 0.5) + Math.max(0, p0 - 0.55) * AW * 1.2 : AW - 12 - p0 * AW * 0.7;
        for (let k = 0; k < 3; k++) drawFoe(fo, fx + k * 11, y + 39);
        if (fo.t > 1.6 && fo.t < 2.8) for (let k = 0; k < 3; k++) px(fx - 4 + Math.random() * 8, y + 34 + Math.random() * 8, 1, 1, '#fff6c4');
      }
      label(`${L.name} · ${L.metal} · Lv ${meta.shafts[i]}${canNow.has('s' + i) ? ' ▲' : ''} · ${f(R0.oreH[i])} ore/h`, 5, y + 9, 10.5, L.color);
    }
    for (const q of grit) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 90 * dt; px(q.x, q.y, 1, 1, q.c); lights.push([q.x, q.y, 2]); }
    grit = grit.filter((q) => q.t < 0.5).slice(-60);
    // lift shaft on the left
    const liftTop = LAYERS_Y;
    px(0, liftTop, 3, meta.depth * LAYER_H, 'rgba(0,0,0,.4)');
    px(0, liftTop + ((Math.sin(clock * 0.6) + 1) / 2) * Math.max(0, meta.depth * LAYER_H - 8), 4, 6, P.gold1);
    // darkness over everything underground (and the hall), with holes where light falls
    if (darkC.width !== AW || darkC.height !== AH) { darkC.width = AW; darkC.height = AH; }
    const dk = darkC.getContext('2d');
    dk.setTransform(1, 0, 0, 1, 0, -top); dk.globalCompositeOperation = 'source-over'; dk.clearRect(0, top, AW, AH);
    dk.fillStyle = 'rgba(18,10,26,0.5)'; dk.fillRect(0, Math.max(top, ROOMS_Y - 4), AW, AH + top);
    dk.fillStyle = `rgba(18,10,26,${meta.rooms.greathall >= 4 ? 0.2 : 0.4})`; dk.fillRect(HX, HY - CUT, HWf(), HH);
    dk.globalCompositeOperation = 'destination-out';
    for (const [lx, ly, lr] of lights) {
      if (ly + lr < top || ly - lr > top + AH) continue;
      for (const [kk, a] of [[1, 0.35], [0.72, 0.35], [0.45, 0.4]]) { dk.fillStyle = `rgba(0,0,0,${a})`; const rr = lr * kk; for (let j = -rr; j <= rr; j++) { const hw = Math.floor(Math.sqrt(rr * rr - j * j)); dk.fillRect(Math.round(lx - hw), Math.round(ly + j), hw * 2, 1); } }
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.drawImage(darkC, 0, 0);
    // ----- blit, then crisp text on top -----
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.imageSmoothingEnabled = false;
    octx.clearRect(0, 0, canvas.width, canvas.height);
    octx.drawImage(pix, 0, 0, AW, AH, 0, 0, AW * DEV, AH * DEV);
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.translate(sx * U, -top * U);
    const move = `translate(${sx * U}px, ${-(top + UP) * U}px)`;
    if (move !== tagsAt) tagLayer.style.transform = tagsAt = move;
    for (const l of labels) {
      octx.font = `800 ${l.size}px system-ui, sans-serif`; octx.textAlign = l.align; octx.textBaseline = 'alphabetic';
      octx.lineWidth = 3; octx.strokeStyle = 'rgba(20,10,15,.85)'; octx.strokeText(l.text, l.ax * U, l.ay * U); octx.fillStyle = l.color; octx.fillText(l.text, l.ax * U, l.ay * U);
    }
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.translate(0, -(top + UP) * U);
    octx.textAlign = 'center';
    for (let k = floats.length - 1; k >= 0; k--) {
      const fl = floats[k]; fl.t += dt;
      if (fl.t > 1.8) { floats.splice(k, 1); continue; }
      octx.globalAlpha = fl.t < 1.2 ? 1 : 1 - (fl.t - 1.2) / 0.6;
      octx.font = '800 16px system-ui, sans-serif'; octx.lineWidth = 4; octx.strokeStyle = 'rgba(20,10,5,.85)';
      octx.strokeText(fl.text, fl.x, fl.y - fl.t * 26); octx.fillStyle = fl.col; octx.fillText(fl.text, fl.x, fl.y - fl.t * 26);
    }
    octx.globalAlpha = 1;
    if (flash > 0) { octx.setTransform(1, 0, 0, 1, 0, 0); octx.fillStyle = `rgba(255,244,205,${flash})`; octx.fillRect(0, 0, canvas.width, canvas.height); flash = Math.max(0, flash - dt * 1.8); }
    for (let k = foes.length - 1; k >= 0; k--) { foes[k].t += dt; if (foes[k].t > 4.5) foes.splice(k, 1); }
    if (vein && (vein.t += dt) > 30) vein = null;
    if (arriving && (arriving.t += dt) > 6) arriving = null;
    raf = requestAnimationFrame(draw);
  }

  // ---------- the gatehouse, grander with every stage ----------
  function drawGate(GS) {
    const mat = MATS[[0, 1, 2, 3, 4, 5][GS]];
    if (GS >= 3) {
      for (const d0 of [-19, 15]) { px(GX + d0, 124, 5, 44, P.ink); px(GX + d0 + 1, 125, 3, 43, mat.col); px(GX + d0 + 1, 125, 1, 43, mat.hi); px(GX + d0 - 1, 122, 7, 3, P.ink); px(GX + d0, 123, 5, 1, GS >= 4 ? P.gold : mat.hi); }
      x.fillStyle = P.ink; x.beginPath(); x.moveTo(GX - 22, 122); x.lineTo(GX + 1, 110); x.lineTo(GX + 23, 122); x.fill();
      x.fillStyle = mat.b[0]; x.beginPath(); x.moveTo(GX - 19, 121); x.lineTo(GX + 1, 112); x.lineTo(GX + 20, 121); x.fill();
      if (GS >= 4) px(GX - 18, 120, 38, 1, P.gold);
    }
    if (GS >= 4) {
      px(GX - 7, 92, 16, 18, P.ink); px(GX - 6, 93, 14, 16, mat.b[0]); px(GX - 7, 92, 16, 3, GS >= 5 ? P.gold : P.steel1);
      const eye = Math.sin(clock * 2) > -0.4 ? P.gold : P.gold1; px(GX - 3, 98, 2, 1, eye); px(GX + 3, 98, 2, 1, eye);
      px(GX - 5, 101, 12, 7, mat.b[1]); px(GX - 3, 108, 8, 2, mat.b[1]); px(GX - 1, 110, 4, 1, mat.b[1]);
    }
    if (GS === 0) {
      for (let j = 0; j < 16; j++) { const hw = j < 6 ? Math.round(Math.sqrt(36 - (6 - j) ** 2)) + 2 : 8; px(GX - hw, GB - 16 + j, hw * 2, 1, P.ink); }
      px(GX - 10, GB - 16, 2, 16, P.wood1); px(GX + 8, GB - 16, 2, 16, P.wood1); px(GX - 11, GB - 18, 22, 2, P.wood0);
      torch(GX + 13, GB - 12);
    } else {
      const fw = GS >= 2 ? 14 : 11, fh = GS >= 2 ? 34 : 28;
      px(GX - fw - 1, GB - fh - 1, fw * 2 + 2, fh + 1, P.ink);
      x.drawImage(cached(`gatewall:${GS}`, fw * 2, fh, () => bricks(0, 0, fw * 2, fh, mat, 11)), GX - fw, GB - fh);
      px(GX - fw - 3, GB - fh - 4, fw * 2 + 6, 4, P.ink); px(GX - fw - 2, GB - fh - 3, fw * 2 + 4, 2, mat.b[0]);
      const dw = GS >= 2 ? 8 : 6, dh = GS >= 2 ? 24 : 18;
      for (let j = 0; j < dh; j++) { const hw = j < dw ? Math.round(Math.sqrt(dw * dw - (dw - j) ** 2)) : dw; px(GX - hw, GB - dh + j, hw * 2, 1, P.ink); }
      for (let j = 1; j < dh; j++) { const hw = (j < dw ? Math.round(Math.sqrt(dw * dw - (dw - j) ** 2)) : dw) - 1; if (hw > 0) px(GX - hw, GB - dh + j, hw * 2, 1, GS >= 5 ? (j % 3 ? '#cfe9f5' : P.crys) : j % 3 ? P.wood1 : P.wood0); }
      px(GX, GB - dh + 2, 1, dh - 2, P.ink);
      if (GS >= 2) for (const yy of [GB - 7, GB - 15]) px(GX - dw + 1, yy, dw * 2 - 2, 1, GS >= 5 ? P.gold : P.steel2);
      if (GS >= 5) lights.push([GX, GB - 12 + lyOff, 18]);
      torch(GX - fw - 4, GB - 16); torch(GX + fw + 3, GB - 16);
      if (GS >= 2) for (const s0 of [GX - fw - 12, GX + fw + 5]) { px(s0, GB - 3, 7, 3, P.ink); px(s0 + 1, GB - 16, 5, 13, P.ink); px(s0 + 2, GB - 15, 3, 11, GS >= 5 ? P.gold1 : mat.b[1]); px(s0 + 2, GB - 18, 3, 3, GS >= 5 ? P.gold : mat.hi); px(s0 + 1, GB - 12, 5, 3, GS >= 5 ? P.gold : mat.b[2]); }
    }
    const fd = meta.founder && meta.dwarves.find((d) => d.id === meta.founder.dwarfId);
    dwarf(GX + 8, GB - 14, fd || { hood: P.red, beard: '#8e5a2b' }, { flip: true });
  }
  raf = requestAnimationFrame(draw);

  // ---------- taps on the scene ----------
  canvas.addEventListener('click', (e) => {
    const rect0 = canvas.getBoundingClientRect();
    const ax = (e.clientX - rect0.left) / U, ay = (e.clientY - rect0.top + scroller.scrollTop) / U - UP;
    if (vein) {
      const vy = LAYERS_Y + vein.layer * LAYER_H + 30;
      if (Math.hypot(ax - vein.x * AW, ay - vy) < 20) {
        // five strikes, each ringing higher; the last one pays
        vein.n++; vein.t = 0; feel.snd.hit(vein.n); haptic(12); shake = 3; feel.sparks(e.clientX, e.clientY, ['#ff8fd0', '#ff5fa8', '#fff'], 12);
        if (vein.n < VEIN_HITS) return;
        feel.snd.double(); feel.coins({ x: e.clientX, y: e.clientY }, resBar.firstChild, 12); feel.sparks(e.clientX, e.clientY, ['#ff5fa8', '#fff', '#ffd35a'], 46, 1.6); shake = 7;
        const r = D.tapVein(meta);
        const cx = e.clientX - rect0.left, cy = e.clientY - rect0.top + scroller.scrollTop;
        floats.push({ x: cx, y: cy, text: `+${f(r.gold)}`, col: '#ffd34d', t: 0 });
        if (r.bars >= 1) floats.push({ x: cx, y: cy + 18, text: `+${f(r.bars)} bars`, col: '#e8c9a0', t: 0 });
        if (r.gems) floats.push({ x: cx, y: cy + (r.bars >= 1 ? 36 : 18), text: `+${r.gems} gem${r.gems > 1 ? 's' : ''}`, col: '#ff8fd0', t: 0 });
        toast(`💎 ${D.veinText(r)}`, 3000);
        haptic(20); vein = null; renderVein(); save(); refresh(); return;
      }
    }
    if (ay < 0) return; // up the mountain
    if (ay < TOP_H) {
      const ry = ay + CUT;
      if (ax >= HX && ry >= HY - 4) return openRoom('greathall');
      if (ax < HX && ry > 80) return ax < 12 && ry > 150 ? openRoom('depot') : openRoom('gatehouse');
      return;
    }
    if (ay < LAYERS_Y) {
      ROOM_LIST.forEach((id, k) => { const r = roomRect(k); if (ax >= r.x && ax <= r.x + r.w && ay >= r.y && ay <= r.y + r.h) openRoom(id); });
      return;
    }
    const i = Math.floor((ay - LAYERS_Y) / LAYER_H);
    if (veil && i === veil.layer) return breakThrough();
    if (i >= shutFrom() && i < meta.depth) return showNews();
    if (i >= 0 && i < meta.depth) openLayer(i);
    else if (i === meta.depth) openPage('dig');
  });
  const ro = new ResizeObserver(fit);
  ro.observe(scroller);
  fit();

  // ----- resource bar -----
  function renderRes() {
    const r = D.rates(meta);
    const kids = [
      h('div', { class: 'dv-chip gold' }, h('i', {}), h('b', {}, f(meta.gold)), h('small', {}, `${f(r.gold * 3600 * (D.hornLeft(meta) > 0 ? 2 : 1))}/h`)),
      h('div', { class: 'dv-chip gem' }, h('i', {}), h('b', {}, f(meta.gems))),
    ];
    // food and ale, right after the gold: what is made, then what the clan uses, each hour
    if (meta.rooms.farm || meta.rooms.brewery || r.foodFrac < 1 || r.aleFrac < 1) {
      const one = (ic, name, made, used) => h('span', { class: made < used ? 'short' : '', 'aria-label': `${name}: ${f(made)} made, ${f(used)} used each hour` }, ic, h('b', {}, f(Math.floor(made))), h('small', {}, `/${f(Math.ceil(used))}`));
      kids.splice(1, 0, h('div', { class: 'dv-chip feed' }, one('🌾', 'Food', r.foodSupply, r.foodNeed), one('🍺', 'Ale', r.aleSupply, r.aleNeed)));
    }
    for (let i = 0; i < Math.min(meta.depth, D.NAMED_LAYERS); i++) {
      kids.push(h('div', { class: 'dv-chip bar', style: { '--m': D.LAYERS[i].color } }, h('i', {}), h('b', {}, f(meta.bars[i])), h('small', {}, D.LAYERS[i].metal)));
    }
    D.STONES.forEach((st, k) => { if (D.stoneSource(k) < meta.depth || meta.stone[k] >= 1) kids.push(h('div', { class: 'dv-chip stone', style: { '--m': st.color } }, h('i', {}), h('b', {}, f(meta.stone[k])), h('small', {}, STONE_SHORT[k]))); });
    resBar.replaceChildren(...kids);
    pageGold.replaceChildren(h('i', {}), f(meta.gold));
  }
  // every store of the hold, with what comes in and goes out each hour, and the goods waiting for caravans
  function showStores() {
    const r = D.rates(meta), cf = D.craftFlow(meta, r), ale = D.aleFlow(meta, r);
    const rate = (v) => { const a = Math.abs(v); return `${v < 0 ? '−' : '+'}${a >= 10 ? f(a) : a.toFixed(1)}/h`; };
    const line = (color, name, have, made, note) => h('div', { class: 'dv-item dv-store', style: { '--m': color } },
      h('div', { class: 'lbl' }, h('b', {}, name), note ? h('small', {}, note) : null),
      h('div', { class: 'dv-store-n' }, h('b', {}, f(have)), h('small', { class: made > 0.05 ? 'dv-gain' : made < -0.05 ? 'dv-warn-txt' : 'dv-dim' }, Math.abs(made) > 0.05 ? rate(made) : '—')));
    const out = [];
    out.push(h('div', { class: 'dv-head' }, h('span', {}, 'Treasury')));
    out.push(line('#e8b53a', 'Gold', meta.gold, r.gold * 3600, `From ore sold as it comes up${cf.gold > 0.5 ? `, plus about ${f(cf.gold)}/h more from crafted goods when caravans buy them` : ''}${ale.gold > 0.5 ? `, and about ${f(ale.gold)}/h from spare ale` : ''}. Raids and events add more now and then${D.hornLeft(meta) > 0 ? `. The war horn doubles gold, bars, stone and gems for ${D.fmtDur(D.hornLeft(meta))} more` : ', and the war horn doubles it all for half an hour'}.`));
    out.push(line('#ff5fa8', 'Gems', meta.gems, r.gems * 3600 - cf.gems, cf.gems > 0.05 ? `${rate(r.gems * 3600)} found · ${rate(-cf.gems)} cut by the crafters, who stop at the ${f(D.gemReserve(meta))} kept for runes` : 'Found by the miners and in the Gem Caverns. Runes and fine goods use them.'));
    out.push(h('div', { class: 'dv-head' }, h('span', {}, 'Food and ale, each hour')));
    const n0 = (v) => (v >= 10 ? f(v) : (+v.toFixed(1)).toString()), hands = D.handsOf(meta), who = `${f(meta.dwarves.length)} hero${meta.dwarves.length === 1 ? '' : 'es'}${hands ? ` and ${f(hands)} company hand${hands === 1 ? '' : 's'}` : ''}`;
    const feed = (color, name, made0, used0, does, uses, extra) => { const made = made0 >= 10 ? Math.floor(made0) : made0, used = Math.ceil(used0); return h('div', { class: 'dv-item dv-store dv-feed', style: { '--m': color } },
      h('div', { class: 'lbl' }, h('b', {}, name), h('small', {}, `${n0(made)} ${does} · ${n0(used)} ${uses} by ${who}${extra || ''}`)),
      h('div', { class: 'dv-store-n' }, h('b', {}, `${n0(made)} / ${n0(used)}`), h('small', { class: made < used ? 'dv-warn-txt' : 'dv-gain' }, made < used ? `${n0(used - made)} short` : `${n0(made - used)} spare`))); };
    out.push(feed('#7fbf5a', 'Food', r.foodSupply, r.foodNeed, 'grown', 'eaten'));
    out.push(feed('#c97a3a', 'Ale', r.aleSupply, r.aleNeed, 'brewed', 'drunk', ale.barrels > 0.05 ? '. The spare goes into barrels' : ''));
    out.push(h('div', { class: 'dv-head' }, h('span', {}, 'Bars')));
    for (let i = 0; i < Math.min(meta.depth, D.NAMED_LAYERS); i++) {
      const made = r.bars[i] * 3600, used = cf.bars[i];
      out.push(line(D.LAYERS[i].color, `${D.LAYERS[i].metal} bars`, meta.bars[i], made - used, used > 0.05 ? `${rate(made)} smelted · ${rate(-used)} into crafted goods` : `${rate(made)} smelted`));
    }
    const stones = D.STONES.map((st, k) => [st, k]).filter(([, k]) => D.stoneSource(k) < meta.depth || meta.stone[k] >= 1);
    if (stones.length) {
      out.push(h('div', { class: 'dv-head' }, h('span', {}, 'Building stone')));
      for (const [st, k] of stones) out.push(line(st.color, st.name, meta.stone[k], r.stone[k] * 3600, null));
    }
    out.push(h('div', { class: 'dv-head' }, h('span', {}, 'Goods for the caravans')));
    const made = Object.entries(cf.goods).filter(([, v]) => v > 0.01);
    const stock = Object.entries(meta.stock || {}).filter(([, s0]) => s0.n > 0.5);
    const ids = [...new Set([...made.map(([id]) => id), ...stock.map(([id]) => id), ...(ale.barrels > 0.05 ? ['ale'] : [])])];
    if (!ids.length) out.push(h('p', { class: 'hint' }, meta.rooms.workshop ? 'Nothing crafted or waiting yet.' : 'Build the Craft Hall to make goods that caravans buy.'));
    for (const id of ids) {
      const g = D.GOOD[id], s0 = (meta.stock || {})[id] || { n: 0, value: 0, mw: 0 };
      const worth = `worth about ${f(s0.value * (1 + D.impression(meta)) * D.depotTerms(meta))} to caravans`;
      if (id === 'ale') { const full = s0.n >= ale.room - 0.01; out.push(line('#c97a3a', g.name, s0.n, full ? 0 : ale.barrels, `${s0.n >= 1 ? worth : 'none in store'} · ${full ? `full: the Trade Depot has room for ${f(ale.room)}` : `room for ${f(ale.room)}`} · only what the clan does not drink`)); continue; }
      out.push(line(g.farm ? '#7fbf5a' : D.LAYERS[g.metal].color, g.name, s0.n, cf.goods[id] || 0, `${s0.n >= 1 ? worth : 'none in store'}${s0.mw ? ` · ${f(s0.mw)} masterwork${meta.sellMasterworks ? '' : ', kept'}` : ''} · ${g.kind}`));
    }
    const nexts = D.PEOPLES.filter((P0) => D.peopleUnlocked(meta, P0.id)).map((P0) => [P0, D.nextCaravan(meta, P0.id)]).filter(([, t]) => t);
    if (stock.length) out.push(h('p', { class: 'hint' }, `Everything in store: about ${f(D.stockWorth(meta))} gold. ${nexts.length ? `Next caravans: ${nexts.map(([P0, t]) => `${P0.short} in ${D.fmtDur(Math.max(0, (t - D.now()) / 1000))}`).join(' · ')}.` : 'Build the Trade Depot so caravans come to buy.'}`));
    sheet('Stores', h('div', { class: 'dv-stores' }, ...out));
  }
  function renderHorn() {
    const ready = D.hornReady(meta), left = D.hornLeft(meta);
    hornBtn.classList.toggle('ready', ready);
    hornBtn.classList.toggle('blowing', left > 0);
    hornBtn.replaceChildren('📯', h('small', {}, left > 0 ? `2× ${D.fmtDur(left)}` : ready ? 'Ready' : D.fmtDur((meta.horn.readyAt - D.now()) / 1000)));
  }
  collectBtn.hidden = !meta.pending;

  // ----- pages: the hold itself is the menu -----
  // Tapping a room or a layer opens its place. Pages of their own are only for what is not a place.
  let qty = 1; // how many levels a tap buys: never kept, so an old Max cannot surprise anyone
  const PAGES = {
    list: 'All upgrades', heroes: 'Heroes', journeys: 'Journeys', help: 'Help and settings', dig: 'Dig deeper',
    book: '', room: '', layer: '', // named after the hold, the room or the layer
  };
  const BOOK = [['overview', 'The hold'], ['deeds', 'Deeds'], ['chronicle', 'Chronicle']];
  const MENU = ['heroes', 'journeys', 'book', 'help']; // opened from the bar: nothing to step back to
  let seen = new Set(store.get('dv:seen', []));
  function markSeen(keys) { let ch = false; for (const k of keys) if (k && !seen.has(k)) { seen.add(k); ch = true; } if (ch) { store.set('dv:seen', [...seen]); tabSig = ''; } }
  const unseen = (list) => list.filter((n) => !n.later && !seen.has(n.key));
  let page = null, pushed = false, selRoom = null, selLayer = 0, trail = []; // trail: the pages this one was opened from
  let tabSig = '', secSig = '', tutSig = '', tutMin = !!store.get('dv:tutMin', false);
  const bookSec = () => { const s0 = store.get('dv:sec:book', null); return BOOK.some(([id]) => id === s0) ? s0 : BOOK[0][0]; };
  const argOf = () => (page === 'room' ? selRoom : page === 'layer' ? selLayer : undefined);
  function setPage(p, arg) { page = p; selRoom = p === 'room' ? arg : null; if (p === 'layer') selLayer = arg; }
  // the phone's back gesture closes the page instead of leaving the game
  function pushBack() { if (!pushed) { try { history.pushState(history.state, '', location.hash); pushed = true; } catch (e) { /* ignore */ } } }
  // arg: the room of a room page, the layer of a layer page, or the part of the Book
  function openPage(p, arg) {
    if (!(p in PAGES)) return;
    const was = page, from = was ? null : placeOf(p, arg);
    if (MENU.includes(p)) trail = [];
    else if (was && !(was === p && (p === 'layer' || argOf() === arg))) trail.push([was, argOf(), body.scrollTop]);
    if (p === 'book' && arg) store.set('dv:sec:book', arg);
    if (p === 'list') { listOrder = null; if (!building) qty = 1; }
    setPage(p, arg);
    const here = p === 'room' ? `room:${arg}` : p;
    markSeen(advisorNeeds().filter((n) => n.at === here && !n.unread).map((n) => n.key));
    pushBack();
    renderPage(); renderHud(); body.scrollTop = 0; glide(from, true);
  }
  const openRoom = (id) => openPage('room', id);
  const openLayer = (i) => openPage('layer', i);
  const deepest = () => shutFrom() - 1; // the deepest layer that is open
  function closeAll() { trail = []; closePage(); }
  function closePage(fromPop) {
    if (!page) return;
    if (trail.length) { // one step back, to the page this one was opened from
      const [p, arg, y] = trail.pop();
      setPage(p, arg);
      if (fromPop) { pushed = false; pushBack(); }
      renderPage(); renderHud(); body.scrollTop = y;
      return;
    }
    glide(placeOf(page, argOf()), false);
    setPage(null);
    if (pushed) { pushed = false; if (!fromPop) { ownBack = true; history.back(); } }
    renderBody();
  }
  let ownBack = false; // the step back that closing a page takes itself, not the phone's gesture
  const onPop = () => {
    if (destroyed) return;
    if (ownBack) { ownBack = false; if (page) { pushed = false; pushBack(); } return; } // another page was opened meanwhile: it keeps its own step
    if (page) closePage(true);
  };
  window.addEventListener('popstate', onPop);
  // where a room or a layer stands on the screen, if it can be seen
  function placeOf(p, a) {
    let r = null;
    if (p === 'room') r = a === 'greathall' ? { x: HX - 2, y: HY - 2 - CUT, w: HWf() + 4, h: HH + 4 } : a === 'gatehouse' ? { x: 0, y: 84 - CUT, w: HX + 4, h: 96 } : roomRect(ROOM_LIST.indexOf(a));
    else if (p === 'layer') r = { x: 0, y: LAYERS_Y + a * LAYER_H, w: AW, h: LAYER_H };
    if (!r) return null;
    const b = { x: r.x * U, y: (r.y + UP) * U - scroller.scrollTop, w: r.w * U, h: r.h * U };
    return b.y + b.h > 0 && b.y < VH ? b : null;
  }
  // the place itself grows into its page, and shrinks back into the hold
  function glide(b, opening) {
    root.querySelectorAll('.dv-ghost').forEach((g) => g.remove());
    if (!b || calmMotion() || !pageEl.animate) return;
    const pic = body.querySelector('.dv-rpic'); if (!pic || pageEl.hidden) return;
    const R1 = root.getBoundingClientRect(), t = pic.getBoundingClientRect(), to = { x: t.left - R1.left, y: t.top - R1.top, w: t.width, h: t.height };
    const ghost = h('canvas', { class: 'dv-ghost dv-gpic' }); ghost.width = pic.width; ghost.height = pic.height; ghost.getContext('2d').drawImage(pic, 0, 0);
    Object.assign(ghost.style, { left: `${to.x}px`, top: `${to.y}px`, width: `${to.w}px`, height: `${to.h}px` });
    const small = `translate(${b.x - to.x}px, ${b.y - to.y}px) scale(${b.w / to.w}, ${b.h / to.h})`;
    const hole = `inset(${Math.max(0, b.y)}px ${Math.max(0, R1.width - b.x - b.w)}px ${Math.max(0, R1.height - b.y - b.h)}px ${Math.max(0, b.x)}px round 8px)`, full = 'inset(0px 0px 0px 0px round 0px)';
    const time = { duration: opening ? 300 : 240, easing: 'cubic-bezier(.3,.7,.2,1)' };
    let sheetEl = pageEl;
    if (!opening) { sheetEl = pageEl.cloneNode(true); sheetEl.classList.add('dv-ghost'); sheetEl.querySelectorAll('[data-tut]').forEach((e) => e.removeAttribute('data-tut')); root.append(sheetEl); sheetEl.querySelector('.dv-body').scrollTop = body.scrollTop; }
    root.append(ghost);
    const a1 = sheetEl.animate({ clipPath: opening ? [hole, full] : [full, hole] }, time);
    ghost.animate({ transform: opening ? [small, 'none'] : ['none', small] }, time);
    const end = () => { ghost.remove(); if (!opening) sheetEl.remove(); };
    a1.onfinish = end; a1.oncancel = end; setTimeout(end, time.duration + 120);
  }
  // the bar: one switch and three pages
  function drawTabs() {
    const dots = tabDots(), road = D.expedUnlocked(meta) || (meta.exped && meta.exped.parties.length);
    const items = [['heroes', '🧔', 'Heroes'], road ? ['journeys', '🧭', 'Journeys'] : null, ['book', '📜', 'Book']].filter(Boolean);
    const root0 = trail.length ? trail[0][0] : page, lit = building && !page;
    const sig = `${page}|${root0}|${building}|${items.map(([id]) => id + (dots[id] ? 1 : 0)).join('')}|${canNow.size}`;
    if (sig === tabSig) return;
    tabSig = sig;
    tabBar.replaceChildren(
      h('button', { class: 'dv-tab' + (lit ? ' on lit' : ''), 'aria-pressed': String(lit), onclick: () => { if (page) { closeAll(); if (!building) setBuild(true); } else setBuild(!building); } },
        h('span', { class: 'ic' }, '🔨'), h('span', {}, 'Build'), canNow.size && !lit ? h('i', { class: 'cnt' }, String(canNow.size)) : null),
      ...items.map(([id, ic, name]) => h('button', { class: 'dv-tab' + (root0 === id ? ' on' : ''), onclick: () => (page === id ? closePage() : openPage(id)) },
        h('span', { class: 'ic' }, ic), h('span', {}, name), dots[id] ? h('i', { class: 'dot' }) : null)));
  }
  function perkPending() {
    return Object.entries(meta.companies).some(([rid, c]) => { const rk = D.rankOf(c.workers); for (let k = 0; k <= rk; k++) if (D.PERKS[rid] && D.PERKS[rid][k] && c.perks[k] == null) return true; return false; });
  }
  function tabDots() {
    const o = {};
    for (const n of unseen(advisorNeeds())) if (n.at) o[n.at] = true;
    return o;
  }
  // ----- the advisor: what the hold needs right now -----
  function advisorNeeds() {
    const r = D.rates(meta), out = [], pc = (v) => `${Math.round(v * 100)}%`;
    for (const ev of D.pendingEvents(meta)) { const v = D.eventView(meta, ev); if (v) out.push({ key: 'ev:' + ev.uid, ic: '📜', t: v.title, s: `A matter for the hold. It waits ${D.fmtDur(Math.max(0, (v.until - D.now()) / 1000))} for an answer.`, go: 'Decide', fn: () => showEvent(ev.uid) }); }
    for (const p0 of (meta.exped ? meta.exped.parties : [])) { const pv = D.partyView(meta, p0); if (pv.overdue) out.push({ key: 'over:' + p0.uid, at: 'journeys', ic: '🐦', t: `No word from ${pv.names.join(', ')}`, s: `${pv.name} · overdue, last word ${D.fmtDur(pv.quiet)} ago`, go: 'See', fn: () => openPage('journeys') }); }
    for (const p0 of (meta.exped ? meta.exped.parties : [])) { const nw = D.partyNews(meta, p0); if (nw.length) out.push({ key: 'news:' + p0.uid + ':' + nw[nw.length - 1].at, at: 'journeys', unread: true, ic: '🐦', t: `${nw.length > 1 ? `${nw.length} ravens` : 'A raven'} from ${p0.names.length > 2 ? `${p0.names[0]} and the party` : p0.names.join(' and ')}`, s: nw[nw.length - 1].text, go: 'Read', fn: () => showRoadNews(p0.uid) }); }
    for (const rep of D.unseenReports(meta)) out.push({ key: 'rep:' + rep.uid, at: 'journeys', unread: true, ic: '🧭', t: `${rep.names.join(', ')} ${rep.names.length > 1 ? 'are' : 'is'} back`, s: rep.name, go: 'Read', fn: () => showReport(rep.uid) });
    { const ex = meta.exped; if (ex && D.expedUnlocked(meta) && ex.leads.length && ex.parties.length < D.maxParties(meta)) out.push({ key: 'lead:' + ex.leads.map((l) => l.uid).join(','), at: 'journeys', ic: '🧭', t: ex.leads.length > 1 ? `Word of ${ex.leads.length} expeditions` : 'Word of an expedition', s: ex.leads.map((l) => D.leadView(meta, l).name).join(' · '), go: 'See', fn: () => openPage('journeys') }); }
    const odds = D.raidOdds(r.defense, r.threat);
    if (D.roomUnlocked(meta, 'guard') && odds < 0.7) out.push({ key: 'raids', at: 'room:guard', ic: '🛡', t: 'Raids get through too often', s: `You drive off ${pc(odds)} of ordinary raids. Raise the Guardhouse, add guards or carve the Rune of Warding.`, go: 'Guardhouse', fn: () => openRoom('guard') });
    const ub = D.unburied(meta);
    if (ub > 0) out.push({ key: `unburied:${ub}`, at: 'room:tomb', ic: '⚰', t: `${ub} of the fallen lie unburied`, s: meta.rooms.tomb ? 'The crypts are full: upgrade the Tombs. Spirits suffer meanwhile.' : 'Build the Tombs to lay them to rest. Spirits suffer meanwhile.', go: 'Tombs', fn: () => openRoom('tomb') });
    const gw = meta.dwarves.filter((d) => D.isHurt(d) && d.hurt.grave);
    if (gw.length) out.push({ key: `wound:${gw.map((d) => d.id).sort().join(',')}`, who: gw.map((d) => d.id), at: 'room:infirmary', ic: '🩹', t: `${gw.map((d) => d.name).join(', ')} ${gw.length > 1 ? 'are' : 'is'} gravely wounded`, s: meta.rooms.infirmary ? 'A grave wound can still kill. Shelter them while they heal, or raise the Infirmary.' : 'Build the Infirmary: wounds heal faster and kill less often.', go: gw.length === 1 ? 'See' : 'Infirmary', fn: () => (gw.length === 1 ? showHero(gw[0]) : openRoom('infirmary')) });
    const frail = meta.dwarves.filter((d) => { const a = D.ageStatus(d); return a && a.frail; });
    if (frail.length) out.push({ key: `frail:${frail.map((d) => d.id).sort().join(',')}`, who: frail.map((d) => d.id), at: 'heroes', ic: '⌛', t: `${frail.map((d) => d.name).join(', ')} may die of old age any day`, s: 'Make the most of them while they last, and raise successors.', go: 'Heroes', fn: () => openPage('heroes') });
    if (r.foodFrac < 1) out.push({ key: 'food', at: 'room:farm', ic: '🌾', t: 'Food is short', s: `${f(r.foodSupply)} grown, ${f(r.foodNeed)} eaten. Add farmers or farm plots.`, go: 'Farms', fn: () => openRoom('farm') });
    if (r.aleFrac < 1) out.push({ key: 'ale', at: 'room:brewery', ic: '🍺', t: 'Ale is short', s: `${f(r.aleSupply)} brewed, ${f(r.aleNeed)} drunk: spirits sag. Add farmers or raise the Brewery.`, go: 'Brewery', fn: () => openRoom('brewery') });
    if (perkPending()) out.push({ key: 'perk', at: 'room:guildhall', ic: '⚒', t: 'A company can choose a perk', s: 'A company has risen in rank: pick its perk.', go: 'Companies', fn: () => openRoom('guildhall') });
    if (D.prisoners(meta).some((p0) => !p0.asked)) out.push({ key: `captives:${D.prisoners(meta).filter((p0) => !p0.asked).map((p0) => p0.id).sort().join(',')}`, at: 'room:jail', ic: '⛓', t: 'Captives wait to be questioned', s: 'Question them for secrets, or put them to death to lift spirits.', go: 'Jail', fn: () => openRoom('jail') });
    if (!meta.dig) {
      const cd = D.canDig(meta), L = D.layer(meta.depth);
      if (cd.ok) out.push({ key: `dig:${meta.depth}`, at: 'dig', ic: '⛏', t: `Ready to dig to ${L.name}`, s: `Opens ${L.metal} veins · takes ${D.fmtDur(D.digTime(meta, meta.depth))}.`, go: 'Dig', fn: () => openPage('dig') });
      else if (!meta.digFocus && cd.c && cd.c.need.some(([m, n]) => meta.bars[m] < n)) {
        const cs = D.crewStarve(meta);
        const pv = cs ? null : D.focusPreview(meta);
        if (cs) out.push({ key: `crews:${meta.depth}`, at: 'dig', ic: '⛏', t: 'Your shaft settings are slowing the dig', s: `The bars for ${L.name} are ${starveTxt(cs)}`, go: 'Reset crews', fn: allAuto });
        else if (pv && pv.after < pv.before - 0.05) out.push({ key: `focus:${meta.depth}`, at: 'dig', ic: '⛏', t: 'Bars are holding up the dig', s: `${L.name} needs more bars: about ${D.fmtDur(pv.before * 3600)}. Focusing the miners: about ${D.fmtDur(pv.after * 3600)}, gold unchanged.`, go: 'Focus', fn: () => { if (D.focusDig(meta)) { haptic(15); save(); refresh(); toast('The miners turn to the veins the dig needs. They return to their usual places once it starts.', 3000); } } });
      }
    }
    if (r.idleMiners >= 0.5) { const ih = r.place.idleHeroes, ia = r.place.idleHands, who = [ih ? `${ih} hero${ih > 1 ? 'es' : ''}` : '', ia ? `${f(ia)} hand${ia > 1 ? 's' : ''}` : ''].filter(Boolean).join(' and ') || 'Some miners';
      out.push({ key: 'idle', at: 'layer', ic: '⛏', t: `${who} ${ih + ia > 1 ? 'have' : 'has'} no place to dig`, s: meta.shafts.some((L0, i) => D.prioOf(meta, i) === 0) ? 'Every shaft they may use is full. Raise a shaft from Off, or upgrade one for more room.' : 'Every shaft is full. Upgrade a shaft for more room.', go: 'Shafts', fn: () => openLayer(deepest()) }); }
    if (Object.keys(meta.companies).length && r.hands >= r.bunks) out.push({ key: 'beds', later: true, ic: '🛏', t: 'Every bunk is taken', s: `${f(r.hands)} of ${f(r.bunks)}. Migrants turn away until the Halls grow.`, go: 'Halls', fn: () => openRoom('halls') });
    if (D.capHours(meta) < 6) out.push({ key: 'store', later: true, ic: '📦', t: `The hold stops after ${+D.capHours(meta).toFixed(1)} h away`, s: 'Raise the Storerooms so the hold keeps working between your visits.', go: 'Storerooms', fn: () => openRoom('storeroom') });
    return out;
  }
  function needRows(list, closeFn) {
    return list.map((n) => h('div', { class: 'dv-nrow' + (n.later ? ' later' : !seen.has(n.key) ? ' fresh' : ' seen') }, h('span', { class: 'ic' }, n.ic),
      h('div', { class: 'lbl' }, h('b', {}, n.later ? `Later: ${n.t.charAt(0).toLowerCase()}${n.t.slice(1)}` : n.t), h('small', {}, n.s)),
      h('button', { class: 'btn btn-soft dv-go', onclick: () => { markSeen([n.key]); closeFn(); n.fn(); renderHud(); } }, n.go)));
  }
  // ----- under the flag: what needs you, and what is under way -----
  function nowNeeds() {
    const all = advisorNeeds(), reps = all.filter((n) => n.key.startsWith('rep:'));
    if (reps.length < 2) return all;
    const one = { key: reps[0].key, ic: '🧭', t: `${reps.length} parties are back`, s: 'Read what became of them under Came home.', go: 'Read', fn: () => { markSeen(reps.map((n) => n.key)); openPage('journeys'); requestAnimationFrame(() => { const e = [...body.querySelectorAll('.dv-head')].find((q) => /Came home/.test(q.textContent)); if (e) e.scrollIntoView({ block: 'start' }); }); } };
    return all.filter((n) => !n.key.startsWith('rep:')).concat(one).sort((a, b) => (a.later ? 1 : 0) - (b.later ? 1 : 0));
  }
  function underWay() {
    const rows = [], add = (ic, t, left, pct, fn) => rows.push({ ic, t, left, pct, fn });
    if (meta.dig) add('⛏', `Digging to ${D.layer(meta.dig.layer).name}`, (meta.dig.endAt - D.now()) / 1000, (D.now() - meta.dig.startAt) / (meta.dig.endAt - meta.dig.startAt), () => openPage('dig'));
    for (const b of meta.builds || []) { const bp = D.buildProgress(b); add('🏗', `${b.kind === 'new' ? 'Building the ' : ''}${D.ROOM[b.room].name}${b.start == null ? ' · waiting for a crew' : ''}`, bp.left, bp.pct, () => openRoom(b.room)); }
    if (meta.rune) add('ᚱ', `${D.RUNE[meta.rune.id].name} ${D.runeLv(meta, meta.rune.id) + 1}`, (meta.rune.endAt - D.now()) / 1000, (D.now() - meta.rune.startAt) / (meta.rune.endAt - meta.rune.startAt), () => openRoom('runehall'));
    for (const p0 of (meta.exped ? meta.exped.parties : [])) { const pv = D.partyView(meta, p0); add('🧭', `${p0.names[0]}${p0.names.length > 1 ? ` +${p0.names.length - 1}` : ''}: ${pv.name}`, pv.left, pv.pct, () => openPage('journeys')); }
    for (const j of meta.commissions || []) add('💍', D.TRINKET[j.kind].name, (j.end - D.now()) / 1000, null, () => openRoom('workshop'));
    { const nx = D.PEOPLES.filter((P0) => D.peopleUnlocked(meta, P0.id)).map((P0) => [P0, D.nextCaravan(meta, P0.id)]).filter(([, t]) => t).sort((a, b) => a[1] - b[1])[0]; if (nx && meta.rooms.depot) add('🐴', `Caravan: ${nx[0].short}`, (nx[1] - D.now()) / 1000, null, () => openRoom('depot')); }
    return rows.sort((a, b) => a.left - b.left);
  }
  function showNow() {
    const list = nowNeeds(), way = underWay(); let close = null;
    close = sheet('The hold now', h('div', { class: 'dv-now2' },
      list.length ? h('div', {}, ...needRows(list, () => close())) : h('p', { class: 'hint' }, 'Nothing needs you. All is well.'),
      way.length ? h('div', { class: 'dv-head' }, h('span', {}, 'Under way')) : null,
      ...way.map((w) => h('button', { class: 'dv-way', onclick: () => { close(); w.fn(); } }, h('span', { class: 'ic' }, w.ic), h('span', { class: 'lbl' }, w.t, w.pct == null ? null : h('span', { class: 'dv-bar thin' }, h('i', { style: { width: `${Math.max(0, Math.min(1, w.pct)) * 100}%` } }))), h('b', {}, w.left <= 0 ? 'any time' : D.fmtDur(w.left))))));
  }
  // the vein's sign shows wherever you are looking, until the vein itself is on the screen
  function renderVein() {
    // a new hold was founded meanwhile: what belonged to the old one is gone
    if (veil && veil.layer >= meta.depth) veil = null;
    if (vein && vein.layer >= meta.depth) vein = null;
    const y = vein ? layerTop(vein.layer) + 30 * U : 0;
    veinBtn.hidden = !vein || (y > 110 && y < VH - 170);
    if (vein) veinBtn.textContent = `💎 Rich vein in ${D.layer(vein.layer).name} · Show me`;
    breakBtn.hidden = !veil || veil.busy || (building && (layerTop(veil.layer) > VH - 150 || layerTop(veil.layer) < 0)); // with prices shown it waits until its wall is on the screen
    if (!page) { renderAim(); liftSync(); }
  }
  // ----- the hold screen's floating bits -----
  // at most one sign and one line stand above the bar
  function renderHud() {
    drawTabs(); root.classList.toggle('building', building && !page);
    if (page) return;
    const all = advisorNeeds(), needs = nowNeeds().filter((n) => !n.later), fresh = unseen(needs);
    const live = new Set(all.map((n) => n.key)); // forget notices that no longer apply, so they light up again if they return
    if ([...seen].some((k) => !live.has(k))) { seen = new Set([...seen].filter((k) => live.has(k))); store.set('dv:seen', [...seen]); }
    advBtn.hidden = false;
    advBtn.classList.toggle('quiet', !fresh.length);
    advBtn.replaceChildren(fresh.length ? '⚑ The hold needs you' : '⚑ The hold now', fresh.length ? h('b', {}, String(needs.length)) : needs.length ? h('small', {}, String(needs.length)) : '');
    const evs = D.pendingEvents(meta), tut = !!D.tutorialStep(meta);
    if (evs.length) { const v0 = D.eventView(meta, evs[0]); evPill.textContent = `📜 ${v0 ? v0.title : 'A matter for the hold'}${evs.length > 1 ? `  +${evs.length - 1}` : ''}`; }
    evPill.hidden = !evs.length || !!meta.pending || !veinBtn.hidden || building;
    renderAim();
    const way = underWay();
    ticker.hidden = !way.length || !aimPill.hidden || building || tut || !!meta.pending;
    if (way.length) ticker.textContent = `${way[0].ic} ${way[0].t} · ${way[0].left <= 0 ? 'any time' : D.fmtDur(way[0].left)}${way.length > 1 ? `   +${way.length - 1}` : ''}`;
    collectBtn.hidden = !meta.pending;
    const st = D.tutorialStep(meta), sig = st ? `${meta.tut}|${st.title}|${tutMin}|${!!(st.needs && !st.needs(meta))}` : '';
    if (sig !== tutSig) {
      tutSig = sig;
      if (!st) tutBox.replaceChildren();
      else if (tutMin) tutBox.replaceChildren(h('button', { class: 'dv-tutpill', onclick: () => { tutMin = false; store.set('dv:tutMin', false); tutSig = ''; renderHud(); } }, `📜 ${st.name || 'Guide'} · ${st.title}`));
      else {
        const c = tutorialCard(), hd = c && c.querySelector('.dv-tut-head');
        if (hd) hd.insertBefore(h('button', { class: 'dv-tut-skip dv-tut-hide', onclick: () => { tutMin = true; store.set('dv:tutMin', true); tutSig = ''; renderHud(); } }, 'Hide'), hd.children[1] || null);
        tutBox.replaceChildren(...(c ? [c] : []));
      }
    }
  }
  // ----- Build: prices on the hold itself -----
  let building = !!store.get('dv:build', false);
  const swatch = (c) => h('i', { class: 'dv-sw', style: { '--m': c } });
  function piecesOf(gold, bars, stone) {
    const out = [{ name: 'gold', c: '#ffd35a', n: gold, have: meta.gold }];
    bars.forEach((n, m) => { if (n > 0) out.push({ name: D.layer(m).metal.toLowerCase(), c: D.LAYERS[m].color, n, have: meta.bars[m] }); });
    stone.forEach((n, k) => { if (n > 0) out.push({ name: D.STONES[k].name.toLowerCase(), short: STONE_SHORT[k].toLowerCase(), c: D.STONES[k].color, n, have: meta.stone[k] }); });
    return out;
  }
  // one offer for a room or a shaft, following the x1 / x10 / Max picker (or one level only)
  const oneMax = (q) => { if (q === 'max') { qty = 1; drawBuildBar(); } }; // Max counts for one purchase, then it is one level at a time again
  function offer(k, id, q = qty) {
    const arr = (n, i, v) => { const a = Array(n).fill(0); if (v) a[i] = v; return a; };
    if (k === 'shaft') {
      const b = D.shaftBulk(meta, id, q), none = q === 'max' && !b.n, sb = D.shaftBars(id, meta.shafts[id]);
      const n = none ? 1 : b.n, gold = none ? D.shaftCost(id, meta.shafts[id]) : b.cost, bars = none ? sb.bars : b.bars;
      return { k, id, n, ok: !none && b.ok, pieces: piecesOf(gold, arr(D.NAMED_LAYERS, sb.metal, bars), []), gold, buy: () => { oneMax(q); return buyShaft(id, n); } };
    }
    const c = D.canUpgradeRoom(meta, id);
    if (c.locked || c.max || c.building) return { k, id, none: true, c };
    const b = D.roomBulk(meta, id, q), one = b.n <= 1, n = one ? 1 : b.n;
    const bars = one ? arr(D.NAMED_LAYERS, c.bc && c.bc.metal, c.bc && c.bc.bars) : b.bars, stone = one ? arr(5, c.sc && c.sc.type, c.sc && c.sc.n) : (b.stone || []);
    const pieces = piecesOf(one ? c.gold : b.gold, bars, stone);
    const ok = one ? c.ok : pieces.every((p) => p.have >= p.n);
    return { k, id, n, ok, gold: one ? c.gold : b.gold, pieces, secs: one ? c.secs : 0, why: c.why, c, buy: () => { oneMax(q); const got = buyRoom(id, n); if (got && D.buildOf(meta, id)) toast(`The builders start on the ${D.ROOM[id].name}: ${D.fmtDur(D.buildOf(meta, id).secs)}.`, 2600); return got; } };
  }
  const trim0 = (n) => f(n).replace(/(\.\d*?)0+(?=\D|$)/, '$1').replace(/\.(?=\D|$)/, ''); // 5.50K -> 5.5K
  const costEls = (o) => o.pieces.map((p) => h('span', { class: 'dv-pc' + (p.have < p.n ? ' short' : '') }, swatch(p.c), trim0(p.n), p.name === 'gold' ? '' : h('small', {}, p.short || p.name)));
  const priceEls = (o) => o.pieces.map((p) => h('span', { class: 'dv-pc' + (p.have < p.n ? ' short' : '') }, swatch(p.c), trim0(p.n), p.name !== 'gold' ? ` ${p.name}` : ''));
  const shortTxt = (o) => { const s0 = o.pieces.filter((p) => p.have < p.n); return s0.length ? `${s0.map((p) => `${f(p.n - p.have)} ${p.name}`).join(', ')} short` : (o.why || ''); };
  const gainOf = (k, id, n = 1) => (k === 'shaft' ? nextGain(`s${id}:${n}`, () => { meta.shafts[id] += n; }, () => { meta.shafts[id] -= n; }) : GAIN_ROOMS.has(id) ? nextGain(`r${id}:${n}`, () => { meta.rooms[id] += n; }, () => { meta.rooms[id] -= n; }) : null);
  const gainShort = (g) => (g && g.abs > 0.05 ? `${gainNum(g)}/h` : '');
  // the one upgrade button: buys when it can, and saves up when it cannot
  function dealBtn(o, big) {
    const L = o.k === 'shaft' ? meta.shafts[o.id] : meta.rooms[o.id], grand = o.k === 'room' && D.ROOM[o.id].grand;
    const tut = (o.k === 'shaft' ? 'shaft' : 'room-') + o.id;
    if (!o.ok && o.n > 1 && !big) return h('button', { class: 'btn dv-deal wait', disabled: true }, h('span', { class: 'dv-price' }, ...priceEls(o), h('em', {}, `×${o.n}`)), h('small', {}, 'Not yet')); // saving is for one level at a time
    if (o.ok) return h('button', { class: 'btn dv-deal' + (big ? ' big' : ''), 'data-tut': tut, onclick: (e) => { e.stopPropagation(); o.buy(); } },
      big ? h('b', {}, `${grand ? `Build stage ${L + 1}` : L ? `Upgrade to level ${L + o.n}` : 'Build it'}${o.secs ? ` · ⏱ ${D.fmtDur(o.secs)}` : ''}`) : null, h('span', { class: 'dv-price' }, ...priceEls(o), !big && o.n > 1 ? h('em', {}, `×${o.n}`) : null, !big && o.secs ? h('em', {}, `⏱ ${D.fmtDur(o.secs)}`) : null));
    const aimed = D.isAim(meta, o.k, o.id), can = !!D.aimCost(meta, { k: o.k, id: o.id }) && !o.pieces.every((p) => p.have >= p.n);
    return h('button', { class: 'btn dv-deal wait' + (big ? ' big' : '') + (aimed ? ' aimed' : ''), 'data-tut': tut, disabled: !can && !aimed, onclick: (e) => { e.stopPropagation(); if (aimed) stopAim(); else startAim(o.k, o.id); } },
      big ? h('b', {}, aimed ? '🎯 Saving for this · tap to stop' : can ? '🎯 Save for this' : o.why || 'Not yet') : null,
      h('span', { class: 'dv-price' }, ...priceEls(o)), big ? h('small', {}, shortTxt(o)) : h('small', {}, aimed ? '🎯 Saving' : can ? '🎯 Save up' : 'Not yet'));
  }
  const tags = new Map();
  function renderTags() {
    const show = building && !page, shut = shutFrom();
    canNow = new Set();
    for (const R1 of D.ROOMS) if (D.canUpgradeRoom(meta, R1.id).ok) canNow.add(R1.id);
    for (let i = 0; i < shut; i++) { const sb = D.shaftBars(i, meta.shafts[i]); if (meta.gold >= D.shaftCost(i, meta.shafts[i]) && meta.bars[sb.metal] >= sb.bars) canNow.add('s' + i); }
    tagLayer.hidden = !show;
    buildBar.hidden = !show;
    if (!show) return;
    const live = new Set();
    const put = (key, o, x0, y0, w, open, over) => {
      live.add(key);
      let t = tags.get(key);
      if (!t) { t = { el: h('button', { class: 'dv-tag-b' }) }; t.el.addEventListener('click', () => t.go()); tags.set(key, t); tagLayer.append(t.el); }
      t.go = () => { if (o.ok) o.buy(); else open(); }; // it buys exactly what it shows
      const g = o.k === 'dig' ? '' : o.n === 1 ? gainShort(gainOf(o.k, o.id)) : `×${o.n}`;
      const sig = JSON.stringify([o.ok, o.n, o.pieces && o.pieces.map((p) => [f(p.n), p.have < p.n]), g, over, D.isAim(meta, o.k, o.id), x0, y0, w, U, o.secs]);
      if (t.sig === sig) return;
      t.sig = sig;
      t.el.className = 'dv-tag-b' + (o.ok ? '' : ' wait') + (D.isAim(meta, o.k, o.id) ? ' aimed' : '');
      Object.assign(t.el.style, { left: `${x0 * U}px`, top: `${(y0 + UP) * U}px`, maxWidth: `${w * U}px`, translate: /^[rs]/.test(key) && key !== 'rgreathall' ? '0 calc(-100% + 39px)' : '' }); // they stand on the floor and grow upwards
      t.el.setAttribute('aria-label', `${o.k === 'dig' ? over : `${o.k === 'shaft' ? D.layer(o.id).name : D.ROOM[o.id].name}, ${o.ok ? 'buy' : 'not yet'}`}: ${o.pieces.map((p) => `${f(p.n)} ${p.name}`).join(', ')}`);
      const [gold, ...rest] = costEls(o), note = [o.secs ? `⏱ ${D.fmtDur(o.secs)}` : '', key === 'rgatehouse' ? '' : g].filter(Boolean).join(' ');
      t.el.replaceChildren(...[over ? h('small', {}, over) : null, h('span', { class: 'dv-price' }, gold, note ? h('em', {}, note) : null), rest.length ? h('span', { class: 'dv-price' }, ...rest) : null].filter(Boolean));
    };
    ROOM_LIST.forEach((id, k) => { const o = offer('room', id); if (o.none) return; const r = roomRect(k); put('r' + id, o, r.x + 3, r.y + CH - 19, r.w - (k % 2 ? 24 : 6), () => openRoom(id), meta.rooms[id] ? '' : 'Build'); });
    { const o = offer('room', 'greathall'); if (!o.none) put('rgreathall', o, HX + 4, HY - CUT + 13, HWf() - 28, () => openRoom('greathall'), `Great Hall, stage ${meta.rooms.greathall + 1}`); }
    { const o = offer('room', 'gatehouse'); if (!o.none) put('rgatehouse', o, 2, GB - CUT - 14, HX + 6, () => openRoom('gatehouse'), 'Gatehouse'); }
    for (let i = 0; i < shut; i++) put('s' + i, offer('shaft', i), 6, LAYERS_Y + i * LAYER_H + LAYER_H - 22, AW - 40, () => openLayer(i), '');
    if (!meta.dig && !veil && shut === meta.depth) {
      const cd = D.canDig(meta), L = D.layer(meta.depth);
      put('dig', { k: 'dig', id: 0, n: 0, ok: cd.ok, pieces: digPieces(cd.c), buy: digNow }, Math.round(AW * 0.12), LAYERS_Y + meta.depth * LAYER_H + 36, AW * 0.7, () => openPage('dig'), `Dig to ${L.name} · ⏱ ${D.fmtDur(D.digTime(meta, meta.depth))}`);
    }
    for (const [key, t] of tags) if (!live.has(key)) { t.el.remove(); tags.delete(key); }
  }
  const digPieces = (c) => { const need = Array(D.NAMED_LAYERS).fill(0); for (const [m, n] of c.need) need[m] = n; return piecesOf(c.gold, need, []); };
  function digNow() { const L = D.layer(meta.depth); if (D.startDig(meta)) { answered = true; feel.snd.crack(); feel.build('The dig begins'); toast(`Digging toward ${L.name}`); save(); refresh(); } }
  function drawBuildBar() {
    buildBar.replaceChildren(h('div', { class: 'seg dv-qty' }, ...[[1, '×1'], [10, '×10'], ['max', 'Max']].map(([v, l]) => h('button', { 'aria-pressed': String(qty === v), 'aria-label': `Buy ${l}`, onclick: () => { qty = v; feel.snd.tick(); drawBuildBar(); renderTags(); } }, l))),
      h('button', { class: 'dv-listbtn', onclick: () => openPage('list') }, 'As a list'));
  }
  drawBuildBar();
  function setBuild(v) { building = v; qty = 1; drawBuildBar(); store.set('dv:build', v); feel.snd.tick(); haptic(8); tabSig = ''; renderHud(); renderTags(); }
  // ----- full-screen pages -----
  function renderPage() {
    pageEl.hidden = !page; hud.hidden = !!page;
    const own = page === 'room' || page === 'layer' || page === 'dig'; // a place has its own button at the bottom instead of the bar
    tabBar.hidden = own; footEl.hidden = !own;
    if (!page) { secSig = ''; body.replaceChildren(); footEl.replaceChildren(); return; }
    const sec = page === 'book' ? bookSec() : '';
    if (page === 'room') {
      const room = D.ROOM[selRoom], L = meta.rooms[selRoom];
      pageTitle.replaceChildren(room.name, h('small', {}, !D.roomUnlocked(meta, selRoom) ? 'Locked' : room.grand ? `Stage ${L} of ${D.grandMax(selRoom)}` : L ? `Level ${L}` : 'Not built'));
    } else if (page === 'layer') pageTitle.replaceChildren(D.layer(selLayer).name, h('small', {}, `Level ${meta.shafts[selLayer]}`));
    else pageTitle.replaceChildren(page === 'book' ? D.holdName(meta) : PAGES[page]);
    if (secSig !== `${page}|${sec}`) {
      secSig = `${page}|${sec}`;
      secsEl.hidden = !sec;
      secsEl.replaceChildren(...(sec ? BOOK : []).map(([id, l]) => h('button', { class: 'dv-sec' + (id === sec ? ' on' : ''), onclick: () => { store.set('dv:sec:book', id); body.scrollTop = 0; renderPage(); } }, l)));
    }
    const y = body.scrollTop, held = () => (page === 'list' && listOrder && listOrder.last ? body.querySelector(`[data-key="${listOrder.last}"]`) : null), was = held(), top0 = was && was.offsetTop;
    body.replaceChildren(...[own ? null : tutorialCard(), pageContent(sec)].filter(Boolean));
    if (own) { const k = page === 'layer' ? 'shaft' : page, id = argOf(), ready = page !== 'dig' && D.isAim(meta, k, id) && offer(k, id, 1).ok; fill(footEl, ready ? h('button', { class: 'btn btn-soft dv-unaim', onclick: stopAim }, '🎯 Stop saving') : null, footOf()); }
    const now = was && held();
    body.scrollTop = y + (now ? now.offsetTop - top0 : 0); // the row tapped last stays under the finger, even when others grew
  }
  function pageContent(sec) {
    switch (page) {
      case 'room': return roomPage(selRoom);
      case 'layer': return layerPage(selLayer);
      case 'dig': return digPage();
      case 'list': return listPage();
      case 'heroes': return heroesPage();
      case 'journeys': return expedPart();
      case 'help': return helpPage();
      default: return sec === 'chronicle' ? chroniclePart() : sec === 'deeds' ? deedsPart() : overviewPart();
    }
  }
  function renderBody() { renderTags(); renderPage(); renderHud(); }
  function footOf() {
    if (page === 'layer') return dealBtn(offer('shaft', selLayer, 1), true);
    if (page === 'dig') {
      if (meta.dig) return h('small', { class: 'dv-dim' }, 'The diggers are at work.');
      const cd = D.canDig(meta), o = { pieces: digPieces(cd.c) };
      return h('button', { class: 'btn dv-deal big' + (cd.ok ? '' : ' wait'), disabled: !cd.ok, 'data-tut': 'dig', onclick: digNow }, h('b', {}, cd.ok ? `Start the dig · ⏱ ${D.fmtDur(D.digTime(meta, meta.depth))}` : 'Not yet'), h('span', { class: 'dv-price' }, ...priceEls(o)), cd.ok ? null : h('small', {}, shortTxt(o)));
    }
    const id = selRoom, c = D.canUpgradeRoom(meta, id), B = D.buildOf(meta, id);
    if (c.locked) return h('button', { class: 'btn dv-deal big wait', disabled: true }, h('b', {}, `🔒 Opens at ${D.layer(D.ROOM[id].unlock).name}`), h('small', {}, `then ${costText(c.gold, c.bc, c.sc)}`));
    if (c.max) return h('small', { class: 'dv-dim' }, 'Complete: nothing left to build here.');
    if (B) { const bp = D.buildProgress(B); return h('div', { class: 'dv-working' }, h('b', {}, B.start == null ? '⏱ Waiting for a free crew' : `⏱ ${STAGE_NAME[bp.stage]} · ${D.fmtDur(bp.left)} left`), h('div', { class: 'dv-bar' }, h('i', { style: { width: `${bp.pct * 100}%` } }))); }
    return dealBtn(offer('room', id, 1), true);
  }
  // a fold that remembers whether it stands open
  const openMore = new Set();
  function fold(key, title, ...kids) {
    kids = kids.flat().filter(Boolean); if (!kids.length) return null;
    const d = h('details', { class: 'dv-fold', open: openMore.has(key) }, h('summary', {}, title), ...kids);
    d.addEventListener('toggle', () => { if (d.isConnected) (d.open ? openMore.add(key) : openMore.delete(key)); });
    return d;
  }
  const firstLine = (t) => { const m = /^.*?[.!?](?=\s|$)/.exec(t); return m ? [m[0], t.slice(m[0].length).trim()] : [t, '']; };
  // a tile with what it is now and what the next level adds
  function nowTile(t, nx) {
    const now = tileEl(t), nxt = nx && nx[1] !== t[1] ? tileEl(t, nx).querySelector('i') : null;
    if (nxt && !/^[+-]?0(\.0+)?%?$/.test(nxt.textContent)) now.append(nxt); else if (nxt) return now; else if (nx && typeof t[1] === 'string' && nx[1] !== t[1]) now.append(h('i', {}, `then ${nx[1]}`));
    return now;
  }
  // ----- a room's page: its picture, what it does, what to do there, and the rest in a fold -----
  function roomPage(id) {
    const r = D.rates(meta), room = D.ROOM[id], c = D.canUpgradeRoom(meta, id), L = meta.rooms[id], built = !c.locked && (L > 0 || room.grand); // the gate and the hall stand from the start, just plain
    const I = roomInfo(id, r), nx = built && !c.max && !c.building ? infoAt(id, L + 1) : null, [lead, rest] = firstLine(I.lead), [warn, warn2] = firstLine(I.warn || '');
    const out = [roomPic(id), h('p', { class: 'dv-rlead' }, lead)];
    if (built && warn) out.push(h('div', { class: 'dv-rwarn' }, `⚠ ${warn}`));
    const tiles = (built ? I : infoAt(id, 1) || I).tiles.map((t, k) => nowTile(t, nx ? nx.tiles[k] : null));
    out.push(h('div', { class: 'dv-tiles' }, ...tiles));
    if (nx) { const next = room.grand ? 'the next stage' : `level ${L + 1}`; out.push(h('p', { class: 'dv-tnote' }, tiles.some((e) => e.querySelector('i')) ? [h('i', {}, 'Green'), ` is what ${next} adds`] : `${next.charAt(0).toUpperCase() + next.slice(1)} changes none of these on its own.`)); }
    else if (!built) out.push(h('p', { class: 'dv-tnote' }, 'What it brings once it is built.'));
    const own = built || keptFor(id) ? roomOwn(id, r) : { show: [], more: [] };
    out.push(...own.show);
    const list = (rows) => h('ul', { class: 'dv-rlist' }, ...rows);
    const steps = (rows) => list(rows.map(([lv, t], k) => { const now = built && L >= lv && L < (rows[k + 1] ? rows[k + 1][0] : Infinity); return h('li', { class: now ? 'now' : L >= lv ? 'done' : '' }, h('span', { class: 'k' }, `${room.grand ? '' : 'Lv '}${lv}`), h('span', {}, t), h('span', { class: 'v' }, now ? 'now' : L < lv && built ? `in ${lv - L}` : '')); }));
    const part = (title, rows, how) => (rows && rows.length ? [h('div', { class: 'dv-rsec' }, title), how(rows)] : []);
    out.push(fold('more', `More about the ${room.name.replace(/^The /, '')}`, note(rest), built ? note(warn2) : null, ...own.more, note(I.note), note(built && !c.max && !c.building ? (D.nextBuildNote(meta, id) || {}).text : null),
      ...part('It opens up', I.opens, (rows) => list(rows.map((t) => h('li', {}, h('span', { class: 'k' }, '·'), h('span', {}, t))))),
      ...part('What helps it', I.helps, (rows) => list(rows.map(([ic, t, d, v]) => h('li', {}, h('span', { class: 'k' }, ic), h('span', {}, h('b', {}, t), ` · ${d}`), h('span', { class: 'v' }, v))))),
      ...part(room.grand ? 'Its stages' : 'As it grows', I.grows, steps),
      ...part('What its upgrades are made of', I.walls, steps)));
    return h('div', { class: 'dv-place' }, ...out);
  }
  const note = (t) => (t ? h('p', { class: 'dv-rnote' }, t) : null);
  const hint = (t) => h('p', { class: 'hint' }, t);
  const headEl = (...kids) => h('div', { class: 'dv-head' }, ...kids.map((t) => h('span', {}, t)));
  // what can be seen or needs care in a room before it is built: the clan brings much of it from its last hold
  function keptFor(id) {
    if (id === 'halls') return true;
    if (id === 'tomb') return (meta.fallen || []).length > 0;
    if (id === 'museum') return meta.relics.length + meta.artifacts.length > 0;
    if (id === 'runehall') return Object.values(meta.runes || {}).some((v) => v > 0);
    if (id === 'library') return meta.books.some((v) => v > 0);
    if (id === 'guard') return D.activeBuffs(meta).length + D.horrorsKnown(meta).length > 0;
    return id === 'infirmary' && meta.dwarves.some(D.isHurt);
  }
  // what belongs to a room besides its level. show: what to do there; more: what is only read now and then
  function roomOwn(id, r) {
    switch (id) {
      case 'smelter': return smelterOwn(r);
      case 'workshop': return craftOwn(r);
      case 'farm': return farmOwn(r);
      case 'depot': return tradeOwn();
      case 'library': return libraryOwn(r);
      case 'runehall': return runesOwn();
      case 'museum': return museumOwn();
      case 'guildhall': return guildOwn();
      case 'halls': return hallsOwn(r);
      case 'guard': return guardOwn(r);
      case 'jail': return jailOwn();
      case 'infirmary': return infirmaryOwn(r);
      case 'tomb': return tombOwn();
      default: return { show: [], more: [] };
    }
  }
  function smelterOwn(r) {
    if (meta.depth < 2) return { show: [], more: [] };
    const ms = [...new Set(meta.shafts.map((L0, i) => D.metalOf(i)))];
    return {
      show: [h('div', { class: 'dv-item dv-smelt' }, h('div', { class: 'lbl' }, h('b', {}, 'Smelter fires'), h('small', {}, `${f(r.barsH)} bars/h: ${ms.map((m) => `${f(r.bars[m] * 3600)} ${D.layer(m).metal.toLowerCase()}`).join(' · ')}.`)),
        h('select', { class: 'dv-select', onchange: (e) => { D.setSmeltFocus(meta, e.target.value === '' ? null : +e.target.value); if (meta.digFocus) meta.digFocus = false; save(); refresh(); } },
          h('option', { value: '', selected: meta.smeltFocus == null }, 'Even'), ...ms.map((m) => h('option', { value: m, selected: meta.smeltFocus === m }, `More ${D.layer(m).metal.toLowerCase()}`))))],
      more: [note('Gold always counts your miners at their best; where they dig only decides the ore for bars and stone.')],
    };
  }
  function layerPic(i) {
    const c0 = document.createElement('canvas'); c0.width = AW; c0.height = LAYER_H; c0.className = 'dv-rpic';
    const keep = x, L0 = lights; x = c0.getContext('2d'); lights = [];
    try {
      x.drawImage(cached(`layer:${i}:true:${AW}`, AW, LAYER_H, () => paintLayer(i, true)), 0, 0); lantern(Math.round(AW * 0.5) + 1, 16);
      const ids = D.rates(meta).place.heroesAt[i].map((id) => meta.dwarves.find((d) => d.id === id)).filter(Boolean);
      (ids.length ? ids.slice(0, 5) : [anon(i)]).forEach((d, k) => dwarf(AW - 24 - k * 22, 34, d, { pick: true, flip: k >= 3 }));
    } finally { x = keep; lights = L0; }
    return c0;
  }
  // ----- a mine layer's page: its shaft, who digs there, and the way to the layers above and below -----
  function layerPage(i) {
    const r = D.rates(meta), L = D.layer(i), n = shutFrom(), lv = meta.shafts[i];
    let oreNext = 0;
    meta.shafts[i]++; try { oreNext = D.rates(meta).oreH[i]; } finally { meta.shafts[i]--; D.rates(meta); }
    const step = (j, t, l) => h('button', { class: 'dv-step2', disabled: j < 0 || j >= n, onclick: () => { selLayer = j; body.scrollTop = 0; renderPage(); feel.snd.tick(); } }, `${t} ${l}`);
    const gain = gainOf('shaft', i), more = gain && gain.abs > 0.05, mh = D.mineHands(meta);
    return h('div', { class: 'dv-place', style: { '--m': L.color } }, layerPic(i),
      h('div', { class: 'dv-steps' }, step(i - 1, '▴', i > 0 ? D.layer(i - 1).name : 'Up'), step(i + 1, '▾', i + 1 < n ? D.layer(i + 1).name : 'Down')),
      h('div', { class: 'dv-tiles' }, nowTile([`${L.metal} ore`, r.oreH[i], '/h'], [0, oreNext, '/h']), nowTile(['Gems', `${(D.shaftGemsH(meta, i) * r.gemMult).toFixed(2)}/h`]), nowTile(['Miners', `${Math.round(r.crew[i])} of ${D.shaftSpots(lv)}`])),
      h('p', { class: 'dv-tnote' }, more ? [h('i', {}, gainNum(gain)), ` gold an hour with level ${lv + 1}`] : `Level ${lv + 1} brings no more gold until more miners dig here.`), doubleBar(i),
      meta.dig ? null : starveCard(),
      D.aimShaft(meta) != null ? hint(`🎯 While you save for ${aimName(meta.aim)}, the miners fill ${D.layer(D.aimShaft(meta)).name} first. These settings count again afterwards.`) : null,
      crewRow(i, r), crewSummary(r),
      fold('more', 'More about the mines',
        note(`${minersText()}. Heroes and hands you place stay put; the rest fill the shafts by priority (High first, deepest first among equals). Off shafts keep only their own hand.${mh ? ` A hero fills about one place in a shaft; a company hand fills ${(+r.place.handPow.toFixed(2))} of one.` : ''}`),
        note(`Every level makes miners here dig +${Math.round(D.ECON.shaftLv * 100)}% more, brings up ${f(D.haulOre(i, 1))} more ore an hour before bonuses for bars and stone, even with no miners here, and makes room for 3 more miners. Output doubles at levels ${D.SHAFT_DOUBLES.join(', ')}. Raiders here: ${L.foes.join(', ')}.`)));
  }
  function digPage() {
    const L = D.layer(meta.depth), c0 = document.createElement('canvas');
    c0.width = AW; c0.height = LAYER_H; c0.className = 'dv-rpic';
    c0.getContext('2d').drawImage(cached(`layer:${meta.depth}:false:${AW}`, AW, LAYER_H, () => paintLayer(meta.depth, false)), 0, 0);
    if (meta.dig) {
      const p = Math.min(1, (D.now() - meta.dig.startAt) / (meta.dig.endAt - meta.dig.startAt)), find = D.nextDigFind(meta);
      return h('div', { class: 'dv-place' }, c0, h('div', { class: 'dv-card dig' }, h('b', {}, `Digging toward ${D.layer(meta.dig.layer).name}`),
        h('div', { class: 'dv-bar' }, h('i', { style: { width: (p * 100).toFixed(1) + '%' } })),
        h('small', {}, `${D.fmtDur((meta.dig.endAt - D.now()) / 1000)} left`),
        find ? h('small', { class: 'dv-gain' }, `💎 The diggers may strike something worth having in about ${D.fmtDur(Math.max(0, (find - D.now()) / 1000))}`) : null));
    }
    const cd = D.canDig(meta), short = cd.c.gold - meta.gold;
    return h('div', { class: 'dv-place' }, c0, h('p', { class: 'dv-rlead' }, `${L.name} lies below, with ${L.metal.toLowerCase()} in its rock.`),
      short > 0 ? hint(`Gold for it in about ${D.fmtDur(short / Math.max(1e-6, D.rates(meta).gold))} if you spend nothing else.`) : null, digFocusRow(cd));
  }
  // everything that can be bought, the affordable first
  let listOrder = null; // sorted afresh each time the list is opened or another amount is picked
  function listPage() {
    const all = [...D.ROOMS.map((R1) => offer('room', R1.id)), ...meta.shafts.map((_, i) => i).filter((i) => i < shutFrom()).map((i) => offer('shaft', i))], key = (o) => o.k + o.id;
    // most effective first: what holds the hold back, then the best mix of gain and price, then the rest.
    // Simulated: a mix of gain and price does a little better than the biggest gain, and clearly better than the fastest payback.
    const r = D.rates(meta), need = (o) => (o.k === 'room' && !o.none ? D.roomNeed(meta, o.id, r) : null);
    const worth = (o) => { const g = o.none ? null : gainOf(o.k, o.id, o.n); return g && g.abs > 0.05 ? g.abs / Math.sqrt(Math.max(1, o.gold)) : 0; };
    const tall = new Map(listOrder ? [...body.querySelectorAll('.dv-row2')].map((e) => [e.dataset.key, e.offsetHeight]) : []); // a row never shrinks while the list is open
    const row = (o) => { const lv = o.k === 'shaft' ? meta.shafts[o.id] : meta.rooms[o.id], why = need(o), g = gainTxt(gainOf(o.k, o.id, o.none ? 1 : o.n));
      return h('div', { class: 'dv-item dv-row2', 'data-key': key(o), onpointerdown: () => { listOrder.last = key(o); }, style: { minHeight: tall.has(key(o)) ? `${tall.get(key(o))}px` : '', '--m': o.k === 'shaft' ? D.layer(o.id).color : 'transparent' } }, h('button', { class: 'lbl', onclick: () => (o.k === 'shaft' ? openLayer(o.id) : openRoom(o.id)) }, h('b', {}, o.k === 'shaft' ? D.layer(o.id).name : D.ROOM[o.id].name), h('span', { class: 'dv-lv' }, o.k === 'room' && D.ROOM[o.id].grand ? `Stage ${lv}` : lv ? `Lv ${lv}` : 'New'), h('small', { class: g && !why ? 'dv-gain' : '' }, why || (g ? g.replace(/ \(.*/, '') : '') || (o.k === 'room' ? firstLine(D.ROOM[o.id].desc)[0] : 'More room for miners'))), o.none ? h('small', { class: 'dv-dim dv-state' }, o.c.building ? 'Being built' : o.c.max ? 'Complete' : 'Locked') : dealBtn(o)); };
    // the order stays as it was when the list was opened: nothing moves under a finger that taps again
    if (!listOrder) { const rank = new Map(all.map((o) => [key(o), need(o) ? 1e99 : worth(o)])), by = (a, b) => rank.get(key(b)) - rank.get(key(a)), can = all.filter((o) => !o.none); listOrder = { yes: can.filter((o) => o.ok).sort(by).map(key), no: can.filter((o) => !o.ok).sort(by).map(key) }; }
    const known = new Set([...listOrder.yes, ...listOrder.no]); for (const o of all) if (!o.none && !known.has(key(o))) listOrder.no.push(key(o));
    const at = new Map(all.map((o) => [key(o), o])), rows = (keys) => keys.map((k) => at.get(k)).filter(Boolean), yes = rows(listOrder.yes), no = rows(listOrder.no);
    return h('div', {}, h('div', { class: 'dv-qty-row' }, qtyPick()), h('div', { class: 'dv-head' }, h('span', {}, `You can buy now · ${all.filter((o) => o.ok).length}`)), ...yes.map(row), no.length ? h('div', { class: 'dv-head' }, h('span', {}, no.some((o) => o.ok) ? 'Orange can be bought by now' : no.some((o) => !o.none && o.n <= 1) ? 'Not yet: tap a price to save for it' : 'Not yet')) : null, ...no.map(row));
  }
  // a purchase that makes no sound of its own gets the plain one
  let answered = false;
  const btnBuy = (label, can, on, sub, tut) => h('button', { class: 'btn dv-buy' + (can ? '' : ' off'), disabled: !can, 'data-tut': tut || null, onclick: () => {
    const g0 = meta.gold, m0 = meta.gems; answered = false; on();
    if (!answered && (meta.gold < g0 || meta.gems < m0)) feel.buy(null);
  } }, label, sub ? h('small', {}, sub) : null);
  // one more level of a shaft: a knock, sparks in the colour of its metal, and what it adds
  function buyShaft(i, n) {
    const g = n === 1 ? gainTxt(gainOf('shaft', i)) : null;
    const x0 = D.shaftDouble(meta.shafts[i]), k = D.upgradeShaft(meta, i, n);
    if (!k) return 0;
    answered = true;
    if (D.shaftDouble(meta.shafts[i]) > x0) { feel.big('Double!', D.layer(i).color); shake = 7; toast(`${D.layer(i).name} reaches level ${meta.shafts[i]}: its output doubles.`, 2600); }
    else feel.buy(k > 1 ? `+${k} levels` : g ? g.replace(/ \(.*/, '') : `Level ${meta.shafts[i]}`, D.layer(i).color);
    save(); refresh();
    return k;
  }
  function buyRoom(id, n) {
    const k = n > 1 ? D.upgradeRoomN(meta, id, n) : D.upgradeRoom(meta, id);
    if (!k) return 0;
    answered = true;
    if (D.buildOf(meta, id)) feel.build('Work begins'); else feel.buy(n > 1 ? `+${k} levels` : `Level ${meta.rooms[id]}`);
    save(); refresh();
    return k;
  }
  const costText = (gold, bc, sc) => `${f(gold)} gold${bc ? ` + ${f(bc.bars)} ${D.layer(bc.metal).metal}` : ''}${sc ? ` + ${f(sc.n)} ${D.STONES[sc.type].name.toLowerCase()}` : ''}`;

  function tutorialCard() {
    const st = D.tutorialStep(meta);
    if (!st) return null;
    const waiting = st.needs && !st.needs(meta);
    return h('div', { class: 'dv-tut' },
      h('div', { class: 'dv-tut-head' }, h('small', {}, st.final ? 'Guide' : st.name || `Guide · step ${meta.tut + 1} of ${D.TUTORIAL.length - 1}`), h('button', { class: 'dv-tut-skip', onclick: () => { D.skipGuide(meta); save(); renderBody(); } }, st.final ? '' : 'Skip guide')),
      h('b', {}, st.title), st.reward ? h('div', { class: 'dv-reward' }, `📦 ${meta.motherHold} sends +${D.rewardText(st.reward)}`) : null, h('p', {}, waiting ? `${st.text} (${st.wait || `Unlocks when you reach the ${D.layer(1).name}.`})` : st.text),
      h('div', { class: 'row' }, st.final ? h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, onclick: () => { meta.tut = D.TUTORIAL.length; save(); renderBody(); toast('The Deep provides.', 2200); } }, 'Got it')
        : waiting ? null : h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, onclick: () => showMe(st) }, 'Show me')));
  }
  function tutPlace(target) {
    if (!target) return null;
    if (target === 'horn') return 'scene';
    if (target === 'dig') return ['dig'];
    if (/^shaft/.test(target)) return ['layer', +target.slice(5)];
    if (target === 'hire') return ['heroes'];
    if (target === 'charter') return ['room', 'guildhall'];
    if (/^room-/.test(target)) return ['room', target.slice(5)];
    return null;
  }
  function showMe(st) {
    const stTarget = typeof st.target === 'function' ? st.target(meta) : st.target;
    const pl = tutPlace(stTarget);
    if (building) setBuild(false); // the guide and the horn are on the plain hold
    if (pl === 'scene') closeAll(); else if (pl) openPage(pl[0], pl[1]);
    requestAnimationFrame(() => {
      const el = stTarget && document.querySelector(`[data-tut="${stTarget}"]`);
      if (!el) { toast('Not available just yet: keep mining!'); return; }
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.remove('dv-pulse'); void el.offsetWidth; el.classList.add('dv-pulse');
      setTimeout(() => el.classList.remove('dv-pulse'), 4000);
    });
  }
  const qtyPick = () => h('div', { class: 'dv-qty-wrap' }, h('small', {}, 'Buy'), h('div', { class: 'seg dv-qty' }, ...[[1, '×1'], [10, '×10'], ['max', 'Max']].map(([v, l]) => h('button', { 'aria-pressed': String(qty === v), onclick: () => { qty = v; listOrder = null; drawBuildBar(); renderBody(); } }, l))));
  function overviewPart() {
    const r = D.rates(meta), odds = D.raidOdds(r.defense, r.threat), g = growStage(), nxt = GROW[g + 1];
    const line = (a, b) => h('div', { class: 'dv-ledger-line' }, h('span', {}, a), h('b', {}, b));
    const out = [h('div', { class: 'dv-stats' }, stat('Gold', `${f(r.gold * 3600)}/h`), stat('Spirits', `${Math.round(r.morale * 100)}%`, r.morale < 1 ? 'warn' : ''), stat('Raids held', `${Math.round(odds * 100)}%`, odds < 0.7 && D.roomUnlocked(meta, 'guard') ? 'warn' : ''), stat('Works alone', `${+D.capHours(meta).toFixed(1)} h`)),
      h('div', { class: 'dv-ledger' }, line('Dwarves', `${f(r.pop)}: ${meta.dwarves.length} heroes, ${f(r.hands)} hands`), line('Mountain', D.MOUNTAIN[meta.mountain].name), line('Sent out from', meta.motherHold || '—'), line('Renown', `${meta.renown}`), line('Deepest ever', D.layer(meta.stats.deepest - 1).name), line('Raids won / lost', `${f(meta.stats.raidsWon)} / ${f(meta.stats.raidsLost)}`), line('Honor', `${HN.honorOf(meta)} · ${HN.holdTitle(meta)}`), line('From outside', `${GROW_NAME[g]}${nxt ? `, grows at ${nxt} dwarves` : ''}`),
        D.prisonerCount(meta) ? line('In the jail', `${D.prisonerCount(meta)}, raids ${Math.round((1 - D.jailMult(meta)) * 100)}% weaker`) : null, (() => { const hu = meta.dwarves.filter(D.isHurt); return hu.length ? line('Wounded', hu.map((d) => d.name).join(', ')) : null; })(), (() => { const ag = meta.dwarves.filter((d) => D.ageStatus(d)); return ag.length ? line('Growing old', ag.map((d) => d.name).join(', ')) : null; })())];
    if (meta.depth >= D.PRESTIGE_DEPTH) out.push(h('div', { class: 'dv-card hold' }, h('b', {}, 'Found a new hold'), h('small', {}, `Start anew under another mountain with +${D.renownGain(meta)} renown: +10% output for every point. Runes, relics and dwarves come along.`), h('div', { class: 'dv-row' }, h('span', {}), btnBuy('Choose a mountain', true, showPrestige))));
    else out.push(h('p', { class: 'hint' }, `Reach ${D.layer(D.PRESTIGE_DEPTH - 1).name} to found new holds and earn renown.`));
    out.push(h('div', { class: 'row' }, h('button', { class: 'btn btn-soft', onclick: () => showHold(meta.holdNo) }, 'The hold’s record')));
    return h('div', {}, ...out);
  }
  // what one more level would add to the hold's gold an hour (ore sold plus crafted goods and spare ale), worked out on the spot
  let gainMemo = { key: '', v: {} };
  const goldAll = (r, keep) => r.gold * 3600 + D.craftGoldH(meta, r, keep) + D.aleFlow(meta, r).gold;
  function nextGain(key, apply, undo) {
    const sig = `${meta.shafts.join(',')}|${Object.values(meta.rooms).join(',')}|${meta.dwarves.length}|${Math.floor(D.now() / 20000)}`;
    if (gainMemo.key !== sig) gainMemo = { key: sig, v: {} };
    if (key in gainMemo.v) return gainMemo.v[key];
    let g = null;
    const aim = meta.aim; meta.aim = null; // judged with the crews in their usual places
    try {
      const keep = D.keepBars(meta), g0 = goldAll(D.rates(meta), keep);
      apply();
      try { const g1 = goldAll(D.rates(meta), keep); g = { abs: g1 - g0, pct: (g1 - g0) / Math.max(1e-9, g0) }; } finally { undo(); }
    } catch (e) { g = null; } finally { meta.aim = aim; }
    return (gainMemo.v[key] = g);
  }
  const gainNum = (g) => `+${g.abs >= 10 ? f(g.abs) : g.abs.toFixed(1)}`;
  const gainTxt = (g) => (g && g.abs > 0.05 ? `${gainNum(g)} gold/h (+${(g.pct * 100).toFixed(g.pct < 0.1 ? 1 : 0)}%)` : null);
  const GAIN_ROOMS = new Set(['forge', 'tavern', 'workshop', 'depot', 'greathall', 'gatehouse', 'farm', 'brewery']);
  // how far to the shaft's next doubling
  function doubleBar(i) {
    const L = meta.shafts[i], to = D.nextDouble(L);
    if (!to) return h('small', { class: 'dv-gain' }, `Output ×${D.shaftDouble(L)}`);
    const from = [0, ...D.SHAFT_DOUBLES].filter((q) => q <= L).pop();
    return h('div', { class: 'dv-dbl' }, h('div', { class: 'dv-bar' }, h('i', { style: { width: `${((L - from) / (to - from)) * 100}%` } })), h('small', {}, to - L === 1 ? 'Next level doubles its output!' : `Output doubles at level ${to}`));
  }
  // ----- saving for one thing -----
  const aimName = (a) => (a.k === 'shaft' ? `${D.layer(a.id).name} level ${meta.shafts[a.id] + 1}` : D.ROOM[a.id].grand ? `${D.ROOM[a.id].name} stage ${meta.rooms[a.id] + 1}` : `${D.ROOM[a.id].name} level ${meta.rooms[a.id] + 1}`);
  const hrs = (hh) => (Number.isFinite(hh) ? D.fmtDur(Math.max(60, hh * 3600)) : 'more than a year');
  function startAim(k, id) {
    const a = D.setAim(meta, k, id);
    if (!a) return;
    feel.build('Saving for this'); aimMemo.at = 0; aimTold = false; save(); refresh();
    toast(a.steer ? `The miners turn to what is missing: about ${hrs(a.after)} instead of ${hrs(a.before)}. Then they return to their usual places.${a.dig ? ' Their focus on the dig ends.' : ''}` : `Its bars are set aside. About ${hrs(a.after)} to go.`, 3800);
  }
  function stopAim() { D.clearAim(meta); haptic(8); save(); refresh(); toast('No longer saving. The miners return to their usual places.'); }
  const aimMemo = { at: 0, sig: '', w: 0 };
  let aimTold = false;
  function renderAim() {
    const a = meta.aim, c = a && D.aimCost(meta);
    aimPill.hidden = !c;
    if (!c) return;
    const sig = `${a.k}${a.id}${meta.digFocus}`, t = performance.now();
    if (sig !== aimMemo.sig || t - aimMemo.at > 5000) { aimMemo.sig = sig; aimMemo.at = t; D.reviewAim(meta); aimMemo.w = D.aimWait(meta, a.steer && !meta.digFocus); }
    const p = D.aimProgress(meta), ready = p >= 1 && !meta.pending;
    aimPill.classList.toggle('ready', ready);
    aimPill.replaceChildren(h('i', { style: { width: `${p * 100}%` } }), h('span', {}, `🎯 ${aimName(a)} · ${ready ? 'ready!' : p >= 1 ? 'collect the haul' : `about ${hrs(aimMemo.w)}`}`));
    if (ready && !aimTold) { aimTold = true; feel.snd.double(); toast(`🎯 Everything for ${aimName(a)} is here.`, 3000); }
    if (!ready) aimTold = false;
  }
  const durH = (hh) => (Number.isFinite(hh) ? `about ${D.fmtDur(hh * 3600)}` : 'never');
  const starveTxt = (cs) => `ready in ${durH(cs.set)} with your shaft settings, ${durH(cs.auto)} with every shaft on Normal and everyone on Auto. Gold is counted the same either way.`;
  function allAuto() { D.resetCrews(meta); haptic(10); save(); refresh(); toast('Every shaft is back to Normal, with every miner on Auto.'); }
  function starveCard() {
    const cs = D.crewStarve(meta);
    return cs ? h('div', { class: 'dv-card warn' }, h('b', {}, '⚠ Your shaft settings are slowing the dig'), h('small', {}, `The bars for ${D.layer(meta.depth).name} are ${starveTxt(cs)}`),
      h('div', { class: 'dv-row' }, h('span', {}), h('button', { class: 'btn btn-soft', onclick: allAuto }, 'Reset crews'))) : null;
  }
  // what ten more hands in a company would do to the hold's gold, and whether food and ale can stand them
  function handsLine(rid) {
    const c = meta.companies[rid];
    const n = Math.min(10, D.handRoom(meta), D.companyCap(meta) - c.workers);
    if (n <= 0) return null;
    const r = D.rates(meta);
    const room = Math.floor(Math.min(r.foodSupply - r.foodNeed, r.aleSupply - r.aleNeed) / D.ECON.handUpkeep); // hands the spare food and ale can keep
    const feeds = rid === 'farmer';
    const g = nextGain(`h${rid}${n}:${c.workers}:${D.population(meta)}`, () => { c.workers += n; }, () => { c.workers -= n; });
    const t = g && Math.abs(g.abs) > 0.05 ? `${g.abs > 0 ? '+' : '−'}${f(Math.abs(g.abs))} gold/h` : null;
    if (feeds) {
      c.workers += n; let r2; try { r2 = D.rates(meta); } finally { c.workers -= n; }
      const neg = (x) => String(x).replace('-', '−'), fd = (q) => Math.floor(q.foodSupply - q.foodNeed), al = (q) => Math.floor(q.aleSupply - q.aleNeed);
      return h('small', { class: fd(r2) + al(r2) > fd(r) + al(r) ? 'dv-gain' : '' }, `${n} more hands: food to spare ${neg(fd(r))} → ${neg(fd(r2))}, ale ${neg(al(r))} → ${neg(al(r2))}${t ? ` · ${t}` : ''}`);
    }
    if (room < n) return h('small', { class: 'dv-warn' }, `⚠ Food and ale for ${room > 0 ? `only ${room} more` : 'no more'} hand${room === 1 ? '' : 's'}. ${n} more hands here${t ? `: ${t}` : ''}, and spirits fall as they go short. Add farmers first.`);
    if (g && g.abs < -0.05) return h('small', { class: 'dv-warn' }, `⚠ ${n} more hands here: ${t}. This trade earns no gold, and every new mouth spreads the tavern’s cheer thinner. Worth it only if you need more ${D.roleName(rid).toLowerCase()}s.`);
    return t ? h('small', { class: 'dv-gain' }, `${n} more hands: ${t}`) : null;
  }
  // point the miners and the smelter at what the next dig needs
  function digFocusRow(cd) {
    if (meta.digFocus) return h('div', { class: 'dv-row' }, h('small', { class: 'dv-timed' }, `⛏ Miners focused on this dig · bars ready in about ${D.fmtDur(D.digWait(meta) * 3600)}`), h('button', { class: 'btn btn-soft', onclick: () => { D.clearFocus(meta); save(); refresh(); toast('The miners return to their usual places.'); } }, 'Stop'));
    if (cd.ok || !cd.c.need.some(([m, n]) => meta.bars[m] < n)) return null;
    const sc = starveCard();
    if (sc) return sc;
    const pv = D.focusPreview(meta);
    if (!pv || !(pv.after < pv.before - 0.05)) return h('small', { class: 'dv-dim' }, `Bars ready in about ${D.fmtDur(D.digWait(meta) * 3600)}.`);
    return h('div', { class: 'dv-row' }, h('small', {}, `Bars ready in about ${D.fmtDur(pv.before * 3600)}; focusing the miners: about ${D.fmtDur(pv.after * 3600)} (gold unchanged).`),
      h('button', { class: 'btn btn-soft', onclick: () => { if (D.focusDig(meta)) { haptic(15); save(); refresh(); toast('The miners turn to the veins the dig needs. They return to their usual places once it starts.', 3000); } } }, 'Focus on this dig'));
  }
  // who digs where: the shafts' priorities, heroes placed at a shaft, and hands set for a shaft
  const plural = (n, one, many) => `${f(n)} ${n === 1 ? one : many}`;
  const handStep = (mh) => (mh < 20 ? 1 : mh < 100 ? 5 : mh < 400 ? 10 : 25);
  const minersText = () => {
    const hm = D.heroMiners(meta), mh = D.mineHands(meta), home = hm.filter((d) => !d.away && !D.isHurt(d)).length;
    return [`${plural(hm.length, 'hero miner', 'hero miners')}${home < hm.length ? ` (${home} at work)` : ''}`, mh ? plural(mh, 'company hand', 'company hands') : null].filter(Boolean).join(' and ');
  };
  function crewSummary(r) {
    const p = r.place, hm = D.heroMiners(meta), placed = hm.filter((d) => d.shaft != null).length;
    return h('div', { class: 'dv-card' }, h('b', {}, 'All miners'),
      p.idleHeroes + p.idleHands > 0 ? h('small', { class: 'dv-warn' }, `⚠ ${[p.idleHeroes ? plural(p.idleHeroes, 'hero', 'heroes') : '', p.idleHands ? plural(p.idleHands, 'hand', 'hands') : ''].filter(Boolean).join(' and ')} with no room to dig.`) : null,
      h('div', { class: 'dv-row' }, h('small', {}, placed ? `${placed} hero${placed > 1 ? 'es' : ''} placed by hand.` : 'Every hero on Auto.'),
        h('div', { class: 'dv-crew', style: { marginTop: 0 } }, hm.length ? h('button', { class: 'chip', onclick: () => heroPlaceSheet() }, 'Place heroes') : null, D.crewsSet(meta) ? h('button', { class: 'chip', onclick: allAuto }, 'Reset all') : null)));
  }
  function crewRow(i, r) {
    const p = r.place, pr = D.prioOf(meta, i), set = (meta.handsAt || [])[i], mh = D.mineHands(meta);
    const heroes = p.heroesAt[i].map((id) => meta.dwarves.find((d) => d.id === id)).filter(Boolean);
    const here = p.handsHere[i];
    const done = () => { haptic(8); save(); refresh(); };
    const names = heroes.length ? ` (${heroes.slice(0, 4).map((d) => d.name.split(' ')[0] + (d.shaft === i ? ' 📌' : '')).join(', ')}${heroes.length > 4 ? ` +${heroes.length - 4}` : ''})` : '';
    const working = [heroes.length ? plural(heroes.length, 'hero', 'heroes') + names : '', here ? plural(here, 'hand', 'hands') : ''].filter(Boolean).join(' + ') || 'only the shaft’s own hand';
    const bumped = p.bumped.map((id) => meta.dwarves.find((d) => d.id === id)).filter((d) => d && d.shaft === i);
    const cur = set == null ? here : set, step = handStep(mh);
    const why = set != null && here < set ? (D.shaftSpots(meta.shafts[i]) - r.crew[i] < p.handPow ? 'the shaft is full' : 'no more hands to spare (shafts with higher priority were set first)') : null;
    return h('div', { class: 'dv-crew-box' },
      h('div', { class: 'dv-crew' }, h('small', { class: 'dv-crew-l' }, 'Priority'), ...[3, 2, 1, 0].map((k) => h('button', { class: 'chip' + (pr === k ? ' on' : ''), onclick: () => { D.setPrio(meta, i, k); done(); } }, D.PRIO[k]))),
      h('small', { class: 'dv-crew-now' }, `Working now: ${working}`),
      mh ? h('div', { class: 'dv-crew' }, h('small', { class: 'dv-crew-l' }, 'Hands'),
        h('button', { class: 'chip' + (set == null ? ' on' : ''), onclick: () => { D.setHands(meta, i, null); done(); } }, 'Auto'),
        h('button', { class: 'chip', disabled: cur <= 0, onclick: () => { D.setHands(meta, i, Math.max(0, cur - step)); done(); } }, `−${step}`),
        h('small', {}, set == null ? `${f(here)} (auto)` : `${f(set)} set`),
        h('button', { class: 'chip', disabled: cur >= mh, onclick: () => { D.setHands(meta, i, Math.min(mh, cur + step)); done(); } }, `+${step}`)) : null,
      why ? h('small', { class: 'dv-warn' }, `⚠ ${f(set)} hands set, ${f(here)} working: ${why}.`) : null,
      bumped.length ? h('small', { class: 'dv-warn' }, `⚠ ${bumped.map((d) => d.name.split(' ')[0]).join(', ')} placed here, but the shaft is full; digging elsewhere for now.`) : null);
  }
  // place each hero miner at a shaft, or leave them on Auto
  function heroPlaceSheet() {
    const r = D.rates(meta), p = r.place;
    const where = (d) => { const i = p.heroesAt.findIndex((a) => a.includes(d.id)); return i < 0 ? null : i; };
    const open = meta.shafts.map((L, i) => i).reverse();
    const close = sheet('Place hero miners', h('div', {},
      h('p', { class: 'hint', style: { textAlign: 'left' } }, 'A placed hero digs at their shaft whenever they are home. Heroes on Auto go where the shaft priorities send them.'),
      ...D.heroMiners(meta).map((d) => {
        const w = where(d), st = d.away ? 'away' : D.isHurt(d) ? 'wounded' : w == null ? 'no room' : D.layer(w).name;
        return h('div', { class: 'dv-item' }, h('div', { class: 'lbl' }, h('b', {}, d.name), h('small', {}, `Lv ${D.dwarfLevel(d)} · now: ${st}${d.shelter ? ' · sheltered' : ''}`)),
          h('select', { class: 'dv-select', onchange: (e) => { D.placeHero(meta, d.id, e.target.value === '' ? null : +e.target.value); haptic(8); save(); refresh(); close(); heroPlaceSheet(); } },
            h('option', { value: '', selected: d.shaft == null }, 'Auto'), ...open.map((i) => h('option', { value: i, selected: d.shaft === i }, D.layer(i).name))));
      })));
  }
  const stat = (l, v, cls = '') => h('div', { class: 'dv-stat ' + cls }, h('small', {}, l), h('b', {}, v));
  function chooseFounderForOldHold() {
    let close = null;
    const form = founderForm({ confirm: 'Make them founder', onDone: (f0) => { close(); D.adoptFounder(meta, f0); save(); refresh(); toast(`${meta.founder.name} leads the clan. By pick and hammer!`, 2600); } });
    close = sheet('Choose your founder', form);
  }
  function heroesPage() {
    let role = D.roleOf(store.get('dv:hireRole', 'miner')); if (!D.ROLE[role]) role = 'miner';
    const chamber = D.heroRoom(meta), more = meta.dwarves.length < D.MAX_HEROES, cost = D.recruitCost(meta), out = [];
    if (!meta.founder || !meta.dwarves.some((d) => d.id === meta.founder.dwarfId)) out.push(h('div', { class: 'dv-card founder' }, h('b', {}, 'Your hold has no recorded founder'), h('small', {}, 'Choose one now: they join the clan and their specialty boosts the whole hold.'),
      h('div', { class: 'dv-row' }, h('span', {}), btnBuy('Choose a founder', true, chooseFounderForOldHold))));
    out.push(headEl(`Heroes · ${meta.dwarves.length}/${D.rates(meta).heroBeds}`), h('div', { class: 'dv-card' },
      h('div', { class: 'dv-row' }, h('select', { class: 'dv-select', 'aria-label': 'Trade of the new hero', onchange: (e) => { role = e.target.value; store.set('dv:hireRole', role); } }, ...D.ROLES.map((q) => h('option', { value: q.id, selected: q.id === role }, q.name))),
        btnBuy(!more ? 'Hero roll full' : chamber ? `Hire · ${f(cost)}` : 'No hero chamber', more && chamber && meta.gold >= cost, () => { const d = D.hire(meta, role); if (d) { toast(`${d.name} joins the clan!`, 2000); haptic(20); save(); refresh(); } }, more && chamber && meta.gold < cost ? `${f(cost - meta.gold)} short` : null, 'hire')),
      more && !chamber ? h('div', { class: 'dv-row' }, h('small', {}, 'Every hero chamber is taken. Raise the Halls for more.'), h('button', { class: 'btn btn-soft', onclick: () => openRoom('halls') }, 'Halls')) : null));
    // the list says who they are and what they are doing; gear, traits and marks are on their own sheet
    for (const d of meta.dwarves.slice().sort((a, b) => b.xp - a.xp)) {
      const L = D.dwarfLevel(d), p = (d.xp - D.xpFor(L)) / (D.xpFor(L + 1) - D.xpFor(L)), age = D.ageStatus(d);
      const leads = Object.entries(meta.companies).filter(([, c]) => c.master === d.id).map(([rid]) => D.roleName(rid).toLowerCase() + 's');
      const says = [`Lv ${L}`, leads.length ? `leads the ${leads.join(', ')}` : '', d.away ? 'away on an expedition' : '',
        D.isHurt(d) ? `${d.hurt.grave ? 'gravely ' : ''}wounded, ${D.fmtDur((d.hurt.until - D.now()) / 1000)}` : d.shelter ? 'sheltered' : '',
        age ? (age.frail ? 'very old' : `growing old (~${age.daysLeft} d)`) : ''].filter(Boolean).join(' · ');
      out.push(h('div', { class: 'dv-dwarf tap' + (D.isHurt(d) ? ' hurt' : ''), onclick: () => showHero(d) }, h('button', { class: 'dv-face-btn', 'aria-label': `About ${d.name}` }, portrait(d)),
        h('div', { class: 'lbl' }, h('b', {}, d.name, d.founder ? h('span', { class: 'dv-lv' }, 'Founder') : null), h('small', {}, says), h('div', { class: 'dv-bar thin' }, h('i', { style: { width: (p * 100).toFixed(1) + '%' } }))),
        h('span', { class: 'dv-trade' }, D.roleName(d.role)), h('span', { class: 'dv-go2', 'aria-hidden': 'true' }, '›')));
    }
    return h('div', {}, ...out);
  }
  // the Halls: how many live here, and what they eat and drink
  function hallsOwn(r) {
    const co = Object.keys(meta.companies).length;
    return {
      show: [h('div', { class: 'dv-card' }, h('b', {}, `Population ${f(r.pop)} · ${meta.dwarves.length}/${r.heroBeds} heroes · ${f(r.hands)}/${f(r.bunks)} hands`),
        h('div', { class: 'dv-stats' }, stat('Food', `${f(r.foodSupply)}/${f(r.foodNeed)}`, r.foodFrac < 1 ? 'warn' : ''), stat('Ale', `${f(r.aleSupply)}/${f(r.aleNeed)}`, r.aleFrac < 1 ? 'warn' : ''),
          stat('Spirits', pctS(r.morale), r.morale < 1 ? 'warn' : ''), stat('Migrants', co ? `${r.migrantsPerDay.toFixed(1)}/day` : '—')),
        r.foodFrac < 1 || r.aleFrac < 1 ? h('small', { class: 'dv-warn-txt' }, `${r.foodFrac < 1 ? 'Food is short: add farmers or farm plots. ' : ''}${r.aleFrac < 1 ? 'Ale is short: add farmers or upgrade the Brewery. ' : ''}Spirits fall and migrants stay away.`) : null)],
      more: [note(!co ? 'Once the Guild Hall charters its first company, migrants start to arrive and join the companies.'
        : D.heroRoom(meta) ? 'Migrants arrive on their own while there are free beds, food and ale; a famous hold (Great Hall, Gatehouse, a merry tavern, displayed artifacts) draws more.' : 'Every bed is taken: upgrade the Halls to house more dwarves.')],
    };
  }
  // the Guild Hall: the companies, a new charter, and where migrants go
  function guildOwn() {
    const show = [], cap = D.companyCap(meta), roleName = (id) => D.roleName(id);
    for (const [rid, c] of Object.entries(meta.companies)) {
      const rk = D.rankOf(c.workers), nextR = D.RANKS[rk + 1], master = D.masterOf(meta, rid);
      const mSel = h('select', { class: 'dv-select', onchange: (e) => { D.setMaster(meta, rid, e.target.value === '' ? null : +e.target.value); save(); renderBody(); } },
        h('option', { value: '', selected: !master }, 'No master'), ...meta.dwarves.map((d) => h('option', { value: d.id, selected: master && master.id === d.id }, `${d.name} · Lv ${D.dwarfLevel(d)} ${roleName(d.role).toLowerCase()}`)));
      const quotes = [[1, '+1'], [10, '+10'], [100, '+100'], ['max', 'Max']].map(([n, l]) => [n, l, D.recruitQuote(meta, rid, n)]);
      const buys = quotes.map(([n, l, q]) => btnBuy(l, q.n > 0 && meta.gold >= q.gold && (n === 'max' || q.n === n), () => { const k = D.recruitBulk(meta, rid, n); if (k) { haptic(10); save(); refresh(); toast(`${k} ${k > 1 ? 'hands join' : 'hand joins'} the ${roleName(rid).toLowerCase()}s`); } }, q.n ? f(q.gold) : '—'));
      const perkRows = [];
      for (let k = 0; k <= rk; k++) {
        const opts = D.PERKS[rid] && D.PERKS[rid][k];
        if (!opts) continue;
        const chosen = c.perks[k];
        if (chosen != null) perkRows.push(h('small', {}, `${D.RANKS[k].name} perk: ${opts[chosen].name} (${opts[chosen].desc})`));
        else perkRows.push(h('div', { class: 'dv-perk' }, h('small', {}, `Choose a ${D.RANKS[k].name.toLowerCase()} perk (for good):`),
          h('div', { class: 'row' }, ...opts.map((o, j) => h('button', { class: 'btn btn-soft', onclick: () => { if (D.choosePerk(meta, rid, k, j)) { haptic(15); save(); refresh(); toast(`${o.name}!`); } } }, o.name, h('small', {}, o.desc))))));
      }
      show.push(h('div', { class: 'dv-card company', 'data-company': rid },
        h('div', { class: 'dv-row' }, h('b', {}, `${roleName(rid)}s’ ${D.RANKS[rk].name}`), h('span', { class: 'dv-lv' }, `${f(c.workers)}/${f(cap)} hands`)),
        h('small', { title: D.ROLE[rid].desc }, `Each hand works at ${Math.round(D.WORKER_POWER * D.companyMult(meta, rid) * 100)}% of a fresh hero${master ? '' : ' (a master would lift that)'}${nextR ? ` · becomes a ${nextR.name} at ${nextR.min} hands${meta.rooms.guildhall < nextR.hall ? ` (needs Guild Hall ${nextR.hall})` : ''}` : ''}.`),
        h('div', { class: 'dv-row' }, h('small', {}, 'Master'), mSel),
        quotes.some(([, , q]) => q.n) ? h('div', { class: 'row dv-recruit' }, ...buys) : hint(D.handRoom(meta) < 1 ? 'Nobody can join: every bunk is taken. Raise the Halls.' : 'Nobody can join: this company is full. Raise the Guild Hall.'), handsLine(rid),
        ...perkRows));
    }
    const free = D.ROLES.filter((q) => !meta.companies[q.id]);
    if (Object.keys(meta.companies).length < D.maxCompanies(meta) && free.length) {
      let crole = store.get('dv:charterRole', free[0].id); if (!free.some((q) => q.id === crole)) crole = free[0].id;
      let cm = '';
      const cc = D.charterCost(meta), bunks = D.handRoom(meta);
      show.push(h('div', { class: 'dv-card' }, h('b', {}, 'Charter a company'),
        h('small', {}, `Pick a trade and a hero to lead it. A master of the same trade leads best. The charter brings ${D.CHARTER_HANDS} hands with it${bunks < D.CHARTER_HANDS ? `, but there ${bunks === 1 ? 'is' : 'are'} only ${bunks} free bunk${bunks === 1 ? '' : 's'} (upgrade the Halls for more)` : ''}, and its first perk can be chosen at once.`),
        h('div', { class: 'dv-row' }, h('select', { class: 'dv-select', onchange: (e) => { crole = e.target.value; store.set('dv:charterRole', crole); } }, ...free.map((q) => h('option', { value: q.id, selected: q.id === crole }, q.name))),
          h('select', { class: 'dv-select', onchange: (e) => { cm = e.target.value; } }, h('option', { value: '' }, 'No master yet'), ...meta.dwarves.map((d) => h('option', { value: d.id }, `${d.name} · ${roleName(d.role).toLowerCase()}`)))),
        h('div', { class: 'dv-row' }, h('span', {}), btnBuy(`Charter · ${f(cc)}`, meta.gold >= cc, () => { const got = D.charter(meta, crole, cm === '' ? null : +cm); if (got) { haptic(25); save(); refresh(); toast(`The ${roleName(crole).toLowerCase()}s’ company is chartered${got >= 1 ? `: ${got} hand${got > 1 ? 's' : ''} sign on at once` : ''}!`, 2600); } }, null, 'charter'))));
    } else if (free.length) show.push(hint(`Upgrade the Guild Hall to charter more companies (${D.maxCompanies(meta)} now).`));
    if (Object.keys(meta.companies).length) {
      const q = meta.quotas || (meta.quotas = {});
      show.push(fold('migrants', 'Where migrants go', hint('Newcomers join the company furthest below its share. Raise a share to send more there.'), ...Object.keys(meta.companies).map((rid) => {
        const v = q[rid] == null ? 1 : q[rid], set = (nv) => { q[rid] = Math.max(0, Math.min(99, nv)); save(); renderBody(); };
        return h('div', { class: 'dv-item' }, h('div', { class: 'lbl' }, h('b', {}, roleName(rid) + 's'), h('small', {}, `share ${v}`)),
          h('div', { class: 'row' }, h('button', { class: 'btn btn-soft dv-step', 'aria-label': `Send fewer ${roleName(rid).toLowerCase()}s`, onclick: () => set(v - (v > 10 ? 5 : 1)) }, '−'), h('button', { class: 'btn btn-soft dv-step', 'aria-label': `Send more ${roleName(rid).toLowerCase()}s`, onclick: () => set(v + (v >= 10 ? 5 : 1)) }, '+')));
      })));
    }
    return { show, more: [] };
  }
  // the Guardhouse: what is in effect, and the Nameless Things
  function guardOwn(r) {
    const o1 = D.raidOdds(r.defense, r.threat), bf = D.activeBuffs(meta), hz = horrorCards();
    return {
      show: [bf.length ? h('div', { class: 'dv-card' }, h('b', {}, 'In effect'), ...bf.map((b) => h('small', {}, `${b.label}: ${b.k === 'calm' ? `raids ${pctS(b.v)} weaker` : b.k === 'ore' ? `+${pctS(b.v)} ore` : `spirits +${pctS(b.v)}`} · ${D.fmtDur((b.until - D.now()) / 1000)} left`))) : null,
        hz.length ? headEl('The Nameless Things') : null, ...hz],
      more: [note(`Raids vary in size; about one in twelve is a great host. Small raids are held ${pctS(D.raidOdds(r.defense, r.threat * 0.6))} of the time. Every Guardhouse level, guard and ward tips the odds further your way. Won ${f(meta.stats.raidsWon)}, lost ${f(meta.stats.raidsLost)}.`),
        note(meta.rooms.jail ? `After a won fight there is a ${pctS(D.captureChance(meta, o1))} chance to take a captive.` : 'Build the Jail to take captives after won fights.'),
        note(hz.length ? `The clan never speaks their true names. These are what the dwarves call them. Drive one off ${D.HORROR_BANISH} times and it is banished for good, but each time it learns.`
          : meta.depth >= 7 ? 'Nothing has come up from below. Yet.' : `Far below, past the ${D.layer(6).name}, things stir that the clan has no names for. Pray they stay there.`)],
    };
  }
  function jailOwn() {
    const ps = D.prisoners(meta);
    if (!ps.length) return { show: [], more: [note('The cells are empty. Captives make every raid a little weaker while they are held, can be questioned for secrets, ransomed back to their kin for gold, or put to death to lift the clan’s spirits.')] };
    const show = ps.map((p0) => {
      const rows = p0.asked ? [h('small', {}, 'Already questioned.')] : D.INTERRO_TIER.map((T, k) => {
        const kind = D.INTERRO_K[p0.offers[k]];
        return h('button', { class: 'btn btn-soft dv-ask', onclick: () => askPrisoner(p0, k) }, h('b', {}, `${T.name} · ${pctS(D.interroChance(meta, k))} to talk`), h('small', {}, `${kind.name}: ${kind.text(T.mult)}`), h('small', { class: 'dv-risk' }, `${pctS(D.interroBreakChance(meta, k))} risk of stirring a prison break`));
      });
      const rv = D.ransomValue(meta, p0);
      return h('div', { class: 'dv-card prisoner' },
        h('div', { class: 'dv-row' }, h('b', {}, `A captive ${p0.foe.toLowerCase().replace(/s$/, '')}`), h('small', {}, `from ${D.layer(p0.layer).name} · ${D.fmtDur((p0.until - D.now()) / 1000)} left`)),
        p0.asked ? null : h('small', {}, 'Question them: the more you press for, the less likely they talk, the likelier they die trying, and the more the cells stir.'),
        h('div', { class: 'dv-asks' }, ...rows),
        h('div', { class: 'dv-row' },
          h('button', { class: 'btn btn-soft', onclick: () => { const v = D.ransom(meta, p0.id); if (v) { haptic(20); save(); refresh(); toast(`Their kin pay up: +${f(v.gold)} gold${v.gems ? ` and ${v.gems} gems` : ''}.`, 2600); } } }, `Ransom · +${f(rv.gold)} gold${rv.gems ? ` + ${rv.gems} gems` : ''}`),
          h('button', { class: 'btn btn-soft danger', onclick: () => { if (D.execute(meta, p0.id)) { haptic(30); save(); refresh(); toast(`Justice is done. Spirits rise (+${pctS(D.EXEC_CHEER)} for a day).`, 2600); } } }, 'Execute')));
    });
    const unguarded = !meta.dwarves.some((d) => d.role === 'guard') && !meta.companies.guard;
    return { show, more: [note(`Each captive makes raids 4% weaker while held; they are let go after ${D.PRISON_DAYS} days, so ransom them first if you’d rather have the gold. Captives who were questioned fetch less. Chance of a prison break: ${pctS(D.breakoutChance(meta))} a day${unguarded ? ' (guards would keep them in, and get more out of them)' : ''}.`)] };
  }
  function infirmaryOwn(r) {
    const hurt = meta.dwarves.filter(D.isHurt), kills = `about ${pctS(D.deathChance(meta, {}))} of unarmored heroes`;
    const dz = [['Tavern brawl', D.brawlChance(meta, r)], ['Collapse', D.collapseChance(meta)], ['Fever', D.feverChance(meta)], ['Horror from below', D.horrorChance(meta)]].filter(([, v]) => v > 0);
    return {
      show: hurt.length ? hurt.map((d) => h('div', { class: 'dv-dwarf tap', onclick: () => showHero(d) }, portrait(d), h('div', { class: 'lbl' }, h('b', {}, d.name), h('small', {}, `${d.hurt.grave ? 'Gravely wounded' : 'Wounded'}: ${(d.hurt.wound ? d.hurt.wound.text : `by ${d.hurt.cause}`)} · back in ${D.fmtDur((d.hurt.until - D.now()) / 1000)}`)))) : [hint('Nobody is wounded.')],
      more: [note(meta.rooms.infirmary ? `Wounds heal in ${+D.healDays(meta, false).toFixed(1)} days, grave ones in ${+D.healDays(meta, true).toFixed(1)}. A grave wound kills ${kills}.` : `Without an infirmary wounds heal slowly, and a grave wound kills ${kills}.`),
        h('div', { class: 'dv-card' }, h('b', {}, `Dangers of the deep · ×${D.depthDanger(meta).toFixed(1)}`),
          h('small', {}, `Work is more dangerous the deeper the hold goes, miners most of all. Daily chances: ${dz.length ? dz.map(([n, v]) => `${n} ${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%`).join(' · ') : 'none yet'}.`),
          h('small', {}, 'Collapses bury miners (from the Starsilver Seams down). Fever spreads in a crowded hold: the infirmary contains it, armor can’t. Horrors from below (from the Sunken Ruins down) hunt your most famous hero and pierce armor; a seasoned, armored hero with guards at hand may drive one off (see the Guardhouse).'),
          h('small', {}, `Protection: the infirmary takes ${pctS(D.infirmaryCare(meta))} of the death out of grave wounds (up to 60%), armor up to 50% more, but never more than 80% together.`))],
    };
  }
  function holdLink(no, text) {
    return h('a', { href: '#', class: 'dv-link', onclick: (ev) => { ev.preventDefault(); showHold(no); } }, text || D.holdName(meta, no));
  }
  // a summary of one of the clan's holds, past or present
  function showHold(no) {
    const x = D.holdSummary(meta, no);
    const row = (a, b) => (b == null || b === '' ? null : h('div', { class: 'dv-ledger-line' }, h('span', {}, a), h('b', {}, b)));
    const stage = (id, L) => (L ? D.GRAND_STAGES[id][L - 1] : 'unbuilt');
    const intro = `${x.current ? 'Your hold' : `Hold #${x.no}`}${x.mountain ? ` beneath ${x.mountain}` : ''}. ${x.founderName ? `Founded by ${x.founderName}` : 'Founded'}${x.from ? `, ${x.no === 1 ? 'sent out from' : 'when the clan left'} ${x.from}` : ''}${x.days != null ? `, ${D.yrs(x.days)} ${x.current ? 'ago' : 'before the clan moved on'}` : ''}.`;
    sheet(x.name, h('div', {},
      h('p', { class: 'hint', style: { textAlign: 'left' } }, intro),
      h('div', { class: 'dv-ledger' },
        row('Deepest layer', x.depth != null ? D.layer(x.depth - 1).name : null),
        row('Gold earned', x.gold != null ? f(x.gold) : null),
        row('Dwarves', x.pop != null ? `${f(x.pop)}${x.peakPop > x.pop ? ` (at most ${f(x.peakPop)})` : ''}` : null),
        row('Raids won / lost', x.raidsWon != null ? `${f(x.raidsWon)} / ${f(x.raidsLost)}` : null),
        row('Masterworks', x.masterworks ? f(x.masterworks) : null),
        row('Gatehouse', x.gate != null ? stage('gatehouse', x.gate) : null),
        row('Great Hall', x.hall != null ? stage('greathall', x.hall) : null),
        x.artifacts.length ? row('Legendary artifacts', x.artifacts.map((a) => a.name).join(', ')) : null,
        x.horrors.length ? row('Horrors that rose here', x.horrors.map((y) => y.name).join(', ')) : null,
        x.banished.length ? row('Horrors banished', x.banished.map((y) => `${y.name} (by ${y.banished.by})`).join(', ')) : null,
        row('The fallen', x.fallen.length ? `${x.fallen.length}` : 'none')),
      x.fallen.length ? h('p', { class: 'hint', style: { textAlign: 'left' } }, `Laid to rest: ${x.fallen.slice(-8).map((r) => `${r.name} (${D.renownTitle(r.renown).replace(/^An? /, '').toLowerCase()})`).join(', ')}${x.fallen.length > 8 ? ` and ${x.fallen.length - 8} more` : ''}.`) : null));
  }
  function horrorLink(id, name) {
    return D.horrorById(meta, id) ? h('a', { href: '#', class: 'dv-link dark', onclick: (ev) => { ev.preventDefault(); showHorror(id); } }, name) : h('span', {}, name);
  }
  // a banishing gets its own moment
  function showBanish() {
    const b = (meta.banishNews || []).shift();
    if (!b) return;
    save();
    haptic(60); shake = 10;
    const hero = meta.dwarves.find((d) => d.name === b.hero);
    const close = sheet('A horror is banished!', h('div', { class: 'dv-banish' },
      hero ? bigPortrait(hero, 72) : null,
      h('p', { class: 'dv-motto' }, 'By pick and hammer!'),
      h('div', { class: 'big-result' }, `${b.hero} has banished`, h('b', {}, D.horrorTitle(b))),
      h('p', { class: 'hint' }, `Three times it came up from the deep, ${b.form}, and three times it was driven back. It will not come again.`),
      b.taken.length ? h('p', { class: 'hint' }, `It took ${b.taken.join(', ')}. They are avenged.`) : null,
      h('p', { class: 'hint' }, 'The clan will sing of this for ages.'),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, onclick: () => close() }, 'Glory to the hold'),
        h('button', { class: 'btn btn-soft', onclick: () => { close(); showHorror(b.id); } }, 'Read the record'))));
  }
  function showHorror(id) {
    openRoom('guard');
    requestAnimationFrame(() => {
      const el = document.querySelector(`[data-horror="${id}"]`);
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.remove('dv-pulse'); void el.offsetWidth; el.classList.add('dv-pulse');
      setTimeout(() => el.classList.remove('dv-pulse'), 3000);
    });
  }
  const horrorCards = () => D.horrorsKnown(meta).slice().reverse().map((x) => {
      const st = x.banished ? `Banished by ${x.banished.by}` : `Driven off ${x.repelled} of ${D.HORROR_BANISH} times`;
    return h('div', { class: 'dv-card horror' + (x.banished ? ' banished' : ''), 'data-horror': x.id },
      h('b', {}, D.horrorTitle(x)),
      h('small', { class: 'dv-epithet' }, `Survivors speak of ${x.form}.`),
      h('small', {}, `First came up from ${D.layer(x.layer).name}${x.namedBy ? `, hunting ${x.namedBy}` : ''}. Seen ${x.seen} time${x.seen === 1 ? '' : 's'}. ${st}.`),
      x.taken.length ? h('small', { class: 'dv-warn-txt' }, `Took ${x.taken.join(', ')}.`) : null,
      x.scarred.length ? h('small', {}, `Scarred ${[...new Set(x.scarred)].join(', ')}.`) : null);
  });
  function showCompany(role) {
    openRoom('guildhall');
    requestAnimationFrame(() => {
      const el = document.querySelector(`[data-company="${role}"]`);
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.remove('dv-pulse'); void el.offsetWidth; el.classList.add('dv-pulse');
      setTimeout(() => el.classList.remove('dv-pulse'), 3000);
    });
  }
  function perilText(e) {
    if (e.breakout) return `A prison break! ${e.breakout} captive${e.breakout > 1 ? 's' : ''} escaped.`;
    if (e.event === 'collapse') return `A collapse in the ${e.where}!${e.hands ? ` ${e.hands} hands lost.` : ''}`;
    if (e.event === 'fever') return `Fever spreads through the halls.${e.hands ? ` ${e.hands} hands did not recover.` : ''}`;
    if (e.event === 'horror') return e.fresh ? `${D.SAYING_STIR} Something came up from the deep: ${e.form}. The clan names it ${e.name}.` : `${D.SAYING_STIR} ${e.name.charAt(0).toUpperCase() + e.name.slice(1)} has returned${e.target ? `, hunting ${e.target}` : ''}.`;
    if (e.banished) return `${e.name} drove ${e.horror} back into the deep for good. It is banished!`;
    if (e.repelled) return `${e.name} stood against ${e.horror} and drove it off.`;
    if (e.old) return `${e.name} is growing old: about ${D.yrs(e.daysLeft)} of service left.`;
    if (e.heir) return `🌱 ${e.kin}, ${e.name}’s ${e.rel}, has come of age.`;
    if (e.dead && e.horror) return `${e.name} was taken by ${e.horror}. The Deep demands its due.`;
    if (e.mark) return `${e.name} has healed${e.good ? '' : ', but not cleanly'}: ${e.text.charAt(0).toLowerCase() + e.text.slice(1)}.`;
    if (e.dead) return e.cause === 'old age' ? `${e.name} has died of old age, full of years.` : `${e.name} has fallen to ${e.cause}. The Deep demands its due.`;
    return `${e.name} was ${e.grave ? 'gravely ' : ''}hurt${e.wound ? `: ${e.wound}` : ` by ${e.cause}`}.`;
  }
  function buildText(e) { return e.kind === 'new' ? `The ${D.ROOM[e.room].name} is raised! By pick and hammer!` : e.kind === 'reface' ? `The ${D.ROOM[e.room].name} now gleams in ${D.REFACE[e.level - 1].stone}.` : `The ${D.ROOM[e.room].name} is raised: ${D.GRAND_STAGES[e.room][e.level - 1]}!`; }
  function askPrisoner(p0, k) {
    const res = D.interrogate(meta, p0.id, k);
    if (!res) return;
    haptic(res.ok ? 25 : 10); save(); refresh();
    const K = D.INTERRO_K[res.kind];
    const br = (res.events || []).find((e) => e.breakout);
    if (br) setTimeout(() => toast(`The cells erupt! ${br.breakout} captive${br.breakout > 1 ? 's' : ''} broke out${(res.events || []).some((e) => e.dead) ? ', and blood was spilled' : ''}.`, 3200), 2900);
    toast(res.ok ? `They talked! ${K.name}${res.gold ? `: +${f(res.gold)} gold` : res.gems ? `: +${res.gems} gems` : res.cut ? `: the dig is ${D.fmtDur(res.cut)} shorter` : ''}.` : res.died ? 'The captive died under questioning without a word.' : 'The captive would not talk.', 2800);
  }
  let fallenAll = false; // the Tombs show the last three until asked for all
  function tombOwn() {
    const all = (meta.fallen || []).slice().reverse(), lie = D.unburied(meta);
    const show = all.slice(0, fallenAll ? undefined : 3).map((rec) => {
      const e = D.epitaph(rec, meta);
      return h('div', { class: 'dv-card tomb' }, h('div', { class: 'dv-row', style: { justifyContent: 'flex-start' } }, bigPortrait(rec, 36),
        h('div', {}, h('b', {}, rec.name), rec.title ? h('small', { class: 'dv-htitle' }, `“${rec.title}”`) : null, h('small', { class: 'dv-epithet' }, e.title))),
      e.horror ? h('small', {}, `${e.base} Taken by `, horrorLink(e.horror.id, e.horror.name), `: ${e.horror.form}.`) : h('small', {}, e.summary),
      e.lost ? h('small', { class: 'dv-dim' }, '🕯 An empty crypt') : null,
      e.heir ? h('small', {}, `🌱 Succeeded by ${e.heir.name}${e.heir.rel === 'company' ? ', who stepped up from the company' : e.heir.rel === 'apprentice' ? ', their apprentice' : `, their ${e.heir.rel}`}`) : null,
      e.lineage ? h('small', { class: 'dv-dim' }, lineageText(e.lineage)) : null,
      rec.trinket && D.TRINKET[rec.trinket.id] ? h('small', { class: 'dv-dim' }, `Carried a ${D.trinketName(rec.trinket).toLowerCase()}`) : null,
      e.founderOf ? h('small', {}, '· Founder of ', holdLink(e.founderOf.no, e.founderOf.name)) : null,
      e.company ? h('small', {}, '· Led the ', (e.company.hold === meta.holdNo && meta.companies[e.company.role]) ? h('a', { href: '#', class: 'dv-link', onclick: (ev) => { ev.preventDefault(); showCompany(e.company.role); } }, e.company.name) : h('span', {}, `${e.company.name} (since disbanded)`), ` for ${e.company.days} year${e.company.days === 1 ? '' : 's'}`) : null,
      ...e.lines.map((l) => h('small', {}, '· ' + l)),
      h('small', { class: 'dv-dim' }, 'Fell at ', holdLink(rec.hold), ` · ${ago(rec.died)}`));
    });
    if (!all.length) show.push(hint('No dwarf has fallen. May it stay so.'));
    if (all.length > show.length) show.push(h('div', { class: 'row' }, h('button', { class: 'btn btn-soft', onclick: () => { fallenAll = true; renderBody(); } }, `Show all ${all.length}`)));
    const m = Math.round(D.tombMorale(meta) * 100);
    return { show, more: meta.rooms.tomb ? [note(`Honored ancestors lift spirits (now ${m >= 0 ? '+' : ''}${m}%). The greater their deeds, the more they inspire.`),
      lie ? note(`${lie} of the fallen lie unburied (spirits ${Math.round(Math.min(0.1, 0.02 * lie) * 100)}% lower). Expand the Tombs.`) : null] : [] };
  }
  function showHero(d) {
    markSeen(advisorNeeds().filter((n) => n.who && n.who.includes(d.id)).map((n) => n.key));
    const L = D.dwarfLevel(d);
    const c = D.armorCost(meta, d);
    const rec = { ...d, level: L, died: D.now(), cause: '' };
    const score = D.renownScore(rec);
    const lines = D.epitaph(rec, meta).lines;
    const canArmor = c && meta.depth >= c.needDepth && meta.gold >= c.gold && meta.bars[c.metal] >= c.bars;
    const close = sheet(d.name, h('div', {},
      h('div', { class: 'dv-row', style: { justifyContent: 'flex-start' } }, bigPortrait(d, 56), h('div', {}, h('b', {}, `Level ${L} ${D.roleName(d.role).toLowerCase()}`), d.title ? h('small', { class: 'dv-htitle' }, `“${d.title}”`) : null, h('small', { class: 'dv-epithet' }, D.renownTitle(score)), h('small', {}, `${D.TRAITS[d.trait].name}: ${D.TRAITS[d.trait].desc}`))),
      D.isHurt(d) ? h('p', { class: 'hint dv-warn-txt' }, `${d.hurt.grave ? 'Gravely wounded' : 'Wounded'}: ${(d.hurt.wound ? d.hurt.wound.text : `by ${d.hurt.cause}`)}. Back to work in ${D.fmtDur((d.hurt.until - D.now()) / 1000)}.`) : null,
      (() => { const a = D.ageStatus(d), served = Math.floor(D.servedDays(d)); return h('p', { class: 'hint' + (a ? ' dv-warn-txt' : '') }, `Served ${D.yrs(served)}. ${a ? (a.frail ? '⌛ Very old: they may die of old age any year now.' : `⌛ Growing old: about ${D.yrs(a.daysLeft)} of service left.`) : d.span ? `About ${D.yrs(Math.round(d.span - served))} of service left in them.` : ''}`); })(),
      levelCard(d, L),
      lines.length ? h('div', { class: 'dv-ledger' }, ...lines.map((l) => h('div', { class: 'dv-ledger-line' }, h('span', {}, l)))) : h('p', { class: 'hint' }, 'No great deeds yet.'),
      d.lineage ? h('p', { class: 'hint' }, lineageText(d.lineage)) : null,
      (() => { const ts = HN.heroTitles(meta, d); return ts.length ? h('div', { class: 'dv-card' }, h('b', {}, '🎖 Titles'), ...ts.map((t) => h('small', {}, h('b', {}, t.name), ` · ${t.why}`))) : null; })(),
      heirCard(d, () => { close(); showHero(d); }),
      marksPart(d, () => { close(); showHero(d); }),
      h('div', { class: 'dv-card' }, h('b', {}, `Armor: ${D.ARMOR_NAMES[d.armor || 0]}`),
        h('small', {}, `${Math.round((1 - D.injuryResist(meta, { ...d, shelter: false })) * 100)}% fewer wounds. With the infirmary, a grave wound kills ${Math.round(D.deathChance(meta, d) * 100)}% of the time.`),
        c ? h('div', { class: 'dv-row' }, h('small', {}, `${D.ARMOR_NAMES[(d.armor || 0) + 1]}: ${f(c.gold)} gold + ${f(c.bars)} ${D.layer(c.metal).metal}${meta.depth < c.needDepth ? ` (reach ${D.layer(c.needDepth - 1).name})` : ''}`),
          btnBuy('Forge', canArmor, () => { if (D.buyArmor(meta, d.id)) { haptic(20); save(); refresh(); close(); showHero(d); toast(`${d.name} now wears ${D.ARMOR_NAMES[d.armor].toLowerCase()}.`); } })) : h('small', {}, 'The finest armor in the Deep.')),
      trinketCard(d, () => { close(); showHero(d); }, () => close()),
      d.role === 'miner' && meta.shafts.length > 1 ? h('div', { class: 'set-item dv-toggle' }, h('div', { class: 'lbl' }, 'Digs at', h('small', {}, d.shaft == null ? 'Auto: wherever the shaft priorities send them.' : 'Placed: digs here whenever they are home.')),
        h('select', { class: 'dv-select', onchange: (e) => { D.placeHero(meta, d.id, e.target.value === '' ? null : +e.target.value); save(); refresh(); close(); showHero(d); } },
          h('option', { value: '', selected: d.shaft == null }, 'Auto'), ...meta.shafts.map((L0, i) => i).reverse().map((i) => h('option', { value: i, selected: d.shaft === i }, D.layer(i).name)))) : null,
      h('div', { class: 'set-item dv-toggle' }, h('div', { class: 'lbl' }, 'Trade', d.founder && meta.founder && meta.founder.dwarfId === d.id ? h('small', {}, `Founder · ${D.FOUNDER_SKILL[meta.founder.skill].name}: ${D.FOUNDER_SKILL[meta.founder.skill].desc}`) : null),
        h('select', { class: 'dv-select', onchange: (e) => { D.setRole(meta, d.id, e.target.value); save(); refresh(); close(); showHero(d); } }, ...D.ROLES.map((q) => h('option', { value: q.id, selected: q.id === d.role }, q.name)))),
      h('div', { class: 'set-item dv-toggle' }, h('div', { class: 'lbl' }, 'Keep sheltered', d.shelter ? h('small', {}, 'Working at half pace; wounds 65% rarer.') : null), toggleEl(!!d.shelter, (v) => { D.setShelter(meta, d.id, v); save(); refresh(); }))));
  }
  // what a hero's level does for them, in brief
  function levelCard(d, L) {
    const roleN = D.roleName(d.role).toLowerCase();
    const leads = Object.keys(meta.companies).filter((rid) => { const m = D.masterOf(meta, rid); return m && m.id === d.id; });
    const rows = [`+${4 * L}% at their work as ${/^[aeiou]/.test(roleN) ? 'an' : 'a'} ${roleN}`];
    for (const rid of leads) rows.push(`+${3 * L}% for every hand in the ${D.roleName(rid).toLowerCase()}s’ company they lead`);
    if (d.role === 'smith') rows.push('The best smith’s level sets the odds of masterworks and legendary pieces');
    if (d.role === 'skald') rows.push(`The best skald’s level makes better books · +${8 * L}% caravan favor from their songs`);
    rows.push(`+${8 * L}% strength on expeditions`);
    const next = D.xpFor(L + 1), prev = D.xpFor(L), pc = Math.max(0, Math.min(1, (d.xp - prev) / Math.max(1, next - prev)));
    const goal = L < 20 ? ' · level 20 earns the title Paragon' : L < 30 ? ' · level 30 earns Legend of the Deep' : '';
    return h('div', { class: 'dv-card' }, h('b', {}, `⭐ Level ${L}`), ...rows.map((t) => h('small', {}, `• ${t}`)),
      h('div', { class: 'dv-bar thin' }, h('i', { style: { width: (pc * 100).toFixed(1) + '%' } })),
      h('small', { class: 'dv-dim' }, `${Math.round(pc * 100)}% of the way to level ${L + 1}${goal}`));
  }
  // ----- trinkets -----
  const trinketCostText = () => { const c = D.trinketCost(meta); return `${f(c.gold)} gold + ${f(c.bars.n)} ${D.layer(c.bars.m).metal.toLowerCase()} + ${c.gems} gems`; };
  function trinketCard(d, reopen, closeSheet) {
    const job = (meta.commissions || []).find((j) => j.hero === d.id);
    const ch = D.chestOf(meta);
    const out = [];
    if (d.trinket) out.push(h('b', {}, `${D.TRINKET[d.trinket.id].icon} ${D.trinketName(d.trinket)}`), h('small', {}, `${D.trinketText(d.trinket)}.`));
    else out.push(h('b', {}, '💍 No trinket'));
    if (job) out.push(h('small', { class: 'dv-dim' }, `The smiths are making a ${D.TRINKET[job.kind].name.toLowerCase()} for ${d.name}: ready in ${D.fmtDur(Math.max(0, (job.end - D.now()) / 1000))}.${d.trinket ? ' The old one goes to the chest.' : ''}`));
    const btns = [];
    if (!job && meta.rooms.workshop) { const can = D.canCommission(meta, d); btns.push(h('button', { class: 'btn btn-soft', onclick: () => { closeSheet(); showCommission(d); } }, d.trinket ? 'Commission another' : 'Commission one')); if (!can.ok && can.why === 'The smiths are busy') out.push(h('small', { class: 'dv-dim' }, 'The smiths are busy with another trinket.')); }
    if (ch.length && !d.away) btns.push(h('button', { class: 'btn btn-soft', onclick: () => { closeSheet(); showChest(d); } }, `From the chest (${ch.length})`));
    if (d.trinket && !d.away) btns.push(h('button', { class: 'btn btn-soft', onclick: () => { if (D.takeOffTrinket(meta, d.id)) { save(); refresh(); reopen(); } } }, 'Put in the chest'));
    return h('div', { class: 'dv-card' }, ...out, btns.length ? h('div', { class: 'row dv-wrap' }, ...btns) : null);
  }
  function showCommission(d) {
    let kind = null;
    const box = h('div', {});
    let close = null;
    const odds = D.qualityOdds(meta);
    const draw = () => {
      const can = D.canCommission(meta, d);
      fill(box,
        h('p', { class: 'hint', style: { textAlign: 'left' } }, `Made for ${d.name} in about ${D.fmtDur(D.commissionSecs(meta))}. How fine it turns out depends on your smiths: ${D.QUALITY.map((q, k) => `${q} ${(odds[k] * 100).toFixed(odds[k] < 0.1 ? 1 : 0)}%`).join(' · ')}.`),
        ...D.TRINKETS.map((T) => h('button', { class: 'dv-pick' + (kind === T.id ? ' on' : ''), onclick: () => { kind = T.id; draw(); } },
          h('span', { class: 'dv-ticon' }, T.icon),
          h('div', { class: 'lbl' }, h('b', {}, T.name), h('small', {}, `${D.trinketText({ id: T.id, q: 0 })}`), h('small', { class: 'dv-dim' }, `Masterwork: ${D.trinketText({ id: T.id, q: 4 })}`)),
          h('span', { class: 'dv-check' }, kind === T.id ? '✓' : ''))),
        h('small', { class: 'dv-dim' }, `Costs ${trinketCostText()}.${d.trinket ? ` ${d.name}’s ${D.trinketName(d.trinket).toLowerCase()} goes to the chest when the new one is done.` : ''}`),
        h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, disabled: !can.ok || !kind, onclick: () => {
          if (D.commissionTrinket(meta, d.id, kind)) { haptic(20); save(); refresh(); close(); toast(`The smiths begin a ${D.TRINKET[kind].name.toLowerCase()} for ${d.name}.`, 2600); }
        } }, !can.ok ? can.why : kind ? 'Commission it' : 'Choose one')));
    };
    draw();
    close = sheet(`A trinket for ${d.name}`, box);
  }
  function showChest(d) {
    let close = null;
    const ch = D.chestOf(meta);
    close = sheet(`The chest`, h('div', {},
      h('p', { class: 'hint', style: { textAlign: 'left' } }, `Give ${d.name} one of these.${d.trinket ? ` What ${d.gender === 'f' ? 'she' : 'he'} carries now goes back in the chest.` : ''}`),
      ...ch.map((t, k) => h('button', { class: 'dv-pick', onclick: () => { if (D.giveTrinket(meta, d.id, k)) { haptic(15); save(); refresh(); close(); toast(`${d.name} now carries the ${D.trinketName(t).toLowerCase()}.`, 2400); } } },
        h('span', { class: 'dv-ticon' }, D.TRINKET[t.id].icon), h('div', { class: 'lbl' }, h('b', {}, D.trinketName(t)), h('small', {}, D.trinketText(t)), t.from ? h('small', { class: 'dv-dim' }, `Once carried by ${t.from}`) : null)))));
  }
  function trinketSection() {
    const out = [h('div', { class: 'dv-head' }, h('span', {}, 'Trinkets'))];
    const jobs = meta.commissions || [];
    for (const j of jobs) { const d = meta.dwarves.find((x) => x.id === j.hero); out.push(h('div', { class: 'dv-item' }, h('div', { class: 'lbl' }, h('b', {}, `${D.TRINKET[j.kind].icon} ${D.TRINKET[j.kind].name}`), h('small', {}, `For ${d ? d.name : 'the chest'} · ready in ${D.fmtDur(Math.max(0, (j.end - D.now()) / 1000))}`)))); }
    const ch = D.chestOf(meta);
    if (ch.length) {
      out.push(h('small', { class: 'dv-dim' }, 'In the chest (give them out from a hero’s sheet):'));
      for (const t of ch) out.push(h('div', { class: 'dv-item' }, h('div', { class: 'lbl' }, h('b', {}, `${D.TRINKET[t.id].icon} ${D.trinketName(t)}`), h('small', {}, `${D.trinketText(t)}${t.from ? ` · once ${t.from}’s` : ''}`))));
    }
    const worn = meta.dwarves.filter((d) => d.trinket);
    if (worn.length) out.push(h('small', { class: 'dv-dim' }, `Carried: ${worn.map((d) => `${d.name} (${D.trinketName(d.trinket).toLowerCase()})`).join(' · ')}`));
    return out;
  }
  // where a hero came from, and who would step up after them
  function lineageText(lg) {
    const gen = lg.gen >= 2 ? ` · ${['', '', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'][lg.gen] || `${lg.gen}th`} of the line` : '';
    const rel = { daughter: 'Daughter', son: 'Son', niece: 'Niece', nephew: 'Nephew', apprentice: 'Apprentice' }[lg.rel];
    return rel ? `🌱 ${rel} of ${lg.of}, and stepped up when ${lg.of} fell${gen}.` : `🌱 Stepped up from the company when ${lg.of} fell.`;
  }
  function heirCard(d, reopen) {
    const hr = d.heir, pr = d.gender === 'f' ? 'her' : 'his', sub = d.gender === 'f' ? 'she' : 'he';
    if (hr) {
      const share = D.heirShare(hr), L = D.heirLevel(meta, d), days = Math.floor((D.now() - hr.since) / 86400000);
      const who = hr.rel === 'apprentice' ? `${hr.first} ${hr.epithet}, ${pr} apprentice from the ${D.companyName(meta, hr.co)}` : `${hr.first}, ${pr} ${hr.rel}`;
      return h('div', { class: 'dv-card' }, h('b', {}, `🌱 Heir: ${who}`),
        h('small', {}, `${days ? `Learning at ${pr} side for ${D.yrs(days)}` : 'Just begun learning at ' + pr + ' side'}. Should ${d.name} fall, ${hr.gender === 'f' ? 'she' : 'he'} steps up at level ${L} (${Math.round(share * 100)}% of ${pr} skill${share < 0.4 ? ', growing to 40% over sixty years together' : ''})${d.armor ? `, wearing ${pr} armor` : ''}.`));
    }
    const can = D.canApprentice(meta, d), from = D.apprenticeFrom(meta, d);
    return h('div', { class: 'dv-card' }, h('b', {}, '🌱 No heir yet'),
      meta.companies && meta.companies[d.role] ? h('small', {}, `Should ${sub} fall, someone from the ${D.companyName(meta, d.role)} may step up, with far less skill.`) : null,
      from ? h('div', { class: 'dv-row' }, h('span', {}), btnBuy(can.ok ? `Take an apprentice · ${f(D.apprenticeCost(meta))}` : can.why, can.ok, () => { const a = D.takeApprentice(meta, d.id); if (a) { haptic(20); save(); refresh(); reopen(); toast(`${a.first} ${a.epithet} is now ${d.name}’s apprentice.`, 2600); } })) : null);
  }
  // deeds and titles earned
  function honorNews(r0) {
    if (r0.first) { if (r0.got && r0.got.deeds) toast(`🏅 Deeds of the Hold: you have already earned ${r0.got.deeds} deed${r0.got.deeds > 1 ? 's' : ''}. See the Book.`, 4200); save(); return; }
    for (const x of r0.deeds) toast(`🏅 Deed of the Hold: ${x.name}${x.medal != null ? ` · ${HN.MEDAL_ICON[x.medal]} ${HN.MEDALS[x.medal]}` : ''}`, 3600);
    for (const x of r0.titles) toast(`🎖 ${x.name} is now called ${x.title}.`, 3600);
    if (r0.deeds.length || r0.titles.length) { haptic(20); save(); }
  }
  // someone stepped up for a fallen hero
  function flushStepped() {
    if (!meta.stepped || !meta.stepped.length) return;
    for (const s0 of meta.stepped) toast(`🌱 ${s0.name} steps up to take ${s0.of}’s place (level ${s0.level}).`, 3600);
    meta.stepped = [];
    save();
  }
  // what old wounds have left on a hero, good and bad, and how to ease the bad
  function marksPart(d, reopen) {
    const ms = d.marks || [];
    if (!ms.length) return null;
    const why = { remedy: (mk) => `Eased: ${mk.fixed.toLowerCase()}.`, passive: () => 'Eased by the hold’s care.', role: () => 'Doesn’t hold them back in their current trade.', banished: () => 'The horror is banished; the nightmares have stopped.' };
    return h('div', { class: 'dv-card dv-marks' }, h('b', {}, 'Marks of old wounds'),
      ...ms.map((mk) => {
        const M = D.markInfo(mk.id);
        if (!M) return null;
        const eased = !M.good && D.markEased(meta, d, mk);
        const cr = !M.good && !eased && D.canRemedy(meta, mk);
        const c = cr && cr.c;
        return h('div', { class: 'dv-mark' + (M.good ? ' good' : ' bad') + (eased ? ' eased' : '') },
          h('div', {}, h('b', {}, `${M.good ? '✦' : '✧'} ${M.name}`), h('small', {}, `${mk.text}. ${M.fx}.`),
            eased ? h('small', { class: 'dv-dim' }, why[eased](mk)) : null,
            !M.good && !eased && M.remedy && M.remedy.passive ? h('small', { class: 'dv-dim' }, `Can be eased: ${M.remedy.text}.`) : null,
            null),
          c ? btnBuy(c.name, cr.ok, () => { if (D.buyRemedy(meta, d.id, mk.id)) { haptic(20); save(); refresh(); reopen(); toast(`${d.name} now has ${c.name.toLowerCase()}.`); } },
            cr.why || `${f(c.gold)} gold${c.bars ? ` + ${f(c.bars[1])} ${D.layer(c.bars[0]).metal}` : ''}${c.gems ? ` + ${c.gems} gems` : ''}`) : null);
      }));
  }
  function portrait(d) { return bigPortrait(d, 40); }
  let chronAll = false;
  function chroniclePart() {
    // great moments: the whole history, newest first, by hold
    const ms = (meta.moments || []).slice().sort((a, b) => b.t - a.t);
    const shown = chronAll ? ms : ms.slice(0, 25);
    const out = [h('div', { class: 'dv-head' }, h('span', {}, 'Great moments'))];
    let lastHold = null;
    for (const m of shown) {
      if (m.hold !== lastHold) { lastHold = m.hold; out.push(h('small', { class: 'dv-chold' }, `${D.holdName(meta, m.hold)}${m.hold === meta.holdNo ? ' · this hold' : ''}`)); }
      const rec = meta.holds && meta.holds[m.hold];
      const day = rec && rec.founded ? Math.max(1, Math.floor((m.t - rec.founded) / 86400000) + 1) : null;
      out.push(h('div', { class: 'dv-moment' }, h('i', {}, m.icon), h('div', {}, h('small', {}, `${day != null ? `Year ${day} · ` : ''}${new Date(m.t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`), h('span', {}, m.text))));
    }
    if (!ms.length) out.push(h('p', { class: 'hint' }, 'The great moments of the hold will be written here.'));
    if (ms.length > 25 && !chronAll) out.push(h('div', { class: 'row' }, h('button', { class: 'btn btn-soft', onclick: () => { chronAll = true; renderBody(); } }, `Show all ${ms.length}`)));
    out.push(h('div', { class: 'dv-head' }, h('span', {}, 'Recent')));
    const log = meta.ledger.slice().reverse().map((e) => h('div', { class: 'dv-log' }, h('small', {}, ago(e.t)), h('span', {}, unsaid(e.text))));
    return h('div', {}, ...out, ...(log.length ? log : [h('p', { class: 'hint' }, 'Nothing has happened yet.')]), h('p', { class: 'dv-motto' }, 'The Deep provides.'));
  }
  // ----- deeds of the hold (honor only: they change nothing in the hold) -----
  function deedsPart() {
    HN.honorTick(meta, true);
    const n = HN.honorOf(meta), mx = HN.maxHonor();
    const out = [h('div', { class: 'dv-card' }, h('b', {}, `🏅 ${HN.holdTitle(meta)}`),
      h('small', {}, `Honor ${n} of ${mx}. Deeds are the clan’s lasting record, across every hold you found. They are for honor alone: they change nothing in the hold.`),
      h('div', { class: 'dv-bar' }, h('i', { style: { width: (n / mx * 100).toFixed(1) + '%' } })))];
    for (const g of HN.GROUPS) {
      const vs = HN.DEEDS.filter((x) => x.g === g).map((x) => HN.deedView(meta, x));
      if (g === 'Hidden') { const got = vs.filter((v) => v.got); out.push(h('div', { class: 'dv-head' }, h('span', {}, `Hidden deeds · ${got.length} of ${vs.length}`))); for (const v of got) out.push(deedRow(v)); if (got.length < vs.length) out.push(h('p', { class: 'hint' }, `${vs.length - got.length} more deed${vs.length - got.length > 1 ? 's are' : ' is'} hidden until earned.`)); continue; }
      out.push(h('div', { class: 'dv-head' }, h('span', {}, g)));
      for (const v of vs) out.push(deedRow(v));
    }
    return h('div', {}, ...out);
  }
  function deedRow(v) {
    const x = HN.DEED[v.id];
    const medals = x.hidden ? h('span', { class: 'dv-medals' }, '🏅') : h('span', { class: 'dv-medals' }, ...x.tiers.map((_, k) => h('i', { class: k < v.got ? 'on' : '' }, HN.MEDAL_ICON[k])));
    const prog = v.next != null ? `${v.what} · ${v.next >= 1e4 ? D.fmtShort(v.value) : Math.floor(v.value)} of ${v.next >= 1e4 ? D.fmtShort(v.next) : v.next}` : (x.hidden ? v.what : `All three medals · ${v.what}`);
    return h('div', { class: 'dv-deed' + (v.got ? ' got' : '') }, h('div', { class: 'lbl' }, h('b', {}, v.name), h('small', {}, prog),
      v.next != null ? h('div', { class: 'dv-bar thin' }, h('i', { style: { width: (v.pct * 100).toFixed(1) + '%' } })) : null), medals);
  }
  function notifyCard() {
    const s = notifySettings();
    if (!notifySupported()) return h('div', { class: 'dv-card' }, h('b', {}, '🔔 Phone notifications'),
      h('small', {}, notifyNeedsUpdate() ? 'Your Puzzle Box app is older than notifications. Install the newest version (it keeps your saves) to get them.' : 'Notifications work in the Puzzle Box Android app: it can tell you when the storerooms fill, a build is done or a party comes home.'),
      notifyNeedsUpdate() ? h('div', { class: 'dv-row' }, h('span', {}), h('a', { class: 'btn btn-soft', href: APK_URL, target: '_blank', rel: 'noopener' }, 'Get the new app')) : null);
    const rows = D.NOTIFY_CATS.map((c) => {
      const on = catOn('delve', c.id, c.def);
      return h('button', { class: 'dv-pick' + (on ? ' on' : ''), disabled: !s.on, onclick: () => { setCat('delve', c.id, !on); planNotify(); renderBody(); } },
        h('div', { class: 'lbl' }, h('b', {}, c.name), h('small', {}, c.desc)), h('span', { class: 'dv-check' }, on ? '✓' : ''));
    });
    planNotify();
    const next = s.on ? upcoming().filter((n) => n.route === '#/delve').slice(0, 3) : [];
    return h('div', { class: 'dv-card' }, h('b', {}, '🔔 Phone notifications'),
      h('small', {}, s.on ? 'While the app is closed, your phone tells you about these. Nothing is sent while you are playing.' : 'Get a nudge when the storerooms fill, a build is done or a party comes home.'),
      h('div', { class: 'dv-row' }, h('small', { class: 'dv-dim' }, s.on ? (s.quiet ? `Quiet ${s.from}:00–${s.to}:00 (change in app Settings)` : 'Quiet hours off (app Settings)') : ''),
        h('button', { class: 'btn btn-soft', style: { flex: 'none', whiteSpace: 'nowrap' }, onclick: async () => { if (s.on) { disableNotify(); renderBody(); return; } const r0 = await enableNotify(); toast(r0 === 'on' ? '🔔 Notifications on' : 'Notifications are blocked. Allow them for Puzzle Box in your phone’s settings.', 3000); planNotify(); renderBody(); } }, s.on ? 'Turn off' : 'Turn on')),
      ...(s.on ? rows : []),
      next.length ? h('small', { class: 'dv-dim' }, `Next: ${next.map((n) => `${n.title.replace(/^\S+ /, '')} (${D.fmtDur((n.at - D.now()) / 1000)})`).join(' · ')}`) : null);
  }
  const helpTopics = () => [
    ['Building', 'Tap Build at the bottom and every room and layer shows its price. Orange ones can be bought at once with a tap. Dark ones open the place, where you can save up for it. A small gold arrow marks what you can pay for while Build is off.'],
    ['Your hold works without you', 'Dwarves mine every open shaft and the ore is sold for gold. Come back once or twice a day, collect the haul, spend it and leave.'],
    ['The lift', 'The lift at the right edge takes you between the peak, the hall, the rooms and the mines. Tap a stop, or hold and drag to ride past every layer. The mines glow when a rich vein or a wall waits there.'],
    ['Storerooms', 'Storerooms decide how long the hold keeps working while you’re away. Build them up until they cover the time between your visits.'],
    ['Where miners dig', 'Gold always counts your miners as if placed for the most of it. Every shaft also brings up ore for bars and stone on its own, more with each level. Where the miners dig decides which ore they add to that. Set a shaft’s crew, favour a metal at the smelter, or tap “Focus on this dig”. Tap “Save for this” on a room or a shaft and the crafters leave its bars alone while the miners work on what it still lacks, then go back to their places. A shaft’s output doubles at levels 10, 20 and 30. Upgrading a shaft never moves anyone.'],
    ['Dig deeper', 'Each new layer has richer ore. Digs cost gold and bars of the metal above, and take real time: minutes at first, days and then weeks further down. Tap the rock below the deepest layer to start one.'],
    ['Bars and stone', 'Bars come from the Smelter. Building stone comes up with the ore, so deeper shaft levels and more miners bring more of it. Rooms need bars and stone as well as gold: grey stone at first, then sandstone, white and green marble, and gold-veined marble from the deepest layers.'],
    ['Heroes and companies', `You can have up to ${D.MAX_HEROES} named heroes. To grow beyond that, the Guild Hall charters companies: many workers in one trade, led by a hero master. Companies grow into guilds, choose perks as they rise, and migrants join them on their own while there are beds, food and ale.`],
    ['Dwarves', 'Dwarves have one of five trades: miners dig the ore (and turn up stone, gems and relics), smiths smelt bars and craft goods, farmers grow food and brew ale, guards fight off raids and keep the cells, and skalds sing in the tavern, charm traders and write books. They level up over time, even while you’re away.'],
    ['Raids', 'Goblins, kobolds and cave spiders raid the upper halls; worse things come from below. Raids vary in size, from a handful to a great host. Your defense sets the odds of driving each one off: every Guardhouse level, guard and ward tips them further your way. Won fights bring loot and sometimes a captive; lost ones cost gold and wound your heroes.'],
    ['Captives', 'Prisoners in the Jail make raids weaker. Tap the Jail to question them, pressing for a little (likely) or everything (unlikely, and they may die), or put them to death to lift spirits. Guards make questioning work and stop prison breaks.'],
    ['Wounds and the fallen', 'Heroes can be hurt in raids, tavern brawls, prison breaks and dangerous work, and a grave wound can kill. The Infirmary heals them faster and saves lives; armor and sheltering protect your best. The Tombs keep the fallen and their deeds, and honored ancestors lift spirits, while the unburied weigh on them.'],
    ['War horn', `Sound it every few hours and every hand works a double shift: twice the gold, bars, stone and gems for ${Math.round(D.hornHaulSecs(meta) / 60)} minutes, even if you close the game. Rich veins sometimes appear while you watch: strike one five times for a bonus.`],
    ['Crafting and trade', 'Smiths in the Craft Hall turn bars into goods. Caravans from human kingdoms, dwarven kingdoms and elven realms visit on their own, buy what they like and pay on the spot. Trading earns their favor, with better prices and special perks.'],
    ['Tavern', 'Ale and the skalds’ songs lift spirits, which speeds up everything. Their songs also win favor with traders.'],
    ['Library', 'Skalds write books. A well-stocked library makes every dwarf learn faster and lets new dwarves arrive already skilled.'],
    ['Museum', 'Master smiths sometimes forge legendary artifacts. Put them on display for permanent bonuses.'],
    ['Jail', 'Raiders captured in battle give away their kin’s plans: each prisoner makes raids weaker.'],
    ['Gatehouse and Great Hall', 'Build them up stage by stage into colossal columns, statues and gates of starsilver. They strengthen defenses, lift spirits and awe visiting traders.'],
    ['The Nameless Things', 'From the Sunken Ruins down, horrors come up from the deep. The dwarves give each one a name, since none dare speak its true one. A horror hunts your most famous hero; a strong hero may drive it off, and one driven off three times is banished forever.'],
    ['Runes and relics', 'Runes and relics are permanent bonuses that you keep forever.'],
    ['New holds', `Once you reach ${D.layer(D.PRESTIGE_DEPTH - 1).name}, you can found a new hold on another mountain for renown, which makes every hold after stronger. You find it in the Book.`],
  ];
  function helpPage() {
    const row = (title, text, el) => h('div', { class: 'dv-card' }, h('div', { class: 'dv-row' }, h('div', { class: 'lbl' }, h('b', {}, title), text ? h('small', {}, text) : null), el));
    return h('div', {}, row('Sound', null, toggleEl(soundOn(), (v) => feel.setSound(v))), notifyCard(),
      headEl('How to play'), ...helpTopics().map(([t, text]) => fold('help:' + t, t, note(text))),
      headEl('This hold'),
      row('The guide', 'Walk through the first steps again.', h('button', { class: 'btn btn-soft', onclick: () => { D.replayGuide(meta); tutMin = false; store.set('dv:tutMin', false); if (building) setBuild(false); save(); closeAll(); toast('The guide is back on the hold.'); } }, 'Replay')),
      row('Start over', 'Erase everything and found a new hold.', h('button', { class: 'btn btn-soft danger', onclick: confirmStartOver }, 'Start over')));
  }
  // the Craft Hall: benches, the stockpile and trinkets
  function craftOwn(r) {
    const odds = D.qualityOdds(meta), keep = D.keepBars(meta), goods = D.slotGoods(meta, r), speed = D.craftSpeed(meta, r), show = [];
    for (let k = 0; k < D.craftSlots(meta); k++) {
      const cur = meta.slots[k] || 'auto', g = goods[k] ? D.GOOD[goods[k]] : null;
      const sharing = goods.filter((q) => q && g && D.GOOD[q].metal === g.metal).length || 1;
      const perHour = g ? D.benchRate(meta, r, g, speed, sharing) * 3600 : 0, short = g && meta.bars[g.metal] - keep[g.metal] < g.bars;
      show.push(h('div', { class: 'dv-item', style: { '--m': g ? D.LAYERS[g.metal].color : 'transparent' } },
        h('div', { class: 'lbl' }, h('b', {}, `Bench ${k + 1}`), h('small', {}, g ? `${g.name}: ${perHour >= 10 ? f(perHour) : perHour.toFixed(1)}/h · ${g.bars} ${D.LAYERS[g.metal].metal} bars${g.gems ? ` + ${g.gems} gems` : ''} each · worth ${f(D.goodValue(g, r.goldMult))}${short ? ' · waiting for bars' : ''}` : 'Nothing to craft yet: smelt more bars')),
        h('select', { class: 'dv-select', onchange: (e) => { meta.slots[k] = e.target.value; save(); renderBody(); } },
          h('option', { value: 'auto', selected: cur === 'auto' }, 'Auto (best seller)'), ...D.GOODS.filter((q) => !q.farm && D.goodUnlocked(meta, q)).map((q) => h('option', { value: q.id, selected: cur === q.id }, q.name)))));
    }
    show.push(headEl('Stockpile'));
    const stock = Object.entries(meta.stock).filter(([, s0]) => s0.n > 0);
    if (!stock.length) show.push(hint('Nothing in store. Finished goods wait here for the next caravan.'));
    for (const [id, s0] of stock) {
      const g = D.GOOD[id];
      show.push(h('div', { class: 'dv-item', style: { '--m': D.LAYERS[g.metal].color } }, h('div', { class: 'lbl' }, h('b', {}, g.name), h('small', {}, `${f(s0.n)} in store${s0.mw ? ` (${f(s0.mw)} masterwork)` : ''} · worth ${f(s0.value)} · ${g.kind}`))));
    }
    show.push(h('div', { class: 'set-item dv-toggle' }, h('div', { class: 'lbl' }, 'Sell masterworks to caravans', h('small', {}, 'Off keeps them in the stockpile (they still count toward your treasures).')), toggleEl(meta.sellMasterworks, (v) => { meta.sellMasterworks = v; save(); })));
    show.push(...trinketSection());
    return { show, more: [h('div', { class: 'dv-card' }, h('b', {}, `Craft Hall · ${D.craftSlots(meta)} bench${D.craftSlots(meta) > 1 ? 'es' : ''}`),
      h('small', {}, `Each bench works up to ${f(speed)} bars an hour: every Craft Hall level adds +${Math.round(D.ECON.benchLv * 100)}% of its first level's pace, and a new bench every ${D.ECON.benchEvery} levels. Smiths and high spirits add more. Goods worth about ${f(D.craftGoldH(meta, r))} gold an hour. Quality: ${oddsText(odds)}`),
      h('small', {}, 'Benches on Auto craft the most valuable goods your bars can keep up with. The crafters never touch bars set aside for your next dig and room upgrades.')),
    note(`Commission a trinket from a hero’s sheet (Heroes). The smiths work on ${D.commissionSlots(meta)} at a time, each about ${D.fmtDur(D.commissionSecs(meta))}, for ${trinketCostText()}.`)] };
  }
  const oddsText = (odds) => D.QUALITY.map((q, k) => `${q} ${(odds[k] * 100).toFixed(odds[k] < 0.1 ? 1 : 0)}%`).join(' · ');
  function farmOwn(r) {
    const F = r.farm;
    const need = (key, label, effect) => {
      const n = F.need[key];
      if (!n) return null;
      const p = F.frac[key];
      return h('div', { class: 'dv-need-row' }, h('div', {}, h('b', {}, label), h('small', {}, effect(p))),
        h('div', { class: 'dv-bar thin' }, h('i', { style: { width: (p * 100).toFixed(0) + '%' } })), h('small', {}, `${f(F.made[key])} / ${f(n)} per hour`));
    };
    const show = [h('div', { class: 'dv-card' }, h('b', {}, 'What the farms provide'),
      need('food', 'Food', (p) => `Every hero past the first four must be fed, and each company hand eats a quarter as much. ${p < 1 ? 'Hungry dwarves work worse and migrants stay away' : 'The clan is well fed'}`),
      need('grain', 'Barley for the brewery', (p) => `Ale ${Math.round(70 + 30 * p)}% of full strength`),
      need('honey', 'Honey for mead', (p) => `Tavern cheer +${Math.round(30 * p)}%`),
      need('paper', 'Paper for skalds', (p) => `Books written ${Math.round(100 * p)}% faster`),
      need('wax', 'Wax for library candles', (p) => `Books written ${Math.round(30 * p)}% faster`),
      need('vellum', 'Vellum', (p) => `Finer books (like +${Math.round(4 * p)} skald levels)`),
      F.made.flax ? h('div', { class: 'dv-need-row' }, h('div', {}, h('b', {}, 'Linen garments'), h('small', {}, `${f(F.made.flax)} per hour go to the stockpile for caravans`))) : null),
    headEl('Plots'), ...F.crops.map((id, k) => {
      const cur = meta.plots[k] || 'auto', c = D.CROP[id];
      return h('div', { class: 'dv-item', style: { '--m': c.color } }, h('div', { class: 'lbl' }, h('b', {}, `Plot ${k + 1}: ${c.name}`), h('small', {}, c.desc)),
        h('select', { class: 'dv-select', onchange: (e) => { meta.plots[k] = e.target.value; save(); renderBody(); } },
          h('option', { value: 'auto', selected: cur === 'auto' }, 'Auto'), ...D.CROPS.map((q) => h('option', { value: q.id, selected: cur === q.id }, q.name))));
    })];
    if (!meta.dwarves.some((d) => d.role === 'farmer') && !meta.companies.farmer) show.push(hint('Assign farmers (or charter a farmers’ company) for bigger harvests.'));
    return { show, more: [h('div', { class: 'dv-card' }, h('b', {}, `Farms · ${F.crops.length} plot${F.crops.length > 1 ? 's' : ''}`),
      h('small', {}, `Each plot yields ×${F.yield.toFixed(1)} (farm level and farmers). Plots on Auto grow whatever the hold is shortest of.`))] };
  }
  function toggleEl(value, onChange) {
    const input = h('input', { type: 'checkbox' }); input.checked = value;
    input.addEventListener('change', () => onChange(input.checked));
    return h('label', { class: 'switch' }, input, h('span'));
  }
  function tradeOwn() {
    const show = D.PEOPLES.map((P) => {
      const card = (...kids) => h('div', { class: 'dv-card people', style: { '--p': P.color } }, ...kids);
      if (!D.peopleUnlocked(meta, P.id)) return card(h('b', {}, P.name), h('small', {}, `They will come once you reach ${D.layer(P.unlock - 1).name}.`));
      const fl = D.favorLevel(meta, P.id), pts = meta.favor[P.id] || 0, nextPts = (fl + 1) ** 2, prevPts = fl ** 2;
      const likes = Object.entries(P.likes).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v ? '×' + v : '✗'}`).join(' · ');
      const next = D.nextCaravan(meta, P.id), last = (meta.caravans[P.id] || {}).last;
      return card(h('b', {}, P.name, h('span', { class: 'dv-lv' }, `Favor ${fl}`)),
        h('div', { class: 'dv-bar thin' }, h('i', { style: { width: (((pts - prevPts) / (nextPts - prevPts)) * 100).toFixed(0) + '%' } })),
        h('small', {}, `This week they crave ${D.seasonWant(P.id)} (×1.5). Prices: ${likes}.`), h('small', {}, P.perk),
        h('small', {}, `${next ? (next <= D.now() ? 'A caravan is arriving now' : `Next caravan in about ${D.fmtDur((next - D.now()) / 1000)}`) : 'The first caravan is on its way'}${last ? ` · last time: ${last.sold ? `bought ${f(last.sold)} goods for ${f(last.gold)}` : 'bought nothing'}` : ''}`));
    });
    return { show, more: [h('div', { class: 'dv-card' }, h('b', {}, 'Trade Depot'),
      h('small', {}, `Caravans arrive on their own, buy what they like from your stockpile and pay on the spot. Each buys up to ${Math.round(D.depotCapacity(meta) * 100)}% of every good it wants. Your gate, Great Hall and museum impress them: +${Math.round(D.impression(meta) * 100)}% on every price.`))] };
  }
  function libraryOwn(r) {
    const b = meta.books, start = D.libraryStartLevel(meta);
    return {
      show: [h('div', { class: 'dv-card' }, h('small', {}, D.BOOK_Q.map((q, k) => `${q} ${f(b[k] || 0)}`).join(' · ')),
        h('div', { class: 'dv-bar thin' }, h('i', { style: { width: ((meta.bookProgress || 0) * 100).toFixed(0) + '%' } })),
        h('small', {}, !meta.rooms.library ? 'These books came along with the clan. They wait for shelves.' : r.skalds ? 'The skalds are writing the next book.' : 'Make a hero a skald to write books.'))],
      more: [note(`Knowledge ${f(D.knowledge(meta))}: dwarves learn ${Math.round((D.libraryXp(meta) - 1) * 100)}% faster${start ? `, and new dwarves arrive at level ${start}` : ''}. The best books are kept on the shelves; masterwork and legendary books count for much more.`)],
    };
  }
  // the Museum: artifacts on show and in the vault, and the relics
  function museumOwn() {
    const shown = D.displayed(meta), vault = meta.artifacts.slice(D.museumSlots(meta));
    const art = (a, on) => h('div', { class: 'dv-item' + (on ? '' : ' locked') }, h('div', { class: 'lbl' }, h('b', {}, `${a.name} · ${a.item}`), h('small', {}, `By ${a.maker}. ${D.ART_TEXT[a.stat](a.v)}${on ? '' : ' when displayed'}.`)));
    const show = [meta.artifacts.length ? null : hint('No legendary artifacts yet. A master smith (level 5+) at the Craft Hall may one day forge one.'),
      ...shown.map((a) => art(a, true)), vault.length ? headEl('In the vault') : null, ...vault.map((a) => art(a, false)),
      h('div', { class: 'dv-rsec' }, `Relics · ${meta.relics.length} of ${D.RELICS.length} found`)];
    for (let li = 0; li < D.NAMED_LAYERS; li++) {
      const L = D.LAYERS[li];
      show.push(h('div', { class: 'dv-head' }, h('span', { style: { color: L.color } }, L.name)), h('div', { class: 'dv-relics' }, ...D.RELICS.filter((q) => q.layer === li).map((q) => {
        const found = meta.relics.includes(q.id);
        return h('div', { class: 'dv-relic' + (found ? ' found' : ''), style: { '--m': L.color } }, h('b', {}, found ? q.name : '???'), h('small', {}, found ? D.RELIC_TEXT[q.stat](q.v) : li < meta.depth ? 'Not found yet' : 'Deeper still'));
      })));
    }
    return { show, more: [note('Legendary artifacts on display give their bonus to the whole hold and impress visiting caravans. Artifacts travel with the clan to new holds.'),
      note('One relic waits in each new layer you break into; your miners turn up the rest. Relics are kept forever.')] };
  }
  function runesOwn() {
    const built = meta.rooms.runehall > 0, show = [];
    if (!built) show.push(hint('Your runes came along with the clan and still work. Build the Rune Hall to carve more.'));
    else if (meta.rune) {
      const p = Math.min(1, (D.now() - meta.rune.startAt) / (meta.rune.endAt - meta.rune.startAt));
      show.push(h('div', { class: 'dv-card rune' }, h('b', {}, `Carving ${D.RUNE[meta.rune.id].name} ${D.runeLv(meta, meta.rune.id) + 1}`),
        h('div', { class: 'dv-bar' }, h('i', { style: { width: (p * 100).toFixed(1) + '%' } })), h('small', {}, `${D.fmtDur((meta.rune.endAt - D.now()) / 1000)} left`)));
    } else show.push(hint('Pick a rune to carve. One at a time; runes are kept forever, even in new holds.'));
    for (const R0 of D.RUNES) {
      const c = D.runeCost(meta, R0.id);
      show.push(h('div', { class: 'dv-item' },
        h('div', { class: 'lbl' }, h('b', {}, R0.name), h('span', { class: 'dv-lv' }, `Lv ${D.runeLv(meta, R0.id)}${R0.max ? '/' + R0.max : ''}`), h('small', {}, `${R0.desc} per level${c ? ` · takes ${D.fmtDur(D.runeTime(meta, R0.id))}` : ''}`)),
        !c ? h('small', { class: 'dv-need' }, 'Max') : btnBuy(`${f(c.gems)} gems`, built && !meta.rune && meta.gems >= c.gems && meta.gold >= c.gold, () => { if (D.startRune(meta, R0.id)) { haptic(15); save(); refresh(); } }, `+${f(c.gold)} gold`)));
    }
    return { show, more: [] };
  }
  function confirmStartOver() {
    const close = sheet('Start over completely?', h('div', {},
      h('p', { class: 'hint' }, 'This erases the whole clan: every hold, dwarf, rune, relic, artifact and book. It can’t be undone. (Your other games are not affected.)'),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-soft', onclick: () => close() }, 'Keep my hold'),
        h('button', { class: 'btn btn-primary', style: { '--c': 'var(--wrong)' }, onclick: () => {
          close();
          const c2 = sheet('Are you sure?', h('div', {}, h('p', { class: 'hint' }, 'Last chance: everything in Deepdelve will be gone.'),
            h('div', { class: 'row' }, h('button', { class: 'btn btn-soft', onclick: () => c2() }, 'No, keep it'),
              h('button', { class: 'btn btn-primary', style: { '--c': 'var(--wrong)' }, onclick: () => { c2(); erased = true; destroyed = true; store.set('dv:at', null); store.del(KEY); for (const k of ['dv:build', 'dv:tutMin', 'dv:seen']) store.del(k); ui.go('#/delve', { replace: true }); } }, 'Erase and start over'))));
        } }, 'Start over'))));
  }
  const ago = (t) => { const s = (D.now() - t) / 1000; return s < 60 ? 'just now' : `${D.fmtDur(s)} ago`; };

  // ----- sheets -----
  // ----- events -----
  function tagEls(c) {
    return h('div', { class: 'dv-tags' }, c.actor ? h('span', { class: 'dv-tag hero' }, `Hero: ${c.actor}`) : null, c.cost ? h('span', { class: 'dv-tag' }, `−${c.cost}`) : null,
      ...c.tags.map((t) => h('span', { class: 'dv-tag good' }, t)), c.risky ? h('span', { class: 'dv-tag risk' }, 'Risky') : c.price ? h('span', { class: 'dv-tag' }, 'A price to pay') : c.safe || (!c.tags.length && !c.cost) ? h('span', { class: 'dv-tag good' }, 'Safe') : null);
  }
  function showEvent(uid) {
    const evs = D.pendingEvents(meta);
    const ev = evs.find((e) => e.uid === uid) || evs[0];
    if (!ev) return;
    const v = D.eventView(meta, ev);
    const left = D.fmtDur(Math.max(0, (v.until - D.now()) / 1000));
    let close = null;
    close = sheet(null, h('div', { class: 'dv-ev' },
      h('div', { class: 'dv-kicker' }, `${v.chain ? 'The story continues' : 'A matter for the hold'} · decide within ${left}`),
      h('h3', { class: 'dv-ev-title' }, v.title),
      v.from ? h('div', { class: 'dv-from' }, h('small', {}, `Follows “${v.from.title}” · ${ago(v.from.at)}`), h('span', {}, `You chose: ${v.from.choice}. ${v.from.text}`)) : null,
      h('p', { class: 'dv-story' }, v.text),
      ...v.choices.map((c) => h('button', { class: 'dv-choice' + (c.ok ? '' : ' locked'), disabled: !c.ok, onclick: () => {
        const res = D.answerEvent(meta, ev.uid, c.k);
        if (!res) return;
        haptic(20); save(); refresh(); close(); showOutcome(res);
      } }, h('b', {}, c.ok ? c.label : `🔒 ${c.label}`), h('small', {}, c.ok ? c.hint : c.why), c.ok ? tagEls(c) : null)),
      h('p', { class: 'hint' }, `Decide later: it waits under the ⚑ flag. If no word comes in ${left}, the hold takes the last course.`)));
  }
  const chipEls = (chips) => h('div', { class: 'dv-fx' }, ...chips.map((c) => h('span', { class: 'dv-tag ' + (c.hero && c.good ? 'hero' : c.good ? 'good' : 'bad') }, c.text)));
  function showOutcome(res) {
    let close = null;
    close = sheet(null, h('div', { class: 'dv-ev' },
      h('div', { class: 'dv-kicker' }, `${res.title} · what came of it`),
      h('h3', { class: 'dv-ev-title' }, res.choice),
      h('p', { class: 'dv-story' }, res.text),
      res.chips.length ? chipEls(res.chips) : h('p', { class: 'hint' }, 'Nothing more came of it.'),
      h('div', { class: 'dv-note' }, '📜 Written in the Chronicle.'),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, onclick: () => close() }, 'By pick and hammer!'))));
  }
  // ----- expeditions -----
  const DANGER_CLS = ['good', '', 'risk', 'bad'];
  const RESULT_WORD = { win: 'a triumph', part: 'some success', fail: 'a hard road', recalled: 'called home early', lost: 'lost on the road' };
  // a line from the road; news sent home comes by raven
  const dispEls = (l) => (l.kind === 'raven' || (!l.kind && l.open)) ? h('span', {}, h('em', { class: 'dv-raven' }, `🐦 ${l.open || 'A raven brings word:'} `), l.text) : l.kind === 'sent' ? h('em', { class: 'dv-raven' }, `🐦 ${l.text}`) : l.kind === 'silence' ? h('em', { class: 'dv-dim' }, l.text) : h('span', {}, l.text);
  function showRecall(uid) {
    const p0 = D.expedOf(meta).parties.find((x) => x.uid === uid);
    if (!p0) return;
    const pv = D.partyView(meta, p0);
    let close = null;
    close = sheet(null, h('div', { class: 'dv-ev' },
      h('div', { class: 'dv-kicker' }, `${pv.name} · ${pv.names.join(', ')}`),
      h('h3', { class: 'dv-ev-title' }, 'Call them home?'),
      h('p', { class: 'dv-story' }, `A raven will fly out with your word. If it finds them, they turn back at once and come home with whatever they have found so far: little or nothing, but most of the harm ahead is spared.`),
      h('div', { class: 'dv-now' }, h('div', { class: 'wide' }, h('small', {}, 'Raven finds them'), h('b', {}, `${Math.round(pv.ravenOdds * 100)}%`)), h('div', { class: 'wide' }, h('small', {}, 'Answer in'), h('b', {}, 'a few hours'))),
      h('p', { class: 'hint' }, 'The roads are dangerous and ravens go astray. If no answer comes back, you can send another.'),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-soft', onclick: () => close() }, 'Let them go on'),
        h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, onclick: () => { if (D.recallParty(meta, uid)) { haptic(15); save(); refresh(); close(); toast('🐦 The raven is away.', 2400); } } }, 'Send the raven'))));
  }
  const dayOf = (at, start) => `Day ${Math.floor((at - start) / 86400000) + 1}`;
  // everything a party on the road has sent home so far
  function showRoadNews(uid) {
    const p0 = D.expedOf(meta).parties.find((x) => x.uid === uid);
    if (!p0) return;
    const pv = D.partyView(meta, p0), fresh = new Set(D.partyNews(meta, p0));
    D.readNews(meta, uid); save(); renderBody();
    let close = null;
    close = sheet(null, h('div', { class: 'dv-ev' },
      h('div', { class: 'dv-kicker' }, `On the road · ${pv.name}`),
      h('h3', { class: 'dv-ev-title' }, 'News from the road'),
      h('small', {}, `${pv.names.join(', ')} · ${pv.overdue ? 'overdue' : `${pv.recalled ? 'home in ' : ''}${D.fmtDur(pv.left)}${pv.recalled ? '' : ' left'}`}`),
      h('div', { class: 'dv-bar' }, h('i', { style: { width: (pv.pct * 100).toFixed(1) + '%' } })),
      h('div', { class: 'dv-log' }, ...pv.log.map((l) => h('p', { class: fresh.has(l) ? 'dv-new' : '' }, h('span', { class: 'dv-day' }, dayOf(l.at, p0.start)), dispEls(l)))),
      pv.raven ? h('p', { class: 'hint' }, `🐦 Your raven is on the wing. Answer expected in about ${D.fmtDur(pv.raven.left)}.`) : null,
      h('div', { class: 'row' }, pv.recall.ok ? h('button', { class: 'btn btn-soft', onclick: () => { close(); showRecall(uid); } }, '🐦 Call them home') : null,
        h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, onclick: () => close() }, 'Close'))));
  }
  function expedPart() {
    const ex = D.expedOf(meta);
    if (!D.expedUnlocked(meta) && !ex.parties.length) return h('p', { class: 'hint' }, 'Expeditions open once the hold reaches the Gem Caverns and has five heroes. Then word of ruins, hunts, escorts and lost things will start to come in, every few days.');
    const out = [h('div', { class: 'dv-head' }, h('span', {}, `Under way · ${ex.parties.length} of ${D.maxParties(meta)} parties`))];
    if (!ex.parties.length) out.push(h('p', { class: 'hint' }, 'No party is out. Heroes on the road stop their work at home until they return.'));
    for (const p0 of ex.parties) {
      const pv = D.partyView(meta, p0);
      const nw = D.partyNews(meta, p0).length;
      out.push(h('div', { class: 'dv-card dv-party' }, h('div', { class: 'dv-row' }, h('b', {}, pv.name, nw ? h('span', { class: 'dv-newtag' }, ` 🐦 ${nw} new`) : null), h('small', { class: pv.overdue ? 'dv-warn-txt' : '' }, pv.overdue ? 'Overdue' : `${pv.recalled ? 'home in ' : ''}${D.fmtDur(pv.left)}${pv.recalled ? '' : ' left'}`)),
        h('div', { class: 'dv-bar' }, h('i', { style: { width: (pv.pct * 100).toFixed(1) + '%' } })),
        h('small', {}, pv.names.join(', ')),
        ...pv.log.slice(-2).map((l) => h('small', { class: 'dv-disp' }, h('i', {}, `${dayOf(l.at, p0.start)} · `), dispEls(l))),
        pv.overdue ? h('small', { class: 'dv-dim' }, `No raven for ${D.fmtDur(pv.quiet)}. If none comes within ${D.LOST_WAIT / 24} days of the day they were due, the clan will count them lost.`) : null,
        pv.raven ? h('small', { class: 'dv-dim' }, `🐦 Your raven is on the wing. Answer expected in about ${D.fmtDur(pv.raven.left)}.`) : null,
        h('div', { class: 'row' }, pv.log.length ? h('button', { class: 'btn ' + (nw ? 'btn-primary' : 'btn-soft'), style: nw ? { '--c': 'var(--dwarf)' } : null, onclick: () => showRoadNews(p0.uid) }, nw ? `Read the news (${nw} new)` : 'All news so far') : null,
          pv.recall.ok ? h('button', { class: 'btn btn-soft', onclick: () => showRecall(p0.uid) }, '🐦 Send a raven: come home') : null)));
    }
    out.push(h('div', { class: 'dv-head' }, h('span', {}, 'Word has come of')));
    if (!ex.leads.length) out.push(h('p', { class: 'hint' }, 'No leads just now. New ones come every few days.'));
    const full = ex.parties.length >= D.maxParties(meta);
    for (const L of ex.leads) {
      const lv = D.leadView(meta, L);
      if (!lv) continue;
      out.push(h('div', { class: 'dv-card' }, h('div', { class: 'dv-row' }, h('b', {}, lv.name), h('small', {}, `⏱ ${D.fmtDur(lv.hours * 3600)}`)),
        h('small', {}, lv.text),
        h('div', { class: 'dv-tags' }, h('span', { class: 'dv-tag' }, `Party of ${lv.size}`), h('span', { class: 'dv-tag ' + DANGER_CLS[lv.tier] }, `Danger: ${lv.danger}`), ...lv.tags.map((t) => h('span', { class: 'dv-tag good' }, t))),
        h('div', { class: 'dv-row' }, h('small', { class: 'dv-dim' }, `Goes cold in ${D.fmtDur(Math.max(0, (lv.until - D.now()) / 1000))}`), btnBuy(full ? 'All parties out' : 'Choose party', !full, () => showParty(L.uid)))));
    }
    const reps = ex.reports || [];
    if (reps.length) {
      out.push(h('div', { class: 'dv-head' }, h('span', {}, 'Came home')));
      for (const rp of reps) out.push(h('button', { class: 'dv-item dv-rep', onclick: () => showReport(rp.uid) }, h('div', { class: 'lbl' }, h('b', {}, rp.name), h('small', {}, `${rp.names.join(', ')} · ${RESULT_WORD[rp.result] || 'a hard road'} · ${ago(rp.at)}`)), rp.seen ? null : h('i', { class: 'dv-newdot' })));
    }
    return h('div', {}, ...out);
  }
  function showParty(uid) {
    const lead = D.expedOf(meta).leads.find((l) => l.uid === uid);
    if (!lead) return;
    const lv = D.leadView(meta, lead);
    const suits = (d) => lv.roles.includes(d.role) || lv.traits.includes(d.trait);
    const home = meta.dwarves.filter(D.atHome);
    let sel = home.slice().sort((a, b) => (suits(b) ? 1 : 0) - (suits(a) ? 1 : 0) || b.xp - a.xp).slice(0, Math.max(0, Math.min(lead.size, home.length - 2))).map((d) => d.id);
    let sup = 1;
    const box = h('div', {});
    let close = null;
    const pct = (v) => `${Math.round(v * 100)}%`;
    const roleN = (id) => D.roleName(id).toLowerCase();
    const draw = () => {
      const o = D.expedOdds(meta, lead, sel, sup), can = D.canSend(meta, uid, sel, sup);
      fill(box,
        h('p', { class: 'hint', style: { textAlign: 'left' } }, lv.text),
        h('small', { class: 'dv-dim' }, `Up to ${lv.size} heroes · away ${D.fmtDur(lv.hours * 3600)} · danger: ${lv.danger}. Suits ${lv.roles.map((x) => roleN(x) + 's').join(', ')}${lv.traits.length ? ` and the ${lv.traits.map((x) => D.TRAITS[x].name.toLowerCase()).join(' or ')}` : ''}. Heroes away stop their work at home.`),
        h('div', { class: 'dv-now' }, h('div', { class: 'wide' }, h('small', {}, 'Success'), h('b', {}, sel.length ? pct(o.win) : '—')), h('div', { class: 'wide' }, h('small', {}, 'Someone hurt'), h('b', {}, sel.length ? pct(o.hurt) : '—')), h('div', { class: 'wide' }, h('small', {}, 'Someone dies'), h('b', {}, sel.length ? pct(o.death) : '—'))),
        sel.length && o.lost >= 0.005 ? h('small', { class: 'dv-dim' }, `That includes a ${pct(o.lost)} chance the whole party is lost on the road. You can send a raven to call them home if the news turns bad.`) : null,
        h('div', { class: 'dv-head' }, h('span', {}, `Choose up to ${lead.size}`)),
        ...meta.dwarves.map((d) => {
          const ok = D.atHome(d), on = sel.includes(d.id);
          return h('button', { class: 'dv-pick' + (on ? ' on' : '') + (ok ? '' : ' out'), disabled: !ok, onclick: () => { if (on) sel = sel.filter((x) => x !== d.id); else if (sel.length < lead.size) sel.push(d.id); else { sel = sel.slice(1); sel.push(d.id); } draw(); } },
            portrait(d), h('div', { class: 'lbl' }, h('b', {}, d.name), h('small', {}, ok ? `Lv ${D.dwarfLevel(d)} ${roleN(d.role)} · ${D.TRAITS[d.trait] ? D.TRAITS[d.trait].name : ''}${d.armor ? ` · ${D.ARMOR_NAMES[d.armor].toLowerCase()}` : ''}${d.trinket ? ` · ${D.TRINKET[d.trinket.id].icon}` : ''}${suits(d) ? ' · suited' : ''}` : D.isHurt(d) ? 'Wounded' : 'Away on the road')),
            h('span', { class: 'dv-check' }, on ? '✓' : ''));
        }),
        h('div', { class: 'dv-head' }, h('span', {}, 'Supplies')),
        h('div', { class: 'seg dv-sup' }, ...[0, 1, 2].map((k) => { const c0 = D.supplyCost(meta, k); return h('button', { 'aria-pressed': String(sup === k), onclick: () => { sup = k; draw(); } }, `${['Basic', 'Good', 'Lavish'][k]}${c0 ? ` · ${f(c0)}` : ''}`); })),
        h('small', { class: 'dv-dim' }, 'Better supplies: better odds and fewer wounds.'),
        h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, disabled: !can.ok, onclick: () => {
          const p0 = D.sendParty(meta, uid, sel, sup);
          if (p0) { haptic(25); save(); refresh(); close(); toast(`${p0.names.join(', ')} set out. Back in ${D.fmtDur(p0.hours * 3600)}.`, 3000); }
        } }, can.ok ? 'Send them out' : can.why)));
    };
    draw();
    close = sheet(lv.name, box);
  }
  function showReport(uid) {
    const rep = ((meta.exped && meta.exped.reports) || []).find((x) => x.uid === uid);
    if (!rep) return;
    D.markReport(meta, uid); save(); renderBody();
    const start = rep.log.length ? rep.log[0].at : rep.at;
    let close = null;
    close = sheet(null, h('div', { class: 'dv-ev' },
      h('div', { class: 'dv-kicker' }, `${rep.result === 'lost' ? 'The party is lost' : 'The party returns'} · ${rep.name}`),
      h('h3', { class: 'dv-ev-title' }, { win: 'They came home in triumph', part: 'Some success, at a price', recalled: 'Home early, at your call', lost: 'They never came home' }[rep.result] || 'A hard road home'),
      h('div', { class: 'dv-log' }, ...rep.log.map((l, k) => h('p', {}, h('span', { class: 'dv-day' }, k === rep.log.length - 1 ? (rep.result === 'lost' ? 'The reckoning' : 'The return') : dayOf(l.at, start)), dispEls(l)))),
      chipEls(rep.chips),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, onclick: () => close() }, 'By pick and hammer!'))));
  }

  // ----- room cards: what a building does, in plain words and real numbers -----
  // tiles: [label, value (number or text), suffix]; a number tile shows its change at the next level
  const pctS = (v) => `${Math.round(v * 100)}%`;
  const lvOf = (rid) => D.runeLv(meta, rid);
  function roomInfo(id, r) {
    const L = meta.rooms[id], R0 = D.ROOM[id];
    const sumOre = r.oreH.reduce((a, b) => a + b, 0);
    const relic = (stat) => D.relicSum(meta, stat), perk = (k) => D.perkSum(meta, k);
    const has = (n, what) => (n ? what : 'none yet');
    const roleN = (role) => meta.dwarves.filter((d) => d.role === role).length + ((meta.companies[role] && meta.companies[role].workers) || 0);
    const I = { lead: R0.desc + '.', tiles: [], helps: [], grows: [], warn: null, opens: [] };
    const hearthRow = () => { const lv = D.runeLv(meta, 'hearth'); return ['ᚱ', 'Rune of the Hearth', '+8% food and ale per level (Rune Hall)', lv ? `+${lv * 8}%` : 'not carved']; };
    switch (id) {
      case 'tavern':
        I.lead = 'Ale, songs and company. The tavern’s cheer lifts the whole hold’s spirits, and high spirits speed up every kind of work. A merry tavern draws migrants too.';
        I.tiles = [['Cheer', r.cheer], ['Spirits from the tavern', r.tavernBonus, '%'], ['Most it can give', D.tavernCap(meta), '%']];
        I.helps = [['🏗', 'Each level', `the tavern can lift spirits +${(D.ECON.tavern[1] * 100).toFixed(1)}% higher`, `up to +${pctS(D.tavernCap(meta))}`], ['🎻', 'Skalds', '+3 cheer each, before bonuses', has(r.entertainers, `${f(r.entertainers)} singing`)], ['🍺', 'Enough ale', 'cheer falls with the ale supply', pctS(Math.min(1, r.aleFrac))], ['🏛', 'The Great Hall', '+5 cheer per stage', `stage ${meta.rooms.greathall}`], ['🍯', 'Honey from the farms', 'up to +30% cheer', pctS(r.farm.frac.honey)]];
        if (r.aleFrac < 1) I.warn = `Ale is short (${pctS(r.aleFrac)} of what the clan drinks), and the tavern’s cheer is cut by as much. Build up the Brewery first.`;
        I.opens = ['Spirits for the whole hold', 'Migrants who hear of a merry hold'];
        break;
      case 'brewery':
        I.lead = 'Brews the ale every dwarf drinks. When the ale runs short, spirits sink and the tavern’s cheer with them. Ale left over goes into barrels, and dwarven and human caravans buy them.';
        I.tiles = [['Ale brewed', r.aleSupply], ['Ale the clan needs', r.aleNeed], ['Spirits', r.morale, '%']];
        I.helps = [['🏗', 'Each level', `+3 ale, and +5% from each farming hero and +${Math.round(D.BREW.perLevel * 100)}% from each company hand`, `level ${L}`], ['🍺', 'Farmers', `+${D.BREW.hero} ale per hero, +${D.BREW.hand} per company hand (more with rank and master), as well as their food`, has(roleN('farmer'), `${f(roleN('farmer'))}`)], ['🌾', 'Barley from the farms', 'more grain, more ale', pctS(r.farm.frac.grain)], ['🐴', 'Spare ale', `sold to caravans, ${D.ECON.ale.barrel} ale to a barrel`, !meta.rooms.depot ? 'needs a Trade Depot' : `about ${f(D.aleFlow(meta, r).gold)} gold/h`], ['✦', 'Relics', 'the Chipped Tankard, +15% ale', relic('ale') ? 'found' : 'not found'], ['⚒', 'Farmers’ company perks', 'Strong Ale', perk('ale') ? `+${pctS(perk('ale'))}` : 'none yet'], hearthRow()];
        if (r.aleSupply < r.aleNeed) I.warn = `The clan drinks ${f(r.aleNeed)} but only ${f(r.aleSupply)} is brewed: spirits suffer. Upgrade the Brewery or add farmers.`;
        break;
      case 'smelter': {
        const lim = sumOre / 2;
        I.lead = 'Turns ore into metal bars. Bars pay for digs, room upgrades, armor and the Craft Hall’s goods. Smelting costs nothing: what the miners dig is still sold for gold. Only the ore the shafts haul up on their own is not sold.';
        I.tiles = [['Bars an hour', r.barsH], ['Ore coming in', sumOre, '/h'], ['Most it can use', lim, '/h']];
        I.helps = [['🔨', 'Smiths', '6 bars an hour each, before bonuses', has(r.smiths, `${f(r.smiths)} at work`)], ['ᚱ', 'Rune of the Furnace', '+10% per level', `level ${lvOf('smelt')}`], ['✦', 'Relics', 'the Anvil Fragment and others', relic('smelt') ? `+${pctS(relic('smelt'))}` : 'none found'], ['⚒', 'Smiths’ company perks', 'Hot Furnaces, Bellows Masters…', perk('smelt') ? `+${pctS(perk('smelt'))}` : 'none yet']];
        if (L && r.barsH >= lim * 0.92) I.warn = 'At or near its limit: a smelter can only use half the ore the miners bring, so more levels will mostly sit idle. More miners and deeper shafts raise that limit. For gold, the Forge, Craft Hall and Trade Depot pay better now.';
        I.note = 'Bars are shared between the metals you mine, the scarcest first. The fires above can point the smelter at what the next dig needs.';
        break;
      }
      case 'forge':
        I.lead = 'Smiths work part of the ore into fine goods before it is sold, so every piece fetches more gold.';
        I.tiles = [['Forge bonus', D.ECON.forge * L + D.ECON.smith * Math.min(r.smiths, D.ECON.smithCap), '%'], ['Gold from ore, all bonuses', r.goldMult, '×'], ['Gold an hour', r.gold * 3600]];
        I.helps = [['🏗', 'Each level', `+${Math.round(D.ECON.forge * 100)}% gold from all ore`, `level ${L}`], ['🔨', 'Smiths', `+${(D.ECON.smith * 100).toFixed(1)}% each (up to ${D.ECON.smithCap})`, has(r.smiths, `${f(Math.min(r.smiths, D.ECON.smithCap))}`)], ['ᚱ', 'Rune of Commerce', '+8% gold per level', `level ${lvOf('trade')}`], ['✦', 'Relics', 'the Rusted Lantern, Prism Lens…', relic('gold') ? `+${pctS(relic('gold'))}` : 'none found'], ['⚒', 'Smiths’ company perks', 'Fine Work, Goldsmiths…', perk('gold') ? `+${pctS(perk('gold'))}` : 'none yet']];
        I.note = 'Every level adds the same: the Forge never tapers off.';
        if (r.smiths > D.ECON.smithCap) I.warn = `${f(r.smiths)} smiths at work, but the Forge only has room for ${D.ECON.smithCap}. The rest only smelt.`;
        break;
      case 'workshop': {
        const odds = D.qualityOdds(meta);
        I.lead = 'Smiths turn bars and gems into goods that caravans buy. Skilled smiths make masterworks, and now and then a legendary artifact. It also makes trinkets for heroes.';
        I.tiles = [['Benches', D.craftSlots(meta)], ['Bars an hour, each bench', L ? D.craftSpeed(meta, r) : 0], ['Goods worth, gold/h', L ? D.craftGoldH(meta, r) : 0]];
        I.helps = [['🏗', 'Each level', `+${Math.round(D.ECON.benchLv * 100)}% pace for every bench, and a new bench every ${D.ECON.benchEvery} levels`, `level ${L}`]];
        I.helps.push(['🎨', 'Smiths', 'faster benches; the best set the odds of a masterwork', has(r.smiths, `${f(r.smiths)}`)], ['🍺', 'High spirits', 'up to +30% speed', pctS(r.morale)], ['⚒', 'Smiths’ company perks', 'Steady Hands, Guild Standards…', perk('craft') ? `+${pctS(perk('craft'))}` : 'none yet']);
        I.grows = [2, 3, 4, 5].map((k) => [(k - 1) * D.ECON.benchEvery, `Bench ${k}`]).concat([[5 * D.ECON.benchEvery, 'Six benches, the most it holds']]);
        I.note = `Trinkets for heroes: ${D.commissionSlots(meta)} at a time. `;
        I.note += `Quality now: ${D.QUALITY.map((q, k) => `${q} ${(odds[k] * 100).toFixed(odds[k] < 0.1 ? 1 : 0)}%`).join(' · ')}.`;
        break;
      }
      case 'depot': {
        const open = D.PEOPLES.filter((P0) => D.peopleUnlocked(meta, P0.id)).length;
        I.lead = 'Caravans of other peoples come here to buy your goods, paying in gold and sometimes gems or bars. The more room the depot has, the more each caravan takes.';
        I.tiles = [['Better terms', D.depotTerms(meta) - 1, '%'], ['Each caravan buys up to', D.depotCapacity(meta), '%'], ['Peoples trading', open]];
        I.helps = [['🏗', 'Each level', `caravans pay +${Math.round(D.ECON.depot * 100)}% for everything, and take a little more`, `+${pctS(D.depotTerms(meta) - 1)}`], ['💬', 'Impressed visitors', 'pay extra on top', `+${pctS(D.impression(meta))}`], ['🏰', 'The Gatehouse and Great Hall', 'impressed visitors pay more', `+${pctS(D.impression(meta))}`], ['🍺', 'Spare ale', `each level has room for ${D.ECON.ale.room} more barrels; dwarves pay best`, `${f((meta.stock.ale || { n: 0 }).n)} of ${f(D.aleRoom(meta))}`], ['📜', 'Skalds', 'their songs win favor with traders', has(roleN('skald'), `${f(roleN('skald'))}`)], ['🎨', 'The Craft Hall', 'goods to sell', meta.rooms.workshop ? `level ${meta.rooms.workshop}` : 'not built']];
        I.grows = [[15, 'Caravans buy up to 90% of what they want, the most they will']];
        break;
      }
      case 'storeroom': {
        const la = meta.lastAway;
        I.lead = 'While you’re away, the hold keeps mining, smelting and crafting until the storerooms are full. After that it waits for you to come back and collect the haul.';
        I.tiles = [['Keeps working', D.capHours(meta), ' h'], ['Your last time away', la ? D.fmtDur(la.secs) : '—'], ['Lost to full stores', la ? (la.secs > la.cap + 60 ? D.fmtDur(la.secs - la.cap) : 'None') : '—']];
        I.helps = [['📦', 'Each level', 'half an hour more', `+${+(0.5 * Math.max(0, L - 1)).toFixed(1)} h so far`], ['ᚱ', 'Rune of Endurance', '+1 h per level', `level ${lvOf('endure')}`], ['✦', 'Relics', 'the Miner’s Charm (+1 h), the Drowned Bell (+2 h)', relic('cap') ? `+${relic('cap')} h` : 'none found'], ['⚒', 'Company perks', 'Night Shift, Root Cellars, Endless Shifts', perk('cap') ? `+${perk('cap')} h` : 'none yet']];
        if (la && la.secs > la.cap + 60) I.warn = `Last time you were away ${D.fmtDur(la.secs)}, but the stores filled after ${D.fmtDur(la.cap)}. More levels would have kept the hold working.`;
        I.note = 'Match it to how long you’re usually away, such as overnight or a work day. Past that, more levels add nothing.';
        break;
      }
      case 'halls':
        I.lead = 'The clan’s living quarters. Heroes have their own chambers; company hands sleep in the bunk halls. The two never compete: a full bunk hall never stops you hiring a hero.';
        I.tiles = [['Hero chambers', r.heroBeds], ['Bunks for hands', r.bunks], ['Free bunks', Math.max(0, r.bunks - r.hands)]];
        I.helps = [['🛏', 'Each level', '+2 hero chambers (up to 25) and more bunks the bigger the halls grow', `${r.bunks} bunks now`], ['⚒', 'Company perks', 'some ranks add bunks', perk('beds') ? `+${perk('beds')}` : 'none yet']];
        if (r.hands >= r.bunks && Object.keys(meta.companies).length) I.warn = 'Every bunk is taken: migrants turn away until the Halls grow.';
        else if (meta.dwarves.length >= r.heroBeds && meta.dwarves.length < D.MAX_HEROES) I.warn = 'Every hero chamber is taken: upgrade the Halls to hire another hero.';
        break;
      case 'farm':
        I.lead = 'Farm plots grow food, barley for the brewery, paper and wax for the skalds, honey for the tavern and flax for linen. A fed clan works harder.';
        I.tiles = [['Plots', D.farmPlots(meta)], ['Food grown', r.foodSupply], ['Food needed', r.foodNeed]];
        I.helps = [['🏗', 'Each level', `every plot yields +${D.FARM.perLevel} more, and every third level adds a plot`, `level ${L}`], ['🌾', 'Farmers', `+6 food per hero (and half that in ale), +${D.FARM.hand} per company hand (more with rank and master)`, has(roleN('farmer'), `${f(roleN('farmer'))}`)], ['⚒', 'Farmers’ company perks', 'Rich Loam, Cavern Orchards…', perk('harvest') ? `+${pctS(perk('harvest'))}` : 'none yet'], hearthRow()];
        I.grows = [[3, 'A second plot'], [6, 'A third plot'], [9, 'A fourth plot'], [21, 'Eight plots, the most it holds']];
        if (r.foodFrac < 1) I.warn = `Food is short (${pctS(r.foodFrac)} of what the clan eats): spirits fall and migrants stay away. Add farmers or plots.`;
        I.note = 'Choose what each plot grows above.';
        break;
      case 'library':
        I.lead = 'Shelves for the skalds’ books. Knowledge kept here trains the clan: new heroes arrive already seasoned, and every dwarf learns faster.';
        I.tiles = [['Shelves', D.shelves(meta)], ['Knowledge', D.knowledge(meta)], ['New heroes arrive at', D.libraryStartLevel(meta), ' (level)']];
        I.helps = [['✒', 'Skalds', 'write the books', has(r.skalds, `${f(r.skalds)}`)], ['🌾', 'Paper and wax from the farms', 'the skalds need them', pctS(r.farm.frac.paper || 0)], ['⚒', 'Skalds’ company perks', 'Scriptoria', perk('books') ? `+${pctS(perk('books'))}` : 'none yet']];
        I.opens = ['Books that train the clan', 'Seasoned new heroes', 'The Lorekeeper title for prolific skalds'];
        break;
      case 'guard': {
        const o1 = D.raidOdds(r.defense, r.threat), o2 = D.raidOdds(r.defense, r.threat * D.GREAT_RAID);
        I.lead = 'Defends the hold from raiders. Raids that are driven off leave loot behind, and sometimes a captive for the jail. Raids that break through carry off gold and wound heroes.';
        I.tiles = [['Ordinary raids held', o1, '%'], ['Great hosts held', o2, '%'], ['Defense', r.defense]];
        I.helps = [['🛡', 'Guards', '+15% defense each', has(r.guards, `${f(r.guards)}`)], ['🏰', 'The Gatehouse', '+30% defense per stage', `stage ${meta.rooms.gatehouse}`], ['ᚱ', 'Rune of Warding', '+15% per level', `level ${lvOf('ward')}`], ['✦', 'Relics', 'the Iron Helm of Old and others', relic('def') ? `+${pctS(relic('def'))}` : 'none found'], ['⚒', 'Guards’ company perks', 'Shield Wall, Watchful…', perk('def') ? `+${pctS(perk('def'))}` : 'none yet']];
        if (o1 < 0.7) I.warn = `Only ${pctS(o1)} of ordinary raids are held. Every one that gets through takes gold and may wound a hero.`;
        break;
      }
      case 'jail':
        I.lead = 'Holds raiders taken in battle. Captives weaken the raids of their kin, can be questioned for secrets, ransomed for gold, or executed to lift spirits. Too many, poorly kept, and they may break out.';
        I.tiles = [['Cells', D.jailCapacity(meta)], ['Captives', D.prisonerCount(meta)], ['Chance to take one', D.captureChance(meta, D.raidOdds(r.defense, r.threat)), '%']];
        I.helps = [['🛡', 'Guards', 'a better chance to take captives, better questioning, fewer breaks', has(r.guards, `${f(r.guards)}`)], ['⚒', 'Guards’ company perks', 'Iron Keys, Hard Questions, Deep Cells', perk('cells') || perk('interro') ? 'some' : 'none yet']];
        break;
      case 'museum':
        I.lead = 'Displays legendary artifacts. Each artifact on show gives its bonus to the whole hold and impresses visiting caravans. Artifacts travel with the clan to new holds.';
        I.tiles = [['Plinths', D.museumSlots(meta)], ['Artifacts on show', D.displayed(meta).length], ['Artifacts owned', meta.artifacts.length]];
        I.helps = [['✨', 'Legendary artifacts', 'forged now and then by skilled smiths', `${meta.artifacts.length} owned`]];
        break;
      case 'runehall':
        I.lead = 'Carves runes of power, one at a time. Runes are kept forever, even when the clan founds a new hold.';
        I.tiles = [['Carving speed', 0.1 * L, '%'], ['Carving now', meta.rune ? D.RUNE[meta.rune.id].name : 'nothing'], ['Rune levels', Object.values(meta.runes || {}).reduce((a, b) => a + b, 0)]];
        I.helps = [['🌿', 'Favor of the elves', 'up to 30% faster carving', `favor ${D.favorLevel(meta, 'elf')}`]];
        I.opens = ['Eight runes: ore, smelting, gold, storeroom time, defense, experience, digging and the horn'];
        break;
      case 'guildhall':
        I.lead = 'Charters companies: groups of workers in one trade, each led by a hero as its master. It is how the hold grows past a handful of dwarves, because migrants arrive to join the companies.';
        I.tiles = [['Companies', `${Object.keys(meta.companies).length} of ${D.maxCompanies(meta)}`], ['Hands per company', D.companyCap(meta)], D.ROLES.every((q) => meta.companies[q.id]) ? ['Next charter', 'none left'] : ['Next charter', D.charterCost(meta), ' gold']];
        I.grows = [[1, 'Band · 2 companies of up to 25 hands'], [3, 'Company · 4 companies of up to 100'], [6, 'Guild · 7 companies of up to 500'], [10, 'Great Guild · up to 2,000 hands each']];
        I.opens = ['Company perks at each rank (more ore, faster healing, more time away…)', 'Apprentices for your heroes, and workers who step up when a hero falls', 'The hold’s growth: a settlement at 15 dwarves, a bustling hold at 50'];
        break;
      case 'infirmary':
        I.lead = 'Tends the wounded. Wounds heal sooner here, and fewer grave wounds end in death.';
        I.tiles = [['A wound heals in', D.healDays(meta, false), D.healDays(meta, false).toFixed(1) === '1.0' ? ' day' : ' days'], ['A grave wound in', D.healDays(meta, true), D.healDays(meta, true).toFixed(1) === '1.0' ? ' day' : ' days'], ['Grave wounds survived', D.infirmaryCare(meta), '% more']];
        I.helps = [['🛡', 'Armor', 'fewer wounds, and fewer of them fatal', 'on each hero'], ['📿', 'Trinkets', 'the Mending Amulet and the Oath Torc', 'in the Craft Hall'], ['⚒', 'Company perks', 'some ranks speed healing', 'see Companies']];
        I.note = 'Each upgrade also shortens the healing of heroes already resting here. The protection against death tapers off: no infirmary can save more than 80% of the gravely wounded.';
        break;
      case 'tomb':
        I.lead = 'Crypts for the fallen. Honored ancestors lift the clan’s spirits, the more so for great deeds; the unburied dead weigh on them.';
        I.tiles = [['Crypts', D.tombCapacity(meta)], ['Laid to rest', D.entombed(meta).length], ['Spirits from the dead', D.tombMorale(meta), '%']];
        if (D.unburied(meta)) I.warn = `${D.unburied(meta)} of the fallen lie unburied, and the clan feels it. Each level adds four crypts.`;
        break;
      case 'greathall': {
        const S0 = D.GRAND_STAGES.greathall;
        I.lead = 'The heart of the hold: a vast pillared hall where the clan gathers. Each stage takes real time to build, lifts spirits and awes visitors and migrants.';
        I.tiles = [['Stage', L ? S0[L - 1] : 'A plain hall'], ['Spirits', D.hallSpirits(meta), '%'], ['Cheer', 5 * L], ['Caravans pay extra', 0.04 * L, '%']];
        I.grows = S0.map((n0, k) => [k + 1, n0]);
        break;
      }
      case 'gatehouse': {
        const S0 = D.GRAND_STAGES.gatehouse;
        I.lead = 'The great gate of the hold. Each stage takes real time to build, strengthens the defense against raids and impresses every caravan that passes through.';
        I.tiles = [['Stage', L ? S0[L - 1] : 'A rough-cut tunnel'], ['Defense', 0.3 * L, '% more'], ['Caravans pay extra', 0.06 * L, '%']];
        I.grows = S0.map((n0, k) => [k + 1, n0]);
        break;
      }
    }
    // every ordinary room: its walls and what its upgrades need, band by band
    if (D.CHUNKY.has(id)) I.walls = [2, 4, 6, 8, 10, 12, 14, 16].filter((lv) => lv <= Math.max(L + 5, 6)).map((lv) => { const b = D.roomBarCost(lv - 1, id), st = D.roomStoneCost(lv - 1, id); return [lv, `${D.layer(b.metal).metal.toLowerCase()} bars and ${D.STONES[st.type].name.toLowerCase()}: little gold, mostly bars and stone`]; });
    else if (!R0.grand) {
      const BANDS = [[1, 'Grey stone walls'], [10, 'Sandstone walls'], [25, 'White marble walls'], [50, 'Green marble with gold trim'], [100, 'Gold-veined marble']];
      const MET = [0, 1, 3, 4, 5];
      I.walls = BANDS.map(([lv, n0], b) => [lv, `${n0} · upgrades take ${D.layer(MET[b]).metal.toLowerCase()} bars and ${D.STONES[b].name.toLowerCase()}`]);
    }
    return I;
  }
  // a building's picture, from the scene itself
  function roomPic(id) {
    const keep = x;
    let c0;
    try {
      if (id === 'greathall') {
        const HW = HWf();
        c0 = document.createElement('canvas'); c0.width = HW + 4; c0.height = HH + 4; x = c0.getContext('2d');
        x.drawImage(cached(`hall:${meta.rooms.greathall}:${AW}`, AW, TOP_RAW, () => paintHall(meta.rooms.greathall)), -(HX - 2), -(HY - 2));
      } else if (id === 'gatehouse') {
        c0 = document.createElement('canvas'); c0.width = HX + 4; c0.height = 96; x = c0.getContext('2d');
        const ph = phaseNow();
        x.translate(0, -84);
        x.drawImage(cached(`mtn:${ph}:${AW}`, AW, UP + TOP_RAW, () => paintMountain(ph)), 0, -UP);
        drawGate(meta.rooms.gatehouse);
      } else {
        const k = ROOM_LIST.indexOf(id), rr = roomRect(Math.max(0, k));
        const L = meta.rooms[id], locked = !D.roomUnlocked(meta, id), tier = locked ? 0 : roomTier(L);
        c0 = document.createElement('canvas'); c0.width = rr.w; c0.height = CH; x = c0.getContext('2d');
        x.drawImage(cached(`room:${id}:${tier}:${locked}:${rr.w}`, rr.w, CH, () => paintChamber(id, rr.w, tier, locked)), 0, 0);
        if (!locked && L > 0) drawRoomProps(id, 0, 0, rr.w, L);
      }
    } catch (e) { console.warn('room picture', e); } finally { x = keep; }
    if (c0) c0.className = 'dv-rpic' + (D.roomUnlocked(meta, id) ? '' : ' locked');
    return c0 || null;
  }
  const tileEl = (t, next) => {
    const [label, v, suf = ''] = t, num = typeof v === 'number';
    const show = (val) => (typeof val !== 'number' ? val : suf === '%' || suf === '% more' ? `${suf === '% more' ? '+' : ''}${Math.round(val * 100)}%` : suf === '×' ? `×${val.toFixed(2)}` : suf === ' (level)' ? `level ${val}` : `${val >= 100 ? f(val) : Number.isInteger(val) ? val : +val.toFixed(1)}${suf === ' (level)' ? '' : suf}`);
    let delta = null;
    if (next && num && typeof next[1] === 'number') {
      const d0 = next[1] - v;
      if (Math.abs(d0) > 1e-6) {
        const pctLike = suf === '%' || suf === '% more';
        const txt = pctLike ? `${Math.round(d0 * 100) >= 0 ? '+' : ''}${Math.round(d0 * 100)}%` : suf === '×' ? `+${d0.toFixed(2)}` : `${d0 > 0 ? '+' : ''}${Math.abs(d0) >= 100 ? f(d0) : Number.isInteger(d0) ? d0 : +d0.toFixed(1)}`;
        delta = h('i', { class: d0 > 0 === !/heal|wound heals|grave wound in/i.test(label) ? 'up' : 'down' }, txt);
      }
    }
    return h('div', { class: 'dv-tile' }, h('small', {}, label), h('b', {}, show(next ? next[1] : v)), delta);
  };
  // what the room would be at another level (worked out on the hold as if it were built)
  function infoAt(id, lv) {
    const L0 = meta.rooms[id];
    try { meta.rooms[id] = lv; return roomInfo(id, D.rates(meta)); } catch (e) { console.warn('room info', e); return null; } finally { meta.rooms[id] = L0; D.rates(meta); }
  }
  // ----- coming back: one number, what came in, a few lines of news -----
  const unsaid = (s0) => String(s0).replace(/\s*(By pick and hammer!|The Deep provides\.|The Deep demands its due\.)/g, '');
  // One saying heads the return and sums it up: was it mostly good or bad? Never both, never twice.
  // Bad: somebody fell (old age is not a defeat), more raids got through than were held, or a quarter of the haul was stolen.
  function wentBadly(p) {
    const fell = (p.peril || []).some((e) => e.dead && e.cause !== 'old age') || p.raids.some((q) => (q.dead || []).length);
    const lost = p.raids.filter((q) => !q.win), stolen = lost.reduce((a, q) => a + (q.lost || 0), 0);
    return fell || lost.length > p.raids.length - lost.length || stolen > 0 && stolen >= p.gold / 4;
  }
  function showAway() {
    const p = meta.pending;
    if (!p) return;
    const total = h('b', {}, `${f(p.gold)} gold`);
    if (!calmMotion() && p.gold >= 1) {
      const t0 = performance.now(), full = p.gold; let k = 0;
      const step = () => { const q = Math.min(1, (performance.now() - t0) / 1000); total.textContent = `${f(full * (1 - (1 - q) ** 3))} gold`; if (++k % 5 === 0 && q < 1) feel.snd.count(q); if (q < 1 && total.isConnected) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    const chip = (c, n, name) => h('span', { class: 'dv-got' }, swatch(c), h('b', {}, f(n)), h('small', {}, name));
    const got = [...p.bars.map((b, i) => (b >= 1 ? chip(D.LAYERS[i].color, b, D.LAYERS[i].metal) : null)), ...(p.stone || []).map((v, k) => (v >= 1 ? chip(D.STONES[k].color, v, D.STONES[k].name.replace('Gold-veined marble', 'Gold-vein')) : null)), p.gems >= 1 ? h('span', { class: 'dv-got' }, '💎 ', h('b', {}, f(p.gems)), h('small', {}, 'Gems')) : null].filter(Boolean);
    // the news that matters most comes first; four lines at most, the rest is in the full list
    const news = [], say = (ic, t, w, bad) => news.push({ ic, t, w, bad }), names = (a) => (a.length > 2 ? `${a[0]} and ${a.length - 1} others` : a.join(' and '));
    const won = p.raids.filter((q) => q.win), lost = p.raids.filter((q) => !q.win), per = p.peril || [];
    const dead = [...per.filter((e) => e.dead).map((e) => e.name), ...p.raids.flatMap((q) => q.dead || [])], hurt = [...per.filter((e) => e.name && !e.dead && !e.old && !e.heir && !e.mark && !e.repelled && !e.banished && e.event !== 'horror').map((e) => e.name), ...p.raids.flatMap((q) => q.hurt || [])];
    if (dead.length) say('✝', `${names(dead)} died`, 0, true);
    if (lost.length) say('🛡', `${lost.length} raid${lost.length > 1 ? 's' : ''} got through: ${f(lost.reduce((a, q) => a + q.lost, 0))} gold stolen`, 1, true);
    { const ways = digNews.filter((n) => n.layer != null); if (ways.length) say('⛏', `The way${ways.length > 1 ? 's' : ''} to ${D.layer(ways[0].layer).name}${ways.length > 1 ? ` and ${ways.length - 1} more layer${ways.length > 2 ? 's' : ''}` : ''} ${ways.length > 1 ? 'are' : 'is'} ready to break open`, 1); }
    for (const n of digNews) if (n.rune) say('ᚱ', `${D.RUNE[n.rune].name} is finished`, 3);
    for (const a of (p.artifacts || [])) { const art = meta.artifacts.find((q) => q.id === a); if (art) say('✨', `A legendary ${art.item.toLowerCase()}: ${art.name}`, 1); }
    for (const id of p.relics) say('✦', `Relic found: ${D.RELICS.find((q) => q.id === id).name}`, 2);
    for (const e of per) if (e.banished || e.repelled || e.event) say('⚠', unsaid(perilText(e)), 2, !e.banished && !e.repelled);
    for (const e of (p.built || [])) say('🏗', unsaid(buildText(e)), 2);
    if (p.tales) { const n = (p.tales.returned || []).length; if (n) say('🧭', n > 1 ? `${n} parties came home` : `${names(p.tales.returned[0].names)} came home`, 3); }
    if (hurt.length) say('🩹', `${names([...new Set(hurt)])} wounded, resting`, 3, true);
    if (won.length) say('🛡', `${won.length} raid${won.length > 1 ? 's' : ''} driven off`, 4);
    { const cg = (p.caravans || []).filter((c) => c.sold); if (cg.length) say('🐴', `Caravans paid ${f(cg.reduce((a, c) => a + c.gold, 0))} gold`, 4); }
    if (p.migrants >= 1) say('🚶', `${f(p.migrants)} migrant${p.migrants >= 2 ? 's' : ''} joined`, 5);
    if (p.levels.length) say('⭐', `${p.levels.length} hero${p.levels.length > 1 ? 'es' : ''} levelled up`, 6);
    news.sort((a, b) => a.w - b.w);
    const full = fullReturn(p), wait = D.pendingEvents(meta).length;
    let done = false;
    const take = () => {
      if (done) return; done = true;
      const g0 = D.collect(meta); digNews = digNews.filter((n) => n.layer != null); meta.stepped = []; // told in the list
      save(); refresh();
      if (g0) { floats.push({ x: W / 2, y: scroller.scrollTop + VH * 0.4, text: `+${f(g0.gold)}`, col: '#ffd34d', t: 0 }); shake = 6; haptic(30); feel.coins(feel.tapAt(), resBar.firstChild, 16); }
    };
    const bad = wentBadly(p);
    const close = sheet(null, h('div', { class: 'dv-back' },
      h('p', { class: 'dv-motto' + (bad ? ' loss' : '') }, bad ? D.SAYING_LOSS : 'By pick and hammer!'),
      h('p', { class: 'hint' }, p.away > p.secs + 60 ? `Mined and sold in ${D.fmtDur(p.secs)} of ${D.fmtDur(p.away)}${p.horn ? ', with the war horn' : ''}: then the storerooms were full` : `Mined and sold in ${D.fmtDur(p.away)}${p.horn ? ', with the war horn' : ''}`), h('div', { class: 'big-result' }, total),
      news.length ? h('ul', { class: 'dv-news' }, ...news.slice(0, 4).map((n) => h('li', { class: n.bad ? 'bad' : '' }, h('span', {}, n.ic), n.t))) : null,
      got.length ? h('div', { class: 'dv-gots' }, ...got) : null,
      h('details', { class: 'dv-fold' }, h('summary', {}, `Everything that happened${news.length > 4 ? ` (${news.length - 4} more)` : ''}`), h('div', { class: 'dv-ledger' }, ...full)),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-primary dv-take', style: { '--c': 'var(--dwarf)' }, onclick: () => { take(); close(); showNews(); } }, 'Collect')),
      wait ? h('p', { class: 'hint' }, `${wait} matter${wait > 1 ? 's wait' : ' waits'} for your word, under the flag.`) : null), { onClose: () => { collectBtn.hidden = !meta.pending; } });
  }
  // the whole list, as it was
  function fullReturn(p) {
    const line = (a, b) => h('div', { class: 'dv-ledger-line' }, h('span', {}, a), h('b', {}, b)), out = [];
    for (const q of p.raids) { out.push(line(`${q.great ? 'A great host: ' : ''}${q.foe}`, q.win ? 'driven off' : `−${f(q.lost)} gold`)); for (const n of (q.dead || [])) out.push(line(`${n} fell in battle`, '✝')); for (const n of (q.hurt || [])) out.push(line(`${n} wounded in battle`, 'resting')); if (q.captured) out.push(line('Captives taken', `${q.captured}`)); }
    for (const e of (p.peril || [])) out.push(line(unsaid(perilText(e)), e.dead ? '✝' : ''));
    for (const e of (p.built || [])) out.push(line(unsaid(buildText(e)), '🏗'));
    for (const id of p.relics) { const q = D.RELICS.find((z) => z.id === id); out.push(line(`Relic: ${q.name}`, D.RELIC_TEXT[q.stat](q.v))); }
    for (const a of (p.artifacts || [])) { const q = meta.artifacts.find((z) => z.id === a); if (q) out.push(line(`${q.name}, a ${q.item.toLowerCase()} by ${q.maker}`, D.ART_TEXT[q.stat](q.v))); }
    if (p.migrants > 0) out.push(line('Migrants joined the companies', f(p.migrants)));
    for (const [id, n] of Object.entries(p.crafted || {})) if (n > 0) out.push(line(`Crafted: ${D.GOOD[id].name.toLowerCase()}`, f(n)));
    if (p.masterworks) out.push(line('Of them masterworks', f(p.masterworks)));
    for (const c of (p.caravans || [])) out.push(line(`Caravan: ${D.PEOPLE[c.pid].short}${c.joined ? ` · ${c.joined} joined the clan` : ''}`, c.sold ? `${f(c.sold)} goods, +${f(c.gold)}${c.gems ? ` · ${c.gems} gems` : ''}` : 'bought nothing'));
    { const b = (p.books || []).reduce((a, q) => a + q, 0); if (b > 0) out.push(line('Books written', f(b))); }
    if (p.tales) { for (const a of p.tales.auto || []) out.push(line(a.title, 'decided without you')); for (const q of p.tales.returned || []) out.push(line(`${q.names.join(', ')}: ${q.name}`, RESULT_WORD[q.result] || 'a hard road')); for (const q of p.tales.ravens || []) out.push(line(`Your raven to ${q.name}`, q.ok ? 'found them' : 'did not come back')); }
    for (const e of p.trinkets || []) out.push(line(`💍 ${D.trinketName(e.trinket)}${e.name ? ` for ${e.name}` : ''}`, 'finished'));
    for (const q of meta.stepped || []) out.push(line(`🌱 ${q.name} stepped up for ${q.of}`, `level ${q.level}`));
    for (const q of p.levels) out.push(line(q.name, `level ${q.level}`));
    for (const n of digNews) out.push(n.rune ? line('Rune finished', D.RUNE[n.rune].name) : n.layer != null ? line(`The wall before ${D.layer(n.layer).name}`, '⛏') : line('The diggers struck something', '💎'));
    return out.length ? out : [h('p', { class: 'hint' }, 'A quiet time. Nothing else happened.')];
  }
  function showNews() {
    digNews = digNews.filter((q) => q.layer == null || q.layer < meta.depth);
    if (!digNews.length || veil) return;
    const n = digNews.shift();
    if (n.rune) toast(`${D.RUNE[n.rune].name} is finished!`, 2600);
    else if (!n.layer && n.layer !== 0) n.finds.forEach((x, k) => setTimeout(() => toast(`💎 ${x.text}`, 3600), k * 3800));
    else if (!page && !document.querySelector('.sheet')) { veil = { layer: n.layer, news: n, crack: 0, busy: false }; lookAt(n.layer); renderVein(); }
    else { feel.snd.boom(); newLayerSheet(n); }
    refresh();
    if (n.layer == null) showNews(); // small news first, then the way into a new layer
  }
  async function breakThrough() {
    if (!veil || veil.busy) return;
    const v = veil, i = v.layer, wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), at = () => layerTop(i) + LAYER_H * U / 2;
    v.busy = true; renderVein(); lookAt(i);
    for (let k = 1; k <= 3; k++) { v.crack = k; shake = 4 + k * 3; feel.snd.crack(); haptic(30); feel.sparks(W * (0.2 + k * 0.17), at(), ['#8a7765', '#6b5a4e'], 12); await wait(calmMotion() ? 150 : 330); if (destroyed) return; }
    veil = null; feel.snd.boom(); haptic([60, 40, 120]); shake = 16; if (!calmMotion()) flash = 0.9;
    for (let k = 0; k < 5; k++) feel.sparks(W * (0.1 + k * 0.2), at(), [D.layer(i).color, '#8a7765', '#fff2a8'], 16, 1.6);
    await wait(900); if (!destroyed) { newLayerSheet(v.news); showNews(); }
  }
  function newLayerSheet(n) {
    meta.walls = (meta.walls || []).filter((w) => w.layer !== n.layer); save();
    const close = sheet(`Broke through into ${D.layer(n.layer).name}!`, h('div', {},
      n.layer >= D.DEEP_FOES ? null : h('p', { class: 'dv-motto' }, 'By pick and hammer!'),
      h('p', { class: 'hint' }, `${D.layer(n.layer).metal} veins glitter in the dark. A new shaft is open.`),
      n.layer >= D.DEEP_FOES ? h('p', { class: 'dv-motto dark' }, D.SAYING_STIR) : null,
      n.layer >= D.DEEP_FOES ? h('p', { class: 'hint' }, `${D.layer(n.layer).foes.join(', ')} prowl these depths. Look to your Guardhouse.`) : null,
      n.relic ? h('div', { class: 'big-result' }, 'Relic found', h('b', {}, n.relic.name), D.RELIC_TEXT[n.relic.stat](n.relic.v)) : null,
      ...(n.finds || []).map((x) => h('p', { class: 'hint' }, `💎 ${x.text}`)),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, onclick: () => close() }, 'Onward'))));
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
              const c3 = sheet(`A new hold beneath ${m.name}`, founderForm({ askHold: true, holdNot: Object.values(meta.holdNames || {}), intro: 'Name the new hold and choose its founder. Their specialty shapes this hold; your old founders stay on as veterans of the clan.', confirm: 'Set out', onDone: (f0) => {
                c3(); D.foundHold(meta, m.id, f0); veinCache.clear(); vein = null; nextVeinAt = performance.now() + D.veinGap(meta, true) * 1000; digNews = []; if (building) setBuild(false); closeAll(); save(); fit(); refresh(); scroller.scrollTop = Math.round(UP * U); toast(`By pick and hammer! ${meta.founder.name} founds ${D.holdName(meta)} beneath ${m.name}.`, 3000);
              } }));
            } }, 'Choose a founder'))));
      } }, h('b', {}, m.name), h('small', {}, m.desc)))));
  }

  // ----- horn -----
  function doHorn() {
    if (!D.hornReady(meta)) { toast(`The horn can sound again in ${D.fmtDur((meta.horn.readyAt - D.now()) / 1000)}`); return; }
    const haul = D.soundHorn(meta);
    if (!haul) return;
    shake = 8; haptic(40); feel.snd.horn();
    floats.push({ x: W / 2, y: scroller.scrollTop + VH * 0.35, text: '2×', col: '#ffd34d', t: 0 });
    toast(`By pick and hammer! The war horn sounds: twice the gold, bars, stone and gems for ${D.fmtDur(haul.secs)}${haul.hurried ? `, and the builders gain ${D.fmtDur(haul.hurried)}` : ''}.`, 3000);
    save(); refresh();
  }

  // ----- live loop -----
  function refresh() {
    if ((meta.banishNews || []).length && !document.querySelector('.sheet')) showBanish();
    renderRes(); renderHorn(); renderBody();
    spacer.style.height = Math.max(0, totalH() + UP * U + SCENE_PAD - VH) + 'px';
  }
  let lastTick = performance.now(), saveT = 0, bodyT = 0;
  const iv = setInterval(() => {
    if (document.hidden || destroyed) return;
    const t = performance.now();
    const dt = Math.min(5, (t - lastTick) / 1000); lastTick = t;
    const tr = D.tick(meta, dt);
    for (const e of (tr.peril || [])) toast(perilText(e), 3400);
    for (const e of (tr.built || [])) { toast(buildText(e), 3200); feel.snd.double(); haptic(30); fit(); }
    for (const e of (tr.trinkets || [])) { toast(`💍 ${e.name ? `${e.name}’s` : 'A'} ${D.trinketName(e.trinket).toLowerCase()} is finished: ${D.trinketText(e.trinket)}.`, 3600); haptic(20); }
    if (tr.tales) {
      for (const ev of tr.tales.events) { const v = D.eventView(meta, ev); if (v) { toast(`📜 ${v.title}`, 3000); haptic(15); } }
      for (const a of tr.tales.auto) toast(`📜 ${a.title}: decided without you.`, 3000);
      for (const rp of tr.tales.returned) { toast(rp.result === 'lost' ? `🕯 ${rp.names.join(', ')} never came home. The clan counts them lost.` : `🧭 ${rp.names.join(', ')} ${rp.names.length > 1 ? 'are' : 'is'} back from ${rp.name.charAt(0).toLowerCase() + rp.name.slice(1)}.`, 3600); haptic(30); }
      for (const rv of tr.tales.ravens || []) toast(rv.ok ? `🐦 Your raven found ${rv.name.charAt(0).toLowerCase() + rv.name.slice(1)}. They are coming home.` : '🐦 Your raven did not come back.', 3600);
    }
    meta.lastSeen = D.now();
    for (const x of D.digFinds(meta)) { toast(`💎 ${x.text}`, 4200); haptic(20); refresh(); }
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
      foes.push({ layer: li, t: 0, win: res.win, kind, col, name: res.foe });
      setTimeout(() => toast((res.win ? `${res.great ? 'A great host of ' : ''}${res.foe} attacked and were driven off! +${f(res.gold)} gold${res.captured ? ' and a captive' : ''}` : `${D.SAYING_LOSS} ${res.great ? 'A great host of ' : ''}${res.foe} broke through and stole ${f(res.lost)} gold.`) + (res.dead.length ? ` ${res.dead.join(', ')} fell.` : res.hurt.length ? ` ${res.hurt.join(', ')} wounded.` : ''), 3600), 2200);
    }
    for (const cv of D.caravansDue(meta)) {
      arriving = { pid: cv.pid, t: 0 };
      toast(cv.sold ? `A caravan of ${D.PEOPLE[cv.pid].short.toLowerCase()} bought ${f(cv.sold)} goods for ${f(cv.gold)} gold${cv.gems ? ` and ${cv.gems} gems` : ''}!` : `A caravan of ${D.PEOPLE[cv.pid].short.toLowerCase()} found nothing it wanted.`, 3200);
    }
    if (!vein && performance.now() > nextVeinAt) { vein = { layer: Math.floor(Math.random() * shutFrom()), x: 0.2 + Math.random() * 0.6, t: 0, n: 0 }; if (!page) feel.snd.vein(); nextVeinAt = performance.now() + D.veinGap(meta) * 1000; }
    const guild0 = meta.guildTut, doneSteps = D.advanceTutorial(meta);
    if (!guild0 && meta.guildTut === 'on') { tutMin = false; store.set('dv:tutMin', false); } // the new guide opens, even if the first one was tucked away
    if (doneSteps.length) { haptic(20); const last = doneSteps[doneSteps.length - 1]; toast(`✓ ${last.title}${last.reward ? ` · ${meta.motherHold} sends ${D.rewardText(last.reward)}` : ''}`, 2600); save(); renderBody(); renderRes(); }
    renderRes(); renderHorn(); renderVein();
    if ((bodyT += dt) >= 2) { bodyT = 0; if (!document.querySelector('.dv-body select:focus')) renderBody(); }
    if ((saveT += dt) >= 5) { saveT = 0; save(); }
    if (!meta.pending) { flushStepped(); honorNews(HN.honorTick(meta)); } // while the haul waits, the return tells it
  }, 500);
  const onVis = () => {
    if (document.hidden) { save(); keepPlace(); return; }
    lastTick = performance.now();
    catchUp();
    if (meta.pending) showAway(); // (the news follows once the haul is collected)
    else showNews();
    refresh();
  };
  document.addEventListener('visibilitychange', onVis);

  // ----- start -----
  drawTabs(); refresh();
  if (fresh && meta.founder && meta.holdNo === 1 && meta.tut === 0) {
    meta.welcomed = true; save();
    sheet('Welcome to Deepdelve', h('div', {},
      h('p', { class: 'dv-motto' }, 'By pick and hammer!'),
      h('p', { class: 'hint' }, `${meta.founder.name} has struck the first copper vein beneath Greyhorn. The guide at the bottom of the screen will show you what to build first. The hold keeps working while you’re away.`),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', style: { '--c': 'var(--dwarf)' }, onclick: () => document.querySelector('.scrim')?.click() }, 'Begin'))));
  } else {
    if (!meta.welcomed) { meta.welcomed = true; save(); }
    if (meta.pending) showAway();
    else showNews();
  }

  return () => {
    destroyed = true; keepPlace(); clearTimeout(liftHush); feel.destroy(); save(); planNotify(); offFlush();
    cancelAnimationFrame(raf); clearInterval(iv); ro.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('popstate', onPop);
    document.body.classList.remove('dv-fs');
  };
}
