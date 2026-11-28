// Starlane Barons: an original space property-trading game.
// Pure game logic (no DOM) so it can be simulated and tested.

// ---------- Random (state kept in the game so saves resume exactly) ----------
export function rnd(g) {
  g.rs = (g.rs + 0x6d2b79f5) >>> 0;
  let t = g.rs;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const die = (g) => 1 + Math.floor(rnd(g) * 6);
function shuffle(g, a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(g) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ---------- Board ----------
export const START_CASH = 1500;
export const GATE_PAY = 200;
export const STORM_FEE = 50;
export const LANE_FEE = 50;
export const STORM_POS = 8;

export const SYSTEMS = [
  { id: 'dust',    name: 'Dust Reach',    color: '#ff9f43', build: 50,  look: 'desert', desc: 'Sun-baked desert worlds where spice is mined from the dunes.' },
  { id: 'glacier', name: 'Glacier Belt',  color: '#6fd6ff', build: 50,  look: 'ice',    desc: 'Frozen moons hiding warm oceans beneath the ice.' },
  { id: 'verdant', name: 'Verdant Tides', color: '#2ee6a6', build: 100, look: 'ocean',  desc: 'Jungle continents and endless living seas.' },
  { id: 'forge',   name: 'Forge Worlds',  color: '#ff5470', build: 100, look: 'lava',   desc: 'Molten foundry planets that build the great war fleets.' },
  { id: 'halo',    name: 'Halo Arcs',     color: '#b77bff', build: 150, look: 'ring',   desc: 'Ancient ring worlds of unknown makers, wide as stars.' },
  { id: 'crown',   name: 'Crown Worlds',  color: '#ffd23f', build: 200, look: 'city',   desc: 'Glittering capitals where whole planets are one city.' },
];
export const SYS = Object.fromEntries(SYSTEMS.map((s, i) => [s.id, { ...s, index: i }]));

const P = (name, sys, price, base) => ({ type: 'planet', name, sys, price, base });
const R = (name) => ({ type: 'relay', name, price: 200 });
export const BOARD = [
  { type: 'gate', name: 'Jump Gate' },
  P('Kharun Dunes', 'dust', 60, 4),
  { type: 'signal', name: 'Transmission' },
  P('Ochre Mesa', 'dust', 80, 6),
  { type: 'tax', name: 'Imperial Levy', amount: 100 },
  R('Relay Aster'),
  P('Hoarfrost', 'glacier', 100, 7),
  { type: 'anomaly', name: 'Anomaly' },
  { type: 'storm', name: 'Ion Storm' },
  P('Rime Hollow', 'glacier', 100, 7),
  { type: 'signal', name: 'Transmission' },
  P('Glacis Prime', 'glacier', 120, 8),
  P('Tidefall', 'verdant', 140, 10),
  R('Relay Borealis'),
  P('Coral Expanse', 'verdant', 140, 10),
  P('Verdance', 'verdant', 160, 12),
  { type: 'salvage', name: 'Salvage Field' },
  P('Cinder Anvil', 'forge', 180, 14),
  { type: 'anomaly', name: 'Anomaly' },
  P('Ferrum Deep', 'forge', 180, 14),
  P('Magma Throne', 'forge', 200, 16),
  R('Relay Cygnus'),
  P('Lumen Arc', 'halo', 220, 18),
  { type: 'signal', name: 'Transmission' },
  { type: 'lane', name: 'Hyperspace Lane' },
  P('Aureole Ring', 'halo', 220, 18),
  { type: 'anomaly', name: 'Anomaly' },
  P('Seraph Band', 'halo', 240, 20),
  R('Relay Draco'),
  P('Aurelian Spire', 'crown', 300, 26),
  { type: 'tax', name: 'Pirate Toll', amount: 150 },
  P('Throne Nexus', 'crown', 350, 35),
];
export const N = BOARD.length;
export const SYS_SPACES = Object.fromEntries(SYSTEMS.map((s) => [s.id, BOARD.map((b, i) => (b.sys === s.id ? i : -1)).filter((i) => i >= 0)]));
export const RELAYS = BOARD.map((b, i) => (b.type === 'relay' ? i : -1)).filter((i) => i >= 0);
export const isProperty = (i) => BOARD[i].type === 'planet' || BOARD[i].type === 'relay';
export const LEVELS = ['Undeveloped', 'Outpost', 'Colony', 'Metropolis', 'Citadel'];
const LEVEL_MULT = [1, 5, 15, 42, 70];
export const MAX_LEVEL = 4;
const round5 = (x) => Math.max(1, Math.round(x / 5) * 5);
export function planetRent(i, level, fullSet) {
  const b = BOARD[i];
  if (level === 0) return b.base * (fullSet ? 2 : 1);
  return round5(b.base * LEVEL_MULT[level]);
}
export const relayRent = (count) => 25 * 2 ** (count - 1);
export const buildCost = (i) => (BOARD[i].sys ? SYS[BOARD[i].sys].build : 0);
export const mothballValue = (i) => Math.floor(BOARD[i].price / 2);
export const unmothballCost = (i) => Math.ceil(BOARD[i].price * 0.55);

// ---------- Factions and rivals ----------
export const FACTIONS = [
  { id: 'solar',   name: 'Solar Ascendancy', color: '#ffc23d', ship: 'wedge' },
  { id: 'crimson', name: 'Crimson Armada',   color: '#ff4d6d', ship: 'cathedral' },
  { id: 'azure',   name: 'Azure Concord',    color: '#33d6ff', ship: 'frigate' },
  { id: 'verdant', name: 'Verdant Hegemony', color: '#3dffa2', ship: 'hammer' },
  { id: 'violet',  name: 'Violet Syndicate', color: '#c77dff', ship: 'crescent' },
];
export const FACTION = Object.fromEntries(FACTIONS.map((f) => [f.id, f]));
export const PERSONAS = {
  aggressive: { label: 'Aggressive builder', reserve: 60,  buyLove: 1.25, build: 1.0, trade: 0.35, risk: 0.65 },
  cautious:   { label: 'Cautious saver',     reserve: 260, buyLove: 0.85, build: 0.55, trade: 0.25, risk: 0.3 },
  trader:     { label: 'Shrewd trader',      reserve: 150, buyLove: 1.0,  build: 0.8, trade: 0.8, risk: 0.5 },
};
export const RIVALS = [
  { name: 'Admiral Vex',     persona: 'aggressive' },
  { name: 'Magistrate Oril', persona: 'cautious' },
  { name: 'Broker Synn',     persona: 'trader' },
  { name: 'Warlord Kaddo',   persona: 'aggressive' },
  { name: 'Archon Tessaly',  persona: 'trader' },
];

// ---------- Cards ----------
export const SIGNALS = [
  { id: 'convoy',  text: 'A spice convoy arrives safely.', sub: 'Collect 150', fx: { cash: 150 } },
  { id: 'bounty',  text: 'You claim a bounty on a notorious raider.', sub: 'Collect 100', fx: { cash: 100 } },
  { id: 'grant',   text: 'The Trade Guild awards you a grant.', sub: 'Collect 75', fx: { cash: 75 } },
  { id: 'repairs', text: 'Hull repairs across your holdings.', sub: 'Pay 25 per development', fx: { perLevel: 25 } },
  { id: 'review',  text: 'Fleet review: every captain salutes you.', sub: 'Collect 25 from each rival', fx: { fromEach: 25 } },
  { id: 'conclave', text: 'You host the Grand Conclave.', sub: 'Pay each rival 25', fx: { toEach: 25 } },
  { id: 'surge',   text: 'Hyperdrive surge!', sub: 'Advance to the Jump Gate', fx: { moveTo: 0 } },
  { id: 'smuggle', text: 'A smuggler’s lead points to a relay.', sub: 'Advance to the nearest Relay. If a rival owns it, pay double', fx: { relay: true } },
  { id: 'stormw',  text: 'Ion storm warning!', sub: 'Go straight to the Ion Storm', fx: { storm: true } },
  { id: 'tractor', text: 'Caught in a tractor beam.', sub: 'Move back 3 spaces', fx: { move: -3 } },
  { id: 'shortcut', text: 'Your navigator charts a shortcut.', sub: 'Advance 5 spaces', fx: { move: 5 } },
  { id: 'dividend', text: 'Relay dividends are paid out.', sub: 'Collect 50 per Relay you own', fx: { perRelay: 50 } },
  { id: 'audit',   text: 'An Imperial audit.', sub: 'Pay 10% of your credits', fx: { pct: 0.1 } },
  { id: 'deflect', text: 'You install a deflector array.', sub: 'Your next rent payment is blocked', fx: { shield: 1 } },
  { id: 'ambush',  text: 'Pirates ambush your freighters.', sub: 'Pay 75', fx: { cash: -75 } },
  { id: 'luxury',  text: 'Crown Worlds nobles buy your luxury goods.', sub: 'Collect 50', fx: { cash: 50 } },
];
export const ANOMALIES = [
  { id: 'derelict', text: 'A derelict battleship drifts nearby, its reactor still humming.', a: 'Board it', b: 'Leave it', hint: '60%: salvage 200 · 40%: lose 100 in repairs' },
  { id: 'artifact', text: 'Your crew recovers a relic of a vanished civilisation.', a: 'Sell it (+120)', b: 'Keep it', hint: 'Keeping it powers a deflector that blocks your next rent payment' },
  { id: 'mercs',    text: 'A mercenary fleet offers its services.', a: 'Hire (pay 100)', b: 'Decline', hint: 'They raid the richest rival, who loses 200' },
  { id: 'wormhole', text: 'A wormhole flickers open off the bow.', a: 'Fly in', b: 'Steer clear', hint: 'It throws you to a random planet' },
  { id: 'spice',    text: 'Spice futures are swinging wildly.', a: 'Invest 100', b: 'Stay out', hint: '50%: get 300 back · 50%: lose it' },
  { id: 'refugees', text: 'A refugee fleet begs for shelter.', a: 'Shelter them (pay 60)', b: 'Turn them away', hint: 'Your next pass through the Jump Gate pays double' },
];

// ---------- Game setup ----------
export function newGame({ you = 'You', faction = 'solar', rivals = 3, difficulty = 'normal', mode = 'quick', seed } = {}) {
  const g = {
    v: 1, rs: (seed ?? (Math.random() * 2 ** 32)) >>> 0, mode, difficulty,
    round: 1, turn: 0, phase: 'roll', dice: null, pending: null, auction: null,
    owner: Array(N).fill(-1), level: Array(N).fill(0), mothballed: Array(N).fill(false),
    players: [], log: [], over: false, winner: -1, lastTrade: {}, stats: { rentPaid: {}, biggestRent: 0 },
  };
  g.players.push({ name: you, ai: false, faction, cash: START_CASH, pos: 0, out: false, skip: false, shield: 0, gateBonus: false });
  const pool = shuffle(g, RIVALS.slice());
  const facs = shuffle(g, FACTIONS.filter((f) => f.id !== faction).map((f) => f.id));
  for (let k = 0; k < Math.max(1, Math.min(3, rivals)); k++) {
    g.players.push({ name: pool[k].name, ai: true, persona: pool[k].persona, faction: facs[k], cash: START_CASH, pos: 0, out: false, skip: false, shield: 0, gateBonus: false });
  }
  g.signals = shuffle(g, SIGNALS.map((_, i) => i));
  g.anomalies = shuffle(g, ANOMALIES.map((_, i) => i));
  g.target = mode === 'quick' ? QUICK_TARGET : Infinity;
  g.maxRounds = mode === 'quick' ? QUICK_ROUNDS : 150;
  log(g, 'The race for the starlanes begins.');
  return g;
}
export const QUICK_TARGET = 3500;
export const QUICK_ROUNDS = 20;

// fix grammar for the human player, whose name is "You"
function baseVerb(w) {
  if (w === 'is') return 'are';
  if (w === 'has') return 'have';
  if (/(sh|ch|ss|x)es$/.test(w)) return w.slice(0, -2);
  if (/ies$/.test(w)) return w.slice(0, -3) + 'y';
  if (/[^s]s$/.test(w)) return w.slice(0, -1);
  return w;
}
export const youVerb = (t) => t.replace(/^([a-z]+)/, (m, w) => baseVerb(w));
function youText(text) {
  return text
    .replace(/^You: /, 'You ')
    .replace(/(^|Trade: )You ([a-z]+)/, (m, pre, w) => pre + 'You ' + baseVerb(w))
    .replace(/\bYou's\b/g, 'Your')
    .replace(/([a-z,] )You\b/g, '$1you');
}
export function log(g, text) {
  text = youText(text);
  g.log.push(text);
  if (g.log.length > 60) g.log.splice(0, g.log.length - 60);
}

// ---------- Queries ----------
export const cur = (g) => g.players[g.turn];
export const alive = (g) => g.players.map((p, i) => i).filter((i) => !g.players[i].out);
export function ownsSet(g, pid, sys) { return SYS_SPACES[sys].every((i) => g.owner[i] === pid); }
export function relayCount(g, pid) { return RELAYS.filter((i) => g.owner[i] === pid).length; }
export function propsOf(g, pid) { return BOARD.map((_, i) => i).filter((i) => g.owner[i] === pid); }
// every ERA_ROUNDS rounds a new era begins and all rents rise
export const ERA_ROUNDS = 8;
export const ERA_STEP = 0.3;
export const eraOf = (g) => Math.floor((g.round - 1) / ERA_ROUNDS);
export const eraMult = (g) => 1 + ERA_STEP * eraOf(g);
export function rentFor(g, i) {
  const o = g.owner[i];
  if (o < 0 || g.mothballed[i]) return 0;
  if (BOARD[i].type === 'relay') return Math.round(relayRent(relayCount(g, o)) * eraMult(g));
  const sys = BOARD[i].sys;
  const full = ownsSet(g, o, sys) && SYS_SPACES[sys].every((j) => !g.mothballed[j]);
  return Math.round(planetRent(i, g.level[i], full) * eraMult(g));
}
// Annex: holding every other planet of a system lets you buy the last one by force
export const ANNEX_MULT = 2.5;
export const annexPrice = (i) => Math.round((BOARD[i].price * ANNEX_MULT) / 10) * 10;
export function canAnnex(g, pid, i) {
  const o = g.owner[i];
  if (BOARD[i].type !== 'planet' || o < 0 || o === pid || g.annexed === g.round + ':' + pid) return false;
  const sp = SYS_SPACES[BOARD[i].sys];
  return sp.every((j) => j === i || g.owner[j] === pid) && sp.every((j) => g.level[j] === 0);
}
export function annex(g, pid, i) {
  if (!canAnnex(g, pid, i) || g.players[pid].cash < annexPrice(i)) return false;
  const o = g.owner[i], price = annexPrice(i);
  g.players[pid].cash -= price;
  g.players[o].cash += price;
  g.owner[i] = pid;
  if (g.mothballed[i]) g.mothballed[i] = false;
  g.annexed = g.round + ':' + pid;
  log(g, `${g.players[pid].name} annexes ${BOARD[i].name} from ${g.players[o].name} for ${price}, completing the ${SYS[BOARD[i].sys].name}!`);
  return true;
}
export function netWorth(g, pid) {
  const p = g.players[pid];
  if (p.out) return 0;
  let w = p.cash;
  for (const i of propsOf(g, pid)) {
    w += g.mothballed[i] ? mothballValue(i) : BOARD[i].price;
    w += g.level[i] * buildCost(i);
  }
  return w;
}
export function canBuild(g, pid, i) {
  if (g.owner[i] !== pid || BOARD[i].type !== 'planet' || g.level[i] >= MAX_LEVEL) return false;
  const sys = BOARD[i].sys;
  if (!ownsSet(g, pid, sys) || SYS_SPACES[sys].some((j) => g.mothballed[j])) return false;
  // build evenly across a system
  return SYS_SPACES[sys].every((j) => g.level[j] >= g.level[i]);
}
export function canSell(g, pid, i) {
  if (g.owner[i] !== pid || g.level[i] <= 0) return false;
  return SYS_SPACES[BOARD[i].sys].every((j) => g.level[j] <= g.level[i]);
}
export function canMothball(g, pid, i) {
  if (g.owner[i] !== pid || g.mothballed[i]) return false;
  if (BOARD[i].type === 'planet' && SYS_SPACES[BOARD[i].sys].some((j) => g.level[j] > 0)) return false;
  return true;
}

// ---------- Money ----------
function gain(g, pid, amt) { g.players[pid].cash += amt; }
// pay from a player to another player (to >= 0) or the bank (to = -1)
export function pay(g, from, to, amt, why) {
  amt = Math.max(0, Math.round(amt));
  if (!amt) return;
  g.players[from].cash -= amt;
  if (to >= 0) g.players[to].cash += amt;
  if (why) log(g, why);
  settle(g, from, to);
}
// a player in debt raises funds (AIs and off-turn humans automatically) or goes bankrupt
function settle(g, pid, creditor) {
  const p = g.players[pid];
  if (p.cash >= 0) return;
  if (p.ai || pid !== g.turn || g.phase === 'auto') autoRaise(g, pid);
  if (p.cash < 0) {
    if (p.ai || pid !== g.turn) bankrupt(g, pid, creditor);
    else p.debtTo = creditor; // the human on their own turn chooses what to sell
  }
}
// sell developments and mothball properties, least valuable first
export function autoRaise(g, pid) {
  const p = g.players[pid];
  let guard = 200;
  while (p.cash < 0 && guard--) {
    // mothball undeveloped properties not in a complete system first
    const mb = propsOf(g, pid).filter((i) => canMothball(g, pid, i))
      .sort((a, b) => keepScore(g, pid, a) - keepScore(g, pid, b));
    const sell = propsOf(g, pid).filter((i) => canSell(g, pid, i)).sort((a, b) => buildCost(a) - buildCost(b));
    const cheapMb = mb.find((i) => BOARD[i].type === 'relay' || !ownsSet(g, pid, BOARD[i].sys));
    if (cheapMb != null) mothball(g, pid, cheapMb);
    else if (sell.length) sellLevel(g, pid, sell[0]);
    else if (mb.length) mothball(g, pid, mb[0]);
    else break;
  }
}
function keepScore(g, pid, i) {
  let s = BOARD[i].price;
  if (BOARD[i].type === 'planet' && ownsSet(g, pid, BOARD[i].sys)) s += 1000;
  return s;
}
export function bankrupt(g, pid, creditor) {
  const p = g.players[pid];
  p.out = true;
  log(g, `${p.name} is bankrupt!`);
  for (const i of propsOf(g, pid)) {
    g.level[i] = 0;
    if (creditor >= 0 && !g.players[creditor].out) g.owner[i] = creditor; // creditor takes the holdings
    else { g.owner[i] = -1; g.mothballed[i] = false; }
  }
  p.cash = 0;
  p.debtTo = undefined;
  checkEnd(g);
}

// ---------- Actions on holdings ----------
export function buildLevel(g, pid, i) {
  if (!canBuild(g, pid, i) || g.players[pid].cash < buildCost(i)) return false;
  g.players[pid].cash -= buildCost(i);
  g.level[i]++;
  log(g, `${g.players[pid].name} raises ${BOARD[i].name} to a ${LEVELS[g.level[i]]}.`);
  return true;
}
export function sellLevel(g, pid, i) {
  if (!canSell(g, pid, i)) return false;
  g.level[i]--;
  gain(g, pid, Math.floor(buildCost(i) / 2));
  return true;
}
export function mothball(g, pid, i) {
  if (!canMothball(g, pid, i)) return false;
  g.mothballed[i] = true;
  gain(g, pid, mothballValue(i));
  log(g, `${g.players[pid].name} mothballs ${BOARD[i].name}.`);
  return true;
}
export function unmothball(g, pid, i) {
  if (g.owner[i] !== pid || !g.mothballed[i] || g.players[pid].cash < unmothballCost(i)) return false;
  g.players[pid].cash -= unmothballCost(i);
  g.mothballed[i] = false;
  return true;
}
// the human finishes raising funds, or gives up
export function declareBankrupt(g) {
  const pid = g.turn;
  bankrupt(g, pid, g.players[pid].debtTo ?? -1);
}

// ---------- Turn flow ----------
// phases: roll -> choose -> (UI animates move) -> act; pending decisions are set during resolve
export function roll(g) {
  if (g.phase !== 'roll') return null;
  g.dice = [die(g), die(g), die(g)];
  g.phase = 'choose';
  return g.dice;
}
export function pairOptions(g) {
  const d = g.dice, p = cur(g), seen = new Map();
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) {
    const steps = d[a] + d[b];
    if (!seen.has(steps)) seen.set(steps, { pair: [a, b], steps, target: (p.pos + steps) % N });
  }
  return [...seen.values()].sort((x, y) => x.steps - y.steps);
}
// move the current player; returns { from, to, passed }
export function moveBy(g, steps) {
  const p = cur(g);
  const from = p.pos;
  const to = (((from + steps) % N) + N) % N;
  const passed = steps > 0 && from + steps >= N;
  p.pos = to;
  if (passed) passGate(g, g.turn);
  return { from, to, passed };
}
function passGate(g, pid) {
  const p = g.players[pid];
  const amt = GATE_PAY * (p.gateBonus ? 2 : 1);
  p.gateBonus = false;
  gain(g, pid, amt);
  log(g, `${p.name} passes the Jump Gate: +${amt}.`);
}
export function choose(g, steps) {
  if (g.phase !== 'choose') return null;
  const mv = moveBy(g, steps);
  g.phase = 'act';
  const events = [{ t: 'move', ...mv, steps }];
  resolve(g, events);
  return events;
}
function jumpTo(g, to, events, viaGate = true) {
  const p = cur(g);
  const from = p.pos;
  const passed = viaGate && to < from;
  p.pos = to;
  if (passed) passGate(g, g.turn);
  events.push({ t: 'jump', from, to, passed });
}
// what happens on the space the current player lands on
export function resolve(g, events, opts = {}) {
  const pid = g.turn, p = cur(g), i = p.pos, b = BOARD[i];
  events.push({ t: 'land', pos: i });
  if (isProperty(i)) {
    const o = g.owner[i];
    if (o < 0) { g.pending = { type: 'buy', pos: i }; return; }
    if (o === pid || g.mothballed[i]) return;
    let rent = rentFor(g, i) * (opts.double ? 2 : 1);
    if (p.shield > 0) {
      p.shield--;
      log(g, `${p.name}'s deflector blocks the rent on ${b.name}.`);
      events.push({ t: 'shield', pos: i });
      return;
    }
    g.stats.biggestRent = Math.max(g.stats.biggestRent, rent);
    events.push({ t: 'rent', from: pid, to: o, amount: rent, pos: i });
    pay(g, pid, o, rent, `${p.name} pays ${rent} to ${g.players[o].name} at ${b.name}.`);
    return;
  }
  switch (b.type) {
    case 'gate': return;
    case 'tax':
      events.push({ t: 'tax', amount: b.amount });
      pay(g, pid, -1, b.amount, `${p.name} pays the ${b.name}: ${b.amount}.`);
      return;
    case 'salvage': {
      const d = die(g), amt = 25 * d;
      gain(g, pid, amt);
      log(g, `${p.name} picks through the Salvage Field: +${amt}.`);
      events.push({ t: 'salvage', roll: d, amount: amt });
      return;
    }
    case 'storm':
      g.pending = { type: 'storm' };
      return;
    case 'lane':
      g.pending = { type: 'lane' };
      return;
    case 'signal': return drawSignal(g, events);
    case 'anomaly': {
      if (!g.anomalies.length) g.anomalies = shuffle(g, ANOMALIES.map((_, k) => k));
      const k = g.anomalies.pop();
      g.pending = { type: 'anomaly', card: k };
      events.push({ t: 'anomaly', card: k });
      return;
    }
  }
}
function drawSignal(g, events) {
  if (!g.signals.length) g.signals = shuffle(g, SIGNALS.map((_, k) => k));
  const k = g.signals.pop();
  const c = SIGNALS[k], fx = c.fx, pid = g.turn, p = cur(g);
  events.push({ t: 'signal', card: k });
  log(g, `${p.name}: ${c.text} ${c.sub}.`);
  const rivals = alive(g).filter((j) => j !== pid);
  if (fx.cash > 0) gain(g, pid, fx.cash);
  else if (fx.cash < 0) pay(g, pid, -1, -fx.cash);
  else if (fx.perLevel) pay(g, pid, -1, fx.perLevel * propsOf(g, pid).reduce((a, i) => a + g.level[i], 0));
  else if (fx.fromEach) for (const j of rivals) pay(g, j, pid, fx.fromEach);
  else if (fx.toEach) for (const j of rivals) pay(g, pid, j, fx.toEach);
  else if (fx.perRelay) gain(g, pid, fx.perRelay * relayCount(g, pid));
  else if (fx.pct) pay(g, pid, -1, Math.max(0, p.cash) * fx.pct);
  else if (fx.shield) p.shield++;
  else if (fx.moveTo != null) { jumpTo(g, fx.moveTo, events); resolve(g, events); }
  else if (fx.storm) { jumpTo(g, STORM_POS, events, false); resolve(g, events); }
  else if (fx.relay) {
    let to = p.pos;
    do to = (to + 1) % N; while (BOARD[to].type !== 'relay');
    jumpTo(g, to, events);
    resolve(g, events, { double: true });
  } else if (fx.move) {
    const to = (((p.pos + fx.move) % N) + N) % N;
    jumpTo(g, to, events, fx.move > 0);
    resolve(g, events);
  }
}

// ---------- Pending decisions ----------
export function decideBuy(g, buy) {
  const pd = g.pending;
  if (!pd || pd.type !== 'buy') return;
  const pid = g.turn, i = pd.pos;
  g.pending = null;
  if (buy && cur(g).cash >= BOARD[i].price) {
    cur(g).cash -= BOARD[i].price;
    g.owner[i] = pid;
    log(g, `${cur(g).name} claims ${BOARD[i].name} for ${BOARD[i].price}.`);
    return { bought: true };
  }
  startAuction(g, i);
  return { auction: true };
}
export function decideStorm(g, payFee) {
  if (!g.pending || g.pending.type !== 'storm') return;
  g.pending = null;
  const p = cur(g);
  if (payFee && p.cash >= STORM_FEE) pay(g, g.turn, -1, STORM_FEE, `${p.name} pays ${STORM_FEE} to ride out the Ion Storm.`);
  else { p.skip = true; log(g, `${p.name} is stranded in the Ion Storm and will miss a turn.`); }
}
export function decideLane(g, target) {
  if (!g.pending || g.pending.type !== 'lane') return null;
  g.pending = null;
  const p = cur(g);
  if (target == null || target === p.pos || p.cash < LANE_FEE) return null;
  pay(g, g.turn, -1, LANE_FEE, `${p.name} takes the Hyperspace Lane to ${BOARD[target].name}.`);
  const events = [];
  jumpTo(g, target, events);
  resolve(g, events);
  return events;
}
export function decideAnomaly(g, takeA) {
  const pd = g.pending;
  if (!pd || pd.type !== 'anomaly') return null;
  g.pending = null;
  const c = ANOMALIES[pd.card], pid = g.turn, p = cur(g), events = [];
  const say = (t) => { log(g, `${p.name}: ${t}`); events.push({ t: 'result', text: t }); };
  if (!takeA) {
    if (c.id === 'artifact') { p.shield++; say('keeps the relic. Deflector charged.'); }
    else say('decides to leave it alone.');
    return events;
  }
  switch (c.id) {
    case 'derelict':
      if (rnd(g) < 0.6) { gain(g, pid, 200); say('boards the derelict and salvages 200!'); }
      else { say('boards the derelict. Its guns wake up: repairs cost 100.'); pay(g, pid, -1, 100); }
      break;
    case 'artifact': gain(g, pid, 120); say('sells the relic for 120.'); break;
    case 'mercs': {
      const rich = alive(g).filter((j) => j !== pid).sort((a, b) => netWorth(g, b) - netWorth(g, a))[0];
      if (rich == null || p.cash < 100) { say('cannot afford the mercenaries.'); break; }
      pay(g, pid, -1, 100);
      say(`hires mercenaries to raid ${g.players[rich].name}, who loses 200.`);
      pay(g, rich, -1, 200);
      break;
    }
    case 'wormhole': {
      const planets = BOARD.map((b, i) => (b.type === 'planet' ? i : -1)).filter((i) => i >= 0);
      const to = planets[Math.floor(rnd(g) * planets.length)];
      say(`is flung through the wormhole to ${BOARD[to].name}.`);
      jumpTo(g, to, events, false);
      resolve(g, events);
      break;
    }
    case 'spice':
      if (p.cash < 100) { say('cannot afford to invest.'); break; }
      if (rnd(g) < 0.5) { gain(g, pid, 200); say('wins big on spice futures: +200 profit!'); }
      else { pay(g, pid, -1, 100); say('loses 100 on spice futures.'); }
      break;
    case 'refugees':
      if (p.cash < 60) { say('cannot afford to help.'); break; }
      pay(g, pid, -1, 60);
      p.gateBonus = true;
      say('shelters the refugees. Next Jump Gate pass pays double.');
      break;
  }
  return events;
}

// ---------- Auctions ----------
// Ascending auction. The human bids in steps; AIs answer up to what the property is worth to them.
export const AUCTION_STEPS = [10, 50, 100];
function startAuction(g, i) {
  g.auction = { pos: i, price: 0, leader: -1, passed: [], log: [] };
  log(g, `${BOARD[i].name} goes up for auction.`);
  if (g.players.every((p) => p.ai || p.out) || g.players[0].out) finishAiAuction(g);
}
// what an AI would pay at most for space i
export function aiValue(g, pid, i) {
  const p = g.players[pid];
  const per = PERSONAS[p.persona] || PERSONAS.trader;
  const b = BOARD[i];
  let v = b.price * per.buyLove;
  if (b.type === 'planet') {
    const spaces = SYS_SPACES[b.sys];
    const mine = spaces.filter((j) => g.owner[j] === pid).length;
    const others = new Set(spaces.map((j) => g.owner[j]).filter((o) => o >= 0 && o !== pid));
    if (mine === spaces.length - 1) v *= 1.9; // completes a system
    else if (mine > 0 && others.size === 0) v *= 1.3;
    // blocks a rival from completing their set
    for (const o of others) if (spaces.filter((j) => g.owner[j] === o).length === spaces.length - 1) v *= 1.4;
  } else v *= 1 + 0.25 * relayCount(g, pid);
  if (g.difficulty === 'easy') v *= 0.8 + rnd(g) * 0.3;
  const spendable = p.cash - (g.round < 4 ? 0 : per.reserve * 0.5);
  return Math.max(0, Math.floor(Math.min(v, spendable)));
}
export function auctionBid(g, amount) {
  const a = g.auction;
  if (!a || g.players[0].out || a.passed.includes(0)) return;
  const bid = a.price + amount;
  if (bid > g.players[0].cash) return;
  a.price = bid; a.leader = 0;
  a.log.push({ pid: 0, bid });
  aiAuctionRespond(g);
}
export function auctionPass(g) {
  const a = g.auction;
  if (!a) return;
  if (!a.passed.includes(0)) a.passed.push(0);
  finishAiAuction(g);
}
// AIs answer the human's bid. Returns true if someone outbid the human.
function aiAuctionRespond(g) {
  const a = g.auction;
  const bidders = alive(g).filter((j) => g.players[j].ai && !a.passed.includes(j))
    .map((j) => [j, aiValue(g, j, a.pos)]).sort((x, y) => y[1] - x[1]);
  // AIs that can't beat the price drop out
  for (const [j, v] of bidders) if (v < a.price + 10) a.passed.push(j);
  const live = bidders.filter(([j]) => !a.passed.includes(j));
  if (!live.length) return closeAuction(g);
  // the strongest AI bids just enough to lead (others can't beat it)
  const [top, tv] = live[0];
  const second = live[1] ? live[1][1] : 0;
  const step = a.price >= 200 ? 20 : 10;
  a.price = Math.min(tv, Math.max(a.price + step, second + 10));
  a.leader = top;
  a.log.push({ pid: top, bid: a.price });
  for (const [j] of live.slice(1)) a.passed.push(j);
}
function finishAiAuction(g) {
  const a = g.auction;
  if (!a) return;
  const bids = alive(g).filter((j) => g.players[j].ai && (!a.passed.includes(j) || j === a.leader))
    .map((j) => [j, aiValue(g, j, a.pos)])
    .filter(([j, v]) => j === a.leader || v >= Math.max(10, a.price + 10))
    .sort((x, y) => y[1] - x[1]);
  if (!bids.length) return closeAuction(g);
  const [top, tv] = bids[0];
  const second = bids[1] ? bids[1][1] : 0;
  if (top === a.leader) a.price = Math.max(a.price, Math.min(tv, second + 10));
  else a.price = Math.min(tv, Math.max(a.price + 10, second + 10));
  a.leader = top;
  a.log.push({ pid: top, bid: a.price });
  closeAuction(g);
}
function closeAuction(g) {
  const a = g.auction;
  g.auction = null;
  if (a.leader >= 0 && g.players[a.leader].cash >= a.price) {
    g.players[a.leader].cash -= a.price;
    g.owner[a.pos] = a.leader;
    log(g, `${g.players[a.leader].name} wins ${BOARD[a.pos].name} at auction for ${a.price}.`);
    g.lastAuction = { pos: a.pos, winner: a.leader, price: a.price };
  } else {
    log(g, `Nobody bids on ${BOARD[a.pos].name}.`);
    g.lastAuction = { pos: a.pos, winner: -1, price: 0 };
  }
}
export function auctionDone(g) { return !g.auction; }
// when the human is the leader and the AIs have all dropped out
export function auctionHumanWon(g) {
  const a = g.auction;
  if (!a || a.leader !== 0) return false;
  const live = alive(g).filter((j) => g.players[j].ai && !a.passed.includes(j));
  if (!live.length) { closeAuction(g); return true; }
  return false;
}

// ---------- End of turn / game ----------
export function canEndTurn(g) {
  return g.phase === 'act' && !g.pending && !g.auction && cur(g).cash >= 0;
}
export function endTurn(g) {
  if (g.over) return;
  g.pending = null; g.dice = null;
  const n = g.players.length;
  for (let k = 0; k < n * 2; k++) {
    g.turn = (g.turn + 1) % n;
    if (g.turn === 0 || (g.players[0].out && g.turn === alive(g)[0])) {
      // a new round starts when play returns to the first seat still in
    }
    if (g.turn === firstSeat(g)) {
      g.round++;
      if (checkEnd(g)) return;
      if ((g.round - 1) % ERA_ROUNDS === 0) { g.newEra = eraOf(g); log(g, `A new era dawns: all rents are now +${Math.round(ERA_STEP * eraOf(g) * 100)}%.`); }
    }
    const p = cur(g);
    if (p.out) continue;
    if (p.skip) { p.skip = false; log(g, `${p.name} waits out the Ion Storm.`); continue; }
    break;
  }
  g.phase = 'roll';
}
function firstSeat(g) { return g.players.findIndex((p) => !p.out); }
export function checkEnd(g) {
  if (g.over) return true;
  const live = alive(g);
  let winner = -1, why = '';
  if (live.length <= 1) { winner = live[0] ?? -1; why = 'last baron standing'; }
  else if (g.players[0].out && !g.players[0].ai) { winner = live.sort((a, b) => netWorth(g, b) - netWorth(g, a))[0]; why = 'you were bankrupted'; }
  else {
    const rich = live.slice().sort((a, b) => netWorth(g, b) - netWorth(g, a));
    if (netWorth(g, rich[0]) >= g.target) { winner = rich[0]; why = `reached ${g.target.toLocaleString()} net worth`; }
    else if (g.round > g.maxRounds) { winner = rich[0]; why = `richest after ${g.maxRounds} rounds`; }
  }
  if (winner < 0 && live.length > 1) return false;
  g.over = true; g.winner = winner; g.whyOver = why; g.phase = 'over';
  log(g, winner >= 0 ? `${g.players[winner].name} wins: ${why}!` : 'The game ends.');
  return true;
}
// after any wealth change the target can be reached mid-turn
export function checkTarget(g) {
  if (g.over || g.mode !== 'quick') return false;
  return alive(g).some((j) => netWorth(g, j) >= g.target) && checkEnd(g);
}

// ---------- Trades ----------
// offer: { from, to, give: [spaces from 'from'], take: [spaces from 'to'], cash: credits from 'from' to 'to' (negative = the other way) }
export function tradeValid(g, o) {
  if (o.from === o.to) return false;
  if (!o.give.every((i) => g.owner[i] === o.from && g.level[i] === 0 && noLevelsInSys(g, i))) return false;
  if (!o.take.every((i) => g.owner[i] === o.to && g.level[i] === 0 && noLevelsInSys(g, i))) return false;
  if (!o.give.length && !o.take.length) return false;
  if (o.cash > 0 && g.players[o.from].cash < o.cash) return false;
  if (o.cash < 0 && g.players[o.to].cash < -o.cash) return false;
  return true;
}
const noLevelsInSys = (g, i) => BOARD[i].type !== 'planet' || SYS_SPACES[BOARD[i].sys].every((j) => g.level[j] === 0);
// how much holding a set of spaces is worth to pid (counts completed systems)
function holdingValue(g, pid, owners) {
  let v = 0;
  for (const s of SYSTEMS) {
    const sp = SYS_SPACES[s.id];
    const mine = sp.filter((i) => owners[i] === pid).length;
    let sv = sp.filter((i) => owners[i] === pid).reduce((a, i) => a + BOARD[i].price, 0);
    if (mine === sp.length) sv += sp.reduce((a, i) => a + BOARD[i].price, 0) * 1.6 + s.build * 4;
    else if (mine === sp.length - 1 && !sp.some((i) => owners[i] >= 0 && owners[i] !== pid)) sv *= 1.25;
    v += sv;
  }
  const relays = RELAYS.filter((i) => owners[i] === pid).length;
  v += relays * 200 * (1 + 0.2 * relays);
  return v;
}
// how much worse off pid is when a rival gets those spaces (mostly: completed sets)
const THREAT = 0.6;
function rivalThreat(g, pid, owners) {
  let t = 0;
  for (const j of alive(g)) {
    if (j === pid) continue;
    for (const s of SYSTEMS) {
      const sp = SYS_SPACES[s.id];
      if (sp.every((i) => owners[i] === j)) t += (sp.reduce((a, i) => a + BOARD[i].price, 0) * 1.3 + s.build * 3) * THREAT;
    }
  }
  return t;
}
// the value of an offer to the receiving AI ('to'), in credits
export function tradeGainFor(g, o, pid) {
  const before = g.owner.slice();
  const after = g.owner.slice();
  for (const i of o.give) after[i] = o.to;
  for (const i of o.take) after[i] = o.from;
  const cash = pid === o.to ? o.cash : -o.cash;
  return holdingValue(g, pid, after) - holdingValue(g, pid, before) + cash - (rivalThreat(g, pid, after) - rivalThreat(g, pid, before));
}
// does the AI ('to') accept? returns { accept, need } where need is extra cash that would make it accept
export function evaluateTrade(g, o) {
  if (!tradeValid(g, o)) return { accept: false, need: null, reason: 'That trade isn’t possible right now.' };
  const p = g.players[o.to];
  const per = PERSONAS[p.persona] || PERSONAS.trader;
  const gainV = tradeGainFor(g, o, o.to);
  const margin = 40 + (g.difficulty === 'hard' ? 80 : g.difficulty === 'easy' ? -20 : 30) - per.trade * 30;
  if (gainV >= margin) return { accept: true };
  const need = Math.ceil((margin - gainV) / 10) * 10;
  const affordable = o.cash + need <= g.players[o.from].cash;
  return { accept: false, need: affordable ? need : null, reason: affordable ? `${p.name} wants ${need} more credits.` : `${p.name} isn’t interested.` };
}
export function doTrade(g, o) {
  if (!tradeValid(g, o)) return false;
  for (const i of o.give) g.owner[i] = o.to;
  for (const i of o.take) g.owner[i] = o.from;
  if (o.cash > 0) pay(g, o.from, o.to, o.cash);
  else if (o.cash < 0) pay(g, o.to, o.from, -o.cash);
  const names = (l) => l.map((i) => BOARD[i].name).join(', ');
  const parts = [];
  if (o.give.length) parts.push(names(o.give));
  if (o.cash > 0) parts.push(`${o.cash} credits`);
  const back = [];
  if (o.take.length) back.push(names(o.take));
  if (o.cash < 0) back.push(`${-o.cash} credits`);
  log(g, `Trade: ${g.players[o.from].name} gives ${parts.join(' + ') || 'nothing'} to ${g.players[o.to].name} for ${back.join(' + ') || 'nothing'}.`);
  g.lastTrade[o.from + '-' + o.to] = g.round;
  return true;
}

// ---------- AI ----------
function spaceScore(g, pid, i) {
  const p = g.players[pid], b = BOARD[i];
  if (isProperty(i)) {
    const o = g.owner[i];
    if (o < 0) return p.cash >= b.price ? aiValue(g, pid, i) / 3 + 20 : 0;
    if (o === pid) return 5;
    return -rentFor(g, i) * (p.shield ? 0 : 1);
  }
  switch (b.type) {
    case 'tax': return -b.amount;
    case 'storm': return -40;
    case 'signal': return 10;
    case 'anomaly': return 15;
    case 'salvage': return 85;
    case 'lane': return 20;
    default: return 0;
  }
}
export function aiChoosePair(g) {
  const pid = g.turn, opts = pairOptions(g);
  if (g.difficulty === 'easy' && rnd(g) < 0.4) return opts[Math.floor(rnd(g) * opts.length)];
  let best = opts[0], bs = -Infinity;
  for (const o of opts) {
    let s = spaceScore(g, pid, o.target);
    if (cur(g).pos + o.steps >= N) s += GATE_PAY * 0.5;
    if (s > bs) { bs = s; best = o; }
  }
  return best;
}
export function aiWantsBuy(g, pid, i) {
  const p = g.players[pid], per = PERSONAS[p.persona];
  if (p.cash < BOARD[i].price) return false;
  const v = aiValue(g, pid, i);
  const left = p.cash - BOARD[i].price;
  if (v >= BOARD[i].price * 1.5) return true; // completes or blocks a set
  return left >= per.reserve * (g.round < 3 ? 0.3 : 1) && v >= BOARD[i].price * 0.8;
}
export function aiStorm(g) { const p = cur(g); return p.cash > PERSONAS[p.persona].reserve + STORM_FEE; }
export function aiAnomaly(g) {
  const p = cur(g), per = PERSONAS[p.persona], c = ANOMALIES[g.pending.card];
  switch (c.id) {
    case 'derelict': return rnd(g) < per.risk + 0.2 && p.cash > 150;
    case 'artifact': return p.cash < 300;
    case 'mercs': return p.cash > per.reserve + 300 && rnd(g) < per.risk;
    case 'wormhole': return rnd(g) < per.risk * 0.6;
    case 'spice': return p.cash > per.reserve + 200 && rnd(g) < per.risk;
    case 'refugees': return p.cash > per.reserve + 120;
  }
  return false;
}
export function aiLane(g) {
  const pid = g.turn, p = cur(g);
  if (p.cash < LANE_FEE + 100) return null;
  let best = null, bs = 60;
  for (let i = 0; i < N; i++) {
    if (!isProperty(i) || g.owner[i] >= 0 || p.cash < BOARD[i].price + LANE_FEE) continue;
    const s = aiValue(g, pid, i);
    if (s > bs) { bs = s; best = i; }
  }
  return best;
}
// build, unmothball and pay debts at the end of an AI turn; returns list of spaces built on
export function aiManage(g, pid) {
  const p = g.players[pid], per = PERSONAS[p.persona];
  const built = [];
  if (p.cash < 0) autoRaise(g, pid);
  // bring mothballed complete systems back first
  for (const i of propsOf(g, pid)) {
    if (g.mothballed[i] && p.cash - unmothballCost(i) > per.reserve && (BOARD[i].type === 'relay' || ownsSet(g, pid, BOARD[i].sys))) unmothball(g, pid, i);
  }
  const reserve = per.reserve * (g.difficulty === 'easy' ? 1.3 : 1);
  // annex the last planet of a system when it's affordable
  for (let i = 0; i < N; i++) {
    if (canAnnex(g, pid, i) && p.cash - annexPrice(i) >= reserve + SYS[BOARD[i].sys].build * 2) { annex(g, pid, i); built.push(-1 - i); }
  }
  let guard = 40;
  while (guard--) {
    const opts = propsOf(g, pid).filter((i) => canBuild(g, pid, i) && p.cash - buildCost(i) >= reserve)
      .sort((a, b) => (planetRent(b, g.level[b] + 1, true) - planetRent(b, g.level[b], true)) / buildCost(b) - (planetRent(a, g.level[a] + 1, true) - planetRent(a, g.level[a], true)) / buildCost(a));
    if (!opts.length) break;
    if (rnd(g) > per.build && built.length) break;
    buildLevel(g, pid, opts[0]);
    built.push(opts[0]);
  }
  return built;
}
// an AI looks for a trade; returns an offer (to a human it is proposed, to an AI it is done if accepted)
export function aiFindTrade(g, pid) {
  const p = g.players[pid];
  const per = PERSONAS[p.persona] || PERSONAS.trader;
  if (rnd(g) > per.trade + 0.25) return null;
  const nearSets = (who) => SYSTEMS.map((s) => s.id).filter((sys) => {
    const sp = SYS_SPACES[sys];
    return sp.filter((i) => g.owner[i] === who).length === sp.length - 1 && sp.every((i) => g.level[i] === 0);
  });
  const missingIn = (who, sys) => SYS_SPACES[sys].find((i) => g.owner[i] !== who);
  const offers = [];
  for (const sys of nearSets(pid)) {
    const i = missingIn(pid, sys), o = g.owner[i];
    if (o < 0 || o === pid || g.players[o].out || g.mothballed[i]) continue;
    if ((g.lastTrade[pid + '-' + o] || -9) > g.round - 3) continue;
    // 1) a swap where both sides complete a system
    for (const sys2 of nearSets(o)) {
      const j = missingIn(o, sys2);
      if (g.owner[j] !== pid || g.mothballed[j]) continue;
      const cash = Math.max(0, Math.round((BOARD[i].price - BOARD[j].price) / 10) * 10);
      offers.push({ from: pid, to: o, give: [j], take: [i], cash: Math.min(cash, Math.max(0, p.cash - 50)) });
    }
    // 2) buy it outright, paying a share of what completing the system is worth
    const worth = tradeGainFor(g, { from: pid, to: o, give: [], take: [i], cash: 0 }, pid);
    const budget = p.cash - per.reserve * 0.6;
    // to an AI, raise the offer step by step; a human gets one fair pitch
    const shares = g.players[o].ai ? [0.3, 0.45, 0.6, 0.75] : [0.4 + 0.2 * rnd(g)];
    for (const sh of shares) {
      const cash = Math.round(Math.min(budget, BOARD[i].price + Math.max(0, worth - BOARD[i].price) * sh) / 10) * 10;
      if (cash >= BOARD[i].price) offers.push({ from: pid, to: o, give: [], take: [i], cash });
    }
  }
  for (const offer of offers) {
    if (!tradeValid(g, offer)) continue;
    if (tradeGainFor(g, offer, pid) < 0) continue; // never make a deal that's bad for us
    // AIs only pitch deals the other side might take (humans see every pitch)
    if (g.players[offer.to].ai && !evaluateTrade(g, offer).accept) continue;
    return offer;
  }
  return null;
}
// a full AI turn with no animation (for simulation and fast-forward)
export function aiTurnInstant(g) {
  const pid = g.turn;
  if (g.phase === 'roll') roll(g);
  if (g.phase === 'choose') choose(g, aiChoosePair(g).steps);
  aiResolvePending(g);
  if (!g.over && !g.players[pid].out) {
    aiManage(g, pid);
    const offer = aiFindTrade(g, pid);
    if (offer && g.players[offer.to].ai && evaluateTrade(g, offer).accept) doTrade(g, offer);
  }
  checkTarget(g);
  if (!g.over) endTurn(g);
}
export function aiResolvePending(g) {
  let guard = 10;
  while (g.pending && guard-- && !g.over) {
    const pd = g.pending, pid = g.turn;
    if (pd.type === 'buy') { decideBuy(g, aiWantsBuy(g, pid, pd.pos)); if (g.auction) finishAiAuction(g); }
    else if (pd.type === 'storm') decideStorm(g, aiStorm(g));
    else if (pd.type === 'lane') decideLane(g, aiLane(g));
    else if (pd.type === 'anomaly') decideAnomaly(g, aiAnomaly(g));
  }
}
// for the human's auctions the AIs play the remaining part
export { finishAiAuction };
