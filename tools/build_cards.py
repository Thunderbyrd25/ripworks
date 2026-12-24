"""Step 2 of 2: sorts every downloaded set into a tier and a kind, and writes data/.   python tools/build_cards.py
Kinds: 0 booster (unlocked through a distributor), 1 special or mini set (collector points), 2 promo (tournament prizes).
Tiers 0 to 5 mix how old a set is (two thirds) with how much its cards are worth (one third), ranked inside each game."""
import bisect, collections, concurrent.futures, glob, json, math, os, re, statistics, sys
sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__)); CACHE = os.path.join(HERE, '.cache'); DATA = os.path.join(HERE, '..', 'data')
DAY = sorted(d for d in os.listdir(CACHE) if re.fullmatch(r'\d{4}-\d\d-\d\d', d))[-1]
BANDS = [.5, 2, 10, 40, 150, 600, 3000]; YEN = 1 / 150
GAMES = [('pokemon', [3, 85]), ('magic', [1]), ('onepiece', [68]), ('yugioh', [2]), ('riftbound', [89]), ('lorcana', [71]), ('gundam', [86]), ('duelmasters', []), ('unionarena', [81]), ('fusionworld', [80]), ('weiss', [20]), ('digimon', [63]), ('fab', [62]), ('swu', [79]), ('vanguard', [16])]
SHARE = [.30, .54, .73, .87, .96]                 # where the tiers cut, from newest and cheapest to oldest and priciest
SEALED = re.compile(r'booster (box|pack|case|display)|\bbox\b(?! topper)|\bcase\b|code card|playmat|bundle|\btin\b|sleeves|\blot\b|set of \d|complete set|\bdisplay\b|^starter deck|deck \[|token pack', re.I)
PROMO = re.compile(r"promo|miscellaneous|player rewards|magicfest|oversize|prize|judge|tournament|league|\bevent\b(?! deck)|winner|pre-?release|premium bandai|organized|convention|champion(s|ship)? ?(card|20|pack|promo)|world championship|worlds|player placement|weekly play|celebration event|mcdonald|gencon|corocoro|jumbo|not for sale|unnumbered|movie exclusive", re.I)
SPECIAL = re.compile(r'\bdeck|revision pack|proving grounds|slx cards|special guests|illumineer.s quest|starter|trial deck|\btin|gift|collection (set|pack|box)|vault|spellbook|secret lair|trainer kit|box set|chronicle set|power up set|supply set|special edition|deluxe edition|mini ?set|half deck|quarter|reprint|blister|pop series|token|energies|best selection|commander|art series|source material|masterpiece|special pack|premium (pack|set|collection)|duel deck|battle set|gold sarcophagus', re.I)
tier = lambda p: bisect.bisect_right(BANDS, p)

# Famous cards that TCGplayer hardly ever sells: ungraded prices read from their pricecharting.com pages on 2026-12-23.
KNOWN = {106999: (4500.00, '1st Edition Holofoil'), 106997: (1150.00, '1st Edition Holofoil'), 107010: (989.00, '1st Edition Holofoil'),
         84198: (4650.00, 'Holofoil'), 89163: (3138.51, '1st Edition Holofoil'), 86903: (963.20, '1st Edition Holofoil'), 86003: (3855.05, 'Holofoil'), 88636: (9243.06, 'Holofoil'),
         90153: (6505.71, 'Holofoil'), 85329: (6476.58, 'Holofoil'), 87427: (2674.45, 'Holofoil'), 87345: (1762.50, 'Holofoil')}

# Not on TCGplayer at all. Nobody sells it ungraded: the price is the lowest recent graded sale found (TAG 8, Goldin, March 2026). Picture: CGC's article about the card.
ILLUSTRATOR = [990000001, 'Pikachu Illustrator', '', 'Contest prize', 488000, 'Holofoil', 'https://images.ctfassets.net/t8bripszr2o9/newsimg-3156d5a14da1736edd1e8a502281cf55/ed48a4f29be44060ad6d3e9fdf51d9d5/Illustrator_OBV_-_Copy20210413102137464.jpg?w=700', 1]

def price(q):
    """Price of one version, and whether it is an estimate. The market price is an average of real sales. Cards that hardly ever sell
    have none, or one stale sale far below every copy on offer, so those meet in the middle between sale and cheapest offer.
    A card with offers but no sales at all comes back as 2, and never counts for more than the best real sale in its set."""
    m, low, mid = q['marketPrice'], q['lowPrice'], q['midPrice']
    if m:
        if m >= 40 and low and low > 2 * m: return min(3 * m, math.sqrt(m * low)), 1
        if m >= 40 and mid and mid < .35 * m: return math.sqrt(m * mid), 1       # one crazy sale, plenty of cheap offers
        return m, 0
    return (low * .5, 2) if low else (0, 2)

def tcg(cat):                                     # sets without a release date carry the time of the download instead, so only midnight counts
    d = os.path.join(CACHE, 'sets', str(cat)); out = []
    for g in json.load(open(os.path.join(d, 'groups.json'), encoding='utf-8'))['results']:
        f = os.path.join(d, f"{g['groupId']}.json"); pf = os.path.join(CACHE, DAY, str(cat), str(g['groupId']), 'prices')
        if not (os.path.exists(f) and os.path.exists(pf)): continue
        P = collections.defaultdict(list); real = 0
        for q in json.load(open(pf, encoding='utf-8'))['results']:
            v, est = price(q); real = max(real, v if est < 2 else 0)
            if v >= .01: P[q['productId']].append((round(v, 2), '' if q['subTypeName'] == 'Normal' else q['subTypeName'] or '', est))
        products = json.load(open(f, encoding='utf-8'))
        for c in products:
            if c[0] in KNOWN: P[c[0]]                # some have no price row at all
        for pid in P: P[pid] = [KNOWN[pid] + (0,)] if pid in KNOWN else [(min(v, real or 40), sub, min(1, e)) for v, sub, e in P[pid]]
        cs = [(pid, n, num, '' if r == 'None' else r, sorted(P[pid])) for pid, n, num, r in products if P.get(pid) and not (SEALED.search(n) and (not num or 'ode card' in n.lower()))]
        top = {c[0] for c in sorted(cs, key=lambda c: -c[4][-1][0])[:5]} | {c[0] for c in cs if c[4][-1][0] >= 150}   # the set's stars use their best version, the rest their plain one
        out.append(dict(k='g%d' % g['groupId'], name=g['name'] + (' (Japanese)' if cat == 85 else ''), date=(g['publishedOn'] or '')[:7] if (g['publishedOn'] or '').endswith('T00:00:00') else '', cat=cat, cards=[[c[0], c[1], c[2], c[3], *v[:2], 0] + [1] * v[2] for c in cs for v in [c[4][-1] if c[0] in top else c[4][0]]]))
    return out

def duel():
    S = {}; seen = set()
    for f in glob.glob(os.path.join(CACHE, 'dm', '*.json')):
        for pid, n, yen, im in json.load(open(f, encoding='utf-8')):
            if pid in seen or '534f4c44' in im or 'PSA' in n or re.search('BOX|ボックス|パック|セット|デッキ|スリーブ|未開封|プレイマット|状態', n): continue
            num = re.search(r'\{(.*?)\}', n)
            if not num: continue
            seen.add(pid); code = num[1].upper().replace('　', ' ').strip()
            m = re.match(r'(P\d+/Y\d+|DM[A-Z]*-?\d+|\d\d[A-Z]+\d*|[A-Z]+\d*)', code); key = 'PROMO' if re.match(r'P\d*/?Y|P\d', code) else (m[1] if m else 'OTHER')
            rar = re.search('【(.*?)】', n); name = re.sub(r'【.*?】|\{.*?\}|《.*?》|〔.*?〕|\[.*?\]', '', n).strip()
            if key == 'PROMO': y = re.search(r'Y(\d+)', code); key = 'PROMO Y' + (y[1].zfill(2) if y else '00')
            S.setdefault(key, []).append([900000000 + pid, name, num[1], rar[1] if rar else '', max(.05, round(yen * YEN, 2)), 'Japanese', im.split('/_/')[1][:-4]])
    out = []
    for k, cs in S.items():
        y = re.match(r'(\d\d)', k); q = re.match(r'PROMO Y(\d+)', k); d = re.match(r'(?:DM)?([A-Z]*)-?(\d+)', k); date = ''
        if y: date = f'20{y[1]}-06'
        elif q: date = f'{2001 + int(q[1])}-06' if int(q[1]) else ''
        elif d: base = {'': 2002, 'C': 2004, 'R': 2011, 'X': 2012, 'D': 2012, 'RP': 2017, 'EX': 2018, 'BD': 2018, 'SD': 2018, 'ART': 2020}.get(d[1]); date = f'{min(2026, base + int(d[2]) // 5)}-06' if base else ''
        out.append(dict(k='d' + k.replace(' ', ''), name=('Promos, year ' + str(int(q[1])) if q and int(q[1]) else 'Promos' if q else 'Duel Masters ' + k), date=date, cat=0, cards=cs, promo=bool(q)))
    return out

def rank(xs):
    o = sorted(range(len(xs)), key=lambda i: xs[i]); r = [0] * len(xs)
    for p, i in enumerate(o): r[i] = p / max(1, len(xs) - 1)
    return r

def game(gi):
    key, cats = GAMES[gi]; raw = [s for c in cats for s in tcg(c)] if cats else duel(); sets = []; odds = {}
    for s in raw:
        if s['name'].startswith('Vending Machine cards'): s['date'] = '1998-06'   # undated at the source
    if gi == 0: next(s for s in raw if s['k'] == 'g24194')['cards'].append(ILLUSTRATOR)   # CoroCoro promos
    for s in raw:
        s['kind'] = 2 if s.get('promo') or PROMO.search(s['name']) else 1 if SPECIAL.search(s['name']) or len(s['cards']) < 25 else 0
        if s['kind'] == 0 and s['cards'] and s['date'] > '2005' and sum(c[4] < 2 for c in s['cards']) < .1 * len(s['cards']): s['kind'] = 1   # a modern set without cheap cards is a bonus set, not a booster
        if not s['cards']: continue
        if len(s['cards']) < 8 and gi != 4:       # crumbs: fold into one set per game and kind
            k = 2 if s['kind'] == 2 else 1; o = odds.setdefault(k, dict(k=f'x{gi}-{k}', name='Loose promos' if k == 2 else 'Odds and ends', date='', cat=0, cards=[], kind=k)); o['cards'] += s['cards']; continue
        sets.append(s)
    sets += [o for o in odds.values()]; used = set()
    for s in sets:
        s['cards'] = [c for c in s['cards'] if not (c[0] in used or used.add(c[0]))]; s['cards'].sort(key=lambda c: c[4])
    sets = [s for s in sets if s['cards']]; dates = sorted(s['date'] for s in sets if s['date']); mid = dates[len(dates) // 2] if dates else '2020-01'
    for kind in (0, 1, 2):
        L = [s for s in sets if s['kind'] == kind]
        if not L: continue
        val = rank([statistics.mean(math.log(c[4] + .05) for c in s['cards']) for s in L]); age = rank([-int((s['date'] or mid).replace('-', '')) for s in L]); score = rank([.65 * a + .35 * v for a, v in zip(age, val)])
        for s, x in zip(L, score): s['tier'] = bisect.bisect_right(SHARE, x) if len(L) > 5 else min(5, round(x * (len(L) - 1)))
    for s in sets:                               # small sets full of dear cards must not sit in a low tier, where boxes and local events reach them
        if s['kind']:
            mid = statistics.median(c[4] for c in s['cards']); big = sum(c[4] >= 600 for c in s['cards']) / len(s['cards'])
            s['tier'] = max(s['tier'], 5 if mid >= 100 or big > .2 else 4 if mid >= 40 or big > .08 else 3 if mid >= 15 or big > .03 else 0)
        if s['k'] == 'g24194': s['tier'] = 5      # CoroCoro promos start in 1996 but have no date, and hold the Illustrator
    sets.sort(key=lambda s: (s['kind'], s['tier'], statistics.mean(c[4] for c in s['cards'])))
    top = max((c for s in sets for c in s['cards']), key=lambda c: c[4]); ts = next(s for s in sets if top in s['cards']); f = os.path.join(DATA, 'cards', f'{gi}.js'); words = {}; word = lambda w: words.setdefault(w, len(words))
    slim = lambda c: [c[0], c[1], c[2], word(c[3]), int(c[4]) if c[4] == int(c[4]) else round(c[4], 2), word(c[5])] + (c[6:] if c[6] or c[7:] else [])
    with open(f, 'w', encoding='utf-8', newline='\n') as o:
        o.write(f'// {key}. Each set: its key, then cards as id, name, number, rarity, price in USD, version, then for some an image (0 = TCGplayer image by id), 1 if the price is an estimate\nRIP_CARDS({gi},[\n' + ',\n'.join(json.dumps([s['k'], [slim(c) for c in s['cards']]], ensure_ascii=False, separators=(',', ':')) for s in sets) + '\n],' + json.dumps(list(words), ensure_ascii=False) + ');\n')
    n = sum(len(s['cards']) for s in sets); best = sorted((c for s in sets for c in s['cards']), key=lambda c: -c[4])[:9]; info = ['  TOP ' + key + ': ' + ' | '.join(f"{c[1][:38]} {c[5][:7]} {c[4]:.0f}{'~' if c[7:] else ''}" for c in best), f"{key:12} sets {[sum(1 for s in sets if s['kind'] == k) for k in range(3)]} tiers {[sum(1 for s in sets if s['tier'] == t and s['kind'] == 0) for t in range(6)]} cards {n}, {os.path.getsize(f) // 1024} KB, crown {top[1]} {top[4]}"]
    for t in range(6): L = [s for s in sets if s['kind'] == 0 and s['tier'] == t]; info.append(f'    {t} ' + ' | '.join(f"{s['name']} {s['date'][:4]}" for s in L[::max(1, -(-len(L) // 4))]))
    return [[s['k'], gi, s['name'], s['date'], s['tier'], s['kind'], len(s['cards'])] for s in sets], [gi, ts['k'], *top], n, info

if __name__ == '__main__':
    os.makedirs(os.path.join(DATA, 'cards'), exist_ok=True)
    with concurrent.futures.ProcessPoolExecutor(4) as p: R = list(p.map(game, range(len(GAMES))))
    for r in R: print('\n'.join(r[3]))
    index = [x for r in R for x in r[0]]
    with open(os.path.join(DATA, 'sets.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('// key, game, name, released, tier 0-5, kind (0 booster, 1 special, 2 promo), cards\n' + f'globalThis.CARD_DATE={json.dumps(DAY)};\nglobalThis.RIP_SETS=[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in index) + '\n];\n// the most valuable card of each game: game, set, then the card\nglobalThis.RIP_TOPS=' + json.dumps([r[1] for r in R], ensure_ascii=False, separators=(',', ':')) + ';\n')
    print('DONE', len(index), 'sets', sum(r[2] for r in R), 'cards')
