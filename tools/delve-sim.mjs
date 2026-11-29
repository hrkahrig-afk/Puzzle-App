// Simulates Deepdelve pacing for a player who is active at first, then checks in less often.
// Usage: node tools/delve-sim.mjs [days] [perDay] [prestige 0/1]
import * as D from '../js/delve-engine.js';
const DAYS = +(process.argv[2] || 30), PER_DAY = +(process.argv[3] || 2), PRESTIGE = process.argv[4] === '1';
let t = 8 * 3600 * 1000; // start 8am
D.setClock(() => t);
let seed = 7; const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const meta = D.newMeta(rand);
const marks = [];
const fmt = (ms) => { const s = ms / 1000; return s < 3600 ? `${(s / 60).toFixed(1)}m` : s < 86400 * 2 ? `${(s / 3600).toFixed(1)}h` : `${(s / 86400).toFixed(1)}d`; };
const start = t;
let actions = 0;
function buyLoop(horizon) {
  let n = 0;
  for (let guard = 0; guard < 3000; guard++) {
    const r = D.rates(meta);
    // dig first
    if (!meta.dig) {
      const cd = D.canDig(meta);
      if (cd.ok) { D.startDig(meta); n++; continue; }
    }
    const dc = !meta.dig ? D.digCost(meta.depth) : null;
    const saving = dc && dc.gold > meta.gold && dc.gold < meta.gold + r.gold * horizon * 1.5;
    const budget = saving ? Math.max(0, meta.gold - dc.gold) + meta.gold * 0.05 : meta.gold;
    const opts = [];
    // shafts
    for (let i = 0; i < meta.depth; i++) {
      const c = D.shaftCost(i, meta.shafts[i]);
      const gain = D.SHAFT_ORE * r.mineMult * r.morale * D.renownMult(meta) * D.layerValue(i) * r.goldMult;
      opts.push({ k: 'shaft', i, c, roi: gain / c });
    }
    for (const room of D.ROOMS) {
      const cu = D.canUpgradeRoom(meta, room.id);
      if (!cu.gold) continue;
      if (cu.bc && meta.bars[cu.bc.metal] < cu.bc.bars) continue;
      if (cu.bc && cu.bc.metal >= meta.depth) continue;
      let roi = 0;
      const L = meta.rooms[room.id];
      if (room.id === 'forge') roi = r.gold * 0.12 / (1 + 0.12 * L) / cu.gold;
      if (room.id === 'smelter') { const need = dc ? Math.max(0, dc.bars - meta.bars[dc.metal]) : 0; roi = (need > 0 || r.share < 0.08) ? 1 : 0; }
      if (room.id === 'brewery') roi = r.morale < 1.249 ? 1 : 0;
      if (room.id === 'storeroom') roi = D.capHours(meta) * 3600 < horizon * 1.1 ? 1 : 0.0;
      if (room.id === 'halls') roi = meta.dwarves.length >= D.maxDwarves(meta) && cu.gold < meta.gold * 0.4 ? 1 : 0;
      if (room.id === 'guard') roi = r.defense < r.threat * 1.4 ? 1 : 0;
      if (room.id === 'runehall') roi = meta.rooms.runehall < 1 ? 1 : 0;
      if (!process.env.OLD) {
        if (room.id === 'farm') roi = meta.rooms.farm < 12 ? r.gold * 0.06 / cu.gold : 0;
        if (room.id === 'tavern') roi = r.tavernBonus < 0.45 ? r.gold * 0.05 / cu.gold : 0;
        if (room.id === 'workshop' || room.id === 'depot') roi = r.gold * 0.06 / cu.gold;
        if (room.id === 'jail') roi = meta.rooms.jail < 4 ? 1 : 0;
        if (room.id === 'library' || room.id === 'museum') roi = r.gold * 0.03 / cu.gold;
        if (room.id === 'gatehouse' || room.id === 'greathall') roi = r.gold * 0.05 / cu.gold;
      } else if (['tavern', 'workshop', 'depot', 'jail', 'library', 'museum', 'gatehouse', 'greathall'].includes(room.id)) roi = 0;
      if (roi > 0) opts.push({ k: 'room', id: room.id, c: cu.gold, roi: roi === 1 ? 1e9 : roi });
    }
    if (meta.dwarves.length < D.maxDwarves(meta)) {
      const c = D.recruitCost(meta);
      if (c < meta.gold * 0.5) opts.push({ k: 'hire', c, roi: 1e9 });
    }
    const ok = opts.filter((o) => o.c <= budget || (o.roi >= 1e9 && o.c <= meta.gold * 0.5 && !saving)).sort((a, b) => b.roi - a.roi);
    if (!ok.length) break;
    const o = ok[0];
    if (o.k === 'shaft') D.upgradeShaft(meta, o.i, 1);
    else if (o.k === 'room') D.upgradeRoom(meta, o.id);
    else if (o.k === 'hire') {
      const counts = {}; for (const d of meta.dwarves) counts[d.role] = (counts[d.role] || 0) + 1;
      const n = meta.dwarves.length;
      const want = r.aleFrac < 1 ? 'brewer' : (counts.miner || 0) < 3 ? 'miner' : r.defense < r.threat ? 'guard' : meta.depth >= 3 && !(counts.prospector) ? 'prospector'
        : !process.env.OLD && meta.rooms.workshop && (counts.artisan || 0) < n / 6 ? 'artisan' : !process.env.OLD && meta.rooms.tavern && (counts.musician || 0) < 2 ? 'musician'
        : !process.env.OLD && meta.rooms.library && (counts.scribe || 0) < 2 ? 'scribe' : !process.env.OLD && meta.rooms.depot && !(counts.poet) ? 'poet' : !process.env.OLD && meta.rooms.farm && (counts.farmer || 0) < 2 ? 'farmer'
        : (counts.smith || 0) < (counts.miner || 0) / 2 ? 'smith' : 'miner';
      D.hire(meta, want, rand);
    }
    n++;
  }
  if (!meta.rune && meta.depth >= 3) {
    const ids = D.RUNES.map((x) => x.id).filter((id) => { const c = D.runeCost(meta, id); return c && c.gems <= meta.gems && c.gold <= meta.gold; })
      .sort((a, b) => D.runeLv(meta, a) - D.runeLv(meta, b));
    if (ids.length) { D.startRune(meta, ids[0]); n++; }
  }
  return n;
}
const firsts = {};
function track() {
  const el = t - start;
  const chk = (k, ok) => { if (ok && firsts[k] == null) firsts[k] = el; };
  chk('Granite Halls (iron) opened', meta.depth >= 2); chk('Gem Caverns opened', meta.depth >= 3); chk('Silver Deep opened', meta.depth >= 4);
  chk('Gatehouse stage 3', meta.rooms.gatehouse >= 3); chk('Great Hall stage 3', meta.rooms.greathall >= 3);
  chk('1 million gold earned', meta.stats.goldEarned >= 1e6); chk('1 billion gold earned', meta.stats.goldEarned >= 1e9);
  chk('1 million gold on hand', meta.gold >= 1e6); chk('1 billion gold on hand', meta.gold >= 1e9);
}
function session(horizon) {
  const away = (t - meta.lastSeen) / 1000;
  D.away(meta, away, rand);
  D.collect(meta);
  for (;;) { const r = D.checkDig(meta, rand); if (!r) break; marks.push(`layer ${r.layer + 1} ${D.layer(r.layer).name} at ${fmt(t - start)}`); }
  D.checkRune(meta);
  D.caravansDue(meta, rand);
  if (D.hornReady(meta)) D.soundHorn(meta);
  track();
  const n = buyLoop(horizon);
  actions += n;
  track();
  meta.lastSeen = t;
  return n;
}
// phase 1: active 20 minutes, act every 10 s
const log = [];
const snap = (label) => { const r = D.rates(meta); log.push(`${label}: depth ${meta.depth} shafts ${meta.shafts.join(',')} rooms ${Object.values(meta.rooms).join(',')} dwarves ${meta.dwarves.length} gold/s ${D.fmtShort(r.gold)} gold ${D.fmtShort(meta.gold)} morale ${r.morale.toFixed(2)} def/threat ${D.fmtShort(r.defense)}/${D.fmtShort(r.threat)} dig ${meta.dig ? fmt(meta.dig.endAt - t) + ' left' : '-'} renown ${meta.renown}`); };
for (let k = 0; k < 120; k++) { D.tick(meta, 10); t += 10000; meta.lastSeen = t; track(); for (;;) { const r = D.checkDig(meta, rand); if (!r) break; marks.push(`layer ${r.layer + 1} ${D.layer(r.layer).name} at ${fmt(t - start)}`); } if (D.hornReady(meta) && k > 3) D.soundHorn(meta); actions += buyLoop(10); }
snap('20 min');
for (let k = 0; k < 12; k++) { t += 300000; session(300); }
snap('80 min');
// rest of day 1: every 3 h until 22:00
for (let hr = 12; hr <= 22; hr += 3) { t = start + (hr - 8) * 3600 * 1000; session(3 * 3600); }
snap('day 1');
const hours = PER_DAY === 1 ? [20] : PER_DAY === 2 ? [8, 20] : [8, 13, 18, 22];
let lastPrestige = 0;
for (let day = 2; day <= DAYS; day++) {
  for (const hr of hours) {
    t = start + ((day - 1) * 24 + hr - 8) * 3600 * 1000;
    const horizon = PER_DAY === 1 ? 86400 : 12 * 3600;
    session(horizon);
    if (PRESTIGE && meta.depth >= D.PRESTIGE_DEPTH && !meta.dig) {
      const next = D.digTime(meta, meta.depth);
      const gain = D.renownGain(meta);
      if (next > 4 * 86400 && gain >= Math.max(5, meta.renown * 0.5)) { D.foundHold(meta, D.MOUNTAINS[meta.holdNo % D.MOUNTAINS.length].id); marks.push(`NEW HOLD #${meta.holdNo} at ${fmt(t - start)} renown ${meta.renown}`); }
    }
  }
  if ([2, 3, 7, 14, 30, 60, 90, 180, 365, 730].includes(day) || day === DAYS) snap(`day ${day}`);
}
console.log(marks.join('\n'));
if (process.env.FIRSTS) console.log(Object.entries(firsts).map(([k, v]) => `${k}: ${fmt(v)}`).join('\n'));
console.log(log.join('\n'));
console.log('artifacts', meta.artifacts.length, 'books', meta.books.join('/'), 'favor', JSON.stringify(meta.favor), 'trades', meta.stats.trades, 'masterworks', meta.stats.masterworks, 'prisoners', D.prisonerCount(meta), 'morale', D.rates(meta).morale.toFixed(2));
console.log('relics', meta.relics.length, 'runes', JSON.stringify(meta.runes), 'gems', Math.floor(meta.gems), 'raids won/lost', meta.stats.raidsWon, meta.stats.raidsLost, 'dwarf lv', meta.dwarves.map(D.dwarfLevel).join(','));
