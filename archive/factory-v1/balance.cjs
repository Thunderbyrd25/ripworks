// A simple bot that plays for some hours and prints its progress: node balance.cjs [hours]
require('../../data/cards.js'); require('./engine.js'); const R = Rip; R.load(CARD_ROWS); const S = R.begin(), hours = +process.argv[2] || 4, seen = {}; const t0 = Date.now();
const L = []; for (let y = 5; y < 9; y += 2) for (let x = 0; x + 3 < 14; x += 5) L.push([x, y]); for (let x = 10; x < 11; x++) for (const y of [0, 2]) L.push([x, y]);
const parts = (x, y) => [[x, y, 'mill', 0], [x + 1, y + 1, 'ink', 3], [x + 1, y, 'press', 0], [x + 2, y, 'ripper', 0], [x + 3, y, 'shop', 0]]; let line = 0, part = 0;
const mark = (k, s) => { if (!seen[k]) { seen[k] = 1; console.log(`${(s / 60).toFixed(0).padStart(4)} min  ${k.padEnd(26)} cash/min ${(S.rc * 60).toFixed(0)}`); } };
for (let i = 0; i < hours * 3600 * 10; i++) { R.tick(.1); const s = i / 10; if (S.handAt <= 0 && s < 600) R.handRip(); if (i % 10) continue;
  const opts = []; if (line < L.length) { const p = parts(...L[line])[part]; opts.push([R.price(p[2]), () => { if (R.place(...p) === 'ok' && ++part === 5) { part = 0; line++; mark('line ' + (line + 1), s); } }]); }
  for (const k in R.UP) if ((!R.UP[k].max || R.lv(k) < R.UP[k].max) && k !== 'hand' && k !== 'belt' && k !== 'grade') opts.push([R.upCost(k), () => R.buyUp(k)]);
  if (S.games.length < 15) opts.push([R.licCost(), () => { R.buyLic([...Array(15).keys()].find(g => !S.games.includes(g))); mark('games ' + S.games.length, s); }]);
  for (const u of R.UNLOCK) if (!S.unl[u.id]) opts.push([u.cost, () => { R.buyUnl(u.id); mark('unlock ' + u.n, s); }]);
  opts.sort((a, b) => a[0] - b[0]); if (opts[0] && opts[0][0] <= S.cash) opts[0][1](); for (const t of [1, 10, 100]) if (R.tixGain() >= t) mark('tickets ' + t, s); for (const n of [100, 500, 1000, 2000]) if (R.uniq() >= n) mark(n + ' unique cards', s); if (S.bestTier >= 5) mark('best tier ' + R.TIERS[S.bestTier].n, s); if (Date.now() - t0 > 50000) { console.log('stopped at', s / 3600, 'h'); break; } }
console.log('end', { rolls: S.rolls, uniq: R.uniq(), perMin: Math.round(S.rc * 60), life: Math.round(S.life), tix: R.tixGain(), up: S.up, goal: S.goal });
