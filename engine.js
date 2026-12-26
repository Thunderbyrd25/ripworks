// Ripworks engine: sets, cards, economy, crew, distributor accounts, tournaments, collecting, upgrade tree, saves. No page code in here, so node can run it.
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
const STARS = [.04, .12, .3, .55, .85]; // share of a game's sets that must be three quarters full
// pacing knobs, tried out with tests/balance.cjs. Tree: P steepens costs, K repeat levels. H hiring growth, W store route growth, X how strongly luck favours rare tiers, A how stingy new sets are with big cards (1 = same as old sets),
// L licence growth, T, E and R rotation tickets (Y replaces R from the second rotation on), G and M gems per hunt, S0 set prices, S and Q how steeply they climb per tier, F account fees
const TUNE = Object.assign({ P: 1.75, K: 2.6, H: 1.56, W: 1.6, X: .15, A: .25, L: 8, T: 2e5, E: .3, R: 100, G: 5, M: 1.9, S0: 45, S: 4, Q: 1.48, F: 5, Y: 5 }, globalThis.RIP_TUNE);
const nice = v => { const e = Math.pow(10, Math.max(0, Math.floor(Math.log10(v)) - 1)); return Math.round(v / e) * e; };
// upgrade tree. keep: survives a rotation. fx: bonus per level
const N = (id, n, d, from, x, y, cost, max, g, kind, fx, keep) => ({ id, n, d, from, x, y, cost: cost <= 60 ? cost : nice(60 * Math.pow(cost / 60, TUNE.P)), max, g: 1 + (g - 1) * TUNE.K, kind, fx: fx || {}, keep: !!keep });
const TREE = [
  N('open', 'Open for business', '+25% sale prices', null, 0, 0, 10, 1, 1, 'sell', { sell: .25 }),
  N('cases', 'Glass cases', '+20% sale prices', 'open', -1, 0, 40, 5, 1.9, 'sell', { sell: .2 }), N('sign', 'Neon sign', '+30% sale prices', 'cases', -2, 0, 700, 5, 2, 'sell', { sell: .3 }),
  N('whales', 'Whale customers', '+50% sale prices', 'sign', -3, 0, 25000, 5, 2.2, 'sell', { sell: .5 }), N('brand', 'Famous shop', 'Doubles base sale prices', 'whales', -4, 0, 1e6, 10, 2.5, 'sell', { sell: 1 }), N('sell9', 'World tour', 'More sale prices, forever', 'brand', -5, 0, 2e8, 999, 2.3, 'sell', { sell: 1.5 }),
  N('lic', 'Call the distributor', 'License more card games', 'open', -1, 1, 250, 1, 1, 'room', {}, 1), N('display', 'Display case', 'Show off 3 cards. Each one gives a bonus', 'sign', -2, 1, 3000, 1, 1, 'room', {}, 1), N('slots', 'Bigger display', 'One more display slot', 'display', -3, 1, 40000, 3, 9, 'room', { slots: 1 }, 1), N('album', 'Leather binders', 'Your binder bonus grows by half', 'sign', -2, -1, 4000, 3, 5, 'sell', { binder: .5 }),
  N('singles', 'Singles counter', 'Buy missing cards straight from your binder, up to Holo', 'album', -2, -2, 6000, 1, 1, 'room', {}, 1), N('want', 'Want list', 'Missing singles get bought for you when they cost under 1% of your cash', 'singles', -3, -2, 60000, 1, 1, 'room', {}, 1), N('points', 'Collector club', '+25% collector points', 'singles', -1, -2, 9000, 3, 4, 'grade', { cp: .25 }),
  N('supply', 'Supply other stores', 'Earn steady cash by supplying stores with your sets', 'lic', -1, 2, 1500, 1, 1, 'room', {}, 1), N('trucks', 'Delivery vans', '+50% income from stores you supply', 'supply', -2, 2, 5000, 6, 2.1, 'crew', { route: .5 }), N('orders', 'Standing orders', 'New sets get unlocked for you when they cost under 5% of your cash', 'supply', -1, 3, 40000, 1, 1, 'room', {}, 1), N('terms', 'Better terms', 'Sets cost 10% less to unlock', 'orders', -2, 3, 50000, 4, 3, 'sell', { terms: .1 }),
  N('play', 'Play tournaments', 'Enter events with your best cards. Events are where promos come from', 'open', 1, 1, 400, 1, 1, 'room', {}, 1), N('pass', 'Season pass', 'Sign up for the next event automatically', 'play', 1, 2, 2500, 1, 1, 'room', {}, 1), N('coach', 'Coaching', '+25% deck power', 'play', 0, 1, 1500, 6, 2.1, 'grade', { deck: .25 }), N('sponsor', 'Sponsors', 'One more promo from every good finish', 'pass', 0, 2, 20000, 3, 5, 'grade', { promo: 1 }),
  N('sleeves', 'Fresh sleeves', '+15% luck', 'open', 0, -1, 60, 5, 2, 'luck', { luck: .15 }), N('fat', 'Fat packs', 'One more card in every pack', 'sleeves', 1, -1, 500, 3, 7, 'rip', { pack: 1 }), N('hotbox', 'Hot boxes', '+20% luck', 'sleeves', 0, -2, 1500, 5, 2.1, 'luck', { luck: .2 }),
  N('hot', 'Golden packs', 'Golden packs drift by. Catch one for a boost', 'hotbox', 1, -2, 1200, 1, 1, 'room', {}, 1), N('hotter', 'Gold rush', 'Golden packs show up more often', 'hot', 2, -2, 20000, 3, 4, 'luck', { hot: .35 }), N('eyes', 'Sharp eyes', 'Golden packs get caught for you', 'hotter', 3, -2, 150000, 1, 1, 'room', {}, 1),
  N('weigh', 'Seeded cases', '+30% luck', 'hotbox', 0, -3, 60000, 5, 2.3, 'luck', { luck: .3 }), N('god', 'God packs', '+50% luck', 'weigh', 0, -4, 3e6, 10, 2.6, 'luck', { luck: .5 }), N('luck9', 'Fortune itself', 'More luck, forever', 'god', 0, -5, 5e8, 999, 2.6, 'luck', { luck: .5 }),
  N('quick', 'Quick fingers', 'Hand rips are 30% faster', 'open', 1, 0, 30, 4, 2.1, 'rip', { hand: .3 }), N('auto', 'Muscle memory', 'Hand packs rip themselves', 'quick', 2, 0, 300, 1, 1, 'room', {}, 1), N('hire', 'Help wanted', 'Hire a crew that rips packs for you', 'auto', 3, 0, 800, 1, 1, 'room', {}, 1),
  N('gears', 'Good coffee', '+25% crew speed', 'hire', 4, 0, 1500, 5, 2, 'crew', { speed: .25 }), N('wage', 'Staff discount', 'Hiring costs 12% less', 'gears', 4, -1, 4000, 3, 4, 'crew', { cheap: .12 }), N('bots', 'Rip robots', '+40% crew speed', 'gears', 5, 0, 50000, 5, 2.3, 'crew', { speed: .4 }),
  N('manager', 'Shift manager', 'Can balance the crew for you', 'gears', 4, 1, 25000, 1, 1, 'room', {}, 1), N('night', 'Night shift', 'Earn 25% more while away', 'manager', 5, 1, 60000, 2, 4, 'crew', { away: .25 }), N('plant', 'Card plant', '+60% crew speed', 'bots', 6, 0, 2e6, 10, 2.6, 'crew', { speed: .6 }), N('speed9', 'Time and a half', 'More crew speed, forever', 'plant', 7, 0, 3e8, 999, 2.5, 'crew', { speed: .8 }),
  N('recycle', 'Recycling', 'Crew can turn bulk into foil. Foil packs have triple luck', 'hire', 3, 1, 2500, 1, 1, 'room', {}, 1), N('shred', 'Bigger shredder', 'Recycling is 50% faster', 'recycle', 2, 1, 8000, 5, 2.1, 'foil', { rec: .5 }), N('shine', 'Rainbow foil', 'Foil packs get +30% luck', 'recycle', 4, 2, 10000, 5, 2.2, 'foil', { foil: .3 }), N('gold', 'Gold foil', 'Foil packs get double luck', 'shine', 5, 2, 600000, 1, 1, 'foil', { foil: 1 }),
  N('grade', 'Grading room', 'Crew can grade your hits for a premium and find gems', 'recycle', 3, 3, 15000, 1, 1, 'room', {}, 1), N('gloves', 'White gloves', '+4% chance of a perfect 10', 'grade', 4, 3, 60000, 5, 2.2, 'grade', { ten: .04 }), N('express', 'Express slabs', 'Grading is 50% faster', 'grade', 2, 3, 70000, 5, 2.2, 'grade', { gspd: .5 }), N('subs', 'Subgrades', '+40% graded prices', 'express', 1, 3, 400000, 5, 2.3, 'grade', { gradeval: .4 }),
  N('hunt', 'Card hunters', 'Pick any card and spend gems to track it down', 'grade', 3, 4, 90000, 1, 1, 'room', {}, 1), N('net', 'Contacts abroad', 'Hunting is 50% faster', 'hunt', 4, 4, 1e6, 5, 2.3, 'grade', { hunt: .5 }), N('haggle', 'Haggling', 'Hunts need 10% fewer gems', 'hunt', 2, 4, 1.5e6, 4, 3, 'grade', { haggle: .1 }),
  // game changers: each one changes how a part of the shop works, not just its numbers
  N('team', 'Pro team', 'Sign a player: one more tournament at a time', 'sponsor', 0, 3, 2e5, 3, 6, 'room', { team: 1 }, 1), N('scrims', 'Team practice', 'Playtesting trains every game you license at once', 'team', 0, 4, 3e6, 1, 1, 'room', {}, 1),
  N('sealed', 'Sealed product', 'Buy booster boxes to hold or crack open. Held boxes gain value and raise sale prices', 'orders', -1, 4, 30000, 1, 1, 'room', {}, 1),
  N('stock', 'Stockroom', 'Room for 12 more sealed boxes', 'sealed', -2, 4, 60000, 5, 3, 'room', {}), N('climate', 'Climate control', 'Sealed boxes age 30% faster', 'stock', -3, 4, 400000, 5, 3, 'sell', {}),
  N('allot', 'Allocations', 'Every half hour your distributor offers a few boxes of an older set, even from a tier you have not opened', 'sealed', -1, 5, 3e6, 1, 1, 'room', {}, 1),
  N('floor', 'Shop floor', 'Regulars come in with want lists. Fill them from spare copies for cash and reputation, which raises sale prices for good', 'sign', -3, -1, 2500, 1, 1, 'room', {}, 1),
  N('clerk', 'Counter staff', 'Want lists you can fill get filled for you', 'floor', -4, -1, 8000, 1, 1, 'room', {}, 1), N('loyal', 'Loyalty cards', '+25% reputation', 'clerk', -5, -1, 40000, 5, 3, 'sell', {}), N('hall', 'Event hall', 'Host one more game night at a time', 'loyal', -6, -1, 2e5, 4, 4, 'room', {}),
  N('vhunt', 'Variant hunters', 'Rarer versions turn up 25% more often', 'album', -1, -1, 20000, 5, 3, 'luck', { ver: .25 }),
  N('museum', 'Card museum', 'Put finished sets on exhibit for good. Their cards leave the binder, so you collect them again', 'singles', -2, -3, 3e6, 1, 1, 'room', {}, 1),
  N('chain', 'Store chain', 'Every store you supply adds 1% to sale prices, up to +50%', 'trucks', -3, 2, 5e5, 1, 1, 'room', {}, 1),
  N('trade', 'Trade night', 'Every 10 seconds, spare copies get traded for a card you are missing, up to Rare', 'want', -4, -2, 2e6, 1, 1, 'room', {}, 1), N('swap', 'Card shows', 'Trades happen twice as often', 'trade', -5, -2, 6e6, 3, 3, 'grade', { swap: 1 }),
  N('hour', 'Golden hour', 'Every golden pack gives two different boosts at once', 'eyes', 4, -2, 2e7, 1, 1, 'room', {}, 1),
  N('godp', 'Hidden fortune', '2% of packs are god packs, where every card is Holo or better', 'god', -1, -4, 1e8, 1, 1, 'room', {}, 1),
  N('twin', 'Two at a time', 'You and your crew open two packs at once', 'plant', 6, -1, 4e7, 1, 1, 'room', {}, 1)];
const SPARE = [10, 30, 90, 270, 810]; // spare copies one trade costs, by the tier of the card it gets
const NODE = Object.fromEntries(TREE.map(n => [n.id, n]));
const PRESTIGE = { sell: { n: 'Loyal regulars', d: '+50% sale prices', cost: 1 }, luck: { n: 'Lucky charm', d: '+20% luck', cost: 1 }, speed: { n: 'Veteran crew', d: '+25% crew speed', cost: 1 }, cash: { n: 'Rainy day fund', d: 'Start each rotation with ten times more cash', cost: 1, max: 8 }, away: { n: 'Trusted friend', d: 'Collect 4 more hours while away', cost: 2, max: 4 }, gem: { n: 'Gem magnet', d: '+50% gems', cost: 3 } };
// franchise: a second layer above rotation. Opening a new location pays charters and starts the shop over, apart from the binder and what lasts forever
const FRANCHISE = { brand: { n: 'Brand name', d: 'Doubles sale prices', cost: 1 }, lucky: { n: 'Lucky charter', d: '+30% luck', cost: 1 }, train: { n: 'Training program', d: '+50% crew speed', cost: 1 },
  rooms: { n: 'Same floor plan', d: 'Every room you opened stays open at each new location', cost: 3, max: 1 }, acct: { n: 'Old contacts', d: 'Keep one more distributor tier in every game', cost: 2, max: 5 },
  seed: { n: 'Seed money', d: 'Start each location with a thousand times more cash', cost: 1, max: 6 }, staff: { n: 'Transfer staff', d: 'Start each location with 5 more crew', cost: 1, max: 10 },
  broker: { n: 'Ticket broker', d: '+25% tickets from every rotation', cost: 2 }, scout: { n: 'Talent scouts', d: 'Your deck skill carries over to each new location', cost: 4, max: 1 } };
const LOCS = { tokyo: ['Tokyo', 'Japanese cards sell for three times as much'], vegas: ['Las Vegas', 'Golden packs show up three times as often, and paydays are doubled'], london: ['London', 'Classic and older sets cost half as much to unlock'],
  seattle: ['Seattle', 'Decks are twice as strong, and good finishes pay one more promo'], kiosk: ['Mall kiosk', 'Hand rips are three times as fast'], online: ['Online store', 'Stores you supply pay five times as much'],
  hub: ['Grading hub', 'Perfect 10s are twice as likely'], outlet: ['Outlet', 'Hiring costs half as much'] };
// research: projects that take real hours, keep going while the game is closed, and last forever (through rotations and new locations). h: hours for the first level, g: how much longer each level takes, need: another project first
const LAB = { market: { n: 'Market analysis', d: '+10% sale prices', h: .5, g: 1.6 }, odds: { n: 'Pack odds study', d: '+5% luck', h: .5, g: 1.6 }, flow: { n: 'Workflow study', d: '+10% crew speed', h: .5, g: 1.6 },
  archive: { n: 'Card archive', d: 'Your binder bonus grows by a fifth', h: 2, g: 1.7, max: 10 }, gold: { n: 'Golden pack tracking', d: 'Golden pack boosts last 10 seconds longer', h: 2, g: 2, max: 3 },
  scout: { n: 'Scouting reports', d: 'Tournament rounds go 20% faster', h: 3, g: 2, max: 3 }, auth: { n: 'Authentication lab', d: '+2% chance of a perfect 10', h: 3, g: 1.8, max: 5, need: 'archive' },
  grant: { n: 'Grant funding', d: 'Research runs 25% faster', h: 4, g: 2, max: 4, need: 'market' }, night: { n: 'Overnight logistics', d: 'Collect 4 more hours while away', h: 6, g: 2, max: 3, need: 'flow' },
  bench: { n: 'Another lab bench', d: 'Run one more project at a time', h: 12, g: 3, max: 2, need: 'grant' }, forecast: { n: 'Season forecast', d: 'Rotation offers one more season to pick from', h: 8, max: 1, need: 'odds' },
  prov: { n: 'Provenance records', d: 'Crown cards drop twice as often', h: 24, g: 2, max: 3, need: 'auth' } };
const SEASONS = { foil: ['Foil season', 'Foil packs have twice the luck'], bulk: ['Budget season', 'Bulk and uncommon cards sell for five times more'], grade: ['Slab season', 'Perfect 10s are twice as likely'], gold: ['Gold season', 'Golden packs show up twice as often'], crew: ['Hiring season', 'Hiring costs 40% less'], binder: ['Collector season', 'Collector points are doubled'], hits: ['Whale season', 'Ultra and better cards sell for double'], play: ['Championship season', 'Your deck is 50% stronger'] };
const JOBS = { rip: { n: 'Ripping', need: 'hire' }, rec: { n: 'Recycling', need: 'recycle' }, play: { n: 'Playtesting', need: 'play' }, grade: { n: 'Grading', need: 'grade' }, hunt: { n: 'Hunting', need: 'hunt' } }, JK = Object.keys(JOBS);
const HOT = { rush: ['Rush hour', 'Crew works 7 times faster'], fever: ['Lucky streak', '4 times luck'], payday: ['Big spender', ''], hit: ['Guaranteed hit', ''] };
const SETTIERS = [['On shelves', '#6fc3a2'], ['Back catalogue', '#5aa9f0'], ['Out of print', '#b58cf5'], ['Classic', '#ff8a4c'], ['Vintage', '#ff4f7b'], ['Legendary', '#ffd84d']];
const MILE = [.25, .5, .75, 1], MILEPTS = [1, 1, 2, 4], BOX = 6, BOXCOST = [3, 6, 12, 25, 50, 100];
// sealed product, by set tier: PREM how many times the packs' worth a box costs, GROW the most extra value a box can gain with age. AGE: seconds for 63% of that growth
const PREM = [1, 2, 4, 8, 16, 32], GROW = [.5, .75, 1, 1.5, 2, 2.5], BOXPACKS = 36, AGE = 2 * 86400, ALLOT = 1800, ALLOTT = 900; // ALLOT: seconds of play between allocations, ALLOTT: how long one lasts
// the shop floor, by shop level: what each level opens. NIGHTS: game nights you host; fee is seconds of your income, paid back NPAY times when the night ends
const FLOOR = [[1, 'Counter', 'Regulars come in with want lists'], [3, 'Game nights', 'Host events at your tables'], [5, 'Trade-ins', 'Walk-ins offer card collections'], [8, 'Café', 'Customers come in half again as often'], [12, 'Second register', 'One more customer can wait at the counter'], [16, 'Window display', 'One more display slot'], [20, 'Local legend', 'Stores you supply pay double'], [25, 'Destination shop', 'Want lists pay double'], [30, 'Institution', 'Game nights give double reputation']];
const NIGHTS = { casual: { n: 'Casual night', d: 'Open tables and pizza', lv: 3, sec: 600, fee: 60, rep: 12 }, pre: { n: 'Prerelease', d: 'Early packs, a full room', lv: 6, sec: 1800, fee: 300, rep: 50 }, launch: { n: 'Launch party', d: 'A line out the door', lv: 10, sec: 7200, fee: 1500, rep: 250 } };
const NPAY = 1.1, REQ = 75, WAIT = 240, TIN = 600, TINT = 300, FLB = .005; // seconds of play between customers, how long one waits, between trade-ins, how long one stays offered; FLB: sale prices per shop level
// card versions: a pulled card may come as a rarer version of itself. [name, bit, chance per pull, colour]; gem slabs come from perfect 10s in the grading room, not from packs
const VER = [['Reverse foil', 1, .03, '#9fe3ff'], ['Foil', 2, .008, '#ffd84d'], ['Alt art', 4, .0008, '#ff7ad9'], ['Gem 10 slab', 8, 0, '#ffffff'],
  ['Stardust', 16, 1 / 5000, '#fff3b0'], ['Nebula', 32, 1 / 20000, '#c98bff'], ['Void', 64, 1 / 80000, '#8a5cff'], ['Cosmic', 128, 1 / 300000, '#7dfcff']], VN = 5, CLASSIC = 15, PACKV = 247; // the last four are celestial. VN: versions in a master set, the plain one included (celestial ones are extra); PACKV: the bits packs can give
const ROLL = VER.filter(v => v[2] > 0).sort((a, b) => a[2] - b[2]), VMULT = { 1: 1.5, 2: 2, 4: 5, 8: 10, 16: 25, 32: 50, 64: 150, 128: 500 }; /* what a version sells for, times the card's price */ // rarest first
// the card museum: a finished set goes on exhibit and leaves the binder, to be collected again. Each exhibit level asks for one more version of every card
const MUS = [['Complete set', 'every card'], ['Reverse foils', 'every card and its reverse foil'], ['Foils', 'every card, reverse foil and foil'], ['Alt arts', 'every card, reverse foil, foil and alt art'], ['Gem slabs', 'the whole master set, gem slabs too'], ['Stardust', 'the master set, and every card in stardust'], ['Nebula', 'all of that, and every card in nebula'], ['Void', 'all of that, and every card in void'], ['Cosmic', 'all of that, and every card in cosmic']], MUSB = .005, MUSW = [0, 1, 1, 1, 1, 1, 2, 3, 4, 5]; // MUSW: points per exhibit level, times the set's tier + 1 // MUSB: sale prices per museum point
const STAND = [['Hobby shop', 0], ['Preferred', 25], ['Wholesale', 100], ['Regional', 400], ['National', 1500], ['Master distributor', 6000]]; // distributor standing: name, boxes bought
const EVENTS = [ // field: how strong the opponents are; max: highest promo tier on the prize wall
  { n: 'Locals', rounds: 3, sec: 8, field: 45, max: 1, fee: 15, pts: 3 }, { n: 'Regionals', rounds: 5, sec: 12, field: 170, max: 2, fee: 150, pts: 8 }, { n: 'Nationals', rounds: 7, sec: 16, field: 480, max: 4, fee: 1200, pts: 20 }, { n: 'Invitational', rounds: 9, sec: 24, field: 1300, max: 5, fee: 9000, pts: 60 }, { n: 'Worlds', rounds: 11, sec: 30, field: 3600, max: 5, fee: 60000, pts: 180 },
  { n: 'Prism Series', rounds: 13, sec: 36, field: 10000, max: 5, fee: 4e5, pts: 500, ver: [1, 2] }, { n: 'Masters Cup', rounds: 15, sec: 40, field: 28000, max: 5, fee: 2.5e6, pts: 1400, ver: [4, 8] },
  { n: 'Galaxy Cup', rounds: 17, sec: 45, field: 80000, max: 5, fee: 1.6e7, pts: 4000, ver: [16, 32] }, { n: 'Cosmic Open', rounds: 19, sec: 50, field: 230000, max: 5, fee: 1e8, pts: 11000, ver: [64, 128] }]; /* ver: prize cards come in these celestial versions */
const GOALS = [ // text, progress, target, cash, and a hint (text or a function of the save) for goals whose name alone is unclear
  ['Rip 3 packs', s => s.hand, 3, 15], ['Buy something in the tree', s => Object.keys(s.tree).length, 1, 25], ['Unlock a second set', () => nsets, 2, 80], ['Collect 40 different cards', () => uq, 40, 100], ['Reach 50% of any set', () => msCount(2), 1, 200], ['Hire 3 crew', s => s.crew, 3, 800], ['Win a round at a tournament', s => s.wins, 1, 1000], ['Reach a Back catalogue account', () => topAcct(), 1, 3000, 'Under Sets, meet the distributor\'s terms, then pay the fee'],
  ['Win your first locals', () => titles(0), 1, 3000], ['Open a mini set box', s => s.boxes, 1, 5000, 'Under Sets, choose Mini sets and spend collector points'], ['Unlock 10 sets', () => nsets, 10, 10000], ['Collect 300 different cards', () => uq, 300, 20000], ['License a second game', s => s.games.length, 2, 30000], ['Put a card on display', s => s.shown.length, 1, 40000, 'Open a card in your binder and choose Display it'], ['Reach an Out of print account', () => topAcct(), 2, 200000], ['Complete a whole set', () => msCount(4), 1, 500000], ['Find 3 perfect 10s', s => s.tens, 3, 500000, s => has('grade') ? 'Put crew on Grading. Some graded cards come back a perfect 10' : 'Buy the Grading room upgrade, then put crew on Grading'],
  ['Rotate the season', s => s.rot, 1, 5000, 'Open the Rotation tab in the shop once it offers tickets'], ['Win a regional', () => titles(1), 1, 1e6], ['Reach a Classic account', () => topAcct(), 3, 1e7], ['Hunt down a card', s => s.hunted, 1, 5e7, s => !has('hunt') ? 'Buy the Card hunters upgrade (after the Grading room). Hunters spend gems to find one card you pick' : !s.target ? 'Open any card in your binder and choose Hunt this card, then put crew on Hunting' : !s.job.hunt ? 'Put crew on Hunting in the shop. They spend gems from grading to find your card' : 'Your hunters are on it. Gems come from perfect 10s in grading'], ['Collect 2,000 different cards', () => uq, 2000, 1e8], ['Win nationals', () => titles(2), 1, 1e9], ['Reach a Vintage account', () => topAcct(), 4, 1e10], ['Unlock 100 sets', () => nsets, 100, 1e11], ['Own a crown card', () => crowns(), 1, 1e12, 'Crown cards are at the top of your binder. Hunt one down, or get very lucky'], ['Reach a Legendary account', () => topAcct(), 5, 1e13], ['Win the Invitational', () => titles(3), 1, 1e14], ['Collect 10,000 different cards', () => uq, 10000, 1e15], ['License all 15 games', s => s.games.length, 15, 1e15], ['Own all 15 crown cards', () => crowns(), 15, 1e18]];

// game mastery: every card pulled from a game is one xp for it. Levels have no cap; each needs about 25% more cards than the last.
const MBASE = 500, MSTEP = 1.25, MBONUS = .001; // MBONUS: sale prices per mastery level, summed over every game
const mlvOf = xp => Math.floor(Math.log(1 + xp / MBASE) / Math.log(MSTEP) + 1e-9), mxpOf = L => MBASE * (Math.pow(MSTEP, L) - 1);
const MPERKS = [[25, 'Regular', 'Its sets cost 25% less to unlock'], [50, 'Expert', 'One more card in every pack of it'], [75, 'Master', 'Its star bonus counts double'], [100, 'Legend', 'Its crown card drops ten times more often']];
// achievements: each one adds ABONUS to sale prices, for good (luck compounds too hard, see tests/balance.cjs)
const ABONUS = .003, ACH = [], ACAT = [];
const ach = (cat, id, n, d, have, need) => { if (!ACAT.includes(cat)) ACAT.push(cat); ACH.push({ cat, id, n, d, have, need }); };
const big = v => v >= 1e6 ? (v >= 1e9 ? v / 1e9 + ' billion' : v / 1e6 + ' million') : v.toLocaleString('en-US');
[100, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 200000, 300000].forEach((v, i) => ach('Collector', 'uq' + i, ['First binder', 'Getting serious', 'Four figures', 'Shoebox', 'Long boxes', 'Ten thousand', 'Card room', 'Warehouse', 'Six figures', 'Archive', 'Library of everything'][i], `Collect ${big(v)} different cards`, () => uq, v));
[1, 5, 10, 25, 50, 100, 250, 500, 1000, 2000].forEach((v, i) => ach('Completionist', 'done' + i, ['Master set', 'High five', 'Ten complete', 'Shelf of sets', 'Fifty complete', 'A hundred complete', 'Quarter thousand', 'Five hundred complete', 'A thousand complete', 'Completionist'][i], `Complete ${big(v)} ${v === 1 ? 'set' : 'sets'}`, () => msCount(4), v));
[[3, 'Holo', [10, 100, 1000, 5000]], [4, 'Ultra', [5, 50, 500, 2500]], [5, 'Chase', [1, 10, 100, 500]], [6, 'Grail', [1, 10, 50]], [7, 'Museum', [1, 5, 25]]].forEach(([t, nm, L]) => L.forEach((v, i) => ach('Big hits', `t${t}-${i}`, `${nm} ${['hunter', 'collector', 'hoarder', 'baron'][i]}`, `Own ${big(v)} different ${nm} or better cards`, () => atLeast(t), v)));
[1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12].forEach((v, i) => ach('Ripper', 'roll' + i, ['Torn wrappers', 'Busy hands', 'Pack fiend', 'A million cards', 'Ten million', 'Hundred million', 'A billion cards', 'Ten billion', 'Card mountain', 'A trillion cards'][i], `Pull ${big(v)} cards`, s => s.rolls, v));
[2, 5, 10, 15].forEach((v, i) => ach('Licences', 'lic' + i, ['Second game', 'Five games', 'Ten games', 'Every game'][i], `License ${v} card games`, s => s.games.length, v));
[1, 5, 15].forEach((v, i) => ach('Licences', 'leg' + i, ['Legendary account', 'Five legends', 'Legend of all games'][i], `Open a Legendary account in ${v} ${v === 1 ? 'game' : 'games'}`, s => Object.values(s.acct).filter(a => a >= 5).length, v));
[1, 5, 15, 30, 60].forEach((v, i) => ach('Competitor', 'ti' + i, ['First trophy', 'Five titles', 'Fifteen titles', 'Thirty titles', 'Every title'][i], `Win ${v} different ${v === 1 ? 'title' : 'titles'} (an event in a game)`, s => Object.keys(s.titles).length, v));
[1, 5, 15].forEach((v, i) => ach('Competitor', 'wo' + i, ['World champion', 'Five-time world champion', 'Champion of everything'][i], `Win Worlds in ${v} ${v === 1 ? 'game' : 'games'}`, () => titles(4), v));
[[7, 'Galaxy champion', 'Win the Galaxy Cup'], [8, 'Cosmic champion', 'Win the Cosmic Open'], [5, 'Prism champion', 'Win the Prism Series'], [6, 'Masters champion', 'Win the Masters Cup']].forEach(([l, n, d], i) => ach('Competitor', 'gx' + i, n, `${d} in any game`, () => titles(l), 1));
[100, 1000, 1e4].forEach((v, i) => ach('Competitor', 'rw' + i, ['Grinder', 'Road warrior', 'Circuit legend'][i], `Win ${big(v)} rounds`, s => s.wins, v));
[10, 100, 1000, 1e4, 1e5].forEach((v, i) => ach('Grading', 'ten' + i, ['Gem mint', 'Slab stack', 'Pop report', 'Ten thousand tens', 'Perfect forever'][i], `Get ${big(v)} perfect 10s`, s => s.tens, v));
[1, 10, 50, 200].forEach((v, i) => ach('Grading', 'hu' + i, ['Bounty', 'Tracker', 'Bloodhound', 'Card finder general'][i], `Hunt down ${v} ${v === 1 ? 'card' : 'cards'}`, s => s.hunted, v));
[10, 100, 1000, 1e4].forEach((v, i) => ach('Luck', 'gp' + i, ['Gold digger', 'Gold rush', 'Midas', 'Golden age'][i], `Catch ${big(v)} golden packs`, s => s.caught, v));
[1, 5, 10, 25, 50, 100].forEach((v, i) => ach('Seasons', 'rot' + i, ['New season', 'Five seasons', 'Ten seasons', 'Quarter century', 'Fifty seasons', 'A hundred seasons'][i], `Rotate ${v} ${v === 1 ? 'time' : 'times'}`, s => s.rotAll, v));
[1, 3, 5, 10, 15].forEach((v, i) => ach('Crowns', 'cr' + i, ['Crowned', 'Three crowns', 'Five crowns', 'Ten crowns', 'Every crown'][i], `Own ${v} crown ${v === 1 ? 'card' : 'cards'}`, () => crowns(), v));
[['2010', 'Retro'], ['2005', 'Old school'], ['2000', 'Last century'], ['1997', 'The early days']].forEach(([y, nm], i) => ach('History', 'old' + i, nm, `Complete a set released before ${y}`, () => doneBefore(y), 1));
[25, 100, 250, 500, 1000].forEach((v, i) => ach('Mastery', 'ml' + i, ['Apprentice', 'Journeyman', 'Veteran', 'Grandmaster', 'Mastery itself'][i], `Reach ${v} mastery levels across all games`, () => mtotal(), v));
MPERKS.forEach(([L, nm], i) => ach('Mastery', 'mp' + i, `${nm} of one`, `Get one game to mastery level ${L}`, () => mtop(), L));
[1, 3, 10, 25].forEach((v, i) => ach('Franchise', 'fr' + i, ['Second location', 'Small chain', 'Ten locations', 'Empire'][i], `Open ${v} new ${v === 1 ? 'location' : 'locations'}`, s => s.fr, v));
[10, 50, 250].forEach((v, i) => ach('Franchise', 'ch' + i, ['Charter member', 'Board of directors', 'Chairman'][i], `Earn ${v} charters`, s => s.chAll, v));
[100, 1000, 1e4].forEach((v, i) => ach('Trading', 'tr' + i, ['Trade night regular', 'Wheeler-dealer', 'Market maker'][i], `Trade for ${big(v)} cards`, s => s.traded, v));
[1, 10, 100].forEach((v, i) => ach('Trading', 'sg' + i, ['Off the counter', 'Regular customer', 'Singles fiend'][i], `Buy ${v} ${v === 1 ? 'single' : 'singles'}`, s => s.bought || 0, v));
[5, 25, 75, 150].forEach((v, i) => ach('Research', 're' + i, ['Lab coat', 'Published', 'Tenured', 'Nobel prize'][i], `Finish ${v} research projects`, s => Object.values(s.rs).reduce((a, b) => a + b, 0), v));
[[1, 'Silver'], [2, 'Gold'], [3, 'Platinum'], [4, 'Diamond'], [5, 'Master'], [8, 'Master 4']].forEach(([v, nm], i) => ach('League', 'dv' + i, ['Moving up', 'Gold standard', 'Platinum record', 'Diamond league', 'Master class', 'Beyond master'][i], `Reach the ${nm} division`, s => s.lgBest || 0, v));
[1, 5, 25].forEach((v, i) => ach('League', 'lw' + i, ['League champions', 'Dynasty', 'Hall of the greats'][i], `Win ${v} league ${v === 1 ? 'season' : 'seasons'}`, s => s.lgWins || 0, v));
[1, 5, 15].forEach((v, i) => ach('League', 'hf' + i, ['First inductee', 'Five legends', 'Wall of fame'][i], `Retire ${v} ${v === 1 ? 'pro' : 'pros'} to the Hall of Fame`, s => (s.hof || []).length, v));
[10, 100, 1000, 10000].forEach((v, i) => ach('Sealed', 'sb' + i, ['Sealed fresh', 'Box stacker', 'Pallet buyer', 'Warehouse club'][i], `Buy ${big(v)} sealed boxes`, s => s.sbuy || 0, v));
[1, 3, 5].forEach((v, i) => ach('Sealed', 'st' + i, ['Preferred customer', 'Regional player', 'Master distributor'][i], `Reach ${STAND[v][0]} standing with your distributor`, () => standLv(), v));
[10, 100, 1000].forEach((v, i) => ach('Sealed', 'sc' + i, ['Box breaker', 'Live break', 'Case breaker'][i], `Crack open ${big(v)} sealed boxes`, s => s.scrack || 0, v));
[1, 7, 30].forEach((v, i) => ach('Sealed', 'sa' + i, ['Overnight', 'Patient investor', 'Time capsule'][i], `Age a sealed box ${v} ${v === 1 ? 'day' : 'days'}`, s => s.sage || 0, v));
[5, 10, 20, 30].forEach((v, i) => ach('Shop floor', 'fl' + i, ['Neighbourhood shop', 'Local favourite', 'Local legend', 'Institution'][i], `Reach shop level ${v}`, () => shopLv(), v));
[10, 100, 1000, 10000].forEach((v, i) => ach('Shop floor', 'ff' + i, ['Happy customer', 'Word of mouth', 'Busy counter', 'Ten thousand smiles'][i], `Fill ${big(v)} want lists`, s => s.fl.filled, v));
[1, 10, 100].forEach((v, i) => ach('Shop floor', 'fn' + i, ['Doors open', 'Game night regular', 'A hundred nights'][i], `Host ${v} game ${v === 1 ? 'night' : 'nights'}`, s => s.fl.nights, v));
[25, 100].forEach((v, i) => ach('Shop floor', 'fb' + i, ['Best customer', 'Like family'][i], `Serve one regular ${v} times`, s => Math.max(0, ...s.fl.regs.map(P => P.loy)), v));
[1, 10, 100].forEach((v, i) => ach('Shop floor', 'ft' + i, ['Collection bought', 'Picker', 'Estate buyer'][i], `Buy ${v} ${v === 1 ? 'trade-in' : 'trade-ins'}`, s => s.fl.tins, v));
[100, 1000, 1e4, 1e5, 1e6].forEach((v, i) => ach('Versions', 'vr' + i, ['Shiny', 'Foil fan', 'Variant hunter', 'Parallel universe', 'Every printing'][i], `Collect ${big(v)} card versions`, s => s.vAll || 0, v));
[10, 100, 1000, 1e4].forEach((v, i) => ach('Versions', 'va' + i, ['Alt art', 'Gallery wall', 'Art collector', 'Artist proof'][i], `Pull ${big(v)} alt arts`, s => (s.vk || {})[4] || 0, v));
[10, 100, 1000, 1e4].forEach((v, i) => ach('Versions', 'vg' + i, ['First gem', 'Slab wall', 'Gem vault', 'Pop report king'][i], `Get ${big(v)} gem 10 slabs`, s => (s.vk || {})[8] || 0, v));
[1, 10, 100].forEach((v, i) => ach('Versions', 'vm' + i, ['Master set', 'Ten masters', 'Hundred masters'][i], `Hold ${v} master ${v === 1 ? 'set' : 'sets'} at once, every version of every card`, () => masters(), v));
[1, 10, 50, 200].forEach((v, i) => ach('Museum', 'mu' + i, ['Opening day', 'East wing', 'Grand hall', 'National museum'][i], `Put ${v} ${v === 1 ? 'set' : 'sets'} on exhibit`, s => Object.keys(s.mus || {}).length, v));
[1, 10].forEach((v, i) => ach('Museum', 'm5' + i, ['Masterpiece', 'Hall of masters'][i], `Raise ${v} ${v === 1 ? 'exhibit' : 'exhibits'} to level 5, gem slabs and all`, s => Object.values(s.mus || {}).filter(L => L >= 5).length, v));
[1, 3].forEach((v, i) => ach('Museum', 'm9' + i, ['Among the stars', 'Galaxy wing'][i], `Raise ${v} ${v === 1 ? 'exhibit' : 'exhibits'} to level 9, every card in cosmic`, s => Object.values(s.mus || {}).filter(L => L >= 9).length, v));
[[16, 'Stardust'], [32, 'Nebula'], [64, 'Void'], [128, 'Cosmic']].forEach(([b, nm], j) => [1, 25, 250].forEach((v, i) => ach('Celestial', `ce${j}-${i}`, [`First ${nm.toLowerCase()}`, `${nm} collector`, `${nm} hoard`][i], `Pull ${big(v)} ${nm.toLowerCase()} ${v === 1 ? 'card' : 'cards'}`, s => (s.vk || {})[b] || 0, v)));
[100, 1000].forEach((v, i) => ach('Museum', 'mz' + i, ['Patron', 'Benefactor'][i], `Earn ${big(v)} museum points`, () => musPts(), v));
/* the Vault: a second upgrade tree that opens after the first rotation, paid in vouchers and the other currencies, never reset */
const CUR = { vch: 'vouchers', tix: 'tickets', ch: 'charters', cp: 'collector points', gems: 'gems' }, VCOL = ['Automation', 'Team', 'Speed', 'Collection'];
const VN_ = (col, id, n, d, from, cost, g, max, fx) => ({ col, id, n, d, from, cost, g, max, fx: fx || {} });
const VT = [
  VN_(0, 'v_cur', 'Curator', 'Donates every ready set to the museum by itself', null, { vch: 3 }, 1, 1), VN_(0, 'v_tin', 'Appraiser', 'Buys walk-in collections by itself when they cost under a tenth of your cash', 'v_cur', { vch: 6, cp: 2000 }, 1, 1),
  VN_(0, 'v_halls', 'Banquet halls', 'Host one more game night at a time', 'v_host', { vch: 20, tix: 8 }, 2, 5), VN_(0, 'v_host', 'Event planner', 'Hosts the biggest game night you can afford whenever the store is free', 'v_tin', { vch: 10, tix: 5 }, 1, 1), VN_(0, 'v_hunt', 'Bounty board', 'Idle hunters go after the priciest card you are missing', 'v_host', { vch: 16, gems: 20000 }, 1, 1),
  VN_(0, 'v_vbounty', 'Crown bounties', 'Idle hunters go after the cheapest crown version you are missing, before anything else', 'v_hunt', { vch: 30, gems: 50000 }, 1, 1),
  VN_(0, 'v_crack', 'Box cutter', 'When sealed storage is full, the oldest box gets opened to make room', 'v_hunt', { vch: 25, ch: 2 }, 1, 1),
  VN_(0, 'v_show', 'Window dresser', 'Keeps your display full with the cards that give the biggest bonus', 'v_cur', { vch: 4, cp: 1000 }, 1, 1), VN_(0, 'v_lab', 'Lab manager', 'Starts the quickest research whenever a bench is free', 'v_tin', { vch: 8, cp: 3000 }, 1, 1),
  VN_(0, 'v_tour', 'Tour manager', 'Fills free tables with the biggest tournament each game can enter', 'v_host', { vch: 14, tix: 6 }, 1, 1), VN_(0, 'v_sign', 'Talent scout', 'Signs the best free agent whenever a pro table is empty', 'v_tour', { vch: 20, tix: 10 }, 1, 1),
  VN_(0, 'v_boxes', 'Box opener', 'Opens mini set boxes with collector points while you hold ten times their cost', 'v_hunt', { vch: 18, cp: 8000 }, 1, 1),
  VN_(1, 'v_coach', 'Coaching staff', 'Pros earn 50% more experience', null, { vch: 5, tix: 3 }, 1.7, 5), VN_(1, 'v_scout', 'Scouting reports', '+15% deck power', 'v_coach', { vch: 6, cp: 2000 }, 1.7, 8),
  VN_(1, 'v_sponsor', 'Sponsors', 'Tournaments pay 50% more prize money', 'v_coach', { vch: 6, gems: 8000 }, 1.7, 8), VN_(1, 'v_league', 'League office', '+25% league points', 'v_scout', { vch: 10, tix: 5 }, 1.8, 5),
  VN_(1, 'v_union', 'Staff housing', 'Crew and pro signings cost 10% less', 'v_regs', { vch: 8, cp: 2500 }, 1.8, 5),
  VN_(1, 'v_vhunt', 'Version hunters', 'Hunt any card in a version you are missing, crowns too', null, { vch: 15, gems: 20000 }, 1, 1), VN_(1, 'v_keen', 'Keen eyes', 'Version hunts need a third fewer gems', 'v_vhunt', { vch: 12, gems: 30000 }, 1.8, 6),
  VN_(1, 'v_crownv', 'Crown specialists', 'Crown hunts need half the gems', 'v_vhunt', { vch: 25, ch: 1 }, 2, 4),
  VN_(1, 'v_tix', 'Ticket broker', 'Rotations pay 20% more tickets', null, { vch: 10, tix: 5 }, 1.8, 8), VN_(1, 'v_char', 'Franchise lawyers', 'Franchises pay 25% more charters', 'v_tix', { vch: 25, ch: 2 }, 2, 5),
  VN_(1, 'v_tables', 'Pro tables', 'One more table for a signed pro', null, { vch: 5, tix: 4 }, 1.12, 40, { team: 1 }), VN_(1, 'v_arena', 'Tournament arena', 'Five more pro tables', 'v_tables', { vch: 30, tix: 10 }, 1.7, 12, { team: 5 }), VN_(1, 'v_circuit', 'Pro circuit', 'Ten more pro tables', 'v_arena', { vch: 250, ch: 3 }, 3, 3, { team: 10 }), VN_(1, 'v_bench', 'Lab bench', 'Research one more thing at a time', 'v_tables', { vch: 8, cp: 3000 }, 2.5, 3),
  VN_(1, 'v_regs', 'Bigger floor', 'Two more regulars can call your shop home', 'v_tables', { vch: 6, cp: 1500 }, 1.8, 5), VN_(1, 'v_fans', 'Fan club', '+25% reputation from regulars and game nights', 'v_regs', { vch: 8, tix: 3 }, 1.7, 8),
  VN_(2, 'v_wrist', 'Quick wrists', 'Your own packs open 25% faster', null, { vch: 4, gems: 5000 }, 1.6, 8), VN_(2, 'v_hands', 'Extra hands', 'Open one more pack at once with every rip of your own', 'v_wrist', { vch: 12, tix: 8 }, 3, 3),
  VN_(2, 'v_shift', 'Double shifts', 'Crew open 50% more packs', 'v_wrist', { vch: 6, cp: 2500 }, 1.6, 10), VN_(2, 'v_clock', 'Fast pairings', 'Tournament rounds finish 25% faster', 'v_wrist', { vch: 5, tix: 3 }, 1.6, 8), VN_(2, 'v_judge', 'Head judge', 'Tournament rounds finish twice as fast', 'v_clock', { vch: 30, ch: 1 }, 2.5, 3),
  VN_(2, 'v_grade', 'Grading line', 'Graders work 50% faster', 'v_shift', { vch: 6, gems: 6000 }, 1.6, 8), VN_(2, 'v_dogs', 'Bloodhounds', 'Hunters work 50% faster', 'v_grade', { vch: 8, gems: 12000 }, 1.6, 8),
  VN_(2, 'v_rec', 'Recycling line', 'Recyclers work 50% faster', 'v_shift', { vch: 4, cp: 1500 }, 1.6, 6), VN_(2, 'v_night', 'Night lab', 'Research finishes 25% faster', 'v_clock', { vch: 8, cp: 4000 }, 1.8, 5),
  VN_(2, 'v_pack', 'Thick packs', 'One more card in every pack', 'v_shift', { vch: 15, ch: 1 }, 2.2, 5, { pack: 1 }),
  VN_(3, 'v_ver', 'Star charts', '+25% odds of every card version', null, { vch: 4, cp: 1500 }, 1.6, 8), VN_(3, 'v_cel', 'Cosmic lens', '+50% odds of stardust, nebula, void and cosmic cards', 'v_ver', { vch: 8, gems: 10000 }, 1.7, 8),
  VN_(3, 'v_slots', 'Gallery wing', 'One more display slot', 'v_ver', { vch: 10, tix: 5 }, 2.5, 3), VN_(3, 'v_store', 'Sealed storage', 'Room for 24 more sealed boxes', 'v_slots', { vch: 6, cp: 2000 }, 1.8, 5),
  VN_(3, 'v_vprice', 'Variant market', 'Special versions sell for 25% more over the card price', 'v_ver', { vch: 6, cp: 2500 }, 1.7, 8),
  VN_(3, 'v_sd', 'Stardust sieve', 'Stardust cards turn up twice as often', 'v_cel', { vch: 10, gems: 15000 }, 1.9, 5), VN_(3, 'v_nb', 'Nebula charts', 'Nebula cards turn up twice as often', 'v_sd', { vch: 16, gems: 25000 }, 1.9, 5),
  VN_(3, 'v_vd', 'Void anchor', 'Void cards turn up twice as often', 'v_nb', { vch: 25, tix: 8 }, 2, 5), VN_(3, 'v_cs', 'Cosmic beacon', 'Cosmic cards turn up twice as often', 'v_vd', { vch: 40, ch: 2 }, 2, 5),
  VN_(3, 'v_vpress', 'Voucher press', '25% more vouchers from everything', null, { vch: 8, cp: 3000 }, 1.9, 8),
  VN_(3, 'v_mus', 'Patrons', 'Museum points count 25% more', 'v_cel', { vch: 20, ch: 1 }, 1.8, 8)];
const VNODE = Object.fromEntries(VT.map(n => [n.id, n])), VMUS = [0, 1, 1, 2, 2, 3, 5, 8, 13, 21], VCEL = { 32: 1, 64: 2, 128: 5 }, VMAST = 3;
[[1, 'Vault door', 'Buy your first Vault upgrade'], [10, 'Vault keeper', 'Own 10 Vault upgrade levels'], [40, 'Vault master', 'Own 40 Vault upgrade levels']].forEach(([v, n, d], i) => ach('Vault', 'vt' + i, n, d, s => Object.values(s.vt || {}).reduce((a, b) => a + b, 0), v));
[10, 100, 1000].forEach((v, i) => ach('Vault', 'vc' + i, ['Voucher', 'Voucher book', 'Voucher vault'][i], `Earn ${big(v)} vouchers`, s => s.vchAll || 0, v));
[10, 100, 1000].forEach((v, i) => ach('Museum', 'rs' + i, ['Restorer', 'Master restorer', 'Living museum'][i], `Collect ${big(v)} ${v === 1 ? 'set' : 'sets'} on exhibit back to complete`, s => s.rst || 0, v));
const CQV = [20, 30, 50, 80, 120, 200, 320, 500]; /* vouchers for each crown quest */
VER.forEach((v, i) => ach('Crown quests', 'cq' + i, `Crowns in ${v[0].toLowerCase()}`, `Own all 15 crown cards in ${v[0].toLowerCase()}. Pays ${CQV[i]} vouchers`, s => TOP.filter(c => s.own[c.id] && ((s.ver || {})[c.id] || 0) & v[1]).length, 15));
const ACHI = Object.fromEntries(ACH.map(a => [a.id, a]));

let progN = 0, SETS = [], byKey = new Map(), GS = [], byId = new Map(), TOP = [], S, evs = [], uq = 0, nsets = 0, perGame = [], win, md = null, qt = 0, flow = null, choreN = 0, pickT = 0, picked = null, best = null, slow = 0, vb = 0, vbT = 0, vq = 0, lastV = 0, lastR = 0, why = '', pickOk = null; // vb: what sealed boxes add to sale prices; vq: card versions held; lastV: the version the last pull gave
const tierOf = p => { let t = 0; while (t < 7 && p >= TIERS[t + 1].from) t++; return t; };
// saves: owned cards as one string, each id as the step from the last one, then .count when there is more than one, all in base 36
const packOwn = own => { let last = 0, out = []; for (const k in own) { const id = +k, n = own[k]; if (!n) continue; out.push((id - last).toString(36) + (n > 1 ? '.' + Math.floor(n).toString(36) : '')); last = id; } return out.join(' '); }; // number keys always come out in rising order
const unpackOwn = t => { const own = {}; let id = 0; if (t) for (const x of t.split(' ')) { const [d, n] = x.split('.'); id += parseInt(d, 36); own[id] = n ? parseInt(n, 36) : 1; } return own; };
const mk = (g, s, r) => ({ id: r[0], g, s, n: r[1], num: r[2], rar: r[3], p: r[4], sub: r[5], img: r[6], est: !!r[7], t: tierOf(r[4]) });
function loadIndex(sets, tops) {
  SETS = sets.map(r => ({ k: r[0], g: r[1], n: r[2], date: r[3], t: r[4], kind: r[5], size: r[6], cards: null, pool: null, have: 0, copies: 0, vh: 0, vp: 0, want: undefined })); byKey = new Map(SETS.map(s => [s.k, s])); GS = GAMES.map((_, g) => SETS.filter(s => s.g === g)); byId = new Map(); TOP = [];
  for (const [g, k, ...c] of tops) { TOP[g] = mk(g, byKey.get(k), c); byId.set(TOP[g].id, TOP[g]); }
}
function loadGame(g, data, words) { if (words) for (const [, cs] of data) for (const r of cs) { r[3] = words[r[3]]; r[5] = words[r[5]]; } // rarities and versions are stored once each
  for (const [k, cs] of data) { const s = byKey.get(k); if (!s || s.cards) continue; s.cards = cs.map(r => r[0] === TOP[g].id ? TOP[g] : mk(g, s, r)); s.size = s.cards.length; s.pool = TIERS.map(() => []); for (const c of s.cards) { byId.set(c.id, c); s.pool[c.t].push(c); } }
}
const loaded = g => GS[g].every(s => s.cards);
const img = (c, big) => String(c.img).startsWith('https') ? c.img : c.img ? `https://www.cardrush-dm.jp/data/cardrush-dm/_/${c.img}.jpg` : `https://tcgplayer-cdn.tcgplayer.com/product/${c.id}_${big ? 'in_1000x1000' : '200w'}.jpg`;
const fresh = () => ({ v: 3, cash: 0, life: 0, tix: 0, tixAll: 0, perk: {}, tree: {}, games: [], sets: {}, acct: {}, rip: 'auto', ripG: -1, own: {}, ms: {}, cp: 0, crew: 0, job: { rip: 0, rec: 0, play: 0, grade: 0, hunt: 0 }, balance: false, routes: 0, bulk: 0, foil: 0, raw: 0, rawV: 0, gems: 0, target: 0, lead: 0, shown: [], season: null, skill: {}, titles: {}, lucky: {}, ach: {}, fr: 0, ch: 0, chAll: 0, fperk: {}, loc: null, rotAll: 0, vrec: [], mr: {}, rcn: {}, rst: 0, vch: 0, vchAll: 0, vt: {}, vmk: {}, rs: {}, lab: [], auto: {}, pros: [], hof: [], fa: null, lg: null, lgBest: 0, lgWins: 0, pid: 0, vault: [], sbuy: 0, scrack: 0, sage: 0, alloc: null, allocAt: 300, fl: flFresh(), ver: {}, mus: {}, vAll: 0, vk: {}, mx: {}, mlv: {}, events: [], again: [], traded: 0, wins: 0, boxes: 0,
  hand: 0, cd: 0, rolls: 0, foils: 0, tens: 0, hunted: 0, caught: 0, rot: 0, bestTier: -1, goal: 0, pulls: [], rush: 0, fever: 0, hotAt: 60, hot: null, rc: 0, rr: 0, played: 0, won: false, mute: false, news: 3, at: Date.now() });
function begin(save) { // every licensed game must be loaded first
  const f = fresh(); let s = save; const old = s && s.v < 3;
  if (old) s = { own: s.own || {}, games: s.games || [], mute: !!s.mute, cash: 100, bestTier: s.bestTier ?? -1 }; // older saves keep their cards and licences
  S = Object.assign(f, s || {}); S.v = 3; S.job = Object.assign({ rip: 0, rec: 0, play: 0, grade: 0, hunt: 0 }, S.job); S.shown = S.shown.filter(id => byId.has(id)); S.pulls = S.pulls.filter(p => byId.has(p[0])); if (S.target && !byId.has(S.target)) S.target = 0;
  if (!Array.isArray(S.events)) S.events = []; if (S.event) S.events.push(S.event); delete S.event; if (s && !s.lucky) S.lucky = Object.fromEntries(Object.keys(S.titles).map(k => [k, 1])); if (!Array.isArray(S.again) || typeof S.again[0] === 'number') S.again = S.again && S.again.length ? [S.again] : []; // saves from before the pro team had one event and one repeat
  for (const k in S.sets) if (!byKey.has(k) || byKey.get(k).kind) delete S.sets[k]; if (!['auto', 'best', 'mix'].includes(S.rip) && !S.sets[S.rip]) S.rip = 'auto'; for (const g of S.games) if (!GS[g].some(s => S.sets[s.k])) S.sets[firstSet(g).k] = 1;
  evs = []; win = { cash: 0, rolls: 0, t: 0 }; qt = slow = vbT = 0; if (!Array.isArray(S.vault)) S.vault = []; S.vault = S.vault.filter(x => x && byKey.has(x.k) && byKey.get(x.k).cards && x.n > 0); if (S.alloc && !byKey.has(S.alloc.k)) S.alloc = null; if (!S.ver || typeof S.ver !== 'object') S.ver = {}; if (!S.mus || typeof S.mus !== 'object') S.mus = {}; for (const k in S.mus) if (!byKey.has(k)) delete S.mus[k]; if (!S.vk || typeof S.vk !== 'object') S.vk = {}; if (s && (S.tv || 0) < 2) { const mv = o => { if (!o) return; for (const [a, b] of [[6, 8], [5, 7]]) for (const k of Object.keys(o)) { const [g, l] = k.split('-'); if (+l === a) { o[g + '-' + b] = o[k]; delete o[k]; } } }; mv(S.titles); mv(S.lucky); for (const E of S.events) if (E.l >= 5) E.l += 2; for (const A of S.again) if (A[1] >= 5) A[1] += 2; } S.tv = 2; /* two tiers went in below the Galaxy Cup */
  for (const k of ['vt', 'vmk', 'mr', 'rcn']) if (!S[k] || typeof S[k] !== 'object') S[k] = {}; S.vrec = Array.isArray(S.vrec) ? S.vrec.filter(x => Array.isArray(x) && byId.has(x[0])) : []; for (const k in S.vt) if (!VNODE[k]) delete S.vt[k];
  S.fl = Object.assign(flFresh(), S.fl || {}); S.fl.reqs = S.fl.reqs.filter(q => S.games.includes(q.g)); if (S.fl.ti && !(S.fl.ti.ids || []).every(id => byId.has(id))) S.fl.ti = null; if (S.fl.night) S.fl.ns = [S.fl.night]; delete S.fl.night; S.fl.ns = (S.fl.ns || []).filter(N => NIGHTS[N.k]); if (S.fl.again && !NIGHTS[S.fl.again[0]]) S.fl.again = null;
  dirty(); recount(); reBonus(); if (s && s.rotAll == null) S.rotAll = S.rot || 0; if (s && !s.mx) for (const g of S.games) S.mx[g] = perGame[g] * 5; for (const g in S.mx) S.mlv[g] = mlvOf(S.mx[g]); if (old) { for (const x of SETS) miles(x, true); evs = []; } if (s && !s.pros && lv('team')) { agents(); for (let i = 0; i < lv('team') && S.fa.length; i++) { const A = S.fa.shift(); S.pros.push(Object.assign({ id: ++S.pid, sn: 0 }, A)); } agents(); } /* saves from before named pros: one free pro per table they had */ return S;
}
const tierN = Array(8).fill(0), atLeast = t => tierN.slice(t).reduce((a, b) => a + b, 0); // different cards owned, by tier
function recount() { starC.length = 0; uq = 0; tierN.fill(0); perGame = GAMES.map(() => 0); for (const x of SETS) { x.have = x.copies = x.vh = x.vp = 0; x.want = undefined; } vq = 0; for (const id in S.own) { const c = byId.get(+id); if (c) { uq++; perGame[c.g]++; c.s.have++; c.s.copies += S.own[id]; tierN[c.t]++; } } for (const id in S.ver) { const c = byId.get(+id), m = S.ver[id]; if (c && S.own[id] && c !== TOP[c.g]) { const b = bits(m); c.s.vh += bits(m & CLASSIC); c.s.vp += bits(m & PACKV); vq += b; } } nsets = Object.keys(S.sets).length; }
const bits = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };
const firstSet = g => { const L = GS[g].filter(s => s.kind === 0 && s.t === 0 && s.size >= 40 && s.size <= 300); return (L.length ? L : GS[g].filter(s => s.kind === 0)).reduce((a, s) => s.date > a.date ? s : a); };
const uniq = () => uq, setCount = () => nsets, total = g => GS[g].reduce((a, s) => a + s.size, 0), crowns = () => TOP.filter(c => S.own[c.id]).length, msCount = n => { let k = 0; for (const x in S.ms) if (S.ms[x] >= n) k++; return k; };
const acct = g => S.acct[g] || 0, topAcct = () => Math.max(0, ...Object.values(S.acct)), titles = l => { let n = 0; for (const k in S.titles) if (+k.split('-')[1] === l) n++; return n; };
const gmDone = g => GS[g].reduce((a, s) => a + ((S.ms[s.k] || 0) >= 3 ? 1 : 0), 0), starNeed = (g, i) => Math.max(i + 1, Math.ceil(GS[g].length * STARS[i])), starC = [], stars = g => { if (starC[g] >= 0) return starC[g]; const d = gmDone(g); let n = 0; while (n < 5 && d >= starNeed(g, n)) n++; return starC[g] = n; };
const mlv = g => S.mlv[g] || 0, mtotal = () => { let n = 0; for (const g in S.mlv) n += S.mlv[g]; return n; }, mtop = () => Math.max(0, ...Object.values(S.mlv)), nach = () => Object.keys(S.ach).length;
const doneBefore = y => { let n = 0; for (const k in S.ms) if (S.ms[k] >= 4) { const s = byKey.get(k); if (s && s.date && s.date < y) n++; } return n; };
const fp = k => S.fperk[k] || 0, at = k => S.loc === k, jp = s => /japanese/i.test(s.n) || s.g === 7 || s.g === 8 || s.g === 10; // charter perks, the location, Japanese sets (Duel Masters, Union Arena and Weiss Schwarz are Japanese games)
const vlv = k => S.vt[k] || 0, vhas = k => vlv(k) > 0, vtOpen = () => S.rotAll > 0 || S.fr > 0, vchGive = n => { n *= 1 + .25 * vlv('v_vpress'); S.vch += n; S.vchAll += n; }, vtCost = id => { const n = VNODE[id], L = vlv(id), o = {}; for (const k in n.cost) o[k] = Math.ceil(n.cost[k] * Math.pow(n.g, k === 'vch' ? L : L * .6)); return o; }, vtReady = id => { const n = VNODE[id]; return !!n && vtOpen() && vlv(id) < n.max && (!n.from || vhas(n.from)); }, canVt = id => vtReady(id) && Object.entries(vtCost(id)).every(([k, v]) => S[k] >= v);
const rl = k => S.rs[k] || 0, lv = k => S.tree[k] || 0, has = k => lv(k) > 0, pk = k => S.perk[k] || 0;
const DISPV = { 0: 1, 1: 1.1, 2: 1.2, 4: 1.5, 8: 1.75, 16: 2, 32: 2.5, 64: 3.5, 128: 5 }, topVer = c => { const m = (S.ver || {})[c.id] || 0; for (let b = 128; b >= 1; b >>= 1) if (m & b) return b; return 0; }, showBonus = c => PERKS[GAMES[c.g].k][1] * .5 * (c.t + 1) * DISPV[topVer(c)]; /* a rarer version on display gives a bigger bonus */
function verOdds() { const c = 1 + .5 * vlv('v_cel'), o = { 16: c * (1 + vlv('v_sd')), 32: c * (1 + vlv('v_nb')), 64: c * (1 + vlv('v_vd')), 128: c * (1 + vlv('v_cs')) }; return o; } /* each celestial version's odds multiplier */
function verPrice() { const k = 1 + .25 * vlv('v_vprice'), o = { 0: 1 }; for (const b in VMULT) o[b] = 1 + (VMULT[b] - 1) * k; return o; }
const vevOf = M => { let e = 1; for (const v of ROLL) e += Math.min(1, v[2] * (M.vb[v[1]] || 1) * M.ver) * (M.vm[v[1]] - 1); return e; }; /* the average price lift from versions, for crew batches */
function mod() {
  if (md) return md; const f = {}; const add = (k, v) => f[k] = (f[k] || 0) + v; for (const n of TREE) if (lv(n.id)) for (const k in n.fx) add(k, n.fx[k] * lv(n.id)); for (const n of VT) if (vlv(n.id)) for (const k in n.fx) add(k, n.fx[k] * vlv(n.id));
  const b = k => 1 + (f[k] || 0), g = {}; for (const i of S.games) { const k = GAMES[i].k; g[k] = (g[k] || 0) + stars(i) * PERKS[k][1] * (mlv(i) >= 75 ? 2 : 1); } for (const id of S.shown) { const c = byId.get(id), k = GAMES[c.g].k; g[k] = (g[k] || 0) + showBonus(c); }
  const p = k => 1 + (g[k] || 0), se = k => S.season === k, bind = .03 * Math.sqrt(uq) * (b('binder') + .2 * rl('archive')), tro = 1 + .03 * Object.keys(S.lucky).length;
  md = { sell: b('sell') * p('sell') * (1 + .5 * pk('sell')) * (1 + bind) * (1 + .05 * S.tixAll) * (1 + (has('chain') ? Math.min(.5, .01 * S.routes) : 0)) * (1 + MBONUS * mtotal()) * (1 + ABONUS * nach()) * (1 + .02 * S.chAll) * Math.pow(2, fp('brand')) * (1 + .1 * rl('market')) * (1 + .1 * S.lgBest + .05 * hofBonus()) * (1 + vb) * (1 + FLB * (shopLv() - 1)) * (1 + MUSB * musPts() * (1 + .25 * vlv('v_mus'))), bind, luck: b('luck') * p('luck') * tro * (1 + .3 * fp('lucky')) * (1 + .2 * pk('luck')) * (1 + .05 * rl('odds')) * (S.fever > 0 ? 4 : 1), speed: b('speed') * p('speed') * (1 + .25 * pk('speed')) * (1 + .5 * fp('train')) * (1 + .1 * rl('flow')) * (S.rush > 0 ? 7 : 1),
    pack: (5 + (f.pack || 0)) * (has('twin') ? 2 : 1), team: 1 + (f.team || 0) + (S.lgBest >= 4 ? 1 : 0) + (S.lgBest >= 5 ? 1 : 0), trades: has('trade') ? .1 * Math.pow(2, f.swap || 0) : 0, boost: 30 + 10 * rl('gold'), rsec: (1 - .2 * rl('scout')) / ((1 + .25 * vlv('v_clock')) * Math.pow(2, vlv('v_judge'))), handT: 2.4 / (b('hand') * p('hand') * (at('kiosk') ? 3 : 1) * (1 + .25 * vlv('v_wrist'))), hands: 1 + vlv('v_hands'), ripx: 1 + .5 * vlv('v_shift'), cel: 1 + .5 * vlv('v_cel'), vb: verOdds(), vm: verPrice(), vev: 0, foil: 3 * b('foil') * p('foil') * (se('foil') ? 2 : 1), rec: b('rec') * (1 + .5 * vlv('v_rec')), gspd: b('gspd') * (1 + .5 * vlv('v_grade')), gradeval: b('gradeval') * p('gradeval'), ten: Math.min(.75, (.1 + (f.ten || 0) + (g.ten || 0) + .02 * rl('auth')) * (se('grade') ? 2 : 1) * (at('hub') ? 2 : 1)), hunt: b('hunt') * (1 + .5 * vlv('v_dogs')), haggle: 1 - (f.haggle || 0),
    cheap: Math.max(.1, (1 - .1 * vlv('v_union')) * (at('outlet') ? .5 : 1) * (1 - (f.cheap || 0)) * (1 - Math.min(.6, g.cheap || 0)) * (se('crew') ? .6 : 1)), hot: b('hot') * (se('gold') ? 2 : 1) * (at('vegas') ? 3 : 1), away: .5 + (f.away || 0), ver: b('ver') * (1 + .25 * vlv('v_ver')), slots: has('display') ? 3 + (f.slots || 0) + (flHas(16) ? 1 : 0) + vlv('v_slots') : 0, gem: 1 + .5 * pk('gem'), cp: b('cp') * (se('binder') ? 2 : 1) * (1 + .01 * (S.rst || 0)), route: b('route') * (at('online') ? 5 : 1) * (1 + .2 * standLv()) * (flHas(20) ? 2 : 1), terms: 1 - (f.terms || 0), deck: b('deck') * (1 + .15 * vlv('v_scout')) * (se('play') ? 1.5 : 1) * (at('seattle') ? 2 : 1), promo: (f.promo || 0) + (at('seattle') ? 1 : 0) }; md.vev = vevOf(md); return md;
}
const dirty = () => { md = mineC = null; picked = best = null; };
// --- rolling
// New sets hardly ever hold big cards: each step above Rare is scaled by the age of the set, so older sets have better odds.
const ageOdds = a => TUNE.A + (1 - TUNE.A) * a / 5;
const odds = (L, a = 0) => { const w = TIERS.map((t, i) => t.w * Math.pow(L, i * TUNE.X) * Math.pow(ageOdds(a), Math.max(0, i - 2))), s = w.reduce((a, b) => a + b); return w.map(x => x / s); };
const near = (s, t) => { for (let i = t; i >= 0; i--) if (s.pool[i].length) return i; for (let i = t + 1; i < 8; i++) if (s.pool[i].length) return i; return 0; }; // sets without cheap cards start at their cheapest tier
function one(s, t, keep = .002) { if (mlv(s.g) >= 100) keep *= 10; keep *= Math.pow(2, rl('prov')); const P = s.pool[near(s, t)], c = P[Math.random() * P.length | 0]; if (c !== TOP[s.g] || Math.random() < keep || s.cards.length < 2) return c; const r = s.cards[Math.random() * s.cards.length | 0]; return r === c ? s.cards.find(x => x !== c) : r; } // crown cards almost never drop
const cheapFirst = L => L.map(c => [c === TOP[c.g] ? 1e9 : -Math.log(1 - Math.random()) / Math.sqrt(TIERS[c.t].w), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]); // shuffled, but dear cards tend to come last
const tierRoll = (L, a) => { const o = odds(L, a); let r = Math.random(), t = 0; while (t < 7 && (r -= o[t]) > 0) t++; return t; };
const roll = (s, L) => one(s, tierRoll(L, s.t));
const setEV = s => s.ev || (s.cards ? s.ev = odds(1, s.t).reduce((a, p, t) => { const P = s.pool[near(s, t)].filter(c => c !== TOP[s.g]); return a + p * (P.length ? P.reduce((x, c) => x + c.p, 0) / P.length : 0); }, 0) : 0); // average price of a card from this set
let mineC = null; const mine = () => mineC || (mineC = Object.keys(S.sets).map(k => byKey.get(k)).filter(s => s.cards));
const bestSet = () => best || (best = mine().reduce((a, s) => !a || setEV(s) > setEV(a) ? s : a, null));
const fillTo = () => Math.min(1, Math.max(.1, +S.fill || 1)); // how full Fill my binder takes each set
const gap = s => s.size - s.have - (TOP[s.g].s === s && !S.own[TOP[s.g].id] ? 1 : 0); // cards a set still misses that packs can give (the crown almost never drops)
function ripSet() { // which set is being ripped right now
  if (byKey.has(S.rip) && S.sets[S.rip]) return byKey.get(S.rip); if (S.rip === 'best') return bestSet(); const L = mine(); if (S.rip === 'mix') return L[Math.random() * L.length | 0];
  if (picked && pickT > S.played && (!pickOk || pickOk(picked))) return picked; pickT = S.played + 20; /* the pick is kept for up to 20 s, but dropped the moment its reason no longer holds */
  const foc = musOpen() ? S.ffoc || 'auto' : 'auto'; if (foc === 'museum') { const G = new Map(); for (const s of L) { const g = musGapP(s); if (g > 0) G.set(s, g); } if (G.size) { const p = [...G.keys()].sort((a, b) => musLv(a) - musLv(b) || G.get(a) - G.get(b) || a.t - b.t)[0], pl = musLv(p); why = 'museum'; pickOk = s => musLv(s) === pl && musGapP(s) > 0; return picked = p; } }
  if (foc === 'restore') { const R2 = L.filter(s => S.mus[s.k] && gap(s) > 0); if (R2.length) { why = 'restore'; pickOk = s => gap(s) > 0; return picked = R2.sort((a, b) => gap(a) / a.size - gap(b) / b.size || a.t - b.t)[0]; } } /* the exhibit closest to complete again first */
  if (foc === 'new') { const N2 = L.filter(s => !S.mus[s.k] && gap(s) > 0); if (N2.length) { why = 'fill'; pickOk = s => gap(s) > 0; return picked = N2.sort((a, b) => a.t - b.t || gap(a) - gap(b))[0]; } } /* sets never donated, every card */
  const X = fillTo(), f = s => 1 - gap(s) / s.size, E = L.filter(s => S.mus[s.k]), N = L.filter(s => !S.mus[s.k]), lo = Math.min(X, .75) - 1e-9, O = N.filter(s => f(s) < lo); why = 'fill'; pickOk = s => f(s) < lo; if (O.length) return picked = O.sort((a, b) => a.t - b.t || f(b) - f(a))[0]; /* every set to 75% (or the slider, if lower), lowest tier and closest to done first; sets on exhibit wait */
  if (X >= 1 && musOpen()) { const G = new Map(); for (const s of L) { const g = musGapP(s); if (g > 0) G.set(s, g); } if (G.size) { const M = [...G.keys()].sort((a, b) => musLv(a) - musLv(b) || G.get(a) - G.get(b) || a.t - b.t), p = M[0], pl = musLv(p); why = 'museum'; pickOk = s => musLv(s) === pl && musGapP(s) > 0; return picked = p; } } /* at 100% with the museum open: what the next museum level needs, lowest level first, closest to ready first */
  const F = N.filter(s => f(s) < X - 1e-9); pickOk = s => f(s) < X - 1e-9; if (F.length) return picked = F.sort((a, b) => gap(a) - gap(b) || a.t - b.t)[0]; const FE = E.filter(s => f(s) < X - 1e-9); why = 'exhibit'; if (FE.length) return picked = FE.sort((a, b) => gap(a) - gap(b) || a.t - b.t)[0];
  const V = X >= 1 ? L.filter(s => pGap(s) > 0) : []; why = V.length ? 'versions' : 'earn'; pickOk = V.length ? s => pGap(s) > 0 : null; return picked = V.length ? V.sort((a, b) => pGap(a) - pGap(b) || a.t - b.t)[0] : bestSet(); /* then every version packs can give, closest set first; past the slider, the best earner */
}
const worth = c => c.p * mod().sell * (S.season === 'bulk' && c.t < 2 ? 5 : S.season === 'hits' && c.t > 3 ? 2 : 1) * (S.loc === 'tokyo' && jp(c.s) ? 3 : 1);
function miles(s, quiet) { const f = s.have / s.size; let m = S.ms[s.k] || 0; while (m < 4 && f >= MILE[m]) { S.cp += MILEPTS[m] * (s.t + 1) * mod().cp; m++; S.ms[s.k] = m; starC[s.g] = -1; md = null; if (m >= 3) picked = null; if (!quiet && (m === 2 || m === 4)) evs.push({ e: 'mile', s, m }); }
  if (S.mus[s.k] && m >= 4) { let r = S.mr[s.k] || 0; while (r < 4 && f >= MILE[r]) { const n = S.rcn[s.k] || 0; S.cp += MILEPTS[r] * (s.t + 1) * mod().cp * (1 + musLv(s)) * (1 + .5 * n); r++; S.mr[s.k] = r; if (r >= 3) picked = null; if (r === 4) { S.rcn[s.k] = n + 1; S.rst = (S.rst || 0) + 1; vchGive(1); md = null; } if (!quiet && (r === 2 || r === 4)) evs.push({ e: 'mile', s, m: r, again: true, n: S.rcn[s.k] || 0 }); } } } /* a set on exhibit pays its milestones again each time, more for higher museum levels and for every restoration; a full one is a restoration: +1% collector points for good */ /* a set on exhibit pays its milestones again each time it is collected again */
function log(c, w = 1, quiet, free) { // add w copies of a card
  const isNew = !S.own[c.id]; S.own[c.id] = (S.own[c.id] || 0) + w; c.s.copies += w; if (isNew && c.s.want === c) c.s.want = undefined; if (!free) { S.rolls += w; S.bulk += w; if (c.t >= 2) { S.raw += w; S.rawV += c.p * w; } }
  if (!free) S.mx[c.g] = (S.mx[c.g] || 0) + w; if (isNew) { uq++; perGame[c.g]++; c.s.have++; tierN[c.t]++; if (md && uq % 20 === 0) md = null; miles(c.s, quiet === 2); } if (c.t > S.bestTier) S.bestTier = c.t;
  lastV = lastR = 0; if (!free) { let r = Math.random() / mod().ver; const vb = mod().vb; for (const v of ROLL) if ((r -= v[2] * (vb[v[1]] || 1)) < 0) { lastR = v[1]; if (addVer(c, v[1])) { lastV = v[1]; if (VCEL[lastV]) vchGive(VCEL[lastV]); if (lastV >= 4) { S.vrec.unshift([c.id, lastV]); if (S.vrec.length > 20) S.vrec.pop(); } if (!quiet && (lastV >= 64 || (lastV === 4 || lastV === 32) && c.t >= 5)) evs.push({ e: 'ver', c, b: lastV }); } break; } } /* one roll per pull, whatever the copy count */
  if (c.t >= 3 || isNew) { S.pulls.unshift([c.id, isNew ? 1 : 0]); if (S.pulls.length > 20) S.pulls.pop(); }
  if (!quiet && (c.t >= 6 || (c.t >= 5 && isNew))) evs.push({ e: 'hit', c, isNew }); return isNew;
}
const earn = v => { S.cash += v; S.life += v; win.cash += v; };
function poisson(m) { if (m > 30) { let z = 0; for (let i = 0; i < 12; i++) z += Math.random(); return Math.max(0, Math.round(m + (z - 6) * Math.sqrt(m))); } const L = Math.exp(-m); let k = 0, p = Math.random(); while (p > L) { k++; p *= Math.random(); } return k; }
function batch(n, L, cap = 12, quiet) { // roll about n cards at once; common tiers are sampled so any speed stays cheap
  const s = ripSet(); if (!s) return { cash: 0, cnt: 0 }; n *= packOf(s) / mod().pack; /* mastery Expert: a bigger pack for that game */ const o = odds(L, s.t); let cash = 0, cnt = 0; for (let t = 0; t < 8; t++) { const k = poisson(n * o[t]); if (!k) continue; const m = Math.min(k, t >= 5 ? Math.max(cap, 60) : cap), w = k / m; cnt += k; for (let i = 0; i < m; i++) { const c = one(s, t); log(c, Math.floor(w) + (Math.random() < w % 1 ? 1 : 0) || 1, quiet); cash += worth(c) * w * mod().vev; if (Math.random() < .3 || !flow || c.t > 3) flow = c; } }
  earn(cash); win.rolls += cnt; return { cash, cnt };
}
const packOf = s => mod().pack + (mlv(s.g) >= 50 ? (has('twin') ? 2 : 1) : 0); // cards per pack of this set
const godCard = (s, L) => one(s, Math.max(3, tierRoll(L, s.t))); // a card from a god pack: Holo or better
function godBatch(n, L) { const s = ripSet(); if (!s || n <= 0) return; n *= packOf(s) / mod().pack; const m = Math.min(60, Math.ceil(n)), w = n / m; let cash = 0; for (let i = 0; i < m; i++) { const c = godCard(s, L); log(c, Math.floor(w) + (Math.random() < w % 1 ? 1 : 0) || 1); cash += worth(c) * w * mod().vev; } earn(cash); win.rolls += n; }
function handRip(min = 0) { // one pack, shown card by card
  if (S.cd > 0 && !min) return null; const s = ripSet(); if (!s) return null; if (!min) S.cd = mod().handT; S.hand++; const out = [], f = S.foil >= 1 && has('recycle'); if (f) { S.foil--; S.foils++; } const L = mod().luck * (f ? mod().foil : 1), god = has('godp') && Math.random() < .02;
  for (let i = 0, k = packOf(s) * (min ? 1 : mod().hands); i < k; i++) { const c = min && !i ? one(s, Math.max(min, tierRoll(L * 3, s.t))) : god ? godCard(s, L) : roll(s, L), isNew = log(c, 1, true), v = worth(c) * mod().vm[lastR]; earn(v); win.rolls++; out.push({ c, isNew, v, ver: lastV }); } return { cards: out.sort((a, b) => a.c.p - b.c.p), foil: f, god, s };
}
// --- distributor
const taper = (g, n, at, late) => Math.pow(g, Math.max(0, Math.min(n, at))) * Math.pow(late, Math.max(0, n - at)); // steep growth that eases off late, so the ending stays in reach
const tierCost = (ev, t) => nice(Math.max(15, ev * TUNE.S0 * Math.pow(TUNE.S, Math.pow(t, TUNE.Q)) * (1 + nsets * .1) * mod().terms)), setCost = s => { const m = (mlv(s.g) >= 25 ? .75 : 1) * (at('london') && s.t >= 3 ? .5 : 1); return m < 1 ? nice(tierCost(setEV(s), s.t) * m) : tierCost(setEV(s), s.t); };
const canSet = s => s.kind === 0 && !S.sets[s.k] && S.games.includes(s.g) && s.t <= acct(s.g);
function buySet(k) { const s = byKey.get(k); if (!s || !canSet(s) || !pay(setCost(s))) return false; S.sets[k] = 1; nsets++; dirty(); return true; }
function acctNeed(g) { // what the distributor wants before the next account level
  const a = acct(g); if (a >= 5) return null; const B = GS[g].filter(s => s.kind === 0), here = B.filter(s => s.t === a), open = B.filter(s => S.sets[s.k]); const n = B.filter(s => s.t === a + 1); // young games have empty tiers, which still cost what a plain set of that age would
  const fee = nice(TUNE.F * (n.length ? Math.min(...n.map(setCost)) : tierCost(2, a + 1))), sets = Math.min(3, here.length), half = Math.min(1 + a, B.filter(s => s.t <= a).length); return { level: a + 1, fee, sets, setsHave: Math.min(sets, here.filter(s => S.sets[s.k]).length), half, halfHave: Math.min(half, open.filter(s => (S.ms[s.k] || 0) >= 2).length) };
}
function upAcct(g) { const n = acctNeed(g); if (!n || n.setsHave < n.sets || n.halfHave < n.half || !pay(n.fee)) return false; S.acct[g] = n.level; return true; }
const routeCost = () => Math.ceil(600 * Math.pow(TUNE.W, S.routes)), routeRate = () => bestSet() ? .25 * setEV(bestSet()) * mod().sell * mod().route * .6 : 0;
const buyRoute = () => has('supply') && pay(routeCost()) && (S.routes++, md = null, true), routeQuote = n => quote(n, i => Math.ceil(600 * Math.pow(TUNE.W, S.routes + i))), hireQuote = n => quote(n, i => Math.ceil(400 * Math.pow(TUNE.H, S.crew + i) * mod().cheap)), buyMany = (n, f) => { let k = 0; while ((!n || k < n) && k < 1000 && f()) k++; return k; };
const quote = (n, cost) => { let k = 0, c = 0; while (k < 1000) { const x = cost(k); if (n ? k >= n : c + x > S.cash) break; c += x; k++; } return { k: Math.max(1, k), c: k ? c : cost(0) }; }; /* n of them, or as many as you can afford (n = 0): how many and the total */ // the store chain bonus counts stores
// --- sealed product: booster boxes from the distributor. Held, they gain value on real time and add to sale prices; cracked, the longer they sat the luckier they rip
const standLv = () => { let i = 0; while (i < 5 && (S.sbuy || 0) >= STAND[i + 1][1]) i++; return i; }; // each level: room for 12 more boxes, 4% off, +20% from stores
const sealOpen = () => has('sealed') || S.vault.length > 0 || !!S.alloc, vaultCap = () => 12 * (1 + lv('stock') + standLv()) + 24 * vlv('v_store'), vaultN = () => S.vault.reduce((a, x) => a + x.n, 0);
const grow = (age, t) => 1 + GROW[t] * (1 - Math.exp(-age / AGE)); // a box's value against a fresh one; age is already sped up by climate control
const boxPrice = (s, list) => nice(Math.max(1, BOXPACKS * packOf(s) * setEV(s) * mod().sell * PREM[s.t] * (list ? 1 : 1 - .04 * standLv()))); // list: the market price, before your standing discount
const lotSet = x => byKey.get(x.k), boxValue = x => boxPrice(lotSet(x), true) * grow(x.age, lotSet(x).t), boxBonus = x => .001 * (lotSet(x).t + 1) * grow(x.age, lotSet(x).t); // a box's bonus to sale prices
function reBonus() { vb = 0; for (const x of S.vault) vb += x.n * boxBonus(x); md = null; }
const vaultBonus = () => vb, vaultWorth = () => S.vault.reduce((a, x) => a + x.n * boxValue(x), 0);
function addBoxes(s, n, p) { // into the vault, as many as fit and the cash allows
  n = Math.min(n, vaultCap() - vaultN(), Math.floor(S.cash / p)); if (!(n >= 1)) return 0; n = Math.floor(n); const L = standLv(); S.cash -= n * p; S.sbuy = (S.sbuy || 0) + n;
  const x = S.vault.find(x => x.k === s.k && x.age < 60); if (x) { x.n += n; x.paid += n * p; } else S.vault.push({ k: s.k, n, age: 0, paid: n * p }); reBonus(); if (standLv() > L) evs.push({ e: 'stand', L: standLv() }); return n; }
const canBox = s => has('sealed') && s && s.kind === 0 && !!S.sets[s.k] && !!s.cards;
const buyBox = (k, n = 1) => { const s = byKey.get(k); return canBox(s) ? addBoxes(s, n, boxPrice(s)) : 0; };
function sellBoxes(i, n = Infinity) { // at 90% of what they are worth now; only the profit counts toward tickets
  const x = S.vault[i]; if (!x) return 0; n = Math.min(n, x.n); const v = n * boxValue(x) * .9, cost = x.paid * n / x.n; S.cash += v; S.life += Math.max(0, v - cost); x.paid -= cost; x.n -= n; if (!x.n) S.vault.splice(i, 1); reBonus(); return v; }
function crack(i, n = 1) { // open boxes straight from the vault, with luck that grows with their age
  const x = S.vault[i], s = x && lotSet(x); if (!s || !s.cards) return null; n = Math.min(n, x.n, 50); const g = grow(x.age, s.t), L = mod().luck * g * g, out = []; let cash = 0, fresh = 0;
  for (let k = n * BOXPACKS * packOf(s); k > 0; k--) { const c = one(s, tierRoll(L, s.t)), isNew = log(c, 1, true); if (isNew) fresh++; cash += worth(c) * mod().vm[lastR]; out.push({ c, isNew, ver: lastV }); }
  earn(cash); win.rolls += out.length; x.paid -= x.paid * n / x.n; x.n -= n; if (!x.n) S.vault.splice(i, 1); S.scrack = (S.scrack || 0) + n; reBonus();
  const top = out.filter(o => o.isNew || o.c.t >= 3).sort((a, b) => b.c.p - a.c.p); return { s, n, luck: g * g, cash, cnt: out.length, fresh, cards: (top.length ? top : out.sort((a, b) => b.c.p - a.c.p)).slice(0, 18) }; }
function sealTick(sec) { // real time, the whole time away included
  if (!S.vault.length) return; const f = 1 + .3 * lv('climate'); let m = 0; for (const x of S.vault) { x.age += sec * f; if (x.age > m) m = x.age; } if (m / 86400 > (S.sage || 0)) S.sage = m / 86400; if ((vbT += sec) >= 30 || sec >= 30) { vbT = 0; reBonus(); } }
function allotTick(dt) { // allocations: every half hour of play, a few boxes of an older set, up to one tier past the account
  if (!has('allot')) return; if (S.alloc) { if ((S.alloc.t -= dt) <= 0) S.alloc = null; return; } if ((S.allocAt = (S.allocAt ?? 300) - dt) > 0 || !S.games.length) return; S.allocAt = ALLOT;
  const g = S.games[Math.random() * S.games.length | 0], top = Math.min(5, acct(g) + 1), t = Math.random() < .5 ? top : Math.floor(Math.random() * (top + 1)); let L = GS[g].filter(s => s.kind === 0 && s.t === t && s.cards); if (!L.length) L = GS[g].filter(s => s.kind === 0 && s.t <= top && s.cards); if (!L.length) return;
  const s = L[Math.random() * L.length | 0]; S.alloc = { k: s.k, n: 2 + standLv(), t: ALLOTT }; evs.push({ e: 'alloc', s, n: S.alloc.n }); }
const allocPrice = () => S.alloc ? nice(boxPrice(byKey.get(S.alloc.k)) * 1.25) : 0;
function buyAlloc(n = Infinity) { const A = S.alloc; if (!A) return 0; const k = addBoxes(byKey.get(A.k), Math.min(n, A.n), allocPrice()); A.n -= k; if (A.n <= 0) S.alloc = null; return k; }
// --- the shop floor: regulars bring want lists you fill from spare copies, for cash and reputation. Reputation sets the shop level, which lasts forever
const flFresh = () => ({ rep: 0, regs: [], reqs: [], rid: 0, reqAt: 20, ns: [], again: null, ti: null, tiAt: 120, tiAuto: false, filled: 0, nights: 0, tins: 0 });
let slR = -1, slL = 1; const repNeed = L => { const k = L - 1; return 10 * k * k * (1 + k / 8); }, shopLv = () => { if (S.fl.rep !== slR) { slR = S.fl.rep; let L = 1; while (repNeed(L + 1) <= slR + 1e-9) L++; slL = L; } return slL; }; // repNeed: reputation for shop level L, steeper the higher it goes
const flOpen = () => has('floor') || S.fl.rep > 0, flHas = L => flOpen() && shopLv() >= L;
const regCap = () => Math.min(10, 2 + Math.floor(shopLv() / 4)) + 2 * vlv('v_regs'), reqCap = () => flHas(12) ? 3 : 2, repMul = () => (1 + .25 * lv('loyal')) * (1 + .25 * vlv('v_fans')), budget = P => Math.min(5, 2 + Math.floor(P.loy / 8)), regOf = id => S.fl.regs.find(P => P.id === id); // budget: the best tier a regular asks for, which grows with their visits
function addRep(v) { const L = shopLv(); S.fl.rep += v; const N = shopLv(); if (N > L) { md = null; evs.push({ e: 'shoplv', L: N, perks: FLOOR.filter(p => p[0] > L && p[0] <= N) }); } }
function newReg(g) { if (!S.games.length || S.fl.regs.length >= regCap()) return null; const P = { id: ++S.fl.rid, n: FIRST[Math.random() * FIRST.length | 0] + ' ' + LAST[Math.random() * LAST.length | 0], g: g ?? S.games[Math.random() * S.games.length | 0], loy: 0 }; S.fl.regs.push(P); return P; }
function spare(g, t) { // what a customer would get: the spare copy (never the last one) you hold the most of
  let b = null, bn = 1; for (const s of GS[g]) if (s.cards && s.copies > s.have) for (const c of s.pool[t]) { const n = S.own[c.id] || 0; if (n > bn) { bn = n; b = c; } } return b; }
function fill(i) { // hand a spare copy over the counter
  const q = S.fl.reqs[i]; if (!q) return null; const c = spare(q.g, q.t); if (!c) return null; const P = regOf(q.r), cash = (worth(c) * 5 + S.rc) * (flHas(25) ? 2 : 1), rep = (q.t + 1) * (1 + .05 * Math.min(40, P ? P.loy : 0)) * repMul();
  S.own[c.id]--; c.s.copies--; S.fl.reqs.splice(i, 1); earn(cash); if (P) P.loy++; S.fl.filled++; addRep(rep); return { c, cash, rep, who: P }; }
const nightFee = k => nice(Math.max(50, S.rc * NIGHTS[k].fee)), nightCap = () => 1 + lv('hall') + vlv('v_halls'), canNight = k => !!NIGHTS[k] && flHas(NIGHTS[k].lv) && S.fl.ns.length < nightCap(); /* nightCap: game nights at once */
function host(k, g) { if (!canNight(k) || !S.games.includes(g)) return false; const fee = nightFee(k); if (!pay(fee)) return false; S.fl.ns.push({ k, g, t: 0, fee }); return true; }
function hostAgain(k, g) { const A = S.fl.again; S.fl.again = A && A[0] === k && A[1] === g ? null : [k, g]; return !!S.fl.again; } // host the same night again whenever one ends
function nightEnd(N) { const V = NIGHTS[N.k], fans = S.fl.regs.filter(P => P.g === N.g), rep = V.rep * (1 + .25 * fans.length) * repMul() * (flHas(30) ? 2 : 1), cash = N.fee * NPAY;
  earn(cash); for (const P of fans) P.loy++; S.fl.ns.splice(S.fl.ns.indexOf(N), 1); S.fl.nights++; const friend = newReg(N.g); addRep(rep); evs.push({ e: 'night', k: N.k, g: N.g, rep, cash, friend: friend && friend.n }); }
function buyTin() { // a walk-in's collection: the cards you miss go in the binder, the rest get sold on
  const T = S.fl.ti; if (!T || !pay(T.cost)) return null; const out = []; let back = 0, fresh = 0; for (const id of T.ids) { const c = byId.get(id); if (!c) continue; const isNew = log(c, 1, true, true); if (isNew) fresh++; else back += worth(c); out.push({ c, isNew }); }
  S.cash += back; S.life += Math.max(0, back - T.cost); S.fl.ti = null; S.fl.tins++; const one1 = new Map(); for (const o of out) if (!one1.has(o.c.id) || o.isNew) one1.set(o.c.id, o); /* each card once, new ones first */ return { s: byKey.get(T.k), cards: [...one1.values()].sort((a, b) => b.isNew - a.isNew || b.c.p - a.c.p).slice(0, 18), cnt: out.length, fresh, back, cost: T.cost }; }
function tinTick(dt) { // trade-ins: every ten minutes of play, a collection from one set, up to a tier past the account
  const F = S.fl; if (F.ti) { if ((F.ti.left -= dt) <= 0) F.ti = null; else if (F.tiAuto && F.ti.cost <= S.cash * .05) { const r = buyTin(); if (r) evs.push({ e: 'tinbuy', r }); } return; } if ((F.tiAt -= dt) > 0) return; F.tiAt = TIN;
  const g = S.games[Math.random() * S.games.length | 0], top = Math.min(5, acct(g) + 1), t = Math.random() < .4 ? top : Math.floor(Math.random() * (top + 1)); let L = GS[g].filter(s => s.kind === 0 && s.t === t && s.cards && s.size >= 10); if (!L.length) L = GS[g].filter(s => s.kind === 0 && s.t <= top && s.cards && s.size >= 10); if (!L.length) return;
  const s = L[Math.random() * L.length | 0], n = 20 + 2 * Math.min(40, shopLv()), ids = [], m = mod().luck; let v = 0; for (let i = 0; i < n; i++) { const c = one(s, tierRoll(m, s.t)); ids.push(c.id); v += worth(c); }
  F.ti = { k: s.k, ids, v, cost: nice(Math.max(10, v * .4)), left: TINT }; if (!F.tiAuto) evs.push({ e: 'tin', s, n }); }
function shopTick(dt) { // customers, game nights and trade-ins, on play time
  if (!S.games.length || !flOpen()) return; const F = S.fl; for (const q of F.reqs.slice()) if ((q.left -= dt) <= 0) F.reqs.splice(F.reqs.indexOf(q), 1);
  if ((F.reqAt -= dt * (flHas(8) ? 1.5 : 1)) <= 0) { F.reqAt = Math.max(F.reqAt, 0) + REQ * (.6 + .8 * Math.random()); if (F.regs.length < regCap()) newReg(); const busy = new Set(F.reqs.map(q => q.r)), L = F.regs.filter(P => !busy.has(P.id) && S.games.includes(P.g));
    if (F.reqs.length < reqCap() && L.length) { const P = L[Math.random() * L.length | 0], b = budget(P); F.reqs.push({ r: P.id, g: P.g, t: Math.min(b, 1 + Math.floor(b * Math.pow(Math.random(), 1.6))), left: WAIT }); } }
  if (has('clerk')) for (let i = F.reqs.length - 1; i >= 0; i--) { const q = F.reqs[i]; if ((q.chk = (q.chk || 0) - dt) <= 0) { q.chk = 5; fill(i); } } /* the staff look for a spare copy every few seconds */
  for (const N of F.ns.slice()) if ((N.t += dt) >= NIGHTS[N.k].sec) nightEnd(N); while (F.again && canNight(F.again[0]) && S.games.includes(F.again[1]) && nightFee(F.again[0]) <= S.cash * .25 && host(...F.again));
  if (flHas(5)) tinTick(dt); }
// --- versions and the museum
const musGapP = s => { const L = musLv(s); if (L >= MUS.length || !s.cards) return 0; const need = musNeed(L) & PACKV; let n = 0; for (const c of s.cards) if (c !== TOP[s.g]) { if (!S.own[c.id]) n++; if (need) n += bits(need & ~(S.ver[c.id] || 0)); } return n; }; /* what packs can still give toward the next museum level */
const pGap = s => (s.size - (TOP[s.g].s === s ? 1 : 0)) * bits(PACKV) - s.vp; // pack versions a set still misses
const mSize = s => (s.size - (TOP[s.g].s === s ? 1 : 0)) * VN, mHave = s => s.have - (TOP[s.g].s === s && S.own[TOP[s.g].id] ? 1 : 0) + s.vh, mGap = s => mSize(s) - mHave(s); // a master set: every version of every card but the crown
const masters = () => { let n = 0; for (const s of SETS) if (s.have && s.cards && mGap(s) <= 0) n++; return n; }, verN = () => vq, verOf = c => S.ver[c.id] || 0;
function addVer(c, b) { const m = S.ver[c.id] || 0; if (m & b) return false; S.ver[c.id] = m | b; if (c !== TOP[c.g]) { if (b & CLASSIC) c.s.vh++; if (b & PACKV) c.s.vp++; vq++; } /* crowns hold versions too, for the crown quests, but stay out of set and museum counts */ S.vAll = (S.vAll || 0) + 1; S.vk[b] = (S.vk[b] || 0) + 1; return true; }
function slabs(k) { const s = ripSet(); if (!s || !s.cards) return; for (let i = 0; i < k * 4 && k > 0; i++) { const c = s.cards[Math.random() * s.cards.length | 0]; if (S.own[c.id] && addVer(c, 8)) k--; } } // perfect 10s from grading
const musOpen = () => has('museum') || Object.keys(S.mus).length > 0, musLv = s => S.mus[s.k] || 0, musNeed = L => VER.slice(0, L).reduce((a, v) => a | v[1], 0); // the version bits exhibit level L + 1 asks for
let mpC = -1, mpV = 0; const musW = s => (s.t + 1) * (s.kind ? .1 : 1), /* a booster set counts in full, mini and tournament sets a tenth */ musPts = () => { const key = JSON.stringify(S.mus); if (key !== mpC) { mpC = key; mpV = 0; for (const k in S.mus) { const s = byKey.get(k); if (s) for (let L = 1; L <= S.mus[k]; L++) mpV += MUSW[L] * musW(s); } mpV = Math.round(mpV * 10) / 10; } return mpV; }; // each exhibit level is worth the set's tier + 1
function donateLeft(s) { // what a set still misses before its next exhibit level, in cards and versions
  if (!s || !s.cards) return null; const L = musLv(s); if (L >= MUS.length) return null; /* booster, mini and tournament sets alike */ const need = musNeed(L); let cards = 0, vers = 0; for (const c of s.cards) if (c !== TOP[s.g]) { if (!S.own[c.id]) cards++; vers += bits(need & ~verOf(c)); } return { L, cards, vers }; }
const canDonate = s => { if (!musOpen()) return false; const d = donateLeft(s); return !!d && !d.cards && !d.vers; };
function give(k) { // the set goes on exhibit: its cards and versions leave the binder, the crown and the milestones stay
  const s = byKey.get(k); if (!canDonate(s)) return 0; const L = S.mus[k] = musLv(s) + 1; vchGive(VMUS[L] || 0); S.mr[k] = 0; for (const c of s.cards) if (c !== TOP[s.g]) { delete S.own[c.id]; delete S.ver[c.id]; } return L; }
function donate(k) { const L = give(k); if (L) settle(); return L; }
function donateMany(keys) { let n = 0, p = 0; for (const k of keys) { const s = byKey.get(k), L = give(k); if (L) { n++; p += MUSW[L] * musW(s); } } if (n) settle(); return { n, p: Math.round(p * 10) / 10 }; } // many sets at once, counted up once at the end
function settle() { S.shown = S.shown.filter(id => S.own[id]); S.pulls = S.pulls.filter(p => S.own[p[0]]); recount(); dirty(); }
// --- collector
const reach = s => S.games.includes(s.g) && (s.kind ? s.t <= acct(s.g) : !!S.sets[s.k]); // can its cards be bought or hunted
const boxCost = s => BOXCOST[s.t];
function openBox(k) { // six cards you are missing; the crown card comes last
  const s = byKey.get(k); if (!s || s.kind !== 1 || !reach(s) || S.cp < boxCost(s)) return null; const miss = s.cards.filter(c => !S.own[c.id]); if (!miss.length) return null; S.cp -= boxCost(s); S.boxes++;
  const out = cheapFirst(miss).slice(0, BOX).map(c => ({ c, isNew: log(c, 1, true, true), v: 0 })); return { cards: out.sort((a, b) => a.c.p - b.c.p), s };
}
const boxesLeft = s => Math.ceil(s.cards.filter(c => !S.own[c.id]).length / BOX); // boxes until the mini set is complete
const VBOX = [4, 8, 20, 40, 100, 250, 700, 2000]; /* a version box costs this many plain boxes, by version */
const vboxVer = s => { if (!s || s.kind !== 1 || !s.cards || s.cards.some(c => c !== TOP[s.g] && !S.own[c.id])) return 0; for (const v of VER) if (s.cards.some(c => c !== TOP[s.g] && !(verOf(c) & v[1]))) return v[1]; return 0; }; /* the next version to collect, once the mini set is complete, in order */
const vboxCost = (s, b) => boxCost(s) * VBOX[VER.findIndex(v => v[1] === b)], vboxLeft = (s, b) => Math.ceil(s.cards.filter(c => c !== TOP[s.g] && !(verOf(c) & b)).length / BOX);
function openVerBoxes(k, n) { const s = byKey.get(k); if (!s || !reach(s)) return null; const b = vboxVer(s); if (!b) return null; const out = []; let m = 0; for (; m < n && vboxVer(s) === b && S.cp >= vboxCost(s, b); m++) { S.cp -= vboxCost(s, b); S.boxes++; const L = cheapFirst(s.cards.filter(c => c !== TOP[s.g] && !(verOf(c) & b))).slice(0, BOX); for (const c of L) if (addVer(c, b)) { out.push({ c, ver: b }); if (b >= 4) { S.vrec.unshift([c.id, b]); if (S.vrec.length > 20) S.vrec.pop(); } vchGive(VCEL[b] || 0); } } if (!m) return null; dirty(); return { s, b, n: m, cards: out }; }
function openBoxes(k, n) { const out = []; let s = null, m = 0; for (; m < n; m++) { const o = openBox(k); if (!o) break; out.push(...o.cards); s = o.s; } return m ? { cards: out.sort((a, b) => a.c.p - b.c.p), s, n: m } : null; } // several boxes at once
function buySingles(ids, n = Infinity) { // cheapest first, until n are bought or the cash runs out
  const L = ids.map(id => byId.get(id)).filter(c => c && canSingle(c)).sort((a, b) => singleCost(a) - singleCost(b)), got = []; let spent = 0; for (const c of L) { if (got.length >= n) break; const k = singleCost(c); if (k > S.cash) break; if (buySingle(c.id)) { got.push(c); spent += k; } } return { got, spent };
}
const singleCost = c => nice(Math.max(1, worth(c) * 60)), canSingle = c => has('singles') && !S.own[c.id] && c.s.kind === 0 && reach(c.s) && c.t <= 3 && c !== TOP[c.g];
function buySingle(id, quiet) { const c = byId.get(id); if (!c || !canSingle(c) || !pay(singleCost(c))) return false; log(c, 1, quiet || true, true); if (!quiet) S.bought = (S.bought || 0) + 1; return true; }
// --- player
const deck = g => { const t = Array(8).fill(0); for (const s of GS[g]) if (s.have) for (const c of s.cards) if (S.own[c.id]) t[c.t]++; let n = 20, p = 0; for (let i = 7; i >= 0 && n; i--) { const k = Math.min(n, t[i]); p += k * Math.pow(i + 1, 1.5); n -= k; } return p; };
const skill = g => 1 + .25 * Math.log2(1 + (S.skill[g] || 0) / 40), power = g => deck(g) * skill(g) * mod().deck, foe = (l, r) => EVENTS[l].field * (.7 + .5 * r / EVENTS[l].rounds), winP = (p, l, r) => p * p / (p * p + foe(l, r) ** 2);
const canEvent = (g, l) => has('play') && S.games.includes(g) && (l === 0 || !!S.titles[g + '-' + (l - 1)]) && (l < 4 || S.lgBest >= 2), /* Worlds and up also want a Gold league finish; was the Invitational also wants a Gold league finish */ fee = (g, l) => { const L = mine().filter(s => s.g === g); return nice(EVENTS[l].fee * mod().sell * Math.max(...L.map(setEV), .5)); };
// the pro team runs several events at once: one per player, never the same event twice
const slots = () => Math.min(mod().team, 1 + S.pros.length), tables = () => Math.min(GAMES.length * EVENTS.length, mod().team), /* at most one table per game and tier */ /* tables from upgrades; each one past yours needs a signed pro */ running = (g, l) => S.events.some(E => E.g === g && E.l === l), repeating = (g, l) => S.again.some(a => a[0] === g && a[1] === l);
function enter(g, l) { if (S.events.length >= slots() || running(g, l) || !canEvent(g, l)) return false; const who = freePlayer(g); if (who === undefined || !pay(fee(g, l))) return false; const P = who < 0 ? null : proOf(who); S.events.push({ g, l, r: 0, t: 0, log: '', p: power(g) * (P ? proMul(P, g) : 1), fee: fee(g, l), who, x: who >= 0 /* a pro, whose titles add no luck */ }); return true; }
function repeat(g, l) { const i = S.again.findIndex(a => a[0] === g && a[1] === l); if (i >= 0) S.again.splice(i, 1); else { S.again.push([g, l]); while (S.again.length > slots()) S.again.shift(); } }
function promoPull(g, l, champ) { let P = GS[g].filter(s => s.kind === 2 && s.t <= EVENTS[l].max); if (!P.length) P = GS[g].filter(s => s.kind === 2); if (!P.length) return null; const n = P.map(s => s.size), T = n.reduce((a, b) => a + b); let r = Math.random() * T, i = 0; while ((r -= n[i]) > 0 && i < P.length - 1) i++; const s = P[i], miss = s.cards.filter(c => !S.own[c.id] && c !== TOP[g]); return champ && miss.length ? cheapFirst(miss)[0] : one(s, tierRoll(mod().luck, s.t), l >= 3 && champ ? .5 : .002); }
function eventTick(dt) {
  if (has('pass')) for (const [g, l] of S.again) if (S.events.length < slots() && !running(g, l)) enter(g, l);
  for (const E of S.events.slice()) { const V = EVENTS[E.l]; E.t += dt;
  const sec = V.sec * mod().rsec, P = E.who >= 0 ? proOf(E.who) : null; while (E.t >= sec && E.r < V.rounds) { E.t -= sec; const w = Math.random() < winP(E.p * (P && P.tr === 'clutch' && E.r === V.rounds - 1 ? 1.5 : 1), E.l, E.r); E.log += w ? 'W' : 'L'; E.r++; if (w) S.wins++; S.skill[E.g] = (S.skill[E.g] || 0) + 1 + 2 * E.l; if (P) P.xp += (1 + 2 * E.l) * (1 + .5 * vlv('v_coach')) * (P.tr === 'grind' ? 1.5 : 1) * (1 + .25 * S.pros.filter(q => q.tr === 'mentor').length); }
  if (E.r >= V.rounds) { const w = E.log.split('W').length - 1, champ = w === V.rounds, k = E.g + '-' + E.l, first = champ && !S.titles[k]; const n = champ ? 3 + mod().promo : w * 2 > V.rounds ? 1 + mod().promo : w ? 1 : 0, cards = []; for (let i = 0; i < n; i++) { const c = promoPull(E.g, E.l, champ && !i); if (!c) continue; const o = { c, isNew: log(c, 1, true), v: 0, ver: lastV }; if (V.ver) { const b = V.ver[Math.random() * V.ver.length | 0]; o.ver = b; if (addVer(c, b)) { S.vrec.unshift([c.id, b]); if (S.vrec.length > 20) S.vrec.pop(); vchGive(VCEL[b] || 0); } } cards.push(o); }
    const cash = E.fee * (champ ? 6 : 2 * w / V.rounds) * (P && P.tr === 'show' ? 1.5 : 1) * (1 + .5 * vlv('v_sponsor')); earn(cash); const lp = leaguePts(E, w, champ, P); if (lp) S.lg.me += lp; if (champ) { S.titles[k] = (S.titles[k] || 0) + 1; if (!E.x && !S.lucky[k]) { S.lucky[k] = 1; md = null; } } if (first) { S.cp += V.pts * mod().cp; dirty(); } S.events.splice(S.events.indexOf(E), 1); evs.push({ e: 'event', g: E.g, l: E.l, w, of: V.rounds, champ, first, cash, cards, lp, who: P ? P.n : null }); } }
}
// --- pro team and league: named players with levels and traits; two-hour league seasons against rival teams
const TRAITS = { grind: ['Grinder', 'Earns half again as much experience'], clutch: ['Clutch', 'Plays half again as strong in the last round'], show: ['Showman', 'Wins half again as much prize money'], build: ['Deckbuilder', 'Off-format cards count in full for league points'], mentor: ['Mentor', 'The whole team earns a quarter more experience'] };
const FIRST = ['Alex', 'Sam', 'Jordan', 'Riley', 'Casey', 'Morgan', 'Taylor', 'Jamie', 'Avery', 'Quinn', 'Rowan', 'Skyler', 'Kai', 'Noa', 'Remy', 'Sasha', 'Elliot', 'Harper', 'Jules', 'Ari', 'Dana', 'Robin', 'Milo', 'Nico', 'Theo', 'Iris', 'Luca', 'Mira', 'Owen', 'Yuki', 'Ren', 'Ada'];
const LAST = ['Rivera', 'Okafor', 'Lindqvist', 'Tanaka', 'Moreau', 'Novak', 'Haddad', 'Kowalski', 'Ferreira', 'Brennan', 'Sato', 'Delgado', 'Varga', 'Osei', 'Holm', 'Castillo', 'Abara', 'Petrov', 'Nakamura', 'Quill', 'Hart', 'Vance', 'Mercer', 'Lark', 'Stone', 'Ashby', 'Reyes', 'Kim', 'Moss', 'Price', 'Wilde', 'Frost'];
const RIVALS = ['Topdeck Tigers', 'Mulligan Mafia', 'The Sleeve Guild', 'Deck Doctors', 'Net Deckers', 'Side Board Society', 'Shuffle Kings', 'The Draw Step', 'Foil Fiends', 'Stack Attack', 'Card Sharks', 'Tempo Titans', 'The Meta Breakers', 'Lucky Topdecks', 'Pack Rats', 'Mint Condition'];
const DIVS = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Master'], divName = d => d < 6 ? DIVS[d] : 'Master ' + (d - 4);
const SEASON = 7200, lgBase = d => 300 * Math.pow(2.3, d); // seconds of play per season; what a middling rival scores in a division
const FORMATS = [ // which cards count in full for league points; the rest count for a quarter
  { k: 'open', n: 'Open', d: 'Every card counts', w: () => 1 },
  { k: 'modern', n: 'Modern', d: 'Cards from sets of the last five years', w: c => c.s.date && c.s.date >= '2021' ? 1 : .25 },
  { k: 'retro', n: 'Retro', d: 'Cards from sets before 2010', w: c => c.s.date && c.s.date < '2010' ? 1 : .25 },
  { k: 'promo', n: 'Promo cup', d: 'Promo cards count double', w: c => c.s.kind === 2 ? 2 : 1 },
  { k: 'jp', n: 'Japan open', d: 'Japanese cards count double', w: c => jp(c.s) ? 2 : 1 },
  { k: 'pauper', n: 'Pauper', d: 'Cards up to Rare', w: c => c.t <= 2 ? 1 : .25 }];
const FMT = Object.fromEntries(FORMATS.map(f => [f.k, f]));
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const proLv = P => Math.floor(Math.sqrt(P.xp / 25) + 1e-9), proXp = L => 25 * L * L, proOf = id => S.pros.find(P => P.id === id);
const proMul = (P, g) => (1 + .03 * proLv(P)) * (P.g === g ? 1.2 : 1); // a pro's level, and their main game, add to deck power
const lgOpen = () => has('team') || S.pros.length > 0 || !!S.lg, RETIRE = 20;
function freePlayer(g) { // you first, then the best free pro for this game
  const busy = new Set(S.events.map(E => E.who)); if (!busy.has(-1)) return -1; let b, bv = -1; for (const P of S.pros) if (!busy.has(P.id)) { const v = proMul(P, g); if (v > bv) { bv = v; b = P.id; } } return b; }
const fmtCache = new Map();
function fmtRatio(g, k) { // league points scale with how much of your deck fits the format
  if (!k || k === 'open') return 1; const key = g + '|' + k + '|' + uq; if (fmtCache.has(key)) return fmtCache.get(key); if (fmtCache.size > 200) fmtCache.clear(); const w = FMT[k].w, v = [], u = [];
  for (const s of GS[g]) if (s.have) for (const c of s.cards) if (S.own[c.id]) { const x = Math.pow(c.t + 1, 1.5); u.push(x); v.push(x * w(c)); }
  const top = L => L.sort((a, b) => b - a).slice(0, 20).reduce((a, b) => a + b, 0), r = u.length ? Math.max(.25, Math.min(2, top(v) / top(u))) : 1; fmtCache.set(key, r); return r; }
const hofBonus = () => S.hof.length; // each Hall of Famer: +5% sale prices, +10% league points
function leaguePts(E, w, champ, P) { if (!S.lg || !w) return 0; const V = EVENTS[E.l], f = fmtRatio(E.g, S.lg.fmt); return V.pts * (w / V.rounds) * (champ ? 2 : 1) * (E.g === S.lg.g ? 2 : 1) * (P && P.tr === 'build' ? Math.max(1, f) : f) * (P ? 1 + proLv(P) / 20 : 1) * (1 + .1 * hofBonus()) * (1 + .25 * vlv('v_league')); }
function newSeason(n, d) { // rivals, format and featured game, fixed by the season number
  const r = rng(n * 7919 + d * 104729 + 17), names = RIVALS.slice().sort(() => r() - .5).slice(0, 7), B = lgBase(d);
  S.lg = { n, d, t: 0, me: 0, fmt: n === 1 ? 'open' : FORMATS[1 + Math.floor(r() * (FORMATS.length - 1))].k, g: S.games[Math.floor(r() * S.games.length)] ?? 0, riv: names.map((nm, i) => [nm, Math.round(B * (.45 + .17 * i) * (.9 + .2 * r()))]) }; }
const standings = () => { const L = S.lg, f = Math.min(1, L.t / SEASON); return [...L.riv.map(([n, p]) => ({ n, p: p * f })), { n: 'Your team', p: L.me, me: true }].sort((a, b) => b.p - a.p); };
const seasonCash = (d, rank) => nice(lgBase(d) * 400 * (9 - rank) * mod().sell);
function endSeason() {
  const L = S.lg, rank = standings().findIndex(x => x.me) + 1, up = rank <= 2, down = rank >= 7 && L.d > 0, nd = L.d + (up ? 1 : down ? -1 : 0), cash = seasonCash(L.d, rank), cards = [];
  earn(cash); for (let i = 0; i < Math.max(0, 4 - rank); i++) { const c = promoPull(L.g, 4, !i); if (c) cards.push({ c, isNew: log(c, 1, true, true), v: 0 }); }
  if (rank === 1) S.lgWins = (S.lgWins || 0) + 1; const best = nd > S.lgBest; if (best) { S.lgBest = nd; md = null; }
  for (const P of S.pros) P.sn = (P.sn || 0) + 1; evs.push({ e: 'season', n: L.n, d: L.d, nd, rank, up, down, cash, cards, best, g: L.g }); newSeason(L.n + 1, nd); agents(); }
function leagueTick(dt) { if (!lgOpen()) return; if (!S.lg) { newSeason(1, 0); agents(); } S.lg.t += dt; while (S.lg.t >= SEASON) { const over = S.lg.t - SEASON; S.lg.t = SEASON; endSeason(); S.lg.t = over; } }
function agents() { // three free agents, new each season; better ones in higher divisions
  const r = rng(((S.lg ? S.lg.n : 0) * 31 + S.pros.length * 7 + (S.hof.length * 13)) | 0), d = S.lg ? S.lg.d : 0, T = Object.keys(TRAITS), G = S.games.length ? S.games : [0];
  S.fa = [0, 1, 2].map(() => ({ n: FIRST[Math.floor(r() * FIRST.length)] + ' ' + LAST[Math.floor(r() * LAST.length)], g: G[Math.floor(r() * G.length)], tr: T[Math.floor(r() * T.length)], xp: proXp(Math.floor(r() * (2 + 2 * d))) })); }
const signCost = () => nice(1e5 * Math.pow(5, Math.min(4, S.pros.length)) * Math.pow(1.35, Math.max(0, S.pros.length - 4)) * mod().cheap); /* steep for the first few, then gentle, so a big team is in reach */
function sign(i) { if (!S.fa || !S.fa.length) agents(); const A = S.fa[i]; if (!A || S.pros.length >= tables() - 1 || !pay(signCost())) return false; S.pros.push(Object.assign({ id: S.pid = (S.pid || 0) + 1, sn: 0 }, A)); S.fa.splice(i, 1); if (!S.fa.length) agents(); return true; }
function retire(id) { const P = proOf(id); if (!P || proLv(P) < RETIRE || S.events.some(E => E.who === id)) return false; S.hof.push({ n: P.n, g: P.g, tr: P.tr, L: proLv(P) }); S.pros.splice(S.pros.indexOf(P), 1); md = null; if (!S.fa || S.fa.length < 3) agents(); return true; }
// --- crew
const RATE = { rip: .05, rec: .4, play: .2, grade: .05, hunt: .15 }; // per crew member per second: packs, bulk, practice, cards, gems
const rate = j => S.job[j] * RATE[j] * mod().speed * (j === 'rip' ? mod().ripx : j === 'rec' ? mod().rec : j === 'grade' ? mod().gspd : j === 'hunt' ? mod().hunt : 1);
const need = (c, b = c && c.id === S.target ? S.tver || 0 : 0) => Math.ceil((TUNE.G * Math.pow(c.p, .6) * mod().haggle * Math.pow(TUNE.M, S.hunted) + 2) * (b ? Math.pow(VMULT[b], .7) / (1 + .5 * vlv('v_keen')) : 1) * (c === TOP[c.g] ? 1 / (1 + vlv('v_crownv')) : 1)); /* b: hunting it in a version */
const gradeAvg = () => { const T = mod().ten; return (T * 4 + (1 - T) * 1.25) * mod().gradeval; };
const playGame = () => S.events.length ? S.events[0].g : S.again.length ? S.again[0][0] : S.games[0];
function work(dt) { // everything that runs by itself, for dt seconds
  const packs = rate('rip') * dt, f = Math.min(S.foil, packs), m = mod(); if (packs) { S.foil -= f; S.foils += f; if (f) batch(f * m.pack, m.luck * m.foil); if (packs - f > 0) batch((packs - f) * m.pack, m.luck); if (has('godp')) godBatch(poisson(packs * .02) * m.pack, m.luck); }
  const b = Math.min(S.bulk, rate('rec') * dt); S.bulk -= b; S.foil += b / 5; if (S.job.play) { const r = rate('play') * dt; for (const g of has('scrims') ? S.games : [playGame()]) S.skill[g] = (S.skill[g] || 0) + r; } if (S.routes) earn(S.routes * routeRate() * dt);
  const n = Math.min(S.raw, rate('grade') * dt); if (n > 0) { const v = S.rawV * n / S.raw; S.raw -= n; S.rawV -= v; earn(v * m.sell * gradeAvg()); const t0 = Math.floor(S.tens); S.tens += n * m.ten; const k10 = Math.min(20, Math.floor(S.tens) - t0); if (k10 > 0) slabs(k10); S.gems += n * m.ten * m.gem; }
  if (S.target) { const c = byId.get(S.target), g = Math.min(S.gems, rate('hunt') * dt, need(c) - S.lead); if (g > 0) { S.gems -= g; S.lead += g; } if (S.lead >= need(c) - 1e-6) { const b = S.tver || 0; S.lead = 0; S.target = 0; S.tver = 0; S.hunted++; const isNew = log(c, 1, true, true); if (b && addVer(c, b)) { S.vrec.unshift([c.id, b]); if (S.vrec.length > 20) S.vrec.pop(); vchGive(VCEL[b] || 0); } evs.push({ e: 'found', c, isNew, b }); } }
}
function chores() { // slow automatic buying, once a second
  if (has('want') && ++choreN % 4 === 0) { const s = mine().filter(s => s.have < s.size); let n = 0; for (const x of s) for (const c of x.cards) if (n < 5 && !S.own[c.id] && canSingle(c) && singleCost(c) < S.cash * .01) { buySingle(c.id); n++; } }
  if (has('orders')) for (const g of S.games) for (const s of GS[g]) if (canSet(s) && setCost(s) < S.cash * .05) { buySet(s.k); break; }
  autoBuy(); trades(); progress(++progN % 5 === 0); if (progN % 5 === 0) { vaultChores(); for (const s of SETS) if (s.have && s.cards && !S.vmk[s.k] && mGap(s) <= 0) { S.vmk[s.k] = 1; vchGive(VMAST + s.t); } }
}
function vaultChores() { // the Vault's automation, every five seconds
  if (vhas('v_cur') && musOpen()) { const ks = SETS.filter(s => s.cards && canDonate(s) && !(s.kind === 1 && vboxVer(s))).map(s => s.k); /* a mini set stays in the binder while it has version boxes to open */ if (ks.length) { const r = donateMany(ks); evs.push({ e: 'curator', n: r.n, p: r.p }); } }
  if (vhas('v_tin') && S.fl.ti && S.fl.ti.cost < S.cash * .1) { const r = buyTin(); if (r) evs.push({ e: 'tinbuy', r }); }
  if (vhas('v_host') && !S.fl.again && S.games.length) for (let i = 0; i < 20 && S.fl.ns.length < nightCap(); i++) { const busy = new Set(S.fl.ns.map(N => N.g)), gs = S.games.filter(g => !busy.has(g)), g = (gs.length ? gs : S.games).reduce((a, b) => (S.mx[b] || 0) > (S.mx[a] || 0) ? b : a); let ok = false; for (const k of Object.keys(NIGHTS).reverse()) if (canNight(k) && nightFee(k) < S.cash * .1) { ok = host(k, g); break; } if (!ok) break; } /* the planner fills every free slot, a different game each when it can */
  if (vhas('v_vbounty') && vhas('v_vhunt') && !S.target && S.job.hunt > 0) { let best = null, bb = 0, bn = Infinity; for (const c of TOP) if (c && S.own[c.id] && reach(c.s)) for (const v of VER) if (!(verOf(c) & v[1])) { const n = need(c, v[1]); if (n < bn) { bn = n; best = c; bb = v[1]; } } if (best) aim(best.id, bb); }
  if (vhas('v_hunt') && !S.target && S.job.hunt > 0) { let best = null; for (const s of mine()) if (s.have < s.size) for (const c of s.cards) if (!S.own[c.id] && c !== TOP[c.g] && (!best || c.p > best.p)) best = c; if (best) aim(best.id); }
  if (vhas('v_show') && has('display') && S.shown.length < mod().slots) { const L = []; for (const id in S.own) { const c = byId.get(+id); if (c && !S.shown.includes(c.id)) L.push(c); } L.sort((a, b) => showBonus(b) - showBonus(a) || b.p - a.p); for (const c of L) if (S.shown.length >= mod().slots || !show(c.id)) break; }
  if (vhas('v_lab') && labOpen() && S.lab.length < labSlots()) { const K = Object.keys(LAB).filter(labCan).sort((a, b) => labDur(a) - labDur(b)); for (const k of K) if (!study(k)) break; }
  if (vhas('v_tour') && has('play')) for (const g of S.games) for (let l = EVENTS.length - 1; l >= 0; l--) if (S.events.length < slots() && canEvent(g, l) && !running(g, l) && fee(g, l) < S.cash * .1) { if (enter(g, l)) break; }
  if (vhas('v_sign') && S.pros.length < tables() - 1 && signCost() < S.cash * .1) { if (!S.fa || !S.fa.length) agents(); const i = S.fa.reduce((b, A, j) => A.xp > S.fa[b].xp ? j : b, 0); if (S.fa[i]) sign(i); }
  if (vhas('v_boxes')) for (const g of S.games) for (const s of GS[g]) if (s.kind === 1 && s.cards && reach(s) && s.have < s.size && S.cp >= 10 * boxCost(s)) openBox(s.k);
  if (vhas('v_crack') && S.vault.length && vaultN() >= vaultCap()) { let i = 0; for (let j = 1; j < S.vault.length; j++) if (S.vault[j].age > S.vault[i].age) i = j; const r = crack(i, 1); if (r) evs.push({ e: 'autocrack', r }); }
}
function progress(all) { // mastery level-ups every second, achievements every few seconds
  for (const g of S.games) { const L = mlvOf(S.mx[g] || 0), o = mlv(g); if (L > o) { S.mlv[g] = L; md = null; evs.push({ e: 'mastery', g, L, perks: MPERKS.filter(p => p[0] > o && p[0] <= L) }); } }
  if (!all) return; const got = []; for (const a of ACH) if (!S.ach[a.id] && a.have(S) >= a.need) { S.ach[a.id] = 1; got.push(a); if (a.cat === 'Crown quests') vchGive(CQV[+a.id.slice(2)] || 0); } if (got.length) { md = null; evs.push({ e: 'ach', got }); }
}
function trades() { // trade night: spare copies from a set buy the cheapest card it is missing, closest-to-done sets first
  if (!mod().trades) return; /* trades a second, saved up between calls */ S.tq = (S.tq || 0) + mod().trades; let n = Math.floor(S.tq + 1e-9); S.tq = Math.max(0, S.tq - n); if (!n) return; const C = []; for (const g of S.games) for (const s of GS[g]) if (s.cards && s.have && s.have < s.size && s.copies - s.have >= SPARE[0]) C.push(s); C.sort((a, b) => b.have / b.size - a.have / a.size);
  for (const s of C) while (n > 0) { if (s.want === undefined) s.want = s.cards.reduce((w, c) => !S.own[c.id] && c !== TOP[s.g] && c.t <= 2 && (!w || c.p < w.p) ? c : w, null); const want = s.want; // only rescanned once the card it wanted is owned
    if (!want || s.copies - s.have < SPARE[want.t]) break; let left = SPARE[want.t]; s.copies -= left; for (const c of s.cards.filter(c => S.own[c.id] > 1).sort((a, b) => S.own[b.id] - S.own[a.id])) { const t = Math.min(left, S.own[c.id] - 1); S.own[c.id] -= t; if (!(left -= t)) break; }
    log(want, 1, true, true); S.traded++; n--; }
}
function share() { // manager: match every job to what the rippers produce
  if (!S.balance || !has('manager') || !S.crew) return; const m = mod(), o = odds(m.luck, (ripSet() || { t: 0 }).t), w = { rec: has('recycle') ? RATE.rip * m.pack / (RATE.rec * m.rec) : 0 }, hits = RATE.rip * m.pack * o.slice(2).reduce((a, b) => a + b);
  w.play = has('play') && S.crew > 5 ? .1 : 0; w.grade = has('grade') ? hits / (RATE.grade * m.gspd) : 0; w.hunt = has('hunt') && S.target ? Math.max(.05, hits * m.ten * m.gem / (RATE.hunt * m.hunt)) : 0; const s = 1 + w.rec + w.play + w.grade + w.hunt; let left = S.crew;
  for (const j of JK) if (j !== 'rip') { S.job[j] = w[j] ? Math.max(0, Math.min(left - 1, Math.max(S.crew > 5 ? 1 : 0, Math.round(S.crew * w[j] / s)))) : 0; left -= S.job[j]; } S.job.rip = left;
}
function tick(dt) {
  if (!S.games.length) return; S.played += dt; win.t += dt; if (S.cd > 0) S.cd -= dt; if (S.lab.length) labTick(dt); for (const k of ['rush', 'fever']) if (S[k] > 0 && (S[k] -= dt) <= 0) { S[k] = 0; md = null; }
  if (win.t >= 10) { const f = S.rc ? .4 : 1; S.rc += (win.cash / win.t - S.rc) * f; S.rr += (win.rolls / win.t - S.rr) * f; win = { cash: 0, rolls: 0, t: 0 }; }
  if ((qt += dt) >= .25) { work(qt); eventTick(qt); leagueTick(qt); sealTick(qt); allotTick(qt); shopTick(qt); slow += qt; qt = 0; share(); } if (slow >= 1) { slow = 0; chores(); }
  if (has('auto') && S.cd <= 0) { const r = handRip(); if (r) evs.push({ e: 'rip', r }); }
  if (has('hot')) { if (S.hot) { if ((S.hot.t -= dt) <= 0) S.hot = null; else if (has('eyes') && S.hot.t < 10) grab(); } else if ((S.hotAt -= dt) <= 0) { S.hot = { t: 14, x: Math.random(), y: Math.random() }; S.hotAt = (70 + Math.random() * 80) / mod().hot; } }
  const G = GOALS[S.goal]; if (G && G[1](S) >= G[2]) { S.cash += G[3]; S.goal++; evs.push({ e: 'goal', n: G[0], v: G[3] }); }
  if (!S.won && uq && crowns() === 15) { S.won = true; evs.push({ e: 'won' }); }
}
function grab() { // catch the golden pack
  if (!S.hot) return null; S.hot = null; S.caught++; const ks = S.crew ? ['rush', 'fever', 'payday', 'hit'] : ['fever', 'payday', 'hit'], len = mod().boost; let first = null;
  for (let i = has('hour') ? 2 : 1; i > 0; i--) { const k = ks.splice(Math.random() * ks.length | 0, 1)[0], e = { e: 'gold', k, len }; // golden hour: two different boosts
    if (k === 'rush' || k === 'fever') { S[k] = Math.max(S[k], len); md = null; } else if (k === 'payday') { e.v = Math.max(100, S.rc * 180) * (at('vegas') ? 2 : 1); S.cash += e.v; S.life += e.v; } else e.r = handRip(4); evs.push(e); first = first || e; }
  return first;
}
// --- spending
const nodeCost = id => Math.ceil(NODE[id].cost * Math.pow(NODE[id].g, lv(id))), openNode = id => !NODE[id].from || has(NODE[id].from), hireCost = () => Math.ceil(400 * Math.pow(TUNE.H, S.crew) * mod().cheap);
const licCost = () => nice(2000 * taper(TUNE.L, S.games.length - 1, 9, 4)), perkCost = k => PRESTIGE[k].cost * (pk(k) + 1);
const pay = c => S.cash >= c && (S.cash -= c, true);
function buyVt(id) { if (!canVt(id)) return false; for (const [k, v] of Object.entries(vtCost(id))) S[k] -= v; S.vt[id] = vlv(id) + 1; dirty(); return true; }
function buyNode(id) { if (!openNode(id) || lv(id) >= NODE[id].max || !pay(nodeCost(id))) return false; S.tree[id] = lv(id) + 1; dirty(); if (id === 'hire' && !S.crew) { S.crew = 1; S.job.rip = 1; } if (id === 'manager') S.balance = true; return true; }
const cheapNode = () => { let b = null, bc = Infinity; for (const n of TREE) if (openNode(n.id) && lv(n.id) < n.max) { const c = nodeCost(n.id); if (c < bc) { bc = c; b = n; } } return b && { n: b, c: bc }; };
function buyAll(frac = 1, most = 1000) { // cheapest upgrade first, while it costs at most frac of the cash
  let k = 0; for (; k < most; k++) { const x = cheapNode(); if (!x || x.c > S.cash * frac || !buyNode(x.n.id)) break; } return k; }
const autoOpen = () => S.rotAll > 0 || S.fr > 0; // auto-buy opens with the first rotation
const AUTO = { up: 'Upgrades', acct: 'Accounts', set: 'Sets', crew: 'Crew', route: 'Stores', perk: 'Perks' }, autoOn = k => k === 'up' ? !!S.autoUp : !!(S.auto && S.auto[k]);
const autoCan = k => k === 'crew' ? has('hire') : k === 'route' ? has('supply') : k === 'perk' ? S.tixAll > 0 || S.rotAll > 0 : true;
function autoSet(k, on) { if (k === 'up') S.autoUp = !!on; else { S.auto = S.auto || {}; if (on) S.auto[k] = 1; else delete S.auto[k]; } }
function autoBuy() { // the auto-buy switches, once a second; each kind spends only part of the cash so none starves the rest
  if (!autoOpen()) return; const on = k => autoOn(k) && autoCan(k);
  if (on('acct')) for (const g of S.games) { const n = acctNeed(g); if (n && n.fee <= S.cash * .5) upAcct(g); }
  if (on('set')) { const L = []; for (const g of S.games) for (const s of GS[g]) if (canSet(s)) L.push(s); L.sort((a, b) => setCost(a) - setCost(b)); for (const s of L.slice(0, 5)) if (setCost(s) > S.cash * .25 || !buySet(s.k)) break; }
  if (on('up')) buyAll(.5, 25);
  if (on('crew')) for (let k = 0; k < 5 && hireCost() <= S.cash * .1 && hire(); k++);
  if (on('route')) for (let k = 0; k < 5 && routeCost() <= S.cash * .1 && buyRoute(); k++);
  if (on('perk')) for (let k = 0; k < 20; k++) { const p = Object.keys(PRESTIGE).filter(x => !PRESTIGE[x].max || pk(x) < PRESTIGE[x].max).sort((a, b) => perkCost(a) - perkCost(b))[0]; if (!p || !buyPerk(p)) break; }
}
function hire(j = 'rip') { if (!has('hire') || !pay(hireCost())) return false; S.crew++; S.job[j]++; share(); return true; }
function move(j, d) { if (!has(JOBS[j].need) || !has('hire')) return; S.balance = false; const o = JK.filter(k => k !== j && has(JOBS[k].need)); if (d > 0) { const from = o.filter(k => S.job[k]).sort((a, b) => S.job[b] - S.job[a])[0]; if (from) { S.job[from]--; S.job[j]++; } } else if (S.job[j] && o.length) { S.job[j]--; S.job[j === 'rip' ? o[0] : 'rip']++; } }
function buyLic(g) { // its cards must be loaded before this
  if (S.games.includes(g) || !loaded(g)) return false; if (S.games.length && (!has('lic') || !pay(licCost()))) return false; S.games.push(g); S.sets[firstSet(g).k] = 1; recount(); dirty(); return true;
}
const buyPerk = k => (!PRESTIGE[k].max || pk(k) < PRESTIGE[k].max) && S.tix >= perkCost(k) && (S.tix -= perkCost(k), S.perk[k] = pk(k) + 1, dirty(), true);
function show(id) { const i = S.shown.indexOf(id); if (i >= 0) S.shown.splice(i, 1); else if (S.own[id] && S.shown.length < mod().slots) S.shown.push(id); else return false; dirty(); return true; }
function aim(id, b = 0) { if ((id === S.target && b === (S.tver || 0)) || (id && !reach(byId.get(id).s)) || (b && (!vhas('v_vhunt') || verOf(byId.get(id)) & b))) return false; S.gems += S.lead; S.lead = 0; S.target = id; S.tver = id ? b : 0; share(); return true; }
const tixBase = () => TUNE.T * taper(TUNE.R, S.rot, 1, TUNE.Y), tixMul = () => (1 + .25 * fp('broker')) * (1 + .2 * vlv('v_tix')), tixGain = () => Math.floor(Math.pow(S.life / tixBase(), TUNE.E) * tixMul() + 1e-9), tixNext = () => tixBase() * Math.pow((tixGain() + 1) / tixMul(), 1 / TUNE.E);
const offers = () => Object.keys(SEASONS).filter(k => k !== S.season).sort((a, b) => ((a.charCodeAt(0) * 7 + a.length * 13 + S.rot * 31) % 17) - ((b.charCodeAt(0) * 7 + b.length * 13 + S.rot * 31) % 17)).slice(0, 3 + rl('forecast'));
function rotate(season) { // cash and number upgrades go; rooms, sets, accounts, licences, binder, titles, gems and half the crew stay
  const g = tixGain(); if (g < 1) return 0; S.tix += g; S.tixAll += g; S.rot++; S.rotAll++; S.life = 0; S.season = season; for (const n of TREE) if (!n.keep) delete S.tree[n.id]; S.tree.open = 1; S.crew = Math.ceil(S.crew / 2); S.routes = Math.ceil(S.routes / 2); let l = S.crew; for (const j of JK) if (j !== 'rip') { S.job[j] = Math.min(l, Math.floor(S.job[j] / 2)); l -= S.job[j]; } S.job.rip = l;
  S.cash = 100 * Math.pow(10, pk('cash')); S.bulk = S.foil = S.raw = S.rawV = 0; S.rush = S.fever = 0; S.rc = S.rr = 0; S.events = []; win = { cash: 0, rolls: 0, t: 0 }; dirty(); share(); return g;
}
// --- franchise
const chGain = () => topAcct() < 5 ? 0 : Math.max(1, Math.floor(Math.sqrt((S.tixAll + tixGain()) / 20) * (1 + .25 * vlv('v_char')))); // needs a Legendary account; grows with the tickets earned at this location
const fperkCost = k => FRANCHISE[k].cost * (fp(k) + 1), buyFperk = k => (!FRANCHISE[k].max || fp(k) < FRANCHISE[k].max) && S.ch >= fperkCost(k) && (S.ch -= fperkCost(k), S.fperk[k] = fp(k) + 1, dirty(), true);
const locOffers = () => Object.keys(LOCS).filter(k => k !== S.loc).sort((a, b) => ((a.charCodeAt(1) * 11 + S.fr * 37) % 19) - ((b.charCodeAt(1) * 11 + S.fr * 37) % 19)).slice(0, 3);
function franchise(loc) { // a new location: the binder, mastery, achievements, crowns, gems, licences and charter perks stay; the shop starts over
  const g = chGain(); if (g < 1 || !LOCS[loc]) return 0; S.ch += g; S.chAll += g; S.fr++; S.loc = loc;
  S.tree = Object.assign({ open: 1 }, fp('rooms') ? Object.fromEntries(TREE.filter(n => n.keep && S.tree[n.id]).map(n => [n.id, S.tree[n.id]])) : {});
  for (const k in S.acct) S.acct[k] = Math.min(S.acct[k], fp('acct')); S.sets = {}; for (const x of S.games) S.sets[firstSet(x).k] = 1; S.rip = 'auto';
  S.tix = S.tixAll = S.rot = 0; S.perk = {}; S.season = null; S.life = 0; S.cash = 100 * Math.pow(1000, fp('seed')); S.gems += S.lead; S.lead = 0; S.target = 0;
  S.crew = 5 * fp('staff'); S.job = { rip: S.crew, rec: 0, play: 0, grade: 0, hunt: 0 }; S.balance = false; S.routes = 0; if (!fp('rooms')) S.shown = [];
  S.titles = {}; S.lucky = {}; if (!fp('scout')) S.skill = {}; S.events = []; S.again = []; S.bulk = S.foil = S.raw = S.rawV = 0; S.rush = S.fever = 0; S.rc = S.rr = 0; S.hot = null; S.hotAt = 60; S.tq = 0; S.cd = 0;
  win = { cash: 0, rolls: 0, t: 0 }; recount(); dirty(); return g;
}
// --- research
const labOpen = () => S.rotAll > 0 || S.fr > 0, labSlots = () => 1 + rl('bench') + vlv('v_bench'), labMax = k => LAB[k].max || 999, studying = k => S.lab.some(x => x.k === k);
const labDur = k => Math.round(LAB[k].h * 3600 * Math.pow(LAB[k].g || 1, rl(k)) / (1 + .25 * rl('grant')) / (1 + .25 * vlv('v_night'))); // seconds
const labCan = k => labOpen() && !!LAB[k] && !studying(k) && rl(k) < labMax(k) && (!LAB[k].need || rl(LAB[k].need) > 0) && S.lab.length < labSlots();
function study(k) { if (!labCan(k)) return false; const t = labDur(k); S.lab.push({ k, left: t, of: t }); return true; }
function unstudy(k) { const i = S.lab.findIndex(x => x.k === k); if (i < 0) return false; S.lab.splice(i, 1); return true; } // no refund: the time is all it costs
function labTick(sec, quiet) { // runs on real time, the whole time away included; returns the projects it finished
  const done = []; for (const x of S.lab.slice()) if ((x.left -= sec) <= 0) { S.lab.splice(S.lab.indexOf(x), 1); S.rs[x.k] = rl(x.k) + 1; done.push({ e: 'lab', k: x.k, L: S.rs[x.k] }); }
  if (done.length) { dirty(); if (!quiet) evs.push(...done); } return done;
}
const awayCap = () => 3600 * (8 + 4 * pk('away') + 4 * rl('night'));
function away(sec) { // the shop keeps going in one-minute steps, at a reduced pace
  sec = Math.min(sec, awayCap()); S.rush = S.fever = 0; md = null; const c0 = S.life, r0 = S.rolls, u0 = uq, w0 = S.wins, e = mod().away, rp0 = S.fl.rep, lv0 = shopLv(), f0 = S.fl.filled, n0 = S.fl.nights; for (let t = 0; t < sec; t += 60) { const d = Math.min(60, sec - t) * e; S.played += d; work(d); eventTick(d); leagueTick(d); shopTick(d); share(); chores(); }
  win = { cash: 0, rolls: 0, t: 0 }; const found = evs.filter(x => x.e === 'found').map(x => x.c), hits = evs.filter(x => x.e === 'hit').map(x => x.c), events = evs.filter(x => x.e === 'event'), seasons = evs.filter(x => x.e === 'season'); evs = []; return { sec, cash: S.life - c0, n: Math.round(S.rolls - r0), fresh: uq - u0, found, events: events.length, champs: events.filter(x => x.champ).length, seasons, rep: S.fl.rep - rp0, shopLv: shopLv() > lv0 ? shopLv() : 0, filled: S.fl.filled - f0, nights: S.fl.nights - n0, best: hits.sort((a, b) => b.p - a.p)[0] };
}
const nextFlow = () => { const c = flow; flow = null; return c; }; // a card the crew really pulled, for the strip
const drain = () => { const e = evs; evs = []; return e; };
return { DISPV, topVer, musW, tixMul, VBOX, vboxVer, vboxCost, vboxLeft, openVerBoxes, CQV, musGapP, log, routeQuote, hireQuote, buyMany, fillWhy: () => why, VMULT, verPrice, CUR, VCOL, VT, VNODE, VMUS, VCEL, VMAST, vlv, vhas, vtOpen, vtCost, vtReady, canVt, buyVt, vaultChores, VER, VN, CLASSIC, MUSW, donateMany, PACKV, MUS, MUSB, pGap, mSize, mHave, mGap, masters, verN, verOf, addVer, slabs, musOpen, musLv, musNeed, musPts, donateLeft, canDonate, donate, FLOOR, NIGHTS, NPAY, REQ, WAIT, TIN, TINT, FLB, flOpen, shopLv, repNeed, flHas, regCap, reqCap, repMul, budget, regOf, addRep, spare, fill, nightFee, nightCap, canNight, host, hostAgain, buyTin, tinTick, shopTick, PREM, GROW, BOXPACKS, AGE, ALLOT, ALLOTT, STAND, standLv, sealOpen, vaultCap, vaultN, grow, boxPrice, boxValue, boxBonus, vaultBonus, vaultWorth, canBox, buyBox, sellBoxes, crack, sealTick, allotTick, allocPrice, buyAlloc, TIERS, GAMES, PERKS, STARS, TREE, NODE, PRESTIGE, SEASONS, JOBS, HOT, GOALS, SETTIERS, EVENTS, MILE, MILEPTS, BOX, packOwn, unpackOwn, loadIndex, loadGame, loaded, begin, tick, handRip, roll, one, odds, batch, mod, worth, rate, need, gradeAvg, grab, nodeCost, openNode, cheapNode, buyAll, autoOpen, TRAITS, FORMATS, FMT, DIVS, divName, SEASON, RETIRE, proLv, proXp, proMul, proOf, lgOpen, fmtRatio, standings, seasonCash, leagueTick, endSeason, newSeason, agents, signCost, sign, retire, tables, freePlayer, lgBase, fillTo, AUTO, autoOn, autoCan, autoSet, autoBuy, gap, hireCost, licCost, perkCost, buyNode, hire, move, buyLic, buyPerk, show, showBonus, aim, tixGain, tixNext, offers, rotate, away, awayCap, share, drain, nextFlow, dirty,
  stars, starNeed, gmDone, uniq, setCount, total, crowns, img, lv, has, pk, acct, acctNeed, upAcct, setEV, setCost, canSet, buySet, bestSet, ripSet, firstSet, routeCost, routeRate, buyRoute, reach, boxCost, openBox, singleCost, canSingle, buySingle, buySingles, openBoxes, boxesLeft, deck, skill, power, winP, canEvent, fee, enter, playGame, msCount, slots, running, repeating, repeat, SPARE, FRANCHISE, LOCS, fp, chGain, fperkCost, buyFperk, locOffers, franchise, LAB, rl, labOpen, labSlots, labMax, labDur, labCan, studying, study, unstudy, labTick, MPERKS, MBONUS, ABONUS, ACH, ACAT, mlv, mlvOf, mxpOf, mtotal, nach, packOf, progress, atLeast,
  get S() { return S; }, get SETS() { return SETS; }, get GS() { return GS; }, get byKey() { return byKey; }, get byId() { return byId; }, get perGame() { return perGame; }, get TOP() { return TOP; } };
})();
