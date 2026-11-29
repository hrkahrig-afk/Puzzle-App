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
  { id: 'tavern',    name: 'Tavern',      c0: 150, g: 1.45, desc: 'Ale, songs and company: spirits soar', unlock: 0 },
  { id: 'workshop',  name: 'Craft Hall',  c0: 500, g: 1.45, desc: 'Artisans craft goods for trade', unlock: 1 },
  { id: 'depot',     name: 'Trade Depot', c0: 800, g: 1.5,  desc: 'Caravans of other peoples trade here', unlock: 1 },
  { id: 'jail',      name: 'Jail',        c0: 1500, g: 1.5, desc: 'Holds captured raiders, who give away their kin’s plans', unlock: 1 },
  { id: 'library',   name: 'Library',     c0: 3e4, g: 1.55, desc: 'Shelves for the scribes’ books', unlock: 2 },
  { id: 'museum',    name: 'Museum',      c0: 4e5, g: 1.6,  desc: 'Displays legendary artifacts', unlock: 3 },
  { id: 'farm',      name: 'Farms',       c0: 100, g: 1.42, desc: 'Cavern gardens and mountain fields: food, grain, paper, honey and more', unlock: 0 },
  { id: 'greathall', name: 'Great Hall',  grand: [1, 2, 3, 5, 7], desc: 'A vast pillared hall: spirits rise and visitors are awed', unlock: 1 },
  { id: 'gatehouse', name: 'Gatehouse',   grand: [0, 1, 3, 4, 6], desc: 'The great gate of the hold: defense, and visitors are awed', unlock: 0 },
];
export const GRAND_STAGES = {
  gatehouse: ['Stone gate with torches', 'Iron-bound gates and guardian statues', 'Colossal columns and a vaulted gate', 'The Founder’s face carved above the gate', 'Gates of starsilver and gold'],
  greathall: ['Carved pillars', 'Statues of the ancestors', 'Colossal columns and braziers', 'Gilded halls', 'A cathedral of stone and gold'],
};
export const grandMax = (id) => ROOM[id].grand.length;
export const ROOM = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
export function roomCost(id, L) {
  const r = ROOM[id];
  if (r.grand) { const m = r.grand[Math.min(L, r.grand.length - 1)]; return Math.ceil(2 * digCost(m + 1).gold + 500); }
  return Math.ceil(r.c0 * Math.pow(r.g, L));
}
function grandBars(id, L) { const m = ROOM[id].grand[L]; return { metal: m, bars: Math.round(15 * digCost(m + 1).bars) }; }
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
  { id: 'artisan',    name: 'Artisan',    desc: 'Crafts goods in the Craft Hall; skilled ones make masterworks' },
  { id: 'musician',   name: 'Musician',   desc: 'Plays in the tavern: spirits rise' },
  { id: 'poet',       name: 'Poet',       desc: 'Recites in the tavern; their songs win favor with traders' },
  { id: 'scribe',     name: 'Scribe',     desc: 'Writes books for the library' },
  { id: 'farmer',     name: 'Farmer',     desc: 'Tends the farms: bigger harvests' },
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
  { id: 'brewer',     name: 'Brewmaster',     role: 'brewer',     desc: '+30% ale and +10% tavern cheer' },
  { id: 'warden',     name: 'Warden',         role: 'guard',      desc: '+30% defense against raids' },
  { id: 'prospector', name: 'Seer of Stone',  role: 'prospector', desc: '+30% gems and relic finds' },
  { id: 'artisan',    name: 'Master Artisan', role: 'artisan',    desc: '+20% crafting and better masterwork odds' },
  { id: 'lore',       name: 'Loremaster',     role: 'scribe',     desc: '+20% dwarf experience and 15% faster runes' },
  { id: 'merchant',   name: 'Merchant Prince', role: 'poet',      desc: '+15% caravan prices and faster favor' },
  { id: 'farmer',     name: 'Harvest Keeper', role: 'farmer',     desc: '+30% harvests on every farm plot' },
];
export const FOUNDER_SKILL = Object.fromEntries(FOUNDER_SKILLS.map((x) => [x.id, x]));
// the current hold's founder bonus
export const fsk = (meta, id) => !!(meta.founder && meta.founder.skill === id);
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

// give an older hold (from before founders) a founder
export function adoptFounder(meta, f) {
  if (meta.founder) return false;
  makeFounder(meta, f);
  meta.founder.hold = meta.holdNo;
  addLedger(meta, `${meta.founder.name} is named founder of the hold. By pick and hammer!`);
  return true;
}

// ---------- New game ----------
export const VERSION = 1;
export function newMeta(rand = Math.random, founder = null) {
  const t = now();
  const m = {
    v: VERSION, created: t, lastSeen: t, holdNo: 1, mountain: 'greyhorn',
    gold: 15, gems: 0, bars: Array(NAMED_LAYERS).fill(0),
    depth: 1, shafts: [1], rooms: Object.fromEntries(ROOMS.map((r) => [r.id, r.start || 0])),
    dig: null, dwarves: [], nextDwarf: 1, runes: {}, rune: null, relics: [],
    renown: 0, horn: { readyAt: t }, pending: null, ledger: [],
    stats: { goldEarned: 0, goldHold: 0, raidsWon: 0, raidsLost: 0, horns: 0, veins: 0, deepest: 1 },
    nextRaid: t + 15 * 60 * 1000,
    slots: [], plots: [], stock: {}, artifacts: [], books: [0, 0, 0, 0, 0, 0], bookProgress: 0, prisoners: [],
    favor: { dwarf: 0, elf: 0, human: 0 }, caravans: {}, sellMasterworks: true,
  };
  if (founder) { makeFounder(m, founder); m.tut = 0; addLedger(m, `${m.founder.name} strikes the first copper vein beneath Greyhorn. By pick and hammer!`); }
  else m.dwarves.push(makeDwarf(m, rand, 'miner'));
  return m;
}
export function migrate(m) {
  if (!m || typeof m !== 'object' || !m.v) return null;
  const base = newMeta();
  for (const k of Object.keys(base)) if (m[k] === undefined) m[k] = base[k];
  for (const r of ROOMS) if (m.rooms[r.id] == null) m.rooms[r.id] = r.start || 0;
  if (!m.favor) m.favor = { dwarf: 0, elf: 0, human: 0 };
  if (!m.books) m.books = [0, 0, 0, 0, 0, 0];
  if (!m.plots) m.plots = [];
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
  const farm = farmOutput(meta);
  const aleSupply = (meta.rooms.brewery * 1.2 + brewers0 * 1.5) * (1 + relicSum(meta, 'ale')) * mod(meta, 'ale') * (1 + 0.5 * farm.frac.grain) * (fsk(meta, 'brewer') ? 1.3 : 1);
  const aleNeed = ds.reduce((a, d) => a + (d.trait === 'thirsty' ? 2 : 1), 0);
  const aleFrac = Math.min(1, aleNeed ? aleSupply / aleNeed : 1);
  // the tavern: ale plus music and poetry
  const ent = ds.filter((d) => d.role === 'musician' || d.role === 'poet').reduce((a, d) => a + 1 + 0.08 * dwarfLevel(d), 0);
  const cheer = (meta.rooms.tavern * 1.5 + 4 * ent + 4 * meta.rooms.greathall) * aleFrac * (1 + artSum(meta, 'cheer')) * (1 + 0.3 * farm.frac.honey) * (fsk(meta, 'brewer') ? 1.1 : 1);
  const tavernBonus = meta.rooms.tavern ? 0.4 * (1 - Math.exp(-cheer / 25)) : 0;
  const herbs = Math.min(0.1, 0.02 * favorLevel(meta, 'elf'));
  const fed = 0.15 * farm.frac.food; // a well-fed clan works harder
  const morale = 0.75 + 0.5 * aleFrac + tavernBonus + herbs + fed;
  const sum = (role) => ds.filter((d) => d.role === role).reduce((a, d) => a + dwarfPower(meta, d, morale), 0);
  const miners = sum('miner'), smiths = sum('smith'), guards = sum('guard'), prospectors = sum('prospector');
  const global = morale * renownMult(meta);
  const mineMult = (1 + 0.25 * miners) * (fsk(meta, 'miner') ? 1.15 : 1) * Math.pow(1.12, runeLv(meta, 'delve')) * (1 + relicSum(meta, 'ore') + artSum(meta, 'ore')) * mod(meta, 'ore');
  const ore = meta.shafts.map((L) => SHAFT_ORE * L * milestone(L) * mineMult * global);
  const totalOre = ore.reduce((a, b) => a + b, 0);
  // the smelter takes a share of all ore (smelting uses slag and offcuts, so gold isn't reduced)
  const S = meta.rooms.smelter;
  const share = S ? Math.min(0.45, 0.02 * Math.pow(S, 0.5) * (1 + 0.05 * smiths) * (fsk(meta, 'smith') ? 1.25 : 1) * Math.pow(1.05, runeLv(meta, 'smelt')) * (1 + relicSum(meta, 'smelt')) * mod(meta, 'smelt')) : 0;
  const smeltCap = totalOre * share;
  const bars = Array(NAMED_LAYERS).fill(0);
  ore.forEach((o, i) => { bars[metalOf(i)] += (o * share) / ORE_PER_BAR; });
  const forgeMult = (1 + 0.12 * meta.rooms.forge * milestone(meta.rooms.forge)) * (1 + 0.06 * smiths);
  const goldMult = forgeMult * (fsk(meta, 'smith') ? 1.1 : 1) * Math.pow(1.1, runeLv(meta, 'trade')) * (1 + relicSum(meta, 'gold')) * mod(meta, 'gold');
  // smelting uses the slag and offcuts, so it doesn't cost any gold
  const gold = ore.reduce((a, o, i) => a + o * layerValue(i), 0) * goldMult * (1 + artSum(meta, 'gold'));
  const keen = ds.filter((d) => d.trait === 'keen' && d.role !== 'prospector').length * 0.5;
  const luckyMul = (d) => (d.trait === 'lucky' ? 2 : 1);
  const prospectGems = ds.filter((d) => d.role === 'prospector').reduce((a, d) => a + dwarfPower(meta, d, morale) * luckyMul(d), 0);
  const gemsBase = (meta.depth >= 3 ? 0.4 + 0.6 * Math.sqrt(meta.shafts[2] || 0) : 0) + 1.5 * (prospectGems + keen);
  const gems = gemsBase / 3600 * (1 + relicSum(meta, 'gems')) * mod(meta, 'gems') * (fsk(meta, 'prospector') ? 1.3 : 1); // per second
  const G = meta.rooms.guard;
  const mercs = Math.min(1, 0.1 * favorLevel(meta, 'human'));
  const defense = (5 + 12 * G * Math.pow(1.3, G)) * (1 + 0.35 * guards) * Math.pow(1.2, runeLv(meta, 'ward')) * (1 + relicSum(meta, 'def') + artSum(meta, 'def')) * mod(meta, 'def') * (1 + 0.3 * meta.rooms.gatehouse) * (1 + mercs) * (fsk(meta, 'warden') ? 1.3 : 1);
  const threat = raidStrength(meta);
  const artisans = sum('artisan'), scribes = sum('scribe'), poets = sum('poet');
  return { ore, totalOre, smeltCap, share, bars, gold, gems, morale, aleSupply, aleNeed, aleFrac, cheer, tavernBonus, herbs, mercs, farm, fed, miners, smiths, guards, prospectors, artisans, scribes, poets, entertainers: ent, mineMult, goldMult, defense, threat, relicChance: prospectGems * 0.0008 * (1 + relicSum(meta, 'gems')) * mod(meta, 'gems') * (fsk(meta, 'prospector') ? 1.3 : 1) };
}
export function raidStrength(meta) {
  const d = meta.depth;
  return 8 * Math.pow(2.6, d - 1) * Math.pow(1 + 0.05 * (meta.shafts[d - 1] || 0), 0.5) * mod(meta, 'threat') * jailMult(meta);
}

// ---------- Time passing ----------
// Live play: everything goes straight into the treasury.
export function tick(meta, dt, rand = Math.random) {
  const r = rates(meta);
  gainRates(meta, r, dt);
  xpTick(meta, dt);
  craftTick(meta, r, dt, rand);
  libraryTick(meta, r, dt, rand);
  farmTick(meta, r, dt);
  return r;
}
function gainRates(meta, r, dt, into = meta) {
  into.gold += r.gold * dt;
  into.gems += r.gems * dt;
  for (let i = 0; i < NAMED_LAYERS; i++) into.bars[i] += r.bars[i] * dt;
  if (into === meta) { meta.stats.goldEarned += r.gold * dt; meta.stats.goldHold += r.gold * dt; }
}
function xpTick(meta, dt) {
  const k = Math.pow(1.1, runeLv(meta, 'kin')) * (1 + relicSum(meta, 'xp') + artSum(meta, 'xp')) * libraryXp(meta) * (fsk(meta, 'lore') ? 1.2 : 1);
  for (const d of meta.dwarves) d.xp += (dt / 60) * k * (d.trait === 'tireless' ? 1.5 : 1);
}
// Away: the hold works for up to the storeroom limit; the haul waits to be collected.
export function away(meta, seconds, rand = Math.random) {
  if (seconds < 60) { tick(meta, Math.max(0, seconds), rand); return null; }
  const r = rates(meta);
  const cap = capHours(meta) * 3600;
  const worked = Math.min(seconds, cap);
  const p = meta.pending || (meta.pending = { gold: 0, gems: 0, bars: Array(NAMED_LAYERS).fill(0), secs: 0, away: 0, raids: [], relics: [], levels: [] });
  for (const k of ['crafted', 'caravans', 'books', 'artifacts', 'masterworks']) if (!p[k]) p[k] = k === 'crafted' ? {} : k === 'masterworks' ? 0 : [];
  const before = meta.dwarves.map(dwarfLevel);
  gainRates(meta, r, worked, p);
  p.secs += worked; p.away += seconds;
  xpTick(meta, seconds);
  meta.dwarves.forEach((d, k) => { const L = dwarfLevel(d); if (L > before[k]) p.levels.push({ name: d.name, level: L }); });
  // the craft hall and library work too (from what is in store now plus what was smelted)
  for (let i = 0; i < NAMED_LAYERS; i++) meta.bars[i] += p.bars[i];
  const before2 = { mw: meta.stats.masterworks || 0, arts: meta.artifacts.length, books: (meta.books || []).reduce((a, b) => a + b, 0) };
  const made = craftTick(meta, r, worked, rand);
  for (const [id, n] of Object.entries(made)) p.crafted[id] = (p.crafted[id] || 0) + n;
  libraryTick(meta, r, worked, rand);
  farmTick(meta, r, worked);
  p.masterworks += (meta.stats.masterworks || 0) - before2.mw;
  p.artifacts.push(...meta.artifacts.slice(before2.arts).map((a) => a.id));
  p.books.push((meta.books || []).reduce((a, b) => a + b, 0) - before2.books);
  for (let i = 0; i < NAMED_LAYERS; i++) { const used = Math.min(p.bars[i], meta.bars[i]); meta.bars[i] -= used; p.bars[i] = used; }
  // caravans come whether or not the clan is working
  p.caravans.push(...caravanCatchUp(meta, rand, p));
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
// raiders from this layer down are the great threats of the deep (cave trolls and worse)
export const DEEP_FOES = 2;
export const SAYING_GOOD = 'The Deep provides.';
export const SAYING_LOSS = 'The Deep demands its due.';
export const SAYING_STIR = 'Something stirs below.';
export const SAYING_CRY = 'By pick and hammer!';
export function resolveRaid(meta, r, rand = Math.random, pending = null) {
  const li = Math.max(0, meta.depth - 1 - Math.floor(rand() * Math.min(2, meta.depth)));
  const L = layer(li);
  const foe = L.foes[Math.floor(rand() * L.foes.length)];
  const strength = r.threat * (0.6 + rand() * 0.8);
  const win = r.defense >= strength;
  const res = { foe, win, layer: li, deep: li >= DEEP_FOES, strength: Math.round(strength), defense: Math.round(r.defense), at: now() };
  if (win) {
    if (meta.rooms.jail && rand() < Math.min(0.8, 0.3 + 0.05 * meta.rooms.jail)) { capture(meta, foe); res.captured = true; }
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
  addLedger(meta, res.win ? `${foe} attacked and were driven off. Loot: ${fmtShort(res.gold)} gold${res.gems ? ` and ${res.gems} gems` : ''}${res.captured ? '. One was thrown in the jail' : ''}.` : `${foe} broke through and carried off ${fmtShort(res.lost)} gold. The Deep demands its due.`);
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
  if (ROOM[id].grand && L >= grandMax(id)) return { ok: false, max: true, why: 'Complete' };
  const gold = roomCost(id, L);
  const bc = ROOM[id].grand ? grandBars(id, L) : roomBarCost(L);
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
// cost of buying up to n levels of a room at once (n = 'max': as many as you can afford)
// grand rooms (Gatehouse, Great Hall) are built one stage at a time
export function roomBulk(meta, id, n) {
  const room = ROOM[id];
  const lim = room.grand ? 1 : n === 'max' ? 500 : n;
  let L = meta.rooms[id], gold = 0, k = 0;
  const bars = Array(NAMED_LAYERS).fill(0);
  while (k < lim) {
    if (room.grand && L >= grandMax(id)) break;
    const g = roomCost(id, L);
    const bc = room.grand ? grandBars(id, L) : roomBarCost(L);
    if (bc && bc.metal >= meta.depth) break; // needs a metal you haven't reached
    if (n === 'max' && (gold + g > meta.gold || (bc && bars[bc.metal] + bc.bars > meta.bars[bc.metal]))) break;
    gold += g; if (bc) bars[bc.metal] += bc.bars;
    L++; k++;
  }
  return { n: k, gold, bars };
}
export function upgradeRoomN(meta, id, n) {
  let k = 0;
  const lim = ROOM[id].grand ? 1 : n === 'max' ? 500 : n;
  while (k < lim && upgradeRoom(meta, id)) k++;
  return k;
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
export function foundHold(meta, mountain, founder = null) {
  const gain = renownGain(meta);
  if (!gain) return false;
  const t = now();
  meta.renown += gain;
  meta.holdNo++;
  meta.mountain = mountain;
  meta.gold = 15 * (1 + meta.renown); meta.bars = Array(NAMED_LAYERS).fill(0);
  meta.depth = 1; meta.shafts = [1]; meta.dig = null; meta.pending = null;
  meta.rooms = Object.fromEntries(ROOMS.map((r) => [r.id, r.start || 0]));
  meta.slots = []; meta.stock = {}; meta.prisoners = []; meta.plots = [];
  meta.horn.readyAt = t;
  meta.stats.goldHold = 0;
  meta.nextRaid = t + 15 * 60 * 1000;
  // the whole clan comes along (the halls just need rebuilding before anyone new can join)
  if (founder) makeFounder(meta, founder);
  addLedger(meta, `${founder ? meta.founder.name + ' leads' : 'The clan sets out'} to found a new hold beneath ${MOUNTAIN[mountain].name}. Renown +${gain}. By pick and hammer!`);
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
];
export const GOOD = Object.fromEntries(GOODS.map((g) => [g.id, g]));
// a crafted good is worth several times the ore that went into it, with all of the hold's gold bonuses
export const CRAFT_MULT = 1;
export const goodValue = (g, goldMult = 1) => (g.bars * ORE_PER_BAR * layerValue(g.metal) * CRAFT_MULT + (g.gems || 0) * 60 * layerValue(2)) * goldMult;
export const craftSlots = (meta) => (meta.rooms.workshop ? Math.min(6, 1 + Math.floor(meta.rooms.workshop / 5)) : 0);
export const goodUnlocked = (meta, g) => g.metal < meta.depth;
function bestLevel(meta, role) { return meta.dwarves.filter((d) => d.role === role).reduce((a, d) => Math.max(a, dwarfLevel(d)), 0); }
// chance of each quality for the clan's artisans
export function qualityOdds(meta) {
  const s = bestLevel(meta, 'artisan') + (fsk(meta, 'artisan') ? 5 : 0);
  const mw = Math.min(0.05, 0.002 + 0.001 * s), ex = 0.03 + 0.004 * s, sup = 0.1 + 0.006 * s, fine = 0.25 + 0.004 * s;
  return [Math.max(0, 1 - mw - ex - sup - fine), fine, sup, ex, mw];
}
const avgQ = (odds) => odds.reduce((a, p, k) => a + p * QMULT[k], 0);
// how much of the bar flow (of its metal) a bench can work through
export function craftSpeed(meta, r = rates(meta)) {
  const L = meta.rooms.workshop;
  return L ? Math.min(1, (0.2 + 0.02 * L) * (1 + 0.05 * r.artisans) * Math.min(1.2, r.morale) * (fsk(meta, 'artisan') ? 1.2 : 1)) : 0;
}
export function benchRate(meta, r, g, speed = craftSpeed(meta, r), sharing = 1) {
  return (r.bars[g.metal] * speed) / sharing / g.bars; // goods per second
}
// what an "automatic" slot makes: the most valuable good the bars can keep up with
export function autoGood(meta, r = rates(meta), speed = craftSpeed(meta, r), avoid = []) {
  let best = null, bv = 0;
  const keep = keepBars(meta);
  for (const g of GOODS) {
    if (g.farm || !goodUnlocked(meta, g) || avoid.includes(g.metal)) continue;
    const ok = r.bars[g.metal] > 0 || meta.bars[g.metal] - keep[g.metal] >= g.bars * 3;
    if (!ok || (g.gems && meta.gems - gemReserve(meta) < g.gems * 3)) continue;
    const v = goodValue(g, r.goldMult) / g.bars * Math.max(r.bars[g.metal], 1e-9);
    if (v > bv) { bv = v; best = g.id; }
  }
  return best;
}
// what each bench makes; Auto benches spread over different metals when they can
export function slotGoods(meta, r = rates(meta)) {
  const n = craftSlots(meta), out = Array(n).fill(null);
  const used = [];
  for (let k = 0; k < n; k++) if (meta.slots[k] && meta.slots[k] !== 'auto') { out[k] = meta.slots[k]; used.push(GOOD[out[k]].metal); }
  for (let k = 0; k < n; k++) if (!out[k]) { out[k] = autoGood(meta, r, undefined, used) || autoGood(meta, r); if (out[k]) used.push(GOOD[out[k]].metal); }
  return out;
}
export const slotGood = (meta, k, r) => slotGoods(meta, r)[k];
// bars the crafters leave alone: enough for the next dig and the next level of every room
export function keepBars(meta) {
  const keep = Array(NAMED_LAYERS).fill(0);
  if (!meta.dig) { const c = digCost(meta.depth); keep[c.metal] += c.bars; }
  for (const room of ROOMS) {
    if (!roomUnlocked(meta, room.id)) continue;
    const L = meta.rooms[room.id];
    if (room.grand && L >= grandMax(room.id)) continue;
    const bc = room.grand ? grandBars(room.id, L) : roomBarCost(L);
    if (bc && bc.metal < meta.depth) keep[bc.metal] += bc.bars;
  }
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
      const maker = meta.dwarves.filter((d) => d.role === 'artisan').sort((a, b) => b.xp - a.xp)[0];
      if (now() - (meta.lastMwNote || 0) > 3600000) meta.lastMwNote = now(), addLedger(meta, `${maker ? maker.name : 'An artisan'} crafted ${mw > 1 ? mw + ' masterwork ' + g.name.toLowerCase() : 'a masterwork ' + g.name.toLowerCase().replace(/s$/, '')}!`);
    }
    // a legendary artifact, now and then, from the clan's finest hands
    // (about one every few days per busy slot with a skilled master artisan)
    const lead = bestLevel(meta, 'artisan');
    if (lead >= 5 && g.metal >= 1) {
      const perHour = 0.0004 * (1 + lead / 15);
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
  const maker = meta.dwarves.filter((d) => d.role === 'artisan').sort((a, b) => b.xp - a.xp)[0];
  const title = ART_WORDS[Math.floor(rand() * ART_WORDS.length)] + ART_ENDS[Math.floor(rand() * ART_ENDS.length)];
  const stat = ART_STATS[Math.floor(rand() * ART_STATS.length)];
  const a = { id: 'a' + (meta.nextArt = (meta.nextArt || 0) + 1), name: `“${title}”`, item: g.name.replace(/s$/, ''), maker: maker ? maker.name : 'an unknown artisan', stat, v: Math.round((0.05 + rand() * 0.07 + 0.01 * g.metal) * 100) / 100, at: now(), hold: meta.holdNo };
  meta.artifacts.push(a);
  addLedger(meta, `LEGENDARY: ${a.maker} has forged ${a.name}, a ${a.item.toLowerCase()} of unmatched craft! (${ART_TEXT[stat](a.v)} on display)`);
  return a;
}
export const museumSlots = (meta) => 2 * meta.rooms.museum;
export const displayed = (meta) => meta.artifacts.slice(0, museumSlots(meta));
export function artSum(meta, stat) { return displayed(meta).reduce((a, x) => a + (x.stat === stat ? x.v : 0), 0); }

// =====================================================================
// Caravans and trade (automatic)
// =====================================================================
export const PEOPLES = [
  { id: 'human', name: 'Human kingdoms', short: 'Humans', every: 14, color: '#3f7fd6', likes: { tools: 1.4, armor: 1.3, weapons: 1.1, fine: 1.1, jewelry: 0.9, stone: 0.8 }, unlock: 1, perk: 'Hire out mercenaries to guard your halls: +10% defense per favor (up to double).' },
  { id: 'dwarf', name: 'Dwarven kingdoms', short: 'Dwarves', every: 20, color: '#d9a13b', likes: { weapons: 1.45, armor: 1.4, stone: 1.25, tools: 1.0, fine: 1.0, jewelry: 0.8 }, unlock: 2, perk: 'Pay partly in rare bars; with favor 2+, kin sometimes stay to join your clan.' },
  { id: 'elf',   name: 'Elven realms',   short: 'Elves',   every: 30, color: '#3fbf8f', likes: { jewelry: 1.6, fine: 1.4, stone: 1.0, weapons: 0.5, armor: 0.4, tools: 0 }, unlock: 3, perk: 'Pay partly in gems; their herbs lift spirits (+2% per favor, up to 10%) and their lore speeds runes (−3% per favor).' },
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
export const depotCapacity = (meta) => Math.min(0.9, 0.3 + 0.04 * meta.rooms.depot);
export function priceFor(meta, pid, g, t = now()) {
  const P = PEOPLE[pid];
  const like = P.likes[g.kind] || 0;
  const season = seasonWant(pid, t) === g.kind ? 1.5 : 1;
  return like * season * (1 + 0.05 * favorLevel(meta, pid)) * (1 + impression(meta)) * (fsk(meta, 'merchant') ? 1.15 : 1);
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
    bought.push([g.id, n]);
  }
  const res = { pid, at: t, sold, gold: 0, gems: 0, bars: 0, metal: 0, joined: null, bought };
  if (sold) {
    let gold = paid;
    // elves add a handful of gems, dwarves some bars of their deepest metal
    if (pid === 'elf') { res.gems = Math.round((3 + 2 * bought.length) * (1 + 0.2 * favorLevel(meta, 'elf'))); gold = paid * 0.95; }
    if (pid === 'dwarf') { res.metal = Math.max(0, meta.depth - 1); res.bars = Math.round(paid * 0.05 / (ORE_PER_BAR * layerValue(res.metal) * CRAFT_MULT)); gold = paid * 0.95; }
    if (pid === 'human') gold = paid * 1.1;
    res.gold = Math.round(gold);
    const into = pending || meta;
    into.gold += res.gold; into.gems += res.gems;
    if (res.bars) into.bars[metalOf(res.metal)] += res.bars;
    meta.stats.goldEarned += res.gold; meta.stats.goldHold += res.gold;
    const poets = meta.dwarves.filter((d) => d.role === 'poet').reduce((a, d) => a + 1 + 0.08 * dwarfLevel(d), 0);
    meta.favor[pid] = (meta.favor[pid] || 0) + (bought.length >= 2 ? 2 : 1) * (1 + 0.1 * poets) * (fsk(meta, 'merchant') ? 1.25 : 1);
    meta.stats.trades = (meta.stats.trades || 0) + 1;
    // dwarven kin may stay on
    if (pid === 'dwarf' && favorLevel(meta, 'dwarf') >= 2 && meta.dwarves.length < maxDwarves(meta) && rand() < 0.25) {
      const d = makeDwarf(meta, rand, 'miner');
      d.xp = Math.max(d.xp, xpFor(3 + favorLevel(meta, 'dwarf')));
      meta.dwarves.push(d);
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
// Library and scribes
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
  meta.bookProgress = (meta.bookProgress || 0) + r.scribes * (1 + fr.paper + 0.3 * fr.wax) * dt / (8 * 3600); // a scribe writes a book in about 8 hours (faster with paper and candles)
  let n = 0;
  const s = bestLevel(meta, 'scribe') + Math.round(4 * fr.vellum); // fine vellum makes for finer books
  while (meta.bookProgress >= 1) {
    meta.bookProgress -= 1; n++;
    const leg = Math.min(0.01, 0.0005 * s), mw = Math.min(0.06, 0.003 + 0.0015 * s), ex = 0.04 + 0.004 * s, sup = 0.12 + 0.006 * s, fine = 0.3 + 0.004 * s;
    const x = rand();
    const q = x < leg ? 5 : x < leg + mw ? 4 : x < leg + mw + ex ? 3 : x < leg + mw + ex + sup ? 2 : x < leg + mw + ex + sup + fine ? 1 : 0;
    meta.books[q]++;
    if (q >= 4) { const sc = meta.dwarves.filter((d) => d.role === 'scribe').sort((a, b) => b.xp - a.xp)[0]; addLedger(meta, `${sc ? sc.name : 'A scribe'} finished a ${BOOK_Q[q].toLowerCase()} book${q === 5 ? '. Scholars will speak of it for ages' : ''}!`); }
  }
  return n;
}

// =====================================================================
// Jail
// =====================================================================
export const jailCapacity = (meta) => 2 * meta.rooms.jail;
function capture(meta, foe) {
  meta.prisoners = (meta.prisoners || []).filter((p) => p.until > now());
  meta.prisoners.push({ foe, until: now() + 3 * 86400000 });
  while (meta.prisoners.length > jailCapacity(meta)) meta.prisoners.shift();
}
export const prisonerCount = (meta) => (meta.prisoners || []).filter((p) => p.until > now()).length;
// each prisoner gives away their kin's plans: raids are weaker
export const jailMult = (meta) => 1 - Math.min(0.45, 0.04 * prisonerCount(meta));

// =====================================================================
// Farms: cavern gardens and mountain fields
// =====================================================================
export const CROPS = [
  { id: 'mushroom', name: 'Cave mushrooms', desc: 'Food for the clan', makes: { food: 6 }, color: '#c98a5c' },
  { id: 'barley',   name: 'Barley',         desc: 'Grain for the brewery: more ale', makes: { grain: 5 }, color: '#e8c25a' },
  { id: 'reeds',    name: 'Paper reeds',    desc: 'Paper for the scribes: books come faster', makes: { paper: 4 }, color: '#8fbf6a' },
  { id: 'goats',    name: 'Goats',          desc: 'Cheese to eat, and vellum for finer books', makes: { food: 3, vellum: 2 }, color: '#e9e2d4' },
  { id: 'bees',     name: 'Beehives',       desc: 'Honey for mead in the tavern, wax for library candles', makes: { honey: 3, wax: 3 }, color: '#ffc52e' },
  { id: 'flax',     name: 'Flax',           desc: 'Linen garments to sell to caravans', makes: { flax: 4 }, color: '#7fa8ff' },
];
export const CROP = Object.fromEntries(CROPS.map((c) => [c.id, c]));
export const farmPlots = (meta) => (meta.rooms.farm ? Math.min(8, 1 + Math.floor(meta.rooms.farm / 3)) : 0);
// how much of each thing the hold would like (per hour)
export function farmNeeds(meta) {
  const n = meta.dwarves.length;
  const scribes = meta.dwarves.filter((d) => d.role === 'scribe').length;
  return {
    food: 2 * n,
    grain: 2 + 1.5 * meta.rooms.brewery,
    paper: meta.rooms.library ? 2 + 3 * scribes : 0,
    vellum: meta.rooms.library ? 1 + 1.5 * scribes : 0,
    honey: meta.rooms.tavern ? 2 + meta.rooms.tavern : 0,
    wax: meta.rooms.library ? 2 + scribes : 0,
    flax: meta.rooms.depot ? 1 : 0,
  };
}
function plotYield(meta) {
  const L = meta.rooms.farm;
  const farmers = meta.dwarves.filter((d) => d.role === 'farmer').reduce((a, d) => a + 1 + 0.08 * dwarfLevel(d), 0);
  return L ? (1 + 0.15 * L) * (1 + 0.3 * farmers) * (fsk(meta, 'farmer') ? 1.3 : 1) : 0;
}
// what each plot grows; Auto plots grow whatever the hold is shortest of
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
      for (const [res, v] of Object.entries(c.makes)) { const miss = Math.max(0, need[res] - have[res]); sc += Math.min(miss, v * y) / Math.max(1, need[res]) * (res === 'food' ? 1.3 : 1); }
      if (c.id === 'flax' && need.flax) sc = Math.max(sc, 0.05);
      if (sc > bs) { bs = sc; best = c.id; }
    }
    out[k] = best;
    for (const [res, v] of Object.entries(CROP[best].makes)) have[res] += v * y;
  }
  return out;
}
export function farmOutput(meta) {
  const need = farmNeeds(meta), y = plotYield(meta);
  const made = Object.fromEntries(Object.keys(need).map((k) => [k, 0]));
  const crops = plotCrops(meta);
  for (const id of crops) for (const [res, v] of Object.entries(CROP[id].makes)) made[res] += v * y;
  const frac = Object.fromEntries(Object.keys(need).map((k) => [k, need[k] ? Math.min(1, made[k] / need[k]) : 0]));
  return { need, made, frac, crops, yield: y };
}
// flax becomes linen garments for the caravans
export function farmTick(meta, r, dt) {
  const flax = r.farm ? r.farm.made.flax : 0;
  if (!flax || !meta.rooms.farm) return;
  const n = flax * dt / 3600;
  const st = meta.stock.linen || (meta.stock.linen = { n: 0, value: 0, mw: 0 });
  st.n += n;
  st.value += n * r.gold * 40; // each garment is worth about 40 seconds of the hold's income
}

// =====================================================================
// Tutorial: the first loops, one step at a time
// =====================================================================
export const TUTORIAL = [
  { title: 'Dig more copper', text: 'Upgrade the Topsoil shaft a few times. Every level mines more copper ore, and ore is sold for gold.', tab: 'hold', target: 'shaft0', done: (m) => m.shafts[0] >= 4 },
  { title: 'Build a Smelter', text: 'Bars are needed to dig deeper. The Smelter turns a share of your ore into bars without costing any gold.', tab: 'hold', target: 'room-smelter', done: (m) => m.rooms.smelter >= 1 },
  { title: 'Build a Brewery', text: 'Dwarves work better with ale in their bellies. The Brewery keeps spirits up, and spirits speed up everything.', tab: 'hold', target: 'room-brewery', done: (m) => m.rooms.brewery >= 1 },
  { title: 'Hire a dwarf', text: 'More hands, more ore. Open the Clan tab, pick a role (a miner is a good start) and hire.', tab: 'clan', target: 'hire', done: (m) => m.dwarves.length >= 2 },
  { title: 'Dig to the Granite Halls', text: 'Start a dig to the next layer. It costs gold and copper bars and takes real time. Deeper layers hold richer ore.', tab: 'hold', target: 'dig', done: (m) => !!m.dig || m.depth >= 2 },
  { title: 'Sound the war horn', text: 'Tap the Horn button at the top for an instant double shift. It recharges every few hours.', tab: 'hold', target: 'horn', done: (m) => m.stats.horns >= 1 },
  { title: 'Plant the Farms', text: 'Farms grow food, barley, honey and more. A well-fed, well-watered clan works harder.', tab: 'hold', target: 'room-farm', done: (m) => m.rooms.farm >= 1 },
  { title: 'Expand the Storerooms', text: 'While you’re away the hold keeps working until the storerooms are full. Build them up so they last until your next visit.', tab: 'hold', target: 'room-storeroom', done: (m) => m.rooms.storeroom >= 3 },
  { title: 'Raise a Guardhouse', text: 'Goblins, kobolds and cave spiders raid the upper halls. A Guardhouse drives them off, and wins loot.', tab: 'hold', target: 'room-guard', done: (m) => m.rooms.guard >= 1, needs: (m) => m.depth >= 2 },
  { title: 'Craft and trade', text: 'Build the Craft Hall and the Trade Depot. Artisans turn bars into goods, and caravans of men, dwarves and elves buy them all on their own.', tab: 'hold', target: 'room-workshop', done: (m) => m.rooms.workshop >= 1 && m.rooms.depot >= 1, needs: (m) => m.depth >= 2 },
  { title: 'The daily rhythm', text: 'That’s the loop: come back once or twice a day, collect the haul, spend it, and leave. Dig ever deeper. The Deep provides.', tab: 'hold', target: null, done: () => false, final: true },
];
export function tutorialStep(meta) {
  if (meta.tut == null || meta.tut >= TUTORIAL.length) return null;
  return TUTORIAL[meta.tut];
}
// move past finished steps; returns the steps just completed
export function advanceTutorial(meta) {
  const doneNow = [];
  while (meta.tut != null && meta.tut < TUTORIAL.length) {
    const st = TUTORIAL[meta.tut];
    if (st.final || !st.done(meta)) break;
    doneNow.push(st); meta.tut++;
  }
  return doneNow;
}
