"""Builds data/cards.js from real card prices. Re-run any time to refresh prices.
   python tools/build_cards.py               every game (needs 7-Zip, takes about 2 minutes)
   python tools/build_cards.py duelmasters   just one game, by its key in GAMES
Sources: tcgcsv.com (daily TCGplayer prices) and cardrush-dm.jp (Duel Masters, yen)."""
import bisect, concurrent.futures as cf, datetime as dt, html, json, os, random, re, shutil, subprocess, sys, threading, time, urllib.request
sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__)); CACHE = os.path.join(HERE, '.cache')
OUT = os.path.join(HERE, '..', 'data', 'cards.js')
UA = {'User-Agent': 'card-game-data/1.0'}
BANDS = [.5, 2, 10, 40, 150, 600, 3000]          # tier edges in dollars
WANT = [70, 50, 50, 40, 30, 20, 12, 6]           # cards per tier per game
YEN = 1 / 150                                     # rough yen to dollar rate
GAMES = [('pokemon', [3, 85]), ('magic', [1]), ('onepiece', [68]), ('yugioh', [2]), ('riftbound', [89]),
  ('lorcana', [71]), ('gundam', [86]), ('duelmasters', []), ('unionarena', [81]), ('fusionworld', [80]),
  ('weiss', [20]), ('digimon', [63]), ('fab', [62]), ('swu', [79]), ('vanguard', [16])]
FORCE_GROUPS = {85: [24194]}                      # CoroCoro promos
FORCE_NAMES = {'Shining Mew'}
SEALED = re.compile(r'booster|\bbox\b|\bcase\b|\bdeck\b|code card|playmat|\bpack\b|bundle|\btin\b|sleeves|\blot\b|set of \d|complete set|\bdisplay\b', re.I)
rnd = random.Random(7); lock = threading.Lock(); nxt = [0.0]

def get(url, binary=False, gap=.25):
    with lock:                                    # one shared pace for every thread
        t = max(time.time(), nxt[0]); nxt[0] = t + gap
    time.sleep(max(0, t - time.time()))
    for n in range(3):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
            return b if binary else b.decode('utf-8', 'replace')
        except Exception as e:
            err = e; time.sleep(1 + 2 * n)
    print('FAILED', url, err); return None

def archive():
    for back in range(1, 6):
        day = (dt.date.today() - dt.timedelta(days=back)).isoformat(); d = os.path.join(CACHE, day)
        if os.path.isdir(d): return d
        b = get(f'https://tcgcsv.com/archive/tcgplayer/prices-{day}.ppmd.7z', True)
        if not b: continue
        os.makedirs(CACHE, exist_ok=True); f = os.path.join(CACHE, 'p.7z'); open(f, 'wb').write(b)
        z = shutil.which('7z') or r'C:\Program Files\7-Zip\7z.exe'
        subprocess.run([z, 'x', '-y', '-o' + CACHE, f], check=True, stdout=subprocess.DEVNULL); return d
    sys.exit('No price archive found')

def sane(q):
    m, mid, low = q['marketPrice'], q['midPrice'], q['lowPrice']
    if not m: return False
    if m < 40: return True
    if not mid or not low: return m >= 3000       # the rarest cards often have no live listing
    return .35 <= mid / m <= 3 and low / m <= 2   # drop one-off sales that don't match listings

def pick(cands):
    tiers = [[] for _ in WANT]; seen = set()
    for c in cands: tiers[bisect.bisect_right(BANDS, c[5])].append(c)
    out = []
    for t in range(7, -1, -1):
        L = tiers[t]; rnd.shuffle(L); L.sort(key=lambda c: c[1] not in FORCE_NAMES); n = 0
        for c in L:
            if c[0] in seen: continue
            seen.add(c[0]); out.append(c); n += 1
            if n >= WANT[t]: break
    return out

def tcg(cat, root, ngroups, pool):
    names = {g['groupId']: g['name'] for g in json.loads(get(f'https://tcgcsv.com/tcgplayer/{cat}/groups'))['results']}
    P = {}
    for g in os.listdir(os.path.join(root, str(cat))):
        try: P[int(g)] = json.load(open(os.path.join(root, str(cat), g, 'prices')))['results']
        except Exception: pass
    big = [g for g in P if g in names and sum(1 for q in P[g] if q['marketPrice']) >= 25]
    score = {g: sum(1 for q in P[g] if (q['marketPrice'] or 0) >= 150 and sane(q)) for g in big}
    big.sort(key=lambda g: -score[g]); top = big[:ngroups // 2]; rest = big[ngroups // 2:]; rnd.shuffle(rest)
    groups = list(dict.fromkeys(FORCE_GROUPS.get(cat, []) + top + rest))[:ngroups]
    raw = list(pool.map(lambda g: get(f'https://tcgcsv.com/tcgplayer/{cat}/{g}/products'), groups))
    out = []
    for g, r in zip(groups, raw):
        if not r: continue
        prod = {}
        for p in json.loads(r)['results']:
            x = {e['name']: e['value'] for e in p.get('extendedData', [])}
            if not ('Number' in x or 'Rarity' in x) or SEALED.search(p['name']) or not p.get('imageCount'): continue
            prod[p['productId']] = (p['name'], x.get('Number', ''), x.get('Rarity', ''))
        for q in P[g]:
            if q['productId'] in prod and sane(q):
                n, num, rar = prod[q['productId']]; sub = q['subTypeName'] or ''
                if cat == 85: sub = 'Japanese' + ('' if sub == 'Normal' else ' ' + sub)
                out.append([q['productId'], n, names[g], num, rar if rar != 'None' else '', round(q['marketPrice'], 2), '' if sub == 'Normal' else sub, 0])
    return out

def duel():
    out = {}; base = 'https://www.cardrush-dm.jp/product-list?sort=expensive&page='
    first = get(base + '1', gap=1); last = max([int(x) for x in re.findall(r'page=(\d+)"', first)] or [1])
    pages = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 17, 20] + [int(last * f) for f in (.15, .25, .4, .5, .65, .8, .95)]
    for p in sorted({p for p in pages if 1 <= p <= max(last, 20)}):
        h = first if p == 1 else get(base + str(p), gap=1)
        if not h: continue
        for m in re.finditer(r'/product/(\d+)" class="item_data_link">(.*?)</p>\s*</div>|/product/(\d+)"[^>]*item_data_link(.*?)円', h, re.S):
            pid = int(m[1] or m[3]); b = m[0]
            n = re.search(r'goods_name">(.*?)</span>', b, re.S); pr = re.search(r'class="figure">([\d,]+)', b); im = re.search(r'data-x2="([^"]+/data/[^"]+)"', b)
            if not (n and pr and im): continue
            if '534f4c44' in im[1]: continue               # sold out: old price, stamped picture
            n = html.unescape(re.sub('<.*?>', '', n[1])).strip()
            if re.search('BOX|ボックス|パック|セット|デッキ|スリーブ|未開封', n) or 'PSA' in n: continue
            rar = re.search('【(.*?)】', n); num = re.search(r'\{(.*?)\}', n)
            name = re.sub(r'【.*?】|\{.*?\}|《.*?》|〔.*?〕', '', n).strip()
            st = num[1].split('/')[0] if num else ''
            out[pid] = [900000000 + pid, name, 'Duel Masters ' + re.sub(r'[^A-Z0-9-].*$', '', st), num[1] if num else '', rar[1] if rar else '', round(int(pr[1].replace(',', '')) * YEN, 2), 'Japanese', im[1]]
    print('duel masters pages', last, 'found', len(out)); return list(out.values())

def main():
    t0 = time.time(); root = archive(); data = {}; only = sys.argv[1:]
    if only:                                      # keep the other games as they are
        old = json.loads(open(OUT, encoding='utf-8').read().split('CARD_ROWS=', 1)[1].rstrip().rstrip(';'))
        for gi, (key, _) in enumerate(GAMES):
            if key not in only: data[key] = [[r[0]] + r[2:] for r in old if r[1] == gi]
    with cf.ThreadPoolExecutor(6) as pool, cf.ThreadPoolExecutor(1) as solo:
        dm = solo.submit(duel) if not only or 'duelmasters' in only else None
        for key, cats in GAMES:
            if not cats or key in data: continue
            c = []
            for k in cats: c += tcg(k, root, 26 if len(cats) == 1 else 20, pool)
            data[key] = pick(c); print(key, len(c), '->', len(data[key]), f'{time.time()-t0:.0f}s', flush=True)
        if dm: data['duelmasters'] = pick(dm.result())
    rows = []
    for gi, (key, _) in enumerate(GAMES):
        cs = sorted(data[key], key=lambda c: c[5]); print(key, [sum(1 for c in cs if bisect.bisect_right(BANDS, c[5]) == t) for t in range(8)], '| top:', cs[-1][1], cs[-1][5])
        rows += [[c[0], gi] + c[1:] for c in cs]
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// id, game, name, set, number, rarity, price in USD, finish, image url (0 = TCGplayer image by id)\n')
        f.write(f'globalThis.CARD_DATE={json.dumps(os.path.basename(root))};\nglobalThis.CARD_ROWS=[\n')
        f.write(',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rows) + '\n];\n')
    print('DONE', len(rows), 'cards', os.path.getsize(OUT) // 1024, 'KB', f'{time.time()-t0:.0f}s')
main()
