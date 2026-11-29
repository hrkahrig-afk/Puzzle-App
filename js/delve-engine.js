// Deepdelve: a dwarf hold idle game. Pure logic, no DOM, so it can be simulated.
// All rates are per second. Gold is the main currency; bars of each metal gate digs and room levels.

let clock = () => Date.now();
export const setClock = (fn) => { clock = fn; };
export const now = () => clock();

// ---------- Layers ----------
export const LAYERS = [
  { id: 'topsoil', name: 'Topsoil',          metal: 'Copper',     color: '#d9823b', rock: ['#7a5536', '#5c3f27'], foes: ['Goblin raiders', 'Kobold thieves', 'Cave spiders'] },
  { id: 'granite', name: 'Granite Halls',    metal: 'Iron',       color: '#b8c4d6', rock: ['#5f6672', '#454b56'], foes: ['Goblin raiders', 'Kobold thieves', 'Cave spiders'] },
  { id: 'gems',    name: 'Gem Caverns',      metal: 'Gemstone',   color: '#ff5fa8', rock: ['#4a3a63', '#352a4a'], foes: ['Cave trolls', 'Deep crawlers', 'Tunnel worms'] },
  { id: 'silver',  name: 'Silver Deep',      metal: 'Silver',     color: '#e8f0ff', rock: ['#3d4a63', '#2c364a'], foes: ['Cave trolls', 'Deep crawlers', 'Tunnel worms'] },
  { id: 'star',    name: 'Starsilver Seams', metal: 'Starsilver', color: '#8fe3ff', rock: ['#243a5c', '#192a45'], foes: ['Magma drakes', 'Ember wraiths', 'Ash ghouls'] },
  { id: 'magma',   name: 'Magma Halls',      metal: 'Emberite',   color: '#ff6a2b', rock: ['#5c2020', '#3f1414'], foes: ['Magma drakes', 'Ember wraiths', 'Ash ghouls'] },
  { id: 'ruins',   name: 'Sunken Ruins',     metal: 'Runestone',  color: '#7dffc4', rock: ['#1f4a45', '#153532'], foes: ['Stone horrors', 'Drowned dead', 'Crystal stalkers'] },
  { id: 'abyss',   name: 'Crystal Abyss',    metal: 'Voidglass',  color: '#c69bff', rock: ['#2a1a4a', '#1c1033'], foes: ['Stone horrors', 'Drowned dead', 'Crystal stalkers'] },
  { id: 'hollow',  name: 'The Hollow Below', metal: 'Deepheart',  color: '#ffd23f', rock: ['#1a1414', '#0f0b0b'], foes: ['Hollow Ones', 'The Nameless Deep', 'Elder wyrms'] },
];
export const NAMED_LAYERS = LAYERS.length;
// beyond the named layers the Endless Deep goes on forever
export function layer(i) {
  if (i < NAMED_LAYERS) return LAYERS[i];
  const k = i - NAMED_LAYERS + 1;
  const base = LAYERS[NAMED_LAYERS - 1];
  return { ...base, id: 'deep' + k, name: `Endless Deep ${k}`, metal: 'Deepheart', foes: base.foes };
}
export const metalOf = (i) => Math.min(i, NAMED_LAYERS - 1); // bars index (endless layers share Deepheart)
export const VALUE_GROWTH = 13;
export const layerValue = (i) => Math.pow(VALUE_GROWTH, i);
// time to dig open layer i (seconds)
const DIG_TIMES = [0, 40, 240, 900, 7200, 30 * 3600, 5 * 86400, 14 * 86400, 40 * 86400];
export function digTimeBase(i) {
  if (i < DIG_TIMES.length) return DIG_TIMES[i];
  return 40 * 86400 * Math.pow(1.3, i - DIG_TIMES.length + 1);
}
const DIG_GOLD = [0, 150, 3000, 5e4, 1.5e6, 4e7, 8e8, 1.5e10, 3e11];
export function digCost(i) {
  // roughly several hours of the hold's income at the time, more for deeper layers
  const k = i < DIG_GOLD.length ? DIG_GOLD[i] : DIG_GOLD[DIG_GOLD.length - 1] * Math.pow(12, i - DIG_GOLD.length + 1);
  const gold = Math.round(k * layerValue(i - 1));
  const bars = Math.round(12 * Math.pow(2.1, i - 1));
  return { gold, bars, metal: metalOf(i - 1) };
}

// ---------- Shafts ----------
export const SHAFT_ORE = 0.4;      // ore per second per level
export const SHAFT_G = 1.22;
export const shaftCost = (i, L) => Math.ceil(5 * layerValue(i) * Math.pow(1.7, i) * Math.pow(SHAFT_G, L));
export const milestone = (L) => Math.pow(2, Math.floor(L / 25));
export const ORE_PER_BAR = 6;

// ---------- Rooms ----------
// Room levels 10+ also need bars: levels 10-19 copper, 20-29 iron, and so on.
export const ROOMS = [
  { id: 'smelter',   name: 'Smelter',     c0: 30,  g: 1.42, desc: 'Turns ore into bars', unlock: 0 },
  { id: 'brewery',   name: 'Brewery',     c0: 40,  g: 1.4,  desc: 'Ale keeps the clan’s spirits up', unlock: 0 },
  { id: 'storeroom', name: 'Storerooms',  c0: 60,  g: 1.38, desc: 'How long the hold keeps working while you’re away', unlock: 0, start: 1 },
  { id: 'halls',     name: 'Halls',       c0: 80,  g: 1.9,  desc: 'Beds for more dwarves', unlock: 0, start: 1 },
  { id: 'forge',     name: 'Forge',       c0: 400, g: 1.45, desc: 'Crafts ore into fine goods: more gold', unlock: 1 },
  { id: 'guard',     name: 'Guardhouse',  c0: 300, g: 1.42, desc: 'Defends the hold from raids', unlock: 1 },
  { id: 'runehall',  name: 'Rune Hall',   c0: 5e4, g: 1.6,  desc: 'Carves runes of power; faster rune carving', unlock: 2 },
];
export const ROOM = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
export const roomCost = (id, L) => Math.ceil(ROOM[id].c0 * Math.pow(ROOM[id].g, L));
export function roomBarCost(L) {
  // the level being bought is L + 1
  const tierIdx = Math.floor((L + 1) / 10) - 1;
  if (tierIdx < 0) return null;
  return { metal: Math.min(tierIdx, NAMED_LAYERS - 1), bars: Math.round(6 * Math.pow(1.6, (L + 1) % 10) * Math.pow(1.5, tierIdx)) };
}
export const capHours = (meta) => 1 + 0.5 * (meta.rooms.storeroom - 1) + 1 * runeLv(meta, 'endure') + relicSum(meta, 'cap');

// ---------- Dwarves ----------
export const ROLES = [
  { id: 'miner',      name: 'Miner',      desc: 'More ore from every shaft' },
  { id: 'smith',      name: 'Smith',      desc: 'Faster smelting, finer goods' },
  { id: 'brewer',     name: 'Brewer',     desc: 'More ale for the clan' },
  { id: 'guard',      name: 'Guard',      desc: 'Stronger defense against raids' },
  { id: 'prospector', name: 'Prospector', desc: 'Finds gems and lost relics' },
];
export const TRAITS = {
  stout:    { name: 'Stout',     desc: '+15% at their work' },
  tireless: { name: 'Tireless',  desc: 'Gains experience 50% faster' },
  lucky:    { name: 'Lucky',     desc: 'Twice the gems and relic finds' },
  grumpy:   { name: 'Grumpy',    desc: '−10% at work, but +30% when spirits are high' },
  brave:    { name: 'Brave',     desc: '+50% as a guard' },
  keen:     { name: 'Keen-eyed', desc: 'Finds gems whatever their job' },
  thirsty:  { name: 'Thirsty',   desc: '+20% at work, drinks twice the ale' },
  greybeard: { name: 'Greybeard', desc: 'Joined with years of experience' },
};
const TRAIT_IDS = Object.keys(TRAITS);
const NAME_A = ['Bor', 'Dur', 'Thra', 'Gor', 'Har', 'Brom', 'Dag', 'Kar', 'Mor', 'Nar', 'Rag', 'Tor', 'Ul', 'Vor', 'Grim', 'Hal', 'Ost', 'Bru', 'Fal', 'Hed', 'Ket', 'Lof', 'Run', 'Sig', 'Ylf', 'Bek', 'Dra', 'Gun', 'Hro', 'Kol', 'Ma', 'Ne', 'Os', 'Thy', 'Ast', 'Bryn', 'Ing', 'Ved'];
const NAME_B = ['in', 'ak', 'um', 'rik', 'dun', 'li', 'gar', 'nar', 'rim', 'ok', 'bek', 'grim', 'dal', 'ri', 'vin', 'dra', 'hild', 'run', 'git', 'mund', 'ra', 'unn', 'vor', 'kel'];
const EPITHETS = ['Stonefist', 'Ironbrow', 'Deepbeard', 'Coppervein', 'Ashhand', 'Gravelgut', 'Ambereye', 'Hammerfall', 'Flintbeard', 'Oakenhelm', 'Goldgrip', 'Cinderbeard', 'Rockjaw', 'Anvilborn', 'Tunnelwise', 'Ironsong', 'Mossbeard', 'Lanternkeeper', 'Brightaxe', 'Stoutheart', 'Granitehand', 'Emberbrow', 'Silverthread', 'Boulderback'];
// names from the classic stories we don't reuse
const AVOID = new Set(['thorin', 'balin', 'dwalin', 'fili', 'kili', 'oin', 'gloin', 'gimli', 'durin', 'dain', 'thrain', 'thror', 'bombur', 'bofur', 'bifur', 'nori', 'dori', 'ori', 'narvi', 'telchar', 'borin', 'frerin', 'nain', 'farin', 'fundin', 'gror']);
export const BEARDS = ['#c0392b', '#e67e22', '#f1c40f', '#8e5a2b', '#3b2a1e', '#bdc3c7', '#ecf0f1', '#5d4037', '#a0522d'];
export const HOODS = ['#2e86de', '#27ae60', '#c0392b', '#8e44ad', '#d35400', '#16a085', '#f39c12', '#34495e'];
export function makeDwarf(meta, rand = Math.random, role = 'miner') {
  let name = '';
  for (let k = 0; k < 20; k++) {
    name = NAME_A[Math.floor(rand() * NAME_A.length)] + NAME_B[Math.floor(rand() * NAME_B.length)];
    if (!AVOID.has(name.toLowerCase()) && !meta.dwarves.some((d) => d.name.startsWith(name + ' '))) break;
  }
  const trait = TRAIT_IDS[Math.floor(rand() * TRAIT_IDS.length)];
  return {
    id: meta.nextDwarf++, name: `${name} ${EPITHETS[Math.floor(rand() * EPITHETS.length)]}`,
    role, trait, xp: trait === 'greybeard' ? xpFor(5) : 0,
    beard: BEARDS[Math.floor(rand() * BEARDS.length)], hood: HOODS[Math.floor(rand() * HOODS.length)],
    joined: now(),
  };
}
export const xpFor = (L) => Math.round(60 * (Math.pow(1.38, L) - 1) / 0.38); // minutes of work to reach level L
export function dwarfLevel(d) { let L = 0; while (xpFor(L + 1) <= d.xp) L++; return L; }
export const recruitCost = (meta) => Math.ceil(40 * Math.pow(3.4, Math.max(0, meta.dwarves.length - 1)));
export const maxDwarves = (meta) => 1 + meta.rooms.halls;
function dwarfPower(meta, d, morale) {
  const t = d.trait;
  let p = 1 + 0.08 * dwarfLevel(d);
  if (t === 'stout') p *= 1.15;
  if (t === 'thirsty') p *= 1.2;
  if (t === 'grumpy') p *= morale >= 1.15 ? 1.3 : 0.9;
  if (t === 'brave' && d.role === 'guard') p *= 1.5;
  return p;
}

// ---------- Runes (long research, kept forever) ----------
export const RUNES = [
  { id: 'delve',   name: 'Rune of Delving',   desc: '×1.12 ore from every shaft', c0: 20,  g: 1.6, t0: 1800,   tg: 1.6 },
  { id: 'smelt',   name: 'Rune of the Furnace', desc: '×1.15 smelting',          c0: 20,  g: 1.6, t0: 1800,   tg: 1.6 },
  { id: 'trade',   name: 'Rune of Commerce',  desc: '×1.1 gold from goods',       c0: 32,  g: 1.6, t0: 3600,  tg: 1.6 },
  { id: 'endure',  name: 'Rune of Endurance', desc: '+1 h storeroom time',        c0: 40, g: 1.6, t0: 7200,  tg: 1.6, max: 24 },
  { id: 'ward',    name: 'Rune of Warding',   desc: '×1.2 defense',               c0: 24,  g: 1.6, t0: 2400,  tg: 1.6 },
  { id: 'kin',     name: 'Rune of Kinship',   desc: '×1.1 dwarf experience',      c0: 48, g: 1.6, t0: 7200,  tg: 1.6 },
  { id: 'haste',   name: 'Rune of Tunneling', desc: '−4% dig time',               c0: 60, g: 1.6,  t0: 7200,  tg: 1.6, max: 15 },
  { id: 'horn',    name: 'Rune of the Horn',  desc: '−20 min horn recharge, +10% horn haul', c0: 40, g: 1.6, t0: 4800, tg: 1.6, max: 12 },
];
export const RUNE = Object.fromEntries(RUNES.map((r) => [r.id, r]));
export const runeLv = (meta, id) => meta.runes[id] || 0;
export function runeCost(meta, id) {
  const r = RUNE[id], L = runeLv(meta, id);
  if (r.max != null && L >= r.max) return null;
  return { gems: Math.ceil(r.c0 * Math.pow(r.g, L)), gold: Math.ceil(2e4 * Math.pow(10, L)) };
}
export const runeTime = (meta, id) => Math.round(RUNE[id].t0 * Math.pow(RUNE[id].tg, runeLv(meta, id)) / (1 + 0.1 * meta.rooms.runehall));

// ---------- Relics (found while digging and prospecting, kept forever) ----------
export const RELICS = [
  ['Rusted Lantern', 'gold', 0.05], ['Copper Torc', 'ore', 0.05], ['Miner’s Charm', 'cap', 1],
  ['Iron Helm of Old', 'def', 0.15], ['Anvil Fragment', 'smelt', 0.1], ['Chipped Tankard', 'ale', 0.15],
  ['Heart of Garnet', 'gems', 0.2], ['Prism Lens', 'gold', 0.08], ['Crystal Pick', 'ore', 0.08],
  ['Silver Horn', 'horn', 0.15], ['Moonlit Mirror', 'xp', 0.1], ['Engraved Ingot', 'smelt', 0.12],
  ['Starsilver Circlet', 'gold', 0.1], ['Skyfall Shard', 'ore', 0.1], ['Map of the Seams', 'dig', 0.05],
  ['Emberforged Axe', 'def', 0.25], ['Salamander Scale', 'smelt', 0.15], ['Ashen Crown', 'gold', 0.12],
  ['Drowned Bell', 'cap', 2], ['Rune-carved Door', 'xp', 0.15], ['Ancestor’s Hammer', 'ore', 0.12],
  ['Voidglass Eye', 'gems', 0.3], ['Shard of Silence', 'def', 0.3], ['Echoing Chisel', 'dig', 0.08],
  ['Deepheart Ember', 'gold', 0.15], ['First King’s Seal', 'ore', 0.15], ['Song of the Stone', 'xp', 0.2],
].map(([name, stat, v], k) => ({ id: 'r' + k, name, stat, v, layer: Math.floor(k / 3) }));
export const relicSum = (meta, stat) => RELICS.reduce((a, r) => a + (meta.relics.includes(r.id) && r.stat === stat ? r.v : 0), 0);
export const RELIC_TEXT = { gold: (v) => `+${Math.round(v * 100)}% gold`, ore: (v) => `+${Math.round(v * 100)}% ore`, cap: (v) => `+${v} h storeroom time`, def: (v) => `+${Math.round(v * 100)}% defense`, smelt: (v) => `+${Math.round(v * 100)}% smelting`, ale: (v) => `+${Math.round(v * 100)}% ale`, gems: (v) => `+${Math.round(v * 100)}% gems`, horn: (v) => `+${Math.round(v * 100)}% horn haul`, xp: (v) => `+${Math.round(v * 100)}% dwarf experience`, dig: (v) => `−${Math.round(v * 100)}% dig time` };

// ---------- Mountains (a new hold on each) ----------
export const MOUNTAINS = [
  { id: 'greyhorn', name: 'Greyhorn',   desc: 'A steady old mountain. No surprises.', mods: {} },
  { id: 'frost',    name: 'Frostpeak',  desc: 'Cold halls: −10% ale, +25% defense.', mods: { ale: 0.9, def: 1.25 } },
  { id: 'ember',    name: 'Emberfell',  desc: 'Volcanic heat: +25% smelting, raids hit harder.', mods: { smelt: 1.25, threat: 1.3 } },
  { id: 'sunken',   name: 'Sunken Crag', desc: 'Flooded veins: −10% ore, +40% gems and relic finds.', mods: { ore: 0.9, gems: 1.4 } },
  { id: 'gilded',   name: 'Gildspire',  desc: 'Rich in seams: +20% gold, −15% defense.', mods: { gold: 1.2, def: 0.85 } },
];
export const MOUNTAIN = Object.fromEntries(MOUNTAINS.map((m) => [m.id, m]));
const mod = (meta, k) => (MOUNTAIN[meta.mountain] || MOUNTAINS[0]).mods[k] || 1;

// ---------- New game ----------
export const VERSION = 1;
export function newMeta(rand = Math.random) {
  const t = now();
  const m = {
    v: VERSION, created: t, lastSeen: t, holdNo: 1, mountain: 'greyhorn',
    gold: 15, gems: 0, bars: Array(NAMED_LAYERS).fill(0),
    depth: 1, shafts: [1], rooms: Object.fromEntries(ROOMS.map((r) => [r.id, r.start || 0])),
    dig: null, dwarves: [], nextDwarf: 1, runes: {}, rune: null, relics: [],
    renown: 0, horn: { readyAt: t }, pending: null, ledger: [],
    stats: { goldEarned: 0, goldHold: 0, raidsWon: 0, raidsLost: 0, horns: 0, veins: 0, deepest: 1 },
    nextRaid: t + 15 * 60 * 1000,
  };
  m.dwarves.push(makeDwarf(m, rand, 'miner'));
  return m;
}
export function migrate(m) {
  if (!m || typeof m !== 'object' || !m.v) return null;
  const base = newMeta();
  for (const k of Object.keys(base)) if (m[k] === undefined) m[k] = base[k];
  for (const r of ROOMS) if (m.rooms[r.id] == null) m.rooms[r.id] = r.start || 0;
  while (m.bars.length < NAMED_LAYERS) m.bars.push(0);
  return m;
}

// ---------- Rates ----------
export function renownMult(meta) { return 1 + 0.1 * meta.renown; }
// renown also speeds digging, with diminishing returns
export const renownDig = (meta) => 1 + 0.12 * Math.sqrt(meta.renown);
export function rates(meta) {
  const ds = meta.dwarves;
  // ale and morale first (some traits depend on it)
  const brewers0 = ds.filter((d) => d.role === 'brewer').reduce((a, d) => a + 1 + 0.08 * dwarfLevel(d), 0);
  const aleSupply = (meta.rooms.brewery * 1.2 + brewers0 * 1.5) * (1 + relicSum(meta, 'ale')) * mod(meta, 'ale');
  const aleNeed = ds.reduce((a, d) => a + (d.trait === 'thirsty' ? 2 : 1), 0);
  const morale = 0.75 + 0.5 * Math.min(1, aleNeed ? aleSupply / aleNeed : 1);
  const sum = (role) => ds.filter((d) => d.role === role).reduce((a, d) => a + dwarfPower(meta, d, morale), 0);
  const miners = sum('miner'), smiths = sum('smith'), guards = sum('guard'), prospectors = sum('prospector');
  const global = morale * renownMult(meta);
  const mineMult = (1 + 0.25 * miners) * Math.pow(1.12, runeLv(meta, 'delve')) * (1 + relicSum(meta, 'ore')) * mod(meta, 'ore');
  const ore = meta.shafts.map((L) => SHAFT_ORE * L * milestone(L) * mineMult * global);
  const totalOre = ore.reduce((a, b) => a + b, 0);
  const S = meta.rooms.smelter;
  const smeltCap = S ? 0.25 * S * milestone(S) * (1 + 0.25 * smiths) * Math.pow(1.15, runeLv(meta, 'smelt')) * (1 + relicSum(meta, 'smelt')) * mod(meta, 'smelt') * global : 0;
  const share = totalOre ? Math.min(1, smeltCap / totalOre) : 0;
  const bars = Array(NAMED_LAYERS).fill(0);
  ore.forEach((o, i) => { bars[metalOf(i)] += (o * share) / ORE_PER_BAR; });
  const forgeMult = (1 + 0.12 * meta.rooms.forge * milestone(meta.rooms.forge)) * (1 + 0.06 * smiths);
  const goldMult = forgeMult * Math.pow(1.1, runeLv(meta, 'trade')) * (1 + relicSum(meta, 'gold')) * mod(meta, 'gold');
  // smelting uses the slag and offcuts, so it doesn't cost any gold
  const gold = ore.reduce((a, o, i) => a + o * layerValue(i), 0) * goldMult;
  const keen = ds.filter((d) => d.trait === 'keen' && d.role !== 'prospector').length * 0.5;
  const luckyMul = (d) => (d.trait === 'lucky' ? 2 : 1);
  const prospectGems = ds.filter((d) => d.role === 'prospector').reduce((a, d) => a + dwarfPower(meta, d, morale) * luckyMul(d), 0);
  const gemsBase = (meta.depth >= 3 ? 0.4 + 0.6 * Math.sqrt(meta.shafts[2] || 0) : 0) + 1.5 * (prospectGems + keen);
  const gems = gemsBase / 3600 * (1 + relicSum(meta, 'gems')) * mod(meta, 'gems'); // per second
  const G = meta.rooms.guard;
  const defense = (5 + 12 * G * Math.pow(1.3, G)) * (1 + 0.35 * guards) * Math.pow(1.2, runeLv(meta, 'ward')) * (1 + relicSum(meta, 'def')) * mod(meta, 'def');
  const threat = raidStrength(meta);
  return { ore, totalOre, smeltCap, share, bars, gold, gems, morale, aleSupply, aleNeed, miners, smiths, guards, prospectors, mineMult, goldMult, defense, threat, relicChance: prospectGems * 0.0008 * (1 + relicSum(meta, 'gems')) * mod(meta, 'gems') };
}
export function raidStrength(meta) {
  const d = meta.depth;
  return 8 * Math.pow(2.6, d - 1) * Math.pow(1 + 0.05 * (meta.shafts[d - 1] || 0), 0.5) * mod(meta, 'threat');
}

// ---------- Time passing ----------
// Live play: everything goes straight into the treasury.
export function tick(meta, dt) {
  const r = rates(meta);
  gainRates(meta, r, dt);
  xpTick(meta, dt);
  return r;
}
function gainRates(meta, r, dt, into = meta) {
  into.gold += r.gold * dt;
  into.gems += r.gems * dt;
  for (let i = 0; i < NAMED_LAYERS; i++) into.bars[i] += r.bars[i] * dt;
  if (into === meta) { meta.stats.goldEarned += r.gold * dt; meta.stats.goldHold += r.gold * dt; }
}
function xpTick(meta, dt) {
  const k = Math.pow(1.1, runeLv(meta, 'kin')) * (1 + relicSum(meta, 'xp'));
  for (const d of meta.dwarves) d.xp += (dt / 60) * k * (d.trait === 'tireless' ? 1.5 : 1);
}
// Away: the hold works for up to the storeroom limit; the haul waits to be collected.
export function away(meta, seconds, rand = Math.random) {
  if (seconds < 60) { tick(meta, Math.max(0, seconds)); return null; }
  const r = rates(meta);
  const cap = capHours(meta) * 3600;
  const worked = Math.min(seconds, cap);
  const p = meta.pending || (meta.pending = { gold: 0, gems: 0, bars: Array(NAMED_LAYERS).fill(0), secs: 0, away: 0, raids: [], relics: [], levels: [] });
  const before = meta.dwarves.map(dwarfLevel);
  gainRates(meta, r, worked, p);
  p.secs += worked; p.away += seconds;
  xpTick(meta, seconds);
  meta.dwarves.forEach((d, k) => { const L = dwarfLevel(d); if (L > before[k]) p.levels.push({ name: d.name, level: L }); });
  // raids while away (roughly one every 2-3 hours)
  const n = Math.min(12, Math.floor(seconds / 9000 + rand()));
  for (let k = 0; k < n && meta.depth >= 1; k++) p.raids.push(resolveRaid(meta, r, rand, p));
  // prospectors may find relics
  const chance = 1 - Math.pow(1 - r.relicChance, worked / 3600);
  if (rand() < chance) { const rel = findRelic(meta, rand); if (rel) p.relics.push(rel.id); }
  return p;
}
export function collect(meta) {
  const p = meta.pending;
  if (!p) return null;
  meta.gold += p.gold; meta.gems += p.gems;
  for (let i = 0; i < NAMED_LAYERS; i++) meta.bars[i] += p.bars[i];
  meta.stats.goldEarned += p.gold; meta.stats.goldHold += p.gold;
  meta.pending = null;
  addLedger(meta, `Collected ${fmtShort(p.gold)} gold from ${fmtDur(p.secs)} of work.`);
  return p;
}

// ---------- Raids ----------
export function resolveRaid(meta, r, rand = Math.random, pending = null) {
  const L = layer(Math.max(0, meta.depth - 1 - Math.floor(rand() * Math.min(2, meta.depth))));
  const foe = L.foes[Math.floor(rand() * L.foes.length)];
  const strength = r.threat * (0.6 + rand() * 0.8);
  const win = r.defense >= strength;
  const res = { foe, win, strength: Math.round(strength), defense: Math.round(r.defense), at: now() };
  if (win) {
    const loot = r.gold * 300 * (0.5 + rand());
    res.gold = Math.round(loot);
    res.gems = rand() < 0.35 ? 1 + Math.floor(rand() * 3) : 0;
    if (pending) { pending.gold += loot; pending.gems += res.gems; } else { meta.gold += loot; meta.gems += res.gems; meta.stats.goldEarned += loot; meta.stats.goldHold += loot; }
    meta.stats.raidsWon++;
  } else {
    const pool = pending ? pending.gold : meta.gold;
    const loss = Math.min(pool * 0.1, r.gold * 1200);
    res.lost = Math.round(loss);
    if (pending) pending.gold -= loss; else meta.gold -= loss;
    meta.stats.raidsLost++;
  }
  addLedger(meta, res.win ? `${foe} attacked and were driven off. Loot: ${fmtShort(res.gold)} gold${res.gems ? ` and ${res.gems} gems` : ''}.` : `${foe} broke through and carried off ${fmtShort(res.lost)} gold.`);
  return res;
}
// live raids come every 25-50 minutes while the app is open
export function raidDue(meta) { return meta.depth >= 1 && now() >= meta.nextRaid; }
export function liveRaid(meta, rand = Math.random) {
  meta.nextRaid = now() + (25 + rand() * 25) * 60 * 1000;
  return resolveRaid(meta, rates(meta), rand);
}

// ---------- Relics ----------
export function findRelic(meta, rand = Math.random, layerIdx = null) {
  const pool = RELICS.filter((r) => !meta.relics.includes(r.id) && r.layer < meta.depth && (layerIdx == null || r.layer === layerIdx));
  if (!pool.length) return null;
  const rel = pool[Math.floor(rand() * pool.length)];
  meta.relics.push(rel.id);
  addLedger(meta, `Relic found: ${rel.name} (${RELIC_TEXT[rel.stat](rel.v)}).`);
  return rel;
}

// ---------- Buying ----------
export function upgradeShaft(meta, i, n = 1) {
  let bought = 0;
  while (bought < n) {
    const c = shaftCost(i, meta.shafts[i]);
    if (meta.gold < c) break;
    meta.gold -= c; meta.shafts[i]++; bought++;
  }
  return bought;
}
export function shaftBulk(meta, i, n) {
  // cost of n levels (or as many as affordable when n = 'max')
  let L = meta.shafts[i], cost = 0, k = 0;
  const lim = n === 'max' ? 1000 : n;
  while (k < lim) { const c = shaftCost(i, L + k); if (n === 'max' && cost + c > meta.gold) break; cost += c; k++; }
  return { n: k, cost };
}
export function roomUnlocked(meta, id) { return meta.depth > ROOM[id].unlock; }
export function canUpgradeRoom(meta, id) {
  if (!roomUnlocked(meta, id)) return { ok: false, why: `Reach ${layer(ROOM[id].unlock).name}` };
  const L = meta.rooms[id];
  const gold = roomCost(id, L);
  const bc = roomBarCost(L);
  if (bc && bc.metal >= meta.depth) return { ok: false, gold, bc, why: `Needs ${layer(bc.metal).metal} bars: dig deeper` };
  const ok = meta.gold >= gold && (!bc || meta.bars[bc.metal] >= bc.bars);
  return { ok, gold, bc };
}
export function upgradeRoom(meta, id) {
  const c = canUpgradeRoom(meta, id);
  if (!c.ok) return false;
  meta.gold -= c.gold;
  if (c.bc) meta.bars[c.bc.metal] -= c.bc.bars;
  meta.rooms[id]++;
  return true;
}
export function hire(meta, role, rand = Math.random) {
  if (meta.dwarves.length >= maxDwarves(meta)) return null;
  const c = recruitCost(meta);
  if (meta.gold < c) return null;
  meta.gold -= c;
  const d = makeDwarf(meta, rand, role);
  meta.dwarves.push(d);
  addLedger(meta, `${d.name} joins the clan as a ${ROLES.find((r) => r.id === role).name.toLowerCase()}.`);
  return d;
}
export function setRole(meta, id, role) { const d = meta.dwarves.find((x) => x.id === id); if (d) d.role = role; }

// ---------- Digging ----------
export function digTime(meta, i) {
  return digTimeBase(i) * Math.pow(0.96, runeLv(meta, 'haste')) * (1 - Math.min(0.5, relicSum(meta, 'dig'))) / renownDig(meta);
}
export function canDig(meta) {
  if (meta.dig) return { ok: false, why: 'Already digging' };
  const i = meta.depth;
  const c = digCost(i);
  return { ok: meta.gold >= c.gold && meta.bars[c.metal] >= c.bars, c, i };
}
export function startDig(meta) {
  const d = canDig(meta);
  if (!d.ok) return false;
  meta.gold -= d.c.gold; meta.bars[d.c.metal] -= d.c.bars;
  const t = now();
  meta.dig = { layer: d.i, startAt: t, endAt: t + digTime(meta, d.i) * 1000 };
  addLedger(meta, `The clan begins digging toward ${layer(d.i).name}.`);
  return true;
}
// returns { layer, relic } when a dig finishes
export function checkDig(meta, rand = Math.random) {
  if (!meta.dig || now() < meta.dig.endAt) return null;
  const i = meta.dig.layer;
  meta.dig = null;
  meta.depth = Math.max(meta.depth, i + 1);
  while (meta.shafts.length < meta.depth) meta.shafts.push(0);
  meta.shafts[i] = Math.max(1, meta.shafts[i]);
  meta.stats.deepest = Math.max(meta.stats.deepest, meta.depth);
  addLedger(meta, `Broke through into ${layer(i).name}! ${layer(i).metal} veins glitter in the dark.`);
  const relic = i < NAMED_LAYERS ? findRelic(meta, rand, i) : null;
  return { layer: i, relic };
}

// ---------- Runes ----------
export function startRune(meta, id) {
  if (meta.rune || meta.depth < 3 || meta.rooms.runehall < 1) return false;
  const c = runeCost(meta, id);
  if (!c || meta.gems < c.gems || meta.gold < c.gold) return false;
  meta.gems -= c.gems; meta.gold -= c.gold;
  const t = now();
  meta.rune = { id, startAt: t, endAt: t + runeTime(meta, id) * 1000 };
  return true;
}
export function checkRune(meta) {
  if (!meta.rune || now() < meta.rune.endAt) return null;
  const id = meta.rune.id;
  meta.runes[id] = runeLv(meta, id) + 1;
  meta.rune = null;
  addLedger(meta, `${RUNE[id].name} carved to level ${meta.runes[id]}.`);
  return id;
}

// ---------- War horn (the small active boost) ----------
export const HORN_HOURS = 6;
export const hornCooldown = (meta) => Math.max(1, HORN_HOURS - runeLv(meta, 'horn') / 3) * 3600 * 1000;
export const hornReady = (meta) => now() >= meta.horn.readyAt;
export const hornHaulSecs = (meta) => 1800 * (1 + 0.1 * runeLv(meta, 'horn') + relicSum(meta, 'horn'));
export function soundHorn(meta) {
  if (!hornReady(meta)) return null;
  const r = rates(meta);
  const secs = hornHaulSecs(meta);
  const haul = { gold: r.gold * secs, gems: r.gems * secs, bars: r.bars.map((b) => b * secs) };
  meta.gold += haul.gold; meta.gems += haul.gems;
  haul.bars.forEach((b, i) => { meta.bars[i] += b; });
  meta.stats.goldEarned += haul.gold; meta.stats.goldHold += haul.gold;
  meta.horn.readyAt = now() + hornCooldown(meta);
  meta.stats.horns++;
  addLedger(meta, `The war horn sounds! A double shift brings in ${fmtShort(haul.gold)} gold.`);
  return haul;
}
// a glittering vein (only while watching): a couple of minutes of output and maybe gems
export function tapVein(meta, rand = Math.random) {
  const r = rates(meta);
  const gold = r.gold * 120, gems = rand() < 0.5 ? 1 : 0;
  meta.gold += gold; meta.gems += gems; meta.stats.goldEarned += gold; meta.stats.goldHold += gold; meta.stats.veins++;
  return { gold, gems };
}

// ---------- New hold (prestige) ----------
export const PRESTIGE_DEPTH = 5;
export const renownGain = (meta) => (meta.depth < PRESTIGE_DEPTH ? 0 : Math.round((meta.depth - 4) ** 2 + Math.max(0, Math.log10(Math.max(1, meta.stats.goldHold)) - 15)));
export function foundHold(meta, mountain) {
  const gain = renownGain(meta);
  if (!gain) return false;
  const t = now();
  meta.renown += gain;
  meta.holdNo++;
  meta.mountain = mountain;
  meta.gold = 15 * (1 + meta.renown); meta.bars = Array(NAMED_LAYERS).fill(0);
  meta.depth = 1; meta.shafts = [1]; meta.dig = null; meta.pending = null;
  meta.rooms = Object.fromEntries(ROOMS.map((r) => [r.id, r.start || 0]));
  meta.horn.readyAt = t;
  meta.stats.goldHold = 0;
  meta.nextRaid = t + 15 * 60 * 1000;
  // the whole clan comes along (the halls just need rebuilding before anyone new can join)
  addLedger(meta, `The clan sets out to found a new hold beneath ${MOUNTAIN[mountain].name}. Renown +${gain}.`);
  return gain;
}

// ---------- Ledger and formatting ----------
export function addLedger(meta, text) {
  meta.ledger.push({ t: now(), text });
  if (meta.ledger.length > 80) meta.ledger.splice(0, meta.ledger.length - 80);
}
const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
export function fmtShort(x) {
  if (!isFinite(x)) return '—';
  if (Math.abs(x) < 1000) return x < 10 && x % 1 ? x.toFixed(1) : String(Math.floor(x));
  let i = 0;
  while (Math.abs(x) >= 1000 && i < SUF.length - 1) { x /= 1000; i++; }
  if (Math.abs(x) >= 1000) return (x * Math.pow(1000, i)).toExponential(2).replace('+', '');
  return (x < 100 ? x.toFixed(x < 10 ? 2 : 1) : Math.floor(x)) + SUF[i];
}
export function fmtDur(sec) {
  sec = Math.max(0, Math.round(sec));
  const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m${s && m < 10 ? ` ${s}s` : ''}`;
  return `${s}s`;
}
