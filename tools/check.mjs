// The automatic test: every file can be read, nothing is missing for offline play, and a new hold in Deepdelve
// runs for a month without odd numbers. One line when all is well. Usage: node tools/check.mjs
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import * as D from '../js/delve-engine.js';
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
console.log(bad.length ? `${bad.length} of ${n} checks failed:\n- ${bad.slice(0, 20).join('\n- ')}` : `all ${n} checks pass`);
process.exit(bad.length ? 1 : 0);
