// Ripworks engine: cards, factory simulation, economy, saves. No page code in here, so node can run it.
globalThis.Rip = (() => {
const W = 14, H = 9, DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
const TIERS = [
  { n: 'Bulk', c: '#9fb0ad', from: 0, w: 62 }, { n: 'Uncommon', c: '#6fc3a2', from: .5, w: 24 },
  { n: 'Rare', c: '#5aa9f0', from: 2, w: 9.5 }, { n: 'Holo', c: '#b58cf5', from: 10, w: 3.3 },
  { n: 'Ultra', c: '#ff8a4c', from: 40, w: .95 }, { n: 'Chase', c: '#ff4f7b', from: 150, w: .2 },
  { n: 'Grail', c: '#ffd84d', from: 600, w: .025 }, { n: 'Museum', c: '#ffffff', from: 3000, w: .001 }];
const GAMES = [
  { n: 'Pokémon', s: 'PKM', c: '#ffcb05', i: '#1d4fa8', k: 'sell' }, { n: 'Magic: The Gathering', s: 'MTG', c: '#a8572f', i: '#fff3df', k: 'luck' },
  { n: 'One Piece Card Game', s: 'OP', c: '#d92b2b', i: '#fff', k: 'auction' }, { n: 'Yu-Gi-Oh!', s: 'YGO', c: '#7a4b24', i: '#ffe08a', k: 'hand' },
  { n: 'Riftbound', s: 'RB', c: '#1f8fa3', i: '#fff2c4', k: 'foil' }, { n: 'Disney Lorcana', s: 'LOR', c: '#5b3b8c', i: '#f6d98b', k: 'sell' },
  { n: 'Gundam Card Game', s: 'GCG', c: '#e9eef2', i: '#c8202f', k: 'speed' }, { n: 'Duel Masters', s: 'DM', c: '#e2571e', i: '#fff', k: 'luck' },
  { n: 'Union Arena', s: 'UA', c: '#20252c', i: '#ff6b4a', k: 'grade' }, { n: 'Dragon Ball Super: Fusion World', s: 'FW', c: '#f28c1b', i: '#17306b', k: 'speed' },
  { n: 'Weiß Schwarz', s: 'WS', c: '#f4f4f4', i: '#1b1b1b', k: 'auction' }, { n: 'Digimon Card Game', s: 'DGM', c: '#1976d2', i: '#ffd54a', k: 'cost' },
  { n: 'Flesh and Blood', s: 'FAB', c: '#7d1420', i: '#f3dfb5', k: 'hand' }, { n: 'Star Wars: Unlimited', s: 'SWU', c: '#14181d', i: '#ffe81f', k: 'foil' },
  { n: 'Cardfight!! Vanguard', s: 'VG', c: '#23479e', i: '#ffffff', k: 'grade' }];
const PERKS = { sell: ['sale prices', .05], luck: ['luck', .04], auction: ['auction prices', .1], hand: ['luck on hand rips', .3], foil: ['luck in foil packs', .1],
  speed: ['machine speed', .03], grade: ['chance of a perfect 10', .01], cost: ['off machine prices', .02] };
const STARS = [.1, .25, .45, .65, .85];
const M = { // time in seconds; `in` lists what one batch eats
  belt: { n: 'Belt', cost: 2, d: 'Moves things along. Drag to lay a run.' },
  mill: { n: 'Paper mill', cost: 40, time: 2, in: {}, out: 'paper', d: 'Makes card stock from nothing.' },
  ink: { n: 'Ink well', cost: 40, time: 2, in: {}, out: 'ink', d: 'Makes ink from nothing.' },
  press: { n: 'Pack press', cost: 120, time: 2, in: { paper: 1, ink: 1 }, out: 'pack', d: '1 stock + 1 ink makes a pack. Pick which game it prints.' },
  ripper: { n: 'Ripper', cost: 200, time: 1.5, in: { pack: 1 }, out: 'card', d: 'Rips any pack and rolls a card. New cards are logged in your binder.' },
  shop: { n: 'Shop counter', cost: 150, time: .5, in: { any: 1 }, d: 'Sells cards and slabs at market price.' },
  splitter: { n: 'Splitter', cost: 60, d: 'Shares items between its open sides, in turn.' },
  sorter: { n: 'Sorter', cost: 90, d: 'Cards at or above a tier go straight on. Everything else turns off.' },
  bridge: { n: 'Crossover', cost: 40, d: 'Lets two belts cross without mixing.' },
  recycler: { n: 'Recycler', cost: 500, time: 2, in: { card: 4 }, out: 'foil', d: 'Shreds 4 cards into 1 foil. Feed it bulk.' },
  foilpress: { n: 'Foil press', cost: 1200, time: 3, in: { pack: 1, foil: 1 }, out: 'pack', d: '1 pack + 1 foil makes a foil pack with triple luck.' },
  grader: { n: 'Grader', cost: 3000, time: 4, in: { card: 1 }, out: 'slab', d: 'Seals a card with a grade from 6 to 10. A 10 sells for four times as much.' },
  auction: { n: 'Auction house', cost: 9000, time: 6, in: { any: 1 }, d: 'Slow, but sells at 2.5 times market. Send it your best.' },
  grail: { n: 'Grail press', cost: 60000, time: 6, in: { pack: 1, slab: 1 }, out: 'pack', d: '1 foil pack + 1 slab makes a grail pack with twelve times luck.' } };
const UNLOCK = [
  { id: 'route', n: 'Routing', cost: 300, m: ['splitter', 'sorter', 'bridge'], d: 'Splitter, sorter and crossover' },
  { id: 'foil', n: 'Foil line', cost: 2500, m: ['recycler', 'foilpress'], d: 'Recycler and foil press' },
  { id: 'grade', n: 'Grading room', cost: 15000, m: ['grader'], d: 'Grader' },
  { id: 'auction', n: 'Auction licence', cost: 80000, m: ['auction'], d: 'Auction house' },
  { id: 'grail', n: 'Grail line', cost: 600000, m: ['grail'], d: 'Grail press' }];
const UP = {
  price: { n: 'Better display cases', d: '+15% sale prices', cost: 200, g: 1.6 }, speed: { n: 'Oiled gears', d: '+10% machine speed', cost: 250, g: 1.6 },
  luck: { n: 'Hot boxes', d: '+10% luck', cost: 500, g: 1.75 }, belt: { n: 'Faster belts', d: '+20% belt speed', cost: 150, g: 1.9, max: 15 },
  hand: { n: 'Quick fingers', d: 'One more card per hand rip', cost: 100, g: 2.6, max: 9 }, grade: { n: 'White gloves', d: '+1% chance of a perfect 10', cost: 5000, g: 1.9, max: 20, need: 'grade' } };
const PRESTIGE = {
  sell: { n: 'Loyal regulars', d: '+25% sale prices', cost: 1 }, luck: { n: 'Seeded cases', d: '+15% luck', cost: 1 }, speed: { n: 'Night shift', d: '+10% machine speed', cost: 1 },
  cash: { n: 'Rainy day fund', d: 'Start each rotation with ten times more cash', cost: 1, max: 6 }, away: { n: 'Trusted manager', d: '+4 hours of progress while away', cost: 2, max: 6 },
  keep: { n: 'Blueprint drawer', d: 'Machine unlocks survive a rotation', cost: 5, max: 1 }, lic: { n: 'Lifetime licences', d: 'Game licences survive a rotation', cost: 12, max: 1 } };
const GOALS = [
  ['Rip a pack by hand', s => s.hand >= 1, 25], ['Sell 10 cards at the counter', s => s.sold >= 10, 60], ['Collect 25 different cards', s => uniq() >= 25, 150],
  ['Build a second ripper', s => count('ripper') >= 2, 200], ['Buy any upgrade', s => Object.keys(s.up).length > 0, 150], ['Unlock routing', s => s.unl.route, 200],
  ['License a second game', s => s.games.length >= 2, 400], ['Pull a Holo or better', s => s.bestTier >= 3, 300], ['Unlock the foil line', s => s.unl.foil, 800],
  ['Rip 10 foil packs', s => s.foils >= 10, 2000], ['Collect 200 different cards', s => uniq() >= 200, 4000], ['Pull a Chase card', s => s.bestTier >= 5, 5000],
  ['Grade a perfect 10', s => s.tens >= 1, 10000], ['License 5 games', s => s.games.length >= 5, 20000], ['Sell a card at auction', s => s.auctioned >= 1, 40000],
  ['Pull a Grail', s => s.bestTier >= 6, 100000], ['Rotate the set', s => s.rot >= 1, 1000], ['Rip a grail pack', s => s.grails >= 1, 500000],
  ['Collect 1,500 different cards', s => uniq() >= 1500, 2e6], ['License all 15 games', s => s.games.length >= 15, 1e7], ['Pull a Museum piece', s => s.bestTier >= 7, 5e7]];

let CARDS = [], byId = new Map(), POOL = [], S, cells = [], evs = [], clock = 0, uq = 0, perGame = [], win = { cash: 0, rolls: 0, t: 0 };
const tierOf = p => { let t = 0; while (t < 7 && p >= TIERS[t + 1].from) t++; return t; };
function load(rows) {
  CARDS = rows.map((r, i) => ({ i, id: r[0], g: r[1], n: r[2], set: r[3], num: r[4], rar: r[5], p: r[6], sub: r[7], img: r[8], t: tierOf(r[6]) }));
  byId = new Map(CARDS.map(c => [c.id, c])); POOL = GAMES.map(() => TIERS.map(() => [])); CARDS.forEach(c => POOL[c.g][c.t].push(c));
}
const img = (c, big) => c.img || `https://tcgplayer-cdn.tcgplayer.com/product/${c.id}_${big ? 'in_1000x1000' : '200w'}.jpg`;
function fresh() {
  return { v: 1, cash: 0, life: 0, total: 0, tix: 0, perk: {}, up: {}, unl: {}, games: [0], own: {}, grid: {}, hand: 0, handAt: 0, rolls: 0, sold: 0, foils: 0, grails: 0, tens: 0,
    auctioned: 0, rot: 0, bestTier: -1, goal: 0, pulls: [], at: Date.now(), rc: 0, rr: 0, mute: false };
}
const START = [[1, 2, 'mill', 0], [2, 2, 'belt', 0], [3, 2, 'belt', 1], [1, 4, 'ink', 0], [2, 4, 'belt', 0], [3, 4, 'belt', 3], [3, 3, 'press', 0], [4, 3, 'belt', 0], [5, 3, 'belt', 0], [6, 3, 'ripper', 0], [7, 3, 'belt', 0], [8, 3, 'belt', 0], [9, 3, 'shop', 0]];
function begin(save) {
  S = Object.assign(fresh(), save || {}); evs = []; clock = 0; win = { cash: 0, rolls: 0, t: 0 };
  if (!save) for (const [x, y, t, d] of START) S.grid[x + ',' + y] = { t, d };
  rebuild(); recount(); return S;
}
function rebuild() {
  const old = cells; cells = Array(W * H).fill(null);
  for (const k in S.grid) { const [x, y] = k.split(',').map(Number), q = S.grid[k]; if (x >= W || y >= H || !M[q.t]) { delete S.grid[k]; continue; }
    const o = old[y * W + x]; cells[y * W + x] = o && o.q === q && o.t === q.t ? o : { x, y, q, t: q.t, it: null, p: 0, from: q.d, ax: [null, null], inv: {}, held: [], out: [], busy: false, w: 0, rr: 0 }; }
}
function recount() { uq = 0; perGame = GAMES.map(() => 0); for (const id in S.own) { const c = byId.get(+id); if (c) { uq++; perGame[c.g]++; } } }
const uniq = () => uq, count = t => { let n = 0; for (const c of cells) if (c && c.t === t) n++; return n; };
const total = g => POOL[g].reduce((a, p) => a + p.length, 0);
const stars = g => { const f = perGame[g] / (total(g) || 1); return STARS.filter(s => f >= s).length; };
const bonus = k => GAMES.reduce((a, G, g) => a + (G.k === k ? stars(g) * PERKS[k][1] : 0), 0);
const lv = k => S.up[k] || 0, pk = k => S.perk[k] || 0;
let mods = {}, modT = -1;
function mod() { // recomputed a few times a second
  if (clock - modT < .25 && clock >= modT) return mods; modT = clock;
  return mods = { luck: (1 + .1 * lv('luck')) * (1 + .15 * pk('luck')) * (1 + bonus('luck')), sell: (1 + .15 * lv('price')) * (1 + .25 * pk('sell')) * (1 + bonus('sell')) * (1 + .002 * uq),
    speed: (1 + .1 * lv('speed')) * (1 + .1 * pk('speed')) * (1 + bonus('speed')), belt: 2.5 * (1 + .2 * lv('belt')), ten: Math.min(.6, .08 + .01 * lv('grade') + bonus('grade')),
    auction: 2.5 * (1 + bonus('auction')), foil: 1 + bonus('foil'), hand: 1 + bonus('hand') };
}
const dirty = () => { modT = -1; clock || (modT = -1e9); };
const odds = L => { const w = TIERS.map((t, i) => t.w * Math.pow(L, i * .35)), s = w.reduce((a, b) => a + b); return w.map(x => x / s); };
function roll(g, L) {
  if (g == null || g < 0 || !S.games.includes(g)) g = S.games[Math.random() * S.games.length | 0];
  const o = odds(L); let r = Math.random(), t = 0; while (t < 7 && (r -= o[t]) > 0) t++;
  while (t > 0 && !POOL[g][t].length) t--;
  const P = POOL[g][t]; return P[Math.random() * P.length | 0];
}
function log(c, quiet) {
  const isNew = !S.own[c.id]; S.own[c.id] = (S.own[c.id] || 0) + 1; S.rolls++; win.rolls++;
  if (isNew) { uq++; perGame[c.g]++; } if (c.t > S.bestTier) S.bestTier = c.t;
  if (c.t >= 2 || isNew) { S.pulls.unshift([c.id, isNew ? 1 : 0]); if (S.pulls.length > 30) S.pulls.pop(); }
  if (!quiet && (c.t >= 6 || (c.t >= 4 && isNew))) evs.push({ e: 'hit', c, isNew }); return isNew;
}
function earn(v, live = true) { S.cash += v; S.life += v; S.total += v; if (live) win.cash += v; }
const LUCK = [1, 3, 12];
const packLuck = f => LUCK[f] * (f ? mod().foil : 1) * mod().luck;
function handRip() {
  if (S.handAt > 0) return null; S.handAt = 2; S.hand++; const out = [];
  for (let i = 0; i <= lv('hand'); i++) { const c = roll(-1, mod().luck * mod().hand), isNew = log(c), v = c.p * mod().sell; earn(v, false); out.push({ c, isNew, v }); }
  return out;
}
// --- factory
const nb = (c, d) => { const x = c.x + DX[d], y = c.y + DY[d]; return x < 0 || y < 0 || x >= W || y >= H ? null : cells[y * W + x]; };
function give(c, it, d, left = 0) { // offer an item travelling in direction d
  if (!c) return false; const t = c.t;
  if (t === 'belt') { if (c.it || d === (c.q.d + 2) % 4) return false; c.it = it; c.p = left; c.from = d; return true; }
  if (t === 'bridge') { const a = d % 2; if (c.ax[a]) return false; c.ax[a] = { it, d, p: left }; return true; }
  if (t === 'splitter' || t === 'sorter') { if (c.it) return false; c.it = it; c.p = left; c.from = d; return true; }
  const m = M[t]; if (m.out && d === (c.q.d + 2) % 4) return false;
  let k = it.k; if (m.in.any) { if (k !== 'card' && k !== 'slab') return false; k = 'any'; }
  if (!m.in[k] || (c.inv[k] || 0) >= Math.max(3, m.in[k] * 2)) return false;
  if (t === 'foilpress' && k === 'pack' && it.f) return false;
  if (t === 'grail' && k === 'pack' && it.f !== 1) return false;
  c.inv[k] = (c.inv[k] || 0) + 1; if (k !== 'paper' && k !== 'ink' && k !== 'foil') c.held.push(it); return true;
}
const take = (c, f) => { const i = c.held.findIndex(f); return c.held.splice(i, 1)[0]; };
const value = it => CARDS[it.c].p * (it.m || 1);
function finish(c) {
  const t = c.t, o = c.job; c.job = null; const push = it => c.out.push(it);
  if (t === 'mill') push({ k: 'paper' }); else if (t === 'ink') push({ k: 'ink' }); else if (t === 'recycler') push({ k: 'foil' });
  else if (t === 'press') push({ k: 'pack', g: c.q.g ?? 0, f: 0 });
  else if (t === 'foilpress') push({ k: 'pack', g: o[0].g, f: 1 }); else if (t === 'grail') push({ k: 'pack', g: o[0].g, f: 2 });
  else if (t === 'ripper') { const p = o[0]; if (p.f === 1) S.foils++; if (p.f === 2) S.grails++; const k = roll(p.g, packLuck(p.f)); push({ k: 'card', c: k.i, isNew: log(k) }); }
  else if (t === 'grader') { const r = Math.random(), T = mod().ten, x = (r - T) / (1 - T); const [gr, m] = r < T ? [10, 4] : x < .33 ? [9, 2] : x < .67 ? [8, 1.4] : x < .9 ? [7, 1] : [6, .6]; if (gr === 10) S.tens++; push({ k: 'slab', c: o[0].c, m, gr }); }
  else { const v = value(o[0]) * mod().sell * (t === 'auction' ? mod().auction : 1); earn(v); S.sold++; if (t === 'auction') S.auctioned++; evs.push({ e: 'sale', x: c.x, y: c.y, v }); }
}
function tick(dt) {
  clock += dt; win.t += dt; if (S.handAt > 0) S.handAt -= dt; const md = mod();
  if (win.t >= 15) { const f = S.rc ? .35 : 1; S.rc += (win.cash / win.t - S.rc) * f; S.rr += (win.rolls / win.t - S.rr) * f; win = { cash: 0, rolls: 0, t: 0 }; }
  for (const c of cells) { if (!c) continue; const t = c.t;
    if (t === 'belt') { if (c.it) { c.p += dt * md.belt; if (c.p >= 1) { if (give(nb(c, c.q.d), c.it, c.q.d, Math.min(.9, c.p - 1))) c.it = null; else c.p = 1; } } }
    else if (t === 'bridge') { for (let a = 0; a < 2; a++) { const s = c.ax[a]; if (s) { s.p += dt * md.belt; if (s.p >= 1) { if (give(nb(c, s.d), s.it, s.d, Math.min(.9, s.p - 1))) c.ax[a] = null; else s.p = 1; } } } }
    else if (t === 'splitter') { if (c.it) { c.p += dt * md.belt; if (c.p >= 1) { c.p = 1; for (let i = 0; i < 4; i++) { const d = (c.rr + i) % 4; if (d === (c.from + 2) % 4) continue; if (give(nb(c, d), c.it, d)) { c.it = null; c.rr = (d + 1) % 4; break; } } } } }
    else if (t === 'sorter') { if (c.it) { c.p += dt * md.belt; if (c.p >= 1) { c.p = 1; const it = c.it, ok = (it.k === 'card' || it.k === 'slab') && CARDS[it.c].t >= (c.q.th ?? 2), d = ok ? c.q.d : (c.q.d + (c.q.flip ? 3 : 1)) % 4; if (give(nb(c, d), it, d)) c.it = null; } } }
    else { const m = M[t];
      if (c.out.length && give(nb(c, c.q.d), c.out[0], c.q.d)) c.out.shift();
      if (!c.busy && c.out.length < 2) { let ok = true; for (const k in m.in) if ((c.inv[k] || 0) < m.in[k]) ok = false;
        if (ok) { const job = []; for (const k in m.in) { c.inv[k] -= m.in[k]; if (k !== 'paper' && k !== 'ink' && k !== 'foil') for (let i = 0; i < m.in[k]; i++) job.push(take(c, k === 'any' ? () => true : h => h.k === k)); } c.job = job; c.busy = true; } }
      if (c.busy) { c.w += dt * md.speed / m.time; if (c.w >= 1) { c.w = Math.min(.9, c.w - 1); c.busy = false; finish(c); } } else c.w = 0; }
  }
  const G = GOALS[S.goal]; if (G && G[1](S)) { S.cash += G[2]; S.goal++; evs.push({ e: 'goal', n: G[0], v: G[2] }); }
}
// --- building
const isOpen = t => { const u = UNLOCK.find(u => u.m.includes(t)); return !u || !!S.unl[u.id]; };
const price = (t, n = count(t)) => t === 'belt' ? 2 : Math.ceil(M[t].cost * Math.pow(1.18, n) * (1 - bonus('cost')));
function remove(x, y) { const k = x + ',' + y, q = S.grid[k]; if (!q) return 0; const v = price(q.t, count(q.t) - 1); S.cash += v; delete S.grid[k]; rebuild(); return v; }
function place(x, y, t, d) {
  if (x < 0 || y < 0 || x >= W || y >= H || !isOpen(t)) return 'no'; const k = x + ',' + y, q = S.grid[k];
  if (q && q.t === t) { if (q.d !== d) { q.d = d; return 'turn'; } return 'same'; }
  if (q && q.t !== 'belt') return 'full'; const back = q ? 2 : 0, cost = price(t); if (S.cash + back < cost) return 'poor';
  S.cash += back - cost; S.grid[k] = { t, d }; if (t === 'press') S.grid[k].g = S.games[S.games.length - 1]; rebuild(); return 'ok';
}
function rotate(x, y) { const q = S.grid[x + ',' + y]; if (q) q.d = (q.d + 1) % 4; }
const upCost = k => Math.ceil(UP[k].cost * Math.pow(UP[k].g, lv(k))), licCost = () => Math.ceil(500 * Math.pow(2.6, S.games.length - 1)), perkCost = k => PRESTIGE[k].cost * (pk(k) + 1);
const pay = c => S.cash >= c && (S.cash -= c, dirty(), true);
const buyUp = k => (!UP[k].max || lv(k) < UP[k].max) && pay(upCost(k)) && (S.up[k] = lv(k) + 1, true);
const buyLic = g => !S.games.includes(g) && pay(licCost()) && (S.games.push(g), true);
const buyUnl = id => { const u = UNLOCK.find(u => u.id === id); return !S.unl[id] && pay(u.cost) && (S.unl[id] = 1, true); };
const buyPerk = k => (!PRESTIGE[k].max || pk(k) < PRESTIGE[k].max) && S.tix >= perkCost(k) && (S.tix -= perkCost(k), S.perk[k] = pk(k) + 1, dirty(), true);
const tixGain = () => Math.floor(Math.sqrt(S.life / 50000));
function rotateSet() {
  const g = tixGain(); if (g < 1) return 0; S.tix += g; S.rot++; S.life = 0; S.up = {}; if (!pk('keep')) S.unl = {}; if (!pk('lic')) S.games = [0];
  S.cash = pk('cash') ? 50 * Math.pow(10, pk('cash')) : 0; S.rc = S.rr = 0; win = { cash: 0, rolls: 0, t: 0 }; cells = []; rebuild(); dirty(); return g;
}
const awayCap = () => 3600 * (8 + 4 * pk('away'));
function away(sec) { // half-speed earnings, full-speed card rolls, from the measured rates
  sec = Math.min(sec, awayCap()); const cash = S.rc * sec * .5, n = Math.min(40000, Math.floor(S.rr * sec)), pg = cells.filter(c => c && c.t === 'press').map(c => c.q.g ?? 0), before = uq; let best = null;
  if (pg.length) for (let i = 0; i < n; i++) { const c = roll(pg[i % pg.length], mod().luck); log(c, true); if (!best || c.p > best.p) best = c; }
  earn(cash, false); win = { cash: 0, rolls: 0, t: 0 }; return { sec, cash, n: pg.length ? n : 0, fresh: uq - before, best };
}
const drain = () => { const e = evs; evs = []; return e; };
return { W, H, DX, DY, TIERS, GAMES, PERKS, STARS, M, UNLOCK, UP, PRESTIGE, GOALS, load, begin, tick, handRip, place, remove, rotate, rebuild, price, isOpen, count, upCost, licCost, perkCost, buyUp, buyLic, buyUnl, buyPerk, tixGain, rotateSet, away, awayCap,
  drain, odds, roll, mod, packLuck, stars, uniq, total, img, lv, pk, value, give, get S() { return S; }, get cells() { return cells; }, get CARDS() { return CARDS; }, get byId() { return byId; }, get perGame() { return perGame; }, get POOL() { return POOL; } };
})();
