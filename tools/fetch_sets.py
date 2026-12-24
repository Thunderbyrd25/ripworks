"""Step 1 of 2: downloads the card list of every set into tools/.cache (about 12 minutes the first time, then only new sets).
   python tools/fetch_sets.py      then      python tools/build_cards.py
Sources: tcgcsv.com (daily TCGplayer data) and cardrush-dm.jp (Duel Masters). Paced to about 4 requests a second and 1 a second."""
import concurrent.futures as cf, datetime as dt, html, json, os, re, shutil, subprocess, sys, threading, time, urllib.request
sys.stdout.reconfigure(encoding='utf-8')
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.cache'); os.makedirs(CACHE, exist_ok=True)
CATS = [3, 85, 1, 68, 2, 89, 71, 86, 81, 80, 20, 63, 62, 79, 16]
lock = threading.Lock(); nxt = {}

def get(url, gap, binary=False):
    host = url.split('/')[2]
    with lock: t = max(time.time(), nxt.get(host, 0)); nxt[host] = t + gap
    time.sleep(max(0, t - time.time())); err = None
    for n in range(3):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'card-game-data/1.0'}), timeout=60).read()
            return b if binary else b.decode('utf-8', 'replace')
        except Exception as e: err = e; time.sleep(2 + 3 * n)
    print('FAILED', url, err, flush=True)

def archive():
    for back in range(1, 6):
        day = (dt.date.today() - dt.timedelta(days=back)).isoformat()
        if os.path.isdir(os.path.join(CACHE, day)): return day
        b = get(f'https://tcgcsv.com/archive/tcgplayer/prices-{day}.ppmd.7z', .25, True)
        if not b: continue
        f = os.path.join(CACHE, 'p.7z'); open(f, 'wb').write(b)
        subprocess.run([shutil.which('7z') or r'C:\Program Files\7-Zip\7z.exe', 'x', '-y', '-o' + CACHE, f], check=True, stdout=subprocess.DEVNULL); return day
    sys.exit('No price archive found')

def tcg():
    day = archive(); jobs = []
    for c in CATS:
        d = os.path.join(CACHE, 'sets', str(c)); os.makedirs(d, exist_ok=True)
        g = get(f'https://tcgcsv.com/tcgplayer/{c}/groups', .25); open(os.path.join(d, 'groups.json'), 'w', encoding='utf-8').write(g)
        for s in json.loads(g)['results']:
            p = os.path.join(CACHE, day, str(c), str(s['groupId']), 'prices')
            if os.path.exists(p) and not os.path.exists(os.path.join(d, f"{s['groupId']}.json")): jobs.append((c, s['groupId']))
    print('sets to fetch', len(jobs), flush=True); done = [0]
    def one(j):
        c, s = j; r = get(f'https://tcgcsv.com/tcgplayer/{c}/{s}/products', .25)
        if r:
            out = []                              # keep single cards only: [id, name, number, rarity]
            for p in json.loads(r)['results']:
                x = {e['name']: e['value'] for e in p.get('extendedData', [])}
                if ('Number' in x or 'Rarity' in x) and p.get('imageCount'): out.append([p['productId'], p['name'], x.get('Number', ''), x.get('Rarity', '')])
            json.dump(out, open(os.path.join(CACHE, 'sets', str(c), f'{s}.json'), 'w', encoding='utf-8'), ensure_ascii=False)
        done[0] += 1
        if done[0] % 250 == 0: print('sets', done[0], flush=True)
    with cf.ThreadPoolExecutor(8) as p: list(p.map(one, jobs))

def duel():
    d = os.path.join(CACHE, 'dm'); os.makedirs(d, exist_ok=True); base = 'https://www.cardrush-dm.jp/product-list?sort=expensive&page='
    first = get(base + '1', 1); last = max(int(x) for x in re.findall(r'page=(\d+)"', first)); print('duel masters pages', last, flush=True)
    for p in range(1, last + 1):
        f = os.path.join(d, f'{p}.json')
        if os.path.exists(f): continue
        h = first if p == 1 else get(base + str(p), 1); out = []
        for b in re.split(r'(?=/product/\d+" class="item_data_link)', h or '')[1:]:
            pid = re.match(r'/product/(\d+)', b)[1]; n = re.search(r'goods_name">(.*?)</span>', b, re.S); pr = re.search(r'class="figure">([\d,]+)', b); im = re.search(r'data-x2="([^"]+/data/[^"]+)"', b)
            if n and pr and im: out.append([int(pid), html.unescape(re.sub('<.*?>', '', n[1])).strip(), int(pr[1].replace(',', '')), im[1]])
        if out: json.dump(out, open(f, 'w', encoding='utf-8'), ensure_ascii=False)
        if p % 100 == 0: print('dm page', p, flush=True)

if __name__ == '__main__':
    t = threading.Thread(target=duel); t.start(); tcg(); t.join(); print('DONE', flush=True)
