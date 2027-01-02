// The automatic test: every file can be read, nothing is missing for offline play, and a new hold in Deepdelve
// runs for a month without odd numbers. One line when all is well. Usage: node tools/check.mjs
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import * as D from '../js/delve-engine.js';
import { GEN } from '../js/delve-tales.js';
import { REALMS } from '../js/delve-tales.js';
import { HAND_EVENTS } from '../js/delve-tales-hand.js';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), at = (f) => path.join(ROOT, f), read = (f) => fs.readFileSync(at(f), 'utf8');
const bad = []; let n = 0;
const ok = (c, t) => { n++; if (!c) bad.push(t); };

// ----- files -----
const js = fs.readdirSync(at('js'), { recursive: true }).map((f) => 'js/' + String(f).replace(/\\/g, '/')).filter((f) => f.endsWith('.js'));
const sw = read('sw.js'), assets = [...sw.match(/const ASSETS = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
for (const f of js) {
  const r = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: read(f), encoding: 'utf8' });
  ok(r.status === 0, `${f} cannot be read: ${(r.stderr || '').split('\n').find((l) => l.includes('Error')) || 'unknown'}`);
  ok(assets.includes(f), `${f} is missing from the offline list in sw.js`);
  for (const m of read(f).matchAll(/(?:^|[\s;])(?:import|export)\s[^'"`;]*?from\s*'(\.[^']+)'/g)) ok(fs.existsSync(path.join(path.dirname(at(f)), m[1])), `${f} uses ${m[1]}, which does not exist`);
}
for (const a of assets) ok(a === './' || fs.existsSync(at(a)), `sw.js lists ${a}, which does not exist`);
for (const f of ['manifest.webmanifest', 'js/data/clues.json']) { try { JSON.parse(read(f)); ok(true); } catch (e) { ok(false, `${f}: ${e.message}`); } }
ok(/const APP_VERSION = '\d{4}\.\d{2}\.\d{2}-\d+';/.test(read('js/app.js')), 'the version in js/app.js is not written as 2026.12.30-4');
ok(/const VERSION = 'v\d+';/.test(sw), 'the version in sw.js is not written as v101');

// ----- README -----
const readme = read('README.md'), offered = [...read('js/app.js').match(/const GAMES = \{([\s\S]*?)\n\};/)[1].matchAll(/name: '([^']+)'/g)].map((m) => m[1]);
const listed = [...readme.matchAll(/^- \*\*([^*]+)\*\*/gm)].map((m) => m[1]);
ok(offered.length && [...listed].sort().join() === [...offered].sort().join(), `README.md lists ${listed.join(', ')} but the app offers ${offered.join(', ')}`);
for (const m of readme.matchAll(/`([\w./-]+(?:\/|\.(?:js|mjs|py|css|html|json|webmanifest)))`/g)) ok(fs.existsSync(at(m[1])), `README.md names ${m[1]}, which does not exist`);

ok(/^node tools\/check\.mjs\r?$/m.test(readme), 'README.md does not give the command for the automatic test');
ok(/^## Try it on a computer\r?$/m.test(readme), 'README.md does not have the heading "Try it on a computer"');

// ----- Deepdelve -----
const odd = (o, where = 'hold', seen = new Set()) => {
  if (typeof o === 'number') return Number.isNaN(o) ? where : null;
  if (!o || typeof o !== 'object' || seen.has(o)) return null;
  seen.add(o);
  for (const k in o) { const r = odd(o[k], `${where}.${k}`, seen); if (r) return r; }
  return null;
};
for (const first of [7, 23]) {
  let seed = first, t = 8 * 3600e3; const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  D.setClock(() => t);
  let m = D.newMeta(rand, { name: 'Test Founder', gender: 'm', look: 'iron', skill: 'miner' }); m.tut = null;
  let earned = 0;
  for (let day = 1; day <= 30; day++) {
    for (let k = 0; k < 2; k++) { t += 12 * 3600e3; D.away(m, 12 * 3600, rand); D.tick(m, 1, rand); }
    const r = D.rates(m);
    ok([r.gold, ...r.bars, ...r.stone].every((v) => Number.isFinite(v) && v >= 0), `game ${first} day ${day}: odd income`);
    ok(!odd(m), `game ${first} day ${day}: ${odd(m)} is not a number`);
    ok(m.stats.goldEarned >= earned, `game ${first} day ${day}: gold earned went down`); earned = m.stats.goldEarned;
    if (day % 10 === 0) { const s = JSON.parse(JSON.stringify(m)); m = D.migrate(JSON.parse(JSON.stringify(m))); ok(m.gold === s.gold && m.depth === s.depth && m.dwarves.length === s.dwarves.length, `game ${first} day ${day}: saving and loading changed the hold`); }
  }
  ok(earned > 0, `game ${first}: no gold in a month`);
}
// a rich vein: the message names the work it was worth, and the reward is that much of the mines' output
for (const [hold, earned, horn, says] of [['new', 0, 0, '4 hours 20 minutes'], ['young', 3500, 0, '2 hours 20 minutes'], ['old', 1e9, 0, '20 minutes'], ['new', 0, 1, '4 hours 20 minutes'], ['old', 1e9, 1, '20 minutes']]) {
  const name = `vein in ${hold} hold${horn ? ' with the horn' : ''}`, t = 8 * 3600e3; D.setClock(() => t);
  const m = D.newMeta(() => 0.4, { name: 'Test Founder', gender: 'm', look: 'iron', skill: 'miner' });
  m.stats.goldHold = earned; m.rooms.smelter = 1; if (horn) m.horn.until = t + 60e3;
  const r = D.rates(m), was = JSON.parse(JSON.stringify(m)), secs = 1200 * (1 + 12 / (1 + (earned / 3500) ** 2)) * (horn ? 2 : 1);
  const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
  let rolls = 0; const v = D.tapVein(m, () => { rolls++; return 0.4; }), text = D.veinText(v);
  ok(near(m.gold - was.gold, r.gold * secs) && r.bars.every((b, i) => near(m.bars[i] - was.bars[i], b * secs)) && r.stone.every((b, i) => near(m.stone[i] - was.stone[i], b * secs)), `${name}: the reward changed`);
  ok(rolls === 2 && m.gems - was.gems === (1 + Math.floor(0.4 * (1 + m.depth / 3))) * (horn ? 2 : 1), `${name}: the gems or the random numbers changed`);
  ok(text.includes(`: about ${says} of the mines’ work${horn ? ', doubled by the war horn' : ''}. And `), `${name}: the message says "${text}"`);
}
ok(/toast\([^\n]*D\.veinText\(r\)/.test(read('js/delve.js')), 'the vein message in js/delve.js does not use veinText');
// a vein that gives only gold, and the two rolls in their order: first whether there are gems, then how many
ok(D.veinText({ gold: 12, bars: 0, stone: 0.4, gems: 0, horn: false, work: 1200 }) === 'A rich vein! 12 gold: about 20 minutes of the mines’ work.', 'the message of a vein with only gold is wrong');
for (const [rolls, gems] of [[[0.9], 0], [[0.1, 0.99], 1 + Math.floor(0.99 * (1 + 6 / 3))]]) {
  const m = D.newMeta(() => 0.4, { name: 'Test Founder', gender: 'm', look: 'iron', skill: 'miner' }), left = [...rolls]; m.depth = 6;
  ok(D.tapVein(m, () => left.shift() ?? NaN).gems === gems && !left.length, `a vein with the rolls ${rolls} does not give ${gems} gems`);
}
// deeds: an old "Slew a" without its beast is shown whole, every other deed as it is, and the save keeps what it had
{
  const t = 8 * 3600e3; D.setClock(() => t);
  const hold = () => { const m = D.newMeta(() => 0.4, { name: 'Test Founder', gender: 'm', look: 'iron', skill: 'miner' }); m.dwarves[0].trait = 'brave'; return m; };
  const shown = (m, tales) => D.epitaph({ ...m.dwarves[0], level: 1, died: t, cause: '', deeds: {}, tales }).lines;
  let m = hold(); m.dwarves[0].tales = [{ t: 1, text: 'Slew a' }]; m.fallen = [{ ...m.dwarves[0], id: 999, level: 1, died: t, cause: 'age', deeds: {}, tales: ['Slew a'] }];
  m = D.migrate(JSON.parse(JSON.stringify(m)));
  const before = JSON.stringify(m);
  ok(shown(m, m.dwarves[0].tales)[0] === 'Slew a beast', 'an old deed of a living hero is still cut off');
  ok(D.epitaph(m.fallen[0]).lines[0] === 'Slew a beast', 'an old deed of a fallen hero is still cut off');
  ok(m.dwarves[0].tales[0].text === 'Slew a' && m.fallen[0].tales[0] === 'Slew a' && JSON.stringify(m) === before, 'showing or loading an old deed rewrites the save');
  for (const x of ['Slew a lone troll in the Iron Veins', 'Slew the goblin chief', 'Slew an']) ok(shown(m, [x])[0] === x && shown(m, [{ t: 1, text: x }])[0] === x, `the deed "${x}" is not shown as it is`);
  for (const [si, s] of GEN.beast.subs.entries()) {
    m = hold(); D.talesOf(m).pending = [{ uid: 1, src: 'g', id: 'beast', si, ii: 0, ti: 0, ctx: {}, at: t, until: t + 1e6 }];
    const r = D.answerEvent(m, 1, 0, () => 0), d = m.dwarves.find((x) => (x.tales || []).length), text = d && d.tales[0].text;
    ok(r && text && text.startsWith(`Slew ${s.n} in the `) && shown(m, d.tales)[0] === text, `a new deed does not name ${s.n}: "${text}"`);
  }
}
// every other deed with a filled-in name, cut at the first space of that name, is shown whole as well
{
  const t = 8 * 3600e3; D.setClock(() => t);
  const full = { layer: [...D.LAYERS.map((l) => l.name), 'Endless Deep 4'], realm: REALMS, horror: [...D.HORROR_NAMES, 'the Pale Debt', 'the Nameless 41', 'the thing below'], hold: ['Ironhall', 'Iron Hall', 'The Old Home', 'The New Home', 'Twice Told', 'Twice Told', 'Stone', 'Stone Gate', 'Salt_Mine Two'], kin: Array.from({ length: 200 }, () => D.randomHoldName()) };
  const general = { 'Bested the elves of the': 'Bested the elves in craft', 'Tracked the': 'Tracked a horror of the deep to its lair', 'Stood ready for the': 'Stood ready for a horror of the deep', 'Wrote the song of The': 'Wrote the song of the hold', 'Made the finest work of The': 'Made the finest work of the hold',
    'Found the lost hold beneath the The': 'Found the lost hold beneath the Hollow Below', 'Found the lost hold beneath the Endless': 'Found the lost hold beneath the Endless Deep',
    // a hold is really called Stone, so this one may be whole already
    'Wrote the song of Stone': 'Wrote the song of Stone', 'Made the finest work of Stone': 'Made the finest work of Stone', 'Wrote the song of Salt Mine': 'Wrote the song of Salt_Mine Two', 'Made the finest work of Salt Mine': 'Made the finest work of Salt_Mine Two' };
  const m = D.newMeta(() => 0.4, { name: 'Test Founder', gender: 'm', look: 'iron', skill: 'miner' }); m.holdNames = { ...full.hold }; m.holdNo = 1; m.dwarves[0].trait = 'brave';
  const kinds = [...new Set([...JSON.stringify([HAND_EVENTS, GEN]).matchAll(/tale:([^\s"]*\{\w+\}[^\s"]*)/g)].map((x) => x[1]))].filter((x) => !/\{(his|s\.n)\}/.test(x)), seen = new Set();
  const shown = (x, fallen) => D.epitaph({ ...m.dwarves[0], level: 1, died: t, cause: '', deeds: {}, tales: [fallen ? x : { t: 1, text: x }] }, m).lines[0];
  for (const kind of kinds) {
    const slot = kind.match(/\{(\w+)\}/)[1]; ok(full[slot], `no names to test the deed ${kind}`); seen.add(slot);
    for (const name of full[slot] || []) {
      const long = kind.replace(/\{\w+\}/, () => name), whole = long.replace(/_/g, ' '), cut = long.split(/\s/)[0].replace(/_/g, ' ');
      for (const fallen of [false, true]) {
        ok(shown(whole, fallen) === whole, `the whole deed "${whole}" is shown as "${shown(whole, fallen)}"`);
        ok(shown(cut, fallen) === (general[cut] || whole), `the cut deed "${cut}" is shown as "${shown(cut, fallen)}"`);
      }
    }
  }
  ok(['layer', 'realm', 'horror', 'hold', 'kin'].every((s) => seen.has(s)), `deeds were tested only for ${[...seen]}`);
  const old = { ...m.dwarves[0], tales: [{ t: 1, text: 'Wrote the song of Iron' }], deeds: {}, level: 1, died: t, cause: '' }, before = JSON.stringify([old, m]);
  ok(D.epitaph(old, m).lines[0] === 'Wrote the song of Iron Hall' && JSON.stringify([old, m]) === before, 'showing an old deed rewrites the save');
  ok((read('js/delve.js').match(/D\.epitaph\(/g) || []).length === (read('js/delve.js').match(/D\.epitaph\(rec, meta\)/g) || []).length, 'a screen shows deeds without the names of the holds');
}
// "The Hollow Below": no new text says "the The", and saved text that does is shown with one "the"
{
  const t = 8 * 3600e3; D.setClock(() => t);
  const deep = () => { const m = D.newMeta(() => 0.4, { name: 'Test Founder', gender: 'm', look: 'iron', skill: 'miner' }); m.depth = D.NAMED_LAYERS; return m; };
  const twice = (x) => /(?<![a-z])the[ _]the(?![a-z])/i.test(JSON.stringify(x));
  for (const [was, is] of [['beneath the The Hollow Below.', 'beneath the Hollow Below.'], ['The The Hollow Below is quiet', 'The Hollow Below is quiet'], ['tale:In_the_The_Hollow_Below', 'tale:In_the_Hollow_Below'], ['The Hollow Below, the Theatre, bathe The Old', 'The Hollow Below, the Theatre, bathe The Old']]) ok(D.oneThe(was) === is, `"${was}" is shown as "${D.oneThe(was)}"`);
  const events = [...HAND_EVENTS.map((e) => ({ src: 'h', id: e[0], si: 0 })), ...Object.entries(GEN).flatMap(([id, G]) => G.subs.map((_, si) => ({ src: 'g', id, si })))];
  for (const e of events) for (let v = 0; v < 6; v++) {
    const view = D.eventView(deep(), { ...e, uid: 1, ii: v, ti: v, ctx: {}, at: t, until: t + 1e6 });
    ok(view && !twice(view), `the event ${e.id} says "the" twice in the Hollow Below`);
  }
  let m = deep(); D.talesOf(m).pending = [{ uid: 1, src: 'h', id: 'old_hold', ctx: {}, at: t, until: t + 1e6 }];
  const res = D.answerEvent(m, 1, 0, () => 0), tales = m.dwarves.flatMap((d) => d.tales || []);
  ok(res && tales[0] && tales[0].text === 'Found the lost hold beneath the Hollow Below' && !twice([res, m]), `a new deed in the Hollow Below reads "${tales[0] && tales[0].text}"`);
  m = deep(); for (const d of m.dwarves) d.role = 'miner';
  D.collapse(m, () => 0);
  ok(m.ledger.some((e) => e.text.startsWith('A collapse in the Hollow Below!')) && !twice(m), 'a collapse in the Hollow Below says "the" twice');
  const old = 'Found the lost hold beneath the The Hollow Below', hero = { ...deep().dwarves[0], level: 1, died: t, cause: '', deeds: {}, tales: [{ t: 1, text: old }] }, before = JSON.stringify(hero);
  ok(D.oneThe(D.epitaph(hero).lines[0]) === 'Found the lost hold beneath the Hollow Below' && JSON.stringify(hero) === before, 'a saved deed with "the The" is not shown with one "the", or the save is rewritten');
  const ui = read('js/delve.js');
  ok(/const said = \(k\) => \(typeof k === 'string' \? D\.oneThe\(k\) : k\);/.test(ui) && ['const h = \\(tag, attrs, \\.\\.\\.kids\\) => dom\\(tag, attrs, \\.\\.\\.kids\\.flat\\(\\)\\.map\\(said\\)\\)', 'const toast = [^\\n]*bareToast\\(said\\(text\\)', 'const sheet = [^\\n]*bareSheet\\(said\\(title\\)'].every((x) => new RegExp(x).test(ui)) && !/import \{[^}]*[{ ](h|toast|sheet),[^}]*\} from '\.\/core\.js'/.test(ui), 'a Deepdelve screen can show saved text with "the The"');
}
console.log(bad.length ? `${bad.length} of ${n} checks failed:\n- ${bad.slice(0, 20).join('\n- ')}` : `all ${n} checks pass`);
process.exit(bad.length ? 1 : 0);
