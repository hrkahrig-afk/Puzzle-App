// Deepdelve: a dwarf hold idle game. Pure logic, no DOM, so it can be simulated.
// All rates are per second. Gold is the main currency; bars of each metal gate digs and room levels.

import * as W from './delve-wounds.js';
import { HAND_EVENTS } from './delve-tales-hand.js';
import * as T from './delve-tales.js';
export { MARKS, MARK } from './delve-wounds.js';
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
  { id: 'ruins',   name: 'Sunken Ruins',     metal: 'Runestone',  color: '#7dffc4', rock: ['#1f4a45', '#153532'], foes: ['Stone wights', 'Drowned dead', 'Crystal stalkers'] },
  { id: 'abyss',   name: 'Crystal Abyss',    metal: 'Voidglass',  color: '#c69bff', rock: ['#2a1a4a', '#1c1033'], foes: ['Stone wights', 'Drowned dead', 'Crystal stalkers'] },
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
export const VALUE_GROWTH = 1.1;
// gently richer for the first six layers, then much richer in the deep (year-scale goals)
export const layerValue = (i) => Math.pow(VALUE_GROWTH, Math.min(i, 5)) * Math.pow(1.6, Math.max(0, i - 5));
// time to dig open layer i (seconds)
const DIG_TIMES = [0, 180, 900, 86400, 5 * 86400, 12 * 86400, 21 * 86400, 40 * 86400, 70 * 86400];
export function digTimeBase(i) {
  if (i < DIG_TIMES.length) return DIG_TIMES[i];
  return 90 * 86400 * Math.pow(1.3, i - DIG_TIMES.length);
}
const DIG_GOLD = [0, 10, 15, 400, 4000, 25000, 1.2e5, 3e5, 1.5e6];
const DIG_BARS = [null, [[0, 25]], [[0, 10], [1, 2]], [[1, 100], [2, 150]], [[3, 600]], [[4, 1500]], [[5, 1500]], [[6, 3000]], [[7, 6000]]];
// cost to open layer i: gold and bars of the metals above
export function digCost(i) {
  const gold = i < DIG_GOLD.length ? DIG_GOLD[i] : DIG_GOLD[DIG_GOLD.length - 1] * Math.pow(4, i - DIG_GOLD.length + 1);
  const need = i < DIG_BARS.length ? DIG_BARS[i] : [[NAMED_LAYERS - 1, Math.round(20000 * Math.pow(2, i - DIG_BARS.length))]];
  return { gold, need, bars: need[0][1], metal: need[0][0] };
}

// ---------- Shafts ----------
export const ORE_PER_MINER = 5;   // ore per hour for one miner at a level-0 shaft
// the economy's tuning knobs: every level of every upgrade should be worth buying
export const ECON = {
  cart: 0.5,        // each shaft level: carts and winches bring up this much ore an hour on their own…
  cartDepth: 1.6,   // …more in each deeper shaft
  haul: 6,          // …and at least this much an hour per level for the furnaces and the masons (it adds no gold)
  gemLv: 0.5,       // each Gem Caverns level: +50% of its first level's gems
  goldScale: 0.42,  // gold per ore, before layer value and bonuses…
  goldEarly: 0.75,  // …but more in a young hold, easing down to goldScale between these depths
  goldTaper: [3, 7],
  shaftLv: 0.08,    // each shaft level: miners there dig +8% (better props, rails, winches)
  shaftC0: 2, shaftGrow: 1.36, // shaft prices in gold: base, and growth per level…
  shaftBar: 5, shaftBarGrow: 1.7, // …plus bars of the shaft's own metal for its props, rails and winches
  // rooms whose every level is a real step: fewer levels, each worth having, paid largely in bars and stone
  grow: { forge: 1.75, tavern: 1.75, workshop: 1.75, depot: 1.75 }, // gold price growth per level (others 1.065)
  c0: { forge: 20, tavern: 12, workshop: 100, depot: 40 },     // gold base prices
  matBars: 30, matStone: 250, matGrow: 1.3, // their bars and stone: base, and growth per level
  matMetal: 2,      // a deeper metal every this many levels (the finest rooms want your newest bars)
  forge: 0.08,      // each Forge level: +8% gold
  smith: 0.015, smithCap: 40, // each smith (hero or hands' worth): +1.5% gold, up to 40 smiths
  bench: 20,        // bars an hour one crafting bench works at Craft Hall level 1
  craft: 0.6,       // scale on what crafted goods fetch
  benchLv: 0.3,     // each Craft Hall level: +30% of that, for every bench
  benchEvery: 2,    // a new bench every this many Craft Hall levels (up to six)
  depot: 0.15,      // each Trade Depot level: +15% on every caravan price
  ale: { barrel: 10, price: 2, room: 6 }, // spare ale: a barrel holds 10, sells for 2 gold an ale before bonuses, and each Trade Depot level has room for 6 barrels
  tavern: [0.3, 0.045], // the most spirits the tavern can give: base, and +4.5% more per level
  hall: 0.05,       // each Great Hall stage: +5% spirits
  handUpkeep: 0.25, // a company hand eats and drinks this much of a hero's share (they do far less work)
};
export const goldScaleAt = (depth) => ECON.goldEarly + (ECON.goldScale - ECON.goldEarly) * Math.min(1, Math.max(0, (depth - ECON.goldTaper[0]) / (ECON.goldTaper[1] - ECON.goldTaper[0])));
export const shaftMult = (L) => 1 + ECON.shaftLv * L; // each level: every miner in the shaft digs this much more
// ore a shaft brings up an hour without any miners: its carts, winches and cut galleries, more with every level
export const cartOre = (i, L) => ECON.cart * L * Math.pow(ECON.cartDepth, i);
// …and what they bring to the furnaces and the masons, so no metal or stone waits for miners to be moved
export const haulOre = (i, L) => Math.max(cartOre(i, L), ECON.haul * L);
// every shaft's carts turn up gems with every level, wherever the miners are; the Gem Caverns most of all
export const GEM_W = { caverns: 0.5, other: 0.12 };
export const shaftGemsH = (meta, i) => { const L = meta.shafts[i] || 0; return L ? (i === 2 ? GEM_W.caverns : GEM_W.other) * 0.05 * (1 + ECON.gemLv * (L - 1)) * shaftMult(L) : 0; };
export const gemShaftH = (meta) => meta.shafts.reduce((a, L, i) => a + shaftGemsH(meta, i), 0);
export const shaftSpots = (L) => 3 + 3 * L; // how many miners a shaft has room for
export const shaftBars = (i, L) => ({ metal: metalOf(i), bars: L < 4 ? 0 : Math.ceil(ECON.shaftBar * Math.pow(L - 2, 1.2) * Math.pow(ECON.shaftBarGrow, L - 2)) }); // none for the first four levels
export const shaftCost = (i, L) => Math.ceil(ECON.shaftC0 * layerValue(i) * Math.pow(1 + L, 1.5) * Math.pow(ECON.shaftGrow, L) * Math.pow(3, i));
// a shaft's whole output doubles at these levels
export const SHAFT_DOUBLES = [10, 20, 30];
export const shaftDouble = (L) => 2 ** SHAFT_DOUBLES.filter((q) => L >= q).length;
export const nextDouble = (L) => SHAFT_DOUBLES.find((q) => q > L) || null;
export const milestone = () => 1;
export const ORE_PER_BAR = 6;

// ---------- Building stone ----------
export const STONES = [
  { id: 'grey',  name: 'Grey stone',         color: '#9a8f88' },
  { id: 'sand',  name: 'Sandstone',          color: '#d8b27a' },
  { id: 'white', name: 'White marble',       color: '#efe9df' },
  { id: 'green', name: 'Green marble',       color: '#5f8f79' },
  { id: 'goldm', name: 'Gold-veined marble', color: '#f0d27a' },
];
// stone brought up per ore, by layer: [grey, sand, white, green, gold-veined]
// stone per ore by layer: [grey, sandstone, white marble, green marble, gold-veined marble]
const STONE_YIELD = [[3, 0, 0, 0, 0], [1.5, 1, 0, 0, 0], [1.5, 0.6, 0, 0, 0], [1, 0.6, 0.5, 0, 0], [1, 0.5, 0.4, 0.2, 0], [1, 0.5, 0.5, 0.4, 0.15], [1, 0.5, 0.6, 0.7, 0.3], [1, 0.5, 0.8, 1, 0.5], [1, 0.5, 1, 1.2, 0.7]];
export const stoneYield = (i) => STONE_YIELD[Math.min(i, STONE_YIELD.length - 1)];

// ---------- Rooms ----------
// Room levels 10+ also need bars: levels 10-19 copper, 20-29 iron, and so on.
export const ROOMS = [
  { id: 'smelter',   name: 'Smelter',     c0: 4,  desc: 'Turns ore into bars', unlock: 0 },
  { id: 'brewery',   name: 'Brewery',     c0: 3,  desc: 'Ale for the clan: every dwarf drinks', unlock: 0 },
  { id: 'storeroom', name: 'Storerooms',  c0: 5,  desc: 'How long the hold keeps working while you’re away', unlock: 0, start: 1 },
  { id: 'halls',     name: 'Halls',       c0: 12,  desc: 'Housing districts: beds for the clan', unlock: 0, start: 1 },
  { id: 'farm',      name: 'Farms',       c0: 4,  desc: 'Cavern gardens and fields: food for every dwarf, and more', unlock: 0 },
  { id: 'tavern',    name: 'Tavern',      c0: 10,  desc: 'Ale, songs and company: spirits soar, and migrants hear of it', unlock: 0 },
  { id: 'forge',     name: 'Forge',       c0: 15,  desc: 'Crafts ore into fine goods: more gold', unlock: 1 },
  { id: 'guard',     name: 'Guardhouse',  c0: 12,  desc: 'Defends the hold from raids', unlock: 1 },
  { id: 'guildhall', name: 'Guild Hall',  c0: 150, desc: 'Charters companies of workers led by your heroes', unlock: 3 },
  { id: 'workshop',  name: 'Craft Hall',  c0: 40, desc: 'Artisans craft goods for trade', unlock: 1 },
  { id: 'depot',     name: 'Trade Depot', c0: 50, desc: 'Caravans of other peoples trade here', unlock: 1 },
  { id: 'jail',      name: 'Jail',        c0: 60, desc: 'Holds captured raiders, who give away their kin’s plans', unlock: 1 },
  { id: 'infirmary', name: 'Infirmary',   c0: 20, desc: 'Tends the wounded: faster healing and fewer deaths', unlock: 1 },
  { id: 'tomb',      name: 'Tombs',       c0: 40, desc: 'Crypts for the fallen; honored ancestors lift spirits', unlock: 2 },
  { id: 'library',   name: 'Library',     c0: 5000, desc: 'Shelves for the skalds’ books: a luxury of a settled hold', unlock: 4 },
  { id: 'runehall',  name: 'Rune Hall',   c0: 800, desc: 'Carves runes of power; faster rune carving', unlock: 2 },
  { id: 'museum',    name: 'Museum',      c0: 40000, desc: 'Displays legendary artifacts: a luxury of a great hold', unlock: 5 },
  { id: 'greathall', name: 'Great Hall',  grand: true, desc: 'A vast pillared hall: spirits rise, migrants and visitors are awed', unlock: 1 },
  { id: 'gatehouse', name: 'Gatehouse',   grand: true, desc: 'The great gate of the hold: defense, and visitors are awed', unlock: 0 },
];
export const GRAND_STAGES = {
  gatehouse: ['Stone gate with torches', 'Iron-bound gates and guardian statues', 'Colossal columns and a vaulted gate', 'The Founder’s face carved above the gate', 'Gates of starsilver and gold'],
  greathall: ['Carved pillars', 'Statues of the ancestors', 'Colossal columns and braziers', 'Gilded halls', 'A cathedral of stone and gold'],
};
// stage costs: gold, bars [metal, n] and stone [type, n]
const GRAND_COST = {
  gatehouse: [[100, [0, 50], [0, 500]], [800, [1, 200], [1, 1500]], [6000, [3, 500], [2, 4000]], [5e4, [4, 1500], [3, 10000]], [5e5, [5, 4000], [4, 30000]]],
  greathall: [[160, [0, 80], [0, 800]], [1300, [1, 320], [1, 2500]], [10000, [3, 800], [2, 6000]], [8e4, [4, 2400], [3, 15000]], [8e5, [5, 6400], [4, 50000]]],
};
export const grandMax = (id) => GRAND_COST[id].length;
export const ROOM = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
// level bands: which metal and stone a room's next levels need (and how its walls look)
export const BAND_START = [1, 10, 25, 50, 100];
export const bandOf = (lvl) => (lvl < 10 ? 0 : lvl < 25 ? 1 : lvl < 50 ? 2 : lvl < 100 ? 3 : 4);
const BAND_METAL = [0, 1, 3, 4, 5];
export function roomCost(id, L) {
  const r = ROOM[id];
  if (r.grand) return GRAND_COST[id][Math.min(L, grandMax(id) - 1)][0];
  return Math.ceil((ECON.c0[id] || r.c0) * Math.pow(1 + L, 1.8) * Math.pow(ECON.grow[id] || 1.065, L));
}
function grandBars(id, L) { const c = GRAND_COST[id][L]; return { metal: c[1][0], bars: c[1][1] }; }
function grandStone(id, L) { const c = GRAND_COST[id][L]; return { type: c[2][0], n: c[2][1] }; }
// bars for buying level L+1 (none for a room's first level)
export const CHUNKY = new Set(['forge', 'tavern', 'workshop', 'depot']);
function chunkyBars(L) {
  const lvl = L + 1;
  if (lvl <= 1) return null;
  return { metal: Math.min(NAMED_LAYERS - 1, Math.floor((lvl - 2) / ECON.matMetal)), bars: Math.round(ECON.matBars * Math.pow(lvl, 1.5) * Math.pow(ECON.matGrow, lvl)) };
}
function chunkyStone(L) {
  const lvl = L + 1;
  return { type: Math.min(4, Math.floor((lvl - 1) / (2 * ECON.matMetal))), n: Math.round(ECON.matStone * Math.pow(lvl, 1.5) * Math.pow(ECON.matGrow, lvl) * (1 - Math.min(0.3, perkSum(curMeta, 'stoneCheap')))) };
}
export function roomBarCost(L, id) {
  if (CHUNKY.has(id)) return chunkyBars(L);
  const lvl = L + 1;
  if (lvl <= 1) return null;
  const b = bandOf(lvl);
  const n = [3 * lvl, 10 * (lvl - 8), 30 * (lvl - 23), 80 * (lvl - 48), 200 * (lvl - 98)][b];
  return { metal: BAND_METAL[b], bars: Math.round(n) };
}
export function roomStoneCost(L, id) {
  if (CHUNKY.has(id)) return chunkyStone(L);
  const lvl = L + 1, b = bandOf(lvl);
  const n = [15 * lvl, 200 + 55 * (lvl - 10), 1000 + 165 * (lvl - 25), 5000 + 300 * (lvl - 50), 20000 + 1000 * (lvl - 100)][b];
  return { type: b, n: Math.round(n * (1 - Math.min(0.3, perkSum(curMeta, 'stoneCheap')))) };
}
let curMeta = null; // set by rates() so stone discounts from perks apply
export const capHours = (meta) => 12 + 0.5 * (meta.rooms.storeroom - 1) + 1 * runeLv(meta, 'endure') + relicSum(meta, 'cap') + perkSum(meta, 'cap');

// ---------- Dwarves ----------
export const ROLES = [
  { id: 'miner',  name: 'Miner',  desc: 'Digs the ore that becomes gold; turns up gems and relics, and speeds building' },
  { id: 'smith',  name: 'Smith',  desc: 'Smelts bars, adds to the gold, and crafts goods in the Craft Hall' },
  { id: 'farmer', name: 'Farmer', desc: 'Grows the food and brews the ale' },
  { id: 'guard',  name: 'Guard',  desc: 'Holds off raids and keeps the cells' },
  { id: 'skald',  name: 'Skald',  desc: 'Sings in the tavern, wins traders’ favor, and writes books' },
];
// the old trades, folded into the five above (for saves and stories from before)
export const ROLE_MERGE = { prospector: 'miner', mason: 'miner', artisan: 'smith', brewer: 'farmer', jailer: 'guard', musician: 'skald', poet: 'skald', scribe: 'skald' };
export const roleOf = (id) => ROLE_MERGE[id] || id;
export const ROLE = Object.fromEntries(ROLES.map((r) => [r.id, r]));
export const roleName = (id) => (ROLE[roleOf(id)] || ROLES[0]).name;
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
const NAME_AF = ['Brun', 'Dag', 'Thy', 'Hel', 'Ast', 'Bryn', 'Ing', 'Sif', 'Hal', 'Ran', 'Ved', 'Yr', 'Ger', 'Mal', 'Kel', 'Fen'];
const NAME_BF = ['hild', 'run', 'dra', 'ra', 'unn', 'vor', 'grid', 'lin', 'mira', 'wyn', 'eth', 'is'];
const EPITHETS = ['Stonefist', 'Ironbrow', 'Deepbeard', 'Coppervein', 'Ashhand', 'Gravelgut', 'Ambereye', 'Hammerfall', 'Flintbeard', 'Oakenhelm', 'Goldgrip', 'Cinderbeard', 'Rockjaw', 'Anvilborn', 'Tunnelwise', 'Ironsong', 'Mossbeard', 'Lanternkeeper', 'Brightaxe', 'Stoutheart', 'Granitehand', 'Emberbrow', 'Silverthread', 'Boulderback'];
// names from the classic stories we don't reuse
const AVOID = new Set(['thorin', 'balin', 'dwalin', 'fili', 'kili', 'oin', 'gloin', 'gimli', 'durin', 'dain', 'thrain', 'thror', 'bombur', 'bofur', 'bifur', 'nori', 'dori', 'ori', 'narvi', 'telchar', 'borin', 'frerin', 'nain', 'farin', 'fundin', 'gror']);
export const BEARDS = ['#c0392b', '#e67e22', '#f1c40f', '#8e5a2b', '#3b2a1e', '#bdc3c7', '#ecf0f1', '#5d4037', '#a0522d'];
export const HOODS = ['#2e86de', '#27ae60', '#c0392b', '#8e44ad', '#d35400', '#16a085', '#f39c12', '#34495e'];
export function makeDwarf(meta, rand = Math.random, role = 'miner') {
  let name = '';
  const gender = rand() < 0.5 ? 'f' : 'm';
  const A0 = gender === 'f' ? NAME_AF : NAME_A, B0 = gender === 'f' ? NAME_BF : NAME_B;
  for (let k = 0; k < 20; k++) {
    name = A0[Math.floor(rand() * A0.length)] + B0[Math.floor(rand() * B0.length)];
    if (!AVOID.has(name.toLowerCase()) && !meta.dwarves.some((d) => d.name.startsWith(name + ' '))) break;
  }
  const trait = TRAIT_IDS[Math.floor(rand() * TRAIT_IDS.length)];
  return {
    id: meta.nextDwarf++, name: `${name} ${EPITHETS[Math.floor(rand() * EPITHETS.length)]}`,
    role, trait, gender, xp: Math.max(trait === 'greybeard' ? xpFor(5) : 0, xpFor(libraryStartLevel(meta))),
    beard: BEARDS[Math.floor(rand() * BEARDS.length)], hood: HOODS[Math.floor(rand() * HOODS.length)],
    joined: now(), span: lifeSpan(rand, trait),
  };
}
// days of service before old age comes for a hero (greybeards arrive with fewer left)
export const lifeSpan = (rand, trait) => Math.round((540 + rand() * 360) * (trait === 'greybeard' ? 0.6 : 1));
export const OLD_WARN_DAYS = 45;
export const servedDays = (d) => Math.max(0, (now() - (d.joined || now())) / 86400000);
// in the hold's reckoning a day is a year: heroes serve for centuries
export const yrs = (n) => `${n} year${n === 1 ? '' : 's'}`;
// null while hale; { daysLeft } as old age nears; { frail } once past their span
export function ageStatus(d) {
  if (!d.span) return null;
  const left = d.span - servedDays(d);
  if (left > OLD_WARN_DAYS) return null;
  return left > 0 ? { daysLeft: Math.ceil(left) } : { frail: true, over: Math.floor(-left) };
}
export const xpFor = (L) => Math.round(60 * (Math.pow(1.38, L) - 1) / 0.38); // minutes of work to reach level L
export function dwarfLevel(d) { let L = 0; while (xpFor(L + 1) <= d.xp) L++; return L; }
export const MAX_HEROES = 25;
export const recruitCost = (meta) => Math.ceil(25 * Math.pow(1.6, Math.max(0, meta.dwarves.length - 1)));
// the Halls house two kinds of dwarf, and they never compete: chambers for heroes, bunks for company hands
export const heroBeds = (meta) => Math.min(MAX_HEROES, 3 + 2 * meta.rooms.halls);
export const BUNKS = { per: 4, sq: 10 }; // bunks per Halls level, and how fast they grow with it
export const bunks = (meta) => { const L = meta.rooms.halls; return Math.floor(BUNKS.per * L + (L * L) / BUNKS.sq) + perkSum(meta, 'beds'); };
export const handsOf = (meta) => Object.values(meta.companies || {}).reduce((a, c) => a + c.workers, 0);
export const heroRoom = (meta) => meta.dwarves.length < heroBeds(meta);
export const handRoom = (meta) => Math.max(0, bunks(meta) - handsOf(meta));
export const beds = (meta) => heroBeds(meta) + bunks(meta); // all of them, for totals
export const population = (meta) => meta.dwarves.length + Object.values(meta.companies || {}).reduce((a, c) => a + c.workers, 0);
// heroes (named dwarves) are capped; past that the clan grows through companies
export const maxDwarves = (meta) => Math.max(meta.dwarves.length, heroBeds(meta));
function dwarfPower(meta, d, morale) {
  const t = d.trait;
  if (isHurt(d) || d.away) return 0;
  let p = (1 + 0.04 * dwarfLevel(d)) * (d.shelter ? 0.5 : 1) * (1 + markEffects(meta, d).work);
  if (t === 'stout') p *= 1.15;
  if (t === 'thirsty') p *= 1.2;
  if (t === 'grumpy') p *= morale >= 1.15 ? 1.3 : 0.9;
  if (t === 'brave' && d.role === 'guard') p *= 1.5;
  return p;
}

// ---------- Runes (long research, kept forever) ----------
export const RUNES = [
  { id: 'delve',   name: 'Rune of Delving',   desc: '+10% ore from every shaft', c0: 20,  g: 1.6, t0: 1800,   tg: 1.6 },
  { id: 'smelt',   name: 'Rune of the Furnace', desc: '+10% smelting',          c0: 20,  g: 1.6, t0: 1800,   tg: 1.6 },
  { id: 'trade',   name: 'Rune of Commerce',  desc: '+8% gold',       c0: 32,  g: 1.6, t0: 3600,  tg: 1.6 },
  { id: 'endure',  name: 'Rune of Endurance', desc: '+1 h storeroom time',        c0: 40, g: 1.6, t0: 7200,  tg: 1.6, max: 24 },
  { id: 'ward',    name: 'Rune of Warding',   desc: '+15% defense',               c0: 24,  g: 1.6, t0: 2400,  tg: 1.6 },
  { id: 'kin',     name: 'Rune of Kinship',   desc: '+8% dwarf experience',      c0: 48, g: 1.6, t0: 7200,  tg: 1.6 },
  { id: 'haste',   name: 'Rune of Tunneling', desc: '−4% dig time',               c0: 60, g: 1.6,  t0: 7200,  tg: 1.6, max: 15 },
  { id: 'hearth',  name: 'Rune of the Hearth', desc: '+8% food and ale',          c0: 30, g: 1.6, t0: 3600,  tg: 1.6, max: 15 },
  { id: 'horn',    name: 'Rune of the Horn',  desc: '−20 min horn recharge, its double shift 10% longer', c0: 40, g: 1.6, t0: 4800, tg: 1.6, max: 12 },
];
export const RUNE = Object.fromEntries(RUNES.map((r) => [r.id, r]));
export const runeLv = (meta, id) => meta.runes[id] || 0;
export function runeCost(meta, id) {
  const r = RUNE[id], L = runeLv(meta, id);
  if (r.max != null && L >= r.max) return null;
  return { gems: Math.ceil((r.c0 / 6) * Math.pow(1.5, L)), gold: Math.ceil(80 * Math.pow(2.6, L)) };
}
export const runeTime = (meta, id) => Math.round(RUNE[id].t0 * Math.pow(RUNE[id].tg, runeLv(meta, id)) / (1 + 0.1 * meta.rooms.runehall) * Math.max(0.7, 1 - 0.03 * favorLevel(meta, 'elf')) * (fsk(meta, 'lore') ? 0.85 : 1));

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
export const RELIC_TEXT = { gold: (v) => `+${Math.round(v * 100)}% gold`, ore: (v) => `+${Math.round(v * 100)}% ore`, cap: (v) => `+${v} h storeroom time`, def: (v) => `+${Math.round(v * 100)}% defense`, smelt: (v) => `+${Math.round(v * 100)}% smelting`, ale: (v) => `+${Math.round(v * 100)}% ale`, gems: (v) => `+${Math.round(v * 100)}% gems`, horn: (v) => `the horn’s double shift ${Math.round(v * 100)}% longer`, xp: (v) => `+${Math.round(v * 100)}% dwarf experience`, dig: (v) => `−${Math.round(v * 100)}% dig time` };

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

// ---------- Founders ----------
export const LOOKS = [
  { id: 'iron',   name: 'Ironbeard',  beard: '#3b2a1e', hood: '#2e86de', helm: '#9aa3ad' },
  { id: 'flame',  name: 'Flamebeard', beard: '#c0392b', hood: '#27ae60', helm: '#9aa3ad' },
  { id: 'gold',   name: 'Goldbraid',  beard: '#f1c40f', hood: '#8e44ad', helm: '#e0b23a' },
  { id: 'ash',    name: 'Ashen',      beard: '#cfd4d8', hood: '#34495e', helm: '#5c6370' },
  { id: 'copper', name: 'Copperhelm', beard: '#e67e22', hood: '#c0392b', helm: '#d9823b' },
];
export const LOOK = Object.fromEntries(LOOKS.map((l) => [l.id, l]));
export const FOUNDER_SKILLS = [
  { id: 'miner',      name: 'Master Miner',   role: 'miner',      desc: '+15% ore from every shaft' },
  { id: 'smith',      name: 'Forgemaster',    role: 'smith',      desc: '+25% smelting and +10% gold from ore' },
  { id: 'brewer',     name: 'Brewmaster',     role: 'farmer',     desc: '+30% ale and +10% tavern cheer' },
  { id: 'warden',     name: 'Warden',         role: 'guard',      desc: '+30% defense against raids' },
  { id: 'prospector', name: 'Seer of Stone',  role: 'miner',      desc: '+30% gems and relic finds' },
  { id: 'artisan',    name: 'Master Artisan', role: 'smith',      desc: '+20% crafting and better masterwork odds' },
  { id: 'lore',       name: 'Loremaster',     role: 'skald',      desc: '+20% dwarf experience and 15% faster runes' },
  { id: 'merchant',   name: 'Merchant Prince', role: 'skald',     desc: '+15% caravan prices and faster favor' },
  { id: 'farmer',     name: 'Harvest Keeper', role: 'farmer',     desc: '+30% harvests on every farm plot' },
  { id: 'mason',      name: 'Master Mason',   role: 'miner',      desc: '+30% building stone and finer marble' },
];
export const FOUNDER_SKILL = Object.fromEntries(FOUNDER_SKILLS.map((x) => [x.id, x]));
// the current hold's founder bonus
export const fsk = (meta, id) => !!(meta.founder && meta.founder.skill === id);
// ---------- Hold names ----------
const HOLD_A = ['Ember', 'Iron', 'Deep', 'Stone', 'Gold', 'Anvil', 'Copper', 'Granite', 'Lantern', 'Hammer', 'Silver', 'Ash', 'Bright', 'Under', 'Flint', 'Coal', 'Brass', 'Rune', 'Hearth', 'Moss', 'Cinder', 'Gem', 'Oath', 'Thunder'];
const HOLD_B = ['delve', 'hall', 'deep', 'gate', 'forge', 'hold', 'home', 'fast', 'barrow', 'vault', 'crag', 'helm', 'stead', 'mount', 'reach', 'span', 'keep', 'warren', 'spire', 'hollow'];
export function randomHoldName(rand = Math.random, not = []) {
  for (let k = 0; k < 40; k++) {
    const a = HOLD_A[Math.floor(rand() * HOLD_A.length)], b = HOLD_B[Math.floor(rand() * HOLD_B.length)];
    if (a.toLowerCase() === b) continue;
    const n = a + b;
    if (!not.includes(n)) return n;
  }
  return 'Newdelve';
}
export const holdName = (meta, no = meta.holdNo) => ((meta.holdNames || {})[no]) || `Hold #${no}`;
export function randomName(rand = Math.random, gender = 'm') {
  for (let k = 0; k < 20; k++) {
    const n = (gender === 'f' ? NAME_AF : NAME_A)[Math.floor(rand() * (gender === 'f' ? NAME_AF : NAME_A).length)] + (gender === 'f' ? NAME_BF : NAME_B)[Math.floor(rand() * (gender === 'f' ? NAME_BF : NAME_B).length)];
    if (!AVOID.has(n.toLowerCase())) return `${n} ${EPITHETS[Math.floor(rand() * EPITHETS.length)]}`;
  }
  return 'Brom Stoutheart';
}
function makeFounder(meta, f) {
  const look = LOOK[f.look] || LOOKS[0];
  const sk = FOUNDER_SKILL[f.skill] || FOUNDER_SKILLS[0];
  const d = { id: meta.nextDwarf++, name: f.name || 'Brom Stoutheart', role: sk.role, trait: 'stout', xp: xpFor(3), gender: f.gender === 'f' ? 'f' : 'm',
    beard: look.beard, hood: look.hood, helm: look.helm, joined: now(), founder: meta.holdNo };
  meta.dwarves.unshift(d);
  meta.founder = { name: d.name, gender: d.gender, look: look.id, skill: sk.id, dwarfId: d.id, hold: meta.holdNo };
  return d;
}

// what a hold from before the rebuild passes on to the new one
export function legacyCarry(m) {
  if (!m || typeof m !== 'object' || !m.v || m.v >= 2) return null;
  return { runes: m.runes || {}, relics: m.relics || [], artifacts: m.artifacts || [], books: m.books || null, depth: m.stats ? m.stats.deepest : m.depth };
}
// give an older hold (from before founders) a founder
export function adoptFounder(meta, f) {
  if (meta.founder) return false;
  makeFounder(meta, f);
  meta.founder.hold = meta.holdNo;
  addLedger(meta, `${meta.founder.name} is named founder of the hold. By pick and hammer!`);
  return true;
}

// ---------- New game ----------
export const VERSION = 2;
export const START_GOLD = 80, START_COPPER = 60, START_STONE = 150;
export function newMeta(rand = Math.random, founder = null, carry = null) {
  const t = now();
  const m = {
    v: VERSION, created: t, lastSeen: t, holdNo: 1, mountain: 'greyhorn',
    gold: START_GOLD, gems: 0, bars: Array(NAMED_LAYERS).fill(0).map((_, i) => (i ? 0 : START_COPPER)), stone: [START_STONE, 0, 0, 0, 0],
    fallen: [], horrors: [], buffs: [], builds: [], staffed: [1], crewV: 2, crewFix: [], minePrio: [], handsAt: [], focusCrew: null, smeltFocus: null, companies: {}, quotas: { miner: 50, farmer: 18, smith: 12, guard: 6, skald: 4 }, migrantCarry: 0,
    depth: 1, shafts: [1], rooms: Object.fromEntries(ROOMS.map((r) => [r.id, r.start || 0])),
    dig: null, dwarves: [], nextDwarf: 1, runes: {}, rune: null, relics: [],
    renown: 0, horn: { readyAt: t }, pending: null, ledger: [], aim: null, walls: [],
    stats: { goldEarned: 0, goldHold: 0, raidsWon: 0, raidsLost: 0, horns: 0, veins: 0, deepest: 1 },
    nextRaid: t + 15 * 60 * 1000,
    slots: [], plots: [], stock: {}, artifacts: [], books: [0, 0, 0, 0, 0, 0], bookProgress: 0, prisoners: [],
    favor: { dwarf: 0, elf: 0, human: 0 }, caravans: {}, sellMasterworks: true,
  };
  if (carry) { m.runes = { ...(carry.runes || {}) }; m.relics = [...(carry.relics || [])]; m.artifacts = [...(carry.artifacts || [])]; m.books = (carry.books || m.books).slice(); m.tut = null; }
  m.motherHold = (founder && founder.motherHold) || (carry && carry.motherHold) || randomHoldName(rand);
  m.holdNames = { 1: (founder && founder.holdName) || randomHoldName(rand, [m.motherHold]) };
  if (founder) { makeFounder(m, founder); m.tut = 0; startHoldRecord(m, m.motherHold); addLedger(m, `${m.founder.name} leads colonists out from ${m.motherHold} and founds ${m.holdNames[1]} beneath Greyhorn, striking the first copper vein. By pick and hammer!`); }
  else m.dwarves.push(makeDwarf(m, rand, 'miner'));
  return m;
}
export function migrate(m) {
  if (!m || typeof m !== 'object' || !m.v) return null;
  if (m.v < 2) return null; // older holds are refounded (see legacyCarry)
  const base = newMeta();
  for (const k of Object.keys(base)) if (m[k] === undefined) m[k] = base[k];
  for (const r of ROOMS) if (m.rooms[r.id] == null) m.rooms[r.id] = r.start || 0;
  if (!m.favor) m.favor = { dwarf: 0, elf: 0, human: 0 };
  if (!m.books) m.books = [0, 0, 0, 0, 0, 0];
  if (!m.plots) m.plots = [];
  if (!Array.isArray(m.walls)) m.walls = [];
  if (!m.stone) m.stone = [0, 0, 0, 0, 0];
  if (!m.companies) m.companies = {};
  if (!m.fallen) m.fallen = [];
  if (!m.builds) m.builds = [];
  if (!m.crewV) { m.staffed = (m.shafts || []).slice(); m.crewV = 1; }
  while (m.staffed.length < (m.shafts || []).length) m.staffed.push(m.shafts[m.staffed.length]);
  if (!m.crewFix) m.crewFix = [];
  // crews used to be set as a number of miners per shaft; now each shaft has a priority, heroes can be
  // placed at a shaft, and a shaft can take a set number of company hands
  if (m.crewV < 2) {
    m.minePrio = (m.shafts || []).map((L, i) => (m.crewFix[i] == null ? 2 : m.crewFix[i] > 0 ? 3 : 0));
    m.handsAt = []; m.focusCrew = m.digFocus ? m.crewFix.slice() : null; m.crewFix = []; m.crewV = 2;
  }
  if (!m.minePrio) m.minePrio = [];
  if (!m.handsAt) m.handsAt = [];
  if (!m.horrors) m.horrors = [];
  if (!m.motherHold) m.motherHold = randomHoldName(Math.random);
  if (!m.holdNames) m.holdNames = {};
  if (!m.holds) m.holds = {};
  for (let k = 1; k <= (m.holdNo || 1); k++) if (!m.holdNames[k]) m.holdNames[k] = randomHoldName(Math.random, [m.motherHold, ...Object.values(m.holdNames)]);
  if (!m.holds[m.holdNo || 1]) m.holds[m.holdNo || 1] = { no: m.holdNo || 1, name: m.holdNames[m.holdNo || 1], mountain: m.mountain, founded: (m.holdNo || 1) === 1 ? m.created : null, founderName: m.founder ? m.founder.name : null, founderId: m.founder ? m.founder.dwarfId : null, from: (m.holdNo || 1) === 1 ? m.motherHold : null, start: { raidsWon: 0, raidsLost: 0, masterworks: 0, executions: 0, horns: 0 }, end: null };
  for (const d of m.dwarves || []) if (!d.span) d.span = lifeSpan(Math.random, d.trait);
  // wounds and marks came later: describe the wounds heroes carry now, and let old injuries leave their marks
  for (const d of m.dwarves || []) {
    if (d.hurt && !d.hurt.wound) d.hurt.wound = W.makeWound(W.causeKeyFromText(d.hurt.cause, d.role), !!d.hurt.grave, Math.random);
    if (!d.pastMarks) {
      d.pastMarks = true;
      const past = Math.min(3, Math.max(0, ((d.deeds || {}).wounds || 0) - (d.hurt ? 1 : 0)));
      for (let k = 0; k < past; k++) {
        const key = d.role === 'guard' ? W.foeFamily((LAYERS[Math.max(0, Math.min(LAYERS.length - 1, (m.depth || 1) - 1))].foes || [])[0]) : (W.WORK_CAUSE[d.role] || 'fall');
        W.rollMark(d, W.makeWound(key, Math.random() < 0.3, Math.random), Math.random, m.lastSeen || Date.now());
      }
    }
  }
  if (!m.buffs) m.buffs = [];
  foldRoles(m);
  if (m.aim && !(m.aim.k === 'shaft' ? m.shafts[m.aim.id] != null : ROOM[m.aim.id])) m.aim = null;
  m.prisoners = (m.prisoners || []).map((p, k) => p.offers ? p : { id: 1000 + k, foe: p.foe, layer: 0, at: now(), until: p.until, offers: ['plans', 'stash', 'seam'], asked: false });
  while (m.bars.length < NAMED_LAYERS) m.bars.push(0);
  // companies chartered before a charter brought its first hands get them now, once
  if (!m.foundingHands) {
    m.foundingHands = true;
    for (const [role, c] of Object.entries(m.companies || {})) {
      const add = Math.max(0, Math.min(CHARTER_HANDS - c.workers, handRoom(m)));
      if (add) { c.workers += add; addLedger(m, `${add} founding hand${add > 1 ? 's' : ''} join${add > 1 ? '' : 's'} the ${companyName(m, role)}, as its charter promised.`); }
    }
  }
  return m;
}

// the twelve old trades were folded into five: heroes take up the trade their old one became,
// and companies of folded trades join that trade's company (every company chooses its perks afresh)
function foldRoles(m) {
  if (m.rolesV >= 1) return;
  m.rolesV = 1;
  let heroes = 0;
  for (const d of m.dwarves || []) {
    const to = roleOf(d.role);
    if (to !== d.role) { d.role = to; heroes++; }
    const lr = d.deeds && d.deeds.ledRoles;
    if (lr) { const n = {}; for (const [k, v] of Object.entries(lr)) n[roleOf(k)] = (n[roleOf(k)] || 0) + v; d.deeds.ledRoles = n; }
  }
  const out = {};
  const had = Object.entries(m.companies || {}).sort(([a], [b]) => (roleOf(a) === a ? 0 : 1) - (roleOf(b) === b ? 0 : 1));
  for (const [role, c] of had) {
    const to = roleOf(role), t = out[to];
    if (!t) out[to] = { ...c, perks: [] };
    else { t.workers += c.workers; if (t.master == null) t.master = c.master; if (c.founded && (!t.founded || c.founded < t.founded)) t.founded = c.founded; }
  }
  const merged = had.length - Object.keys(out).length, perks = had.some(([, c]) => (c.perks || []).some((k) => k != null));
  m.companies = out;
  if (m.quotas) { const q = {}; for (const [k, v] of Object.entries(m.quotas)) { const to = roleOf(k); q[to] = k === 'brewer' ? Math.max(q[to] || 0, v) : (q[to] || 0) + v; } m.quotas = q; }
  if (heroes || merged || perks) addLedger(m, `The clan's trades are reckoned anew: miners, smiths, farmers, guards and skalds.${heroes ? ` ${heroes} hero${heroes > 1 ? 'es take' : ' takes'} up the trade nearest their old one.` : ''}${merged ? ` Companies of the same trade join together.` : ''}${perks ? ' Each company may choose its perks afresh.' : ''}`);
}

// ---------- Rates ----------
export const tavernCap = (meta) => ECON.tavern[0] + ECON.tavern[1] * meta.rooms.tavern;
export const hallSpirits = (meta) => ECON.hall * meta.rooms.greathall;
export function renownMult(meta) { return 1 + 0.1 * meta.renown; }
// renown also speeds digging, with diminishing returns
export const renownDig = (meta) => 1 + 0.12 * Math.sqrt(meta.renown);
// strength of a role: named heroes (by level) plus company workers
function rolePower(meta, role, morale) {
  let p = meta.dwarves.filter((d) => d.role === role).reduce((a, d) => a + dwarfPower(meta, d, morale), 0);
  const c = meta.companies && meta.companies[role];
  if (c) p += c.workers * WORKER_POWER * companyMult(meta, role);
  return p;
}
export function rates(meta) {
  curMeta = meta;
  const ds = meta.dwarves;
  const pop = population(meta);
  const m0 = 1; // morale guess for trait effects in the supply sums
  // food and ale: every hero eats and drinks a full share, every company hand a quarter of one
  const farmP = rolePower(meta, 'farmer', m0);
  const farm = farmOutput(meta, farmP);
  const foodNeed = mouths(meta);
  const foodSupply = 4 + farm.made.food;
  const foodFrac = Math.min(1, foodSupply / Math.max(1, foodNeed));
  // farmers brew as well as grow; barley from the farms adds the last 30%
  const aleSupply = aleFull(meta, farmP) * (0.7 + 0.3 * farm.frac.grain);
  const aleNeed = aleWanted(meta);
  const aleFrac = Math.min(1, aleSupply / Math.max(1, aleNeed));
  // the tavern: ale plus the skalds' songs
  const ent = rolePower(meta, 'skald', m0);
  const cheer = (meta.rooms.tavern * 2 + 3 * ent + 5 * meta.rooms.greathall) * aleFrac * (1 + artSum(meta, 'cheer') + perkSum(meta, 'cheer')) * (1 + 0.3 * farm.frac.honey) * (fsk(meta, 'brewer') ? 1.1 : 1);
  const tavernBonus = meta.rooms.tavern ? tavernCap(meta) * (1 - Math.exp(-cheer / (10 + pop / 4))) : 0;
  const herbs = Math.min(0.1, 0.02 * favorLevel(meta, 'elf'));
  const holdMarks = holdMarkEffects(meta);
  const morale = Math.max(0.3, 0.55 + 0.3 * foodFrac + 0.3 * aleFrac + tavernBonus + hallSpirits(meta) + herbs + Math.min(0.12, buffSum(meta, 'cheer')) + tombMorale(meta) + holdMarks.cheer);
  const fed = 0.3 * foodFrac;
  const miners = rolePower(meta, 'miner', morale), smiths = rolePower(meta, 'smith', morale), guards = rolePower(meta, 'guard', morale);
  // miners turn up gems and relics as they dig (a tenth as well as a prospector once did, for gems)
  const prospectors = 0.1 * miners;
  const global = morale * renownMult(meta);
  const mineMult = (1 + (fsk(meta, 'miner') ? 0.15 : 0) + 0.08 * runeLv(meta, 'delve') + relicSum(meta, 'ore') + artSum(meta, 'ore') + perkSum(meta, 'ore') + buffSum(meta, 'ore')) * mod(meta, 'ore');
  // miners spread over the open shafts, deepest first, up to each shaft's room for workers
  // every open shaft has a hand at it (the Topsoil shaft a second, once widened a little)
  const base = meta.shafts.map((L, i) => 1 + (i === 0 && L >= 3 ? 1 : 0));
  // gold: the clan always sells its richest ore, so gold counts the miners as if placed for the most of it
  const gCrew = base.slice();
  { let gl = miners; for (let i = meta.shafts.length - 1; i >= 0 && gl > 0; i--) { const room = Math.max(0, shaftSpots(meta.shafts[i]) - gCrew[i]); const n = Math.min(room, gl); gCrew[i] += n; gl -= n; } }
  const goldOreH = meta.shafts.map((L, i) => (gCrew[i] * ORE_PER_MINER * shaftMult(L) + cartOre(i, L)) * shaftDouble(L) * mineMult * global);
  // the ore for the furnaces and the masons follows where the miners actually work
  const place = placeMiners(meta, morale, base), { crew, idle: idleMiners } = place;
  const oreH = meta.shafts.map((L, i) => (crew[i] * ORE_PER_MINER * shaftMult(L) + haulOre(i, L)) * shaftDouble(L) * mineMult * global);
  const ore = oreH.map((o) => o / 3600);
  const totalOreH = oreH.reduce((a, b) => a + b, 0);
  // the smelter: bars from ore (it uses slag and offcuts, so gold isn't reduced)
  const S = meta.rooms.smelter;
  const smeltMult = (fsk(meta, 'smith') ? 1.25 : 1) * (1 + 0.1 * runeLv(meta, 'smelt')) * (1 + relicSum(meta, 'smelt') + perkSum(meta, 'smelt')) * mod(meta, 'smelt');
  const barsH = S ? Math.min(totalOreH / 2, (S * 5 + smiths * 6) * (1 + 0.04 * S) * smeltMult * morale) : 0;
  const bars = Array(NAMED_LAYERS).fill(0);
  // the smelter shares its fires evenly between the metals being mined (each limited by its own ore)
  { const byM = {}; oreH.forEach((o, i) => { const m = metalOf(i); byM[m] = (byM[m] || 0) + o / 2; });
    let left = barsH, ms = Object.keys(byM).filter((m) => byM[m] > 0).sort((x, y) => byM[x] - byM[y]);
    // a favoured metal gets about 60% of the fires (as far as its ore allows)
    const want = aimMetal(meta) ?? meta.smeltFocus;
    const fav = want != null && byM[want] > 0 && ms.length > 1 ? String(want) : null;
    if (fav) { const n = Math.min(byM[fav], barsH * 0.6); bars[fav] += n / 3600; left -= n; byM[fav] -= n; ms = ms.filter((m) => m !== fav); }
    ms.forEach((m, k) => { const n = Math.min(byM[m], left / (ms.length - k)); bars[m] += n / 3600; left -= n; });
    if (fav && left > 0) { const n = Math.min(byM[fav], left); bars[fav] += n / 3600; } }
  const share = totalOreH ? barsH * ORE_PER_BAR / totalOreH : 0;
  const smeltCap = barsH * ORE_PER_BAR / 3600;
  const forgeMult = 1 + ECON.forge * meta.rooms.forge + ECON.smith * Math.min(smiths, ECON.smithCap);
  const goldMult = (forgeMult + (fsk(meta, 'smith') ? 0.1 : 0) + 0.06 * runeLv(meta, 'trade') + relicSum(meta, 'gold') + perkSum(meta, 'gold') + artSum(meta, 'gold') + buffSum(meta, 'sell')) * mod(meta, 'gold');
  const gold = goldOreH.reduce((a, o, i) => a + (o / 3600) * layerValue(i), 0) * goldMult * goldScaleAt(meta.depth);
  // building stone comes up with the ore
  const stone = [0, 0, 0, 0, 0];
  const masonMult = (fsk(meta, 'mason') ? 1.3 : 1) * (1 + perkSum(meta, 'stone'));
  const fine = 1 + perkSum(meta, 'fine') + (fsk(meta, 'mason') ? 0.15 : 0);
  oreH.forEach((o, i) => { const y = stoneYield(i); for (let k = 0; k < 5; k++) stone[k] += (o * y[k] * masonMult * (k >= 2 ? fine : 1)) / 3600; });
  // gems from every shaft (the Gem Caverns most) and the miners
  const keen = ds.filter((d) => d.trait === 'keen').length * 0.5;
  const gemsH = gemShaftH(meta) + 0.15 * Math.pow(prospectors + keen, 0.8);
  const gemMult = (1 + relicSum(meta, 'gems') + perkSum(meta, 'gems')) * mod(meta, 'gems') * (fsk(meta, 'prospector') ? 1.3 : 1);
  const gems = gemsH / 3600 * gemMult;
  const G = meta.rooms.guard;
  const mercs = Math.min(1, 0.1 * favorLevel(meta, 'human'));
  const defense = (1 + holdMarks.def) * (3 + 6 * G * Math.pow(1.12, G)) * (1 + 0.15 * guards) * (1 + 0.15 * runeLv(meta, 'ward')) * (1 + relicSum(meta, 'def') + artSum(meta, 'def') + perkSum(meta, 'def')) * mod(meta, 'def') * (1 + 0.3 * meta.rooms.gatehouse) * (1 + mercs) * (fsk(meta, 'warden') ? 1.3 : 1) * Math.max(0.5, 1 + buffSum(meta, 'def'));
  const threat = raidStrength(meta);
  // smiths craft; skalds sing and write
  const artisans = smiths, skalds = rolePower(meta, 'skald', morale), scribes = skalds, poets = skalds;
  const migrantsPerDay = migrantRate(meta, foodFrac, aleFrac, tavernBonus);
  return { ore, oreH, goldOreH, crew, idleMiners, place, gemMult, totalOre: totalOreH / 3600, smeltCap, share, bars, barsH, gold, gems, stone, morale, pop, beds: beds(meta), heroBeds: heroBeds(meta), bunks: bunks(meta), hands: handsOf(meta), foodNeed, foodSupply, foodFrac, aleSupply, aleNeed, aleFrac, cheer, tavernBonus, herbs, mercs, farm, fed, miners, smiths, guards, prospectors, artisans, skalds, scribes, poets, entertainers: ent, mineMult, goldMult, defense, threat, migrantsPerDay,
    relicChance: 0.0004 * Math.sqrt(miners) * (1 + relicSum(meta, 'gems')) * mod(meta, 'gems') * (fsk(meta, 'prospector') ? 1.3 : 1) };
}
export function raidStrength(meta) {
  const d = meta.depth;
  return 4 * Math.pow(2.2, d - 1) * Math.pow(1 + 0.02 * population(meta), 0.5) * mod(meta, 'threat') * jailMult(meta) * (1 - Math.min(0.4, buffSum(meta, 'calm')));
}

// ---------- Time passing ----------
// Live play: everything goes straight into the treasury.
export function tick(meta, dt, rand = Math.random) {
  const r = rates(meta);
  gainRates(meta, r, dt + hornOverlap(meta, dt));
  xpTick(meta, dt);
  craftTick(meta, r, dt, rand);
  libraryTick(meta, r, dt, rand);
  farmTick(meta, r, dt);
  migrantTick(meta, r, dt, rand);
  r.peril = perilTick(meta, r, dt, rand);
  r.built = tickBuilds(meta);
  r.trinkets = trinketTick(meta, rand);
  r.tales = talesTick(meta, rand);
  return r;
}
function gainRates(meta, r, dt, into = meta) {
  into.gold += r.gold * dt;
  into.gems += r.gems * dt;
  for (let i = 0; i < NAMED_LAYERS; i++) into.bars[i] += r.bars[i] * dt;
  if (!into.stone) into.stone = [0, 0, 0, 0, 0];
  for (let k = 0; k < 5; k++) into.stone[k] += r.stone[k] * dt;
  if (into === meta) { meta.stats.goldEarned += r.gold * dt; meta.stats.goldHold += r.gold * dt; }
}
function xpTick(meta, dt) {
  const k = (1 + 0.08 * runeLv(meta, 'kin')) * (1 + relicSum(meta, 'xp') + artSum(meta, 'xp')) * libraryXp(meta) * (fsk(meta, 'lore') ? 1.2 : 1);
  const kb = k * Math.max(0.5, 1 + buffSum(meta, 'xp'));
  for (const d of meta.dwarves) d.xp += (dt / 60) * kb * (d.trait === 'tireless' ? 1.5 : 1) * (1 + markEffects(meta, d).xp);
}
// Away: the hold works for up to the storeroom limit; the haul waits to be collected.
export function away(meta, seconds, rand = Math.random) {
  if (seconds < 60) { tick(meta, Math.max(0, seconds), rand); return null; }
  const cap = capHours(meta) * 3600;
  const worked = Math.min(seconds, cap);
  reviewAim(meta);
  const r = awayRates(meta, worked);
  const p = meta.pending || (meta.pending = { gold: 0, gems: 0, bars: Array(NAMED_LAYERS).fill(0), stone: [0, 0, 0, 0, 0], secs: 0, away: 0, raids: [], relics: [], levels: [], migrants: 0 });
  if (!p.stone) p.stone = [0, 0, 0, 0, 0];
  if (p.migrants == null) p.migrants = 0;
  for (const k of ['crafted', 'caravans', 'books', 'artifacts', 'masterworks']) if (!p[k]) p[k] = k === 'crafted' ? {} : k === 'masterworks' ? 0 : [];
  const before = meta.dwarves.map(dwarfLevel);
  const horn = hornOverlap(meta, seconds, worked);
  gainRates(meta, r, worked + horn, p);
  p.secs += worked; p.away += seconds;
  if (horn) p.horn = (p.horn || 0) + horn;
  xpTick(meta, seconds);
  meta.dwarves.forEach((d, k) => { const L = dwarfLevel(d); if (L > before[k]) p.levels.push({ name: d.name, level: L }); });
  // the craft hall and library work too (from what is in store now plus what was smelted)
  for (let i = 0; i < NAMED_LAYERS; i++) meta.bars[i] += p.bars[i];
  const before2 = { mw: meta.stats.masterworks || 0, arts: meta.artifacts.length, books: (meta.books || []).reduce((a, b) => a + b, 0) };
  const made = craftTick(meta, r, worked, rand);
  for (const [id, n] of Object.entries(made)) p.crafted[id] = (p.crafted[id] || 0) + n;
  libraryTick(meta, r, worked, rand);
  farmTick(meta, r, worked);
  p.migrants += migrantTick(meta, r, seconds, rand);
  if (!p.built) p.built = [];
  p.built.push(...tickBuilds(meta));
  if (!p.trinkets) p.trinkets = [];
  p.trinkets.push(...trinketTick(meta, rand));
  { const tt = talesTick(meta, rand); if (!p.tales) p.tales = { events: 0, auto: [], returned: [], ravens: [] }; p.tales.events += tt.events.length; p.tales.auto.push(...tt.auto); p.tales.returned.push(...tt.returned); p.tales.ravens.push(...tt.ravens); }
  if (!p.peril) p.peril = [];
  p.peril.push(...perilTick(meta, r, seconds, rand));
  p.masterworks += (meta.stats.masterworks || 0) - before2.mw;
  p.artifacts.push(...meta.artifacts.slice(before2.arts).map((a) => a.id));
  p.books.push((meta.books || []).reduce((a, b) => a + b, 0) - before2.books);
  for (let i = 0; i < NAMED_LAYERS; i++) { const used = Math.min(p.bars[i], meta.bars[i]); meta.bars[i] -= used; p.bars[i] = used; }
  // caravans come whether or not the clan is working
  p.caravans.push(...caravanCatchUp(meta, rand, p));
  // raids while away (roughly one every 2-3 hours)
  const n = Math.min(6, Math.floor(seconds / (6 * 3600) + rand())); // about four raids a day
  for (let k = 0; k < n && meta.depth >= 1; k++) p.raids.push(resolveRaid(meta, r, rand, p));
  // the miners may find relics
  const chance = 1 - Math.pow(1 - r.relicChance, worked / 3600);
  if (rand() < chance) { const rel = findRelic(meta, rand); if (rel) p.relics.push(rel.id); }
  return p;
}
export function collect(meta) {
  const p = meta.pending;
  if (!p) return null;
  meta.gold += p.gold; meta.gems += p.gems;
  for (let i = 0; i < NAMED_LAYERS; i++) meta.bars[i] += p.bars[i];
  for (let k = 0; k < 5; k++) meta.stone[k] += (p.stone || [])[k] || 0;
  meta.stats.goldEarned += p.gold; meta.stats.goldHold += p.gold;
  meta.pending = null;
  addLedger(meta, `Collected ${fmtShort(p.gold)} gold from ${fmtDur(p.secs)} of work.`);
  return p;
}

// ---------- Raids ----------
// raiders from this layer down are the great threats of the deep (cave trolls and worse)
export const DEEP_FOES = 2;
export const SAYING_GOOD = 'The Deep provides.';
export const SAYING_LOSS = 'The Deep demands its due.';
export const SAYING_STIR = 'Something stirs below.';
export const SAYING_CRY = 'By pick and hammer!';
// how likely the hold is to drive off a raid of a given strength
export const RAID_K = 2.2;
export function raidOdds(def, str) { const a = Math.pow(Math.max(1e-9, def), RAID_K), b = Math.pow(Math.max(1e-9, str), RAID_K); return Math.max(0.03, Math.min(0.97, a / (a + b))); }
export const GREAT_RAID = 2.5; // a great raid is about this much bigger than usual
function gauss(rand) { return Math.sqrt(-2 * Math.log(Math.max(1e-9, rand()))) * Math.cos(2 * Math.PI * rand()); }
export function resolveRaid(meta, r, rand = Math.random, pending = null) {
  const li = Math.max(0, meta.depth - 1 - Math.floor(rand() * Math.min(2, meta.depth)));
  const L = layer(li);
  const foe = L.foes[Math.floor(rand() * L.foes.length)];
  // raids vary: mostly near the usual size, sometimes a handful, now and then a great host
  let size = Math.exp(0.4 * gauss(rand));
  const great = rand() < 0.08;
  if (great) size *= 2 + rand();
  const strength = r.threat * size;
  const odds = raidOdds(r.defense, strength);
  const win = rand() < odds;
  const res = { foe, win, great, odds, size, layer: li, deep: li >= DEEP_FOES, strength: Math.round(strength), defense: Math.round(r.defense), at: now(), hurt: [], dead: [] };
  if (win) {
    const cc = captureChance(meta, odds);
    if (cc > 0 && rand() < cc) { const k = capture(meta, foe, li, rand, great && rand() < 0.5 ? 2 : 1); if (k) { res.captured = k; life(meta, 'captives', k); } }
    const loot = r.gold * 600 * (0.5 + rand()) * Math.sqrt(size);
    res.gold = Math.round(loot);
    res.gems = rand() < 0.35 ? 1 + Math.floor(rand() * 3) : 0;
    if (pending) { pending.gold += loot; pending.gems += res.gems; } else { meta.gold += loot; meta.gems += res.gems; meta.stats.goldEarned += loot; meta.stats.goldHold += loot; }
    meta.stats.raidsWon++;
    life(meta, 'raids'); if (great) { life(meta, 'great'); if (!meta.life.great1) { meta.life.great1 = 1; moment(meta, '⚔️', `The first great host broke on the gate of ${holdName(meta)}: ${foe}.`); } }
    for (const d of meta.dwarves) if (d.role === 'guard' && !isHurt(d)) deed(d, great ? 'great' : 'raids');
  } else {
    const pool = pending ? pending.gold : meta.gold;
    const loss = Math.min(pool * 0.1 * Math.min(2, size), r.gold * 3600 * size);
    res.lost = Math.round(loss);
    if (pending) pending.gold -= loss; else meta.gold -= loss;
    meta.stats.raidsLost++;
  }
  // the fighting hurts: guards most of all, and everyone when the raiders break through
  for (const d of meta.dwarves.slice()) {
    if (d.away) continue;
    const base = d.role === 'guard' ? (win ? 0.03 : 0.2) : (win ? 0 : 0.02);
    if (base && rand() < base * Math.min(2, size) * Math.min(1.5, depthDanger(meta)) * injuryResist(meta, d)) {
      const h = hurtHero(meta, d, `${win ? 'fighting off' : 'a raid by'} ${foe.toLowerCase()}`, rand, GRAVE.raid, 1, W.foeFamily(foe));
      if (h) (h.dead ? res.dead : res.hurt).push(d.name);
    }
  }
  const who = [res.hurt.length ? `${res.hurt.join(', ')} wounded` : '', res.dead.length ? `${res.dead.join(', ')} fell` : ''].filter(Boolean).join('; ');
  addLedger(meta, (res.win ? `${great ? 'A great host of ' : ''}${foe} attacked and were driven off (${Math.round(odds * 100)}% odds). Loot: ${fmtShort(res.gold)} gold${res.gems ? ` and ${res.gems} gems` : ''}${res.captured ? `. ${res.captured > 1 ? res.captured + ' were' : 'One was'} thrown in the jail` : ''}.` : `${great ? 'A great host of ' : ''}${foe} broke through (${Math.round(odds * 100)}% odds) and carried off ${fmtShort(res.lost)} gold. The Deep demands its due.`) + (who ? ` ${who}.` : ''));
  return res;
}
// live raids come every 25-50 minutes while the app is open
export function raidDue(meta) { return meta.depth >= 1 && now() >= meta.nextRaid; }
export function liveRaid(meta, rand = Math.random) {
  meta.nextRaid = now() + (60 + rand() * 60) * 60 * 1000;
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
    const c = shaftCost(i, meta.shafts[i]), b = shaftBars(i, meta.shafts[i]);
    if (meta.gold < c || meta.bars[b.metal] < b.bars) break;
    meta.gold -= c; meta.bars[b.metal] -= b.bars; meta.shafts[i]++; bought++;
  }
  if (bought && isAim(meta, 'shaft', i)) meta.aim = null;
  return bought;
}
export function shaftBulk(meta, i, n) {
  // cost of n levels (or as many as affordable when n = 'max')
  let L = meta.shafts[i], cost = 0, bars = 0, k = 0;
  const lim = n === 'max' ? 1000 : n, m = metalOf(i);
  while (k < lim) { const c = shaftCost(i, L + k), b = shaftBars(i, L + k).bars; if (n === 'max' && (cost + c > meta.gold || bars + b > meta.bars[m])) break; cost += c; bars += b; k++; }
  return { n: k, cost, bars, metal: m, ok: k > 0 && cost <= meta.gold && bars <= meta.bars[m] };
}
export function roomUnlocked(meta, id) { return meta.depth > ROOM[id].unlock; }
export function canUpgradeRoom(meta, id) {
  curMeta = meta;
  const L = meta.rooms[id];
  // locked rooms still say what they will cost, so the player can plan for them
  if (!roomUnlocked(meta, id)) return { ok: false, locked: true, gold: roomCost(id, L), bc: ROOM[id].grand ? grandBars(id, L) : roomBarCost(L, id), sc: ROOM[id].grand ? grandStone(id, L) : roomStoneCost(L, id), secs: buildTime(meta, id, L), why: `Reach ${layer(ROOM[id].unlock).name}` };
  if (ROOM[id].grand && L >= grandMax(id)) return { ok: false, max: true, why: 'Complete' };
  if (buildOf(meta, id)) return { ok: false, building: true, why: 'Under construction' };
  const gold = roomCost(id, L);
  const bc = ROOM[id].grand ? grandBars(id, L) : roomBarCost(L, id);
  const sc = ROOM[id].grand ? grandStone(id, L) : roomStoneCost(L, id);
  if (bc && bc.metal >= meta.depth) return { ok: false, gold, bc, sc, why: `Needs ${layer(bc.metal).metal} bars: dig deeper` };
  if (sc && stoneSource(sc.type) >= meta.depth) return { ok: false, gold, bc, sc, why: `Needs ${STONES[sc.type].name}: dig deeper` };
  const secs = buildTime(meta, id, L);
  if (secs && (meta.builds || []).length >= BUILD_CREWS + BUILD_QUEUE) return { ok: false, gold, bc, sc, secs, why: 'The builders are fully booked' };
  const ok = meta.gold >= gold && (!bc || meta.bars[bc.metal] >= bc.bars) && (!sc || meta.stone[sc.type] >= sc.n);
  return { ok, gold, bc, sc, secs };
}
// the first layer that yields each stone
export const stoneSource = (k) => [0, 1, 3, 4, 5][k];
export function upgradeRoom(meta, id) {
  const c = canUpgradeRoom(meta, id);
  if (!c.ok) return false;
  meta.gold -= c.gold;
  if (c.bc) meta.bars[c.bc.metal] -= c.bc.bars;
  if (c.sc) meta.stone[c.sc.type] -= c.sc.n;
  if (isAim(meta, 'room', id)) meta.aim = null;
  if (c.secs) { orderBuild(meta, id, c.secs); return 'building'; }
  meta.rooms[id]++;
  if (id === 'infirmary') infirmaryUpgraded(meta, meta.rooms[id] - 1, meta.rooms[id]);
  return true;
}
// a better infirmary speeds the healing of those already resting, not only of wounds to come
function infirmaryUpgraded(meta, from, to) {
  const f = (1 + 0.35 * from) / (1 + 0.35 * to), t = now();
  let n = 0;
  for (const d of meta.dwarves) if (d.hurt && d.hurt.until > t) { d.hurt.until = t + (d.hurt.until - t) * f; n++; }
  if (n) addLedger(meta, `The bigger infirmary eases ${n} wounded hero${n > 1 ? 'es' : ''}: they will be back on their feet sooner.`);
  return n;
}
// cost of buying up to n levels of a room at once (n = 'max': as many as you can afford)
// grand rooms (Gatehouse, Great Hall) are built one stage at a time
export function roomBulk(meta, id, n) {
  curMeta = meta;
  const room = ROOM[id];
  const lim = room.grand ? 1 : n === 'max' ? 500 : n;
  let L = meta.rooms[id], gold = 0, k = 0;
  const bars = Array(NAMED_LAYERS).fill(0), stone = [0, 0, 0, 0, 0];
  while (k < lim) {
    if (room.grand && L >= grandMax(id)) break;
    if (k > 0 && buildTime(meta, id, L)) break; // a timed level is bought on its own
    if (buildOf(meta, id)) break;
    const g = roomCost(id, L);
    const bc = room.grand ? grandBars(id, L) : roomBarCost(L, id);
    const sc = room.grand ? grandStone(id, L) : roomStoneCost(L, id);
    if (bc && bc.metal >= meta.depth) break;
    if (sc && stoneSource(sc.type) >= meta.depth) break;
    if (n === 'max' && (gold + g > meta.gold || (bc && bars[bc.metal] + bc.bars > meta.bars[bc.metal]) || (sc && stone[sc.type] + sc.n > meta.stone[sc.type]))) break;
    gold += g; if (bc) bars[bc.metal] += bc.bars; if (sc) stone[sc.type] += sc.n;
    L++; k++;
    if (buildTime(meta, id, L - 1)) break;
  }
  return { n: k, gold, bars, stone };
}
export function upgradeRoomN(meta, id, n) {
  let k = 0;
  const lim = ROOM[id].grand ? 1 : n === 'max' ? 500 : n;
  while (k < lim) { const done = upgradeRoom(meta, id); if (!done) break; k++; if (done === 'building') break; }
  return k;
}
export function hire(meta, role, rand = Math.random) {
  if (!heroRoom(meta)) return null;
  const c = recruitCost(meta);
  if (meta.gold < c) return null;
  meta.gold -= c;
  const d = makeDwarf(meta, rand, role);
  meta.dwarves.push(d); meta.stats.hired = (meta.stats.hired || 0) + 1;
  addLedger(meta, `${d.name} joins the clan as a ${roleName(role).toLowerCase()}.`);
  return d;
}
export function setRole(meta, id, role) { const d = meta.dwarves.find((x) => x.id === id); if (d && ROLE[role]) d.role = role; }

// ---------- Digging ----------
export function digTime(meta, i) {
  return digTimeBase(i) * Math.pow(0.96, runeLv(meta, 'haste')) * (1 - Math.min(0.5, relicSum(meta, 'dig'))) / renownDig(meta);
}
export function canDig(meta) {
  if (meta.dig) return { ok: false, why: 'Already digging' };
  const i = meta.depth;
  const c = digCost(i);
  return { ok: meta.gold >= c.gold && c.need.every(([m, n]) => meta.bars[m] >= n), c, i };
}
export function startDig(meta) {
  const d = canDig(meta);
  if (!d.ok) return false;
  meta.gold -= d.c.gold; for (const [m, n] of d.c.need) meta.bars[m] -= n;
  const t = now();
  meta.dig = { layer: d.i, startAt: t, endAt: t + digTime(meta, d.i) * 1000 };
  if (meta.digFocus) { meta.digFocus = false; meta.focusCrew = null; meta.smeltFocus = null; addLedger(meta, 'The dig is under way; the miners return to their usual places.'); }
  addLedger(meta, `The clan begins digging toward ${layer(d.i).name}.`);
  return true;
}
// a long dig breaks into something worth having a quarter, a half and three quarters of the way down
export const DIG_FINDS = [0.25, 0.5, 0.75];
export const DIG_FIND_MIN = 4 * 86400; // only digs of four days or more
const FINDS = [
  { k: 'vault',  t: (g, x) => `The diggers broke into a forgotten vault of the old kings: ${fmtShort(g)} gold${x}.` },
  { k: 'gems',   t: (g, x) => `The diggers cracked open a geode the size of a cart: ${fmtShort(g)} gold in crystal${x}.` },
  { k: 'hall',   t: (g, x) => `The diggers found a buried dwarf-hall, its stone already dressed: ${fmtShort(g)} gold${x}.` },
  { k: 'seam',   t: (g, x) => `The diggers struck a rich seam on the way down: ${fmtShort(g)} gold${x}, and the miners are fired up (+15% ore for a day).` },
];
export function digFindsDue(meta) {
  const d = meta.dig;
  if (!d || (d.endAt - d.startAt) / 1000 < DIG_FIND_MIN) return 0;
  const prog = (now() - d.startAt) / (d.endAt - d.startAt);
  return DIG_FINDS.filter((p) => prog >= p).length - (d.finds || 0);
}
export function nextDigFind(meta) {
  const d = meta.dig;
  if (!d || (d.endAt - d.startAt) / 1000 < DIG_FIND_MIN || (d.finds || 0) >= DIG_FINDS.length) return null;
  return d.startAt + (d.endAt - d.startAt) * DIG_FINDS[d.finds || 0];
}
export function digFinds(meta, rand = Math.random) {
  const out = [];
  while (digFindsDue(meta) > 0) {
    const d = meta.dig, k = d.finds || 0;
    d.finds = k + 1;
    const r = rates(meta);
    // gold worth some hours of the hold's income (more the further down), gems, and stone of the deepest kind it cuts
    const gold = Math.round(r.gold * 3600 * (6 + 3 * k));
    const gems = 2 + meta.depth + k * 2;
    const st = Math.max(0, ...[0, 1, 2, 3, 4].filter((t) => stoneSource(t) < meta.depth));
    const stone = Math.round(r.stone[st] * 3600 * 12);
    const F = FINDS[Math.floor(rand() * FINDS.length)];
    meta.gold += gold; meta.gems += gems; meta.stone[st] += stone;
    meta.stats.goldEarned += gold; meta.stats.goldHold = (meta.stats.goldHold || 0) + gold;
    if (F.k === 'seam') addBuff(meta, 'ore', 0.15, 24, 'A rich seam');
    const extra = `, ${gems} gems${stone ? ` and ${fmtShort(stone)} ${STONES[st].name.toLowerCase()}` : ''}`;
    const text = F.t(gold, extra);
    addLedger(meta, text); moment(meta, '💎', `On the way to ${layer(d.layer).name}: ${text.charAt(0).toLowerCase() + text.slice(1)}`);
    out.push({ text, gold, gems, stone, st });
  }
  return out;
}
// returns { layer, relic, finds } when a dig finishes
export function checkDig(meta, rand = Math.random) {
  if (!meta.dig || now() < meta.dig.endAt) return null;
  const finds = digFinds(meta, rand);
  const i = meta.dig.layer;
  meta.dig = null;
  meta.depth = Math.max(meta.depth, i + 1);
  while (meta.shafts.length < meta.depth) meta.shafts.push(0);
  meta.shafts[i] = Math.max(1, meta.shafts[i]);
  meta.staffed = meta.staffed || []; meta.staffed[i] = meta.shafts[i];
  meta.stats.deepest = Math.max(meta.stats.deepest, meta.depth);
  addLedger(meta, `Broke through into ${layer(i).name}! ${layer(i).metal} veins glitter in the dark.`);
  life(meta, 'layers'); moment(meta, '⛏', `Broke through into ${layer(i).name}.`);
  for (const d of meta.dwarves) if (d.role === 'miner' && !isHurt(d)) { deed(d, 'layers'); d.deeds.deepest = layer(i).name; }
  const relic = i < NAMED_LAYERS ? findRelic(meta, rand, i) : null;
  const news = { layer: i, relic, finds };
  (meta.walls = meta.walls || []).push(news); // the player has yet to break through and see it: kept even if they leave first
  return news;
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
// how long the horn doubles the hold's output (runes and relics lengthen it)
export const hornHaulSecs = (meta) => 1800 * (1 + 0.1 * runeLv(meta, 'horn') + relicSum(meta, 'horn'));
// seconds of the horn's double shift still to run
export const hornLeft = (meta) => Math.max(0, ((meta.horn && meta.horn.until) || 0) - now()) / 1000;
// of the `dt` seconds ending at `end` (or the first `worked` of them), how many fell inside the double shift
function hornOverlap(meta, dt, worked = dt) {
  const u = (meta.horn && meta.horn.until) || 0, t0 = now() - dt * 1000;
  return Math.max(0, Math.min(u, t0 + worked * 1000) - t0) / 1000;
}
export function soundHorn(meta) {
  if (!hornReady(meta)) return null;
  const secs = hornHaulSecs(meta);
  meta.horn.until = now() + secs * 1000;
  meta.horn.readyAt = now() + hornCooldown(meta);
  meta.stats.horns++;
  const res = { secs, hurried: hurryBuild(meta) };
  addLedger(meta, `The war horn sounds! Every hand works a double shift: twice the gold, bars, stone and gems for ${fmtDur(secs)}.`);
  return res;
}
// a rich vein (only while watching): at least twenty minutes of what the mines bring in (gold, bars and stone), and often gems
export const VEIN_SECS = 1200;
// a young hold's veins are far richer and come more often, fading as the hold earns its first gold
export const VEIN_YOUNG = { boost: 12, fade: 3500, until: 10000 };
const holdGold = (meta) => meta.stats.goldHold ?? meta.stats.goldEarned ?? 0;
export const veinBoost = (meta) => 1 + VEIN_YOUNG.boost / (1 + (holdGold(meta) / VEIN_YOUNG.fade) ** 2);
// seconds until the next vein shows (first: the first one after opening the hold)
export function veinGap(meta, first = false, rand = Math.random) {
  const [a, b] = holdGold(meta) < VEIN_YOUNG.until ? (first ? [30, 30] : [90, 90]) : (first ? [60, 120] : [240, 180]);
  return a + rand() * b;
}
// (while the war horn sounds, the mines work double, and so does the vein)
export function tapVein(meta, rand = Math.random) {
  const r = rates(meta);
  const horn = hornLeft(meta) > 0, x = horn ? 2 : 1, work = VEIN_SECS * veinBoost(meta), secs = work * x;
  const gold = r.gold * secs;
  const gems = (rand() < 0.5 ? 1 + Math.floor(rand() * (1 + meta.depth / 3)) : 0) * x;
  let bars = 0, stone = 0;
  for (let i = 0; i < NAMED_LAYERS; i++) { const b = (r.bars[i] || 0) * secs; meta.bars[i] += b; bars += b; }
  for (let k = 0; k < r.stone.length; k++) { const sn = (r.stone[k] || 0) * secs; meta.stone[k] += sn; stone += sn; }
  meta.gold += gold; meta.gems += gems; meta.stats.goldEarned += gold; meta.stats.goldHold += gold; meta.stats.veins++;
  return { gold, gems, bars, stone, horn, work };
}
// what the vein gave, in words: `work` is its length before the horn doubles it, and gems are luck on top
export function veinText(v) {
  const got = [`${fmtShort(v.gold)} gold`, v.bars >= 1 && `${fmtShort(v.bars)} bars`, v.stone >= 1 && `${fmtShort(v.stone)} stone`].filter(Boolean).join(', ');
  return `A rich vein! ${got}: about ${sayDur(v.work)} of the mines’ work${v.horn ? ', doubled by the war horn' : ''}.${v.gems ? ` And ${v.gems} gem${v.gems > 1 ? 's' : ''}!` : ''}`;
}

// ---------- New hold (prestige) ----------
export const PRESTIGE_DEPTH = 6;
export const renownGain = (meta) => (meta.depth < PRESTIGE_DEPTH ? 0 : Math.round((meta.depth - 5) ** 2 + Math.max(0, Math.log10(Math.max(1, meta.stats.goldHold)) - 6)));
export function foundHold(meta, mountain, founder = null) {
  const gain = renownGain(meta);
  if (!gain) return false;
  const t = now();
  meta.renown += gain;
  endHoldRecord(meta);
  const fromHold = holdName(meta);
  meta.holdNo++;
  meta.holdNames = meta.holdNames || {};
  meta.holdNames[meta.holdNo] = (founder && founder.holdName) || randomHoldName(Math.random, Object.values(meta.holdNames));
  meta.mountain = mountain;
  meta.gold = START_GOLD * (1 + meta.renown); meta.bars = Array(NAMED_LAYERS).fill(0); meta.bars[0] = START_COPPER; meta.stone = [START_STONE, 0, 0, 0, 0];
  meta.companies = {}; // the companies stay behind; the heroes come along
  meta.depth = 1; meta.shafts = [1]; meta.dig = null; meta.pending = null;
  meta.rooms = Object.fromEntries(ROOMS.map((r) => [r.id, r.start || 0]));
  meta.slots = []; meta.walls = []; meta.stock = {}; meta.prisoners = []; meta.plots = []; meta.buffs = []; meta.builds = []; meta.staffed = [1]; meta.crewFix = []; meta.minePrio = []; meta.handsAt = []; meta.focusCrew = null; meta.smeltFocus = null; meta.digFocus = false; meta.aim = null;
  for (const d of meta.dwarves) delete d.shaft;
  for (const d of meta.dwarves) d.hurt = null;
  meta.horn.readyAt = t;
  meta.stats.goldHold = 0;
  meta.nextRaid = t + 15 * 60 * 1000;
  // the whole clan comes along (the halls just need rebuilding before anyone new can join)
  if (founder) makeFounder(meta, founder);
  startHoldRecord(meta, fromHold);
  addLedger(meta, `${founder ? meta.founder.name + ' leads' : 'The clan sets out'} to found a new hold beneath ${MOUNTAIN[mountain].name}. Renown +${gain}. By pick and hammer!`);
  return gain;
}

// ---------- Ledger and formatting ----------
// one layer's name starts with "The": a sentence that puts "the" in front of it says it once ("_" inside a tale: token)
export const oneThe = (s) => String(s).replace(/(?<![A-Za-z])([Tt]he)[ _]The(?![A-Za-z])/g, '$1');
// lifetime counters, kept across holds (read by the Deeds of the Hold; they change nothing in the hold)
// how a death reads in the chronicle
export const fellText = (cause) => (/^old age/.test(cause) ? 'died of old age, full of years' : /^lost on the road/.test(cause) ? `was ${cause}` : `fell to ${cause}`);
export function life(meta, k, n = 1) { meta.life = meta.life || {}; meta.life[k] = (meta.life[k] || 0) + n; }
// the hold's great moments: a permanent history, unlike the ledger
export function moment(meta, icon, text) {
  meta.moments = meta.moments || [];
  meta.moments.push({ t: now(), hold: meta.holdNo, icon, text: oneThe(text) });
  if (meta.moments.length > 600) meta.moments = meta.moments.slice(-600);
}
export function addLedger(meta, text) {
  meta.ledger.push({ t: now(), text: oneThe(text) });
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
// a length in friendly words, to the nearest five minutes: "4 hours 20 minutes"
export function sayDur(sec) {
  const t = Math.max(5, Math.round(sec / 300) * 5), h = Math.floor(t / 60), m = t % 60;
  return [h && `${h} hour${h > 1 ? 's' : ''}`, m && `${m} minutes`].filter(Boolean).join(' ');
}

// =====================================================================
// Crafting
// =====================================================================
export const QUALITY = ['Common', 'Fine', 'Superior', 'Exceptional', 'Masterwork'];
const QMULT = [1, 1.5, 2.2, 3.2, 6];
export const GOODS = [
  { id: 'pots',     name: 'Copper pots',        metal: 0, bars: 4,  time: 600,   kind: 'tools' },
  { id: 'bangles',  name: 'Copper bangles',     metal: 0, bars: 3,  time: 900,   kind: 'jewelry' },
  { id: 'tools',    name: 'Iron tools',         metal: 1, bars: 4,  time: 900,   kind: 'tools' },
  { id: 'axes',     name: 'Iron axes',          metal: 1, bars: 6,  time: 1200,  kind: 'weapons' },
  { id: 'mail',     name: 'Iron mail',          metal: 1, bars: 10, time: 2400,  kind: 'armor' },
  { id: 'statues',  name: 'Granite statues',    metal: 1, bars: 3,  time: 3600,  kind: 'stone' },
  { id: 'cutgems',  name: 'Cut gems',           metal: 2, bars: 3,  time: 1200,  kind: 'jewelry', gems: 1 },
  { id: 'goblets',  name: 'Silver goblets',     metal: 3, bars: 5,  time: 1800,  kind: 'fine' },
  { id: 'rings',    name: 'Silver rings',       metal: 3, bars: 3,  time: 1800,  kind: 'jewelry', gems: 1 },
  { id: 'blades',   name: 'Starsilver blades',  metal: 4, bars: 6,  time: 3600,  kind: 'weapons' },
  { id: 'circlets', name: 'Starsilver circlets', metal: 4, bars: 4, time: 3600,  kind: 'jewelry', gems: 2 },
  { id: 'plate',    name: 'Emberite plate',     metal: 5, bars: 12, time: 7200,  kind: 'armor' },
  { id: 'shields',  name: 'Rune-carved shields', metal: 6, bars: 8, time: 7200,  kind: 'weapons' },
  { id: 'lenses',   name: 'Voidglass lenses',   metal: 7, bars: 5,  time: 7200,  kind: 'jewelry', gems: 3 },
  { id: 'crowns',   name: 'Deepheart crowns',   metal: 8, bars: 8,  time: 14400, kind: 'fine', gems: 5 },
  { id: 'linen',    name: 'Linen garments',     metal: 0, bars: 0,  time: 0,     kind: 'fine', farm: true },
  { id: 'ale',      name: 'Barrels of ale',     metal: 0, bars: 0,  time: 0,     kind: 'ale', farm: true },
];
export const GOOD = Object.fromEntries(GOODS.map((g) => [g.id, g]));
// a crafted good is worth several times the ore that went into it, with all of the hold's gold bonuses
export const CRAFT_MULT = 0.35; // gold per bar, per unit of layer value, before quality and prices
export const goodValue = (g, goldMult = 1) => (g.bars * layerValue(g.metal) * CRAFT_MULT * ECON.craft + (g.gems || 0) * 4) * goldMult;
export const craftSlots = (meta) => (meta.rooms.workshop ? Math.min(6, 1 + Math.floor(meta.rooms.workshop / ECON.benchEvery)) : 0);
export const goodUnlocked = (meta, g) => g.metal < meta.depth;
function bestLevel(meta, role) { return meta.dwarves.filter((d) => d.role === role).reduce((a, d) => Math.max(a, dwarfLevel(d)), 0); }
// chance of each quality for the clan's smiths
export function qualityOdds(meta) {
  const s = bestLevel(meta, 'smith') + (fsk(meta, 'artisan') ? 5 : 0);
  const mw = Math.min(0.012, 0.0002 + 0.00008 * s + 0.25 * perkSum(meta, 'mw')) * ((meta.stats && meta.stats.masterworks) ? 1 : 8), ex = 0.02 + 0.003 * s, sup = 0.08 + 0.005 * s, fine = 0.22 + 0.004 * s;
  return [Math.max(0, 1 - mw - ex - sup - fine), fine, sup, ex, mw];
}
const avgQ = (odds) => odds.reduce((a, p, k) => a + p * QMULT[k], 0);
// goods per hour one bench turns out
// bars an hour one bench works through
export function craftSpeed(meta, r = rates(meta)) {
  const L = meta.rooms.workshop;
  return L ? ECON.bench * (1 + ECON.benchLv * (L - 1)) * (1 + 0.15 * Math.pow(r.artisans, 0.6)) * Math.min(1.3, r.morale) * (fsk(meta, 'artisan') ? 1.2 : 1) * (1 + perkSum(meta, 'craft')) : 0;
}
export function benchRate(meta, r, g, speed = craftSpeed(meta, r), sharing = 1) {
  return speed / Math.max(1, g.bars) / 3600; // goods per second (bars permitting)
}
// goods an hour one bench can keep up, given the bars and gems coming in (or banked)
export function benchOutput(meta, r, g, speed = craftSpeed(meta, r), sharing = 1, gemSharing = 1, keep = keepBars(meta)) {
  let per = speed / Math.max(1, g.bars);
  const spare = meta.bars[g.metal] - keep[g.metal];
  if (spare < g.bars * per * 12) per = Math.min(per, Math.max((r.bars[g.metal] * 3600) / sharing, spare > g.bars * 3 ? per * 0.25 : 0) / g.bars);
  if (g.gems) {
    const free = meta.gems - gemReserve(meta);
    if (free < g.gems * per * 24) per = Math.min(per, (r.gems * 3600) / gemSharing / g.gems);
  }
  return Math.max(0, per);
}
// what an "automatic" slot makes: the good worth the most gold an hour that the bars and gems can keep up with
export function autoGood(meta, r = rates(meta), speed = craftSpeed(meta, r), avoid = [], gemUsers = 0) {
  let best = null, bv = 0;
  const keep = keepBars(meta);
  for (const g of GOODS) {
    if (g.farm || !goodUnlocked(meta, g) || avoid.includes(g.metal)) continue;
    if (meta.bars[g.metal] - keep[g.metal] < g.bars && r.bars[g.metal] * 3600 < g.bars) continue;
    if (g.gems && meta.gems - gemReserve(meta) < g.gems && r.gems * 3600 < g.gems) continue;
    const v = goodValue(g, r.goldMult) * benchOutput(meta, r, g, speed, 1, gemUsers + 1, keep);
    if (v > bv) { bv = v; best = g.id; }
  }
  return best;
}
// what each bench makes; Auto benches spread over different metals when they can
export function slotGoods(meta, r = rates(meta)) {
  const n = craftSlots(meta), out = Array(n).fill(null);
  const used = [];
  let gemUsers = 0;
  for (let k = 0; k < n; k++) if (meta.slots[k] && meta.slots[k] !== 'auto') { out[k] = meta.slots[k]; used.push(GOOD[out[k]].metal); if (GOOD[out[k]].gems) gemUsers++; }
  for (let k = 0; k < n; k++) if (!out[k]) {
    out[k] = autoGood(meta, r, undefined, used, gemUsers) || autoGood(meta, r, undefined, [], gemUsers);
    if (out[k]) { used.push(GOOD[out[k]].metal); if (GOOD[out[k]].gems) gemUsers++; }
  }
  return out;
}
export const slotGood = (meta, k, r) => slotGoods(meta, r)[k];
// about how much gold the benches make an hour, at the hold's usual prices
// (keep: the bars set aside, passed in to judge an upgrade without counting the bars its next level would hold back)
export function craftGoldH(meta, r = rates(meta), keep = keepBars(meta)) {
  const n = craftSlots(meta);
  if (!n) return 0;
  keepFix = keep;
  try { return craftGold(meta, r, keep, n); } finally { keepFix = null; }
}
let keepFix = null;
function craftGold(meta, r, keep, n) { return craftFlow(meta, r, keep, n).gold; }
// what the benches make an hour: goods, the bars and gems they use, and about what caravans pay for them
export function craftFlow(meta, r = rates(meta), keep = keepBars(meta), n = craftSlots(meta)) {
  const out = { gold: 0, goods: {}, bars: Array(NAMED_LAYERS).fill(0), gems: 0 };
  if (!n) return out;
  const speed = craftSpeed(meta, r), q = avgQ(qualityOdds(meta)), ids = slotGoods(meta, r);
  const gemUsers = ids.filter((x) => x && GOOD[x].gems).length;
  for (let k = 0; k < n; k++) {
    const g = ids[k] && GOOD[ids[k]];
    if (!g) continue;
    const sharing = ids.filter((x) => x && GOOD[x].metal === g.metal).length;
    const per = benchOutput(meta, r, g, speed, sharing, gemUsers, keep);
    out.goods[g.id] = (out.goods[g.id] || 0) + per;
    out.bars[g.metal] += per * g.bars; out.gems += per * (g.gems || 0);
    out.gold += per * goodValue(g, r.goldMult) * q * (1 + impression(meta)) * depotTerms(meta);
  }
  return out;
}
// about what caravans pay for what is already in the stockpile (at their usual prices)
export const stockWorth = (meta) => Object.values(meta.stock || {}).reduce((a, s0) => a + s0.value, 0) * (1 + impression(meta)) * depotTerms(meta);
// bars the crafters leave alone: enough for the next dig and the next level of every room
export function keepBars(meta) {
  if (keepFix) return keepFix;
  const keep = Array(NAMED_LAYERS).fill(0);
  if (!meta.dig) { const c = digCost(meta.depth); keep[c.metal] += c.bars; }
  for (const room of ROOMS) {
    if (!roomUnlocked(meta, room.id)) continue;
    const L = meta.rooms[room.id];
    if (room.grand && L >= grandMax(room.id)) continue;
    const bc = room.grand ? grandBars(room.id, L) : roomBarCost(L, room.id);
    if (bc && bc.metal < meta.depth) keep[bc.metal] += bc.bars;
  }
  // …and for a shaft the hold is saving for
  if (meta.aim && meta.aim.k === 'shaft') { const b = shaftBars(meta.aim.id, meta.shafts[meta.aim.id]); keep[b.metal] += b.bars; }
  return keep;
}
// gems the crafters leave alone: enough for the most expensive rune you could carve next
export function gemReserve(meta) {
  let most = 20;
  for (const R0 of RUNES) { const c = runeCost(meta, R0.id); if (c) most = Math.max(most, c.gems); }
  return meta.depth >= 3 ? most : 20;
}
export function craftTick(meta, r, dt, rand = Math.random) {
  const made = {};
  const n = craftSlots(meta);
  if (!n) return made;
  const speed = craftSpeed(meta, r);
  const odds = qualityOdds(meta), q = avgQ(odds);
  const keep = keepBars(meta);
  meta.craftCarry = meta.craftCarry || {};
  const ids = slotGoods(meta, r);
  for (let k = 0; k < n; k++) {
    const id = ids[k];
    if (!id) continue;
    const g = GOOD[id];
    if (!goodUnlocked(meta, g)) continue;
    // benches on the same metal share its bars
    const sharing = ids.filter((x) => x && GOOD[x].metal === g.metal).length;
    let want = (meta.craftCarry[k] || 0) + benchRate(meta, r, g, speed, sharing) * dt;
    let items = Math.floor(want);
    items = Math.min(items, Math.floor(Math.max(0, meta.bars[g.metal] - keep[g.metal]) / g.bars), g.gems ? Math.floor(Math.max(0, meta.gems - gemReserve(meta)) / g.gems) : Infinity);
    meta.craftCarry[k] = items < Math.floor(want) ? 0 : want - items;
    if (items <= 0) continue;
    meta.bars[g.metal] -= items * g.bars;
    if (g.gems) meta.gems -= items * g.gems;
    const st = meta.stock[id] || (meta.stock[id] = { n: 0, value: 0, mw: 0 });
    // masterworks are counted one by one; the rest by average quality
    let mw = 0;
    if (items < 60) { for (let j = 0; j < items; j++) if (rand() < odds[4]) mw++; } else mw = Math.round(items * odds[4] + (rand() - 0.5) * Math.sqrt(items * odds[4]) * 2);
    mw = Math.max(0, Math.min(items, mw));
    const base = goodValue(g, r.goldMult);
    st.n += items; st.mw += mw;
    st.value += base * ((items - mw) * (q - odds[4] * QMULT[4]) / Math.max(1e-9, 1 - odds[4]) + mw * QMULT[4]);
    made[id] = (made[id] || 0) + items;
    if (mw) {
      meta.stats.masterworks = (meta.stats.masterworks || 0) + mw;
      const maker = meta.dwarves.filter((d) => d.role === 'smith').sort((a, b) => b.xp - a.xp)[0];
      if (maker) deed(maker, 'mw', mw);
      if (now() - (meta.lastMwNote || 0) > 3600000) meta.lastMwNote = now(), addLedger(meta, `${maker ? maker.name : 'A smith'} crafted ${mw > 1 ? mw + ' masterwork ' + g.name.toLowerCase() : 'a masterwork ' + g.name.toLowerCase().replace(/s$/, '')}!`);
    }
    // a legendary artifact, now and then, from the clan's finest hands
    // (about one every few days per busy slot with a skilled master smith)
    const lead = bestLevel(meta, 'smith');
    if (lead >= 5 && g.metal >= 1) {
      const perHour = 0.00005 * (1 + lead / 15);
      if (rand() < 1 - Math.exp(-perHour * dt / 3600)) makeArtifact(meta, g, rand);
    }
  }
  return made;
}
// ---------- Artifacts ----------
const ART_WORDS = ['Dawn', 'Ember', 'Storm', 'Stone', 'Star', 'Deep', 'Iron', 'Gold', 'Frost', 'Thunder', 'Ash', 'Moon', 'Oath', 'Grief', 'Hearth', 'Echo'];
const ART_ENDS = ['breaker', 'song', 'warden', 'fall', 'heart', 'crown', 'bane', 'keeper', 'light', 'forge', 'call', 'brand'];
export const ART_STATS = ['gold', 'ore', 'def', 'cheer', 'xp', 'favor'];
export const ART_TEXT = { gold: (v) => `+${Math.round(v * 100)}% gold`, ore: (v) => `+${Math.round(v * 100)}% ore`, def: (v) => `+${Math.round(v * 100)}% defense`, cheer: (v) => `+${Math.round(v * 100)}% tavern cheer`, xp: (v) => `+${Math.round(v * 100)}% dwarf experience`, favor: (v) => `+${Math.round(v * 100)}% caravan prices` };
function makeArtifact(meta, g, rand) {
  const maker = meta.dwarves.filter((d) => d.role === 'smith').sort((a, b) => b.xp - a.xp)[0];
  const title = ART_WORDS[Math.floor(rand() * ART_WORDS.length)] + ART_ENDS[Math.floor(rand() * ART_ENDS.length)];
  const stat = ART_STATS[Math.floor(rand() * ART_STATS.length)];
  const a = { id: 'a' + (meta.nextArt = (meta.nextArt || 0) + 1), name: `“${title}”`, item: g.name.replace(/s$/, ''), maker: maker ? maker.name : 'an unknown smith', stat, v: Math.round((0.05 + rand() * 0.07 + 0.01 * g.metal) * 100) / 100, at: now(), hold: meta.holdNo };
  meta.artifacts.push(a);
  if (maker) { deed(maker, 'arts'); maker.deeds.artNames = [...(maker.deeds.artNames || []), a.name]; }
  addLedger(meta, `LEGENDARY: ${a.maker} has forged ${a.name}, a ${a.item.toLowerCase()} of unmatched craft! (${ART_TEXT[stat](a.v)} on display)`);
  life(meta, 'artifacts'); moment(meta, '✨', `${a.maker} forged ${a.name}, a legendary ${a.item.toLowerCase()}.`);
  return a;
}
export const museumSlots = (meta) => 2 * meta.rooms.museum;
export const displayed = (meta) => meta.artifacts.slice(0, museumSlots(meta));
export function artSum(meta, stat) { return displayed(meta).reduce((a, x) => a + (x.stat === stat ? x.v : 0), 0); }

// =====================================================================
// Caravans and trade (automatic)
// =====================================================================
export const PEOPLES = [
  { id: 'human', name: 'Human kingdoms', short: 'Humans', every: 14, color: '#3f7fd6', likes: { tools: 1.4, armor: 1.3, weapons: 1.1, fine: 1.1, jewelry: 0.9, stone: 0.8, ale: 0.6 }, unlock: 1, perk: 'Hire out mercenaries to guard your halls: +10% defense per favor (up to double).' },
  { id: 'dwarf', name: 'Dwarven kingdoms', short: 'Dwarves', every: 20, color: '#d9a13b', likes: { weapons: 1.45, armor: 1.4, stone: 1.25, tools: 1.0, fine: 1.0, jewelry: 0.8, ale: 1.3 }, unlock: 2, perk: 'Pay partly in rare bars; with favor 2+, kin sometimes stay to join your clan.' },
  { id: 'elf',   name: 'Elven realms',   short: 'Elves',   every: 30, color: '#3fbf8f', likes: { jewelry: 1.6, fine: 1.4, stone: 1.0, weapons: 0.5, armor: 0.4, tools: 0, ale: 0 }, unlock: 3, perk: 'Pay partly in gems; their herbs lift spirits (+2% per favor, up to 10%) and their lore speeds runes (−3% per favor).' },
];
export const PEOPLE = Object.fromEntries(PEOPLES.map((p) => [p.id, p]));
export const KINDS = ['tools', 'weapons', 'armor', 'jewelry', 'fine', 'stone'];
export const favorLevel = (meta, id) => Math.floor(Math.sqrt((meta.favor && meta.favor[id]) || 0));
export const peopleUnlocked = (meta, id) => meta.rooms.depot > 0 && meta.depth >= PEOPLE[id].unlock;
// each week every people craves one kind of good
export function seasonWant(id, t = now()) {
  const wk = Math.floor(t / (7 * 86400000));
  const k = (wk * 7 + id.length * 3 + (id === 'elf' ? 2 : 0)) % KINDS.length;
  let kind = KINDS[k];
  if (PEOPLE[id].likes[kind] < 0.6) kind = id === 'elf' ? 'jewelry' : 'fine';
  return kind;
}
export const impression = (meta) => 0.06 * meta.rooms.gatehouse + 0.04 * meta.rooms.greathall + 0.01 * displayed(meta).length + artSum(meta, 'favor');
// each caravan buys up to this share of every good it wants
export const depotTerms = (meta) => 1 + ECON.depot * (meta.rooms.depot || 0);
export const depotCapacity = (meta) => Math.min(0.9, 0.3 + 0.04 * meta.rooms.depot);
export function priceFor(meta, pid, g, t = now()) {
  const P = PEOPLE[pid];
  const like = P.likes[g.kind] || 0;
  const season = seasonWant(pid, t) === g.kind ? 1.5 : 1;
  return like * season * (1 + 0.05 * favorLevel(meta, pid)) * (1 + impression(meta)) * depotTerms(meta) * (fsk(meta, 'merchant') ? 1.15 : 1);
}
export function nextCaravan(meta, pid) {
  const c = meta.caravans[pid];
  return c && c.nextAt ? c.nextAt : null;
}
function ensureCaravan(meta, pid, t) {
  if (!meta.caravans[pid]) meta.caravans[pid] = { nextAt: t + PEOPLE[pid].every * 0.25 * 3600000, last: null };
  return meta.caravans[pid];
}
// a caravan arrives: it buys what it likes from the stockpile, best first
export function caravanVisit(meta, pid, rand = Math.random, pending = null, t = now()) {
  const P = PEOPLE[pid];
  const frac = depotCapacity(meta);
  const goods = Object.keys(meta.stock).filter((id) => meta.stock[id].n > 0).map((id) => GOOD[id])
    .map((g) => [g, priceFor(meta, pid, g, t)]).filter(([, pr]) => pr > 0).sort((a, b) => b[1] * goodValue(b[0]) - a[1] * goodValue(a[0]));
  let paid = 0, sold = 0;
  const bought = [];
  for (const [g, pr] of goods) {
    const st = meta.stock[g.id];
    const keepMw = meta.sellMasterworks ? 0 : st.mw;
    const avail = st.n - keepMw;
    const n = Math.min(avail, Math.ceil(st.n * frac));
    if (n <= 0) continue;
    const unit = st.value / st.n;
    const value = unit * n * pr;
    st.value -= unit * n; st.n -= n;
    if (meta.sellMasterworks) st.mw = Math.max(0, Math.min(st.mw, st.n));
    sold += n; paid += value;
    const ss = meta.stats.sales || (meta.stats.sales = {}); ss[g.id] = (ss[g.id] || 0) + value;
    bought.push([g.id, n]);
  }
  const res = { pid, at: t, sold, gold: 0, gems: 0, bars: 0, metal: 0, joined: null, bought };
  if (sold) {
    let gold = paid;
    // elves add a handful of gems, dwarves some bars of their deepest metal
    if (pid === 'elf') { res.gems = Math.round((3 + 2 * bought.length) * (1 + 0.2 * favorLevel(meta, 'elf'))); gold = paid * 0.95; }
    if (pid === 'dwarf') { res.metal = Math.max(0, meta.depth - 1); res.bars = Math.round(paid * 0.05 / (2 * layerValue(res.metal))); gold = paid * 0.95; }
    if (pid === 'human') gold = paid * 1.1;
    res.gold = Math.round(gold);
    const into = pending || meta;
    into.gold += res.gold; into.gems += res.gems;
    if (res.bars) into.bars[metalOf(res.metal)] += res.bars;
    if (!pending) { meta.stats.goldEarned += res.gold; meta.stats.goldHold += res.gold; }
    const poets = meta.dwarves.filter((d) => d.role === 'skald').reduce((a, d) => a + 1 + 0.08 * dwarfLevel(d), 0);
    meta.favor[pid] = (meta.favor[pid] || 0) + (bought.filter(([id]) => id !== 'ale').length >= 2 ? 2 : 1) * (1 + 0.1 * poets) * (fsk(meta, 'merchant') ? 1.25 : 1);
    meta.stats.trades = (meta.stats.trades || 0) + 1;
    // dwarven kin may stay on
    if (pid === 'dwarf' && favorLevel(meta, 'dwarf') >= 2 && meta.dwarves.length < maxDwarves(meta) && rand() < 0.05) {
      const d = makeDwarf(meta, rand, 'miner');
      d.xp = Math.max(d.xp, xpFor(3 + favorLevel(meta, 'dwarf')));
      meta.dwarves.push(d); meta.stats.kin = (meta.stats.kin || 0) + 1;
      res.joined = d.name;
    }
    addLedger(meta, `A caravan from the ${P.name.toLowerCase()} bought ${sold} goods for ${fmtShort(res.gold)} gold${res.gems ? ` and ${res.gems} gems` : ''}${res.bars ? ` and ${fmtShort(res.bars)} ${layer(res.metal).metal} bars` : ''}.${res.joined ? ` ${res.joined} stayed to join the clan!` : ''}`);
  } else addLedger(meta, `A caravan from the ${P.name.toLowerCase()} found nothing it wanted and moved on.`);
  const c = ensureCaravan(meta, pid, t);
  c.last = res;
  c.nextAt = t + P.every * 3600000 * (0.85 + rand() * 0.3);
  return res;
}
// live: visit any caravan that is due now
export function caravansDue(meta, rand = Math.random) {
  const t = now(), out = [];
  for (const P of PEOPLES) {
    if (!peopleUnlocked(meta, P.id)) continue;
    const c = ensureCaravan(meta, P.id, t);
    if (t >= c.nextAt) out.push(caravanVisit(meta, P.id, rand, null, t));
  }
  return out;
}
// away: every caravan that came while you were gone (at most a few each)
function caravanCatchUp(meta, rand, pending) {
  const t = now(), out = [];
  for (const P of PEOPLES) {
    if (!peopleUnlocked(meta, P.id)) continue;
    const c = ensureCaravan(meta, P.id, t);
    for (let k = 0; k < 4 && c.nextAt <= t; k++) out.push(caravanVisit(meta, P.id, rand, pending, c.nextAt));
    if (c.nextAt <= t) c.nextAt = t + P.every * 3600000 * 0.5;
  }
  return out;
}

// =====================================================================
// Library and the skalds' books
// =====================================================================
export const BOOK_Q = ['Common', 'Fine', 'Superior', 'Exceptional', 'Masterwork', 'Legendary'];
const BOOK_W = [1, 2, 4, 8, 20, 60];
export const shelves = (meta) => 5 * meta.rooms.library;
export function knowledge(meta) {
  const b = meta.books || [];
  let room = shelves(meta), k = 0;
  for (let q = BOOK_Q.length - 1; q >= 0 && room > 0; q--) { const n = Math.min(room, b[q] || 0); k += n * BOOK_W[q]; room -= n; }
  return k;
}
export const libraryXp = (meta) => 1 + 0.015 * Math.pow(knowledge(meta), 0.7);
export const libraryStartLevel = (meta) => Math.min(15, Math.floor(Math.pow(knowledge(meta), 0.35)));
export function libraryTick(meta, r, dt, rand = Math.random) {
  if (!meta.rooms.library || !r.scribes) return 0;
  const fr = r.farm ? r.farm.frac : { paper: 0, wax: 0, vellum: 0 };
  meta.bookProgress = (meta.bookProgress || 0) + Math.pow(r.scribes, 0.7) * (1 + fr.paper + 0.3 * fr.wax) * (1 + perkSum(meta, 'books')) * dt / 86400; // about one book per scribe per day (faster with paper and candles)
  let n = 0;
  const s = bestLevel(meta, 'skald') + Math.round(4 * fr.vellum); // fine vellum makes for finer books
  while (meta.bookProgress >= 1) {
    meta.bookProgress -= 1; n++;
    const leg = Math.min(0.01, 0.0005 * s), mw = Math.min(0.06, 0.003 + 0.0015 * s), ex = 0.04 + 0.004 * s, sup = 0.12 + 0.006 * s, fine = 0.3 + 0.004 * s;
    const x = rand();
    const q = x < leg ? 5 : x < leg + mw ? 4 : x < leg + mw + ex ? 3 : x < leg + mw + ex + sup ? 2 : x < leg + mw + ex + sup + fine ? 1 : 0;
    meta.books[q]++;
    { const sc0 = meta.dwarves.filter((d) => d.role === 'skald').sort((a, b) => b.xp - a.xp)[0]; if (sc0) { deed(sc0, 'books'); if (q >= 4) deed(sc0, 'lbooks'); } }
    if (q >= 4) { const sc = meta.dwarves.filter((d) => d.role === 'skald').sort((a, b) => b.xp - a.xp)[0]; addLedger(meta, `${sc ? sc.name : 'A skald'} finished a ${BOOK_Q[q].toLowerCase()} book${q === 5 ? '. Scholars will speak of it for ages' : ''}!`); }
  }
  return n;
}

// =====================================================================
// Jail
// =====================================================================
export const jailCapacity = (meta) => Math.floor(2 * meta.rooms.jail * (1 + perkSum(meta, 'cells')));
export const PRISON_DAYS = 5; // prisoners are let go after this long, unless ransomed sooner
// the chance of taking a prisoner after a won fight: better odds, a bigger jail and more guards help
export function captureChance(meta, odds = 0.8) {
  if (!meta.rooms.jail) return 0;
  return Math.max(0.05, Math.min(0.85, 0.15 + 0.6 * (odds - 0.5) + 0.02 * meta.rooms.jail + 0.01 * Math.min(10, meta.dwarves.filter((d) => d.role === 'guard').length)));
}
export const INTERRO = [
  { id: 'plans', name: 'Raid plans', text: (m) => `raids ${Math.round(12 * m)}% weaker for 2 days` },
  { id: 'stash', name: 'A hidden stash', text: (m) => `about ${+(2 * m).toFixed(1)} hours of gold` },
  { id: 'seam',  name: 'A rich seam', text: (m) => `+${Math.round(8 * m)}% ore for 2 days` },
  { id: 'maps',  name: 'Tunnel maps', text: (m) => `the current dig ${Math.round(6 * m)} hours shorter (or gems if none)` },
];
export const INTERRO_TIER = [{ name: 'A little', mult: 1, base: 0.65, brk: 0.03 }, { name: 'Much', mult: 2.2, base: 0.4, brk: 0.1 }, { name: 'Everything', mult: 4, base: 0.2, brk: 0.25 }];
// pressing hard stirs the cells: a chance the captives rise up (guards and their perks calm them)
export function interroBreakChance(meta, tier) { return INTERRO_TIER[tier].brk * (1 - Math.min(0.6, 0.12 * Math.sqrt(rolePower(meta, 'guard', 1)))) * (1 - Math.min(0.8, 0.5 * perkSum(meta, 'breakout'))); }
export const INTERRO_K = Object.fromEntries(INTERRO.map((x) => [x.id, x]));
function capture(meta, foe, li, rand, n = 1) {
  meta.prisoners = (meta.prisoners || []).filter((p) => p.until > now());
  let k = 0;
  for (; k < n && meta.prisoners.length < jailCapacity(meta); k++) {
    const offers = [0, 1, 2].map(() => INTERRO[Math.floor(rand() * INTERRO.length)].id);
    meta.prisoners.push({ id: (meta.nextPrisoner = (meta.nextPrisoner || 0) + 1), foe, layer: li, at: now(), until: now() + PRISON_DAYS * 86400000, offers, asked: false });
  }
  return k;
}
export const prisonerCount = (meta) => (meta.prisoners || []).filter((p) => p.until > now()).length;
export const prisoners = (meta) => (meta.prisoners || []).filter((p) => p.until > now());
// guards (and the Warden founder) make questioning work
export function interroChance(meta, tier) {
  const j = rolePower(meta, 'guard', 1);
  return Math.max(0.02, Math.min(0.95, INTERRO_TIER[tier].base + Math.min(0.3, 0.07 * Math.sqrt(j)) + perkSum(meta, 'interro') + (fsk(meta, 'warden') ? 0.05 : 0)));
}
export function interrogate(meta, pid, tier, rand = Math.random) {
  const p = prisoners(meta).find((x) => x.id === pid);
  if (!p || p.asked) return null;
  p.asked = true;
  const kind = p.offers[tier], m = INTERRO_TIER[tier].mult;
  const ok = rand() < interroChance(meta, tier);
  const res = { ok, kind, tier, foe: p.foe };
  if (ok) {
    const r = rates(meta);
    if (kind === 'plans') addBuff(meta, 'calm', 0.12 * m, 48, 'Raid plans');
    else if (kind === 'seam') addBuff(meta, 'ore', 0.08 * m, 48, 'A rich seam');
    else if (kind === 'stash') { const g = r.gold * 3600 * 2 * m; meta.gold += g; meta.stats.goldEarned += g; meta.stats.goldHold += g; res.gold = g; }
    else if (kind === 'maps') {
      if (meta.dig) { const cut = Math.min((meta.dig.endAt - now()) * 0.5, 6 * m * 3600000); meta.dig.endAt -= Math.max(0, cut); res.cut = cut / 1000; }
      else { res.gems = Math.round(3 * m); meta.gems += res.gems; }
    }
    const j = meta.dwarves.filter((d) => d.role === 'guard').sort((a, b) => b.xp - a.xp)[0];
    if (j) deed(j, 'interro');
    life(meta, 'interro');
    addLedger(meta, `The captive ${p.foe.toLowerCase().replace(/s$/, '')} talked: ${INTERRO_K[kind].name.toLowerCase()}.`);
  } else {
    res.died = rand() < 0.3;
    if (res.died) meta.prisoners = meta.prisoners.filter((x) => x !== p);
    addLedger(meta, res.died ? `The captive ${p.foe.toLowerCase().replace(/s$/, '')} died under questioning without a word.` : `The captive ${p.foe.toLowerCase().replace(/s$/, '')} would not talk.`);
  }
  if (rand() < interroBreakChance(meta, tier)) res.events = prisonBreak(meta, rand, 'stirred up by the questioning');
  return res;
}
// a public execution: the clan's spirits rise (up to +12% at once), but the prisoner's plans are lost with them
export const EXEC_CHEER = 0.04;
export function execute(meta, pid) {
  const p = prisoners(meta).find((x) => x.id === pid);
  if (!p) return false;
  meta.prisoners = meta.prisoners.filter((x) => x !== p);
  addBuff(meta, 'cheer', EXEC_CHEER, 24, 'Justice done');
  meta.stats.executions = (meta.stats.executions || 0) + 1;
  addLedger(meta, `The captive ${p.foe.toLowerCase().replace(/s$/, '')} was put to death before the clan. Justice is done.`);
  return true;
}
// ransom: the captive's kin pay to have them back, in gold (and gems from the deep tribes); roughed-up captives fetch less
export function ransomValue(meta, p) {
  const r = rates(meta);
  const k = p.asked ? 0.6 : 1;
  return { gold: Math.round(r.gold * 3600 * (3 + 0.5 * p.layer) * k), gems: p.layer >= 3 ? Math.round((1 + Math.floor(p.layer / 2)) * k) : 0 };
}
export function ransom(meta, pid) {
  const p = prisoners(meta).find((x) => x.id === pid);
  if (!p) return null;
  const v = ransomValue(meta, p);
  meta.prisoners = meta.prisoners.filter((x) => x !== p);
  meta.gold += v.gold; meta.gems += v.gems;
  meta.stats.goldEarned += v.gold; meta.stats.goldHold = (meta.stats.goldHold || 0) + v.gold;
  meta.stats.ransoms = (meta.stats.ransoms || 0) + 1;
  addLedger(meta, `The captive ${p.foe.toLowerCase().replace(/s$/, '')} was ransomed back to their kin for ${fmtShort(v.gold)} gold${v.gems ? ` and ${v.gems} gems` : ''}.`);
  return v;
}
// prisoners plot their escape; guards keep them in
export function breakoutChance(meta) {
  const n = prisonerCount(meta);
  if (!n) return 0;
  return Math.min(0.5, 0.03 * n * (1 - Math.min(0.8, perkSum(meta, 'breakout'))) / (1 + 0.6 * Math.sqrt(rolePower(meta, 'guard', 1))));
}
export const jailMult = (meta) => 1 - Math.min(0.45, 0.04 * prisonerCount(meta));

// =====================================================================
// Farms: cavern gardens and mountain fields
// =====================================================================
export const CROPS = [
  { id: 'mushroom', name: 'Cave mushrooms', desc: 'Food for the clan', makes: { food: 1 }, color: '#c98a5c' },
  { id: 'barley',   name: 'Barley',         desc: 'Grain for the brewery: more ale', makes: { grain: 1 }, color: '#e8c25a' },
  { id: 'reeds',    name: 'Paper reeds',    desc: 'Paper for the skalds: books come faster', makes: { paper: 1 }, color: '#8fbf6a' },
  { id: 'goats',    name: 'Goats',          desc: 'Cheese to eat, and vellum for finer books', makes: { food: 0.5, vellum: 0.3 }, color: '#e9e2d4' },
  { id: 'bees',     name: 'Beehives',       desc: 'Honey for mead in the tavern, wax for library candles', makes: { honey: 0.5, wax: 0.5 }, color: '#ffc52e' },
  { id: 'flax',     name: 'Flax',           desc: 'Linen garments to sell to caravans', makes: { flax: 0.5 }, color: '#7fa8ff' },
];
export const CROP = Object.fromEntries(CROPS.map((c) => [c.id, c]));
// how much of each thing the hold would like (per hour)
export const farmPlots = (meta) => (meta.rooms.farm ? Math.min(8, 1 + Math.floor(meta.rooms.farm / 3)) : 0);
export function farmNeeds(meta) {
  const pop = population(meta);
  const scribes = meta.dwarves.filter((d) => d.role === 'skald').length + ((meta.companies && meta.companies.skald) ? meta.companies.skald.workers : 0);
  return {
    food: Math.max(0, mouths(meta) - 4),
    // barley only when the brewery can't keep up without it
    grain: (1 + meta.rooms.brewery * 1.5) * Math.max(0, Math.min(1, (1.05 * aleWanted(meta) / Math.max(1, aleFull(meta, farmersNow)) - 0.7) / 0.3)),
    paper: meta.rooms.library ? 1 + 2 * scribes : 0,
    vellum: meta.rooms.library ? 0.5 + scribes : 0,
    honey: meta.rooms.tavern ? 1 + meta.rooms.tavern : 0,
    wax: meta.rooms.library ? 1 + scribes : 0,
    flax: meta.rooms.depot ? 1 : 0,
  };
}
let farmersNow = 0;
// food and ale: tunable so a hold of any size can feed itself with a fair share of farmers
export const FARM = { plot: 1, perLevel: 0.2, hand: 1.0 };
// farmers brew too, at half the rate they grow food (ale only needs to keep up with the clan)
export const BREW = { hero: 3, hand: 0.35, perLevel: 0.03 };
// the ale the brewery would make with all the barley it wants
function aleFull(meta, farmP) {
  const hands = handPower(meta, 'farmer'), heroes = Math.max(0, farmP - hands * WORKER_POWER), Lb = meta.rooms.brewery;
  const base = 3 + Lb * 3 + heroes * BREW.hero * (1 + 0.05 * Lb) + BREW.hand * hands * (1 + BREW.perLevel * Lb);
  return base * (1 + relicSum(meta, 'ale') + perkSum(meta, 'ale')) * mod(meta, 'ale') * (fsk(meta, 'brewer') ? 1.3 : 1) * hearth(meta);
}
// a hero eats and drinks a full share; a company hand only part of one
export const mouths = (meta) => meta.dwarves.length + ECON.handUpkeep * handsOf(meta);
const aleWanted = (meta) => mouths(meta) + meta.dwarves.filter((d) => d.trait === 'thirsty').length;
// a company's hands, weighted by its rank and master
const handPower = (meta, role) => { const c = meta.companies && meta.companies[role]; return c && c.workers ? c.workers * companyMult(meta, role) : 0; };
// the Rune of the Hearth: more food and ale
const hearth = (meta) => 1 + 0.08 * runeLv(meta, 'hearth');
function plotYield(meta) {
  const L = meta.rooms.farm;
  if (!L) return 0;
  // every Farms level makes every plot richer (and every third adds a plot); company farmers each tend a share,
  // and the clan's own farming heroes count for more
  const plots = Math.max(1, farmPlots(meta)), hands = handPower(meta, 'farmer'), heroes = Math.max(0, farmersNow - hands * WORKER_POWER);
  const total = plots * (FARM.plot + FARM.perLevel * L) + 6 * heroes + FARM.hand * hands;
  return total / plots * (fsk(meta, 'farmer') ? 1.3 : 1) * (1 + perkSum(meta, 'harvest')) * hearth(meta);
}
// what each plot grows; Auto plots grow whatever the hold is shortest of
// what Auto plots look after first: the clan's food and ale before luxuries and trade goods
const CROP_PRIORITY = { food: 3, grain: 2.5, paper: 1, wax: 0.8, vellum: 0.8, honey: 0.7, flax: 0.3 };
export function plotCrops(meta) {
  const n = farmPlots(meta), out = Array(n).fill(null);
  const y = plotYield(meta), need = farmNeeds(meta), have = Object.fromEntries(Object.keys(need).map((k) => [k, 0]));
  for (let k = 0; k < n; k++) if (meta.plots[k] && meta.plots[k] !== 'auto') { out[k] = meta.plots[k]; for (const [res, v] of Object.entries(CROP[out[k]].makes)) have[res] += v * y; }
  for (let k = 0; k < n; k++) {
    if (out[k]) continue;
    let best = 'mushroom', bs = -1;
    for (const c of CROPS) {
      // value of a crop: how much it fills what is still missing
      let sc = 0;
      // what it fills, in the clan's own units, weighted by how much the hold depends on it (food and grain first)
      for (const [res, v] of Object.entries(c.makes)) { const miss = Math.max(0, need[res] - have[res]); sc += Math.min(miss, v * y) * (CROP_PRIORITY[res] || 1); }
      if (c.id === 'flax' && need.flax) sc = Math.max(sc, 0.05);
      if (sc > bs) { bs = sc; best = c.id; }
    }
    out[k] = best;
    for (const [res, v] of Object.entries(CROP[best].makes)) have[res] += v * y;
  }
  return out;
}
export function farmOutput(meta, farmers = 0) {
  farmersNow = farmers;
  const need = farmNeeds(meta), y = plotYield(meta);
  const made = Object.fromEntries(Object.keys(need).map((k) => [k, 0]));
  const crops = plotCrops(meta);
  for (const id of crops) for (const [res, v] of Object.entries(CROP[id].makes)) made[res] += v * y;
  const frac = Object.fromEntries(Object.keys(need).map((k) => [k, need[k] ? Math.min(1, made[k] / need[k]) : 0]));
  if (!need.grain) frac.grain = 1; // the brewery has all the barley it wants
  return { need, made, frac, crops, yield: y };
}
// ale the clan does not drink goes into barrels for the caravans, as many as the Trade Depot has room for
export const aleRoom = (meta) => ECON.ale.room * (meta.rooms.depot || 0);
export function aleFlow(meta, r = rates(meta)) {
  const room = aleRoom(meta), out = { barrels: 0, room, gold: 0 };
  if (!room || !meta.rooms.brewery) return out;
  out.barrels = Math.max(0, r.aleSupply - r.aleNeed) / ECON.ale.barrel;
  // about what it earns an hour: what the caravans that want it can carry off, at their usual prices
  let visits = 0, pay = 0;
  for (const P of PEOPLES) if (P.likes.ale && peopleUnlocked(meta, P.id)) { visits += 1 / P.every; pay += P.likes.ale / P.every; }
  if (visits) out.gold = Math.min(out.barrels, room * depotCapacity(meta) * visits) * ECON.ale.barrel * ECON.ale.price * r.goldMult * (pay / visits) * (1 + impression(meta)) * depotTerms(meta);
  return out;
}
function aleTick(meta, r, dt) {
  const a = aleFlow(meta, r);
  if (!a.barrels) return;
  const st = meta.stock.ale || (meta.stock.ale = { n: 0, value: 0, mw: 0 });
  const n = Math.min(a.barrels * dt / 3600, Math.max(0, a.room - st.n));
  st.n += n;
  st.value += n * ECON.ale.barrel * ECON.ale.price * r.goldMult;
}
// flax becomes linen garments for the caravans
export function farmTick(meta, r, dt) {
  aleTick(meta, r, dt);
  const flax = r.farm ? r.farm.made.flax : 0;
  if (!flax || !meta.rooms.farm) return;
  const n = flax * dt / 3600;
  const st = meta.stock.linen || (meta.stock.linen = { n: 0, value: 0, mw: 0 });
  st.n += n;
  st.value += n * 2 * r.goldMult; // a linen garment fetches a modest price
}

// =====================================================================
// Tutorial: the first loops, one step at a time
// =====================================================================
export const TUTORIAL = [
  { reward: { gold: 15 }, title: 'Dig more copper', text: 'Upgrade the Topsoil shaft a few times. Every level mines more copper ore, and ore is sold for gold. Building stone comes up with the ore too: rooms need it.', target: 'shaft0', done: (m) => m.shafts[0] >= 4 },
  { reward: { gold: 10 }, title: 'Build a Smelter', text: 'Bars are needed to dig deeper. The Smelter turns a share of your ore into bars without costing any gold.', target: 'room-smelter', done: (m) => m.rooms.smelter >= 1 },
  { reward: { gold: 20 }, title: 'Build a Brewery', text: 'Dwarves work better with ale in their bellies. The Brewery keeps spirits up, and spirits speed up everything.', target: 'room-brewery', done: (m) => m.rooms.brewery >= 1 },
  { reward: { gold: 20, copper: 20 }, title: 'Hire a dwarf', text: 'More hands, more ore. Open Heroes, pick a role (a miner is a good start) and hire.', target: 'hire', done: (m) => m.dwarves.length >= 2 },
  { reward: { gold: 25 }, title: 'Dig to the Granite Halls', text: 'Start a dig to the next layer. It costs gold and copper bars and takes real time. Deeper layers hold richer ore.', target: 'dig', done: (m) => !!m.dig || m.depth >= 2 },
  { reward: { gold: 10 }, title: 'Sound the war horn', text: 'Tap the horn on the right of the hold: for half an hour every hand works a double shift, doubling gold, bars, stone and gems. It recharges every few hours.', target: 'horn', done: (m) => m.stats.horns >= 1 },
  { reward: { gold: 20, copper: 10, stone: 40 }, title: 'Plant the Farms', text: 'Farms grow food, barley, honey and more. A well-fed, well-watered clan works harder.', target: 'room-farm', done: (m) => m.rooms.farm >= 1 },
  { reward: { gold: 20 }, title: 'Expand the Storerooms', text: 'While you’re away the hold keeps working until the storerooms are full. Build them up so they last until your next visit.', target: 'room-storeroom', done: (m) => m.rooms.storeroom >= 3 },
  { reward: { gold: 15 }, title: 'Raise a Guardhouse', text: 'Goblins, kobolds and cave spiders raid the upper halls. A Guardhouse drives them off, and wins loot.', target: 'room-guard', done: (m) => m.rooms.guard >= 1, needs: (m) => m.depth >= 2 },
  { reward: { gold: 40 }, title: 'Craft and trade', text: 'Build the Craft Hall and the Trade Depot. Smiths turn bars into goods, and caravans of men, dwarves and elves buy them all on their own.', target: (m) => (m.rooms.workshop ? 'room-depot' : 'room-workshop'), done: (m) => m.rooms.workshop >= 1 && m.rooms.depot >= 1, needs: (m) => m.depth >= 2 },
  { title: 'The daily rhythm', text: 'That’s the loop: come back once or twice a day, collect the haul, spend it, and leave. Dig ever deeper. When you reach the Silver Deep, a short guide to the Guild Hall follows. The Deep provides.', target: null, done: () => false, final: true },
];
// The Guild Hall has a short guide of its own, which waits for the Silver Deep, days after the first sitting.
// meta.guildTut: not there until it starts, then 'on', then 'done'
export const GUILD_GUIDE = [
  { name: 'Guild Hall guide', title: 'Build the Guild Hall', text: 'The Silver Deep is open, and with it the Guild Hall. It charters companies: bands of workers in one trade, led by a hero. The builders need a while for it, so start it and come back.', target: 'room-guildhall', done: (m) => m.rooms.guildhall >= 1 },
  { name: 'Guild Hall guide', reward: { gold: 200 }, title: 'Charter a company', text: 'Pick a trade and a hero to lead it. Companies are how the hold grows to hundreds of dwarves, and migrants start to arrive once you have one.', target: 'charter', done: (m) => Object.keys(m.companies || {}).length >= 1 },
];
const guideOver = (meta) => meta.tut != null && meta.tut >= TUTORIAL.length;
export function tutorialStep(meta) {
  if (meta.tut == null) return null;
  if (!guideOver(meta)) return TUTORIAL[meta.tut];
  if (meta.guildTut !== 'on' || buildOf(meta, 'guildhall')) return null; // nothing to do while it is being built
  return GUILD_GUIDE.find((st) => !st.done(meta)) || null;
}
export function skipGuide(meta) { if (guideOver(meta)) meta.guildTut = 'done'; else meta.tut = TUTORIAL.length; }
export function replayGuide(meta) { meta.tut = 0; delete meta.guildTut; }
function supplies(meta, rw) {
  if (rw) { meta.gold += rw.gold || 0; meta.bars[0] += rw.copper || 0; meta.stone[0] += rw.stone || 0; addLedger(meta, `Word of your progress reaches ${meta.motherHold || 'the mother hold'}. A cart of supplies arrives: ${rewardText(rw)}.`); }
}
// move past finished steps; returns the steps just completed
export function advanceTutorial(meta) {
  const doneNow = [];
  while (meta.tut != null && meta.tut < TUTORIAL.length) {
    const st = TUTORIAL[meta.tut];
    if (st.final || !st.done(meta)) break;
    // supplies from the mother hold, sent as word of each step of the new hold's progress reaches them
    supplies(meta, st.reward);
    doneNow.push(st); meta.tut++;
  }
  if (guideOver(meta) && meta.guildTut !== 'done') {
    const last = GUILD_GUIDE[GUILD_GUIDE.length - 1];
    if (last.done(meta)) {
      if (meta.guildTut === 'on') { supplies(meta, last.reward); doneNow.push(last); }
      meta.guildTut = 'done'; // a hold that already had a company never sees it
    } else if (meta.depth >= 4 && !meta.guildTut) meta.guildTut = 'on';
  }
  return doneNow;
}

// =====================================================================
// Companies: workers by the dozen, led by a named hero
// =====================================================================
export const RANKS = [
  { name: 'Band', min: 0, cap: 25, hall: 1 },
  { name: 'Company', min: 26, cap: 100, hall: 3 },
  { name: 'Guild', min: 101, cap: 500, hall: 6 },
  { name: 'Great Guild', min: 501, cap: 2000, hall: 10 },
];
export const rankOf = (n) => (n > 500 ? 3 : n > 100 ? 2 : n > 25 ? 1 : 0);
// the most a company can hold, given the Guild Hall
export const companyCap = (meta) => { let cap = 0; for (const R of RANKS) if (meta.rooms.guildhall >= R.hall) cap = R.cap; return cap; };
export const maxCompanies = (meta) => Math.min(ROLES.length, meta.rooms.guildhall + 1);
export const charterCost = (meta) => Math.round(2000 * Math.pow(1.6, Object.keys(meta.companies || {}).length));
// perks: one choice at each rank
const P = (name, desc, eff) => ({ name, desc, eff });
export const PERKS = {
  miner:  [[P('Deep Veins', '+10% ore', { ore: 0.1 }), P('Ore Sense', '+30% gems', { gems: 0.3 })], [P('Quarrymen', '+20% building stone', { stone: 0.2 }), P('Strong Backs', '+10% ore', { ore: 0.1 })], [P('Seam Masters', '+15% ore', { ore: 0.15 }), P('Treasure Nose', '+60% gems', { gems: 0.6 })], [P('Mountain Shakers', '+25% ore', { ore: 0.25 }), P('Grand Architects', '−20% stone for rooms', { stoneCheap: 0.2 })]],
  smith:  [[P('Hot Furnaces', '+15% smelting', { smelt: 0.15 }), P('Steady Hands', '+15% crafting', { craft: 0.15 })], [P('Goldsmiths', '+8% gold', { gold: 0.08 }), P('Masters’ Marks', 'better masterwork odds', { mw: 0.005 })], [P('Ember Crucibles', '+25% smelting', { smelt: 0.25 }), P('Guild Standards', '+40% crafting', { craft: 0.4 })], [P('Kingsmiths', '+20% gold', { gold: 0.2 }), P('Halls of Craft', '+60% crafting', { craft: 0.6 })]],
  farmer: [[P('Rich Loam', '+15% harvests', { harvest: 0.15 }), P('Strong Ale', '+20% ale', { ale: 0.2 })], [P('Cavern Orchards', '+20% harvests', { harvest: 0.2 }), P('Root Cellars', '+1 h storeroom time', { cap: 1 })], [P('Glowcap Groves', '+30% harvests', { harvest: 0.3 }), P('Famous Brews', '+2 migrants a day', { migrants: 2 })], [P('Endless Fields', '+40% harvests', { harvest: 0.4 }), P('Feast Masters', '+40% tavern cheer', { cheer: 0.4 })]],
  guard:  [[P('Shield Wall', '+20% defense', { def: 0.2 }), P('Iron Keys', '−30% prison breaks', { breakout: 0.3 })], [P('Iron Discipline', '+25% defense', { def: 0.25 }), P('Hard Questions', '+8% interrogation success', { interro: 0.08 })], [P('Hammerguard', '+40% defense', { def: 0.4 }), P('Deep Cells', 'the jail holds 50% more', { cells: 0.5 })], [P('Unbreakable', '+60% defense', { def: 0.6 }), P('Bounty Hunters', '+10% gold', { gold: 0.1 })]],
  skald:  [[P('Silver Tongues', '+5% caravan prices', { favor: 0.05 }), P('Drums and Horns', '+20% tavern cheer', { cheer: 0.2 })], [P('Scriptoria', '+30% books', { books: 0.3 }), P('Ballads of the Hold', '+2 migrants a day', { migrants: 2 })], [P('Court Poets', '+12% caravan prices', { favor: 0.12 }), P('Songs Eternal', '+40% tavern cheer', { cheer: 0.4 })], [P('Voices of Kings', '+20% caravan prices', { favor: 0.2 }), P('Sages', '+40% dwarf experience', { xp: 0.4 })]],
};
export function perkSum(meta, key) {
  if (!meta || !meta.companies) return 0;
  let v = 0;
  for (const [role, c] of Object.entries(meta.companies)) for (let r = 0; r < (c.perks || []).length; r++) { const k = c.perks[r]; if (k == null) continue; const pk = PERKS[role] && PERKS[role][r] && PERKS[role][r][k]; if (pk && pk.eff[key]) v += pk.eff[key]; }
  return v;
}
export const masterOf = (meta, role) => { const c = meta.companies[role]; return c && c.master != null ? meta.dwarves.find((d) => d.id === c.master) : null; };
// how much each worker of a company adds (its master's level and trait matter)
export function companyMult(meta, role) {
  const m = masterOf(meta, role);
  // bigger companies are better organised: each rank makes every hand work harder
  const rank = [1, 1.2, 1.5, 2][rankOf((meta.companies[role] || { workers: 0 }).workers)];
  if (!m) return 0.8 * rank;
  let k = (1 + 0.03 * dwarfLevel(m)) * rank;
  if (m.role === role) k *= 1.15; // a master of their own trade
  if (m.trait === 'stout') k *= 1.1;
  if (m.trait === 'brave' && role === 'guard') k *= 1.2;
  return k;
}
export function charter(meta, role, masterId) {
  if (meta.companies[role] || Object.keys(meta.companies).length >= maxCompanies(meta) || !meta.rooms.guildhall) return false;
  const c = charterCost(meta);
  if (meta.gold < c) return false;
  meta.gold -= c;
  // the charter brings its first hands with it, as many as the bunks can hold
  const hands = Math.min(CHARTER_HANDS, handRoom(meta));
  meta.companies[role] = { workers: hands, master: masterId ?? null, perks: [], founded: now() };
  addLedger(meta, `The ${roleName(role)}s’ company is chartered${hands ? `, and ${hands} hand${hands > 1 ? 's' : ''} sign${hands > 1 ? '' : 's'} on at once` : ''}.`);
  return hands || true;
}
export const CHARTER_HANDS = 5;
export function setMaster(meta, role, id) { const c = meta.companies[role]; if (c) c.master = id; }
export function choosePerk(meta, role, rank, k) {
  const c = meta.companies[role];
  if (!c || rankOf(c.workers) < rank || (c.perks[rank] != null)) return false;
  c.perks[rank] = k;
  return true;
}
// gold for each new worker, rising as the clan grows
// a company hand does less than a named hero, and each one is harder to house and feed
export const WORKER_POWER = 0.055;
export const workerCostAt = (pop) => Math.ceil(100 * Math.pow(1 + pop / 40, 2));
export const workerCost = (meta) => workerCostAt(population(meta));
export function recruitBulk(meta, role, n) {
  const c = meta.companies[role];
  if (!c) return 0;
  let k = 0;
  const lim = n === 'max' ? 100000 : n;
  while (k < lim && c.workers < companyCap(meta) && handRoom(meta) > 0) {
    const cost = workerCost(meta);
    if (meta.gold < cost) break;
    meta.gold -= cost; c.workers++; k++;
  }
  return k;
}
export function recruitQuote(meta, role, n) {
  const c = meta.companies[role];
  if (!c) return { n: 0, gold: 0 };
  let k = 0, gold = 0;
  const pop0 = population(meta), room = Math.min(companyCap(meta) - c.workers, handRoom(meta));
  const lim = Math.min(room, n === 'max' ? 100000 : n);
  while (k < lim) { const cost = workerCostAt(pop0 + k); if (n === 'max' && gold + cost > meta.gold) break; gold += cost; k++; }
  return { n: k, gold };
}
// migrants: a steady trickle once companies exist, if there are beds, food and ale
export function migrantRate(meta, foodFrac = 1, aleFrac = 1, tavernBonus = 0) {
  if (!meta.companies || !Object.keys(meta.companies).length) return 0;
  const fame = 2 + 1.5 * meta.rooms.greathall + 1 * meta.rooms.gatehouse + 20 * tavernBonus + 0.5 * meta.renown + perkSum(meta, 'migrants') + displayed(meta).length * 0.5;
  return 0.06 * fame * Math.min(foodFrac, aleFrac);
}
export function migrantTick(meta, r, dt, rand = Math.random) {
  if (!r.migrantsPerDay) return 0;
  meta.migrantCarry = (meta.migrantCarry || 0) + (r.migrantsPerDay * dt) / 86400;
  let arrived = 0;
  while (meta.migrantCarry >= 1 && handRoom(meta) > 0) {
    const role = pickQuota(meta, rand);
    if (!role) break;
    meta.companies[role].workers++;
    meta.migrantCarry -= 1; arrived++;
  }
  if (meta.migrantCarry > 5) meta.migrantCarry = 5; // nobody waits at the gate forever
  if (arrived) addLedger(meta, `${arrived} migrant${arrived > 1 ? 's' : ''} arrived and joined the companies.`);
  return arrived;
}
// send a newcomer where the quotas say the clan is shortest
function pickQuota(meta, rand) {
  const roles = Object.keys(meta.companies).filter((role) => meta.companies[role].workers < companyCap(meta));
  if (!roles.length) return null;
  const q = meta.quotas || {};
  const total = roles.reduce((a, role) => a + (q[role] || 1), 0);
  const workers = roles.reduce((a, role) => a + meta.companies[role].workers, 0) + 1;
  let best = roles[0], gap = -Infinity;
  for (const role of roles) { const want = (q[role] || 1) / total, have = meta.companies[role].workers / workers; const g0 = want - have + rand() * 0.001; if (g0 > gap) { gap = g0; best = role; } }
  return best;
}

// =====================================================================
// Peril: wounds, deaths, the infirmary and the tombs
// =====================================================================
export function buffSum(meta, k) { const t = now(); return (meta.buffs || []).reduce((a, b) => a + (b.k === k && b.until > t ? b.v : 0), 0); }
export const activeBuffs = (meta) => (meta.buffs || []).filter((b) => b.until > now());
function addBuff(meta, k, v, hours, label) { meta.buffs = activeBuffs(meta); meta.buffs.push({ k, v, until: now() + hours * 3600000, label }); }
export const isHurt = (d) => !!(d.hurt && d.hurt.until > now());
export function deed(d, k, n = 1) { d.deeds = d.deeds || {}; d.deeds[k] = (d.deeds[k] || 0) + n; }
// armor: each level makes wounds rarer and deaths rarer still
export const ARMOR_MAX = 5;
export const ARMOR_NAMES = ['No armor', 'Leather jerkin', 'Iron mail', 'Steel plate', 'Silver-steel plate', 'Starsilver plate'];
export function armorCost(meta, d) {
  const L = d.armor || 0;
  if (L >= ARMOR_MAX) return null;
  const metal = Math.min(L, Math.max(0, meta.depth - 1));
  return { gold: Math.ceil(150 * Math.pow(6, L)), metal, bars: Math.ceil(20 * Math.pow(3, L)), needDepth: L + 1 };
}
export function buyArmor(meta, id) {
  const d = meta.dwarves.find((x) => x.id === id);
  const c = d && armorCost(meta, d);
  if (!c || meta.depth < c.needDepth || meta.gold < c.gold || meta.bars[c.metal] < c.bars) return false;
  meta.gold -= c.gold; meta.bars[c.metal] -= c.bars;
  d.armor = (d.armor || 0) + 1;
  return true;
}
export function setShelter(meta, id, on) { const d = meta.dwarves.find((x) => x.id === id); if (d) d.shelter = !!on; }
// how likely a hero is to be hurt, relative to an unarmored one doing the same thing
export function injuryResist(meta, d) {
  return (1 - 0.1 * (d.armor || 0)) * (d.shelter ? 0.35 : 1) * (d.trait === 'stout' ? 0.85 : 1);
}
// how much of a grave wound's danger the infirmary and armor take away: it tapers off and never passes 80%
export const infirmaryCare = (meta) => 0.6 * (1 - Math.exp(-meta.rooms.infirmary / 8));
// armorScale: 1 normally, 0.5 against horrors that pierce armor, 0 against fever
export function protection(meta, d, armorScale = 1) {
  const arm = 0.1 * (d.armor || 0) * armorScale;
  return Math.min(0.8, 1 - (1 - infirmaryCare(meta)) * (1 - arm));
}
export const healDays = (meta, grave) => (grave ? 5 : 1.2) / (1 + 0.35 * meta.rooms.infirmary);
export const deathChance = (meta, d, armorScale = 1) => DEATH_BASE * (1 - protection(meta, d, armorScale));
// how often a wound is grave, by what caused it
export const GRAVE = { work: 0.4, brawl: 0.2, raid: 0.45, breakout: 0.45 };
export const DEATH_BASE = 0.6;
// returns { dead } or { grave } (or null if they shrugged it off)
export function hurtHero(meta, d, cause, rand = Math.random, gravity = 0.2, armorScale = 1, key = null) {
  const grave = (isHurt(d) && rand() < 0.5) || rand() < gravity * (1 - 0.08 * (d.armor || 0) * armorScale);
  const fx = markEffects(meta, d);
  const wound = W.makeWound(key || W.causeKeyFromText(cause, d.role), grave, rand);
  if (grave && rand() < deathChance(meta, d, armorScale) * (1 + fx.death)) { kill(meta, d, cause, wound); return { dead: true, wound: wound.text }; }
  const until = Math.max(isHurt(d) ? d.hurt.until : 0, now() + healDays(meta, grave) * (1 + fx.heal) * 86400000);
  // a fresh grave wound replaces a lighter one; otherwise the worse wound stands
  const keep = isHurt(d) && d.hurt.wound && d.hurt.grave && !grave ? d.hurt.wound : wound;
  d.hurt = { until, grave: grave || (isHurt(d) && d.hurt.grave), cause, wound: keep };
  deed(d, 'wounds');
  addLedger(meta, `${d.name} was ${grave ? 'gravely ' : ''}hurt (${cause}): ${wound.text}.`);
  return { grave, wound: wound.text };
}
function kill(meta, d, cause, wound = null, rand = Math.random) {
  meta.dwarves = meta.dwarves.filter((x) => x !== d);
  const ledCos = Object.values(meta.companies || {}).filter((c) => c.master === d.id);
  for (const c of ledCos) c.master = null;
  const rec = { id: d.id, name: d.name, role: d.role, gender: d.gender, trait: d.trait, hood: d.hood, beard: d.beard, helm: d.helm, level: dwarfLevel(d), joined: d.joined, died: now(), cause, deeds: d.deeds || {}, founder: d.founder || null, hold: meta.holdNo, depth: meta.depth, armor: d.armor || 0 };
  // the company they led longest (still named as it stood when they fell)
  const lr = Object.entries((d.deeds || {}).ledRoles || {}).sort((a, b) => b[1] - a[1])[0];
  if (lr && meta.companies[lr[0]]) rec.company = { role: lr[0], hold: meta.holdNo, name: companyName(meta, lr[0]) };
  else if (lr) rec.company = { role: lr[0], hold: meta.holdNo, name: `${roleName(lr[0])}s’ company` };
  if (wound) rec.wound = { text: wound.text, key: wound.key };
  rec.marks = (d.marks || []).map((m) => ({ id: m.id }));
  rec.tales = (d.tales || []).map((x) => x.text);
  if (d.lineage) rec.lineage = d.lineage;
  if (d.title) { rec.title = d.title; rec.titles = (d.titles || []).slice(); }
  if (d.away) d.away = null;
  rec.holdName = d.founder ? holdName(meta, d.founder) : null;
  rec.hallName = holdName(meta);
  rec.renown = renownScore(rec);
  if (meta.founder && meta.founder.dwarfId === d.id) meta.founder.fallen = true;
  meta.fallen = meta.fallen || [];
  meta.fallen.push(rec);
  addLedger(meta, `${d.name} has fallen (${cause}). ${renownTitle(rec.renown)}. The Deep demands its due.`);
  life(meta, 'fallen');
  { const here = meta.fallen.filter((f) => f.hold === meta.holdNo).length; if (here === 1 || rec.level >= 10 || rec.founder || rec.renown >= 70) moment(meta, '🕯', `${d.name}${d.title ? `, ${d.title},` : ''} ${fellText(cause)}${here === 1 ? `: the first of ${holdName(meta)} to fall` : ''}.`); }
  // what they carried went with them on the road; otherwise it passes to their heir, or to the clan's chest
  if (d.trinket) rec.trinket = { ...d.trinket };
  if (/^lost on the road/.test(cause)) d.trinket = null;
  // someone steps up in their place
  const n = succeed(meta, d, rand);
  if (!n && d.trinket) { chestOf(meta).push({ ...d.trinket, from: d.name }); d.trinket = null; }
  if (n) {
    rec.heir = { id: n.id, name: n.name, rel: n.lineage.rel };
    for (const c of ledCos) c.master = n.id;
    life(meta, 'heirs'); moment(meta, '🌱', `${n.name} stepped up to take ${d.name}’s place.`);
    meta.stepped = (meta.stepped || []).concat([{ name: n.name, of: d.name, rel: n.lineage.rel, level: dwarfLevel(n) }]).slice(-6);
  }
  return rec;
}

// ---------- Heirs ----------
// Heroes gain heirs over time: kin who come of age in the halls, or an apprentice
// taken from a company. When a hero falls, their heir steps up with part of their
// skill (more the longer they learned together). With no heir, a dwarf from the
// hero's company sometimes steps up anyway.
export const HEIR_RATE = 0.015;     // chance per day a hero without an heir sees kin come of age
export const NAMELESS_STEP = 0.4;   // chance someone from the company steps up for a hero with no heir
const HEIR_DAYS = 60;               // days together to learn all they can
export const heirShare = (hr) => (hr.nameless ? 0.08 : Math.min(0.4, 0.1 + 0.3 * Math.min(1, (now() - hr.since) / 86400000 / HEIR_DAYS)));
export const heirLevel = (meta, d) => (d.heir ? dwarfLevel({ xp: Math.max(heirShare(d.heir) * d.xp, xpFor(libraryStartLevel(meta))) }) : 0);
const surname = (d) => d.name.split(' ').slice(1).join(' ') || d.name;
function firstName(meta, gender, rand) {
  const A0 = gender === 'f' ? NAME_AF : NAME_A, B0 = gender === 'f' ? NAME_BF : NAME_B;
  const used = new Set(meta.dwarves.map((x) => x.name.split(' ')[0]).concat(meta.dwarves.map((x) => x.heir && x.heir.first).filter(Boolean)));
  let n = '';
  for (let k = 0; k < 30; k++) { n = A0[Math.floor(rand() * A0.length)] + B0[Math.floor(rand() * B0.length)]; if (!AVOID.has(n.toLowerCase()) && !used.has(n)) break; }
  return n;
}
const REL = { f: ['daughter', 'daughter', 'niece'], m: ['son', 'son', 'nephew'] };
function makeKin(meta, d, rand) {
  const gender = rand() < 0.5 ? 'f' : 'm';
  const rel = REL[gender][Math.floor(rand() * 3)];
  return { first: firstName(meta, gender, rand), gender, rel, kin: true, since: now(), beard: BEARDS[Math.floor(rand() * BEARDS.length)] };
}
// a hero's kin come of age now and then
export function kinTick(meta, chance, rand) {
  const ev = [];
  for (const d of meta.dwarves) {
    if (d.heir || servedDays(d) < 7 || !(rand() < chance(HEIR_RATE))) continue;
    d.heir = makeKin(meta, d, rand);
    life(meta, 'kin');
    const co = meta.companies && meta.companies[d.role];
    addLedger(meta, `${d.heir.first}, ${d.name}’s ${d.heir.rel}, has come of age${co ? ` and works with the ${companyName(meta, d.role)}` : ''}. Should ${d.name} fall, ${d.heir.gender === 'f' ? 'she' : 'he'} will step up.`);
    ev.push({ heir: true, name: d.name, kin: d.heir.first, rel: d.heir.rel });
  }
  return ev;
}
// taking an apprentice from a company
export const apprenticeCost = (meta) => Math.round(Math.max(20, 3 * goldH(meta, rates(meta))));
export function apprenticeFrom(meta, d) {
  const cos = Object.entries(meta.companies || {}).filter(([, c]) => c.workers > 0);
  const own = cos.find(([role]) => role === d.role);
  return own ? own[0] : cos.length ? cos.sort((a, b) => b[1].workers - a[1].workers)[0][0] : null;
}
export function canApprentice(meta, d) {
  if (d.heir) return { ok: false, why: 'Already has an heir' };
  if (!apprenticeFrom(meta, d)) return { ok: false, why: 'Apprentices come from the companies' };
  if (meta.gold < apprenticeCost(meta)) return { ok: false, why: 'Not enough gold' };
  return { ok: true };
}
export function takeApprentice(meta, id, rand = Math.random) {
  const d = meta.dwarves.find((x) => x.id === id);
  if (!d || !canApprentice(meta, d).ok) return null;
  meta.gold -= apprenticeCost(meta);
  const gender = rand() < 0.5 ? 'f' : 'm';
  d.heir = { first: firstName(meta, gender, rand), epithet: EPITHETS[Math.floor(rand() * EPITHETS.length)], gender, rel: 'apprentice', since: now(), co: apprenticeFrom(meta, d), beard: BEARDS[Math.floor(rand() * BEARDS.length)] };
  addLedger(meta, `${d.name} takes ${d.heir.first} ${d.heir.epithet} of the ${companyName(meta, d.heir.co)} as an apprentice.`);
  return d.heir;
}
// a fallen hero's place is taken
function succeed(meta, d, rand) {
  if (meta.dwarves.length >= MAX_HEROES) return null;
  let hr = d.heir;
  if (!hr) {
    const co = meta.companies && meta.companies[d.role];
    if (!co || co.workers < 1 || !(rand() < NAMELESS_STEP)) return null;
    const gender = rand() < 0.5 ? 'f' : 'm';
    hr = { first: firstName(meta, gender, rand), epithet: EPITHETS[Math.floor(rand() * EPITHETS.length)], gender, rel: 'company', nameless: true, since: now(), co: d.role };
  }
  const share = heirShare(hr);
  const n = makeDwarf(meta, rand, d.role);
  n.name = `${hr.first} ${hr.kin ? surname(d) : hr.epithet}`;
  n.gender = hr.gender;
  if (hr.beard) n.beard = hr.beard;
  if (hr.kin) { n.hood = d.hood; if (rand() < 0.5 && d.trait !== 'greybeard') n.trait = d.trait; }
  if (n.trait === 'greybeard') n.trait = 'stout'; // the young are not greybeards
  n.span = lifeSpan(rand, n.trait);
  n.xp = Math.max(xpFor(libraryStartLevel(meta)), share * d.xp);
  n.armor = d.armor || 0;
  if (d.trinket) { n.trinket = d.trinket; d.trinket = null; }
  n.lineage = { of: d.name, ofId: d.id, rel: hr.rel, gen: hr.kin ? ((d.lineage && d.lineage.gen) || 1) + 1 : 1 };
  const co = meta.companies && meta.companies[hr.co || d.role];
  if (co && co.workers > 0) co.workers--;
  meta.dwarves.push(n);
  const how = hr.kin ? `${d.name}’s ${hr.rel}` : hr.rel === 'apprentice' ? `${d.name}’s apprentice` : `a ${ROLE_NAMES[d.role] || d.role} of the ${companyName(meta, d.role)}`;
  addLedger(meta, `${n.name}, ${how}, steps up to take ${d.name}’s place${d.armor ? `, in ${(hr.gender === 'f' ? 'her' : 'his')} ${hr.kin ? 'parent’s' : 'master’s'} armor` : ''}.`);
  return n;
}
// ---------- Renown of the dead ----------
export function renownScore(rec) {
  const x = rec.deeds || {};
  const days = Math.max(0, (rec.died - (rec.joined || rec.died)) / 86400000);
  return rec.level + 0.5 * (x.raids || 0) + 3 * (x.great || 0) + 2 * (x.mw || 0) + 30 * (x.arts || 0) + 0.3 * (x.books || 0) + 10 * (x.lbooks || 0) + (x.interro || 0) + 6 * (x.layers || 0) + 4 * (x.led || 0) + 8 * (x.horrors || 0) + 60 * (x.banished || 0) + 5 * (x.exped || 0) + 2 * (x.tales || 0) + (rec.horror ? 10 : 0) + days / 10 + (rec.founder ? 25 : 0) + (rec.marks || []).reduce((a, m) => a + ((W.MARK[m.id] && W.MARK[m.id].good && W.MARK[m.id].eff.renown) || 0), 0);
}
const TITLES = [[0, 'A dwarf of obscurity'], [6, 'A dwarf of little renown'], [15, 'A steady hand of the hold'], [35, 'Honored among the clan'], [70, 'A hero of the hold'], [140, 'Remembered in song'], [300, 'A legend of the Deep']];
export function renownTitle(score) { let t = TITLES[0][1]; for (const [n, s] of TITLES) if (score >= n) t = s; return t; }
// the fallen keep the trade they had in life, old trades included
const ROLE_NAMES = { miner: 'miner', smith: 'smith', brewer: 'brewer', guard: 'guard', prospector: 'prospector', artisan: 'artisan', musician: 'musician', poet: 'poet', scribe: 'scribe', farmer: 'farmer', mason: 'mason', jailer: 'jailer', skald: 'skald' };
// deeds earned before December 20, 2026 were cut at the first space of a filled-in name: shown whole, the save stays as
// it is. A name that is certain from its first word is given back, otherwise the deed gets a general ending.
// Kindred holds have names of one word, so their deeds were never cut.
function wholeTale(text, holds) {
  if (text === 'Slew a') return 'Slew a beast';
  const horrors = [...HORROR_NAMES, 'the thing below'];
  for (const [start, end, names, general] of [
    ['Found the lost hold beneath the ', '', [...LAYERS.map((l) => l.name), 'Endless Deep'], 'Found a lost hold in the deep'],
    ['Bested the elves of ', ' in craft', T.REALMS, 'Bested the elves in craft'],
    ['Tracked ', ' to its lair', horrors, 'Tracked a horror of the deep to its lair'],
    ['Stood ready for ', '', horrors, 'Stood ready for a horror of the deep'],
    ['Wrote the song of ', '', holds, 'Wrote the song of the hold'],
    ['Made the finest work of ', '', holds, 'Made the finest work of the hold'],
  ]) {
    if (!text.startsWith(start)) continue;
    const left = text.slice(start.length), hits = [...new Set(names)].filter((n) => n.split(/\s/)[0].replace(/_/g, ' ') === left);
    if (!hits.length || names.some((n) => n.replace(/_/g, ' ') === left)) return text;
    return hits.length > 1 ? general : (start + hits[0] + end).replace(' the The ', ' the ');
  }
  return text;
}
// meta: for the names of the clan’s holds
export function epitaph(rec, meta) {
  const x = rec.deeds || {}, lines = [], holds = Object.values((meta && meta.holdNames) || {});
  if (x.arts) lines.push(`Forged ${x.arts} legendary artifact${x.arts > 1 ? 's' : ''}${x.artNames ? `, among them ${x.artNames[0]}` : ''}`);
  if (x.banished) lines.push(`Banished ${(x.banishedNames || []).join(' and ')} into the deep forever`);
  if (x.horrors) { const ns = (x.horrorNames || []).filter((n) => !(x.banishedNames || []).includes(n)); if (ns.length || !x.banished) lines.push(`Faced ${ns.length ? ns.join(' and ') : 'the horrors of the deep'}${x.horrors > 1 ? ` ${x.horrors} times` : ''} and lived`); }
  for (const tl of (rec.tales || []).slice(-2).reverse()) lines.push(wholeTale(typeof tl === 'string' ? tl : tl.text, holds));
  if (x.great) lines.push(`Stood against ${x.great} great host${x.great > 1 ? 's' : ''}`);
  if (x.raids) lines.push(`Drove off ${x.raids} raid${x.raids > 1 ? 's' : ''}`);
  if (x.layers) lines.push(`Broke into ${x.layers} new layer${x.layers > 1 ? 's' : ''}${x.deepest ? `, the deepest ${x.deepest}` : ''}`);
  if (x.mw) lines.push(`Crafted ${x.mw} masterwork${x.mw > 1 ? 's' : ''}`);
  if (x.lbooks) lines.push(`Wrote ${x.lbooks} masterwork book${x.lbooks > 1 ? 's' : ''}`);
  else if (x.books) lines.push(`Wrote ${x.books} book${x.books > 1 ? 's' : ''}`);
  if (x.interro) lines.push(`Drew out ${x.interro} secret${x.interro > 1 ? 's' : ''} from captives`);
  if (!rec.company && x.led) lines.push(`Led a company for ${yrs(x.led)}`);
  if (x.wounds) lines.push(`Bore ${x.wounds} wound${x.wounds > 1 ? 's' : ''} before the last`);
  { const served = Math.round((rec.died - (rec.joined || rec.died)) / 86400000); if (served >= 180) lines.unshift(`Gave ${served} years of loyal service`); }
  const days = Math.max(0, Math.round((rec.died - (rec.joined || rec.died)) / 86400000));
  const base = `${rec.name}, ${ROLE_NAMES[rec.role] || rec.role}, level ${rec.level}. Served ${yrs(days)}.`;
  return { base, title: renownTitle(rec.renown), summary: `${rec.name}, ${ROLE_NAMES[rec.role] || rec.role}, level ${rec.level}. Served ${yrs(days)}. ${rec.horror ? `Taken by ${rec.horror.name}: ${rec.horror.form}.` : rec.lost ? `Lost on the road to ${rec.lost.dest}${rec.lost.with && rec.lost.with.length ? ` with ${rec.lost.with.join(' and ')}` : ''}. The crypt holds a name, not bones.` : rec.wound ? `Died of ${rec.wound.text}${fatalTail(rec)}.` : `Fell to ${rec.cause}.`}`, horror: rec.horror || null, lost: rec.lost || null, heir: rec.heir || null, lineage: rec.lineage || null, lines: lines.slice(0, 3), founderOf: rec.founder ? { no: rec.founder, name: rec.holdName || `hold #${rec.founder}` } : null, company: rec.company ? { ...rec.company, days: (x.ledRoles || {})[rec.company.role] || x.led || 0, text: `Led the ${rec.company.name} for ${yrs((x.ledRoles || {})[rec.company.role] || x.led || 0)}` } : null };
}
// ---------- Tombs ----------
export const tombCapacity = (meta) => (meta.rooms.tomb ? 4 + 4 * meta.rooms.tomb : 0);
export const fallenHere = (meta) => (meta.fallen || []).filter((f) => f.hold === meta.holdNo);
export function entombed(meta) { return fallenHere(meta).slice(0, tombCapacity(meta)); }
// ---------- What is worth buying first ----------
// What a room would put right today, in a few words, or null when it holds nothing back.
export function roomNeed(meta, id, r = rates(meta)) {
  switch (id) {
    case 'farm': return r.foodFrac < 1 ? 'Food is short' : null;
    case 'brewery': return r.aleFrac < 1 ? 'Ale is short' : null;
    case 'guard': return raidOdds(r.defense, r.threat) < 0.7 ? 'Raids get through too often' : null;
    case 'tomb': return unburied(meta) > 0 ? 'The fallen lie unburied' : null;
    case 'halls': return Object.keys(meta.companies || {}).length && r.hands >= r.bunks ? 'Every bunk is taken' : null;
    case 'storeroom': { const h = capHours(meta); return h < 12 ? `The hold stops after ${+h.toFixed(1)} h away` : null; }
    case 'smelter': return r.barsH < r.totalOre * 1800 * 0.92 ? 'More ore comes in than it can smelt' : null;
    default: return null;
  }
}
export function unburied(meta) { return Math.max(0, fallenHere(meta).length - tombCapacity(meta)); }
// honored ancestors lift spirits; the unburied dead weigh on them
export function tombMorale(meta) {
  const honor = Math.min(0.08, entombed(meta).reduce((a, f) => a + (f.renown || 0), 0) / 1500 + 0.005 * entombed(meta).length);
  return honor - Math.min(0.1, 0.02 * unburied(meta));
}
// ---------- Day-to-day danger ----------
// wounds a day for an unprotected hero at their work, before the depth makes it worse
const WORK_RISK = { miner: 0.016, smith: 0.008, guard: 0.006, farmer: 0.005, skald: 0.003 };
// the deeper the hold, the more dangerous everything is
export const depthDanger = (meta) => 0.15 * Math.pow(Math.min(meta.depth, 6), 1.3) + 0.12 * Math.max(0, meta.depth - 6);
export const workRisk = (meta, d) => (WORK_RISK[d.role] || 0.003) * depthDanger(meta);
export function brawlChance(meta, r) {
  if (!meta.rooms.tavern) return 0;
  const guards = r ? r.guards : 0;
  return Math.min(0.25, (0.08 + 0.0005 * population(meta)) * (r ? r.aleFrac : 1)) * (1 - Math.min(0.5, 0.05 * guards)) * Math.min(1.5, depthDanger(meta));
}
// rolls the day's dangers for dt seconds; returns the events
export function perilTick(meta, r, dt, rand = Math.random) {
  const ev = [];
  const days = dt / 86400;
  const chance = (perDay) => 1 - Math.exp(-perDay * days);
  for (const d of meta.dwarves) {
    if (!d.hurt || d.hurt.until > now()) continue;
    const w = d.hurt.wound;
    d.hurt = null;
    if (!w) continue;
    const mk = W.rollMark(d, w, rand, now());
    if (mk) { const M = W.MARK[mk.id]; addLedger(meta, `${d.name} has healed${M.good ? '' : ', but not cleanly'}: ${mk.text.charAt(0).toLowerCase() + mk.text.slice(1)}.`); ev.push({ name: d.name, mark: mk.id, good: M.good, text: mk.text }); }
  }
  // dangerous work
  for (const d of meta.dwarves.slice()) {
    if (isHurt(d) || d.away || rand() >= chance(workRisk(meta, d) * injuryResist(meta, d) * (1 + markEffects(meta, d).workRisk))) continue;
    const cause = { miner: 'a cave-in', mason: 'a falling block', prospector: 'a cave-in', smith: 'a forge accident', guard: 'a training bout', farmer: 'a farm accident', brewer: 'a brewery accident', jailer: 'a prisoner’s blade', artisan: 'a workshop accident', skald: 'a tavern brawl' }[d.role] || 'a nasty fall';
    const h = hurtHero(meta, d, cause, rand, GRAVE.work, 1, W.WORK_CAUSE[d.role] || 'fall');
    if (h) ev.push({ name: d.name, cause, ...h });
  }
  // tavern brawls
  if (r && rand() < chance(brawlChance(meta, r))) {
    const pool = meta.dwarves.filter((d) => !isHurt(d) && !d.shelter && !d.away);
    for (const d of pool.slice()) if (markEffects(meta, d).brawl > 0) pool.push(d); // hot heads find more fights
    const n = Math.min(new Set(pool).size, rand() < 0.3 ? 2 : 1);
    for (let k = 0; k < n && pool.length; k++) {
      const d = pool[Math.floor(rand() * pool.length)];
      for (let j = pool.length - 1; j >= 0; j--) if (pool[j] === d) pool.splice(j, 1);
      const bfx = markEffects(meta, d).brawl;
      if (bfx < 0 && rand() < -bfx) continue; // a seasoned brawler ducks
      const h = hurtHero(meta, d, 'a tavern brawl', rand, GRAVE.brawl, 1, 'brawl');
      if (h) ev.push({ name: d.name, cause: 'a tavern brawl', ...h });
    }
  }
  // prison breaks
  if (rand() < chance(breakoutChance(meta))) ev.push(...prisonBreak(meta, rand));
  // the deep's own dangers
  if (rand() < chance(collapseChance(meta))) ev.push(...collapse(meta, rand));
  if (rand() < chance(feverChance(meta))) ev.push(...fever(meta, rand));
  if (rand() < chance(horrorChance(meta))) ev.push(...horror(meta, rand));
  // old age
  for (const d of meta.dwarves.slice()) {
    if (!d.span) continue;
    const st = ageStatus(d);
    if (st && !d.oldWarned) { d.oldWarned = true; addLedger(meta, `${d.name} is growing old: their long service nears its end.`); ev.push({ name: d.name, old: true, daysLeft: st.daysLeft || 0 }); }
    if (st && st.frail && rand() < chance(0.03 + 0.02 * st.over / 30)) { kill(meta, d, 'old age, full of years', null, rand); ev.push({ name: d.name, cause: 'old age', dead: true }); }
  }
  ev.push(...kinTick(meta, chance, rand));
  if (meta.stats) meta.stats.peakPop = Math.max(meta.stats.peakPop || 0, population(meta));
  // company masters gain a little renown for every day they lead
  meta.ledCarry = (meta.ledCarry || 0) + days;
  while (meta.ledCarry >= 1) {
    meta.ledCarry -= 1;
    for (const [role, c] of Object.entries(meta.companies || {})) { const m = c.master != null && meta.dwarves.find((d) => d.id === c.master); if (m) { deed(m, 'led'); m.deeds.ledRoles = m.deeds.ledRoles || {}; m.deeds.ledRoles[role] = (m.deeds.ledRoles[role] || 0) + 1; } }
  }
  return ev;
}
// captives fight their way out; the guards stand in the way
export function prisonBreak(meta, rand = Math.random, extra = null) {
  const ev = [];
  const ps = prisoners(meta);
  if (!ps.length) return ev;
  const lost = Math.max(1, Math.ceil(ps.length * (0.3 + 0.5 * rand())));
  meta.prisoners = ps.slice(lost);
  meta.stats.breakouts = (meta.stats.breakouts || 0) + 1;
  addLedger(meta, `A prison break! ${lost} captive${lost > 1 ? 's' : ''} fought their way out${extra ? ` (${extra})` : ''}.`);
  ev.push({ breakout: lost });
  for (const d of meta.dwarves.slice()) {
    const base = d.role === 'guard' ? 0.2 : 0;
    if (base && !isHurt(d) && !d.away && rand() < base * injuryResist(meta, d)) { const h = hurtHero(meta, d, 'a prison break', rand, GRAVE.breakout, 1, 'breakout'); if (h) ev.push({ name: d.name, cause: 'a prison break', ...h }); }
  }
  return ev;
}

export function companyName(meta, role) {
  const c = meta.companies[role];
  const R = RANKS[rankOf(c ? c.workers : 0)];
  return `${roleName(role)}s’ ${R.name}`;
}

// ---------- Dangers of the deep ----------
export const collapseChance = (meta) => (meta.depth >= 5 ? 0.012 * depthDanger(meta) : 0);
export const feverChance = (meta) => { const p = population(meta); return p >= 40 ? Math.min(0.06, 0.00015 * p) : 0; };
// about once a month when they first appear, every two or three weeks further down
export const horrorChance = (meta) => (meta.depth >= 7 ? Math.min(0.08, 0.033 * (1 + 0.6 * (meta.depth - 7))) : 0);
// lose some company hands (from the given companies, or all of them)
function loseHands(meta, n, roles = null) {
  const cs = Object.entries(meta.companies || {}).filter(([r, c]) => c.workers > 0 && (!roles || roles.includes(r)));
  const total = cs.reduce((a, [, c]) => a + c.workers, 0);
  let lost = 0;
  for (const [, c] of cs) { const k = Math.min(c.workers, Math.round(n * c.workers / Math.max(1, total))); c.workers -= k; lost += k; }
  return lost;
}
// a shaft gives way: miners are buried
export function collapse(meta, rand = Math.random) {
  const ev = [];
  const where = layer(Math.max(0, meta.depth - 1 - Math.floor(rand() * Math.min(3, meta.depth)))).name;
  const pool = meta.dwarves.filter((d) => d.role === 'miner' && !isHurt(d));
  const n = Math.min(pool.length, 1 + Math.floor(rand() * 3));
  const hands = loseHands(meta, Math.round(((meta.companies.miner || { workers: 0 }).workers) * (0.01 + 0.03 * rand())), ['miner']);
  addLedger(meta, `A collapse in the ${where}!${hands ? ` ${hands} hand${hands > 1 ? 's' : ''} lost beneath the rock.` : ''}`);
  ev.push({ event: 'collapse', where, hands });
  for (let k = 0; k < n; k++) {
    const d = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    if (rand() < 0.4 + 0.6 * injuryResist(meta, d)) { const h = hurtHero(meta, d, oneThe(`a collapse in the ${where}`), rand, 0.7, 1, 'collapse'); if (h) ev.push({ name: d.name, cause: 'a collapse', ...h }); }
  }
  return ev;
}
// fever spreads through a crowded hold; the infirmary contains it, armor does nothing
export function fever(meta, rand = Math.random) {
  const ev = [];
  const care = infirmaryCare(meta) / 0.6; // 0..1
  const pool = meta.dwarves.filter((d) => !isHurt(d));
  const n = Math.min(pool.length, Math.max(1, Math.round((2 + rand() * 3) * (1 - 0.5 * care))));
  const hands = loseHands(meta, Math.round(population(meta) * (0.01 + 0.02 * rand()) * (1 - 0.6 * care)));
  addLedger(meta, `Fever spreads through the halls.${hands ? ` ${hands} hand${hands > 1 ? 's' : ''} did not recover.` : ''}`);
  ev.push({ event: 'fever', hands });
  for (let k = 0; k < n; k++) {
    const d = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    if (markEffects(meta, d).fever < 0 && rand() < -markEffects(meta, d).fever) continue; // shrugged it off
    const h = hurtHero(meta, d, 'the fever', rand, 0.35, 0, 'fever');
    if (h) ev.push({ name: d.name, cause: 'the fever', ...h });
  }
  return ev;
}
// ---------- The horrors of the deep ----------
// The clan never speaks their true names. These are what the dwarves call them.
export const HORROR_NAMES = [
  'Old Unlight', 'the Hollow-Mouth', 'Grandmother Hunger', 'the Quiet Weight', 'the Lampless', 'Stonegrief',
  'the Many-Kneed', 'He-Under-the-Seam', 'the Unhewn', 'the Drowned Choir', 'the Long Listening', 'the Wet Hand',
  'Mother of Echoes', 'the Ninth Shadow', 'Breath-in-the-Rock', 'the Patient Dark', 'the One Who Counts', 'Lantern-Eater',
  'the Grey Guest', 'the Pale Tally', 'Deep Uncle', 'the Thing Behind the Wall', 'Nobody’s Footsteps', 'the Unswept',
  'the Sleeper’s Cousin', 'the Seam-Walker', 'Cold Neighbour', 'the Last Miner', 'the Weeping Vein', 'the Unmade Door',
  'Hush', 'the Hungry Arithmetic', 'the Root of the Mountain', 'the Unkind Hour', 'Gravel-Tongue', 'the Drip',
  'the Second Silence', 'Kinless', 'the Borrowed Face', 'the Undertow',
];
// and when those run out, the clan coins new ones
const HORROR_ADJ = ['Hollow', 'Lampless', 'Patient', 'Pale', 'Unhewn', 'Wet', 'Quiet', 'Weeping', 'Grey', 'Hungry', 'Unkind', 'Cold', 'Sleepless', 'Breathing', 'Crooked', 'Sunless', 'Grinning', 'Listening'];
const HORROR_NOUN = ['Guest', 'Weight', 'Choir', 'Hand', 'Tally', 'Neighbour', 'Door', 'Hour', 'Listener', 'Mouth', 'Mother', 'Uncle', 'Shepherd', 'Miner', 'Lantern', 'Bell', 'Smile', 'Debt'];
// what the survivors could say about what they saw (never quite enough)
export const HORROR_FORMS = [
  'a shape the lanterns refused to touch', 'something with too many elbows and no light in it', 'a silence wearing the shape of a dwarf',
  'a hunger that moved the rock instead of itself', 'a sound that left no echo', 'a wrongness in the angles of the tunnel',
  'a thing they could describe only by what it was not', 'a weight in the dark that breathed', 'teeth, or the memory of teeth',
  'a face that was mostly mouth, and the mouth was mostly dark', 'a crowd of hands that belonged to no one', 'the dark itself, standing up',
  'something that wore the walls like a coat', 'a stillness that was closer each time they looked', 'a smell of cold iron and old prayers',
  'a light that made everything darker', 'a voice that used the names of the dead', 'an outline the eye kept sliding off',
  'something folded wrong, unfolding', 'a door where no door should be, opening', 'a long slow pressure, as if the mountain were remembering',
  'footprints that pointed the wrong way', 'a shadow that cast the lantern', 'a heartbeat inside the stone', 'something wet that wanted to be warm',
  'a song sung backwards by a throat of gravel', 'a hole in the dark the shape of hunger', 'many eyes, and none of them were open',
];
export const HORROR_BANISH = 3; // drive one off this many times and it is banished for good
export const horrorsKnown = (meta) => meta.horrors || (meta.horrors = []);
export const horrorById = (meta, id) => horrorsKnown(meta).find((x) => x.id === id);
function newHorror(meta, rand) {
  const H = horrorsKnown(meta);
  const usedN = new Set(H.map((x) => x.name)), usedF = new Set(H.map((x) => x.form));
  let names = HORROR_NAMES.filter((n) => !usedN.has(n));
  let name = names.length ? names[Math.floor(rand() * names.length)] : null;
  for (let k = 0; !name && k < 50; k++) { const n = `the ${HORROR_ADJ[Math.floor(rand() * HORROR_ADJ.length)]} ${HORROR_NOUN[Math.floor(rand() * HORROR_NOUN.length)]}`; if (!usedN.has(n)) name = n; }
  const forms = HORROR_FORMS.filter((f) => !usedF.has(f));
  const form = (forms.length ? forms : HORROR_FORMS)[Math.floor(rand() * (forms.length || HORROR_FORMS.length))];
  const h = { id: 'h' + (H.length + 1), name: name || `the Nameless ${H.length + 1}`, form, layer: meta.depth - 1, first: now(), hold: meta.holdNo, seen: 0, taken: [], scarred: [], repelled: 0, menace: 1, banished: null, namedBy: null };
  H.push(h);
  return h;
}
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export const horrorTitle = (h) => cap(h.name);
// the chance a hero drives a horror off: their level and armor, guards at hand and wards, against how much it has learned
export function repelChance(meta, d, h) {
  const guards = meta.dwarves.filter((x) => x.role === 'guard' && !isHurt(x) && x !== d).length;
  return Math.max(0.05, Math.min(0.75, 0.15 + 0.015 * dwarfLevel(d) + 0.05 * (d.armor || 0) + Math.min(0.2, 0.02 * guards) + 0.04 * runeLv(meta, 'ward') - 0.06 * ((h ? h.menace : 1) - 1) + markEffects(meta, d).repel));
}
// something from far below hunts the hold's most famous hero
export function horror(meta, rand = Math.random) {
  const ev = [];
  const active = horrorsKnown(meta).filter((x) => !x.banished && x.layer <= meta.depth - 1);
  const h = active.length && rand() < Math.min(0.8, 0.35 + 0.15 * active.length) ? active[Math.floor(rand() * active.length)] : newHorror(meta, rand);
  h.seen++;
  const d = meta.dwarves.filter((x) => !isHurt(x) && !x.away).sort((a, b) => renownScore({ ...b, level: dwarfLevel(b), died: now() }) - renownScore({ ...a, level: dwarfLevel(a), died: now() }))[0];
  const fresh = h.seen === 1;
  if (d && !h.namedBy) h.namedBy = d.name;
  addLedger(meta, fresh ? `Something stirs below… A thing came up from ${layer(h.layer).name}: ${h.form}. The clan names it ${h.name}.` : `Something stirs below… ${horrorTitle(h)} has returned${d ? `, hunting ${d.name}` : ''}.`);
  if (fresh) moment(meta, '👁', `A thing came up from ${layer(h.layer).name}: ${h.form}. The clan named it ${h.name}.`);
  ev.push({ event: 'horror', id: h.id, name: h.name, form: h.form, fresh, target: d ? d.name : null });
  if (!d) return ev;
  d.deeds = d.deeds || {};
  if (rand() < repelChance(meta, d, h)) {
    h.repelled++; h.menace++;
    deed(d, 'horrors'); d.deeds.horrorNames = [...new Set([...(d.deeds.horrorNames || []), h.name])];
    if (h.repelled >= HORROR_BANISH) {
      h.banished = { by: d.name, at: now(), hold: meta.holdNo };
      deed(d, 'banished'); d.deeds.banishedNames = [...(d.deeds.banishedNames || []), h.name];
      addLedger(meta, `${d.name} drove ${h.name} back into the deep for the last time. It is banished, and the clan will sing of it.`);
      life(meta, 'banished'); moment(meta, '🔥', `${d.name} banished ${h.name} into the deep forever.`);
      meta.banishNews = [...(meta.banishNews || []), { hero: d.name, id: h.id, name: h.name, form: h.form, taken: h.taken.slice(), at: now() }];
      ev.push({ name: d.name, horror: h.name, banished: true });
    } else {
      addLedger(meta, `${d.name} stood against ${h.name} and drove it off. It will remember.`);
      life(meta, 'repelled');
      ev.push({ name: d.name, horror: h.name, repelled: true });
    }
    return ev;
  }
  const res = hurtHero(meta, d, h.name, rand, 0.8, 0.5, 'horror');
  if (res && res.dead) {
    h.taken.push(d.name); h.menace++;
    const rec = meta.fallen[meta.fallen.length - 1];
    if (rec && rec.id === d.id) { rec.horror = { id: h.id, name: h.name, form: h.form }; rec.renown = renownScore(rec); }
  } else if (res) {
    h.scarred.push(d.name);
    deed(d, 'horrors'); d.deeds.horrorNames = [...new Set([...(d.deeds.horrorNames || []), h.name])];
  }
  if (res) ev.push({ name: d.name, cause: h.name, horror: h.name, ...res });
  return ev;
}

export const rewardText = (rw) => [rw.gold ? `${rw.gold} gold` : '', rw.copper ? `${rw.copper} copper bars` : '', rw.stone ? `${rw.stone} grey stone` : ''].filter(Boolean).join(' + ');

// ---------- The holds of the clan ----------
function holdCounters(meta) { const st = meta.stats || {}; return { raidsWon: st.raidsWon || 0, raidsLost: st.raidsLost || 0, masterworks: st.masterworks || 0, executions: st.executions || 0, horns: st.horns || 0 }; }
export function startHoldRecord(meta, from) {
  meta.holds = meta.holds || {};
  const f = meta.founder;
  meta.holds[meta.holdNo] = { no: meta.holdNo, name: holdName(meta), mountain: meta.mountain, founded: now(), founderName: f ? f.name : null, founderId: f ? f.dwarfId : null, from, start: holdCounters(meta), end: null };
  moment(meta, '🏔', `${f ? f.name : 'The clan'} founded ${holdName(meta)} beneath ${MOUNTAIN[meta.mountain] ? MOUNTAIN[meta.mountain].name : 'the mountain'}${from ? `, sent out from ${from}` : ''}.`);
  meta.stats.peakPop = population(meta);
}
function endHoldRecord(meta) {
  const rec = (meta.holds || {})[meta.holdNo];
  if (!rec) return;
  rec.end = { at: now(), depth: meta.depth, gold: meta.stats.goldHold || 0, pop: population(meta), peakPop: Math.max(meta.stats.peakPop || 0, population(meta)), counters: holdCounters(meta), gate: meta.rooms.gatehouse, hall: meta.rooms.greathall };
}
// everything worth telling about one hold, past or present
export function holdSummary(meta, no) {
  const rec = (meta.holds || {})[no] || { no, name: holdName(meta, no), mountain: no === meta.holdNo ? meta.mountain : null, founded: null, founderName: null, from: null, start: null, end: null };
  const current = no === meta.holdNo;
  const e = rec.end;
  const counters = current ? holdCounters(meta) : e ? e.counters : null;
  const since = (k) => (counters && rec.start ? counters[k] - (rec.start[k] || 0) : null);
  const fallen = (meta.fallen || []).filter((f) => f.hold === no);
  const until = current ? now() : e ? e.at : null;
  return {
    no, name: rec.name || holdName(meta, no), current, mountain: rec.mountain ? MOUNTAIN[rec.mountain].name : null,
    founded: rec.founded, founderName: rec.founderName, from: rec.from, days: rec.founded && until ? Math.max(0, Math.floor((until - rec.founded) / 86400000)) : null,
    depth: current ? meta.depth : e ? e.depth : null, gold: current ? meta.stats.goldHold || 0 : e ? e.gold : null,
    pop: current ? population(meta) : e ? e.pop : null, peakPop: current ? Math.max(meta.stats.peakPop || 0, population(meta)) : e ? e.peakPop : null,
    raidsWon: since('raidsWon'), raidsLost: since('raidsLost'), masterworks: since('masterworks'),
    gate: current ? meta.rooms.gatehouse : e ? e.gate : null, hall: current ? meta.rooms.greathall : e ? e.hall : null,
    fallen, artifacts: (meta.artifacts || []).filter((a) => a.hold === no),
    horrors: (meta.horrors || []).filter((x) => x.hold === no), banished: (meta.horrors || []).filter((x) => x.banished && (x.banished.hold || x.hold) === no),
  };
}

// ---------- Marks left by old wounds ----------
const passiveRemedy = (meta, kind) => {
  switch (kind) {
    case 'infirmary': return meta.rooms.infirmary >= 5;
    case 'infirmary3': return meta.rooms.infirmary >= 3;
    case 'tavern': return meta.rooms.tavern >= 4 && (meta.dwarves.some((x) => x.role === 'skald') || !!(meta.companies && meta.companies.skald));
    case 'ale': return meta.rooms.brewery >= 3;
    case 'honey': return plotCrops(meta).includes('bees');
    case 'food': return meta.rooms.farm >= 6;
  }
  return false;
};
// is this mark's harm taken away (crafted remedy, a passive cure, the right trade, or its horror banished)?
export function markEased(meta, d, mk) {
  const M = W.MARK[mk.id];
  if (!M || M.good) return false;
  if (mk.fixed) return 'remedy';
  if (M.remedy && M.remedy.passive && passiveRemedy(meta, M.remedy.passive)) return 'passive';
  if (mk.id === 'nightmares' && mk.horror && (meta.horrors || []).some((h) => h.id === mk.horror && h.banished)) return 'banished';
  if (M.free && M.free.includes(d.role)) return 'role';
  if (M.only && !M.only.includes(d.role)) return 'role';
  return false;
}
const NO_MARKS = { work: 0, workRisk: 0, brawl: 0, heal: 0, death: 0, repel: 0, xp: 0, fever: 0 };
// one hero's small bonuses and burdens from their marks (kept within narrow bounds)
export function markEffects(meta, d) {
  const tf = trinketFx(d);
  if ((!d || !d.marks || !d.marks.length) && !tf) return NO_MARKS;
  const e = { work: 0, workRisk: 0, brawl: 0, heal: 0, death: 0, repel: 0, xp: 0, fever: 0, exped: 0, road: 0 };
  for (const mk of d.marks || []) {
    const M = W.MARK[mk.id];
    if (!M || (!M.good && markEased(meta, d, mk))) continue;
    for (const k of Object.keys(e)) if (M.eff[k]) e[k] += M.eff[k];
  }
  e.work = Math.max(-0.08, Math.min(0.05, e.work));
  // what they carry
  if (tf) for (const k of Object.keys(tf)) e[k] += tf[k];
  return e;
}
// the whole hold's share: scars that rally the guards, tales told in the tavern, nightmares in the halls
export function holdMarkEffects(meta) {
  let def = 0, cheer = 0;
  for (const d of meta.dwarves || []) for (const mk of d.marks || []) {
    const M = W.MARK[mk.id];
    if (!M || (!M.good && markEased(meta, d, mk))) continue;
    def += M.eff.def || 0; cheer += M.eff.cheer || 0;
  }
  return { def: Math.min(0.05, def), cheer: Math.max(-0.02, Math.min(0.02, cheer)) };
}
export function remedyCost(meta, mk) {
  const M = W.MARK[mk.id];
  if (!M || !M.remedy || !M.remedy.craft) return null;
  const R = M.remedy, k = 1 + 0.3 * Math.max(0, meta.depth - 2);
  return { name: R.craft, gold: Math.ceil(R.gold * k), bars: R.bars ? [R.bars[0], Math.ceil(R.bars[1] * k)] : null, gems: R.gems || 0, favor: R.favor || null };
}
export function canRemedy(meta, mk) {
  const c = remedyCost(meta, mk);
  if (!c || mk.fixed) return { ok: false, c };
  if (c.bars && c.bars[0] >= meta.depth) return { ok: false, c, why: `Needs ${layer(c.bars[0]).metal} bars: dig deeper` };
  if (c.favor && favorLevel(meta, c.favor) < 1) return { ok: false, c, why: 'Needs the elves’ favor (trade with their caravans)' };
  const ok = meta.gold >= c.gold && (!c.bars || meta.bars[c.bars[0]] >= c.bars[1]) && meta.gems >= c.gems;
  return { ok, c };
}
export function buyRemedy(meta, dwarfId, markId) {
  const d = meta.dwarves.find((x) => x.id === dwarfId);
  const mk = d && (d.marks || []).find((x) => x.id === markId);
  if (!mk) return false;
  const { ok, c } = canRemedy(meta, mk);
  if (!ok) return false;
  meta.gold -= c.gold; if (c.bars) meta.bars[c.bars[0]] -= c.bars[1]; meta.gems -= c.gems;
  mk.fixed = c.name;
  addLedger(meta, `${d.name} now has ${c.name.toLowerCase()}: ${W.MARK[mk.id].name.toLowerCase()} no longer holds them back.`);
  return true;
}
function fatalTail(rec) {
  const k = rec.wound && rec.wound.key;
  if (!k) return '';
  if (W.isFoeKey(k)) return `, ${rec.cause}`;
  const t = W.causeTail(k);
  return t ? ` ${t}` : '';
}
export const markInfo = (id) => W.MARK[id];

// =====================================================================
// The builders' yard: some upgrades take real time
// =====================================================================
export const BUILD_CREWS = 2, BUILD_QUEUE = 2;
// first construction of the later rooms (the guide's rooms are built at once)
export const NEW_ROOM_SECS = { infirmary: 1800, jail: 1800, guildhall: 7200, runehall: 10800, tomb: 10800, library: 21600, museum: 43200 };
// re-facing the hall in finer stone
export const REFACE = { 24: { secs: 43200, stone: 'white marble' }, 49: { secs: 86400, stone: 'green marble' }, 99: { secs: 172800, stone: 'gold-veined marble' } };
export const GRAND_SECS = [7200, 28800, 86400, 259200, 604800];
// how long the upgrade from level L takes, before the miners speed it (0 = at once)
export function baseBuildTime(id, L) {
  if (ROOM[id].grand) return GRAND_SECS[L] || 0;
  if (L === 0 && NEW_ROOM_SECS[id]) return NEW_ROOM_SECS[id];
  return REFACE[L] ? REFACE[L].secs : 0;
}
// miners cut the stone and speed the work: up to half the time with a great many of them
export const masonSpeed = (meta) => Math.max(0.5, 1 / (1 + 0.005 * rolePower(meta, 'miner', 1)));
export const buildTime = (meta, id, L) => { const b = baseBuildTime(id, L); return b ? Math.round(b * masonSpeed(meta)) : 0; };
export const buildKind = (id, L) => (ROOM[id].grand ? 'grand' : L === 0 ? 'new' : 'reface');
export const buildOf = (meta, id) => (meta.builds || []).find((b) => b.room === id);
function orderBuild(meta, id, secs) {
  meta.builds = meta.builds || [];
  const from = meta.rooms[id];
  meta.builds.push({ room: id, from, kind: buildKind(id, from), secs, start: null, end: null });
  startBuilds(meta);
  const b = buildOf(meta, id);
  addLedger(meta, `The builders ${b.start ? 'begin' : 'will begin'} ${b.kind === 'new' ? `cutting the ${ROOM[id].name}` : b.kind === 'reface' ? `re-facing the ${ROOM[id].name} in ${REFACE[from].stone}` : `the next stage of the ${ROOM[id].name}`}${b.start ? '' : ' when a crew is free'}.`);
}
function startBuilds(meta) {
  let busy = meta.builds.filter((b) => b.start != null).length;
  for (const b of meta.builds) if (b.start == null && busy < BUILD_CREWS) { b.start = now(); b.end = now() + b.secs * 1000; busy++; }
}
// finish what is done (in order) and start the queue; returns what was finished
export function tickBuilds(meta) {
  const done = [];
  if (!meta.builds || !meta.builds.length) return done;
  for (let guard = 0; guard < 8; guard++) {
    const fin = meta.builds.filter((b) => b.end != null && b.end <= now()).sort((a, b) => a.end - b.end)[0];
    if (!fin) break;
    meta.builds = meta.builds.filter((b) => b !== fin);
    meta.rooms[fin.room] = fin.from + 1;
    if (fin.room === 'infirmary') infirmaryUpgraded(meta, fin.from, fin.from + 1);
    done.push({ room: fin.room, kind: fin.kind, level: fin.from + 1 });
    addLedger(meta, fin.kind === 'new' ? `The ${ROOM[fin.room].name} is raised! By pick and hammer!` : fin.kind === 'reface' ? `The ${ROOM[fin.room].name} gleams in ${REFACE[fin.from].stone}.` : `The ${ROOM[fin.room].name} is raised to its next stage: ${GRAND_STAGES[fin.room][fin.from]}!`);
    // the next job starts when this one ended, not later
    const t0 = fin.end;
    for (const b of meta.builds) if (b.start == null && meta.builds.filter((x) => x.start != null).length < BUILD_CREWS) { b.start = t0; b.end = t0 + b.secs * 1000; }
  }
  startBuilds(meta);
  return done;
}
// progress of a build (0..1) and its stage
export function buildProgress(b) {
  if (!b || b.start == null) return { pct: 0, stage: 'queued', left: b ? b.secs : 0 };
  const pct = Math.max(0, Math.min(1, (now() - b.start) / Math.max(1, b.end - b.start)));
  const stage = b.kind === 'reface' ? (pct < 0.15 ? 'survey' : pct < 0.9 ? 'raising' : 'finishing') : pct < 0.25 ? 'survey' : pct < 0.5 ? 'framing' : pct < 0.9 ? (b.kind === 'grand' ? 'carving' : 'raising') : 'finishing';
  return { pct, stage, left: Math.max(0, (b.end - now()) / 1000) };
}
// the war horn calls every hand to the builders too: a chunk off the job nearest done
function hurryBuild(meta) {
  const act = (meta.builds || []).filter((b) => b.start != null).sort((a, b) => a.end - b.end)[0];
  if (!act) return 0;
  const cut = Math.min(Math.max(0, act.end - now()), Math.max(1800, 0.1 * act.secs) * 1000);
  act.end -= cut;
  return cut / 1000;
}
export const nextBuildNote = (meta, id) => {
  const L = meta.rooms[id];
  const s0 = buildTime(meta, id, L);
  if (!s0) return null;
  const k = buildKind(id, L);
  return { secs: s0, text: k === 'new' ? `Building it takes ${fmtDur(s0)}` : k === 'reface' ? `Level ${L + 1} re-faces it in ${REFACE[L].stone}: takes ${fmtDur(s0)}` : `This stage takes ${fmtDur(s0)} to build` };
};

// =====================================================================
// Where the miners work
// =====================================================================
// Each shaft has a priority (Off, Low, Normal, High). Heroes can be placed at a shaft and a shaft can
// take a set number of company hands; everyone else fills the shafts by priority, deepest first among equals.
// A shaft's room is counted in a hero's work: a hero fills about one place, a company hand a fraction of one.
export const PRIO = ['Off', 'Low', 'Normal', 'High'];
export const prioOf = (meta, i) => { const p = (meta.minePrio || [])[i]; return p == null ? 2 : p; };
const baseHands = (meta, i) => 1 + (i === 0 && meta.shafts[0] >= 3 ? 1 : 0);
export const handPow = (meta) => WORKER_POWER * companyMult(meta, 'miner');
export const mineHands = (meta) => (meta.companies && meta.companies.miner ? meta.companies.miner.workers : 0);
export const heroMiners = (meta) => meta.dwarves.filter((d) => d.role === 'miner');
// shafts in the order the miners fill them: highest priority first, deepest first among equals
export const shaftOrder = (meta) => meta.shafts.map((L, i) => i).sort((a, b) => prioOf(meta, b) - prioOf(meta, a) || b - a);
export function placeMiners(meta, morale = 1, base = meta.shafts.map((L, i) => baseHands(meta, i))) {
  const n = meta.shafts.length, crew = base.slice();
  const room = (i) => Math.max(0, shaftSpots(meta.shafts[i]) - crew[i]);
  const heroesAt = meta.shafts.map(() => []), handsHere = meta.shafts.map(() => 0), bumped = [];
  const hp = handPow(meta);
  let hands = mineHands(meta), idle = 0;
  // while the miners are focused on a dig, they all go where the dig needs them
  const focus = meta.digFocus && meta.focusCrew ? meta.focusCrew : null;
  // while the hold saves for something, they fill the shaft that yields what is still missing first
  const aimAt = focus ? null : aimShaft(meta);
  const handSet = focus || aimAt != null ? [] : (meta.handsAt || []);
  const order = shaftOrder(meta);
  if (aimAt != null) order.sort((a, b) => (b === aimAt ? 1 : 0) - (a === aimAt ? 1 : 0));
  const put = (i, d, p) => { const k = Math.min(p, room(i)); crew[i] += k; heroesAt[i].push(d.id); idle += p - k; };
  const putHands = (i, want) => { const k = Math.max(0, Math.min(want, hands, Math.floor(room(i) / hp + 1e-9))); crew[i] += k * hp; handsHere[i] += k; hands -= k; };
  const pool = [];
  // heroes placed at a shaft go there, if it has room for them
  for (const d of heroMiners(meta)) {
    const p = dwarfPower(meta, d, morale);
    if (p <= 0) continue;
    const at = focus || aimAt != null ? null : d.shaft;
    if (at != null && at < n && room(at) >= p - 1e-9) put(at, d, p);
    else { if (at != null && at < n) bumped.push(d.id); pool.push([d, p]); }
  }
  pool.sort((a, b) => b[1] - a[1]);
  // set numbers of hands, in priority order
  if (hp > 0) for (const i of order) if (handSet[i] != null) putHands(i, handSet[i]);
  // a dig focus: fill each needed vein to the size worked out for it
  if (focus) for (let i = n - 1; i >= 0; i--) {
    if (focus[i] == null) continue;
    const want = () => Math.min(room(i), focus[i] - (crew[i] - base[i]));
    for (let k = 0; k < pool.length && want() > 0.25; k++) if (pool[k][1] <= want() + 0.25) { put(i, pool[k][0], pool[k][1]); pool.splice(k--, 1); }
    if (hp > 0 && want() > 0) putHands(i, Math.floor(want() / hp + 1e-9));
  }
  // everyone else fills the shafts by priority (Off shafts keep only their own hands)
  const open = order.filter((i) => (prioOf(meta, i) > 0 || i === aimAt) && (!focus || focus[i] == null));
  for (const [d, p] of pool) {
    let at = open.find((i) => room(i) >= p - 1e-9);
    if (at == null) at = open.reduce((best, i) => (room(i) > 0.01 && (best == null || room(i) > room(best)) ? i : best), null);
    if (at == null) { idle += p; continue; }
    put(at, d, p);
  }
  if (hp > 0) for (const i of open) if (handSet[i] == null) putHands(i, hands);
  const idleHeroes = heroMiners(meta).filter((d) => dwarfPower(meta, d, morale) > 0 && !heroesAt.some((a) => a.includes(d.id))).length;
  return { crew, idle: idle + hands * hp, idleHands: hands, idleHeroes, heroesAt, handsHere, bumped, handPow: hp };
}
// ---------- Saving for one thing ----------
// The player picks a room or a shaft to save for. The crafters leave its bars alone, and the miners and the
// smelter work on whatever it still lacks: first its bars, then its stone. The crews' own settings are never
// changed, so everyone is back in place as soon as nothing is missing.
export const isAim = (meta, k, id) => !!meta.aim && meta.aim.k === k && meta.aim.id === id;
export function aimCost(meta, aim = meta.aim) {
  if (!aim) return null;
  if (aim.k === 'shaft') {
    if (!(aim.id < meta.shafts.length)) return null;
    const L = meta.shafts[aim.id], b = shaftBars(aim.id, L);
    return { gold: shaftCost(aim.id, L), bars: b.bars ? [b.metal, b.bars] : null, stone: null };
  }
  if (!ROOM[aim.id]) return null;
  const c = canUpgradeRoom(meta, aim.id);
  if (c.locked || c.max || c.building || (c.bc && c.bc.metal >= meta.depth) || (c.sc && stoneSource(c.sc.type) >= meta.depth)) return null;
  return { gold: c.gold, bars: c.bc ? [c.bc.metal, c.bc.bars] : null, stone: c.sc ? [c.sc.type, c.sc.n] : null };
}
// what is still missing, counting a haul that waits to be collected
function aimShort(meta) {
  const c = aimCost(meta), p = meta.pending || {};
  if (!c) return null;
  const lack = (need, have, more) => { if (!need) return null; const n = need[1] - have[need[0]] - ((more || [])[need[0]] || 0); return n > 1e-6 ? [need[0], n] : null; };
  return { bars: lack(c.bars, meta.bars, p.bars), stone: lack(c.stone, meta.stone, p.stone) };
}
const steering = (meta) => (meta.aim && meta.aim.steer && !meta.digFocus ? aimShort(meta) : null);
function aimMetal(meta) { const s = steering(meta); return s && s.bars ? s.bars[0] : null; }
export function aimShaft(meta) {
  const s = steering(meta);
  if (!s || !(s.bars || s.stone)) return null;
  let best = null, bv = 0;
  meta.shafts.forEach((L, i) => {
    const yields = s.bars ? (metalOf(i) === s.bars[0] ? 1 : 0) : stoneYield(i)[s.stone[0]];
    const v = yields * shaftSpots(L) * shaftMult(L) * shaftDouble(L);
    if (v > bv) { bv = v; best = i; }
  });
  return best;
}
// work through the time ahead in stretches, each until the thing being worked on is no longer missing
function aimStretches(meta, secs, each) {
  let left = secs;
  for (let k = 0; k < 4 && left > 0; k++) {
    const s = aimShort(meta), r = rates(meta);
    let dt = left;
    if (s && s.bars && r.bars[s.bars[0]] > 0) dt = Math.min(dt, s.bars[1] / r.bars[s.bars[0]] + 1);
    else if (s && !s.bars && s.stone && r.stone[s.stone[0]] > 0) dt = Math.min(dt, s.stone[1] / r.stone[s.stone[0]] + 1);
    each(r, dt); left -= dt;
    for (let i = 0; i < NAMED_LAYERS; i++) meta.bars[i] += r.bars[i] * dt;
    for (let j = 0; j < 5; j++) meta.stone[j] += r.stone[j] * dt;
    if (!s || !(s.bars || s.stone)) break;
  }
}
// the average rates over a time away: the miners move on once what they were after has come in
function awayRates(meta, secs) {
  const r = rates(meta), s = steering(meta);
  if (!s || !(s.bars || s.stone) || !(secs > 0)) return r;
  const bars = meta.bars.slice(), stone = meta.stone.slice(), sum = { bars: r.bars.map(() => 0), stone: r.stone.map(() => 0) };
  let done = 0, lastR = r;
  try { aimStretches(meta, secs, (q, dt) => { q.bars.forEach((v, i) => { sum.bars[i] += v * dt; }); q.stone.forEach((v, i) => { sum.stone[i] += v * dt; }); done += dt; lastR = q; }); }
  finally { meta.bars = bars; meta.stone = stone; }
  const rest = Math.max(0, secs - done);
  r.bars = sum.bars.map((v, i) => (v + lastR.bars[i] * rest) / secs); r.stone = sum.stone.map((v, i) => (v + lastR.stone[i] * rest) / secs);
  return r;
}
// hours until everything for it is there (Infinity if something isn't coming in)
export function aimWait(meta, steer = !!(meta.aim && meta.aim.steer)) {
  const c = aimCost(meta);
  if (!c) return null;
  const copy = JSON.parse(JSON.stringify(meta)); copy.aim.steer = steer;
  if (copy.pending) { for (let i = 0; i < NAMED_LAYERS; i++) copy.bars[i] += copy.pending.bars[i] || 0; for (let j = 0; j < 5; j++) copy.stone[j] += (copy.pending.stone || [])[j] || 0; copy.gold += copy.pending.gold || 0; copy.pending = null; }
  const gold = Math.max(0, c.gold - copy.gold) / Math.max(1e-9, rates(copy).gold);
  let t = 0;
  const s0 = aimShort(copy);
  if (s0.bars || s0.stone) {
    if (steer) aimStretches(copy, 400 * 86400, (r, dt) => { const s = aimShort(copy); if (s.bars || s.stone) t += dt; });
    else { const r = rates(copy); if (s0.bars) t = Math.max(t, s0.bars[1] / Math.max(1e-12, r.bars[s0.bars[0]])); if (s0.stone) t = Math.max(t, s0.stone[1] / Math.max(1e-12, r.stone[s0.stone[0]])); }
  }
  const w = Math.max(gold, t) / 3600;
  return w > 24 * 390 ? Infinity : w;
}
// how much of it is there already, by whatever is furthest behind
export function aimProgress(meta) {
  const c = aimCost(meta), p = meta.pending || {};
  if (!c) return 0;
  const part = (need, have) => Math.min(1, need > 0 ? have / need : 1);
  return Math.min(part(c.gold, meta.gold + (p.gold || 0)), c.bars ? part(c.bars[1], meta.bars[c.bars[0]] + ((p.bars || [])[c.bars[0]] || 0)) : 1, c.stone ? part(c.stone[1], meta.stone[c.stone[0]] + ((p.stone || [])[c.stone[0]] || 0)) : 1);
}
export function setAim(meta, k, id) {
  const aim = { k, id, steer: true };
  if (!aimCost(meta, aim)) return null;
  meta.aim = aim;
  // the miners can follow only one goal: a dig they are focused on gives way, but only if they are needed here
  const was = { digFocus: meta.digFocus, focusCrew: meta.focusCrew, smeltFocus: meta.smeltFocus };
  if (was.digFocus) clearFocus(meta);
  const after = aimWait(meta, true), before = aimWait(meta, false);
  aim.steer = after < before - 0.02; // leave the miners be when moving them gains nothing
  if (was.digFocus && !aim.steer) Object.assign(meta, was);
  return { before, after: aim.steer ? after : before, steer: aim.steer, dig: !!was.digFocus && aim.steer };
}
// look again whether moving the miners helps: gold may have been the only thing missing, and has come in since
export function reviewAim(meta) {
  if (!meta.aim || meta.digFocus || !aimCost(meta)) return;
  meta.aim.steer = aimWait(meta, true) < aimWait(meta, false) - 0.02;
}
export function clearAim(meta) { meta.aim = null; }
export const freePlaces = () => 0; // (miners used to wait to be moved into new places)
export function staffShaft(meta, i) { meta.staffed = meta.staffed || []; meta.staffed[i] = meta.shafts[i]; }
export function restaffAll(meta) { meta.staffed = meta.shafts.slice(); }
export function setPrio(meta, i, p) { meta.minePrio = meta.minePrio || []; meta.minePrio[i] = Math.max(0, Math.min(3, p)); endFocus(meta); }
export function setHands(meta, i, n) {
  meta.handsAt = meta.handsAt || [];
  meta.handsAt[i] = n == null ? null : Math.max(0, Math.min(mineHands(meta), Math.round(n)));
  endFocus(meta);
}
export function placeHero(meta, id, i) { const d = meta.dwarves.find((x) => x.id === id); if (!d) return; if (i == null) delete d.shaft; else d.shaft = i; endFocus(meta); }
// every shaft back to Normal, every hero and hand placed by priority
export function resetCrews(meta) { meta.minePrio = []; meta.handsAt = []; for (const d of meta.dwarves) delete d.shaft; endFocus(meta); }
const endFocus = (meta) => { if (meta.digFocus) { meta.digFocus = false; meta.focusCrew = null; } };
export function setCrew(meta, i, n) { setHands(meta, i, n); } // (older callers)
export function setSmeltFocus(meta, m) { meta.smeltFocus = m == null ? null : m; }
// point the miners and the smelter at what the next dig still needs
export function focusDig(meta) {
  const c = digCost(meta.depth);
  const short = c.need.map(([m, n]) => [m, Math.max(0, n - meta.bars[m])]).filter(([m, n]) => n > 0 && m < meta.depth);
  if (!short.length) return false;
  // give each miner, one at a time, to whichever needed vein finishes last, then favour the slowest metal at the smelter
  const shafts = meta.shafts.map((L, i) => i).filter((i) => short.some(([m]) => metalOf(i) === m));
  const total = rates(meta).miners;
  meta.digFocus = true;
  meta.focusCrew = meta.shafts.map((L, i) => (shafts.includes(i) ? 0 : null));
  const finish = () => { const r = rates(meta); return Math.max(...short.map(([m, n]) => n / Math.max(1e-6, r.bars[m] * 3600))); };
  for (let k = 0; k < Math.ceil(total); k++) {
    let best = null, bt = Infinity;
    for (const i of shafts) { if (meta.focusCrew[i] >= shaftSpots(meta.shafts[i]) - baseHands(meta, i)) continue; meta.focusCrew[i]++; const t = finish(); meta.focusCrew[i]--; if (t < bt) { bt = t; best = i; } }
    if (best == null) break;
    meta.focusCrew[best]++;
  }
  const r1 = rates(meta);
  meta.smeltFocus = short.map(([m, n]) => [m, n / Math.max(1e-6, r1.bars[m] * 3600)]).sort((a, b) => b[1] - a[1])[0][0];
  if (finish() >= (() => { const keep = meta.smeltFocus; meta.smeltFocus = null; const t = finish(); meta.smeltFocus = keep; return t; })()) meta.smeltFocus = null;
  meta.digFocus = true;
  addLedger(meta, `The miners turn to the ${short.map(([m]) => layer(m).metal.toLowerCase()).join(' and ')} veins for the dig ahead.`);
  return true;
}
export function clearFocus(meta) { meta.focusCrew = null; meta.smeltFocus = null; meta.digFocus = false; }

// how long the next dig's bars will take at the current rates (hours; Infinity if a metal isn't coming in)
export function digWait(meta) {
  const c = digCost(meta.depth), r = rates(meta);
  let h = 0;
  for (const [m, n] of c.need) { const sh = Math.max(0, n - meta.bars[m]); if (sh > 0) h = Math.max(h, r.bars[m] > 0 ? sh / (r.bars[m] * 3600) : Infinity); }
  return h;
}
// crews set by hand that hold back the next dig's bars, against leaving them all on Auto
export function crewStarve(meta) {
  if (meta.dig || meta.digFocus || !crewsSet(meta)) return null;
  const set = digWait(meta);
  if (!(set > 0)) return null;
  const copy = JSON.parse(JSON.stringify(meta)); resetCrews(copy);
  const auto = digWait(copy);
  return set > auto * 1.3 + 0.5 ? { set, auto } : null;
}
export const crewsSet = (meta) => (meta.minePrio || []).some((p, i) => p != null && p !== 2 && i < meta.shafts.length) || (meta.handsAt || []).some((v) => v != null) || heroMiners(meta).some((d) => d.shaft != null);
export function focusPreview(meta) {
  const copy = JSON.parse(JSON.stringify(meta));
  const before = digWait(copy);
  if (!focusDig(copy)) return null;
  return { before, after: digWait(copy) };
}

// =====================================================================
// Events: a matter for the hold to decide, about once a day
// =====================================================================
export const EVENT_GAP = [16, 32]; // hours between new events
export const EVENT_WAIT = 36;      // hours an event waits for an answer before the hold decides on its own
export const EVENT_MAX = 2;        // waiting at once (a follow-up may make it three)
export const EV_GOLD = 1;          // scales gold rewards from events and expeditions (balance)
const FAMILY_GAP = 60, VARIANT_GAP = 365; // days before the same event, or the same version of a generated one, comes again
const HAND_BY_ID = Object.fromEntries(HAND_EVENTS.map((e) => [e[0], e]));
export const talesOf = (meta) => meta.tales || (meta.tales = { pending: [], next: now() + 3 * 3600e3, last: {}, vars: {}, chains: [], n: 0, answered: 0 });
export const atHome = (d) => !isHurt(d) && !d.away;
const capF = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const goldH = (meta, r) => Math.max(30, r.gold * 3600);
const pick1 = (a, rand) => a[Math.floor(rand() * a.length)];
const ROLE_A = { miner: 'a miner', smith: 'a smith', brewer: 'a brewer', guard: 'a guard', prospector: 'a prospector', artisan: 'an artisan', musician: 'a musician', poet: 'a poet', scribe: 'a scribe', farmer: 'a farmer', mason: 'a mason', jailer: 'a jailer', skald: 'a skald' };
const whoText = (who) => who.split('|').map((k) => ROLE_A[k] || `someone ${(TRAITS[k] ? TRAITS[k].name : k).toLowerCase()}`).join(' or ');
// what a wound key reads as in the chronicle and on a tomb
const CAUSE_TEXT = { goblin: 'goblins', kobold: 'kobolds', spider: 'a cave spider', troll: 'a troll', crawler: 'a deep crawler', worm: 'a tunnel worm', drake: 'a drake', wraith: 'an ember wraith', ghoul: 'ash ghouls', wight: 'a stone wight', drowned: 'the drowned dead', stalker: 'a crystal stalker', hollow: 'the Hollow Ones', nameless: 'the Nameless Deep', wyrm: 'an elder wyrm', cavein: 'a cave-in', block: 'a falling block', forge: 'fire', farm: 'a farm accident', brew: 'a brewery accident', training: 'a training bout', craft: 'a workshop accident', prisoner: 'a prisoner', fall: 'a fall', brawl: 'a brawl', breakout: 'a prison break', collapse: 'a collapse', fever: 'a fever', horror: 'a thing from the deep', beast: 'a wild beast' };

function heroPick(meta, pref, rand, not = []) {
  const pool = meta.dwarves.filter((d) => atHome(d) && !not.includes(d.id));
  if (!pool.length) return null;
  if (pref) { const ks = pref.split('|'); const m = pool.filter((d) => ks.includes(d.role) || ks.includes(d.trait)); if (m.length) return pick1(m, rand); }
  return pick1(pool, rand);
}
function bestActor(meta, who) {
  const ks = who.split('|');
  return meta.dwarves.filter((d) => atHome(d) && (ks.includes(d.role) || ks.includes(d.trait))).sort((a, b) => dwarfLevel(b) - dwarfLevel(a))[0] || null;
}
// does an event fit the hold right now? returns the hero it is about (or true)
function condCheck(meta, cond, chain = false, rand = Math.random) {
  let hero = null, pref = null;
  for (const tk of (cond || '').split(/\s+/).filter(Boolean)) {
    let m;
    if (tk === 'chain') { if (!chain) return null; }
    else if ((m = /^d(\d+)$/.exec(tk))) { if (meta.depth < +m[1]) return null; }
    else if ((m = /^D(\d+)$/.exec(tk))) { if (meta.depth > +m[1]) return null; }
    else if (PEOPLE[tk]) { if (meta.depth < Math.max(2, PEOPLE[tk].unlock)) return null; }
    else if ((m = /^r:(\w+)$/.exec(tk))) { if (!meta.rooms[m[1]]) return null; }
    else if (tk === 'pris') { if (!prisonerCount(meta)) return null; }
    else if (tk === 'co') { if (!Object.keys(meta.companies || {}).length) return null; }
    else if (tk === 'hz') { if (!horrorsKnown(meta).some((x) => !x.banished)) return null; }
    else if ((m = /^h(\d)$/.exec(tk))) { if (meta.dwarves.filter(atHome).length < +m[1]) return null; }
    else if ((m = /^pop(\d+)$/.exec(tk))) { if (population(meta) < +m[1]) return null; }
    else if (tk === 'fallen') { if (!fallenHere(meta).length) return null; }
    else if (tk === 'hurt') { const hs = meta.dwarves.filter((d) => isHurt(d) && !d.away); if (!hs.length) return null; hero = pick1(hs, rand); }
    else if (tk === 'old') { const hs = meta.dwarves.filter((d) => ageStatus(d) && !d.away); if (!hs.length) return null; hero = pick1(hs, rand); }
    else if ((m = /^role:(\w+)$/.exec(tk))) { const hs = meta.dwarves.filter((d) => atHome(d) && d.role === m[1]); if (!hs.length) return null; hero = pick1(hs, rand); }
    else if ((m = /^h:(.+)$/.exec(tk))) pref = m[1];
  }
  if (!meta.dwarves.some(atHome) && !hero) return null;
  return { hero, pref };
}
// the names and places an event talks about
function makeCtx(meta, rand, chk, saved = null) {
  const c = saved ? { ...saved } : {};
  const d = chk.hero || (saved && meta.dwarves.find((x) => x.id === saved.heroId && !x.away)) || heroPick(meta, chk.pref, rand);
  if (d) { c.heroId = d.id; c.hero = d.name; c.role = roleName(d.role).toLowerCase(); c.g = d.gender; }
  const d2 = heroPick(meta, null, rand, d ? [d.id] : []);
  if (!c.hero2) c.hero2 = d2 ? d2.name : 'a young miner';
  const L = layer(meta.depth - 1);
  // raiders who scout, plot and parley: beasts only where there is nothing else
  if (!c.foe) { const fs0 = L.foes.filter((x) => !/spider|worm|crawler|drake|stalker|wyrm/i.test(x)); c.foeRaw = pick1(fs0.length ? fs0 : L.foes, rand); c.foe = c.foeRaw.toLowerCase(); }
  if (!c.town) c.town = pick1(T.TOWNS, rand);
  if (!c.realm) c.realm = pick1(T.REALMS, rand);
  if (!c.kin) c.kin = randomHoldName(rand, [holdName(meta), meta.motherHold]);
  const fl = fallenHere(meta); if (!c.dead && fl.length) c.dead = pick1(fl, rand).name;
  const hz = horrorsKnown(meta).filter((x) => !x.banished); if (!c.horror && hz.length) c.horror = pick1(hz, rand).name;
  const cos = Object.entries(meta.companies || {}).sort((a, b) => b[1].workers - a[1].workers);
  if (!c.company) c.company = cos.length ? companyName(meta, cos[0][0]) : 'miners’ crew';
  return c;
}
// fill the slots in a piece of text
// an effect string is filled token by token, so a name with spaces in it (a beast, a place, a hero)
// stays whole inside a tale: token instead of cutting the deed short
function fillFx(str, c, s = null, actor = null) {
  // a whole-token {s.rew} holds more effects (and maybe a tale of its own): open it up first
  const raw = (str || '').replace(/(^|\s)\{s\.(\w+)\}(?=\s|$)/g, (_, pre, k) => pre + (s && s[k] != null ? s[k] : ''));
  return raw.split(/\s+/).filter(Boolean).map((tk) => { const v = fillText(tk, c, s, actor); return /^tale:/.test(tk) ? v.trim().replace(/\s+/g, '_') : v; }).join(' ');
}
function fillText(str, c, s = null, actor = null) {
  if (!str) return '';
  const pr = c.g === 'f' ? { he: 'she', his: 'her', him: 'her' } : { he: 'he', his: 'his', him: 'him' };
  const L = { hold: c.holdName, mother: c.mother, mountain: c.mountain, layer: c.layer, metal: c.metal, upper: c.upper, next: c.next };
  const get = (k) => {
    switch (k) {
      case 'he': case 'his': case 'him': return pr[k];
      case 'He': case 'His': case 'Him': return capF(pr[k.toLowerCase()]);
      case 'actor': return actor || c.hero || 'someone';
      case 'Foe': return capF(c.foe);
      case 'foe1': return (c.foe || '').replace(/s$/, '').replace(/s(\s)/, '$1');
      case 'foekey': return W.foeFamily(c.foeRaw || c.foe);
      case 'Horror': return capF(c.horror || 'the thing below');
      case 'horror': return c.horror || 'the thing below';
      case 'dead': return c.dead || 'the fallen';
      default: return L[k] != null ? L[k] : c[k] != null ? c[k] : '';
    }
  };
  let out = str;
  for (let pass = 0; pass < 3 && out.includes('{'); pass++) out = out.replace(/\{(s\.)?(\w+)\}/g, (_, sp, k) => (sp ? (s && s[k] != null ? s[k] : '') : get(k)));
  return oneThe(out);
}
function worldCtx(meta) {
  const i = meta.depth - 1;
  return { holdName: holdName(meta), mother: meta.motherHold || 'the mother hold', mountain: (MOUNTAIN[meta.mountain] || MOUNTAINS[0]).name, layer: layer(i).name, metal: layer(i).metal.toLowerCase(), upper: layer(Math.max(0, i - 1)).name, next: layer(meta.depth).name };
}
// the raw parts of an event (from the hand-written list or a generator)
function eventRaw(ev) {
  if (ev.src === 'h') {
    const E = HAND_BY_ID[ev.id];
    if (!E) return null;
    return { title: E[2], text: E[3], choices: E.slice(4), s: null };
  }
  const G = T.GEN[ev.id];
  if (!G) return null;
  return { title: G.titles[ev.ti % G.titles.length], text: G.intros[ev.ii % G.intros.length], choices: G.choices, s: G.subs[ev.si % G.subs.length] };
}
// read a choice's needs: costs (in hours of income, fixed when the event arrives), a hero, a room, a people
function parseNeeds(meta, r, need) {
  const o = { cost: {}, who: null, room: null, pris: false, people: null };
  for (const tk of (need || '').split(/\s+/).filter(Boolean)) {
    let m;
    if ((m = /^gold([\d.]+)$/.exec(tk))) o.cost.gold = Math.max(5, Math.round(+m[1] * goldH(meta, r)));
    else if ((m = /^gems(\d+)$/.exec(tk))) o.cost.gems = +m[1];
    else if ((m = /^bars([\d.]+)$/.exec(tk))) { let best = 0; for (let i = 0; i < Math.min(meta.depth, NAMED_LAYERS); i++) if (meta.bars[i] > meta.bars[best]) best = i; o.cost.bars = { m: best, n: Math.max(5, Math.round(+m[1] * Math.max(5, r.barsH))) }; }
    else if ((m = /^stone([\d.]+)$/.exec(tk))) { let best = 0; for (let k = 0; k < 5; k++) if (meta.stone[k] > meta.stone[best]) best = k; o.cost.stone = { k: best, n: Math.max(10, Math.round(+m[1] * Math.max(10, r.stone[best] * 3600))) }; }
    else if ((m = /^who:(.+)$/.exec(tk))) o.who = m[1];
    else if ((m = /^room:(\w+)$/.exec(tk))) o.room = m[1];
    else if (tk === 'pris') o.pris = true;
    else if (PEOPLE[tk]) o.people = tk;
  }
  return o;
}
export const costText = (c) => [c.gold ? `${fmtShort(c.gold)} gold` : '', c.gems ? `${c.gems} gems` : '', c.bars ? `${fmtShort(c.bars.n)} ${layer(c.bars.m).metal.toLowerCase()}` : '', c.stone ? `${fmtShort(c.stone.n)} ${STONES[c.stone.k].name.toLowerCase()}` : ''].filter(Boolean).join(' + ');
function canPay(meta, c) { return (!c.gold || meta.gold >= c.gold) && (!c.gems || meta.gems >= c.gems) && (!c.bars || meta.bars[c.bars.m] >= c.bars.n) && (!c.stone || meta.stone[c.stone.k] >= c.stone.n); }
function pay(meta, c) { if (c.gold) meta.gold -= c.gold; if (c.gems) meta.gems -= c.gems; if (c.bars) meta.bars[c.bars.m] -= c.bars.n; if (c.stone) meta.stone[c.stone.k] -= c.stone.n; }
function choiceActor(meta, ev, k, nd) {
  if (!nd.who) return null;
  const keep = ev.actors && ev.actors[k] != null && meta.dwarves.find((d) => d.id === ev.actors[k] && atHome(d));
  return keep || bestActor(meta, nd.who);
}
// effects: classify for the hint tags on a choice
function fxTags(fx) {
  const t = new Set();
  for (const tk of (fx || '').split(/\s+/)) {
    if (/^hurt|^hands-|^gold-|^gems-|^bars-|^stone-|^fav:\w+-|^\w+-[\d.]+\//.test(tk)) t.add('bad');
    if (/^gold\+|^sell\+/.test(tk)) t.add('Gold');
    if (/^gems\+/.test(tk)) t.add('Gems');
    if (/^bars\+|^stone\+/.test(tk)) t.add('Bars and stone');
    if (/^relic/.test(tk)) t.add('Maybe a relic');
    if (/^fav:human\+/.test(tk)) t.add('Human favor'); if (/^fav:elf\+/.test(tk)) t.add('Elven favor'); if (/^fav:dwarf\+/.test(tk)) t.add('Dwarven favor');
    if (/^cheer\+/.test(tk)) t.add('Spirits');
    if (/^ore\+/.test(tk)) t.add('More ore');
    if (/^calm\+|^def\+/.test(tk)) t.add('Safer halls');
    if (/^cap\+/.test(tk)) t.add('A captive');
    if (/^hero$|^hands\+/.test(tk)) t.add('Newcomers');
    if (/^heal$/.test(tk)) t.add('Healing');
    if (/^banish$/.test(tk)) t.add('Against the horror');
    if (/^tale:/.test(tk)) t.add('A deed');
  }
  return t;
}
// what the player sees: the event with its slots filled and each choice's state
export function eventView(meta, ev) {
  const raw = eventRaw(ev);
  if (!raw) return null;
  const c = { ...worldCtx(meta), ...ev.ctx };
  const s = raw.s;
  const choices = raw.choices.map((ch, k) => {
    const [label, hint, need, outs] = ch;
    const nd = parseNeeds(meta, rates(meta), need);
    nd.cost = (ev.costs && ev.costs[k]) || nd.cost;
    const actor = choiceActor(meta, ev, k, nd);
    const an = actor ? actor.name : null;
    let ok = true, why = '';
    if (nd.room && !meta.rooms[nd.room]) { ok = false; why = `Needs the ${ROOM[nd.room].name}`; }
    else if (nd.pris && !prisonerCount(meta)) { ok = false; why = 'Needs a captive in the cells'; }
    else if (nd.who && !actor) { ok = false; why = `Needs ${whoText(nd.who)} at home`; }
    else if (!canPay(meta, nd.cost)) { ok = false; why = `Needs ${costText(nd.cost)}`; }
    const tags = new Set(), nBad = outs.filter((o) => fxTags(fillFx(o[2], c, s)).has('bad')).length;
    const bad = nBad > 0 && nBad < outs.length, price = nBad > 0 && nBad === outs.length;
    for (const o of outs) for (const t of fxTags(fillFx(o[2], c, s))) if (t !== 'bad') tags.add(t);
    return { k, label: fillText(label, c, s, an), hint: fillText(hint, c, s, an), ok, why, actor: an, cost: costText(nd.cost), risky: bad, price, safe: !nBad && tags.size > 0, tags: [...tags].slice(0, 2) };
  });
  return { uid: ev.uid, title: fillText(raw.title, c, s), text: fillText(raw.text, c, s), choices, until: ev.until, chain: !!ev.chain, from: ev.from || null };
}
// a new event for the hold
function newEvent(meta, rand, r) {
  const st = talesOf(meta), t = now(), day = 86400000;
  let ev = null;
  // a story continues
  const due = st.chains.filter((x) => x.at <= t).sort((a, b) => a.at - b.at)[0];
  if (due) {
    st.chains = st.chains.filter((x) => x !== due);
    const E = HAND_BY_ID[due.id];
    const chk = E && condCheck(meta, E[1], true, rand);
    if (chk) ev = { src: 'h', id: due.id, ctx: makeCtx(meta, rand, chk, due.ctx), chain: true, from: due.from || null };
  }
  for (let tries = 0; !ev && tries < 12; tries++) {
    if (rand() < 0.5) {
      const ok = HAND_EVENTS.filter((E) => !/\bchain\b/.test(E[1]) && t - ((st.last['h:' + E[0]] || [0])[0] || -1e15) > FAMILY_GAP * day);
      // events seen least come first
      const pool = ok.map((E) => [E, 1 / (1 + ((st.last['h:' + E[0]] || [0, 0])[1] || 0))]);
      let tot = pool.reduce((a, x) => a + x[1], 0), x = rand() * tot, E = null;
      for (const [e, w] of pool) { x -= w; if (x <= 0) { E = e; break; } }
      const chk = E && condCheck(meta, E[1], false, rand);
      if (chk) ev = { src: 'h', id: E[0], ctx: makeCtx(meta, rand, chk) };
    } else {
      const types = Object.entries(T.GEN).filter(([, G]) => condCheck(meta, G.cond, false, rand));
      if (!types.length) continue;
      let tot = types.reduce((a, [, G]) => a + G.w, 0), x = rand() * tot, id = types[0][0];
      for (const [k, G] of types) { x -= G.w; if (x <= 0) { id = k; break; } }
      const G = T.GEN[id];
      const si = Math.floor(rand() * G.subs.length), ii = Math.floor(rand() * G.intros.length), ti = Math.floor(rand() * G.titles.length);
      const fam = `g:${id}:${si}`, vk = `${fam}:${ii}:${ti}`;
      if (t - ((st.last[fam] || [0])[0] || -1e15) <= FAMILY_GAP * day || t - (st.vars[vk] || -1e15) <= VARIANT_GAP * day) continue;
      const chk = condCheck(meta, G.cond, false, rand);
      if (chk) ev = { src: 'g', id, si, ii, ti, ctx: makeCtx(meta, rand, chk) };
    }
  }
  if (!ev) return null;
  ev.uid = ++st.n; ev.at = t; ev.until = t + EVENT_WAIT * 3600e3;
  // costs are fixed now, and the heroes the choices would send
  const raw = eventRaw(ev);
  ev.costs = raw.choices.map((ch) => parseNeeds(meta, r, ch[2]).cost);
  ev.actors = raw.choices.map((ch) => { const nd = parseNeeds(meta, r, ch[2]); const a = nd.who ? bestActor(meta, nd.who) : null; return a ? a.id : null; });
  const fam = ev.src === 'h' ? 'h:' + ev.id : `g:${ev.id}:${ev.si}`;
  const old = st.last[fam] || [0, 0];
  st.last[fam] = [t, (old[1] || 0) + 1];
  if (ev.src === 'g') st.vars[`${fam}:${ev.ii}:${ev.ti}`] = t;
  st.pending.push(ev);
  return ev;
}
// answer an event: pay, roll the outcome and apply it
export function answerEvent(meta, uid, k, rand = Math.random, auto = false) {
  const st = talesOf(meta);
  const ev = st.pending.find((x) => x.uid === uid);
  if (!ev) return null;
  const raw = eventRaw(ev);
  if (!raw) { st.pending = st.pending.filter((x) => x !== ev); return null; }
  const view = eventView(meta, ev);
  const vc = view.choices[k];
  if (!vc || !vc.ok) return null;
  const r = rates(meta);
  const [, , need, outs] = raw.choices[k];
  const nd = parseNeeds(meta, r, need);
  nd.cost = (ev.costs && ev.costs[k]) || nd.cost;
  const actor = choiceActor(meta, ev, k, nd);
  pay(meta, nd.cost);
  const c = { ...worldCtx(meta), ...ev.ctx };
  const s = raw.s;
  const ws = outs.map((o, j) => {
    let w = o[0] === 'good' ? 1 - (s && s.risk != null ? s.risk : 0.3) : o[0] === 'bad' ? (s && s.risk != null ? s.risk : 0.3) : +o[0];
    if (j === 0 && actor) w *= 1 + 0.05 * dwarfLevel(actor) + (nd.who.split('|').includes(actor.trait) ? 0.3 : 0);
    return Math.max(0, w);
  });
  let x = rand() * ws.reduce((a, b) => a + b, 0), j = 0;
  for (; j < ws.length - 1; j++) { x -= ws[j]; if (x <= 0) break; }
  const an = actor ? actor.name : null;
  const text = fillText(outs[j][1], c, s, an);
  const fx = fillFx(outs[j][2], c, s, an);
  const hero = actor || meta.dwarves.find((d) => d.id === ev.ctx.heroId) || null;
  const chips = applyFx(meta, fx, { title: view.title, hero, ctx: ev.ctx, choice: vc.label, text }, rand, r);
  st.pending = st.pending.filter((e) => e !== ev);
  st.answered = (st.answered || 0) + 1;
  life(meta, 'decided'); if (ev.chain) life(meta, 'chains');
  addLedger(meta, `${view.title}: ${auto ? 'no answer came from the hall. ' : ''}${text}`);
  return { title: view.title, choice: vc.label, text, chips, auto };
}
// apply the effects of an outcome; returns the lines to show
function applyFx(meta, fx, info, rand, r = rates(meta)) {
  const chips = [], gh = goldH(meta, r), st = talesOf(meta);
  const hero = info.hero && meta.dwarves.includes(info.hero) ? info.hero : null;
  const someone = (not = []) => heroPick(meta, null, rand, not);
  const BUFF = { cheer: 'Spirits', ore: 'Ore', calm: 'Raids', def: 'Defense', xp: 'Learning', sell: 'Gold from ore' };
  const hrs = (h) => (h >= 48 ? `${Math.round(h / 24)} days` : h >= 24 ? '1 day' : `${h} h`);
  const learn = (d, n) => { const L = dwarfLevel(d); d.xp += (n / 60) * 0.1 * (xpFor(L + 1) - xpFor(L)); };
  for (const tk of (fx || '').split(/\s+/).filter(Boolean)) {
    let m;
    if ((m = /^(cheer|ore|calm|def|xp|sell)([+-][\d.]+)\/(\d+)$/.exec(tk))) {
      const v = +m[2] / 100, h0 = +m[3];
      addBuff(meta, m[1], v, h0, info.title);
      chips.push({ good: v > 0, text: m[1] === 'calm' ? `Raids ${Math.abs(Math.round(v * 100))}% ${v > 0 ? 'weaker' : 'stronger'} for ${hrs(h0)}` : `${BUFF[m[1]]} ${v > 0 ? '+' : '−'}${Math.abs(Math.round(v * 100))}% for ${hrs(h0)}` });
    } else if ((m = /^gold([+-][\d.]+)$/.exec(tk))) {
      const g = Math.round(+m[1] * gh * (+m[1] > 0 ? EV_GOLD : 1));
      if (g >= 0) { meta.gold += g; meta.stats.goldEarned += g; meta.stats.goldHold += g; } else meta.gold = Math.max(0, meta.gold + g);
      chips.push({ good: g >= 0, text: `${g >= 0 ? '+' : '−'}${fmtShort(Math.abs(g))} gold` });
    } else if ((m = /^gems([+-]\d+)$/.exec(tk))) {
      const n = Math.round(+m[1] * (1 + 0.25 * (meta.depth - 1)));
      meta.gems = Math.max(0, meta.gems + n);
      chips.push({ good: n >= 0, text: `${n >= 0 ? '+' : '−'}${Math.abs(n)} gems` });
    } else if ((m = /^bars([+-][\d.]+)$/.exec(tk))) {
      let tot = 0;
      for (let i = 0; i < NAMED_LAYERS; i++) { const n = r.bars[i] * 3600 * +m[1]; meta.bars[i] = Math.max(0, meta.bars[i] + n); tot += n; }
      if (Math.abs(tot) >= 1) chips.push({ good: tot >= 0, text: `${tot >= 0 ? '+' : '−'}${fmtShort(Math.abs(tot))} bars` });
    } else if ((m = /^stone([+-][\d.]+)$/.exec(tk))) {
      let tot = 0;
      for (let k = 0; k < 5; k++) { const n = r.stone[k] * 3600 * +m[1]; meta.stone[k] = Math.max(0, meta.stone[k] + n); tot += n; }
      if (Math.abs(tot) >= 1) chips.push({ good: tot >= 0, text: `${tot >= 0 ? '+' : '−'}${fmtShort(Math.abs(tot))} building stone` });
    } else if ((m = /^xp\+(\d+)$/.exec(tk))) {
      if (hero) { learn(hero, +m[1]); chips.push({ good: true, hero: true, text: `${hero.name} grows in skill` }); }
    } else if ((m = /^xpall\+(\d+)$/.exec(tk))) {
      meta.dwarves.filter(atHome).forEach((d) => learn(d, +m[1]));
      chips.push({ good: true, text: 'Every hero grows in skill' });
    } else if ((m = /^(hurt!?|hurtany|hurt2)(?:@(\w*))?$/.exec(tk))) {
      if (m[2] === '') continue; // no wound for this subject
      const key = m[2] || 'fall';
      const targets = m[1] === 'hurtany' ? [someone()] : m[1] === 'hurt2' ? (() => { const a = someone(); const b = a ? someone([a.id]) : null; return [a, b]; })() : [hero && atHome(hero) ? hero : (hero && isHurt(hero) ? hero : someone())];
      for (const d of targets.filter(Boolean)) {
        const res = hurtHero(meta, d, CAUSE_TEXT[key] || 'misfortune', rand, m[1] === 'hurt!' ? 0.35 : 0.1, 1, CAUSE_TEXT[key] ? key : 'fall');
        if (res) chips.push({ good: false, hero: true, text: res.dead ? `${d.name} has fallen: ${res.wound}` : `${d.name} ${res.grave ? 'gravely ' : ''}wounded: ${res.wound}` });
      }
    } else if ((m = /^fav:(\w+)([+-]\d+)$/.exec(tk))) {
      meta.favor = meta.favor || {};
      meta.favor[m[1]] = Math.max(0, (meta.favor[m[1]] || 0) + +m[2]);
      chips.push({ good: +m[2] > 0, text: `Favor of the ${PEOPLE[m[1]] ? PEOPLE[m[1]].short.toLowerCase() : m[1]} ${+m[2] > 0 ? '+' : '−'}${Math.abs(+m[2])}` });
    } else if ((m = /^cap\+(\d+)$/.exec(tk))) {
      if (!meta.rooms.jail) { chips.push({ good: false, text: 'No jail to hold a captive' }); continue; }
      const L = layer(meta.depth - 1);
      const k = capture(meta, (info.ctx && info.ctx.foeRaw) || L.foes[0], meta.depth - 1, rand, +m[1]);
      chips.push({ good: !!k, text: k ? `+${k} captive${k > 1 ? 's' : ''}` : 'The cells are full' });
    } else if ((m = /^relic\+(\d+)$/.exec(tk))) {
      if (rand() < +m[1] / 100) { const rel = findRelic(meta, rand); if (rel) chips.push({ good: true, text: `Relic found: ${rel.name} (${RELIC_TEXT[rel.stat](rel.v)})` }); }
    } else if (tk === 'hero') {
      if (heroRoom(meta)) {
        const role = pick1(['miner', 'miner', 'miner', 'smith', 'farmer', 'farmer', 'guard', 'skald'], rand);
        const d = makeDwarf(meta, rand, role); meta.dwarves.push(d);
        addLedger(meta, `${d.name} joins the clan as a ${role}.`);
        chips.push({ good: true, hero: true, text: `${d.name} joins the clan` });
      } else chips.push({ good: false, text: 'No bed for a newcomer' });
    } else if ((m = /^hands([+-]\d+)$/.exec(tk))) {
      const n = +m[1];
      const cos = Object.entries(meta.companies || {}).sort((a, b) => b[1].workers - a[1].workers);
      if (!cos.length) continue;
      if (n > 0) { const k = Math.max(0, Math.min(n, handRoom(meta), companyCap(meta) - cos[0][1].workers)); if (k) { cos[0][1].workers += k; chips.push({ good: true, text: `+${k} hands` }); } }
      else { const k = loseHands(meta, -n); if (k) chips.push({ good: false, text: `−${k} hands` }); }
    } else if ((m = /^tale:(.+)$/.exec(tk))) {
      if (hero) { const tx = m[1].replace(/_/g, ' '); hero.tales = (hero.tales || []).concat([{ t: now(), text: tx }]).slice(-6); deed(hero, 'tales'); chips.push({ good: true, hero: true, text: `${hero.name}: “${tx}”` }); }
    } else if ((m = /^chain:(\w+):(\d+)-(\d+)$/.exec(tk))) {
      // remember where the story began, so the follow-up can say so
      st.chains.push({ id: m[1], at: now() + (+m[2] + rand() * (+m[3] - +m[2])) * 86400000, ctx: info.ctx || {}, from: info.choice ? { title: info.title, choice: info.choice, text: info.text, at: now() } : null });
    } else if (tk === 'free1') {
      const ps = prisoners(meta); if (ps.length) { meta.prisoners = meta.prisoners.filter((p) => p !== ps[0]); chips.push({ good: false, text: 'A captive goes free' }); }
    } else if (tk === 'heal') {
      const d = hero && isHurt(hero) ? hero : meta.dwarves.filter(isHurt).sort((a, b) => (b.hurt.grave ? 1 : 0) - (a.hurt.grave ? 1 : 0))[0];
      if (d) { d.hurt = { ...d.hurt, until: now() }; chips.push({ good: true, hero: true, text: `${d.name}’s wound is healed` }); }
    } else if (tk === 'banish') {
      const hz = horrorsKnown(meta).filter((x) => !x.banished);
      const h0 = (info.ctx && hz.find((x) => x.name === info.ctx.horror)) || hz[0];
      if (h0 && hero) { chips.push(...horrorRepelled(meta, hero, h0)); }
    }
  }
  return chips;
}
// a hero drives a horror off (from an event or an expedition)
function horrorRepelled(meta, d, h) {
  h.repelled++; h.menace++;
  deed(d, 'horrors'); d.deeds.horrorNames = [...new Set([...(d.deeds.horrorNames || []), h.name])];
  if (h.repelled >= HORROR_BANISH) {
    h.banished = { by: d.name, at: now(), hold: meta.holdNo };
    deed(d, 'banished'); d.deeds.banishedNames = [...(d.deeds.banishedNames || []), h.name];
    addLedger(meta, `${d.name} drove ${h.name} back into the deep for the last time. It is banished, and the clan will sing of it.`);
    life(meta, 'banished'); moment(meta, '🔥', `${d.name} banished ${h.name} into the deep forever.`);
    meta.banishNews = [...(meta.banishNews || []), { hero: d.name, id: h.id, name: h.name, form: h.form, taken: h.taken.slice(), at: now() }];
    return [{ good: true, hero: true, text: `${capF(h.name)} is banished forever` }];
  }
  life(meta, 'repelled');
  return [{ good: true, hero: true, text: `${capF(h.name)} driven off (${h.repelled} of ${HORROR_BANISH})` }];
}
export const pendingEvents = (meta) => talesOf(meta).pending.filter((e) => eventRaw(e));
// time passing: new events, follow-ups, unanswered ones decided, expeditions on the road
let TALES_ON = true;
export const setTalesOn = (v) => { TALES_ON = !!v; };
export function talesTick(meta, rand = Math.random) {
  const out = { events: [], auto: [], returned: [], ravens: [] };
  if (!TALES_ON) return out;
  if (meta.tut != null && meta.tut < TUTORIAL.length) return out; // the guide comes first
  const st = talesOf(meta), t = now();
  for (const ev of st.pending.slice()) {
    if (ev.until > t) continue;
    // nobody answered: the last choice that can be taken
    const v = eventView(meta, ev);
    let k = v ? v.choices.length - 1 : -1;
    while (k > 0 && !v.choices[k].ok) k--;
    const res = v && v.choices[k] && v.choices[k].ok ? answerEvent(meta, ev.uid, k, rand, true) : null;
    if (res) out.auto.push(res); else st.pending = st.pending.filter((e) => e !== ev);
  }
  if (t >= st.next) {
    const r = rates(meta);
    const due = st.chains.some((x) => x.at <= t);
    if (st.pending.length < EVENT_MAX || (due && st.pending.length < EVENT_MAX + 1)) { const ev = newEvent(meta, rand, r); if (ev) out.events.push(ev); }
    st.next = t + (EVENT_GAP[0] + rand() * (EVENT_GAP[1] - EVENT_GAP[0])) * 3600e3;
  }
  out.returned = expedTick(meta, rand);
  out.ravens = out.returned.ravens || [];
  return out;
}

// =====================================================================
// Expeditions: heroes out on the road for hours or days
// =====================================================================
export const LEAD_GAP = [36, 72];  // hours between new leads
export const LEAD_KEEP = 5;        // days a lead waits
export const LEAD_MAX = 3;
export const EXP_RATE = 0.3;       // hours of income per hero-hour away, before danger and luck
export const RAVEN_OK = [0.92, 0.8, 0.65, 0.5]; // chance a raven calling a party home finds them, by danger
const LOST_F = [0, 0.1, 0.2, 0.32];  // share of failed journeys where the whole party is lost, by danger
export const LOST_WAIT = 48;         // hours overdue before the clan counts a silent party as lost
const RAVEN_FLY = [2, 5];            // hours a raven takes to find a party
export const expedOf = (meta) => meta.exped || (meta.exped = { leads: [], parties: [], reports: [], next: now() + 6 * 3600e3, n: 0, last: {}, sent: 0 });
export const expedUnlocked = (meta) => meta.depth >= 3 && meta.dwarves.length >= 5;
export const maxParties = (meta) => 1 + (meta.rooms.guildhall > 0 ? 1 : 0) + (meta.depth >= 6 ? 1 : 0);
function makeLead(meta, rand) {
  const ex = expedOf(meta), t = now();
  const ok = T.EXPED.filter((K) => meta.depth >= K.d && (!K.needHorror || horrorsKnown(meta).some((x) => !x.banished)) && (!K.people || meta.depth >= Math.max(2, PEOPLE[K.people].unlock)) && t - (ex.last[K.id] || 0) > 4 * 86400000 && !ex.leads.some((l) => l.kind === K.id));
  if (!ok.length) return null;
  const K = pick1(ok, rand);
  const c = makeCtx(meta, rand, { hero: null, pref: null });
  c.place = T.placeName(rand); c.rift = pick1(T.RIFTS, rand);
  if (K.beasts) { c.beast = pick1(K.beasts, rand); c.Beast = capF(c.beast); }
  if (K.things) c.thing = pick1(K.things, rand);
  if (K.shrines) c.shrine = pick1(K.shrines, rand);
  if (K.needHorror) { const hz = horrorsKnown(meta).filter((x) => !x.banished); const h0 = pick1(hz, rand); c.horror = h0.name; c.horrorId = h0.id; }
  const tier = K.tier[0] + Math.floor(rand() * (K.tier[1] - K.tier[0] + 1));
  const hours = Math.round(K.hours[0] + rand() * (K.hours[1] - K.hours[0]));
  const size = K.size[0] + Math.floor(rand() * (K.size[1] - K.size[0] + 1));
  ex.last[K.id] = t;
  const lead = { uid: ++ex.n, kind: K.id, ctx: c, tier, hours, size, ti: Math.floor(rand() * K.text.length), at: t, until: t + LEAD_KEEP * 86400000 };
  ex.leads.push(lead);
  return lead;
}
const kindOf = (id) => T.EXPED.find((K) => K.id === id);
// where a party is headed, as the dispatches and the tombs say it
const DEST = { ruin: '{place}', scout: 'the {rift}', escort: '{town}', elfpath: '{realm}', kinvisit: '{kin}', rescue: 'the lost mine of {kin}', hunt: 'the lair of {beast}', raidcamp: 'the {foe} camp', relic: '{place}', trade: '{town}', quarry: '{place}', horror: 'the lair of {horror}', pilgrim: 'the {shrine}', gems: '{place}', beacon: '{place}' };
const destOf = (meta, p) => fillText(DEST[p.kind] || 'the road', { ...worldCtx(meta), ...p.ctx });
export function leadView(meta, lead) {
  const K = kindOf(lead.kind); if (!K) return null;
  const c = { ...worldCtx(meta), ...lead.ctx };
  const tags = [];
  const mix = K.mix;
  if (mix.gold) tags.push('Gold'); if (mix.gems) tags.push('Gems'); if (mix.bars || mix.stone) tags.push(mix.stone > (mix.bars || 0) ? 'Building stone' : 'Bars');
  if (mix.relic) tags.push('Maybe a relic'); if (mix.favor) tags.push(`Favor of the ${PEOPLE[K.people].short.toLowerCase()}`); if (mix.cap) tags.push('Captives');
  if (mix.calm) tags.push('Fewer raids'); if (mix.banish) tags.push('Drive off the horror'); if (mix.hero) tags.push('Maybe a new hero'); if (mix.cheer) tags.push('Spirits');
  return { uid: lead.uid, name: fillText(K.name, c), text: fillText(K.text[lead.ti % K.text.length], c), hours: lead.hours, size: lead.size, tier: lead.tier, danger: T.TIERS[lead.tier].name, tags: tags.slice(0, 3), until: lead.until, roles: K.roles, traits: K.traits };
}
// how much a hero adds to a party
export function heroStrength(meta, d, K) {
  let s = 1 + 0.08 * dwarfLevel(d);
  if (K.roles.includes(d.role)) s *= 1.35;
  if (K.traits.includes(d.trait)) s *= 1.25;
  s *= 1 + 0.05 * (d.armor || 0) * (K.fight || 0);
  const fx = markEffects(meta, d);
  s *= 1 + Math.max(-0.1, fx.work);
  s *= 1 + (fx.exped || 0);
  return s;
}
// the odds of a party: success, someone hurt, someone killed
export function expedOdds(meta, lead, ids, sup = 1) {
  const K = kindOf(lead.kind), TI = T.TIERS[lead.tier], S = T.SUPPLIES[sup];
  const ds = ids.map((id) => meta.dwarves.find((d) => d.id === id)).filter(Boolean);
  const P = ds.reduce((a, d) => a + heroStrength(meta, d, K), 0) * S.p;
  const Dn = lead.size * TI.d * 1.45 * (1 + 0.12 * (meta.depth - 1));
  const win = ds.length ? Math.max(0.03, Math.min(0.97, (P * P) / (P * P + Dn * Dn))) : 0;
  const pr = { win, part: (1 - win) * 0.6, fail: (1 - win) * 0.4 };
  let noHurt = 1, noDeath = 1;
  const hurtP = ds.map((d) => { const p = (pr.win * 0.1 + pr.part * 0.3 + pr.fail * 0.55) * TI.hurt * S.hurt * injuryResist(meta, d) * (d.shelter ? 1 / 0.35 : 1) * (1 + (markEffects(meta, d).road || 0)); return Math.min(0.95, p); });
  ds.forEach((d, k) => { noHurt *= 1 - hurtP[k]; noDeath *= 1 - hurtP[k] * Math.min(0.7, 0.25 * TI.hurt) * deathChance(meta, d); });
  const lostF = LOST_F[lead.tier] * S.hurt, lost = ds.length ? pr.fail * lostF : 0;
  return { win, part: pr.part, fail: pr.fail, lost, lostF, hurt: 1 - noHurt, death: 1 - noDeath * (1 - lost), hurtP, P, D: Dn };
}
export const supplyCost = (meta, sup) => Math.round(T.SUPPLIES[sup].cost * goldH(meta, rates(meta)));
export function canSend(meta, uid, ids, sup = 1) {
  const ex = expedOf(meta), lead = ex.leads.find((l) => l.uid === uid);
  if (!lead) return { ok: false, why: 'That lead has gone cold' };
  if (ex.parties.length >= maxParties(meta)) return { ok: false, why: `Only ${maxParties(meta)} part${maxParties(meta) > 1 ? 'ies' : 'y'} can be out at once` };
  if (!ids.length) return { ok: false, why: 'Choose at least one hero' };
  if (ids.length > lead.size) return { ok: false, why: `At most ${lead.size}` };
  if (ids.some((id) => { const d = meta.dwarves.find((x) => x.id === id); return !d || !atHome(d); })) return { ok: false, why: 'Someone is away or wounded' };
  if (meta.gold < supplyCost(meta, sup)) return { ok: false, why: 'Not enough gold for the supplies' };
  return { ok: true };
}
// send a party: the journey is decided now, and told as it goes
export function sendParty(meta, uid, ids, sup = 1, rand = Math.random) {
  const chk = canSend(meta, uid, ids, sup);
  if (!chk.ok) return null;
  const ex = expedOf(meta), lead = ex.leads.find((l) => l.uid === uid), K = kindOf(lead.kind);
  meta.gold -= supplyCost(meta, sup);
  const o = expedOdds(meta, lead, ids, sup);
  const x = rand();
  let result = x < o.win ? 'win' : x < o.win + o.part ? 'part' : 'fail';
  if (result === 'fail' && rand() < o.lostF) result = 'lost';
  const t = now(), end = t + lead.hours * 3600e3;
  // a lost party goes silent somewhere along the road
  const lostAt = result === 'lost' ? t + lead.hours * 3600e3 * (0.35 + 0.4 * rand()) : null;
  const hurt = ids.filter((id, k) => rand() < o.hurtP[k] * (result === 'win' ? 0.1 : result === 'part' ? 0.3 : 0.55) / Math.max(0.01, o.win * 0.1 + o.part * 0.3 + o.fail * 0.55));
  const names = ids.map((id) => meta.dwarves.find((d) => d.id === id).name);
  const c = { ...worldCtx(meta), ...lead.ctx, dest: destOf(meta, lead) };
  // the gate, then news sent home by raven along the way; a harder road sends darker news
  const nd = Math.max(2, Math.min(6, Math.round(lead.hours / 10) + 1));
  const log = [];
  const used = new Set();
  const cx = (k) => ({ ...c, a: names[k % names.length], b: names[(k + 1) % names.length] });
  const line = (pool, k) => { let tx = pick1(pool, rand); for (let j = 0; j < 6 && used.has(tx); j++) tx = pick1(pool, rand); used.add(tx); return fillText(tx, cx(k)); };
  const pDanger = { win: 0.15, part: 0.35, fail: 0.55, lost: 0.6 }[result];
  for (let k = 0; k < nd; k++) {
    const at = t + (lead.hours * 3600e3 * k) / nd;
    const pool = k === 0 ? T.DISPATCH.start : k === nd - 1 ? (result === 'win' ? T.DISPATCH.near : T.DISPATCH.danger) : (rand() < pDanger ? T.DISPATCH.danger : T.DISPATCH.road);
    log.push(k === 0 ? { at, kind: 'gate', text: line(pool, k) } : { at, kind: 'raven', open: fillText(pick1(T.RAVEN_OPEN, rand), cx(k)), text: line(pool, k) });
  }
  if (lostAt) {
    // the last raven they send, then silence
    const keep = log.filter((l) => l.at < lostAt);
    const lastAt = keep.length > 1 ? keep[keep.length - 1].at : Math.min(lostAt - 3600e3, t + lead.hours * 3600e3 * 0.25);
    const k = keep.length;
    log.length = 0; log.push(...keep.filter((l) => l.at < lastAt));
    log.push({ at: lastAt, kind: 'raven', open: fillText(pick1(T.RAVEN_OPEN, rand), cx(k)), text: line(T.DISPATCH.last, k) });
  }
  for (const id of ids) { const d = meta.dwarves.find((x) => x.id === id); d.away = lead.uid; }
  ex.parties.push({ uid: lead.uid, kind: lead.kind, ctx: lead.ctx, tier: lead.tier, hours: lead.hours, size: lead.size, ids, names, sup, result, hurt, start: t, end, lostAt, log, name: leadView(meta, lead).name, raven: null, recalled: false, read: t });
  ex.leads = ex.leads.filter((l) => l !== lead);
  ex.sent = (ex.sent || 0) + 1;
  life(meta, 'exped');
  addLedger(meta, `${names.join(', ')} set${names.length === 1 ? 's' : ''} out: ${leadView(meta, lead).name}.`);
  return ex.parties[ex.parties.length - 1];
}
// what a party on the road has sent back so far
export function partyView(meta, p) {
  const t = now();
  const log = p.log.filter((l) => l.at <= t);
  const heard = log.filter((l) => l.kind !== 'sent' && l.kind !== 'silence');
  const last = heard.length ? heard[heard.length - 1].at : p.start;
  return { uid: p.uid, name: p.name, names: p.names, pct: Math.max(0, Math.min(1, (t - p.start) / (p.end - p.start))), left: Math.max(0, (p.end - t) / 1000), log,
    overdue: t > p.end, lastWord: last, quiet: (t - last) / 1000, raven: p.raven ? { left: Math.max(0, (p.raven.at - t) / 1000) } : null, recalled: !!p.recalled, recall: canRecall(meta, p), ravenOdds: RAVEN_OK[p.tier] };
}
// ravens from a party on the road that the player hasn't read yet
export const partyNews = (meta, p) => { const t = now(); return p.log.filter((l) => l.at <= t && l.at > (p.read || 0) && l.kind !== 'sent' && l.kind !== 'gate'); };
export function readNews(meta, uid) { const p = meta.exped && meta.exped.parties.find((x) => x.uid === uid); if (p) p.read = now(); }
// can a raven still be sent to call a party home?
export function canRecall(meta, p) {
  const t = now();
  if (p.recalled) return { ok: false, why: 'They are already coming home' };
  if (p.raven) return { ok: false, why: 'A raven is already on the wing' };
  if (t < p.end && p.end - t < 3 * 3600e3) return { ok: false, why: 'They will be home before a raven could find them' };
  return { ok: true };
}
// send a raven calling a party home; whether it finds them is known only when it should have come back
export function recallParty(meta, uid, rand = Math.random) {
  const ex = expedOf(meta), p = ex.parties.find((x) => x.uid === uid);
  if (!p || !canRecall(meta, p).ok) return null;
  const t = now(), fly = (RAVEN_FLY[0] + rand() * (RAVEN_FLY[1] - RAVEN_FLY[0])) * 3600e3;
  p.raven = { sent: t, at: t + fly, ok: rand() < RAVEN_OK[p.tier] };
  p.log.push({ at: t, kind: 'sent', text: 'You sent a raven calling them home.' });
  p.log.sort((a, b) => a.at - b.at);
  addLedger(meta, `A raven flew from ${holdName(meta)} calling ${p.names.join(', ')} home.`);
  return p.raven;
}
// the raven's answer, when it is due
function ravenBack(meta, p, rand) {
  const T0 = p.raven.at, c = { ...worldCtx(meta), ...p.ctx };
  const reached = p.raven.ok && T0 < p.end && !(p.result === 'lost' && T0 >= p.lostAt);
  p.raven = null;
  if (!reached) {
    p.log.push({ at: T0, kind: 'silence', text: 'No raven came back. Your word may never have found them.' });
    p.log.sort((a, b) => a.at - b.at);
    return { name: p.name, ok: false };
  }
  const wasLost = p.result === 'lost';
  life(meta, 'recalled');
  if (wasLost) { life(meta, 'saved'); if (p.end - T0 < 6 * 3600e3 || T0 > p.lostAt - 3 * 3600e3) life(meta, 'savedLate'); }
  p.recalled = true; p.was = p.result; p.result = 'recalled';
  p.log = p.log.filter((l) => l.at <= T0);
  p.log.push({ at: T0, kind: 'raven', open: 'A raven comes back with an answer:', text: fillText(pick1(T.DISPATCH.recall, rand), { ...c, a: p.names[0], b: p.names[1 % p.names.length] }) });
  p.end = T0 + Math.max(2 * 3600e3, Math.min(p.end - T0, (T0 - p.start) * 0.6));
  p.lostAt = null;
  // turning back spares most of the harm that was coming; a party in deep trouble still pays something
  p.hurt = wasLost ? p.ids.filter(() => rand() < 0.5) : p.hurt.filter(() => rand() < 0.35);
  return { name: p.name, ok: true };
}
// a party long overdue with no word: the clan counts them among the fallen, and their names go in the crypts
function partyLost(meta, p) {
  const ex = expedOf(meta), dest = destOf(meta, p);
  const ds = p.ids.map((id) => meta.dwarves.find((d) => d.id === id)).filter(Boolean);
  const heard = p.log.filter((l) => l.kind !== 'sent' && l.kind !== 'silence');
  const last = heard.length ? heard[heard.length - 1].at : p.start;
  const day = Math.floor((last - p.start) / 86400000) + 1;
  const chips = [];
  for (const d of ds) {
    const rec = kill(meta, d, `lost on the road to ${dest}`);
    rec.lost = { dest, party: p.name, with: p.names.filter((n) => n !== d.name) };
    chips.push({ good: false, hero: true, text: `${d.name} is counted among the fallen` });
  }
  const log = p.log.filter((l) => l.at <= p.end).concat([
    { at: p.end, kind: 'silence', text: 'The day they were due came and went with no word.' },
    { at: now(), kind: 'silence', text: `No raven has come since day ${day}. The clan names them lost, and cuts their names in the crypts, though the crypts hold no bones.` },
  ]);
  const rep = { uid: p.uid, name: p.name, result: 'lost', names: p.names, log, chips, at: now(), seen: false };
  ex.reports = [rep].concat(ex.reports || []).slice(0, 6);
  ex.parties = ex.parties.filter((x) => x !== p);
  addLedger(meta, `${p.names.join(', ')} never came back from ${p.name.charAt(0).toLowerCase() + p.name.slice(1)}. The clan counts them among the fallen.`);
  life(meta, 'lostParties'); moment(meta, '🕯', `${p.names.join(', ')} never came back from ${p.name.charAt(0).toLowerCase() + p.name.slice(1)}.`);
  return rep;
}
function finishParty(meta, p, rand) {
  const ex = expedOf(meta), K = kindOf(p.kind), TI = T.TIERS[p.tier];
  const r = rates(meta);
  const c = { ...worldCtx(meta), ...p.ctx };
  const ds = p.ids.map((id) => meta.dwarves.find((d) => d.id === id)).filter(Boolean);
  ds.forEach((d) => { d.away = null; });
  const chips = [];
  // the take
  const share = p.result === 'win' ? 1 : p.result === 'part' ? 0.4 : p.result === 'recalled' ? 0.1 : 0.08;
  const V = p.hours * Math.max(1, ds.length) * EXP_RATE * TI.v * share; // hours of income
  const mix = K.mix, tot = (mix.gold || 0) + (mix.bars || 0) + (mix.stone || 0) + (mix.gems || 0) || 1;
  const fx = [];
  if (mix.gold) fx.push(`gold+${(V * mix.gold / tot).toFixed(2)}`);
  if (mix.bars) fx.push(`bars+${(V * mix.bars / tot).toFixed(2)}`);
  if (mix.stone) fx.push(`stone+${(V * mix.stone / tot * 2).toFixed(2)}`);
  if (mix.gems) fx.push(`gems+${Math.max(1, Math.round(V * mix.gems / tot * 1.2))}`);
  if (mix.favor && K.people) fx.push(`fav:${K.people}+${Math.max(1, Math.round(mix.favor * (1 + p.tier) * share * 2))}`);
  if (mix.relic && p.result !== 'fail' && p.result !== 'recalled') fx.push(`relic+${Math.round(100 * mix.relic * (p.result === 'win' ? 1 : 0.3))}`);
  if (mix.cap && p.result === 'win') fx.push(`cap+${1 + Math.floor(rand() * 2)}`);
  if (mix.calm && p.result !== 'fail' && p.result !== 'recalled') fx.push(`calm+${Math.round(12 * mix.calm * share + 5)}/${Math.round(48 + 48 * share)}`);
  if (mix.cheer && p.result !== 'fail' && p.result !== 'recalled') fx.push(`cheer+${Math.round(4 * mix.cheer * share + 2)}/72`);
  if (mix.hero && p.result === 'win' && rand() < mix.hero) fx.push('hero');
  const lead = ds.slice().sort((a, b) => dwarfLevel(b) - dwarfLevel(a))[0] || null;
  chips.push(...applyFx(meta, fx.join(' '), { title: p.name, hero: lead, ctx: p.ctx }, rand, r));
  if (mix.banish && p.result === 'win' && lead) { const h0 = horrorsKnown(meta).find((x) => x.id === p.ctx.horrorId && !x.banished); if (h0) chips.push(...horrorRepelled(meta, lead, h0)); }
  if (mix.xp || true) for (const d of ds) { const L = dwarfLevel(d); d.xp += (p.result === 'win' ? 0.25 : 0.1) * (1 + (mix.xp || 0)) * (xpFor(L + 1) - xpFor(L)); }
  // deeds
  if (p.result === 'win') {
    life(meta, 'triumphs');
    if (p.tier >= 2) moment(meta, '🧭', `${p.names.join(', ')} came home in triumph from ${p.name.charAt(0).toLowerCase() + p.name.slice(1)}.`);
    const tale = fillText(K.tale, c);
    for (const d of ds) { d.tales = (d.tales || []).concat([{ t: now(), text: tale }]).slice(-6); deed(d, 'exped'); }
    chips.push({ good: true, hero: true, text: `${ds.map((d) => d.name).join(', ')}: “${tale}”` });
  }
  // wounds come home with them
  const foeKey = K.foe ? W.foeFamily(p.ctx.foeRaw || '') : 'fall';
  for (const d of ds) {
    if (!p.hurt.includes(d.id)) continue;
    const key = K.id === 'horror' ? 'horror' : K.id === 'hunt' ? 'beast' : K.id === 'quarry' || K.id === 'scout' ? 'cavein' : K.fight ? foeKey : 'fall';
    const res = hurtHero(meta, d, `the journey to ${destOf(meta, p)}`, rand, Math.min(0.7, 0.25 * TI.hurt), 1, key);
    if (res) chips.push({ good: false, hero: true, text: res.dead ? `${d.name} did not come home: ${res.wound}` : `${d.name} ${res.grave ? 'gravely ' : ''}wounded: ${res.wound}` });
  }
  const outcome = fillText(pick1(p.result === 'recalled' ? T.RECALLED : K[p.result], rand), c);
  const rep = { uid: p.uid, name: p.name, result: p.result, names: p.names, log: p.log.concat([{ at: p.end, kind: 'home', text: outcome }]), chips, at: now(), seen: false };
  ex.reports = [rep].concat(ex.reports || []).slice(0, 6);
  ex.parties = ex.parties.filter((x) => x !== p);
  addLedger(meta, `${p.names.join(', ')} ${p.names.length > 1 ? 'are' : 'is'} back from ${p.name.charAt(0).toLowerCase() + p.name.slice(1)}: ${outcome}`);
  return rep;
}
function expedTick(meta, rand) {
  const done = [];
  if (!expedUnlocked(meta) && !(meta.exped && meta.exped.parties.length)) return done;
  const ex = expedOf(meta), t = now();
  const ravens = done.ravens = [];
  for (const p of ex.parties.slice().sort((a, b) => a.end - b.end)) {
    if (p.raven && p.raven.at <= t && (p.raven.at < p.end || p.result === 'lost')) ravens.push(ravenBack(meta, p, rand));
    else if (p.raven && p.end <= t && p.result !== 'lost') p.raven = null; // they were home first
    if (p.result === 'lost') { if (t >= p.end + LOST_WAIT * 3600e3) done.push(partyLost(meta, p)); }
    else if (p.end <= t) done.push(finishParty(meta, p, rand));
  }
  ex.leads = ex.leads.filter((l) => l.until > t);
  if (t >= ex.next && expedUnlocked(meta)) {
    if (ex.leads.length < LEAD_MAX) makeLead(meta, rand);
    ex.next = t + (LEAD_GAP[0] + rand() * (LEAD_GAP[1] - LEAD_GAP[0])) * 3600e3;
  }
  // heroes whose party no longer exists come home
  for (const d of meta.dwarves) if (d.away && !ex.parties.some((p) => p.uid === d.away)) d.away = null;
  return done;
}
export const unseenReports = (meta) => (meta.exped ? meta.exped.reports.filter((x) => !x.seen) : []);
export function markReport(meta, uid) { const r0 = meta.exped && meta.exped.reports.find((x) => x.uid === uid); if (r0) r0.seen = true; }

// a rough worth of each choice, in hours of income (for the simulator's player)
export function choiceWorth(meta, ev, k) {
  const raw = eventRaw(ev); if (!raw) return -1e9;
  const r = rates(meta), gph = goldH(meta, r);
  const [, , need, outs] = raw.choices[k];
  const nd = parseNeeds(meta, r, need); nd.cost = (ev.costs && ev.costs[k]) || nd.cost;
  const actor = choiceActor(meta, ev, k, nd);
  const c = { ...worldCtx(meta), ...ev.ctx }, s = raw.s;
  const val = (fx) => fx.split(/\s+/).filter(Boolean).reduce((a, tk) => {
    let m;
    if ((m = /^(cheer|ore|sell)([+-][\d.]+)\/(\d+)$/.exec(tk))) return a + (+m[2] * +m[3]) / 100;
    if ((m = /^(calm|def)([+-][\d.]+)\/(\d+)$/.exec(tk))) return a + (+m[2] * +m[3]) / 500;
    if ((m = /^gold([+-][\d.]+)$/.exec(tk))) return a + +m[1];
    if ((m = /^gems([+-]\d+)$/.exec(tk))) return a + 0.3 * +m[1];
    if ((m = /^(bars|stone)([+-][\d.]+)$/.exec(tk))) return a + 0.4 * +m[2];
    if (/^hurt!/.test(tk)) return a - 10; if (/^hurt2/.test(tk)) return a - 8; if (/^hurt/.test(tk)) return a - 4;
    if ((m = /^fav:\w+([+-]\d+)$/.exec(tk))) return a + 0.5 * +m[1];
    if ((m = /^relic\+(\d+)$/.exec(tk))) return a + (+m[1] / 100) * 15;
    if (tk === 'hero') return a + 8; if ((m = /^hands([+-]\d+)$/.exec(tk))) return a + 0.3 * +m[1];
    if (tk === 'heal') return a + 2; if (tk === 'banish') return a + 5; if (/^cap/.test(tk)) return a + 1;
    return a;
  }, 0);
  const ws = outs.map((o, j) => { let w = o[0] === 'good' ? 1 - (s && s.risk != null ? s.risk : 0.3) : o[0] === 'bad' ? (s && s.risk != null ? s.risk : 0.3) : +o[0]; if (j === 0 && actor) w *= 1 + 0.05 * dwarfLevel(actor); return w; });
  const W0 = ws.reduce((a, b) => a + b, 0) || 1;
  const ev0 = outs.reduce((a, o, j) => a + (ws[j] / W0) * val(fillFx(o[2], c, s, actor ? actor.name : null)), 0);
  const cost = (nd.cost.gold || 0) / gph + 0.3 * (nd.cost.gems || 0) + (nd.cost.bars ? 0.4 * nd.cost.bars.n / Math.max(5, r.barsH) : 0) + (nd.cost.stone ? 0.3 : 0);
  return ev0 - cost;
}

// =====================================================================
// Phone notifications: what will happen while the app is closed, and when
// =====================================================================
export const NOTIFY_CATS = [
  { id: 'store', name: 'Storerooms full', desc: 'The hold stops working until you collect the haul', def: true },
  { id: 'build', name: 'Construction done', desc: 'The builders finish a room', def: true },
  { id: 'dig', name: 'Dig through', desc: 'The miners break into a new layer', def: true },
  { id: 'exped', name: 'Expeditions', desc: 'Parties coming home, news from the road, and answers to your ravens', def: true },
  { id: 'events', name: 'Matters for the hold', desc: 'Someone asks for you, or a matter is about to be decided without you', def: true },
  { id: 'heal', name: 'Wounds healed', desc: 'A gravely wounded hero is back on their feet', def: false },
  { id: 'horn', name: 'War horn ready', desc: 'The horn can be sounded again', def: false },
];
export function notifyPlan(meta, on = () => true) {
  const t = now(), out = [];
  const add = (cat, at, title, body) => { if (at > t && on(cat)) out.push({ cat, at: Math.round(at), title, body }); };
  const hn = holdName(meta);
  // the storerooms fill
  add('store', (meta.lastSeen || t) + capHours(meta) * 3600e3, '⛏ The storerooms are full', `${hn} has stopped working until you come back and collect the haul.`);
  // construction (queued work starts as a crew comes free)
  const bs = meta.builds || [];
  const crews = bs.filter((b) => b.start != null).map((b) => b.end);
  while (crews.length < BUILD_CREWS) crews.push(t);
  for (const b of bs) {
    let end = b.end;
    if (b.start == null) { crews.sort((a, c) => a - c); end = Math.max(t, crews[0]) + b.secs * 1000; crews[0] = end; }
    const R = ROOM[b.room]; if (!R) continue;
    add('build', end, `🏗 ${R.name} finished`, b.kind === 'new' ? `The builders have finished the ${R.name}.` : `The builders have raised the ${R.name} to level ${b.from + 1}.`);
  }
  for (const j of meta.commissions || []) { const d = meta.dwarves.find((x) => x.id === j.hero); if (TRINKET[j.kind]) add('build', j.end, `💍 ${TRINKET[j.kind].name} finished`, `The smiths have finished it${d ? ` for ${d.name}` : ''}. Come and see how fine it is.`); }
  // the dig
  if (meta.dig) add('dig', meta.dig.endAt, '⛏ The miners broke through', `They have reached ${layer(meta.dig.layer).name}. Come and see what they found.`);
  // parties on the road
  for (const p of (meta.exped && meta.exped.parties) || []) {
    const who = p.names.length > 2 ? `${p.names[0]} and the party` : p.names.join(' and ');
    // each raven they send home along the way
    for (const l of p.log) if (l.kind === 'raven' && l.at > t && (!p.raven || l.at < p.raven.at)) add('exped', l.at, `🐦 A raven from ${who}`, l.text.length > 110 ? l.text.slice(0, 107).replace(/\s+\S*$/, '') + '…' : l.text);
    let end = p.end, lost = p.result === 'lost';
    if (p.raven) {
      const at = p.raven.at, reached = p.raven.ok && at < p.end && !(lost && at >= p.lostAt);
      add('exped', at, '🐦 Your raven is due back', `Did it find ${who}? Open the hold to see.`);
      if (reached) { end = at + Math.max(2 * 3600e3, Math.min(p.end - at, (at - p.start) * 0.6)); lost = false; }
    }
    if (lost) add('exped', p.end + LOST_WAIT * 3600e3, `🕯 No word from ${who}`, 'Two days past their return, and no raven. The clan gathers at the crypts.');
    else add('exped', end, `🧭 ${who} ${p.names.length > 1 ? 'are' : 'is'} home`, `Home from “${p.name}”. Their report is waiting.`);
  }
  // matters for the hold
  if (TALES_ON && !(meta.tut != null && meta.tut < TUTORIAL.length)) {
    const st = talesOf(meta);
    for (const ev of st.pending) { const v = eventView(meta, ev); if (v) add('events', ev.until - 3 * 3600e3, `📜 ${v.title}`, 'This will be decided without you in 3 hours, unless you answer.'); }
    if (st.pending.length < EVENT_MAX) {
      const asks = ['Someone at the gate is asking for you.', 'A matter has come up that needs the hold’s word.', 'The clan is waiting on a decision.', 'There is news, and a choice to make.'];
      add('events', st.next, '📜 A matter for the hold', asks[(st.n || 0) % asks.length]);
      add('events', st.next + (EVENT_WAIT - 3) * 3600e3, '📜 A matter is waiting', 'It will be decided without you in 3 hours, unless you answer.');
    }
  }
  // wounds and the horn
  for (const d of meta.dwarves) if (d.hurt && d.hurt.grave && d.hurt.until > t) add('heal', d.hurt.until, `🩹 ${d.name} is back on their feet`, 'Their grave wound has healed.');
  if (meta.horn) add('horn', meta.horn.readyAt, '📯 The war horn is ready', 'Sound it for a double shift.');
  return out.sort((a, b) => a.at - b.at);
}

// =====================================================================
// Trinkets: small gear made in the Craft Hall for one hero
// =====================================================================
// fx: effect at Common quality; better quality scales it up
export const TRINKETS = [
  { id: 'whetstone', name: 'Whetstone', icon: '🪨', fx: { work: 0.04 }, text: (v) => `+${pc(v.work)} at work` },
  { id: 'lens', name: 'Scholar’s Lens', icon: '🔍', fx: { xp: 0.12 }, text: (v) => `+${pc(v.xp)} experience` },
  { id: 'lantern', name: 'Deep Lantern', icon: '🏮', fx: { workRisk: -0.15, road: -0.08 }, text: (v) => `${pc(-v.workRisk)} fewer wounds at work, ${pc(-v.road)} fewer on the road` },
  { id: 'amulet', name: 'Mending Amulet', icon: '📿', fx: { heal: -0.12 }, text: (v) => `wounds mend in ${pc(-v.heal)} less time` },
  { id: 'torc', name: 'Oath Torc', icon: '⭕', fx: { death: -0.1 }, text: (v) => `${pc(-v.death)} less likely to die of a grave wound` },
  { id: 'compass', name: 'Wayfinder’s Compass', icon: '🧭', fx: { exped: 0.07 }, text: (v) => `+${pc(v.exped)} strength on expeditions` },
  { id: 'ward', name: 'Ward-stone', icon: '🔷', fx: { repel: 0.03 }, text: (v) => `+${Math.round(v.repel * 100)} points to drive off horrors` },
  { id: 'charm', name: 'Hearth Charm', icon: '🍀', fx: { fever: -0.15, brawl: -0.1 }, text: (v) => `${pc(-v.fever)} chance to shrug off fever, ducks ${pc(-v.brawl)} of brawls` },
];
const pc = (v) => `${Math.round(v * 100)}%`;
export const TRINKET = Object.fromEntries(TRINKETS.map((x) => [x.id, x]));
export const TQ = [1, 1.4, 1.8, 2.3, 3]; // by quality: Common .. Masterwork
export function trinketVals(t) { const T0 = TRINKET[t.id]; if (!T0) return null; const v = {}; for (const [k, x] of Object.entries(T0.fx)) v[k] = Math.round(x * TQ[t.q || 0] * 1000) / 1000; return v; }
export function trinketFx(d) { return d && d.trinket ? trinketVals(d.trinket) : null; }
export const trinketName = (t) => `${QUALITY[t.q || 0] === 'Common' ? '' : QUALITY[t.q || 0] + ' '}${TRINKET[t.id] ? TRINKET[t.id].name : t.id}`;
export const trinketText = (t) => { const v = trinketVals(t); return v ? TRINKET[t.id].text(v) : ''; };
export const chestOf = (meta) => meta.chest || (meta.chest = []);
export const commissionSlots = (meta) => (meta.rooms.workshop ? 1 + Math.floor(meta.rooms.workshop / 10) : 0);
export const commissionSecs = (meta) => Math.round(6 * 3600 / (1 + 0.05 * (meta.rooms.workshop || 0)));
export function trinketCost(meta) {
  const gh = goldH(meta, rates(meta));
  const m = Math.max(0, Math.min(NAMED_LAYERS - 1, meta.depth - 2));
  return { gold: Math.round(2 * gh), bars: { m, n: Math.max(5, Math.round((1 * gh) / (layerValue(m) * CRAFT_MULT))) }, gems: 1 + meta.depth };
}
export function canCommission(meta, d) {
  if (!meta.rooms.workshop) return { ok: false, why: 'Needs the Craft Hall' };
  const cs = meta.commissions || [];
  if (cs.some((c) => c.hero === d.id)) return { ok: false, why: 'Already being made' };
  if (cs.length >= commissionSlots(meta)) return { ok: false, why: 'The smiths are busy' };
  const c = trinketCost(meta);
  if (meta.gold < c.gold || meta.gems < c.gems || meta.bars[c.bars.m] < c.bars.n) return { ok: false, why: `Needs ${fmtShort(c.gold)} gold, ${fmtShort(c.bars.n)} ${layer(c.bars.m).metal.toLowerCase()} and ${c.gems} gems` };
  return { ok: true };
}
export function commissionTrinket(meta, heroId, kind) {
  const d = meta.dwarves.find((x) => x.id === heroId);
  if (!d || !TRINKET[kind] || !canCommission(meta, d).ok) return null;
  const c = trinketCost(meta);
  meta.gold -= c.gold; meta.gems -= c.gems; meta.bars[c.bars.m] -= c.bars.n;
  meta.commissions = meta.commissions || [];
  const t = now(), job = { kind, hero: d.id, start: t, end: t + commissionSecs(meta) * 1000 };
  meta.commissions.push(job);
  addLedger(meta, `The smiths begin a ${TRINKET[kind].name.toLowerCase()} for ${d.name}.`);
  return job;
}
// finished work: quality is decided at the bench
function trinketTick(meta, rand = Math.random) {
  const done = [];
  if (!meta.commissions || !meta.commissions.length) return done;
  const t = now();
  for (const job of meta.commissions.filter((j) => j.end <= t)) {
    meta.commissions = meta.commissions.filter((j) => j !== job);
    const odds = qualityOdds(meta);
    let x = rand(), q = 0; for (; q < odds.length - 1; q++) { x -= odds[q]; if (x < 0) break; }
    const tr = { id: job.kind, q };
    const d = meta.dwarves.find((x0) => x0.id === job.hero);
    const old = d && d.trinket;
    if (d) { if (old) chestOf(meta).push({ ...old }); d.trinket = tr; } else chestOf(meta).push(tr);
    addLedger(meta, `The smiths finished a ${trinketName(tr).toLowerCase()}${d ? ` for ${d.name}` : ', and it waits in the chest'}: ${trinketText(tr)}.`);
    life(meta, 'trinkets'); if (q >= 4) { life(meta, 'mwTrinket'); moment(meta, '💍', `The smiths made a masterwork ${TRINKET[tr.id].name.toLowerCase()}${d ? ` for ${d.name}` : ''}.`); }
    done.push({ name: d ? d.name : null, trinket: tr, old });
  }
  return done;
}
// hand a trinket from the chest to a hero (what they wore goes back in the chest)
export function giveTrinket(meta, heroId, k) {
  const d = meta.dwarves.find((x) => x.id === heroId), ch = chestOf(meta), tr = ch[k];
  if (!d || !tr || d.away) return false;
  ch.splice(k, 1);
  if (d.trinket) ch.push({ ...d.trinket });
  d.trinket = { id: tr.id, q: tr.q };
  return true;
}
export function takeOffTrinket(meta, heroId) {
  const d = meta.dwarves.find((x) => x.id === heroId);
  if (!d || !d.trinket || d.away) return false;
  chestOf(meta).push({ ...d.trinket }); d.trinket = null;
  return true;
}
