// Simulates AI-only Starlane Barons games to check pacing and balance.
// Usage: node tools/barons-sim.mjs [games] [quick|classic] [rivals]
import * as B from '../js/barons-engine.js';
const GAMES = +(process.argv[2] || 200), MODE = process.argv[3] || 'quick', RIV = +(process.argv[4] || 3);
const res = { rounds: [], why: {}, persona: {}, worth: [], trades: 0, bankrupt: 0 };
for (let k = 0; k < GAMES; k++) {
  const g = B.newGame({ rivals: RIV, mode: MODE, seed: 1000 + k });
  g.players[0].ai = true; g.players[0].persona = ['aggressive', 'cautious', 'trader'][k % 3];
  let guard = 5000;
  while (!g.over && guard--) B.aiTurnInstant(g);
  res.rounds.push(g.round);
  res.why[g.whyOver] = (res.why[g.whyOver] || 0) + 1;
  if (g.winner >= 0) res.persona[g.players[g.winner].persona] = (res.persona[g.players[g.winner].persona] || 0) + 1;
  res.trades += g.log.filter((l) => l.startsWith('Trade:')).length;
  res.bankrupt += g.players.filter((p) => p.out).length;
  res.worth.push(Math.max(...g.players.map((_, j) => B.netWorth(g, j))));
  if (guard <= 0) console.log('stuck game', k);
}
const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
const sorted = res.rounds.slice().sort((a, b) => a - b);
console.log(`${GAMES} games ${MODE} ${RIV + 1}p: rounds avg ${avg(res.rounds)} median ${sorted[sorted.length >> 1]} min ${sorted[0]} max ${sorted[sorted.length - 1]}`);
console.log('ended:', res.why);
console.log('winner persona:', res.persona, 'trades/game', (res.trades / GAMES).toFixed(1), 'bankruptcies/game', (res.bankrupt / GAMES).toFixed(2), 'top worth', avg(res.worth));
