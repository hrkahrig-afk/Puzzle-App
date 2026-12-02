// Deepdelve: Deeds of the Hold (the player's achievements), heroes' titles, and the
// backfill of the hold's Great Moments. Honor only: nothing here changes the economy.
import * as D from './delve-engine.js';

const L = (meta, k) => (meta.life && meta.life[k]) || 0;
const sum = (a) => a.reduce((x, y) => x + y, 0);
const heroDeeds = (meta, k) => sum(meta.dwarves.map((d) => (d.deeds && d.deeds[k]) || 0).concat((meta.fallen || []).map((f) => (f.deeds && f.deeds[k]) || 0)));
export const MEDALS = ['Copper', 'Silver', 'Gold'];
export const MEDAL_ICON = ['🥉', '🥈', '🥇'];

// tiers: what earns each medal; metric reads the records (lifetime where the game keeps them)
export const DEEDS = [
  // Delving
  { id: 'deep', g: 'Delving', name: 'Into the Deep', tiers: [3, 6, 9], what: (n) => `Reach layer ${n}`, m: (meta) => meta.stats.deepest || meta.depth },
  { id: 'digs', g: 'Delving', name: 'Breaking Ground', tiers: [5, 20, 50], what: (n) => `Break into ${n} new layers, across all your holds`, m: (meta) => Math.max(L(meta, 'layers'), (meta.stats.deepest || 1) - 1) },
  { id: 'veins', g: 'Delving', name: 'Vein Seeker', tiers: [10, 100, 500], what: (n) => `Strike ${n} rich veins`, m: (meta) => meta.stats.veins || 0 },
  { id: 'gold', g: 'Delving', name: 'Gold in the Coffers', tiers: [1e5, 1e7, 1e9], what: (n) => `Earn ${D.fmtShort(n)} gold in all`, m: (meta) => meta.stats.goldEarned || 0 },
  { id: 'holds', g: 'Delving', name: 'Mother of Holds', tiers: [2, 4, 8], what: (n) => `Found ${n} holds`, m: (meta) => meta.holdNo || 1 },
  // The Gate
  { id: 'raids', g: 'The Gate', name: 'Hold the Gate', tiers: [10, 100, 1000], what: (n) => `Drive off ${n} raids`, m: (meta) => Math.max(L(meta, 'raids'), meta.stats.raidsWon || 0) },
  { id: 'great', g: 'The Gate', name: 'Breaker of Hosts', tiers: [1, 10, 50], what: (n) => `Drive off ${n} great host${n > 1 ? 's' : ''}`, m: (meta) => Math.max(L(meta, 'great'), Math.ceil(heroDeeds(meta, 'great') / 3)) },
  { id: 'captives', g: 'The Gate', name: 'Chains and Cells', tiers: [5, 50, 250], what: (n) => `Take ${n} raiders captive`, m: (meta) => L(meta, 'captives') },
  { id: 'interro', g: 'The Gate', name: 'Every Secret Told', tiers: [5, 50, 200], what: (n) => `Draw out ${n} secrets from captives`, m: (meta) => Math.max(L(meta, 'interro'), heroDeeds(meta, 'interro')) },
  // The Clan
  { id: 'pop', g: 'The Clan', name: 'A Teeming Hold', tiers: [50, 200, 1000], what: (n) => `House ${n} dwarves at once`, m: (meta) => Math.max(meta.stats.peakPop || 0, D.population(meta)) },
  { id: 'heroes', g: 'The Clan', name: 'A Gathering of Heroes', tiers: [5, 12, 25], what: (n) => `Have ${n} heroes at once`, m: (meta) => meta.dwarves.length },
  { id: 'level', g: 'The Clan', name: 'Seasoned', tiers: [10, 20, 30], what: (n) => `Raise a hero to level ${n}`, m: (meta) => Math.max(0, ...meta.dwarves.map(D.dwarfLevel), ...(meta.fallen || []).map((f) => f.level || 0)) },
  { id: 'service', g: 'The Clan', name: 'Long Service', tiers: [100, 365, 730], what: (n) => `A hero serves ${n} years`, m: (meta) => Math.floor(Math.max(0, ...meta.dwarves.map(D.servedDays))) },
  { id: 'kin', g: 'The Clan', name: 'Families of the Hold', tiers: [3, 15, 50], what: (n) => `${n} of your heroes’ kin come of age`, m: (meta) => L(meta, 'kin') },
  { id: 'heirs', g: 'The Clan', name: 'The Line Endures', tiers: [1, 10, 30], what: (n) => `${n} heir${n > 1 ? 's' : ''} step up for the fallen`, m: (meta) => L(meta, 'heirs') },
  { id: 'gen', g: 'The Clan', name: 'An Old Family', tiers: [2, 3, 4], what: (n) => `A family line reaches its ${['', '', 'second', 'third', 'fourth'][n]} generation`, m: (meta) => Math.max(1, ...meta.dwarves.map((d) => (d.lineage && d.lineage.gen) || 1)) },
  // Craft and Trade
  { id: 'mw', g: 'Craft and Trade', name: 'Masterworks', tiers: [1, 25, 250], what: (n) => `Craft ${n} masterwork${n > 1 ? 's' : ''}`, m: (meta) => meta.stats.masterworks || 0 },
  { id: 'arts', g: 'Craft and Trade', name: 'Legendary Works', tiers: [1, 5, 15], what: (n) => `Forge ${n} legendary artifact${n > 1 ? 's' : ''}`, m: (meta) => Math.max(L(meta, 'artifacts'), (meta.artifacts || []).length) },
  { id: 'trades', g: 'Craft and Trade', name: 'Open Roads', tiers: [10, 100, 500], what: (n) => `Trade with ${n} caravans`, m: (meta) => meta.stats.trades || 0 },
  { id: 'trinkets', g: 'Craft and Trade', name: 'Charms and Tools', tiers: [3, 15, 50], what: (n) => `Have ${n} trinkets made`, m: (meta) => L(meta, 'trinkets') },
  // Lore
  { id: 'books', g: 'Lore', name: 'A Library of Note', tiers: [25, 250, 2500], what: (n) => `Write ${n} books`, m: (meta) => Math.floor(sum(meta.books || [])) },
  { id: 'runes', g: 'Lore', name: 'Rune-Lore', tiers: [5, 25, 75], what: (n) => `Learn ${n} levels of runes`, m: (meta) => sum(Object.values(meta.runes || {})) },
  { id: 'relics', g: 'Lore', name: 'Relic Hunter', tiers: [3, 10, 25], what: (n) => `Find ${n} relics`, m: (meta) => (meta.relics || []).length },
  // The Deep's Horrors
  { id: 'named', g: 'The Deep’s Horrors', name: 'Things Below', tiers: [1, 3, 6], what: (n) => `Name ${n} horror${n > 1 ? 's' : ''} of the deep`, m: (meta) => (meta.horrors || []).length },
  { id: 'repel', g: 'The Deep’s Horrors', name: 'Stand Against the Dark', tiers: [1, 10, 30], what: (n) => `Drive off a horror ${n} time${n > 1 ? 's' : ''}`, m: (meta) => Math.max(L(meta, 'repelled'), sum((meta.horrors || []).map((h) => h.repelled || 0))) },
  { id: 'banish', g: 'The Deep’s Horrors', name: 'Banisher', tiers: [1, 3, 6], what: (n) => `Banish ${n} horror${n > 1 ? 's' : ''} forever`, m: (meta) => (meta.horrors || []).filter((h) => h.banished).length },
  // The Road
  { id: 'exped', g: 'The Road', name: 'Wayfarers', tiers: [5, 30, 100], what: (n) => `Send out ${n} expeditions`, m: (meta) => Math.max(L(meta, 'exped'), (meta.exped && meta.exped.sent) || 0) },
  { id: 'triumph', g: 'The Road', name: 'Songs of the Road', tiers: [3, 20, 75], what: (n) => `${n} expeditions come home in triumph`, m: (meta) => L(meta, 'triumphs') },
  { id: 'ravens', g: 'The Road', name: 'Word by Raven', tiers: [1, 5, 15], what: (n) => `A raven calls a party home ${n} time${n > 1 ? 's' : ''}`, m: (meta) => L(meta, 'recalled') },
  // Matters of the Hold
  { id: 'decided', g: 'Matters of the Hold', name: 'Hall of Judgement', tiers: [10, 100, 500], what: (n) => `Decide ${n} matters for the hold`, m: (meta) => Math.max(L(meta, 'decided'), (meta.tales && meta.tales.answered) || 0) },
  { id: 'chains', g: 'Matters of the Hold', name: 'Seen Through', tiers: [1, 5, 15], what: (n) => `Follow ${n} stor${n > 1 ? 'ies' : 'y'} to the next chapter`, m: (meta) => L(meta, 'chains') },
  // Remembrance
  { id: 'fallen', g: 'Remembrance', name: 'The Deep Demands Its Due', tiers: [1, 10, 50], what: (n) => `Lay ${n} hero${n > 1 ? 'es' : ''} to rest`, m: (meta) => (meta.fallen || []).length },
  { id: 'song', g: 'Remembrance', name: 'Remembered in Song', tiers: [35, 140, 300], what: (n) => `A fallen hero’s renown reaches ${n} (${D.renownTitle(n).toLowerCase()})`, m: (meta) => Math.max(0, ...(meta.fallen || []).map((f) => Math.round(f.renown || 0))) },
  // hidden until earned
  { id: 'intime', g: 'Hidden', hidden: true, name: 'Just in Time', tiers: [1], what: () => 'A raven reaches a doomed party and brings them home', m: (meta) => L(meta, 'saved') },
  { id: 'perfect', g: 'Hidden', hidden: true, name: 'A Perfect Thing', tiers: [1], what: () => 'The artisans make a masterwork trinket', m: (meta) => L(meta, 'mwTrinket') },
  { id: 'gone', g: 'Hidden', hidden: true, name: 'Gone into the Dark', tiers: [1], what: () => 'A party never comes home', m: (meta) => L(meta, 'lostParties') },
  { id: 'quiet', g: 'Hidden', hidden: true, name: 'The Deep Is Quiet', tiers: [1], what: () => 'Every horror the clan has named is banished (at least three)', m: (meta) => { const hz = meta.horrors || []; return hz.length >= 3 && hz.every((h) => h.banished) ? 1 : 0; } },
];
export const DEED = Object.fromEntries(DEEDS.map((x) => [x.id, x]));
export const GROUPS = [...new Set(DEEDS.map((x) => x.g))];
const tierHonor = (x, k) => (x.hidden ? 3 : k + 1); // copper 1, silver 2, gold 3; hidden 3
export const HOLD_TITLES = [[0, 'A hold of no account'], [10, 'A hold of some note'], [30, 'A hold spoken of in the markets'], [60, 'A famed hold'], [100, 'A hold of legend'], [150, 'A name sung in every hall']];
export const honorOf = (meta) => (meta.honor ? meta.honor.n : 0);
export function holdTitle(meta) { let t = HOLD_TITLES[0][1]; for (const [n, s] of HOLD_TITLES) if (honorOf(meta) >= n) t = s; return t; }
export const maxHonor = () => sum(DEEDS.map((x) => sum(x.tiers.map((_, k) => tierHonor(x, k)))));
export function deedView(meta, x) {
  const got = (meta.honor && meta.honor.got[x.id]) || 0;
  const v = x.m(meta), next = x.tiers[got];
  const prev = got ? x.tiers[got - 1] : 0;
  return { id: x.id, name: x.name, g: x.g, hidden: x.hidden && !got, got, max: x.tiers.length, value: v, next, what: next != null ? x.what(next) : x.what(x.tiers[x.tiers.length - 1]), pct: next != null ? Math.max(0, Math.min(1, v / next)) : 1, at: meta.honor && meta.honor.at[x.id] };
}

// ----- heroes' titles: earned by their own deeds -----
const dd = (d, k) => (d.deeds && d.deeds[k]) || 0;
const capF = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const TITLES = [
  { id: 'steady', rank: 1, name: 'the Steady', why: 'Served 30 years', t: (d) => D.servedDays(d) >= 30 },
  { id: 'thrice', rank: 2, name: 'Thrice-Wounded', why: 'Bore three wounds', t: (d) => dd(d, 'wounds') >= 3 },
  { id: 'gatewarden', rank: 2, name: 'Gatewarden', why: 'Drove off 20 raids', t: (d) => dd(d, 'raids') >= 20 },
  { id: 'wayfarer', rank: 2, name: 'Wayfarer', why: 'Came home from 3 expeditions', t: (d) => dd(d, 'exped') >= 3 },
  { id: 'deepdelver', rank: 3, name: 'Deepdelver', why: 'Broke into 3 new layers', t: (d) => dd(d, 'layers') >= 3 },
  { id: 'teller', rank: 3, name: 'Teller of Tales', why: 'Has 5 tales to tell', t: (d) => dd(d, 'tales') >= 5 },
  { id: 'truth', rank: 3, name: 'Truth-Drawer', why: 'Drew out 10 secrets', t: (d) => dd(d, 'interro') >= 10 },
  { id: 'smith', rank: 3, name: 'Master-Smith', why: 'Crafted 5 masterworks', t: (d) => dd(d, 'mw') >= 5 },
  { id: 'lore', rank: 3, name: 'Lorekeeper', why: 'Wrote 20 books, or a masterwork one', t: (d) => dd(d, 'books') >= 20 || dd(d, 'lbooks') >= 1 },
  { id: 'master', rank: 3, name: (d, meta) => { const r = Object.entries(dd(d, 'ledRoles') || {}).sort((a, b) => b[1] - a[1])[0]; return r && meta.companies[r[0]] ? `Master of the ${D.companyName(meta, r[0])}` : 'Company-Master'; }, why: 'Led a company for 30 days', t: (d) => dd(d, 'led') >= 30 },
  { id: 'oldline', rank: 3, name: 'of the Old Line', why: 'Third generation of a family', t: (d) => d.lineage && d.lineage.gen >= 3 },
  { id: 'hostbreaker', rank: 4, name: 'Hostbreaker', why: 'Stood against 3 great hosts', t: (d) => dd(d, 'great') >= 3 },
  { id: 'unbroken', rank: 4, name: 'the Unbroken', why: 'Bore eight wounds and kept going', t: (d) => dd(d, 'wounds') >= 8 },
  { id: 'farstrider', rank: 4, name: 'Far-Strider', why: 'Came home from 10 expeditions', t: (d) => dd(d, 'exped') >= 10 },
  { id: 'darkfacer', rank: 4, name: 'Darkfacer', why: 'Faced a horror of the deep and lived', t: (d) => dd(d, 'horrors') >= 1 },
  { id: 'elder', rank: 4, name: 'Elder of the Hold', why: 'Served 365 years', t: (d) => D.servedDays(d) >= 365 },
  { id: 'shield', rank: 5, name: 'Shield of the Hold', why: 'Drove off 100 raids', t: (d) => dd(d, 'raids') >= 100 },
  { id: 'delver', rank: 5, name: 'Delver of the Deep', why: 'Broke into 6 new layers', t: (d) => dd(d, 'layers') >= 6 },
  { id: 'paragon', rank: 5, name: 'Paragon', why: 'Reached level 20', t: (d) => D.dwarfLevel(d) >= 20 },
  { id: 'maker', rank: 6, name: (d) => `Maker of ${(d.deeds.artNames || ['a legend'])[0]}`, why: 'Forged a legendary artifact', t: (d) => dd(d, 'arts') >= 1 },
  { id: 'legend', rank: 7, name: 'Legend of the Deep', why: 'Reached level 30', t: (d) => D.dwarfLevel(d) >= 30 },
  { id: 'bane', rank: 7, name: (d) => `Bane of ${capF((d.deeds.banishedNames || ['the Dark'])[0])}`, why: 'Banished a horror forever', t: (d) => dd(d, 'banished') >= 1 },
];
export const TITLE = Object.fromEntries(TITLES.map((x) => [x.id, x]));
export const titleName = (meta, d, id) => { const T0 = TITLE[id]; return T0 ? (typeof T0.name === 'function' ? T0.name(d, meta) : T0.name) : ''; };
// a hero's titles, best first
export function heroTitles(meta, d) { return (d.titles || []).filter((id) => TITLE[id]).sort((a, b) => TITLE[b].rank - TITLE[a].rank).map((id) => ({ id, name: titleName(meta, d, id), why: TITLE[id].why })); }

// ----- the old records become great moments (once, for holds from before the chronicle) -----
function backfill(meta) {
  const ms = meta.moments || (meta.moments = []);
  const have = new Set(ms.map((m) => `${m.hold}:${m.icon}:${m.text}`));
  const add = (t, hold, icon, text) => { const k = `${hold}:${icon}:${text}`; if (!have.has(k) && t) { ms.push({ t, hold, icon, text }); have.add(k); } };
  for (const r of Object.values(meta.holds || {})) add(r.founded, r.no, '🏔', `${r.founderName || 'The clan'} founded ${r.name}${D.MOUNTAIN[r.mountain] ? ` beneath ${D.MOUNTAIN[r.mountain].name}` : ''}${r.from ? `, sent out from ${r.from}` : ''}.`);
  const firsts = new Set();
  for (const f of (meta.fallen || []).slice().sort((a, b) => a.died - b.died)) {
    const first = !firsts.has(f.hold); firsts.add(f.hold);
    if (first || f.level >= 10 || f.founder || (f.renown || 0) >= 70) add(f.died, f.hold, '🕯', `${f.name} ${f.horror ? `was taken by ${f.horror.name}` : D.fellText(f.cause)}${first ? ': the first of their hold to fall' : ''}.`);
  }
  for (const a of meta.artifacts || []) add(a.at, a.hold, '✨', `${a.maker} forged ${a.name}, a legendary ${a.item.toLowerCase()}.`);
  for (const h of meta.horrors || []) { add(h.first, h.hold, '👁', `A thing came up from ${D.layer(h.layer).name}: ${h.form}. The clan named it ${h.name}.`); if (h.banished) add(h.banished.at, h.banished.hold, '🔥', `${h.banished.by} banished ${h.name} into the deep forever.`); }
  ms.sort((a, b) => a.t - b.t);
}

// check deeds and titles; returns what was newly earned (nothing is announced on the very first check)
export function honorTick(meta, force = false) {
  const out = { deeds: [], titles: [], first: false };
  const t = D.now();
  if (!meta.honor) { meta.honor = { got: {}, at: {}, n: 0, checked: 0 }; out.first = true; backfill(meta); }
  const H = meta.honor;
  if (!force && t - (H.checked || 0) < 15000) return out;
  H.checked = t;
  for (const x of DEEDS) {
    const v = x.m(meta);
    let k = H.got[x.id] || 0;
    while (k < x.tiers.length && v >= x.tiers[k]) {
      H.n += tierHonor(x, k); k++;
      H.got[x.id] = k; H.at[x.id] = t;
      const medal = x.hidden ? 'a hidden deed' : `${MEDALS[k - 1]}`;
      if (!out.first) {
        out.deeds.push({ id: x.id, name: x.name, medal: x.hidden ? null : k - 1, hidden: !!x.hidden });
        D.addLedger(meta, `Deed of the Hold: ${x.name}${x.hidden ? '' : ` (${medal})`}. ${x.what(x.tiers[k - 1])}.`);
        if (x.hidden || k === x.tiers.length) D.moment(meta, '🏅', `A deed for the ages: ${x.name}${x.hidden ? '' : ' (Gold)'}.`);
      }
    }
  }
  for (const d of meta.dwarves) {
    const had = new Set(d.titles || []);
    const now0 = TITLES.filter((T0) => { try { return T0.t(d, meta); } catch { return false; } }).map((T0) => T0.id);
    const fresh = now0.filter((id) => !had.has(id));
    if (fresh.length || (d.titles || []).length !== now0.length) d.titles = [...new Set([...(d.titles || []), ...now0])];
    const best = heroTitles(meta, d)[0];
    d.title = best ? best.name : null;
    if (out.first || !fresh.length) continue;
    for (const id of fresh) {
      const nm = titleName(meta, d, id);
      out.titles.push({ name: d.name, title: nm });
      D.addLedger(meta, `${d.name} is now called ${nm}: ${TITLE[id].why.charAt(0).toLowerCase() + TITLE[id].why.slice(1)}.`);
      if (TITLE[id].rank >= 4) D.moment(meta, '🎖', `${d.name} earned the name ${nm}.`);
    }
  }
  if (out.first) out.got = { deeds: Object.keys(H.got).length, honor: H.n };
  return out;
}
