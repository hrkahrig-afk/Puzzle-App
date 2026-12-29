// Simulates Deepdelve pacing for a player who is active at first, then checks in once or twice a day.
// Usage: node tools/delve-sim.mjs [days] [perDay]
import * as D from '../js/delve-engine.js';
if (process.env.ECON) Object.assign(D.ECON, JSON.parse(process.env.ECON));
const DAYS = +(process.argv[2] || 60), PER_DAY = +(process.argv[3] || 2);
let t = 8 * 3600 * 1000;
D.setClock(() => t);
let seed = +(process.env.SEED || 7); const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const meta = D.newMeta(rand, { name: 'Sim Founder', gender: 'm', look: 'iron', skill: 'miner' });
meta.tut = null;
const start = t;
const fmt = (ms) => { const s = ms / 1000; return s < 3600 ? `${(s / 60).toFixed(0)} min` : s < 86400 * 2 ? `${(s / 3600).toFixed(1)} h` : `${(s / 86400).toFixed(1)} days`; };
const firsts = {};
const chk = (k, ok) => { if (ok && firsts[k] == null) firsts[k] = t - start; };
function track() {
  for (const [n, name] of [[2, 'Granite Halls'], [3, 'Gem Caverns'], [4, 'Silver Deep'], [5, 'Starsilver Seams'], [6, 'Magma Halls'], [7, 'Sunken Ruins'], [8, 'Crystal Abyss'], [9, 'The Hollow Below']]) chk(`layer: ${name}`, meta.depth >= n);
  for (const g of [1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9]) chk(`gold earned: ${D.fmtShort(g)}`, meta.stats.goldEarned >= g);
  const pop = D.population(meta);
  for (const n of [10, 25, 50, 100, 250, 500, 1000]) chk(`population: ${n}`, pop >= n);
  const lv = Object.entries(meta.rooms).filter(([id]) => !D.ROOM[id].grand).map(([, L]) => L);
  for (const n of [10, 25, 40, 50]) chk(`a room at level ${n}`, Math.max(...lv) >= n);
  for (const n of [10, 25, 40]) chk(`half the rooms at level ${n}`, lv.filter((L) => L >= n).length >= lv.length / 2);
  for (let k = 1; k <= 5; k++) { chk(`Gatehouse stage ${k}`, meta.rooms.gatehouse >= k); chk(`Great Hall stage ${k}`, meta.rooms.greathall >= k); }
  chk('first company', Object.keys(meta.companies).length > 0);
  for (const id of ['infirmary', 'tomb', 'library', 'museum']) chk(`${D.ROOM[id].name} built`, meta.rooms[id] >= 1);
  chk('first hero wounded', meta.dwarves.some((d) => (d.deeds || {}).wounds) || (meta.fallen || []).length > 0);
  chk('first hero fallen', (meta.fallen || []).length > 0);
  for (const n of [3, 10]) chk(`${n} heroes fallen`, (meta.fallen || []).length >= n);
  chk('first masterwork', (meta.stats.masterworks || 0) > 0);
  chk('first legendary artifact', meta.artifacts.length > 0);
}
const daily = []; let lastSnap = null; let lastFallen = 0;
function snapshot(label) {
  const r = D.rates(meta);
  const cur = { t, gold: meta.stats.goldEarned, bars: meta.bars.reduce((a, b) => a + b, 0) + spentBars, stone: meta.stone.slice().map((v, k) => v + spentStone[k]), goods: Object.values(meta.stock).reduce((a, s) => a + s.n, 0) + soldGoods };
  const dd = lastSnap ? Math.max(1, (t - lastSnap.t) / 86400e3) : 1;
  const pd = (k) => D.fmtShort((cur[k] - lastSnap[k]) / dd);
  if (lastSnap) daily.push(`${label}: heroes ${meta.dwarves.length} (next ${D.fmtShort(D.recruitCost(meta))}) · pop ${r.pop}/${r.beds} · food ${r.foodSupply.toFixed(0)}/${r.foodNeed} ale ${r.aleSupply.toFixed(0)}/${r.aleNeed} (farm ${meta.rooms.farm}, brew ${meta.rooms.brewery}, farmers ${(meta.companies.farmer || { workers: 0 }).workers}, brewers ${(meta.companies.brewer || { workers: 0 }).workers}) · gold/day ${pd('gold')} (mine ${D.fmtShort(r.gold * 86400)}) · miners ${r.miners.toFixed(0)} idle ${r.idleMiners.toFixed(0)} · gm ${r.goldMult.toFixed(1)} mm ${r.mineMult.toFixed(1)} · bars/day ${pd('bars')} · stone/day ${cur.stone.map((v, k) => D.fmtShort((v - lastSnap.stone[k]) / dd)).join('/')} · stock ${meta.stone.map((v) => D.fmtShort(v)).join('/')} · fallen ${(meta.fallen || []).length - lastFallen} · depth ${meta.depth} · morale ${r.morale.toFixed(2)} · masterworks ${meta.stats.masterworks || 0} · artifacts ${meta.artifacts.length} · books ${meta.books.reduce((a, b) => a + b, 0)} · gems ${Math.floor(meta.gems)}`);
  lastSnap = cur; lastFallen = (meta.fallen || []).length;
}
let spentBars = 0; const spentStone = [0, 0, 0, 0, 0]; let soldGoods = 0;
const ROLE_ORDER = ['miner', 'farmer', 'smith', 'guard', 'skald'];
function buyLoop(horizonH) {
  for (let guard = 0; guard < 4000; guard++) {
    const r = D.rates(meta);
    const barsBefore = meta.bars.reduce((a, b) => a + b, 0), stoneBefore = meta.stone.slice();
    const record = () => { spentBars += Math.max(0, barsBefore - meta.bars.reduce((a, b) => a + b, 0)); meta.stone.forEach((v, k) => { spentStone[k] += Math.max(0, stoneBefore[k] - v); }); };
    if (!meta.dig) { const cd = D.canDig(meta); if (cd.ok) { D.startDig(meta); record(); continue; } }
    const dc = !meta.dig ? D.digCost(meta.depth) : null;
    const saving = dc && dc.gold > meta.gold && dc.gold < meta.gold + r.gold * Math.max(horizonH * 2, meta.depth >= 8 ? 400 : meta.depth >= 5 ? 168 : 72) * 3600 && dc.need.every(([m, n]) => meta.bars[m] >= n * 0.6);
    const budget = saving ? Math.max(0, meta.gold - dc.gold) : meta.gold;
    const opts = [];
    const gph = r.gold * 3600;
    // what the hold earns an hour from its mines and its benches; a purchase is judged by how much it adds
    const keep0 = D.keepBars(meta);
    const worth = (rr = D.rates(meta)) => rr.gold * 3600 + D.craftGoldH(meta, rr, keep0);
    const w0 = worth(r);
    const gainOf = (mut, undo) => { mut(); const g = worth() - w0; undo(); return g; };
    for (let i = 0; i < meta.depth; i++) {
      const c = D.shaftCost(i, meta.shafts[i]), sb = D.shaftBars(i, meta.shafts[i]);
      if (meta.bars[sb.metal] < sb.bars || (dc && dc.need.some(([m, n]) => m === sb.metal && meta.bars[m] - sb.bars < n))) continue;
      const gain = gainOf(() => { meta.shafts[i]++; }, () => { meta.shafts[i]--; });
      if (gain > 0) opts.push({ k: 'shaft', i, c, roi: gain / c });
    }
    for (const room of D.ROOMS) {
      const cu = D.canUpgradeRoom(meta, room.id);
      if (!cu.ok) continue;
      // keep the bars the next dig needs (a sensible player saves for the dig)
      if (dc && cu.bc && dc.need.some(([m, n]) => m === cu.bc.metal && meta.bars[m] - cu.bc.bars < n) && !['smelter'].includes(room.id)) continue;
      const L = meta.rooms[room.id];
      let roi = 0;
      const need = (frac) => (frac < 0.98 ? 1e9 : 0);
      switch (room.id) {
        case 'smelter': roi = dc && dc.need.some(([m, n]) => meta.bars[m] < n) ? 1e9 : gph * 0.004 / cu.gold; break;
        case 'brewery': roi = need(r.aleFrac); break;
        case 'farm': roi = need(r.foodFrac) || (L < 3 ? 1e9 : 0); break;
        case 'storeroom': roi = D.capHours(meta) < Math.min(24, horizonH * 1.1) ? 1e9 : 0; break;
        case 'halls': roi = (Object.keys(meta.companies).length && r.hands >= r.bunks - 1) || (meta.dwarves.length >= r.heroBeds && meta.dwarves.length < D.MAX_HEROES) ? 1e9 : 0; break;
        case 'guard': roi = D.raidOdds(r.defense, r.threat) < 0.88 ? 1e9 : 0; break;
        case 'infirmary': roi = process.env.NOBONUS ? 0 : L < Math.min(12, 1 + meta.depth * 1.5) ? gph * 0.02 / cu.gold + (L < 2 ? 1e9 : 0) : 0; break;
        case 'tomb': roi = D.unburied(meta) > 0 || L < 1 ? 1e9 : 0; break;
        case 'forge': case 'tavern': case 'workshop': case 'depot': case 'gatehouse': case 'greathall': {
          if (cu.secs && room.id !== 'greathall' && room.id !== 'gatehouse' && L === 0) { roi = 1e9; break; }
          roi = Math.max(0, gainOf(() => { meta.rooms[room.id]++; }, () => { meta.rooms[room.id]--; })) / cu.gold;
          if (room.id === 'gatehouse') roi += gph * 0.02 / cu.gold;
          break;
        }
        case 'guildhall': roi = L < 1 ? 1e9 : gph * 0.04 / cu.gold; break;
        case 'jail': roi = L < 3 ? gph * 0.02 / cu.gold : 0; break;
        case 'library': case 'runehall': roi = L < 1 ? 1e9 : gph * 0.01 / cu.gold; break;
        case 'museum': roi = L < 1 ? 1e9 : gph * 0.01 / cu.gold; break;
      }
      if (roi > 0) opts.push({ k: 'room', id: room.id, c: cu.gold, roi });
    }
    // heroes first, then companies
    if (D.heroRoom(meta)) { const c = D.recruitCost(meta); if (c <= meta.gold * 0.6 || (c <= meta.gold && c < gph * 24)) opts.push({ k: 'hire', c, roi: 1e8 }); }
    if (meta.rooms.guildhall && Object.keys(meta.companies).length < D.maxCompanies(meta)) { const c = D.charterCost(meta); if (c <= meta.gold * 0.7) opts.push({ k: 'charter', c, roi: 2e8 }); }
    const ok = opts.filter((o) => o.c <= budget || (o.k === 'hire' && o.c <= meta.gold * 0.7) || (o.roi >= 1e8 && o.c <= meta.gold * 0.7 && !saving)).sort((a, b) => b.roi - a.roi);
    if (!ok.length) break;
    const o = ok[0];
    if (o.k === 'shaft') D.upgradeShaft(meta, o.i, 1);
    else if (o.k === 'room') D.upgradeRoom(meta, o.id);
    else if (o.k === 'hire') {
      const counts = {}; for (const d of meta.dwarves) counts[d.role] = (counts[d.role] || 0) + 1;
      const want = meta.rooms.jail && !counts.guard && meta.depth >= 3 ? 'guard' : (r.foodFrac < 0.95 || r.aleFrac < 0.95) && !meta.companies.farmer && (counts.farmer || 0) < 4 ? 'farmer' : (counts.miner || 0) < 3 ? 'miner' : !counts.smith ? 'smith' : r.defense < r.threat ? 'guard' : meta.rooms.workshop && (counts.smith || 0) < 2 ? 'smith' : meta.rooms.tavern >= 2 && !counts.skald ? 'skald' : 'miner';
      D.hire(meta, want, rand);
    } else if (o.k === 'charter') {
      const role = ROLE_ORDER.find((x) => !meta.companies[x]);
      const master = meta.dwarves.filter((d) => d.role === role).sort((a, b) => b.xp - a.xp)[0] || meta.dwarves[0];
      D.charter(meta, role, master.id);
    }
    record();
  }
  // spare gold on workers (keep a reserve), perks, runes
  for (const role of Object.keys(meta.companies)) { const c = meta.companies[role]; for (let rk = 0; rk <= D.rankOf(c.workers); rk++) if (c.perks[rk] == null) D.choosePerk(meta, role, rk, 0); }
  const spare = meta.gold * 0.3;
  let spent = 0;
  for (let k = 0; k < 200 && spent < spare; k++) {
    const r = D.rates(meta);
    let role = (r.foodFrac < 0.97 || r.aleFrac < 0.97) && meta.companies.farmer ? 'farmer' : null;
    if (!role) {
      const base = D.rates(meta), w0 = base.gold * 3600 + D.craftGoldH(meta, base);
      let best = 0;
      for (const id of Object.keys(meta.companies)) { const c = meta.companies[id]; c.workers += 5; const rr = D.rates(meta); const g = rr.gold * 3600 + D.craftGoldH(meta, rr) - w0 + (id === 'guard' && D.raidOdds(rr.defense, rr.threat) < 0.9 ? 1e6 : 0); c.workers -= 5; if (g > best) { best = g; role = id; } }
    }
    if (!role) break;
    const cost = D.workerCost(meta);
    if (spent + cost > spare) break;
    if (!D.recruitBulk(meta, role, 1)) break;
    spent += cost;
  }
  // prisoners: ask for a little (safe), then execute when spirits could use it
  for (const p of D.prisoners(meta)) { if (!p.asked) D.interrogate(meta, p.id, D.interroChance(meta, 1) > 0.6 ? 1 : 0, rand); }
  for (const p of D.prisoners(meta)) if (p.asked && D.buffSum(meta, 'cheer') < 0.12) D.execute(meta, p.id);
  // armor for the most seasoned heroes, when cheap next to income
  if (!process.env.NOBONUS) for (const d of meta.dwarves.slice().sort((a, b) => b.xp - a.xp).slice(0, 8)) { const c = D.armorCost(meta, d); if (c && c.gold < meta.gold * 0.1 && meta.bars[c.metal] > c.bars * 3) D.buyArmor(meta, d.id); }
  // trinkets for the best heroes without one, when cheap next to the treasury
  if (!process.env.NOBONUS && !process.env.NOTRINKETS && meta.rooms.workshop) {
    const d = meta.dwarves.filter((x) => !x.trinket && !x.away).sort((a, b) => b.xp - a.xp)[0];
    const c = D.trinketCost(meta);
    if (d && c.gold < meta.gold * 0.15 && meta.bars[c.bars.m] > c.bars.n * 4 && meta.gems > c.gems * 3 && D.canCommission(meta, d).ok) D.commissionTrinket(meta, d.id, d.role === 'guard' ? 'torc' : TL.sent > 3 ? 'compass' : 'whetstone');
  }
  if (!meta.rune && meta.depth >= 3 && meta.rooms.runehall) {
    const ids = D.RUNES.map((x) => x.id).filter((id) => { const c = D.runeCost(meta, id); return c && c.gems <= meta.gems && c.gold <= meta.gold * 0.3; }).sort((a, b) => D.runeLv(meta, a) - D.runeLv(meta, b));
    if (ids.length) D.startRune(meta, ids[0]);
  }
}
// events and expeditions: the sim player picks what looks best, and sends parties when the odds are good
if (process.env.NOTALES) D.setTalesOn(false);
const TL = { answered: 0, worth: 0, sent: 0, win: 0, part: 0, fail: 0, lost: 0, dead: 0 };
function tales() {
  for (const ev of D.pendingEvents(meta).slice()) {
    const v = D.eventView(meta, ev);
    const best = v.choices.filter((c) => c.ok).map((c) => [c.k, D.choiceWorth(meta, ev, c.k)]).sort((a, b) => b[1] - a[1])[0];
    if (best) { const g0 = meta.stats.goldEarned; D.answerEvent(meta, ev.uid, best[0], rand); TL.answered++; TL.worth += best[1]; SRC.events = (SRC.events || 0) + meta.stats.goldEarned - g0; }
  }
  const ex = D.expedOf(meta);
  for (const L of ex.leads.slice()) {
    if (ex.parties.length >= D.maxParties(meta)) break;
    const home = meta.dwarves.filter(D.atHome);
    if (home.length < 3) break;
    const K = D.leadView(meta, L);
    const pick = home.slice().sort((a, b) => (K.roles.includes(b.role) ? 1 : 0) - (K.roles.includes(a.role) ? 1 : 0) || b.xp - a.xp).slice(0, Math.min(L.size, Math.floor(home.length / 2)));
    const o = D.expedOdds(meta, L, pick.map((d) => d.id), 1);
    if (o.win >= 0.55 && o.death < 0.08) { const p = D.sendParty(meta, L.uid, pick.map((d) => d.id), 1, rand); if (p) { TL.sent++; TL[p.result]++; } }
  }
}
const SRC = {};
const src = (k, f) => { const g0 = meta.stats.goldEarned; const v = f(); SRC[k] = (SRC[k] || 0) + meta.stats.goldEarned - g0; return v; };
// AIM=1: before leaving, save for the big room whose materials can be there soonest ("Save for this")
function aimBig() {
  if (meta.aim) return;
  let best = null, bw = Infinity;
  for (const id of ['forge', 'tavern', 'workshop', 'depot', 'greathall']) { const a = D.setAim(meta, 'room', id); if (a && a.after > 0 && a.after < bw) { bw = a.after; best = id; } }
  if (best) D.setAim(meta, 'room', best); else D.clearAim(meta);
}
function session(horizonH) {
  src('away', () => D.away(meta, (t - meta.lastSeen) / 1000, rand));
  src('collect', () => D.collect(meta));
  src('finds', () => D.digFinds(meta, rand));
  for (;;) { const r = D.checkDig(meta, rand); if (!r) break; }
  D.checkRune(meta);
  const before = Object.values(meta.stock).reduce((a, s) => a + s.n, 0);
  src('caravans', () => D.caravansDue(meta, rand));
  soldGoods += Math.max(0, before - Object.values(meta.stock).reduce((a, s) => a + s.n, 0));
  if (D.hornReady(meta)) src('horn', () => D.soundHorn(meta));
  // ACTIVE: minutes of play per check-in, tapping every rich vein that shows (one every 4 to 7 minutes)
  if (process.env.ACTIVE) { const n = Math.round(+process.env.ACTIVE * 60 / 330); for (let k = 0; k < n; k++) src('veins', () => D.tapVein(meta, rand)); }
  src('tales', () => tales());
  track(); src('buy', () => buyLoop(horizonH)); D.restaffAll(meta); track();
  if (process.env.DBG && t - start < 12 * 86400e3) { const r = D.rates(meta); console.log(fmt(t - start), "depth", meta.depth, "dig", !!meta.dig, "gold", meta.gold.toFixed(0), "bars", meta.bars.slice(0, 4).map((b) => b.toFixed(0)).join("/"), "need", JSON.stringify(D.digCost(meta.depth).need), D.digCost(meta.depth).gold, "barsH", r.barsH.toFixed(1), "smelter", meta.rooms.smelter, "gph", (r.gold * 3600).toFixed(0), "pop", r.pop, "shafts", meta.shafts.join(",")); }
  if (process.env.AIM) aimBig();
  meta.lastSeen = t;
}
// first hour: active, acting every 20 s
for (let k = 0; k < 180; k++) { D.tick(meta, 20, rand); t += 20000; meta.lastSeen = t; for (;;) { const r = D.checkDig(meta, rand); if (!r) break; } if (D.hornReady(meta) && k > 6) D.soundHorn(meta); track(); buyLoop(0.5); track(); if (process.env.DBG && k % 15 === 14) { const r = D.rates(meta); console.log(fmt(t - start), "depth", meta.depth, "dig", !!meta.dig, "gold", meta.gold.toFixed(0), "bars", meta.bars.slice(0, 3).map((b) => b.toFixed(1)).join("/"), "barsH", r.barsH.toFixed(1), "oreH", r.oreH.map((o) => o.toFixed(0)).join(","), "rooms", JSON.stringify(meta.rooms), "pop", r.pop, "shafts", meta.shafts.join(",")); } }
snapshot('start');
// rest of day 1: every 4 hours until 22:00
for (const hr of [13, 17, 21]) { t = start + (hr - 8) * 3600 * 1000; session(4); }
const hours = PER_DAY === 1 ? [20] : [8, 20];
for (let day = 2; day <= DAYS; day++) {
  for (const hr of hours) { t = start + ((day - 1) * 24 + hr - 8) * 3600 * 1000; session(PER_DAY === 1 ? 24 : 12); }
  if (process.env.DUMP && [14, 30, 60, 120, 200, 365].includes(day)) (await import('fs')).writeFileSync(`${process.env.DUMP}_d${day}.json`, JSON.stringify({ t, meta }));
  if ([2, 7, 14, 30, 60, 90, 120, 150, 180, 270, 365, 540, 730, 1095].includes(day) || day === DAYS) snapshot(`day ${day}`); if (process.env.H && day % 5 === 0) console.log(day, meta.dwarves.length, meta.stats.hired, meta.stats.kin, D.fmtShort(meta.stats.goldEarned), D.fmtShort(D.recruitCost(meta)));
}
console.log(Object.entries(firsts).sort((a, b) => a[1] - b[1]).map(([k, v]) => `${fmt(v).padStart(10)}  ${k}`).join('\n'));
console.log('\n' + daily.join('\n'));
const R = D.rates(meta);
console.log("tales", JSON.stringify(TL), "events/day", (TL.answered / DAYS).toFixed(2), "avg worth h", (TL.worth / Math.max(1, TL.answered)).toFixed(2));
console.log("sources", JSON.stringify(Object.fromEntries(Object.entries(SRC).map(([k, v]) => [k, D.fmtShort(v)]))));
console.log("sales", JSON.stringify(Object.fromEntries(Object.entries(meta.stats.sales || {}).map(([k, v]) => [k, D.fmtShort(v)]))));
console.log("trinkets", meta.dwarves.filter((d) => d.trinket).length, "of", meta.dwarves.length, "chest", (meta.chest || []).length, (meta.dwarves.filter((d) => d.trinket).map((d) => d.trinket.q)).join(''));
console.log("peril: fallen", (meta.fallen || []).length, "wounds", meta.dwarves.reduce((a, d) => a + ((d.deeds || {}).wounds || 0), 0) + (meta.fallen || []).reduce((a, f) => a + (f.deeds.wounds || 0) + 1, 0), "raids won/lost", meta.stats.raidsWon, meta.stats.raidsLost, "breakouts", meta.stats.breakouts || 0, "executions", meta.stats.executions || 0);
if (process.env.DEATHS) { const by = {}; for (const f of (meta.fallen || [])) { const k = /old age/.test(f.cause) ? "old age" : /collapse/.test(f.cause) ? "collapse" : /fever/.test(f.cause) ? "fever" : /from the deep/.test(f.cause) ? "horror" : /raid|fighting/.test(f.cause) ? "raid" : /brawl/.test(f.cause) ? "brawl" : /prison/.test(f.cause) ? "prison" : "work"; by[k] = (by[k] || 0) + 1; } console.log("deaths by cause", JSON.stringify(by)); }
for (const f of (meta.fallen || []).slice(0, 12)) { const e = D.epitaph(f); console.log(`  ✝ ${e.title}: ${e.summary} ${[...(e.company ? [e.company.text] : []), ...e.lines].join('; ')}`); }
for (const x of (meta.horrors || [])) console.log(`  ☠ ${x.name} (${x.form}): seen ${x.seen}, took ${x.taken.length}, driven off ${x.repelled}${x.banished ? `, BANISHED by ${x.banished.by}` : ""}`);
{ const all = [...meta.dwarves.flatMap((d) => d.marks || [])]; const cnt = {}; for (const mk of all) cnt[mk.id] = (cnt[mk.id] || 0) + 1; console.log("marks on living heroes", JSON.stringify(cnt), "hold", JSON.stringify(D.holdMarkEffects(meta)), "work effects", meta.dwarves.map((d) => D.markEffects(meta, d).work.toFixed(2)).join(",")); }
console.log("heroes", meta.dwarves.length, JSON.stringify(meta.dwarves.reduce((a, d) => (a[d.role] = (a[d.role] || 0) + 1, a), {})), "levels", meta.dwarves.map(D.dwarfLevel).join(","));
console.log(`\nend: pop ${R.pop}, companies ${Object.entries(meta.companies).map(([k, c]) => k + ':' + c.workers).join(' ')}, rooms ${JSON.stringify(meta.rooms)}, shafts ${meta.shafts.join(',')}`);
