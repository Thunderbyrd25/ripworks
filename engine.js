// Ripworks engine: cards, economy, crew, upgrade tree, saves. No page code in here, so node can run it.
globalThis.Rip = (() => {
const TIERS = [
  { n: 'Bulk', c: '#9fb0ad', from: 0, w: 62 }, { n: 'Uncommon', c: '#6fc3a2', from: .5, w: 24 }, { n: 'Rare', c: '#5aa9f0', from: 2, w: 9.5 }, { n: 'Holo', c: '#b58cf5', from: 10, w: 3.3 },
  { n: 'Ultra', c: '#ff8a4c', from: 40, w: .95 }, { n: 'Chase', c: '#ff4f7b', from: 150, w: .15 }, { n: 'Grail', c: '#ffd84d', from: 600, w: .012 }, { n: 'Museum', c: '#ffffff', from: 3000, w: .0006 }];
const GAMES = [
  { n: 'Pokémon', s: 'PKM', c: '#ffcb05', i: '#1d4fa8', k: 'sell' }, { n: 'Magic: The Gathering', s: 'MTG', c: '#a8572f', i: '#fff3df', k: 'luck' },
  { n: 'One Piece Card Game', s: 'OP', c: '#d92b2b', i: '#fff', k: 'gradeval' }, { n: 'Yu-Gi-Oh!', s: 'YGO', c: '#7a4b24', i: '#ffe08a', k: 'hand' },
  { n: 'Riftbound', s: 'RB', c: '#1f8fa3', i: '#fff2c4', k: 'foil' }, { n: 'Disney Lorcana', s: 'LOR', c: '#5b3b8c', i: '#f6d98b', k: 'sell' },
  { n: 'Gundam Card Game', s: 'GCG', c: '#e9eef2', i: '#c8202f', k: 'speed' }, { n: 'Duel Masters', s: 'DM', c: '#e2571e', i: '#fff', k: 'luck' },
  { n: 'Union Arena', s: 'UA', c: '#20252c', i: '#ff6b4a', k: 'ten' }, { n: 'Dragon Ball Super: Fusion World', s: 'FW', c: '#f28c1b', i: '#17306b', k: 'speed' },
  { n: 'Weiß Schwarz', s: 'WS', c: '#f4f4f4', i: '#1b1b1b', k: 'gradeval' }, { n: 'Digimon Card Game', s: 'DGM', c: '#1976d2', i: '#ffd54a', k: 'cheap' },
  { n: 'Flesh and Blood', s: 'FAB', c: '#7d1420', i: '#f3dfb5', k: 'hand' }, { n: 'Star Wars: Unlimited', s: 'SWU', c: '#14181d', i: '#ffe81f', k: 'foil' },
  { n: 'Cardfight!! Vanguard', s: 'VG', c: '#23479e', i: '#ffffff', k: 'ten' }];
// what each game is good for: label, bonus per star; a displayed card gives half of this per tier
const PERKS = { sell: ['sale prices', .1], luck: ['luck', .06], gradeval: ['graded prices', .15], hand: ['hand rip speed', .08], foil: ['luck in foil packs', .1], speed: ['crew speed', .06], ten: ['chance of a perfect 10', .01], cheap: ['off hiring costs', .03] };
const STARS = [.1, .25, .45, .65, .85];
// pacing knobs, set with tests/balance.cjs: R makes each rotation ask for more, G scales gems per hunt, M is how much each hunt raises the next, P steepens tree costs, K steepens repeat levels, H is hiring growth, X is how strongly luck favours rare tiers
const TUNE = Object.assign({ P: 2.1, K: 2.9, H: 1.56, X: .25, L: 8, T: 2e5, E: .3, R: 100, G: 5, M: 1.9 }, globalThis.RIP_TUNE);
const nice = v => { const e = Math.pow(10, Math.max(0, Math.floor(Math.log10(v)) - 1)); return Math.round(v / e) * e; };
// upgrade tree. keep: survives a rotation. fx: bonus per level
const N = (id, n, d, from, x, y, cost, max, g, kind, fx, keep) => ({ id, n, d, from, x, y, cost: cost <= 60 ? cost : nice(60 * Math.pow(cost / 60, TUNE.P)), max, g: 1 + (g - 1) * TUNE.K, kind, fx: fx || {}, keep: !!keep });
const TREE = [
  N('open', 'Open for business', '+25% sale prices', null, 0, 0, 10, 1, 1, 'sell', { sell: .25 }),
  N('cases', 'Glass cases', '+20% sale prices', 'open', -1, 0, 40, 5, 1.9, 'sell', { sell: .2 }), N('sign', 'Neon sign', '+30% sale prices', 'cases', -2, 0, 700, 5, 2, 'sell', { sell: .3 }),
  N('whales', 'Whale customers', '+50% sale prices', 'sign', -3, 0, 25000, 5, 2.2, 'sell', { sell: .5 }), N('brand', 'Famous shop', 'Doubles base sale prices', 'whales', -4, 0, 1e6, 10, 2.5, 'sell', { sell: 1 }), N('sell9', 'World tour', 'More sale prices, forever', 'brand', -5, 0, 2e8, 999, 2.3, 'sell', { sell: 1.5 }),
  N('lic', 'Call the distributor', 'Lets you license more card games', 'open', -1, 1, 250, 1, 1, 'room', {}, 1), N('display', 'Display case', 'Show off 3 cards. Each one gives a bonus', 'sign', -2, 1, 3000, 1, 1, 'room', {}, 1), N('slots', 'Bigger display', 'One more display slot', 'display', -3, 1, 40000, 3, 9, 'room', { slots: 1 }, 1), N('album', 'Leather binders', 'Your binder bonus grows by half', 'sign', -2, -1, 4000, 3, 5, 'sell', { binder: .5 }),
  N('sleeves', 'Fresh sleeves', '+15% luck', 'open', 0, -1, 60, 5, 2, 'luck', { luck: .15 }), N('fat', 'Fat packs', 'One more card in every pack', 'sleeves', 1, -1, 500, 3, 7, 'rip', { pack: 1 }), N('hotbox', 'Hot boxes', '+20% luck', 'sleeves', 0, -2, 1500, 5, 2.1, 'luck', { luck: .2 }),
  N('hot', 'Golden packs', 'Golden packs drift by. Catch one for a boost', 'hotbox', 1, -2, 1200, 1, 1, 'room', {}, 1), N('hotter', 'Gold rush', 'Golden packs show up more often', 'hot', 2, -2, 20000, 3, 4, 'luck', { hot: .35 }), N('eyes', 'Sharp eyes', 'Golden packs get caught for you', 'hotter', 3, -2, 150000, 1, 1, 'room', {}, 1),
  N('weigh', 'Seeded cases', '+30% luck', 'hotbox', 0, -3, 60000, 5, 2.3, 'luck', { luck: .3 }), N('god', 'God packs', '+50% luck', 'weigh', 0, -4, 3e6, 10, 2.6, 'luck', { luck: .5 }), N('luck9', 'Fortune itself', 'More luck, forever', 'god', 0, -5, 5e8, 999, 2.6, 'luck', { luck: .5 }),
  N('quick', 'Quick fingers', 'Hand rips are 30% faster', 'open', 1, 0, 30, 4, 2.1, 'rip', { hand: .3 }), N('auto', 'Muscle memory', 'Hand packs rip themselves', 'quick', 2, 0, 300, 1, 1, 'room', {}, 1), N('hire', 'Help wanted', 'Hire a crew that rips packs for you', 'auto', 3, 0, 800, 1, 1, 'room', {}, 1),
  N('gears', 'Good coffee', '+25% crew speed', 'hire', 4, 0, 1500, 5, 2, 'crew', { speed: .25 }), N('wage', 'Staff discount', 'Hiring costs 12% less', 'gears', 4, -1, 4000, 3, 4, 'crew', { cheap: .12 }), N('bots', 'Rip robots', '+40% crew speed', 'gears', 5, 0, 50000, 5, 2.3, 'crew', { speed: .4 }),
  N('manager', 'Shift manager', 'Can balance the crew for you', 'gears', 4, 1, 25000, 1, 1, 'room', {}, 1), N('night', 'Night shift', 'Earn 25% more while away', 'manager', 5, 1, 60000, 2, 4, 'crew', { away: .25 }), N('plant', 'Card plant', '+60% crew speed', 'bots', 6, 0, 2e6, 10, 2.6, 'crew', { speed: .6 }), N('speed9', 'Time and a half', 'More crew speed, forever', 'plant', 7, 0, 3e8, 999, 2.5, 'crew', { speed: .8 }),
  N('recycle', 'Recycling', 'Crew can turn bulk into foil. Foil packs have triple luck', 'hire', 3, 1, 2500, 1, 1, 'room', {}, 1), N('shred', 'Bigger shredder', 'Recycling is 50% faster', 'recycle', 2, 1, 8000, 5, 2.1, 'foil', { rec: .5 }), N('shine', 'Rainbow foil', 'Foil packs get +30% luck', 'recycle', 4, 2, 10000, 5, 2.2, 'foil', { foil: .3 }), N('gold', 'Gold foil', 'Foil packs get double luck', 'shine', 5, 2, 600000, 1, 1, 'foil', { foil: 1 }),
  N('grade', 'Grading room', 'Crew can grade your hits for a premium and find gems', 'recycle', 3, 3, 15000, 1, 1, 'room', {}, 1), N('gloves', 'White gloves', '+4% chance of a perfect 10', 'grade', 4, 3, 60000, 5, 2.2, 'grade', { ten: .04 }), N('express', 'Express slabs', 'Grading is 50% faster', 'grade', 2, 3, 70000, 5, 2.2, 'grade', { gspd: .5 }), N('subs', 'Subgrades', '+40% graded prices', 'express', 1, 3, 400000, 5, 2.3, 'grade', { gradeval: .4 }),
  N('hunt', 'Card hunters', 'Pick any card and spend gems to track it down', 'grade', 3, 4, 90000, 1, 1, 'room', {}, 1), N('net', 'Contacts abroad', 'Hunting is 50% faster', 'hunt', 4, 4, 1e6, 5, 2.3, 'grade', { hunt: .5 }), N('haggle', 'Haggling', 'Hunts need 10% fewer gems', 'hunt', 2, 4, 1.5e6, 4, 3, 'grade', { haggle: .1 })];
const NODE = Object.fromEntries(TREE.map(n => [n.id, n]));
const PRESTIGE = { sell: { n: 'Loyal regulars', d: '+50% sale prices', cost: 1 }, luck: { n: 'Lucky charm', d: '+20% luck', cost: 1 }, speed: { n: 'Veteran crew', d: '+25% crew speed', cost: 1 }, cash: { n: 'Rainy day fund', d: 'Start each rotation with ten times more cash', cost: 1, max: 6 }, away: { n: 'Trusted friend', d: 'Collect 4 more hours while away', cost: 2, max: 4 }, gem: { n: 'Gem magnet', d: '+50% gems', cost: 3 } };
const SEASONS = { foil: ['Foil season', 'Foil packs have twice the luck'], bulk: ['Budget season', 'Bulk and uncommon cards sell for five times more'], grade: ['Slab season', 'Perfect 10s are twice as likely'], gold: ['Gold season', 'Golden packs show up twice as often'], crew: ['Hiring season', 'Hiring costs 40% less'], binder: ['Collector season', 'Your binder bonus is doubled'], hits: ['Whale season', 'Ultra and better cards sell for double'] };
const JOBS = { rip: { n: 'Ripping', need: 'hire' }, rec: { n: 'Recycling', need: 'recycle' }, grade: { n: 'Grading', need: 'grade' }, hunt: { n: 'Hunting', need: 'hunt' } };
const HOT = { rush: ['Rush hour', 'Crew works 7 times faster for 30 seconds'], fever: ['Lucky streak', '4 times luck for 30 seconds'], payday: ['Big spender', ''], hit: ['Guaranteed hit', ''] };
const GOALS = [ // text, progress, target, cash
  ['Rip 3 packs', s => s.hand, 3, 15], ['Buy something in the tree', s => Object.keys(s.tree).length, 1, 25], ['Collect 40 different cards', () => uq, 40, 80], ['Pull a Holo or better', s => +(s.bestTier >= 3), 1, 150], ['License a second game', s => s.games.length, 2, 300], ['Hire 3 crew', s => s.crew, 3, 800],
  ['Collect 150 different cards', () => uq, 150, 2000], ['Rip 25 foil packs', s => s.foils, 25, 3000], ['Put a card on display', s => s.shown.length, 1, 4000], ['Pull a Chase card', s => +(s.bestTier >= 5), 1, 10000], ['Find 3 perfect 10s', s => s.tens, 3, 40000], ['License 5 games', s => s.games.length, 5, 60000], ['Catch 10 golden packs', s => s.caught, 10, 80000],
  ['Hunt down a card', s => s.hunted, 1, 500000], ['Rotate the set', s => s.rot, 1, 5000], ['Collect 1,000 different cards', () => uq, 1000, 5e6], ['Own a crown card', () => crowns(), 1, 1e7], ['License all 15 games', s => s.games.length, 15, 5e7], ['Own 5 crown cards', () => crowns(), 5, 1e9], ['Own all 15 crown cards', () => crowns(), 15, 1e12]];

let CARDS = [], byId = new Map(), POOL = [], TOP = [], S, evs = [], uq = 0, perGame = [], win, md = null, qt = 0, flow = null;
const tierOf = p => { let t = 0; while (t < 7 && p >= TIERS[t + 1].from) t++; return t; };
function load(rows) {
  CARDS = rows.map((r, i) => ({ i, id: r[0], g: r[1], n: r[2], set: r[3], num: r[4], rar: r[5], p: r[6], sub: r[7], img: r[8], t: tierOf(r[6]) }));
  byId = new Map(CARDS.map(c => [c.id, c])); POOL = GAMES.map(() => TIERS.map(() => [])); CARDS.forEach(c => POOL[c.g][c.t].push(c)); TOP = GAMES.map((_, g) => CARDS.filter(c => c.g === g).reduce((a, c) => c.p > a.p ? c : a));
}
const img = (c, big) => c.img || `https://tcgplayer-cdn.tcgplayer.com/product/${c.id}_${big ? 'in_1000x1000' : '200w'}.jpg`;
const fresh = () => ({ v: 2, cash: 0, life: 0, tix: 0, tixAll: 0, perk: {}, tree: {}, games: [], print: 0, own: {}, crew: 0, job: { rip: 0, rec: 0, grade: 0, hunt: 0 }, balance: false, bulk: 0, foil: 0, raw: 0, rawV: 0, gems: 0, target: 0, lead: 0, shown: [], season: null,
  hand: 0, cd: 0, rolls: 0, foils: 0, tens: 0, hunted: 0, caught: 0, rot: 0, bestTier: -1, goal: 0, pulls: [], rush: 0, fever: 0, hotAt: 60, hot: null, rc: 0, rr: 0, played: 0, won: false, mute: false, at: Date.now() });
function begin(save) {
  const f = fresh(); let s = save;
  if (s && s.v === 1) { s = { own: s.own || {}, games: s.games || [], pulls: s.pulls || [], rolls: s.rolls || 0, bestTier: s.bestTier ?? -1, mute: !!s.mute, cash: 100 }; s.print = s.games[0] ?? 0; } // factory saves keep their cards and licences
  S = Object.assign(f, s || {}); S.v = 2; S.job = Object.assign({ rip: 0, rec: 0, grade: 0, hunt: 0 }, S.job); S.shown = S.shown.filter(id => byId.has(id)); if (S.target && !byId.has(S.target)) S.target = 0;
  evs = []; win = { cash: 0, rolls: 0, t: 0 }; qt = 0; md = null; recount(); return S;
}
function recount() { uq = 0; perGame = GAMES.map(() => 0); for (const id in S.own) { const c = byId.get(+id); if (c) { uq++; perGame[c.g]++; } } }
const uniq = () => uq, total = g => POOL[g].reduce((a, p) => a + p.length, 0), crowns = () => TOP.filter(c => S.own[c.id]).length;
const stars = g => { const f = perGame[g] / (total(g) || 1); return STARS.filter(s => f >= s).length; };
const lv = k => S.tree[k] || 0, has = k => lv(k) > 0, pk = k => S.perk[k] || 0;
const showBonus = c => PERKS[GAMES[c.g].k][1] * .5 * (c.t + 1);
function mod() {
  if (md) return md; const f = {}; const add = (k, v) => f[k] = (f[k] || 0) + v; for (const n of TREE) if (lv(n.id)) for (const k in n.fx) add(k, n.fx[k] * lv(n.id));
  const b = k => 1 + (f[k] || 0), g = {}; GAMES.forEach((G, i) => g[G.k] = (g[G.k] || 0) + stars(i) * PERKS[G.k][1]); for (const id of S.shown) { const c = byId.get(id), k = GAMES[c.g].k; g[k] = (g[k] || 0) + showBonus(c); }
  const p = k => 1 + (g[k] || 0), se = k => S.season === k, bind = uq * .004 * b('binder') * (se('binder') ? 2 : 1);
  return md = { sell: b('sell') * p('sell') * (1 + .5 * pk('sell')) * (1 + bind) * (1 + .05 * S.tixAll), bind, luck: b('luck') * p('luck') * (1 + .2 * pk('luck')) * (S.fever > 0 ? 4 : 1), speed: b('speed') * p('speed') * (1 + .25 * pk('speed')) * (S.rush > 0 ? 7 : 1),
    pack: 5 + (f.pack || 0), handT: 2.4 / (b('hand') * p('hand')), foil: 3 * b('foil') * p('foil') * (se('foil') ? 2 : 1), rec: b('rec'), gspd: b('gspd'), gradeval: b('gradeval') * p('gradeval'), ten: Math.min(.75, (.1 + (f.ten || 0) + (g.ten || 0)) * (se('grade') ? 2 : 1)), hunt: b('hunt'), haggle: 1 - (f.haggle || 0),
    cheap: Math.max(.2, (1 - (f.cheap || 0)) * (1 - Math.min(.6, g.cheap || 0)) * (se('crew') ? .6 : 1)), hot: b('hot') * (se('gold') ? 2 : 1), away: .5 + (f.away || 0), slots: has('display') ? 3 + (f.slots || 0) : 0, gem: 1 + .5 * pk('gem') };
}
const dirty = () => md = null;
const odds = L => { const w = TIERS.map((t, i) => t.w * Math.pow(L, i * TUNE.X)), s = w.reduce((a, b) => a + b); return w.map(x => x / s); };
const pickGame = g => g >= 0 && S.games.includes(g) ? g : S.games[Math.random() * S.games.length | 0] ?? 0;
const one = (g, t) => { while (t > 0 && !POOL[g][t].length) t--; const P = POOL[g][t]; const c = P[Math.random() * P.length | 0]; return c === TOP[g] && Math.random() < .998 ? one(g, P.length > 1 ? t : t - 1) : c; }; // crown cards almost never drop
function roll(g, L) { const o = odds(L); let r = Math.random(), t = 0; while (t < 7 && (r -= o[t]) > 0) t++; return one(pickGame(g), t); }
const worth = c => c.p * mod().sell * (S.season === 'bulk' && c.t < 2 ? 5 : S.season === 'hits' && c.t > 3 ? 2 : 1);
function log(c, w = 1, quiet) { // add w copies of a pulled card
  const isNew = !S.own[c.id]; S.own[c.id] = (S.own[c.id] || 0) + w; S.rolls += w; S.bulk += w; if (c.t >= 2) { S.raw += w; S.rawV += c.p * w; }
  if (isNew) { uq++; perGame[c.g]++; dirty(); } if (c.t > S.bestTier) S.bestTier = c.t;
  if (c.t >= 3 || isNew) { S.pulls.unshift([c.id, isNew ? 1 : 0]); if (S.pulls.length > 20) S.pulls.pop(); }
  if (!quiet && (c.t >= 6 || (c.t >= 4 && isNew))) evs.push({ e: 'hit', c, isNew }); return isNew;
}
const earn = v => { S.cash += v; S.life += v; };
function poisson(m) { if (m > 30) { let z = 0; for (let i = 0; i < 12; i++) z += Math.random(); return Math.max(0, Math.round(m + (z - 6) * Math.sqrt(m))); } const L = Math.exp(-m); let k = 0, p = Math.random(); while (p > L) { k++; p *= Math.random(); } return k; }
function batch(n, L, cap = 12, quiet) { // roll about n cards at once; common tiers are sampled so any speed stays cheap
  const g = pickGame(S.print), o = odds(L); let cash = 0, cnt = 0, best = null; for (let t = 0; t < 8; t++) { const k = poisson(n * o[t]); if (!k) continue; const m = Math.min(k, t >= 5 ? Math.max(cap, 60) : cap), w = k / m; cnt += k; for (let i = 0; i < m; i++) { const c = one(S.print < 0 ? pickGame(-1) : g, t); log(c, Math.floor(w) + (Math.random() < w % 1 ? 1 : 0) || 1, quiet); cash += worth(c) * w; if (Math.random() < .3 || !flow || c.t > 3) flow = c; if (!best || c.p > best.p) best = c; } }
  earn(cash); win.cash += cash; win.rolls += cnt; return { cash, cnt, best };
}
function handRip(min = 0) { // one pack, one card at a time
  if (S.cd > 0 && !min) return null; if (!min) S.cd = mod().handT; S.hand++; const out = [], f = S.foil >= 1 && has('recycle'); if (f) { S.foil--; S.foils++; } const L = mod().luck * (f ? mod().foil : 1);
  for (let i = 0; i < mod().pack; i++) { const c = min && !i ? one(pickGame(S.print), Math.max(min, roll(S.print, L * 3).t)) : roll(S.print, L), v = worth(c), isNew = log(c, 1, true); earn(v); win.cash += v; win.rolls++; out.push({ c, isNew, v }); } return { cards: out.sort((a, b) => a.c.p - b.c.p), foil: f };
}
const RATE = { rip: .05, rec: .4, grade: .05, hunt: .15 }; // per crew member per second: packs, bulk, cards, gems
const rate = j => S.job[j] * RATE[j] * mod().speed * (j === 'rec' ? mod().rec : j === 'grade' ? mod().gspd : j === 'hunt' ? mod().hunt : 1);
const need = c => Math.ceil(TUNE.G * Math.pow(c.p, .6) * mod().haggle * Math.pow(TUNE.M, S.hunted)) + 2;
const gradeAvg = () => { const T = mod().ten; return (T * 4 + (1 - T) * 1.25) * mod().gradeval; };
function work(dt) { // crew production for dt seconds
  const packs = rate('rip') * dt, f = Math.min(S.foil, packs), m = mod(); if (packs) { S.foil -= f; S.foils += f; if (f) batch(f * m.pack, m.luck * m.foil); if (packs - f > 0) batch((packs - f) * m.pack, m.luck); }
  const b = Math.min(S.bulk, rate('rec') * dt); S.bulk -= b; S.foil += b / 5;
  const n = Math.min(S.raw, rate('grade') * dt); if (n > 0) { const v = S.rawV * n / S.raw, c = v * m.sell * gradeAvg(); S.raw -= n; S.rawV -= v; earn(c); win.cash += c; S.tens += n * m.ten; S.gems += n * m.ten * m.gem; }
  if (S.target) { const c = byId.get(S.target), g = Math.min(S.gems, rate('hunt') * dt, need(c) - S.lead); if (g > 0) { S.gems -= g; S.lead += g; } if (S.lead >= need(c) - 1e-6) { S.lead = 0; S.target = 0; S.hunted++; const isNew = log(c, 1, true); evs.push({ e: 'found', c, isNew }); } }
}
function share() { // manager: match every job to what the rippers produce
  if (!S.balance || !has('manager') || !S.crew) return; const m = mod(), o = odds(m.luck), w = { rip: 1, rec: has('recycle') ? RATE.rip * m.pack / (RATE.rec * m.rec) : 0 }, hits = RATE.rip * m.pack * o.slice(2).reduce((a, b) => a + b);
  w.grade = has('grade') ? hits / (RATE.grade * m.gspd) : 0; w.hunt = has('hunt') && S.target ? Math.max(.05, hits * m.ten * m.gem / (RATE.hunt * m.hunt)) : 0; const s = w.rip + w.rec + w.grade + w.hunt; let left = S.crew;
  for (const j of ['rec', 'grade', 'hunt']) { S.job[j] = w[j] ? Math.min(left - 1, Math.max(S.crew > 4 ? 1 : 0, Math.round(S.crew * w[j] / s))) : 0; left -= S.job[j]; } S.job.rip = left;
}
function tick(dt) {
  S.played += dt; win.t += dt; if (S.cd > 0) S.cd -= dt; for (const k of ['rush', 'fever']) if (S[k] > 0 && (S[k] -= dt) <= 0) { S[k] = 0; dirty(); }
  if (win.t >= 10) { const f = S.rc ? .4 : 1; S.rc += (win.cash / win.t - S.rc) * f; S.rr += (win.rolls / win.t - S.rr) * f; win = { cash: 0, rolls: 0, t: 0 }; }
  if ((qt += dt) >= .25) { work(qt); qt = 0; share(); }
  if (has('auto') && S.cd <= 0 && S.games.length) { const r = handRip(); if (r) evs.push({ e: 'rip', r }); }
  if (has('hot')) { if (S.hot) { if ((S.hot.t -= dt) <= 0) S.hot = null; else if (has('eyes') && S.hot.t < 10) grab(); } else if ((S.hotAt -= dt) <= 0) { S.hot = { t: 14, x: Math.random(), y: Math.random() }; S.hotAt = (70 + Math.random() * 80) / mod().hot; } }
  const G = GOALS[S.goal]; if (G && G[1](S) >= G[2]) { S.cash += G[3]; S.goal++; evs.push({ e: 'goal', n: G[0], v: G[3] }); }
  if (!S.won && uq && crowns() === 15) { S.won = true; evs.push({ e: 'won' }); }
}
function grab() { // catch the golden pack
  if (!S.hot) return null; S.hot = null; S.caught++; const ks = S.crew ? ['rush', 'fever', 'payday', 'hit'] : ['fever', 'payday', 'hit'], k = ks[Math.random() * ks.length | 0]; const e = { e: 'gold', k };
  if (k === 'rush' || k === 'fever') { S[k] = 30; dirty(); } else if (k === 'payday') { e.v = Math.max(100, S.rc * 180); earn(e.v); } else e.r = handRip(4); evs.push(e); return e;
}
const nodeCost = id => Math.ceil(NODE[id].cost * Math.pow(NODE[id].g, lv(id))), openNode = id => !NODE[id].from || has(NODE[id].from), hireCost = () => Math.ceil(400 * Math.pow(TUNE.H, S.crew) * mod().cheap);
const licCost = () => Math.ceil(500 * Math.pow(TUNE.L, Math.max(0, S.games.length - 1))), perkCost = k => PRESTIGE[k].cost * (pk(k) + 1);
const pay = c => S.cash >= c && (S.cash -= c, true);
function buyNode(id) { if (!openNode(id) || lv(id) >= NODE[id].max || !pay(nodeCost(id))) return false; S.tree[id] = lv(id) + 1; dirty(); if (id === 'hire' && !S.crew) { S.crew = 1; S.job.rip = 1; } if (id === 'manager') S.balance = true; return true; }
function hire(j = 'rip') { if (!has('hire') || !pay(hireCost())) return false; S.crew++; S.job[j]++; share(); return true; }
function move(j, d) { if (!has(JOBS[j].need)) return; S.balance = false; if (d > 0) { const from = ['rip', 'rec', 'grade', 'hunt'].filter(k => k !== j && S.job[k]).sort((a, b) => S.job[b] - S.job[a])[0]; if (from) { S.job[from]--; S.job[j]++; } } else if (S.job[j]) { S.job[j]--; S.job[j === 'rip' ? 'rec' : 'rip']++; if (j === 'rip' && !has('recycle')) { S.job.rec--; S.job.rip++; } } }
function buyLic(g) { if (S.games.includes(g)) return false; if (S.games.length && (!has('lic') || !pay(licCost()))) return false; S.games.push(g); if (S.games.length === 1) S.print = g; return true; }
const buyPerk = k => (!PRESTIGE[k].max || pk(k) < PRESTIGE[k].max) && S.tix >= perkCost(k) && (S.tix -= perkCost(k), S.perk[k] = pk(k) + 1, dirty(), true);
function show(id) { const i = S.shown.indexOf(id); if (i >= 0) S.shown.splice(i, 1); else if (S.own[id] && S.shown.length < mod().slots) S.shown.push(id); else return false; dirty(); return true; }
function aim(id) { if (id === S.target) return; S.gems += S.lead; S.lead = 0; S.target = id; share(); }
const tixBase = () => TUNE.T * Math.pow(TUNE.R, S.rot), tixGain = () => Math.floor(Math.pow(S.life / tixBase(), TUNE.E)), tixNext = () => tixBase() * Math.pow(tixGain() + 1, 1 / TUNE.E);
const offers = () => Object.keys(SEASONS).filter(k => k !== S.season).sort((a, b) => ((a.charCodeAt(0) * 7 + a.length * 13 + S.rot * 31) % 17) - ((b.charCodeAt(0) * 7 + b.length * 13 + S.rot * 31) % 17)).slice(0, 3);
function rotate(season) { // cash and number upgrades go; rooms, licences, binder, gems and half the crew stay
  const g = tixGain(); if (g < 1) return 0; S.tix += g; S.tixAll += g; S.rot++; S.life = 0; S.season = season; for (const n of TREE) if (!n.keep) delete S.tree[n.id]; S.tree.open = 1; S.crew = Math.ceil(S.crew / 2); let l = S.crew; for (const j of ['rec', 'grade', 'hunt']) { S.job[j] = Math.min(l, Math.floor(S.job[j] / 2)); l -= S.job[j]; } S.job.rip = l;
  S.cash = 100 * Math.pow(10, pk('cash')); S.bulk = S.foil = S.raw = S.rawV = 0; S.rush = S.fever = 0; S.rc = S.rr = 0; win = { cash: 0, rolls: 0, t: 0 }; dirty(); share(); return g;
}
const awayCap = () => 3600 * (8 + 4 * pk('away'));
function away(sec) { // crew keeps going in one-minute steps, at a reduced pace
  sec = Math.min(sec, awayCap()); S.rush = S.fever = 0; dirty(); const c0 = S.cash, r0 = S.rolls, u0 = uq, e = mod().away; if (S.crew) for (let t = 0; t < sec; t += 60) { work(Math.min(60, sec - t) * e); share(); }
  win = { cash: 0, rolls: 0, t: 0 }; const found = evs.filter(x => x.e === 'found').map(x => x.c), hits = evs.filter(x => x.e === 'hit').map(x => x.c); evs = []; return { sec, cash: S.cash - c0, n: Math.round(S.rolls - r0), fresh: uq - u0, found, best: hits.sort((a, b) => b.p - a.p)[0] };
}
const nextFlow = () => { const c = flow; flow = null; return c; }; // a card the crew really pulled, for the strip
const drain = () => { const e = evs; evs = []; return e; };
return { TIERS, GAMES, PERKS, STARS, TREE, NODE, PRESTIGE, SEASONS, JOBS, HOT, GOALS, load, begin, tick, handRip, roll, odds, batch, mod, worth, rate, need, gradeAvg, grab, nodeCost, openNode, hireCost, licCost, perkCost, buyNode, hire, move, buyLic, buyPerk, show, showBonus, aim, tixGain, tixNext, offers, rotate, away, awayCap, share, drain, nextFlow, stars, uniq, total, crowns, img, lv, has, pk,
  get S() { return S; }, get CARDS() { return CARDS; }, get byId() { return byId; }, get perGame() { return perGame; }, get POOL() { return POOL; }, get TOP() { return TOP; } };
})();
