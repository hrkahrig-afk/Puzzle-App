// Checks "Save for this" and the shaft doubles on copies of simulated holds. One line when all is well.
// Usage: node tools/delve-aim-test.mjs <save.json> [more saves]
import fs from 'fs';
import * as D from '../js/delve-engine.js';
const bad = []; let n = 0, better = 0; const gains = [];
const ok = (c, t) => { n++; if (!c) bad.push(t); };
for (const file of process.argv.slice(2)) {
  const raw = JSON.parse(fs.readFileSync(file)), src = raw.meta || raw; let t = raw.t || src.lastSeen; D.setClock(() => t);
  const load = () => D.migrate(JSON.parse(JSON.stringify(src))), name = file.split(/[\\/]/).pop();
  const old = JSON.parse(JSON.stringify(src)); delete old.aim;
  ok(D.migrate(old).aim === null, `${name}: an old save gets no aim`);
  const targets = [...D.ROOMS.map((r) => ['room', r.id]), ...src.shafts.map((L, i) => ['shaft', i])];
  for (const [k, id] of targets) {
    const m = load(); m.gold = 0; m.bars = m.bars.map(() => 0); m.stone = m.stone.map(() => 0); m.nextRaid = t + 1e15; m.tales = m.tales || undefined;
    m.minePrio = [0, 3]; m.handsAt = [2]; if (m.dwarves[0]) m.dwarves[0].shaft = 0;
    const crews = JSON.stringify([m.minePrio, m.handsAt, m.dwarves.map((d) => d.shaft)]), r0 = D.rates(m), tag = `${name} ${k} ${id}`;
    const a = D.setAim(m, k, id);
    if (!a) { ok(m.aim == null, `${tag}: refused but set`); continue; }
    const r1 = D.rates(m);
    ok(Math.abs(r1.gold - r0.gold) < 1e-9 * r0.gold + 1e-12, `${tag}: gold changed`);
    ok(a.after <= a.before + 1e-9 && a.after >= 0, `${tag}: slower with it, ${a.before} to ${a.after}`);
    ok([...r1.bars, ...r1.stone, r1.gold].every((v) => Number.isFinite(v) && v >= 0), `${tag}: odd rates`);
    ok(Math.abs(r1.place.crew.reduce((x, y) => x + y, 0) + r1.place.idle - r0.place.crew.reduce((x, y) => x + y, 0) - r0.place.idle) < 1e-6, `${tag}: miners lost or invented`);
    if (a.steer) { better++; if (Number.isFinite(a.before)) gains.push(a.before / Math.max(0.01, a.after)); }
    // everything in store: the miners go home, and buying it ends the saving
    const c = D.aimCost(m); m.gold = c.gold; if (c.bars) m.bars[c.bars[0]] = c.bars[1]; if (c.stone) m.stone[c.stone[0]] = c.stone[1];
    ok(D.aimShaft(m) === null && D.aimProgress(m) === 1, `${tag}: still steering when all is there`);
    ok(JSON.stringify(D.rates(m).place.crew) === JSON.stringify(r0.place.crew), `${tag}: miners not back in place`);
    ok(JSON.stringify([m.minePrio, m.handsAt, m.dwarves.map((d) => d.shaft)]) === crews, `${tag}: crew settings changed`);
    const c2 = k === 'room' ? D.canUpgradeRoom(m, id) : { ok: true };
    if (c2.ok) { const did = k === 'room' ? D.upgradeRoom(m, id) : D.upgradeShaft(m, id, 1); ok(!!did && m.aim === null, `${tag}: not cleared after buying`); }
    // a short time away brings in about what the forecast says, without touching the store on the way
    const w = load(); w.gold = 0; w.bars = w.bars.map(() => 0); w.stone = w.stone.map(() => 0); w.nextRaid = t + 1e15;
    if (D.setAim(w, k, id)) { const sum = () => JSON.stringify(w.stone); const s0 = sum(); D.away(w, 3 * 3600, () => 0.5); ok(sum() === s0, `${tag}: stone in store changed while away`); ok([...w.pending.bars, ...w.pending.stone].every((v) => Number.isFinite(v) && v >= 0), `${tag}: odd haul`); }
  }
  // gold was the bottleneck when the goal was set, then came in: the miners must be willing to help after all
  { const q = load(); q.gold = 0; q.bars = q.bars.map(() => 0); q.stone = q.stone.map(() => 0); for (const i of q.shafts.keys()) { if (!D.setAim(q, 'shaft', i)) continue; q.gold = 1e12; D.reviewAim(q); const a = D.aimWait(q, true), b = D.aimWait(q, false); ok(q.aim.steer === a < b - 0.02, `${name}: shaft ${i} not looked at again`); q.gold = 0; } }
  // a layer dug is kept behind its wall, also through saving and loading, and a new hold starts without one
  { const q = load(); q.dig = { layer: q.depth, startAt: 0, endAt: 1 }; const n = D.checkDig(q), back = D.migrate(JSON.parse(JSON.stringify(q))); ok(n && back.walls.length === 1 && back.walls[0].layer === q.depth - 1, `${name}: wall not kept`); if (q.depth >= D.PRESTIGE_DEPTH) { D.foundHold(q, D.MOUNTAINS[0].id); ok(q.walls.length === 0, `${name}: wall followed to a new hold`); } const old = load(); delete old.walls; ok(Array.isArray(D.migrate(old).walls), `${name}: old save without walls`); }
  // a dig the miners are focused on is dropped only when they are needed for the goal
  { const q = load(); q.dig = null; q.bars = q.bars.map(() => 0); if (D.focusDig(q)) for (const id of ['halls', 'smelter', 'forge']) { const w = JSON.parse(JSON.stringify(q)), a = D.setAim(w, 'room', id); if (a) ok(!!w.digFocus === !a.steer && (a.steer || w.smeltFocus === q.smeltFocus), `${name}: dig focus and ${id}`); } }
  // no level ever gives less than the one before
  const m = load(); let was = 0;
  for (let L = 1; L <= 32; L++) { m.shafts[0] = L; const g = D.rates(m).oreH[0]; ok(g >= was - 1e-9, `${name}: shaft level ${L} digs less`); was = g; }
}
gains.sort((a, b) => a - b);
if (bad.length) { console.log(`${bad.length} of ${n} checks failed`); for (const b of bad.slice(0, 15)) console.log(' ', b); process.exit(1); }
console.log(`all ${n} checks pass; miners moved for ${better} goals, median ${gains.length ? gains[gains.length >> 1].toFixed(1) : '?'} times faster`);
