// Ripworks page: drawing, input, panels.
{
const R = Rip, $ = i => document.getElementById(i), KEY = 'ripworks-factory-v1', KEYBAD = KEY + '-damaged';
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const fmt = n => { if (n < 1000) return n.toFixed(n < 100 ? 2 : 0); if (n < 1e6) return Math.floor(n).toLocaleString('en-US'); let i = 0; n /= 1e6; const u = ['M', 'B', 'T', 'Qa', 'Qi', 'Sx']; while (n >= 1000 && i < 5) { n /= 1000; i++; } return n.toFixed(2) + u[i]; };
const usd = n => '$' + (n >= 100 && n < 1e6 ? Math.round(n).toLocaleString('en-US') : fmt(n));
const chance = p => p >= .01 ? (p * 100).toFixed(1) + '%' : '1 in ' + Math.round(1 / p).toLocaleString('en-US');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
R.load(CARD_ROWS);
let S, tool = null, dir = 0, sel = null, tab = 'pulls', view = 'floor', page = 0, ghost = null, drag = null, floats = [], cs = 60, resetting = false;

// saves
const pack = () => JSON.stringify(Object.assign({}, S, { at: Date.now() }));
function save() { if (!resetting) try { localStorage.setItem(KEY, pack()); } catch {} }
function boot(txt) {
  let d = null; if (txt) try { d = JSON.parse(txt); if (d.v !== 1 || !d.grid || !d.own) throw 0; } catch { d = null; try { localStorage.setItem(KEYBAD, txt); } catch {} }
  S = R.begin(d); if (d) welcome((Date.now() - d.at) / 1000); tool = sel = null; tools(); panel(); goal(); inspect(); hint();
}
function welcome(sec) {
  if (!(sec > 60)) return; const a = R.away(sec); if (a.n < 1 && a.cash < 1) return;
  const h = Math.floor(a.sec / 3600), m = Math.floor(a.sec % 3600 / 60);
  open(`<h2>While you were away</h2><p>Your factory ran for ${h ? h + ' h ' : ''}${m} min. It earned <b>${usd(a.cash)}</b> and ripped <b>${a.n.toLocaleString('en-US')}</b> cards, ${a.fresh} of them new to your binder.</p>${a.best ? `<div class="toast" style="--t:${R.TIERS[a.best.t].c}">${face(a.best)}<div><b>${esc(a.best.n)}</b>Best pull, ${usd(a.best.p)}</div></div>` : ''}<div class="btns"><button class="go" data-close>Back to work</button></div>`);
}

// card faces
const face = (c, extra = '') => `<span class="card" style="--t:${R.TIERS[c.t].c}"><span class="fall">${esc(c.n)}</span><img src="${esc(R.img(c))}" alt="" loading="lazy" referrerpolicy="no-referrer" style="position:relative" onerror="this.remove()">${extra}</span>`;
const pics = new Map(); let busy = 0;
function pic(c) {
  let p = pics.get(c.id); if (p) return p.ok ? p.im : null; if (busy > 5) return null;
  if (pics.size > 500) pics.delete(pics.keys().next().value);
  p = { im: new Image(), ok: false }; pics.set(c.id, p); busy++; p.im.referrerPolicy = 'no-referrer';
  p.im.onload = () => { p.ok = true; busy--; }; p.im.onerror = () => { busy--; }; p.im.src = R.img(c); return null;
}

// drawing
const cv = $('cv'), g = cv.getContext('2d');
const box = (g, x, y, w, h, r, f) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = f; g.fill(); };
const tri = (g, a, f) => { g.fillStyle = f; g.beginPath(); a.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill(); };
function item(g, it, x, y, s) { // centred at x,y inside a cell of size s
  g.save(); g.translate(x, y); const h = s * .62, w = h * .716;
  if (it.k === 'paper') { box(g, -w / 2, -h / 2 + 3, w, h * .8, 2, '#0004'); box(g, -w / 2, -h / 2, w, h * .8, 2, '#fdf8ec'); }
  else if (it.k === 'ink') { g.fillStyle = '#3a2a8c'; g.beginPath(); g.moveTo(0, -s * .24); g.bezierCurveTo(s * .3, s * .08, s * .16, s * .24, 0, s * .24); g.bezierCurveTo(-s * .16, s * .24, -s * .3, s * .08, 0, -s * .24); g.fill(); box(g, -s * .08, s * .02, s * .05, s * .11, 3, '#fff8'); }
  else if (it.k === 'foil') { const q = g.createLinearGradient(-s * .2, -s * .2, s * .2, s * .2);['#ff9ecb', '#ffe89a', '#9affd8', '#9ac8ff'].forEach((c, i) => q.addColorStop(i / 3, c)); g.rotate(.4); box(g, -s * .19, -s * .19, s * .38, s * .38, 3, q); }
  else if (it.k === 'pack') { const G = R.GAMES[Math.max(0, it.g)]; box(g, -w / 2, -h / 2 + 3, w, h, 2, '#0005'); box(g, -w / 2, -h / 2, w, h, 2, G.c);
    if (it.f) { const q = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); (it.f === 2 ? ['#ffd84d', '#fff6c8', '#ffb01f'] : ['#ff9ecbcc', '#fff8', '#9ac8ffcc']).forEach((c, i) => q.addColorStop(i / 2, c)); box(g, -w / 2, -h / 2, w, h, 2, q); }
    g.fillStyle = '#fff9'; g.fillRect(-w / 2, -h / 2 + 2, w, 2); g.fillRect(-w / 2, h / 2 - 4, w, 2); g.fillStyle = it.f === 2 ? '#5a3500' : G.i; g.font = `400 ${s * .19}px "Lilita One",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it.g < 0 ? 'MIX' : G.s, 0, 1, w - 2); }
  else { const c = R.CARDS[it.c], T = R.TIERS[c.t], sl = it.k === 'slab', im = pic(c);
    if (c.t >= 3) { g.globalAlpha = .45; box(g, -w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 8, T.c); g.globalAlpha = 1; }
    if (sl) box(g, -w / 2 - 4, -h / 2 - 9, w + 8, h + 13, 4, '#e8f4f4');
    box(g, -w / 2 - 1.5, -h / 2 - 1.5, w + 3, h + 3, 3, T.c); if (im) g.drawImage(im, -w / 2, -h / 2, w, h); else { box(g, -w / 2, -h / 2, w, h, 2, R.GAMES[c.g].c); box(g, -w / 2 + 3, -h / 2 + 3, w - 6, h * .45, 1, '#fff7'); }
    if (sl) { g.fillStyle = it.gr === 10 ? '#d12a10' : '#123'; g.font = `800 ${Math.max(8, s * .15)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it.gr, 0, -h / 2 - 4); } }
  g.restore();
}
const COL = { mill: '#e9dcc0', ink: '#5b48c7', press: '#ff5a3c', ripper: '#ffd84d', shop: '#45b8a6', splitter: '#8fb3b8', sorter: '#5aa9f0', bridge: '#8fb3b8', recycler: '#b9734a', foilpress: '#ef8fc0', grader: '#f3f6f6', auction: '#9c3049', grail: '#d9a215' };
function glyph(g, t, s, spin) { // machine symbol around 0,0
  const L = (w, c = '#122b30') => { g.lineWidth = w * s; g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; }, P = (a, close) => { g.beginPath(); a.forEach((p, i) => i ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s)); if (close) g.closePath(); };
  if (t === 'mill') { g.save(); g.rotate(spin); box(g, -.17 * s, -.17 * s, .34 * s, .34 * s, .17 * s, '#fff'); L(.035, '#9c8a66'); g.beginPath(); for (let a = 0; a < 9; a += .3) g.lineTo(Math.cos(a) * a * .017 * s, Math.sin(a) * a * .017 * s); g.stroke(); g.restore(); }
  else if (t === 'ink') item(g, { k: 'ink' }, 0, 0, s * .8);
  else if (t === 'press') { const y = Math.abs(Math.sin(spin * 2)) * .07; box(g, -.18 * s, .1 * s, .36 * s, .08 * s, 2, '#7d1f0e'); box(g, -.16 * s, (-.2 + y) * s, .32 * s, .17 * s, 3, '#fff'); box(g, -.04 * s, -.28 * s, .08 * s, .1 * s, 1, '#7d1f0e'); }
  else if (t === 'ripper') { P([[-.15, -.2], [.0, -.12], [-.06, 0], [.02, .1], [-.02, .2], [-.15, .2]], 1); g.fillStyle = '#d13a1e'; g.fill(); g.save(); g.translate(.05 * s, 0); g.rotate(.18); P([[-.02, -.2], [.13, -.2], [.13, .2], [-.02, .2], [.03, .1], [-.05, 0], [.02, -.12]], 1); g.fill(); g.restore(); }
  else if (t === 'shop') { for (let i = 0; i < 4; i++) box(g, (-.22 + i * .11) * s, -.18 * s, .11 * s, .14 * s, [0, 0, 5, 5], i % 2 ? '#fff' : '#ff5a3c'); box(g, -.19 * s, -.02 * s, .38 * s, .2 * s, 2, '#123f3a'); box(g, -.14 * s, .03 * s, .12 * s, .1 * s, 1, '#ffd84d'); }
  else if (t === 'splitter') { L(.06); P([[-.2, 0], [0, 0], [.17, -.15]]); g.stroke(); P([[0, 0], [.17, .15]]); g.stroke(); P([[0, 0], [.2, 0]]); g.stroke(); }
  else if (t === 'sorter') { P([[-.2, -.17], [.2, -.17], [.05, .02], [.05, .19], [-.05, .13], [-.05, .02]], 1); g.fillStyle = '#122b30'; g.fill(); }
  else if (t === 'bridge') { L(.07); P([[-.22, 0], [.22, 0]]); g.stroke(); P([[0, -.22], [0, -.09]]); g.stroke(); P([[0, .09], [0, .22]]); g.stroke(); }
  else if (t === 'recycler') { g.save(); g.rotate(spin); L(.055, '#fff'); for (let i = 0; i < 3; i++) { g.rotate(Math.PI * 2 / 3); g.beginPath(); g.arc(0, 0, .16 * s, 0, 1.5); g.stroke(); tri(g, [[.16 * s - 5, 2], [.16 * s + 5, 2], [.16 * s, -6]], '#fff'); } g.restore(); }
  else if (t === 'foilpress' || t === 'grail') { const c = t === 'grail' ? '#fff3b8' : '#fff', k = .2 + .03 * Math.sin(spin * 3); if (t === 'grail') { P([[-.17, -.19], [.17, -.19], [.1, .04], [.03, .08], [.03, .15], [.11, .2], [-.11, .2], [-.03, .15], [-.03, .08], [-.1, .04]], 1); g.fillStyle = c; g.fill(); } else { P([[0, -k], [.05, -.05], [k, 0], [.05, .05], [0, k], [-.05, .05], [-k, 0], [-.05, -.05]], 1); g.fillStyle = c; g.fill(); } }
  else if (t === 'grader') { box(g, -.14 * s, -.21 * s, .28 * s, .42 * s, 3, '#b9d3d6'); box(g, -.1 * s, -.08 * s, .2 * s, .25 * s, 2, '#ff5a3c'); g.fillStyle = '#122b30'; g.font = `800 ${.12 * s}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('10', 0, -.14 * s); }
  else if (t === 'auction') { g.save(); g.rotate(-.7 + .25 * Math.max(0, Math.sin(spin * 3))); box(g, -.17 * s, -.17 * s, .26 * s, .15 * s, 3, '#ffd84d'); box(g, -.07 * s, -.03 * s, .06 * s, .25 * s, 2, '#f3dfb5'); g.restore(); box(g, -.02 * s, .15 * s, .2 * s, .06 * s, 2, '#ffd84d'); }
}
const belt = (g, x, y, s, d, ph, a = 1) => { g.save(); g.globalAlpha = a; g.translate(x + s / 2, y + s / 2); box(g, -s / 2 + 1, -s / 2 + 1, s - 2, s - 2, 4, '#1c2f36'); g.rotate(d * Math.PI / 2); g.beginPath(); g.rect(-s / 2 + 1, -s / 2 + 1, s - 2, s - 2); g.clip(); g.strokeStyle = '#42616a'; g.lineWidth = Math.max(2, s * .06); for (let i = -1; i < 3; i++) { const o = (i + ph % 1) * s / 2 - s / 2; g.beginPath(); g.moveTo(o - s * .09, -s * .2); g.lineTo(o + s * .09, 0); g.lineTo(o - s * .09, s * .2); g.stroke(); } g.fillStyle = '#0c1d22'; g.fillRect(-s / 2, -s / 2 + 1, s, s * .08); g.fillRect(-s / 2, s / 2 - s * .08 - 1, s, s * .08); g.restore(); };
function machine(g, t, x, y, s, d, o = {}) {
  g.save(); g.globalAlpha = o.a || 1; g.translate(x + s / 2, y + s / 2); box(g, -s * .44, -s * .4, s * .88, s * .86, s * .13, '#04181b99'); box(g, -s * .45, -s * .45, s * .9, s * .86, s * .13, COL[t]); box(g, -s * .45, -s * .45, s * .9, s * .1, [s * .13, s * .13, 0, 0], '#fff5'); box(g, -s * .33, -s * .31, s * .66, s * .62, s * .1, '#0002');
  glyph(g, t, s, o.spin || 0);
  if (R.M[t].out || t === 'sorter') { g.save(); g.rotate(d * Math.PI / 2); tri(g, [[s * .36, -s * .13], [s * .5, 0], [s * .36, s * .13]], '#fff'); g.restore(); }
  if (t === 'sorter') { g.save(); g.rotate((d + (o.flip ? 3 : 1)) * Math.PI / 2); tri(g, [[s * .38, -s * .08], [s * .47, 0], [s * .38, s * .08]], '#122b30'); g.restore(); box(g, -s * .4, -s * .4, s * .15, s * .15, s, R.TIERS[o.th ?? 2].c); }
  if (t === 'press' && o.game != null) { const G = R.GAMES[o.game] || { c: '#fff', i: '#000', s: 'MIX' }; box(g, -s * .24, s * .2, s * .48, s * .19, 3, G.c); g.fillStyle = G.i; g.font = `400 ${s * .15}px "Lilita One",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(G.s, 0, s * .3); }
  if (o.w > 0) { box(g, -s * .38, s * .425, s * .76, s * .05, 2, '#0006'); box(g, -s * .38, s * .425, s * .76 * o.w, s * .05, 2, '#fff'); } g.restore();
}
function size() {
  const r = $('wrap').getBoundingClientRect(), phone = innerWidth <= 960; cs = Math.max(phone ? 40 : 34, Math.floor(Math.min((r.width - 14) / R.W, phone ? 60 : (r.height - 30) / R.H))); const d = Math.min(2, devicePixelRatio || 1);
  cv.width = cs * R.W * d; cv.height = cs * R.H * d; cv.style.width = cs * R.W + 'px'; cv.style.height = cs * R.H + 'px'; g.setTransform(d, 0, 0, d, 0, 0);
}
let phase = 0;
function draw(dt) {
  const s = cs, md = R.mod(); if (!calm) phase += dt; const ph = phase * md.belt * 2, cells = R.cells;
  g.fillStyle = '#1b5a64'; g.fillRect(0, 0, cv.width, cv.height); for (let y = 0; y < R.H; y++) for (let x = 0; x < R.W; x++) if ((x + y) % 2) { g.fillStyle = '#1e626d'; g.fillRect(x * s, y * s, s, s); }
  for (const c of cells) if (c && c.t === 'belt') belt(g, c.x * s, c.y * s, s, c.q.d, ph);
  for (const c of cells) if (c && c.t !== 'belt') machine(g, c.t, c.x * s, c.y * s, s, c.q.d, { w: c.w, spin: c.busy ? phase * 2 + c.x : 0, game: c.t === 'press' ? c.q.g ?? 0 : null, th: c.q.th, flip: c.q.flip });
  for (const c of cells) { if (!c) continue; const at = (it, from, to, p) => { const e = p < .5 ? from : to, k = p - .5; item(g, it, (c.x + .5 + R.DX[e] * k) * s, (c.y + .5 + R.DY[e] * k) * s, s); };
    if (c.t === 'belt') { if (c.it) at(c.it, c.from, c.q.d, c.p); } else if (c.t === 'bridge') for (const a of c.ax) if (a) at(a.it, a.d, a.d, a.p); }
  if (ghost && tool && tool !== 'erase') { const [x, y] = ghost; tool === 'belt' ? belt(g, x * s, y * s, s, dir, 0, .6) : machine(g, tool, x * s, y * s, s, dir, { a: .6 }); }
  if (ghost && tool === 'erase') { g.strokeStyle = '#ff5a3c'; g.lineWidth = 4; g.strokeRect(ghost[0] * s + 2, ghost[1] * s + 2, s - 4, s - 4); }
  if (sel) { g.strokeStyle = '#ffd84d'; g.lineWidth = 3; g.strokeRect(sel[0] * s + 1, sel[1] * s + 1, s - 2, s - 2); }
  floats = floats.filter(f => (f.a += dt) < 1.1); for (const f of floats) { g.globalAlpha = 1 - f.a / 1.1; g.font = `400 ${Math.max(14, s * (f.v > 100 ? .4 : .27))}px "Lilita One",sans-serif`; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#0a2a2f'; g.fillStyle = f.v > 100 ? '#ffd84d' : '#fff'; const y = (f.y + .3) * s - (calm ? 0 : f.a * s * .7); g.strokeText(usd(f.v), (f.x + .5) * s, y); g.fillText(usd(f.v), (f.x + .5) * s, y); } g.globalAlpha = 1;
}

// input on the floor
const cellAt = e => { const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / cs), y = Math.floor((e.clientY - r.top) / cs); return x >= 0 && y >= 0 && x < R.W && y < R.H ? [x, y] : null; };
function put(p) {
  if (tool === 'erase') { R.remove(...p); if (sel && sel[0] === p[0] && sel[1] === p[1]) { sel = null; inspect(); } tools(); return; }
  const r = R.place(p[0], p[1], tool, dir); if (r === 'poor') hint(`Not enough cash: ${R.M[tool].n} costs ${usd(R.price(tool))}.`); else if (r === 'full') hint('That tile is taken. Remove what is there first.'); if (r === 'ok') tools();
}
cv.addEventListener('pointerdown', e => {
  const p = cellAt(e); if (!p) return; if (e.button === 2) { R.remove(...p); if (sel && sel[0] === p[0] && sel[1] === p[1]) sel = null; tools(); inspect(); return; }
  if (tool) { cv.setPointerCapture(e.pointerId); drag = p; put(p); } else { sel = S.grid[p + ''] ? p : null; inspect(); }
});
cv.addEventListener('pointermove', e => {
  const p = cellAt(e); ghost = p; if (!drag || !p) return;
  while (p[0] !== drag[0] || p[1] !== drag[1]) { const dx = p[0] - drag[0], dy = p[1] - drag[1], d = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3), last = drag; drag = [last[0] + R.DX[d], last[1] + R.DY[d]];
    if (tool === 'belt') { dir = d; const q = S.grid[last + '']; if (q && q.t === 'belt') q.d = d; put(drag); } else if (tool === 'erase') put(drag); else { drag = p; break; } }
});
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => drag = null);
cv.addEventListener('pointerleave', () => ghost = null); cv.addEventListener('contextmenu', e => e.preventDefault());
const NAMES = Object.keys(R.M);
function pickTool(t) { if (t && t !== 'erase' && !R.isOpen(t)) { tab = 'up'; panel(); return hint(`Unlock the ${R.M[t].n.toLowerCase()} under Upgrades.`); } tool = tool === t ? null : t; if (tool) sel = null; cv.style.touchAction = tool ? 'none' : 'auto'; tools(); inspect(); hint(); }
function turn() { if (sel) { R.rotate(...sel); return; } if (ghost && !tool && S.grid[ghost + '']) { R.rotate(...ghost); return; } dir = (dir + 1) % 4; hint(); }
addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || $('dlg').open || view !== 'floor' || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
  if (k === 'r') turn(); else if (k === 'x') pickTool('erase'); else if (k === 'escape') { tool = sel = null; tools(); inspect(); hint(); } else if (k === 'delete' && sel) { R.remove(...sel); sel = null; tools(); inspect(); } else if (k >= '1' && k <= '9' && NAMES[k - 1]) pickTool(NAMES[k - 1]);
});
function hint(t) { const D = ['right', 'down', 'left', 'up']; $('hint').textContent = t || (tool === 'erase' ? 'Click or drag to remove. You get the full price back.' : tool ? `${R.M[tool].d} Facing ${D[dir]}; press R to turn.` : 'Pick a machine to build. Click one on the floor to set it up.' + (innerWidth > 960 ? ' Right-click removes.' : '')); }

// toolbar
let toolSig = '';
function tools() {
  $('tools').innerHTML = NAMES.map(t => `<button data-t="${t}" class="${t === tool ? 'on' : ''} ${R.isOpen(t) ? '' : 'lock'}" ${R.isOpen(t) ? `data-cost="${R.price(t)}"` : ''} title="${esc(R.M[t].d)}"><canvas width="76" height="76"></canvas>${R.M[t].n}<b>${R.isOpen(t) ? usd(R.price(t)).replace('.00', '') : 'Locked'}</b></button>`).join('') + `<button data-t="rot"><canvas width="76" height="76"></canvas>Turn<b>R</b></button><button data-t="erase" class="${tool === 'erase' ? 'on' : ''}"><canvas width="76" height="76"></canvas>Remove<b>X</b></button>`;
  for (const b of $('tools').children) { const q = b.firstChild.getContext('2d'), t = b.dataset.t; if (t === 'belt') belt(q, 0, 0, 76, 0, .5); else if (R.M[t]) machine(q, t, 2, 2, 72, 0, {}); else { q.lineWidth = 9; q.lineCap = 'round'; q.strokeStyle = tool === 'erase' && t === 'erase' ? '#a82a14' : '#ff8a6c'; q.beginPath(); if (t === 'erase') { q.moveTo(20, 20); q.lineTo(56, 56); q.moveTo(56, 20); q.lineTo(20, 56); q.stroke(); } else { q.arc(38, 38, 20, -1, 3.6); q.stroke(); tri(q, [[38, 4], [58, 20], [36, 32]], '#ff8a6c'); } } }
  afford();
}
$('tools').onclick = e => { const b = e.target.closest('button'); if (!b) return; b.dataset.t === 'rot' ? turn() : pickTool(b.dataset.t); };
function afford() { for (const b of document.querySelectorAll('[data-cost]')) b.classList.toggle('poor', (b.dataset.tix ? S.tix : S.cash) < +b.dataset.cost); }

// inspector
function inspect() {
  const el = $('inspect'), q = sel && S.grid[sel + '']; el.hidden = !q; if (!q) return; const t = q.t;
  let h = `<h3>${R.M[t].n}</h3><p>${R.M[t].d}</p>`;
  if (t === 'press') h += `<label>Prints <select id="ig">${S.games.map(i => `<option value="${i}" ${(q.g ?? 0) === i ? 'selected' : ''}>${R.GAMES[i].n}</option>`).join('')}<option value="-1" ${q.g === -1 ? 'selected' : ''}>A mix of everything</option></select></label>`;
  if (t === 'sorter') h += `<label>Straight on from <select id="ith">${R.TIERS.map((T, i) => i ? `<option value="${i}" ${(q.th ?? 2) === i ? 'selected' : ''}>${T.n} (${usd(T.from)}+)</option>` : '').join('')}</select></label>`;
  el.innerHTML = h + `<div><button id="ir">Turn</button>${t === 'sorter' ? '<button id="if">Swap side exit</button>' : ''}<button id="ix">Remove</button><button id="ic">Close</button></div>`;
  $('ir').onclick = () => R.rotate(...sel); $('ix').onclick = () => { R.remove(...sel); sel = null; inspect(); tools(); }; $('ic').onclick = () => { sel = null; inspect(); };
  if ($('ig')) $('ig').onchange = e => q.g = +e.target.value; if ($('ith')) $('ith').onchange = e => q.th = +e.target.value; if ($('if')) $('if').onclick = () => q.flip = !q.flip;
}

// side panels
const pullRow = ([id, nw]) => { const c = R.byId.get(id); return c ? `<button class="pull" data-card="${c.i}">${face(c)}<span><b>${esc(c.n)}</b><small>${nw ? 'New, ' : ''}${R.TIERS[c.t].n}, ${R.GAMES[c.g].n}</small></span><strong style="color:${R.TIERS[c.t].c}">${usd(c.p)}</strong></button>` : ''; };
const row = (a, n, d, cost, tix, done) => `<button class="row" ${a} ${done ? 'disabled' : `data-cost="${cost}"`} ${tix ? 'data-tix="1"' : ''}><b>${n}</b><small>${d}</small><em>${done || (tix ? cost + (cost === 1 ? ' ticket' : ' tickets') : usd(cost).replace('.00', ''))}</em></button>`;
let pullSig = '';
function panel() {
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab)); let h = '';
  if (tab === 'pulls') { h = S.pulls.length ? S.pulls.slice(0, 14).map(pullRow).join('') : '<p>New cards and good pulls show up here.</p>'; pullSig = S.pulls.length + '|' + S.pulls[0] + '|' + S.rolls; }
  if (tab === 'up') {
    h = Object.entries(R.UP).filter(([, u]) => !u.need || S.unl[u.need]).map(([k, u]) => row(`data-up="${k}"`, `${u.n}${R.lv(k) ? ' ' + R.lv(k) : ''}`, u.d, R.upCost(k), 0, u.max && R.lv(k) >= u.max ? 'Maxed' : '')).join('') + '<h3>New machines</h3>' + (R.UNLOCK.filter(u => !S.unl[u.id]).map(u => row(`data-unl="${u.id}"`, u.n, u.d, u.cost)).join('') || '<p>Everything is unlocked.</p>');
    const o = R.odds(R.mod().luck); h += '<h3>Odds per plain pack</h3><div class="odds">' + R.TIERS.map((T, i) => `<span>${T.n}</span><u style="--t:${T.c};width:${Math.max(1, Math.sqrt(o[i]) * 100)}%"></u><span>${chance(o[i])}</span>`).join('') + '</div><p>Tiers follow real prices: ' + R.TIERS.slice(1).map(T => `${T.n} from ${usd(T.from)}`).join(', ') + '.</p>'; }
  if (tab === 'games') { h = `<p>Each licence adds a game your presses can print. Collect its cards to earn stars.</p>` + R.GAMES.map((G, i) => { const own = S.games.includes(i), n = R.perGame[i], T = R.total(i), st = R.stars(i), P = R.PERKS[G.k], amt = (v => v < 1 ? Math.round(v * 100) + '%' : v)(P[1]);
      return `<button class="row" ${own ? `data-bind="${i}"` : `data-lic="${i}" data-cost="${R.licCost()}"`}><b><span style="background:${G.c};color:${G.i};padding:1px 6px;border-radius:4px;font-size:14px">${G.s}</span> ${G.n}</b><small>${st} of 5 stars. Each: ${G.k === 'cost' ? '' : '+'}${amt} ${P[0]}</small><em>${own ? n + '/' + T : usd(R.licCost()).replace('.00', '')}</em><span class="bar"><i style="width:${n / T * 100}%"></i></span></button>`; }).join(''); }
  if (tab === 'rot') { const t = R.tixGain(); h = `<p>When a set rotates out, you start over with fresh tickets. You keep your binder, stars and factory floor. Cash, upgrades, licences and unlocks reset.</p>${`<button class="go" id="doRot" ${t < 1 ? 'disabled' : ''}>Rotate for ${t} ticket${t === 1 ? '' : 's'}</button>`}<p>You have earned ${usd(S.life)} this rotation. The next ticket comes at ${usd(50000 * (t + 1) ** 2)}.</p><h3>${S.tix} ticket${S.tix === 1 ? '' : 's'} to spend</h3>` + Object.entries(R.PRESTIGE).map(([k, u]) => row(`data-perk="${k}"`, `${u.n}${R.pk(k) ? ' ' + R.pk(k) : ''}`, u.d, R.perkCost(k), 1, u.max && R.pk(k) >= u.max ? 'Maxed' : '')).join(''); }
  $('panel').innerHTML = h; afford();
}
document.querySelector('.tabs').onclick = e => { const t = e.target.dataset.tab; if (t) { tab = t; panel(); } };
$('panel').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset; let ok = false;
  if (d.card) return detail(R.CARDS[d.card]); if (d.bind) { $('fg').value = d.bind; show('binder'); return; }
  if (d.up) ok = R.buyUp(d.up); if (d.unl) ok = R.buyUnl(d.unl); if (d.lic) { ok = R.buyLic(+d.lic); if (ok) toast(`<div><b>${R.GAMES[d.lic].n} licensed</b>Click a pack press to print it.</div>`); } if (d.perk) ok = R.buyPerk(d.perk);
  if (b.id === 'doRot') { const t = R.tixGain(); return open(`<h2>Rotate the set?</h2><p>You gain ${t} ticket${t === 1 ? '' : 's'}. Your cash, upgrades${R.pk('lic') ? '' : ', licences'}${R.pk('keep') ? '' : ', machine unlocks'} reset. Your binder and factory floor stay.</p><div class="btns"><button class="go" id="yes">Rotate</button><button data-close>Not yet</button></div>`, () => $('yes').onclick = () => { R.rotateSet(); $('dlg').close(); sel = null; tool = null; panel(); tools(); inspect(); save(); }); }
  if (ok) { panel(); tools(); inspect(); }
};
function goal() { const G = R.GOALS[S.goal]; $('goal').innerHTML = G ? `<div>${G[0]}</div><span>+${usd(G[2]).replace('.00', '')}</span>` : ''; }

// hand rips
$('rip').onclick = () => { const r = R.handRip(); if (!r) return; $('pulled').innerHTML = r.sort((a, b) => b.c.p - a.c.p).map(o => face(o.c, o.isNew ? '<span class="new">New</span>' : '').replace('class="card"', `class="card" role="button" tabindex="0" data-card="${o.c.i}" title="${esc(o.c.n)}, ${usd(o.c.p)}"`)).join(''); const v = r.reduce((a, o) => a + o.v, 0); $('ripNote').textContent = 'Sold for ' + usd(v); };
$('pulled').onclick = e => { const c = e.target.closest('[data-card]'); if (c) detail(R.CARDS[c.dataset.card]); };
$('pulled').onkeydown = e => { if (e.key === 'Enter') e.target.click(); };

// toasts, sound, dialogs
function toast(h, col) { const d = document.createElement('div'); d.className = 'toast'; if (col) d.style.setProperty('--t', col); d.innerHTML = h; $('toasts').append(d); while ($('toasts').children.length > 2) $('toasts').firstChild.remove(); setTimeout(() => d.remove(), 5000); }
let ac; addEventListener('pointerdown', () => { try { ac = ac || new AudioContext(); } catch {} }, { once: true });
function chime(t) { if (!ac || S.mute) return;[0, 4, 7, 12, 16].slice(0, t - 1).forEach((n, i) => { const o = ac.createOscillator(), v = ac.createGain(), at = ac.currentTime + i * .09; o.type = 'triangle'; o.frequency.value = 440 * 2 ** (n / 12); v.gain.setValueAtTime(.08, at); v.gain.exponentialRampToValueAtTime(.001, at + .5); o.connect(v).connect(ac.destination); o.start(at); o.stop(at + .5); }); }
const open = (h, f) => { const d = $('dlg'); d.innerHTML = h; if (!d.open) d.showModal(); if (f) f(); };
$('dlg').onclick = e => { if (e.target === $('dlg') || e.target.closest('[data-close]')) $('dlg').close(); };
function detail(c) {
  const T = R.TIERS[c.t], n = S.own[c.id] || 0, o = R.odds(R.mod().luck)[c.t] / R.POOL[c.g][c.t].length, dm = c.img;
  open(`<div class="detail"><img class="${dm ? 'crop' : ''}" src="${esc(R.img(c, true))}" alt="${esc(c.n)}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${esc(R.img(c))}'"><div><h2>${esc(c.n)}</h2><div class="tier" style="--t:${T.c}">${T.n}, ${usd(c.p)}</div><dl><dt>Game</dt><dd>${R.GAMES[c.g].n}</dd><dt>Set</dt><dd>${esc(c.set || 'Unknown')}</dd>${c.num ? `<dt>Number</dt><dd>${esc(c.num)}</dd>` : ''}${c.rar ? `<dt>Rarity</dt><dd>${esc(c.rar)}</dd>` : ''}${c.sub ? `<dt>Version</dt><dd>${esc(c.sub)}</dd>` : ''}<dt>Copies pulled</dt><dd>${n}</dd><dt>This exact card</dt><dd>${chance(o)} per plain ${R.GAMES[c.g].s} pack</dd></dl>
  <p><a target="_blank" rel="noopener noreferrer" href="${dm ? 'https://www.cardrush-dm.jp/product/' + (c.id - 900000000) : 'https://www.tcgplayer.com/product/' + c.id}">See it on ${dm ? 'Card Rush' : 'TCGplayer'}</a></p><button data-close>Close</button></div></div>`);
}
$('vMenu').onclick = () => open(`<h2>Settings</h2><p>Your game saves in this browser every 10 seconds. Copy the save text to move it to another one.</p><textarea id="sv" aria-label="Save text">${esc(pack())}</textarea><div class="btns"><button id="cp">Copy save</button><button id="ld">Load pasted save</button><button id="mu">Sound: ${S.mute ? 'off' : 'on'}</button><button id="rs">Erase everything</button><button class="go" data-close>Close</button></div><p id="sm"></p><p>Prices are from ${CARD_DATE}: TCGplayer market prices by way of tcgcsv.com, and Card Rush for Duel Masters. This is a fan project with no link to any of these games or their publishers.</p>`, () => {
  let sure = 0; $('cp').onclick = async () => { try { await navigator.clipboard.writeText($('sv').value); $('sm').textContent = 'Copied.'; } catch { $('sv').select(); $('sm').textContent = 'Press Ctrl+C to copy the selected text.'; } };
  $('ld').onclick = () => { try { const d = JSON.parse($('sv').value); if (d.v !== 1 || !d.grid || !d.own) throw 0; $('dlg').close(); boot(JSON.stringify(d)); save(); } catch { $('sm').textContent = 'That is not a Ripworks save.'; } };
  $('mu').onclick = e => { S.mute = !S.mute; e.target.textContent = 'Sound: ' + (S.mute ? 'off' : 'on'); };
  $('rs').onclick = e => { if (!sure++) return e.target.textContent = 'Really erase? Click again'; resetting = true; try { localStorage.removeItem(KEY); } catch {} location.reload(); };
});

// binder
$('fg').innerHTML = '<option value="">All games</option>' + R.GAMES.map((G, i) => `<option value="${i}">${G.n}</option>`).join(''); $('ft').innerHTML = '<option value="">All tiers</option>' + R.TIERS.map((T, i) => `<option value="${i}">${T.n}</option>`).join('');
function binder() {
  const G = $('fg').value, t = $('ft').value, o = $('fo').value, q = $('fq').value.toLowerCase().trim(), own = c => S.own[c.id] || 0;
  const base = R.CARDS.filter(c => (G === '' || c.g === +G) && (t === '' || c.t === +t) && (!q || (c.n + ' ' + c.set).toLowerCase().includes(q))), have = base.filter(own), L = o === 'own' ? have : o === 'miss' ? base.filter(c => !own(c)) : base;
  const s = $('fs').value; L.sort(s === 'hi' ? (a, b) => b.p - a.p : s === 'lo' ? (a, b) => a.p - b.p : s === 'az' ? (a, b) => a.n.localeCompare(b.n) : (a, b) => own(b) - own(a) || b.p - a.p);
  const N = 60, P = Math.max(1, Math.ceil(L.length / N)); page = Math.min(page, P - 1);
  $('bsum').textContent = `${have.length} of ${base.length} collected. One of each you own is worth ${usd(have.reduce((a, c) => a + c.p, 0))}.`;
  $('cards').innerHTML = L.slice(page * N, page * N + N).map(c => { const n = own(c), T = R.TIERS[c.t]; return `<button class="slot ${n ? '' : 'miss'}" data-card="${c.i}">${n ? face(c, n > 1 ? `<span class="qty">×${n}</span>` : '') : `<span class="card" style="--t:${T.c}"><span class="fall">Not pulled yet</span></span>`}<b>${esc(c.n)}</b><span style="color:${T.c}">${T.n}, ${usd(c.p)}</span></button>`; }).join('') || '<p>No cards match. Try fewer filters.</p>';
  $('pager').innerHTML = P > 1 ? `<button data-p="-1" ${page ? '' : 'disabled'}>Previous</button><span>Page ${page + 1} of ${P}</span><button data-p="1" ${page < P - 1 ? '' : 'disabled'}>Next</button>` : '';
}
for (const i of ['fg', 'ft', 'fo', 'fs']) $(i).onchange = () => { page = 0; binder(); }; $('fq').oninput = () => { page = 0; binder(); };
$('pager').onclick = e => { const p = +e.target.dataset.p; if (p) { page += p; binder(); $('binder').scrollTop = 0; } }; $('cards').onclick = e => { const b = e.target.closest('[data-card]'); if (b) detail(R.CARDS[b.dataset.card]); };
function show(v) { view = v; $('floor').hidden = v !== 'floor'; $('binder').hidden = v !== 'binder'; $('vFloor').classList.toggle('on', v === 'floor'); $('vBinder').classList.toggle('on', v === 'binder'); if (v === 'binder') { page = 0; binder(); } else size(); }
$('vFloor').onclick = () => show('floor'); $('vBinder').onclick = () => show('binder');

// main loop
let last = performance.now(), acc = 0, slow = 0, saveT = 0; const STEP = 1 / 30;
function advance() { const now = performance.now(); let dt = (now - last) / 1000; last = now; if (dt > 90) { welcome(dt); dt = 0; } acc += dt; let n = 0; while (acc >= STEP && n++ < 2700) { R.tick(STEP); acc -= STEP; } return dt; }
function frame() {
  const dt = Math.min(.1, advance()); events(); if (view === 'floor') draw(dt);
  $('rip').firstChild.style.height = Math.max(0, S.handAt / 2 * 100) + '%'; if ((slow += dt) > .25) { slow = 0; stats(); } if ((saveT += dt) > 10) { saveT = 0; save(); } requestAnimationFrame(frame);
}
function events() { for (const e of R.drain()) { if (e.e === 'sale') { if (floats.length < 40) floats.push({ x: e.x, y: e.y, v: e.v, a: 0 }); } else if (e.e === 'goal') { goal(); toast(`<div><b>${e.n}</b>Goal done, +${usd(e.v).replace('.00', '')}</div>`); } else { const T = R.TIERS[e.c.t]; toast(`${face(e.c)}<div><b>${esc(e.c.n)}</b>${T.n}, ${usd(e.c.p)}${e.isNew ? ', new' : ''}</div>`, T.c); chime(e.c.t); } } }
function stats() {
  $('cash').textContent = usd(S.cash); $('rate').textContent = usd(S.rc * 60) + ' a minute'; $('rolls').textContent = S.rolls.toLocaleString('en-US'); $('luck').textContent = '×' + R.mod().luck.toFixed(2); $('owned').textContent = R.uniq().toLocaleString('en-US'); $('ownedOf').textContent = 'of ' + R.CARDS.length.toLocaleString('en-US') + ' in binder'; afford();
  if (tab === 'pulls' && !$('panel').matches(':hover') && pullSig !== S.pulls.length + '|' + S.pulls[0] + '|' + S.rolls) panel();
}
let raw = null; try { raw = localStorage.getItem(KEY); } catch {}
new ResizeObserver(() => { if (view === 'floor') size(); }).observe($('wrap')); size(); boot(raw); stats();
document.fonts?.ready.then(tools); setInterval(() => { if (document.hidden) { advance(); R.drain(); } }, 1000); addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); }); requestAnimationFrame(frame);
}
