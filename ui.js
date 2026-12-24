// Ripworks page: panels, tree, binder, input.
{
const R = Rip, $ = i => document.getElementById(i), KEY = 'ripworks-save';
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const fmt = n => { if (n < 1000) return n.toFixed(n < 100 ? 2 : 0); if (n < 1e6) return Math.floor(n).toLocaleString('en-US'); let i = 0; n /= 1e6; const u = ['M', 'B', 'T', 'Qa', 'Qi', 'Sx']; while (n >= 1000 && i < 5) { n /= 1000; i++; } return n.toFixed(2) + u[i]; };
const usd = n => '$' + (n >= 100 && n < 1e6 ? Math.round(n).toLocaleString('en-US') : fmt(n)), usd0 = n => usd(n).replace('.00', ''), num = n => n < 1000 ? n < 10 ? n.toFixed(1) : String(Math.floor(n)) : fmt(n);
const chance = p => p >= .01 ? (p * 100).toFixed(1) + '%' : '1 in ' + Math.round(1 / p).toLocaleString('en-US'), s_ = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
R.load(CARD_ROWS);
let S, tab = 'pulls', view = 'shop', page = 0, resetting = false, tipId = 'open';

// saves
const pack = () => JSON.stringify(Object.assign({}, S, { at: Date.now(), hot: null }));
function save() { if (!resetting) try { localStorage.setItem(KEY, pack()); } catch {} }
const good = d => d && (d.v === 1 || d.v === 2) && d.own && typeof d.own === 'object';
function boot(txt) {
  let d = null; if (txt) try { d = JSON.parse(txt); if (!good(d)) throw 0; if (d.v === 1) localStorage.setItem(KEY + '-v1', txt); } catch { if (!good(d)) { d = null; try { localStorage.setItem(KEY + '-damaged', txt); } catch {} } }
  S = R.begin(d); if (d && d.v === 2) welcome((Date.now() - d.at) / 1000); $('pulled').innerHTML = ''; $('strip').innerHTML = ''; all(); if (!S.games.length) first();
}
function all() { rooms(); packFace(); printing(); crew(); goal(); tabs(); panel(); if (view === 'tree') tree(); if (view === 'binder') binder(); stats(); }
function first() {
  open(`<h2>Pick your first card game</h2><p>You will rip its packs from here on. The other games come later.</p><div id="pick">${R.GAMES.map((G, i) => `<button class="pack" style="--c:${G.c};--i:${G.i}" data-g="${i}"><strong>${G.s}</strong><span>${G.n}</span></button>`).join('')}</div>`, () => { $('dlg').dataset.stay = 1; $('pick').onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; R.buyLic(+b.dataset.g); delete $('dlg').dataset.stay; $('dlg').close(); all(); save(); }; });
}
function welcome(sec) {
  if (!(sec > 90) || !S.crew) return; const a = R.away(sec); if (a.n < 1) return; const h = Math.floor(a.sec / 3600), m = Math.floor(a.sec % 3600 / 60);
  open(`<h2>While you were away</h2><p>Your crew worked for ${h ? h + ' h ' : ''}${m} min. They made <b>${usd(a.cash)}</b> from <b>${fmt(a.n).replace('.00', '')}</b> cards, ${a.fresh} of them new to your binder.${a.found.length ? ` The hunters found <b>${esc(a.found[0].n)}</b>.` : ''}</p>${a.best ? `<div class="toast" style="--t:${R.TIERS[a.best.t].c}">${face(a.best)}<div><b>${esc(a.best.n)}</b>Best new pull, ${usd(a.best.p)}</div></div>` : ''}<div class="btns"><button class="go" data-close>Back to the shop</button></div>`);
}

// cards and packs
const face = (c, extra = '', cls = '', attr = '') => `<span class="card ${cls}" ${attr} style="--t:${R.TIERS[c.t].c}"><span class="fall">${esc(c.n)}</span><img src="${esc(R.img(c))}" alt="" loading="lazy" referrerpolicy="no-referrer" style="position:relative" onerror="this.remove()">${extra}</span>`;
function packFace() { const G = R.GAMES[S.print] || { c: '#ff5a3c', i: '#fff', s: 'MIX' }, f = R.has('recycle') && S.foil >= 1; $('rip').className = 'pack' + (f ? ' foil' : ''); $('rip').style.cssText = `--c:${G.c};--i:${G.i}`; $('rip').innerHTML = `<i></i><strong>${G.s}</strong><span>${R.has('auto') ? 'Rips itself' : 'Click to rip'}<br>${R.mod().pack} cards${f ? ', foil' : ''}</span>`; }
function printing() { $('printing').hidden = S.games.length < 2; $('print').innerHTML = S.games.map(g => `<option value="${g}" ${S.print === g ? 'selected' : ''}>${R.GAMES[g].n}</option>`).join('') + `<option value="-1" ${S.print < 0 ? 'selected' : ''}>A mix of everything</option>`; }
$('print').onchange = e => { S.print = +e.target.value; packFace(); };
function reveal(r) { let d = 0; $('pulled').innerHTML = r.cards.map(o => { const h = o.c.t >= 3; const x = face(o.c, o.isNew ? '<span class="new">New</span>' : '', h ? 'hit' : '', `role="button" tabindex="0" data-card="${o.c.i}" title="${esc(o.c.n)}, ${usd(o.c.p)}"`).replace('style="--t', `style="animation-delay:${d}ms;--t`); d += h ? 260 : 90; return x; }).join(''); const top = r.cards[r.cards.length - 1]; if (top.c.t >= 4) chime(top.c.t); if (top.c.t >= 5) hit(top.c, top.isNew); after(); }
const rip = () => { if (!S.games.length) return; const r = R.handRip(); if (r) reveal(r); };
$('rip').onclick = rip; addEventListener('keydown', e => { if (e.code === 'Space' && view === 'shop' && !$('dlg').open && !/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) { e.preventDefault(); rip(); } });
$('pulled').onclick = $('strip').onclick = e => { const c = e.target.closest('[data-card]'); if (c) detail(R.CARDS[c.dataset.card]); }; $('pulled').onkeydown = e => { if (e.key === 'Enter') e.target.click(); };
$('gold').onclick = () => R.grab();

// rooms appear as you go
function rooms() {
  const nav = v => document.querySelector(`[data-view=${v}]`); nav('tree').hidden = S.hand < 3 && !Object.keys(S.tree).length; nav('binder').hidden = !R.uniq(); $('crew').hidden = $('strip').hidden = !R.has('hire'); $('stage').classList.toggle('early', !R.has('hire'));
  if (!$('pulled').children.length) $('pulled').innerHTML = '<p>Rip the pack. Every card pays its real market price, and the first copy of each goes in your binder.</p>';
}
function crew() { // whole crew panel; numbers refresh in crewNow
  if (!R.has('hire')) return; const J = Object.keys(R.JOBS).filter(j => R.has(R.JOBS[j].need));
  $('crew').innerHTML = `<div class="top"><h2 id="cN"></h2>${R.has('manager') ? `<button id="bal" class="${S.balance ? 'on2' : ''}">Manager balances: ${S.balance ? 'on' : 'off'}</button>` : ''}<button class="go" id="hire" data-cost="0"></button></div><div id="jobs">${J.map(j => `<div class="job" data-j="${j}"><h3>${R.JOBS[j].n}<span></span></h3><p></p><div class="b"><b></b><button data-d="-1" aria-label="One fewer ${R.JOBS[j].n}">−</button><button data-d="1" aria-label="One more ${R.JOBS[j].n}">+</button></div></div>`).join('')}</div>`;
  $('hire').onclick = () => { if (R.hire()) crewNow(); }; if ($('bal')) $('bal').onclick = () => { S.balance = !S.balance; R.share(); crew(); }; $('jobs').onclick = e => { const d = e.target.dataset.d; if (d) { const was = S.balance; R.move(e.target.closest('.job').dataset.j, +d); was ? crew() : crewNow(); } }; crewNow();
}
function crewNow() {
  if (!R.has('hire') || !$('hire')) return; const m = R.mod(); $('cN').textContent = s_(S.crew, 'crew member'); const c = R.hireCost(); $('hire').textContent = `Hire for ${usd0(c)}`; $('hire').dataset.cost = c;
  const T = { rip: [`${num(R.rate('rip'))} packs a second, ${m.pack} cards each`, R.has('recycle') ? 'Uses foil first' : ''], rec: [`Turns up to ${num(R.rate('rec'))} bulk a second into foil, 5 for 1`, `${num(S.bulk)} bulk, ${num(S.foil)} foil`], grade: [`Grades ${num(R.rate('grade'))} hits a second. ${(m.ten * 100).toFixed(0)}% come back a perfect 10 and yield a gem`, `${num(S.raw)} waiting, ${num(S.gems)} gems`], hunt: ['', ''] };
  if (S.target) { const t = R.byId.get(S.target), n = R.need(t); T.hunt = [`Tracking ${t.n}`, `${num(S.lead)} of ${num(n)} gems`]; } else T.hunt = ['Open a card in your binder and choose Hunt this card', `${num(S.gems)} gems ready`];
  for (const el of document.querySelectorAll('.job')) { const j = el.dataset.j, set = (q, v) => { const n = el.querySelector(q); if (n.textContent !== v) n.textContent = v; }; set('h3 span', String(S.job[j])); set('p', T[j][0]); set('.b b', T[j][1]); }
}

// side panel
const row = (a, n, d, cost, tix, done) => `<button class="row" ${a} ${done ? 'disabled' : `data-cost="${cost}"`} ${tix ? 'data-tix="1"' : ''}><b>${n}</b><small>${d}</small><em>${done || (tix ? s_(cost, 'ticket') : usd0(cost))}</em></button>`;
const pct = v => v < 1 ? Math.round(v * 100) + '%' : v; let pullSig = '';
function tabs() { const L = [['pulls', 'Pulls'], R.has('lic') && ['games', 'Games'], R.has('display') && ['show', 'Display'], (S.rot || S.life > 2e5) && ['rot', 'Rotation']].filter(Boolean); if (!L.some(l => l[0] === tab)) tab = 'pulls'; const h = L.map(([k, n]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join(''), el = document.querySelector('.tabs'); if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } }
function panel() {
  let h = '';
  if (tab === 'pulls') { h = S.pulls.length ? S.pulls.slice(0, 12).map(([id, nw]) => { const c = R.byId.get(id); return c ? `<button class="pull" data-card="${c.i}">${face(c)}<span><b>${esc(c.n)}</b><small>${nw ? 'New, ' : ''}${R.TIERS[c.t].n}, ${R.GAMES[c.g].n}</small></span><strong style="color:${R.TIERS[c.t].c}">${usd(c.p)}</strong></button>` : ''; }).join('') : '<p>New cards and good pulls show up here.</p>'; pullSig = sig();
    const o = R.odds(R.mod().luck); h += '<h3>Odds per card</h3><div class="odds">' + R.TIERS.map((T, i) => `<span>${T.n}</span><u style="--t:${T.c};width:${Math.max(1, Math.sqrt(o[i]) * 100)}%"></u><span>${chance(o[i])}</span>`).join('') + '</div><p>Tiers follow real prices: ' + R.TIERS.slice(1).map(T => `${T.n} from ${usd(T.from)}`).join(', ') + '.</p>'; }
  if (tab === 'games') h = '<p>Collect a game\'s cards to earn its stars. Stars are permanent.</p>' + R.GAMES.map((G, i) => { const own = S.games.includes(i), n = R.perGame[i], T = R.total(i), P = R.PERKS[G.k]; return `<button class="row" ${own ? `data-bind="${i}"` : `data-lic="${i}" data-cost="${R.licCost()}"`}><b><span style="background:${G.c};color:${G.i};padding:1px 6px;border-radius:4px;font-size:14px">${G.s}</span> ${G.n}</b><small>${R.stars(i)} of 5 stars. Each: ${G.k === 'cheap' ? '' : '+'}${pct(P[1])} ${P[0]}</small><em>${own ? n + '/' + T : usd0(R.licCost())}</em><span class="bar"><i style="width:${n / T * 100}%"></i></span></button>`; }).join('');
  if (tab === 'show') { const n = R.mod().slots; h = `<p>Pick your favourites. Rarer cards give more, and each game gives its own bonus.</p><div id="shown">${S.shown.map(id => { const c = R.byId.get(id); return face(c, '', '', `role="button" tabindex="0" data-card="${c.i}"`); }).join('')}${'<span class="empty"></span>'.repeat(Math.max(0, n - S.shown.length))}</div>${S.shown.map(id => { const c = R.byId.get(id), P = R.PERKS[R.GAMES[c.g].k]; return `<p><b>${esc(c.n)}</b>: ${pct(R.showBonus(c))} ${P[0]}</p>`; }).join('')}<button id="toBinder">Choose from binder</button>`; }
  if (tab === 'rot') { const t = R.tixGain(); h = `<p>Rotate the set to start a fresh, faster run. You keep every room you opened, your licences, binder, gems and half your crew. Cash and number upgrades reset. Each ticket also adds 5% to sale prices for good.</p>${S.season ? `<p>Now: <b>${R.SEASONS[S.season][0]}</b>. ${R.SEASONS[S.season][1]}.</p>` : ''}<button class="go" id="doRot" ${t < 1 ? 'disabled' : ''}>Rotate for ${s_(t, 'ticket')}</button><p>Next ticket at ${usd0(R.tixNext())} earned. You are at ${usd0(S.life)}.</p><h3>${s_(S.tix, 'ticket')} to spend</h3>` + Object.entries(R.PRESTIGE).map(([k, u]) => row(`data-perk="${k}"`, `${u.n}${R.pk(k) ? ' ' + R.pk(k) : ''}`, u.d, R.perkCost(k), 1, u.max && R.pk(k) >= u.max ? 'Maxed' : '')).join(''); }
  $('panel').innerHTML = h; afford();
}
const sig = () => S.pulls.length + '|' + S.pulls[0] + '|' + S.rolls;
document.querySelector('.tabs').onclick = e => { const t = e.target.dataset.tab; if (t) { tab = t; tabs(); panel(); } };
$('panel').onclick = e => {
  const c = e.target.closest('[data-card]'); if (c) return detail(R.CARDS[c.dataset.card]); const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.bind) { $('fg').value = d.bind; return go('binder'); } if (b.id === 'toBinder') { $('fo').value = 'own'; return go('binder'); } if (b.id === 'doRot') return rotate();
  if (d.lic && R.buyLic(+d.lic)) { toast(`<div><b>${R.GAMES[d.lic].n} licensed</b>Choose what to rip under the pack.</div>`); all(); } if (d.perk && R.buyPerk(d.perk)) all();
};
function rotate() { const t = R.tixGain(); open(`<h2>Pick the next season</h2><p>You gain ${s_(t, 'ticket')}. The season you pick lasts until you rotate again.</p>${R.offers().map(k => `<button class="row" data-s="${k}" style="margin-top:8px"><b>${R.SEASONS[k][0]}</b><small>${R.SEASONS[k][1]}</small></button>`).join('')}<div class="btns"><button data-close>Not yet</button></div>`, () => document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { R.rotate(b.dataset.s); $('dlg').close(); all(); save(); })); }
function goal() { const G = R.GOALS[S.goal], at = G && Math.min(G[2], G[1](S)); const h = G ? `<div>${G[0]}${G[2] > 1 ? ` (${Math.floor(at).toLocaleString('en-US')}/${G[2].toLocaleString('en-US')})` : ''}</div><span>+${usd0(G[3])}</span>` : ''; if ($('goal').dataset.h !== h) { $('goal').dataset.h = h; $('goal').innerHTML = h; } }

// upgrade tree
const ICON = { sell: 'M4 4h8l9 9-8 8-9-9zM8 7a1.5 1.5 0 1 0 .1 0', luck: 'M12 2l3 7 7 .6-5.400 4.600 1.700 7.200L12 17.500 5.700 21.400l1.700-7.200L2 9.600 9 9z', rip: 'M6 2h12v20H6zM6 6h12M6 18h12', room: 'M5 22V3h14v19M15 12v2M3 22h18', crew: 'M12 3a4 4 0 1 0 .1 0M4 21c0-9 16-9 16 0z', foil: 'M12 2l8 10-8 10-8-10zM4 12h16', grade: 'M5 2h14v20H5zM8 9h8v10H8zM9 5h6' };
const GX = 162, GY = 112, X0 = 5.4, Y0 = 5.4, px = n => (n.x + X0) * GX, py = n => (n.y + Y0) * GY;
const shownNode = n => R.lv(n.id) || R.openNode(n.id), near = n => !shownNode(n) && R.openNode(R.NODE[n.from].id);
function tree(center) {
  const v = R.TREE.filter(n => shownNode(n) || near(n)), W = 13.6 * GX, H = 10.6 * GY;
  $('map').style.cssText = `width:${W}px;height:${H}px`; $('map').innerHTML = `<svg width="${W}" height="${H}">${v.filter(n => n.from).map(n => { const p = R.NODE[n.from]; return `<path d="M${px(p) + 68} ${py(p) + 42}L${px(n) + 68} ${py(n) + 42}" stroke="${R.lv(n.id) ? '#ff5a3c' : '#2b6b75'}" stroke-width="${R.lv(n.id) ? 6 : 4}" ${shownNode(n) ? '' : 'stroke-dasharray="6 8"'}/>`; }).join('')}</svg>` + v.map(n => { const l = R.lv(n.id), mx = l >= n.max, sh = shownNode(n); return `<button class="node ${n.keep ? 'room' : ''} ${mx ? 'max' : l ? 'own' : ''} ${sh ? '' : 'dim'}" style="left:${px(n)}px;top:${py(n)}px" data-n="${n.id}" ${sh && !mx ? `data-ncost="${R.nodeCost(n.id)}"` : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="${ICON[n.kind]}"/></svg><span>${sh ? n.n : 'Not yet'}</span><em>${!sh ? '?' : mx ? 'Done' : usd0(R.nodeCost(n.id)) + (n.max > 1 && n.max < 99 ? `, ${l}/${n.max}` : '')}</em></button>`; }).join('');
  if (center) { const o = R.NODE.open, el = $('scroll'); const far = v.filter(n => shownNode(n) && !R.lv(n.id)).sort((a, b) => R.nodeCost(a.id) - R.nodeCost(b.id))[0] || o; el.scrollLeft = px(far) + 68 - el.clientWidth / 2; el.scrollTop = py(far) + 42 - el.clientHeight / 2; }
  tip(tipId); affordTree();
}
function tip(id) { tipId = id; const n = R.NODE[id]; if (!n) return; $('tip').innerHTML = shownNode(n) ? `<b>${n.n}</b><span>${n.d}${n.max > 1 ? ' per level' : ''}.</span><span>${n.keep ? 'Stays open forever.' : 'Resets when you rotate.'}</span>` : `<b>Not yet</b><span>Buy ${shownNode(R.NODE[n.from]) ? R.NODE[n.from].n : 'the one before it'} to see this.</span>`; }
function affordTree() { for (const b of document.querySelectorAll('[data-ncost]')) b.classList.toggle('can', S.cash >= +b.dataset.ncost); }
let pan = null; const sc = $('scroll');
sc.onpointerdown = e => { if (e.pointerType === 'mouse') pan = { x: e.clientX, y: e.clientY, l: sc.scrollLeft, t: sc.scrollTop, m: 0 }; };
addEventListener('pointermove', e => { if (pan) { const dx = e.clientX - pan.x, dy = e.clientY - pan.y; if (Math.abs(dx) + Math.abs(dy) > 6) pan.m = 1; if (pan.m) { sc.scrollLeft = pan.l - dx; sc.scrollTop = pan.t - dy; } } }); addEventListener('pointerup', () => { const m = pan && pan.m; pan = null; if (m) { sc.dataset.moved = 1; setTimeout(() => delete sc.dataset.moved, 0); } });
$('map').onclick = e => { const b = e.target.closest('.node'); if (!b || sc.dataset.moved) return; tip(b.dataset.n); if (R.buyNode(b.dataset.n)) { const n = R.NODE[b.dataset.n]; if (n.keep) toast(`<div><b>${n.n}</b>${n.d}.</div>`); all(); document.querySelector(`[data-n=${n.id}]`)?.focus({ preventScroll: true }); } };
$('map').onmouseover = $('map').onfocusin = e => { const b = e.target.closest('.node'); if (b) tip(b.dataset.n); };

// toasts, sound, dialogs
function toast(h, col) { const d = document.createElement('div'); d.className = 'toast'; if (col) d.style.setProperty('--t', col); d.innerHTML = h; $('toasts').append(d); while ($('toasts').children.length > 2) $('toasts').firstChild.remove(); setTimeout(() => d.remove(), 5000); }
const hit = (c, nw) => toast(`${face(c)}<div><b>${esc(c.n)}</b>${R.TIERS[c.t].n}, ${usd(c.p)}${nw ? ', new' : ''}</div>`, R.TIERS[c.t].c);
let ac; addEventListener('pointerdown', () => { try { ac = ac || new AudioContext(); } catch {} }, { once: true });
function chime(t) { if (!ac || S.mute) return;[0, 4, 7, 12, 16].slice(0, t - 1).forEach((n, i) => { const o = ac.createOscillator(), v = ac.createGain(), at = ac.currentTime + i * .09; o.type = 'triangle'; o.frequency.value = 440 * 2 ** (n / 12); v.gain.setValueAtTime(.07, at); v.gain.exponentialRampToValueAtTime(.001, at + .5); o.connect(v).connect(ac.destination); o.start(at); o.stop(at + .5); }); }
const dlg = $('dlg'), open = (h, f) => { dlg.innerHTML = h; if (!dlg.open) dlg.showModal(); if (f) f(); };
dlg.onclick = e => { if (!dlg.dataset.stay && (e.target === dlg || e.target.closest('[data-close]'))) dlg.close(); }; dlg.oncancel = e => { if (dlg.dataset.stay) e.preventDefault(); };
function detail(c) {
  const T = R.TIERS[c.t], n = S.own[c.id] || 0, dm = c.img, crown = R.TOP[c.g] === c, on = S.shown.includes(c.id), P = R.PERKS[R.GAMES[c.g].k];
  open(`<div class="detail"><img class="${dm ? 'crop' : ''}" src="${esc(R.img(c, true))}" alt="${esc(c.n)}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${esc(R.img(c))}'"><div><h2>${esc(c.n)}</h2><div class="tier" style="--t:${T.c}">${T.n}, ${usd(c.p)}</div>${crown ? `<p>The crown card of ${R.GAMES[c.g].n}. It almost never comes out of a pack.</p>` : ''}<dl><dt>Game</dt><dd>${R.GAMES[c.g].n}</dd><dt>Set</dt><dd>${esc(c.set || 'Unknown')}</dd>${c.num ? `<dt>Number</dt><dd>${esc(c.num)}</dd>` : ''}${c.rar ? `<dt>Rarity</dt><dd>${esc(c.rar)}</dd>` : ''}${c.sub ? `<dt>Version</dt><dd>${esc(c.sub)}</dd>` : ''}<dt>Copies pulled</dt><dd>${n.toLocaleString('en-US')}</dd>${R.has('hunt') ? `<dt>To hunt it</dt><dd>${num(R.need(c))} gems</dd>` : ''}</dl>
  <div class="btns">${R.has('hunt') ? S.target === c.id ? '<button id="dH">Stop hunting</button>' : '<button class="go" id="dH">Hunt this card</button>' : ''}${R.has('display') && n ? `<button id="dS">${on ? 'Take off display' : `Display it: ${pct(R.showBonus(c))} ${P[0]}`}</button>` : ''}<button data-close>Close</button></div>
  <p><a target="_blank" rel="noopener noreferrer" href="${dm ? 'https://www.cardrush-dm.jp/product/' + (c.id - 900000000) : 'https://www.tcgplayer.com/product/' + c.id}">See it on ${dm ? 'Card Rush' : 'TCGplayer'}</a></p></div></div>`, () => {
    if ($('dH')) $('dH').onclick = () => { R.aim(S.target === c.id ? 0 : c.id); dlg.close(); crew(); if (S.target && !S.job.hunt) toast('<div><b>Nobody is hunting yet</b>Put crew on Hunting in the shop.</div>'); };
    if ($('dS')) $('dS').onclick = () => { if (!R.show(c.id)) return toast('<div><b>The display is full</b>Take a card off first, under Display.</div>'); dlg.close(); panel(); };
  });
}
$('vMenu').onclick = () => open(`<h2>Settings</h2><p>Your game saves in this browser every 10 seconds. Copy the save text to move it to another one.</p><textarea id="sv" aria-label="Save text">${esc(pack())}</textarea><div class="btns"><button id="cp">Copy save</button><button id="ld">Load pasted save</button><button id="mu">Sound: ${S.mute ? 'off' : 'on'}</button><button id="rs">Erase everything</button><button class="go" data-close>Close</button></div><p id="sm"></p><p>Prices are from ${CARD_DATE}: TCGplayer market prices by way of tcgcsv.com, and Card Rush for Duel Masters. This is a fan project with no link to any of these games or their publishers.</p>`, () => {
  let sure = 0; $('cp').onclick = async () => { try { await navigator.clipboard.writeText($('sv').value); $('sm').textContent = 'Copied.'; } catch { $('sv').select(); $('sm').textContent = 'Press Ctrl+C to copy the selected text.'; } };
  $('ld').onclick = () => { const v = $('sv').value; let d; try { d = JSON.parse(v); } catch {} if (!good(d)) return $('sm').textContent = 'That is not a Ripworks save.'; dlg.close(); boot(v); save(); };
  $('mu').onclick = e => { S.mute = !S.mute; e.target.textContent = 'Sound: ' + (S.mute ? 'off' : 'on'); };
  $('rs').onclick = e => { if (!sure++) return e.target.textContent = 'Really erase? Click again'; resetting = true; try { localStorage.removeItem(KEY); } catch {} location.reload(); };
});

// binder
$('fg').innerHTML = '<option value="">All games</option>' + R.GAMES.map((G, i) => `<option value="${i}">${G.n}</option>`).join(''); $('ft').innerHTML = '<option value="">All tiers</option>' + R.TIERS.map((T, i) => `<option value="${i}">${T.n}</option>`).join('');
function binder() {
  $('crowns').innerHTML = `<h2 style="grid-column:1/-1">Crown cards, ${R.crowns()} of 15</h2>` + R.TOP.map(c => face(c, '', S.own[c.id] ? '' : 'no', `role="button" tabindex="0" data-card="${c.i}" title="${esc(R.GAMES[c.g].n)}: ${esc(c.n)}"`)).join('');
  const G = $('fg').value, t = $('ft').value, o = $('fo').value, q = $('fq').value.toLowerCase().trim(), own = c => S.own[c.id] || 0;
  const base = R.CARDS.filter(c => (G === '' || c.g === +G) && (t === '' || c.t === +t) && (!q || (c.n + ' ' + c.set).toLowerCase().includes(q))), have = base.filter(own), L = o === 'own' ? have : o === 'miss' ? base.filter(c => !own(c)) : base;
  const s = $('fs').value; L.sort(s === 'hi' ? (a, b) => b.p - a.p : s === 'lo' ? (a, b) => a.p - b.p : s === 'az' ? (a, b) => a.n.localeCompare(b.n) : (a, b) => own(b) - own(a) || b.p - a.p);
  const N = 60, P = Math.max(1, Math.ceil(L.length / N)); page = Math.min(page, P - 1);
  $('bsum').textContent = `${have.length} of ${base.length} collected, worth ${usd(have.reduce((a, c) => a + c.p, 0))}. Your whole binder adds ${(R.mod().bind * 100).toFixed(0)}% to sale prices.`;
  $('cards').innerHTML = L.slice(page * N, page * N + N).map(c => { const n = own(c), T = R.TIERS[c.t]; return `<button class="slot ${n ? '' : 'miss'}" data-card="${c.i}">${n ? face(c, n > 1 ? `<span class="qty">×${num(n).replace('.0', '')}</span>` : '') : `<span class="card" style="--t:${T.c}"><span class="fall">Not pulled yet</span></span>`}<b>${esc(c.n)}</b><span style="color:${T.c}">${T.n}, ${usd(c.p)}</span></button>`; }).join('') || '<p>No cards match. Try fewer filters.</p>';
  $('pager').innerHTML = P > 1 ? `<button data-p="-1" ${page ? '' : 'disabled'}>Previous</button><span>Page ${page + 1} of ${P}</span><button data-p="1" ${page < P - 1 ? '' : 'disabled'}>Next</button>` : '';
}
for (const i of ['fg', 'ft', 'fo', 'fs']) $(i).onchange = () => { page = 0; binder(); }; $('fq').oninput = () => { page = 0; binder(); };
$('pager').onclick = e => { const p = +e.target.dataset.p; if (p) { page += p; binder(); $('binder').scrollTop = 0; } }; $('binder').addEventListener('click', e => { const b = e.target.closest('[data-card]'); if (b) detail(R.CARDS[b.dataset.card]); });
function go(v) { view = v; for (const k of ['shop', 'tree', 'binder']) { $(k).hidden = k !== v; document.querySelector(`[data-view=${k}]`).classList.toggle('on', k === v); } if (v === 'tree') tree(true); if (v === 'binder') { page = 0; binder(); } if (v === 'shop') all(); }
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => go(b.dataset.view));

// main loop
function afford() { for (const b of document.querySelectorAll('[data-cost]')) b.classList.toggle('poor', (b.dataset.tix ? S.tix : S.cash) < +b.dataset.cost); }
let last = performance.now(), acc = 0, slow = 0, saveT = 0, stripT = 0; const STEP = .05;
function advance() { const now = performance.now(); let dt = (now - last) / 1000; last = now; if (dt > 120) { save(); welcome(dt); all(); dt = 0; } acc += dt; while (acc >= STEP) { R.tick(STEP); acc -= STEP; } return Math.min(dt, .5); }
function frame() {
  const dt = advance(); events(); const el = $('rip').firstChild; if (el) el.style.height = Math.max(0, Math.min(1, S.cd / R.mod().handT)) * 100 + '%';
  const g = $('gold'); if (g.hidden !== !S.hot) { g.hidden = !S.hot; if (S.hot) g.style.cssText = `left:${5 + S.hot.x * 78}%;top:${8 + S.hot.y * 45}%`; }
  if ((stripT += dt) > .8 && view === 'shop' && S.job.rip) { stripT = 0; const c = R.nextFlow(); if (c) { const t = document.createElement('div'); t.innerHTML = face(c, '', '', `data-card="${c.i}"`); $('strip').prepend(t.firstChild); while ($('strip').children.length > 24) $('strip').lastChild.remove(); } }
  if ((slow += dt) > .25) { slow = 0; stats(); } if ((saveT += dt) > 10) { saveT = 0; save(); } requestAnimationFrame(frame);
}
function events() { let lastRip = null; for (const e of R.drain()) {
  if (e.e === 'rip') lastRip = e.r; else if (e.e === 'goal') toast(`<div><b>${e.n}</b>Goal done, +${usd0(e.v)}</div>`); else if (e.e === 'hit') { hit(e.c, e.isNew); chime(e.c.t); } else if (e.e === 'found') { crew(); chime(7); open(`<h2>The hunters found it</h2><div class="detail"><img src="${esc(R.img(e.c, true))}" alt="${esc(e.c.n)}" referrerpolicy="no-referrer"><div><h2>${esc(e.c.n)}</h2><div class="tier" style="--t:${R.TIERS[e.c.t].c}">${R.TIERS[e.c.t].n}, ${usd(e.c.p)}</div><p>It is in your binder now. Pick the next card to hunt there.</p><button class="go" data-close>Nice</button></div></div>`); }
  else if (e.e === 'gold') { toast(`<div><b>${R.HOT[e.k][0]}</b>${e.k === 'payday' ? '+' + usd0(e.v) : e.k === 'hit' ? 'A pack with a Holo or better' : R.HOT[e.k][1]}</div>`); if (e.r) lastRip = e.r; } else if (e.e === 'won') open(`<h2>All 15 crowns are yours</h2><p>You own the most valuable card in the pool for every game. It took ${num(S.played / 3600)} hours of play and ${num(S.rolls)} cards. That is the end of the story, but the shop stays open and there are ${(R.CARDS.length - R.uniq()).toLocaleString('en-US')} cards left to find.</p><button class="go" data-close>Keep ripping</button>`); }
  if (lastRip && !document.hidden) reveal(lastRip); }
let afterSig = ''; function after() { const s = [S.hand > 2, S.foil >= 1, R.uniq() > 0].join(); if (s !== afterSig) { afterSig = s; rooms(); packFace(); } }
function stats() {
  $('cash').textContent = usd(S.cash); $('rate').textContent = usd(S.rc * 60) + ' a minute'; $('rolls').textContent = num(S.rolls).replace(/\.\d$/, ''); $('luck').textContent = '×' + R.mod().luck.toFixed(2); goal(); tabs(); crewNow(); afford(); if (view === 'tree') affordTree(); after();
  const can = R.TREE.filter(n => R.openNode(n.id) && R.lv(n.id) < n.max && S.cash >= R.nodeCost(n.id)).length; $('nTree').textContent = can || '';
  $('boosts').innerHTML = (S.rush > 0 ? `<b>Rush hour ${Math.ceil(S.rush)}s</b>` : '') + (S.fever > 0 ? `<b>Lucky streak ${Math.ceil(S.fever)}s</b>` : ''); if (tab === 'pulls' && view === 'shop' && !$('panel').matches(':hover') && pullSig !== sig()) panel();
}
let raw = null; try { raw = localStorage.getItem(KEY); } catch {}
boot(raw); setInterval(() => { if (document.hidden) advance(); }, 1000); addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); }); requestAnimationFrame(frame);
}
