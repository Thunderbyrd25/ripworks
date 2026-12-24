// node --test engine.test.cjs
const test = require('node:test'), A = require('node:assert'); require('../../data/cards.js'); require('./engine.js'); const R = Rip; R.load(CARD_ROWS);
const clear = cash => { const S = R.begin(); S.grid = {}; R.rebuild(); S.cash = cash; for (const u of R.UNLOCK) S.unl[u.id] = 1; S.goal = 99; return S; };
const put = (x, y, t, d = 0) => { const r = R.place(x, y, t, d); A.equal(r, 'ok', `${t} at ${x},${y}: ${r}`); return R.cells[y * R.W + x]; };
const run = s => { for (let i = 0; i < s * 30; i++) R.tick(1 / 30); };
const card = t => ({ k: 'card', c: R.CARDS.find(c => c.t === t).i });
test('card data is complete', () => {
  A.ok(R.CARDS.length > 3500); A.equal(new Set(R.CARDS.map(c => c.id)).size, R.CARDS.length);
  for (let g = 0; g < 15; g++) A.ok(R.total(g) > 200, R.GAMES[g].n); for (const c of R.CARDS) A.ok(c.n && c.p > 0 && Number.isFinite(c.p), c.id);
  const m = R.CARDS.find(c => c.n === 'Shining Mew'); A.ok(m && m.t >= 6, 'CoroCoro Shining Mew is top tier'); console.log('Shining Mew', m.p, m.set);
});
test('starter factory earns money', () => { const S = R.begin(); run(60); A.ok(S.sold > 15, 'sold ' + S.sold); A.ok(S.cash > 0); });
test('odds follow the table, luck helps', () => {
  for (const L of [1, 3, 50]) A.ok(Math.abs(R.odds(L).reduce((a, b) => a + b) - 1) < 1e-9); const n = 200000, h = Array(8).fill(0); clear(0); for (let i = 0; i < n; i++) h[R.roll(0, 1).t]++;
  R.odds(1).slice(0, 5).forEach((p, i) => A.ok(Math.abs(h[i] / n - p) < .006, `tier ${i}`)); A.ok(R.odds(3)[6] > R.odds(1)[6]);
});
test('sorter sends good cards on and the rest aside', () => { clear(1e6); const s = put(3, 3, 'sorter'), a = put(4, 3, 'belt'), b = put(3, 4, 'belt', 1); R.S.grid['3,3'].th = 3; R.give(s, card(4), 0); run(1); A.ok(a.it && !b.it); R.give(s, card(0), 0); run(1); A.ok(b.it); });
test('splitter shares evenly', () => { clear(1e6); const s = put(3, 3, 'splitter'); put(4, 3, 'belt'); put(3, 2, 'belt', 3); put(3, 4, 'belt', 1); const seen = []; for (let i = 0; i < 3; i++) { R.give(s, card(0), 0); run(1); } for (const k of [[4, 3], [3, 2], [3, 4]]) seen.push(!!R.cells[k[1] * R.W + k[0]].it); A.deepEqual(seen, [true, true, true]); });
test('crossover keeps lanes apart', () => { clear(1e6); const x = put(3, 3, 'bridge'), a = put(4, 3, 'belt'), b = put(3, 4, 'belt', 1); R.give(x, { k: 'ink' }, 0); R.give(x, { k: 'paper' }, 1); run(1); A.equal(a.it.k, 'ink'); A.equal(b.it.k, 'paper'); });
test('foil, grading, grail and auction lines work', () => {
  const S = clear(1e9); const rec = put(0, 0, 'recycler'), fp = put(1, 0, 'foilpress'), rp = put(2, 0, 'ripper'), end = put(3, 0, 'belt'); for (let i = 0; i < 4; i++) A.ok(R.give(rec, card(0), 0)); A.ok(R.give(fp, { k: 'pack', g: 0, f: 0 }, 1)); run(12); A.equal(S.foils, 1); A.equal(end.it.k, 'card');
  const gr = put(0, 3, 'grader'), gp = put(1, 3, 'grail'), r2 = put(2, 3, 'ripper'); A.ok(!R.give(gp, { k: 'pack', g: 0, f: 0 }, 1), 'plain packs refused'); R.give(gr, card(2), 0); R.give(gp, { k: 'pack', g: 0, f: 1 }, 1); run(16); A.equal(S.grails, 1);
  const au = put(6, 6, 'auction'), c0 = S.cash, k = card(3); R.give(au, k, 0); run(7); A.ok(Math.abs(S.cash - c0 - R.CARDS[k.c].p * 2.5 * R.mod().sell) < R.CARDS[k.c].p * .1);
});
test('building and removing never makes money', () => { const S = clear(5000); for (let i = 0; i < 5; i++) put(i, 0, 'mill'); put(0, 1, 'belt'); put(0, 1, 'press'); for (let i = 0; i < 5; i++) R.remove(i, 0); R.remove(0, 1); A.ok(S.cash <= 5000.01 && S.cash > 4990, S.cash); });
test('save, reload, time away, rotation', () => {
  const S = R.begin(); run(120); const s2 = R.begin(JSON.parse(JSON.stringify(S))); A.equal(s2.cash, S.cash); A.equal(R.uniq(), Object.keys(S.own).length); const a = R.away(3600); A.ok(a.n > 300 && a.cash > 0, JSON.stringify([a.n, a.cash])); A.equal(R.away(1e9).sec, R.awayCap());
  s2.life = 5e6; const own = R.uniq(); A.equal(R.rotateSet(), 10); A.equal(R.S.tix, 10); A.equal(R.S.cash, 0); A.equal(R.uniq(), own); A.ok(R.buyPerk('luck')); A.equal(R.S.tix, 9);
});
