const W = 10, H = 20, S = 30, $ = id => document.getElementById(id);
const COL = ['#00e5a0', '#5b8aff', '#a78bfa', '#f472b6', '#fbbf24', '#fb923c', '#38bdf8'];
const P = [
  [[0,0],[0,1],[0,2],[0,3]], [[0,0],[0,1],[1,0],[1,1]], [[0,1],[1,0],[1,1],[1,2]],
  [[0,1],[0,2],[1,0],[1,1]], [[0,0],[0,1],[1,1],[1,2]], [[0,0],[1,0],[1,1],[1,2]], [[0,2],[1,0],[1,1],[1,2]]
];
const BASE = { Easy: 950, Normal: 680, Hard: 430 }, DIFFS = Object.keys(BASE);
const ctx = $('cv').getContext('2d'), nx = $('nx').getContext('2d');
let set = { diff: 'Normal', music: true, sfx: true }, recs = [];
try { Object.assign(set, JSON.parse(localStorage.getItem('ra-bp-set') || '{}')); recs = JSON.parse(localStorage.getItem('ra-bp-rec') || '[]'); } catch (e) {}
const store = () => { try { localStorage.setItem('ra-bp-set', JSON.stringify(set)); localStorage.setItem('ra-bp-rec', JSON.stringify(recs)); } catch (e) {} };
let grid, cur, next, bag = [], score = 0, lines = 0, level = 1, elapsed = 0, acc = 0, state = 'menu', clr = null, parts = [], pulse = {}, spawnT = 0, last = 0;

/* ── AUDIO (synthesised, no files) ───────────── */
let ac, mus, sfxG, step = 0, nextT = 0;
const hz = m => 440 * 2 ** ((m - 69) / 12);
function audio() {
  if (ac) return ac.state === 'suspended' && ac.resume();
  ac = new (window.AudioContext || window.webkitAudioContext)();
  mus = ac.createGain(); mus.gain.value = .5; mus.connect(ac.destination);
  sfxG = ac.createGain(); sfxG.gain.value = .8; sfxG.connect(ac.destination);
  nextT = ac.currentTime + .1;
  setInterval(music, 100);
}
function tone(f, t, d, type, v, dest, end) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (end) o.frequency.exponentialRampToValueAtTime(end, t + d);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + d + .05);
}
const CH = [[57,60,64],[53,57,60],[48,52,55],[55,59,62]];
function music() {
  if (!ac) return;
  const spb = 60 / (84 + level * 5) / 2;
  if (state !== 'play' || !set.music) { nextT = ac.currentTime + .1; return; }
  while (nextT < ac.currentTime + .3) {
    const ch = CH[(step >> 3) & 3];
    tone(hz(ch[step % 3] + 12), nextT, spb * 1.8, 'triangle', .07, mus);
    if (step % 8 === 0) tone(hz(ch[0] - 12), nextT, spb * 7, 'sine', .14, mus);
    step++; nextT += spb;
  }
}
function snd(k) {
  if (!ac || !set.sfx) return;
  const t = ac.currentTime, o = sfxG;
  if (k === 'move') tone(260, t, .05, 'square', .04, o);
  if (k === 'rot') tone(420, t, .07, 'square', .05, o, 620);
  if (k === 'lock') tone(150, t, .09, 'sine', .15, o, 90);
  if (k === 'drop') tone(200, t, .18, 'sawtooth', .1, o, 50);
  if (k === 'clear') [0, 4, 7, 12].forEach((n, i) => tone(hz(72 + n), t + i * .07, .18, 'triangle', .12, o));
  if (k === 'level') [0, 5, 9, 12, 17].forEach((n, i) => tone(hz(64 + n), t + i * .08, .2, 'square', .06, o));
  if (k === 'over') [0, -3, -7, -12].forEach((n, i) => tone(hz(60 + n), t + i * .22, .4, 'sawtooth', .08, o));
}

/* ── GAME LOGIC ──────────────────────────────── */
const norm = c => { const r = Math.min(...c.map(x => x[0])), q = Math.min(...c.map(x => x[1])); return c.map(([y, x]) => [y - r, x - q]); };
function draw7() {
  if (!bag.length) { bag = [0,1,2,3,4,5,6]; for (let i = 6; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; } }
  return bag.pop();
}
const hit = (cells, r, c) => cells.some(([y, x]) => { const Y = r + y, X = c + x; return X < 0 || X >= W || Y >= H || (Y >= 0 && grid[Y][X] !== null); });
function spawn() {
  const k = next ?? draw7(); next = draw7();
  const cells = P[k], w = Math.max(...cells.map(c => c[1])) + 1;
  cur = { cells, k, r: 0, c: (W - w) >> 1 }; spawnT = performance.now();
  drawNext();
  if (hit(cur.cells, cur.r, cur.c)) gameOver();
}
const interval = () => Math.max(60, BASE[set.diff] * .87 ** (level - 1));
function move(dr, dc) { if (state !== 'play' || clr || !cur || hit(cur.cells, cur.r + dr, cur.c + dc)) return false; cur.r += dr; cur.c += dc; return true; }
function rot() {
  if (state !== 'play' || clr) return;
  const n = norm(cur.cells.map(([r, c]) => [c, -r]));
  for (const d of [0, -1, 1, -2, 2]) if (!hit(n, cur.r, cur.c + d)) { cur.cells = n; cur.c += d; snd('rot'); return; }
}
const ghostRow = () => { let r = cur.r; while (!hit(cur.cells, r + 1, cur.c)) r++; return r; };
function hardDrop() {
  if (state !== 'play' || clr) return;
  const g = ghostRow(); score += (g - cur.r) * 2; cur.r = g;
  $('wrap').classList.remove('shake'); void $('wrap').offsetWidth; $('wrap').classList.add('shake');
  snd('drop'); lock();
}
function lock() {
  const now = performance.now();
  cur.cells.forEach(([y, x]) => { const Y = cur.r + y, X = cur.c + x; if (Y >= 0) { grid[Y][X] = cur.k; pulse[Y + ',' + X] = now; } });
  const rows = []; grid.forEach((row, i) => { if (row.every(v => v !== null)) rows.push(i); });
  cur = null; acc = 0;
  if (!rows.length) { snd('lock'); stats(); return spawn(); }
  clr = { rows, t0: now }; snd('clear');
  rows.forEach(y => { for (let x = 0; x < W; x++) for (let i = 0; i < 3; i++)
    parts.push({ x: x * S + 15, y: y * S + 15, vx: (Math.random() - .5) * 5, vy: (Math.random() - .8) * 5, l: 1, col: COL[grid[y][x]] }); });
  score += [0, 100, 300, 500, 800][rows.length] * level; lines += rows.length;
  toast(rows.length > 3 ? 'BLOCK PUZZLE!' : ['', 'Nice', 'Double', 'Triple'][rows.length]);
}
function finishClear() {
  clr.rows.forEach(y => { grid.splice(y, 1); grid.unshift(Array(W).fill(null)); });
  clr = null; stats(); spawn();
}
function stats() {
  const nl = Math.max(1 + (lines / 8 | 0), 1 + (elapsed / 45000 | 0));
  if (nl > level) { level = nl; snd('level'); toast('Level ' + level); }
  $('score').textContent = score; $('level').textContent = level; $('lines').textContent = lines;
}
function toast(t) { if (!t) return; const e = $('toast'); e.textContent = t; e.classList.remove('show'); void e.offsetWidth; e.classList.add('show'); }

function newGame() {
  grid = Array.from({ length: H }, () => Array(W).fill(null));
  score = lines = elapsed = acc = 0; level = 1; clr = null; parts = []; pulse = {}; bag = []; next = null;
  state = 'play'; audio(); stats(); spawn(); menu();
}
function gameOver() {
  state = 'over'; cur = null; snd('over');
  recs.push({ s: score, l: lines, v: level, d: set.diff }); recs.sort((a, b) => b.s - a.s); recs = recs.slice(0, 5); store();
  menu('over');
}

/* ── RENDER ──────────────────────────────────── */
function block(c, x, y, col, a = 1, sc = 1, size = S) {
  const s = size * sc, o = (size - s) / 2;
  c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.roundRect(x * size + o + 1, y * size + o + 1, s - 2, s - 2, 5); c.fill();
  c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(x * size + o + 5, y * size + o + 3, s - 10, 3);
  c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x * size + o + 3, y * size + o + s - 6, s - 6, 3); c.globalAlpha = 1;
}
function drawNext() {
  nx.clearRect(0, 0, 72, 72); if (next == null) return;
  const c = P[next], w = Math.max(...c.map(a => a[1])) + 1, h = Math.max(...c.map(a => a[0])) + 1, z = 16;
  c.forEach(([y, x]) => block(nx, x + (72 / z - w) / 2, y + (72 / z - h) / 2, COL[next], 1, 1, z));
}
function draw(now) {
  ctx.clearRect(0, 0, 300, 600);
  const cl = clr ? Math.min(1, (now - clr.t0) / 340) : 0;
  grid.forEach((row, y) => row.forEach((v, x) => {
    if (v === null) return;
    if (clr && clr.rows.includes(y)) { block(ctx, x, y, cl < .35 ? '#ffffff' : COL[v], 1 - cl, 1 - cl * .8); return; }
    block(ctx, x, y, COL[v]);
    const age = now - (pulse[y + ',' + x] || 0);
    if (age < 220) { ctx.globalAlpha = .55 * (1 - age / 220); ctx.fillStyle = '#fff'; ctx.fillRect(x * S + 2, y * S + 2, S - 4, S - 4); ctx.globalAlpha = 1; }
  }));
  if (cur && state === 'play') {
    const g = ghostRow(), a = Math.min(1, (now - spawnT) / 160);
    cur.cells.forEach(([y, x]) => {
      ctx.strokeStyle = COL[cur.k]; ctx.globalAlpha = .45; ctx.lineWidth = 2;
      ctx.strokeRect((cur.c + x) * S + 3, (g + y) * S + 3, S - 6, S - 6); ctx.globalAlpha = 1;
      block(ctx, cur.c + x, cur.r + y, COL[cur.k], a, .6 + .4 * a);
    });
  }
  parts = parts.filter(p => p.l > 0);
  parts.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .25; p.l -= .03; ctx.globalAlpha = Math.max(0, p.l); ctx.fillStyle = p.col; ctx.fillRect(p.x, p.y, 5, 5); });
  ctx.globalAlpha = 1;
}
function frame(now) {
  const dt = Math.min(100, now - (last || now)); last = now;
  if (state === 'play') {
    if (clr) { if (now - clr.t0 >= 340) finishClear(); }
    else if (cur) {
      elapsed += dt; acc += dt;
      if (elapsed % 1000 < dt) stats();
      if (acc >= interval()) { acc = 0; if (!move(1, 0)) lock(); }
    }
  }
  draw(now); requestAnimationFrame(frame);
}

/* ── MENU ────────────────────────────────────── */
function menu(view) {
  const m = $('menu');
  if (state === 'play' && !view) return m.classList.add('hidden');
  m.classList.remove('hidden');
  const b = (a, t, pri) => `<button class="mb${pri ? ' pri' : ''}" data-a="${a}">${t}</button>`;
  if (view === 'rec') m.innerHTML = '<h2>Records</h2>' + (recs.length ? recs.map((r, i) =>
    `<div class="rec"><span>${i + 1}. ${r.d}</span><span>Lv ${r.v} · ${r.l} lines</span><b>${r.s}</b></div>`).join('') : '<p>No games played yet</p>') + b('home', 'Back');
  else if (view === 'over') m.innerHTML = `<p>GAME OVER</p><div class="big">${score}</div><p>${score >= (recs[0] || {}).s ? 'New best score!' : 'Level ' + level + ' · ' + lines + ' lines'}</p>` + b('new', 'Play again', 1) + b('home', 'Menu');
  else m.innerHTML = `<h2>Block Puzzle<span>.</span></h2>` + b(state === 'pause' ? 'resume' : 'new', state === 'pause' ? 'Resume' : 'New game', 1) +
    (state === 'pause' ? b('new', 'Restart') : '') + b('rec', 'Records') + b('diff', 'Difficulty: ' + set.diff) +
    b('music', 'Music: ' + (set.music ? 'On' : 'Off')) + b('sfx', 'Effects: ' + (set.sfx ? 'On' : 'Off'));
}
$('menu').addEventListener('click', e => {
  const a = e.target.dataset.a; if (!a) return; audio();
  if (a === 'new') return newGame();
  if (a === 'resume') { state = 'play'; return menu(); }
  if (a === 'diff') set.diff = DIFFS[(DIFFS.indexOf(set.diff) + 1) % 3];
  if (a === 'music') set.music = !set.music;
  if (a === 'sfx') set.sfx = !set.sfx;
  store(); menu(a === 'rec' ? 'rec' : undefined);
});
function pause() { if (state === 'play') { state = 'pause'; menu(); } else if (state === 'pause') { state = 'play'; menu(); } }

/* ── INPUT ───────────────────────────────────── */
const act = {
  left: () => move(0, -1) && snd('move'), right: () => move(0, 1) && snd('move'),
  down: () => { if (move(1, 0)) { score++; acc = 0; stats(); } }, rot, drop: hardDrop, pause
};
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'rot', x: 'rot', ' ': 'drop', p: 'pause', Escape: 'pause' };
document.addEventListener('keydown', e => {
  const k = KEYS[e.key]; if (!k) return; e.preventDefault();
  if (state !== 'play' && k !== 'pause') return; audio(); act[k]();
});
document.querySelectorAll('.pad button').forEach(b => {
  let t; const k = b.dataset.k, rep = ['left', 'right', 'down'].includes(k);
  b.addEventListener('pointerdown', e => { e.preventDefault(); audio(); act[k](); if (rep) t = setInterval(act[k], 110); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => clearInterval(t)));
});
grid = Array.from({ length: H }, () => Array(W).fill(null));
menu(); requestAnimationFrame(frame);
