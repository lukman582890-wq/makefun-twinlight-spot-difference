// TWINLIGHT — a spot-the-difference game. Every scene is drawn procedurally on
// canvas from a seeded layout; the right panel is the same scene with a handful
// of mutations (recolour, vanish, grow, extra mark, shift). No images, no
// libraries, no network: open index.html and play.
const cv = document.getElementById('game'), ctx = cv.getContext('2d');
const $ = id => document.getElementById(id);
const PW = 560, PH = 440, GAP = 20, TOP = 15; // panel width/height, gap, top offset
const DIFFS = { calm: { n: 4, time: 110, mult: 1 }, keen: { n: 5, time: 90, mult: 1.5 }, hawk: { n: 7, time: 75, mult: 2.2 } };
const THEMES = [
  { name: 'Harbour Dawn', sky: ['#f7c873', '#fde8c8'], far: '#8fb6c9', ground: '#3e7d96', ground2: '#2c5f75',
    kinds: ['boat', 'lamp', 'cloud', 'bird', 'house', 'buoy', 'star', 'balloon'],
    palette: ['#d64541', '#f2a03d', '#2e7d6b', '#3d5a99', '#e8e3d3', '#7b4b94', '#e5638c', '#274156'] },
  { name: 'Orchard Noon', sky: ['#8fd0f2', '#e6f7ff'], far: '#a8d5a2', ground: '#5da653', ground2: '#47853e',
    kinds: ['tree', 'flower', 'house', 'cloud', 'bird', 'mushroom', 'balloon', 'lamp'],
    palette: ['#e23b3b', '#f7b731', '#7d3c98', '#ffffff', '#ff7f50', '#2e86de', '#e5638c', '#386641'] },
  { name: 'Night Market', sky: ['#1d2447', '#3a2c5e'], far: '#2c2a55', ground: '#4a3260', ground2: '#38254a',
    kinds: ['lamp', 'tent', 'star', 'balloon', 'house', 'flower', 'moon', 'buoy'],
    palette: ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b', '#c77dff', '#ffe8d6', '#90e0a8'] },
  { name: 'Alpine Cabin', sky: ['#a8c8ec', '#eef6ff'], far: '#dfeaf5', ground: '#f4f8fb', ground2: '#d7e5f0',
    kinds: ['pine', 'house', 'cloud', 'star', 'lamp', 'rock', 'bird', 'mushroom'],
    palette: ['#2d6a4f', '#b5651d', '#c0392b', '#f2a03d', '#5d8aa8', '#e5638c', '#745c3a', '#ffffff'] },
  { name: 'Coral Aquarium', sky: ['#0e5a7d', '#37a6c4'], far: '#1a7d9e', ground: '#e8d8a8', ground2: '#d4c184',
    kinds: ['fish', 'coral', 'star', 'buoy', 'flower', 'rock', 'mushroom', 'balloon'],
    palette: ['#ff8c42', '#ffd166', '#ef476f', '#c77dff', '#06d6a0', '#f4f1de', '#e07a5f', '#3d405b'] },
  { name: 'Desert Caravan', sky: ['#f2a65a', '#fde3b8'], far: '#e8b07d', ground: '#e0a458', ground2: '#c98a3e',
    kinds: ['tent', 'palm', 'rock', 'bird', 'lamp', 'balloon', 'cloud', 'flower'],
    palette: ['#a63d40', '#386641', '#f2e8cf', '#bc6c25', '#606c38', '#dda15e', '#7f4f24', '#283618'] },
];
let seedBase = Number(new URLSearchParams(location.search).get('seed') || 7);
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

const S = { mode: 'menu', diff: 'keen', level: 0, score: 0, combo: 0, timeLeft: 0, hints: 3,
  items: [], diffs: [], found: new Set(), marks: [], shake: 0, hintPulse: null, ring: { x: PW / 2, y: PH / 2 },
  best: Number(localStorage.getItem('twinlight-best') || 0), muted: false, lastTick: 0, stars: [] };
$('best').textContent = S.best;

function buildLevel(level) {
  const theme = THEMES[level % THEMES.length], R = rng(seedBase * 1000 + level * 77 + 13);
  const items = [];
  // Scatter on a jittered grid so objects stay readable and clickable.
  const cols = 7, rows = 5;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (R() < 0.16) continue;
    const kind = theme.kinds[Math.floor(R() * theme.kinds.length)];
    items.push({ kind, x: 45 + c * ((PW - 90) / (cols - 1)) + (R() - 0.5) * 26,
      y: 55 + r * ((PH - 110) / (rows - 1)) + (R() - 0.5) * 22,
      s: 0.75 + R() * 0.55, color: theme.palette[Math.floor(R() * theme.palette.length)],
      color2: theme.palette[Math.floor(R() * theme.palette.length)], flip: R() < 0.5 ? -1 : 1, seed: R() });
  }
  // Choose well-spread items to mutate on the right panel.
  const n = DIFFS[S.diff].n, pool = [...items].sort(() => R() - 0.5), chosen = [];
  for (const it of pool) {
    if (chosen.length >= n) break;
    if (chosen.every(o => Math.hypot(o.x - it.x, o.y - it.y) > 105)) chosen.push(it);
  }
  for (const it of pool) { if (chosen.length >= n) break; if (!chosen.includes(it)) chosen.push(it); }
  const kinds = ['recolor', 'vanish', 'grow', 'mark', 'shift'];
  S.diffs = chosen.map((it, i) => ({ item: it, kind: kinds[i % kinds.length], x: it.x, y: it.y, r: 36 }));
  S.items = items; S.theme = theme; S.found = new Set(); S.marks = []; S.hintPulse = null;
  S.hints = 3; S.timeLeft = DIFFS[S.diff].time; S.combo = 0;
  msg(`Level ${level + 1} — ${theme.name}. Find ${n} differences.`);
  syncHud();
}
function mutated(it) { // right-panel version of an item, or null if it vanished
  const d = S.diffs.find(d => d.item === it);
  if (!d) return it;
  const m = { ...it };
  if (d.kind === 'vanish') return null;
  if (d.kind === 'recolor') m.color = S.theme.palette[(S.theme.palette.indexOf(it.color) + 3) % S.theme.palette.length];
  if (d.kind === 'grow') m.s = it.s * 1.55;
  if (d.kind === 'mark') m.mark = true;
  if (d.kind === 'shift') { m.x = it.x + 26 * it.flip; m.y = it.y - 14; d.x = (it.x + m.x) / 2; d.y = (it.y + m.y) / 2; }
  return m;
}
// ---------- drawing ----------
function drawScene(ox, right) {
  const t = S.theme; if (!t) return;
  ctx.save(); ctx.beginPath(); ctx.roundRect(ox, TOP, PW, PH, 14); ctx.clip();
  const g = ctx.createLinearGradient(0, TOP, 0, TOP + PH);
  g.addColorStop(0, t.sky[0]); g.addColorStop(0.62, t.sky[1]); g.addColorStop(0.63, t.ground); g.addColorStop(1, t.ground2);
  ctx.fillStyle = g; ctx.fillRect(ox, TOP, PW, PH);
  ctx.fillStyle = t.far; // distant hills / waves
  ctx.beginPath(); ctx.moveTo(ox, TOP + PH * 0.63);
  for (let x = 0; x <= PW; x += 40) ctx.lineTo(ox + x, TOP + PH * 0.63 - 26 - 22 * Math.sin(x / 90 + S.level));
  ctx.lineTo(ox + PW, TOP + PH * 0.63); ctx.closePath(); ctx.globalAlpha = 0.65; ctx.fill(); ctx.globalAlpha = 1;
  const sorted = [...S.items].sort((a, b) => a.y - b.y);
  for (const it of sorted) { const m = right ? mutated(it) : it; if (m) drawItem(ox + m.x, TOP + m.y, m); }
  ctx.restore();
  ctx.strokeStyle = '#10162b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(ox, TOP, PW, PH, 14); ctx.stroke();
  ctx.fillStyle = '#10162bcc'; ctx.beginPath(); ctx.roundRect(ox + 12, TOP + 10, 92, 26, 13); ctx.fill();
  ctx.fillStyle = '#ffd97a'; ctx.font = '600 14px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(right ? 'PICTURE B' : 'PICTURE A', ox + 58, TOP + 28);
}
function drawItem(x, y, it) {
  ctx.save(); ctx.translate(x, y); ctx.scale(it.flip * it.s, it.s);
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#20242e'; ctx.fillStyle = it.color;
  const P = (pts, fill = it.color) => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); };
  const C = (cx, cy, r, fill = it.color) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); };
  const R = (rx, ry, w, h, fill = it.color) => { ctx.beginPath(); ctx.rect(rx, ry, w, h); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); };
  switch (it.kind) {
    case 'tree': R(-3, 4, 6, 20, '#6b4423'); C(0, -12, 17); C(-13, 0, 12); C(13, 0, 12); C(-6, -14, 3.5, it.color2); C(7, -4, 3.5, it.color2); break;
    case 'pine': R(-3, 12, 6, 12, '#5d3a1a'); P([[0, -30], [15, -4], [-15, -4]]); P([[0, -18], [18, 10], [-18, 10]]); break;
    case 'palm': ctx.beginPath(); ctx.moveTo(0, 24); ctx.quadraticCurveTo(6, 0, 2, -16); ctx.lineWidth = 6; ctx.strokeStyle = '#7f4f24'; ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = it.color;
      for (let i = 0; i < 5; i++) { const a = -2.6 + i * 0.65; ctx.beginPath(); ctx.moveTo(2, -16); ctx.quadraticCurveTo(2 + Math.cos(a) * 20, -16 + Math.sin(a) * 14 - 6, 2 + Math.cos(a) * 30, -16 + Math.sin(a) * 22 + 8); ctx.stroke(); } break;
    case 'house': R(-18, -2, 36, 26); P([[-23, -2], [0, -24], [23, -2]], it.color2); R(-5, 8, 10, 16, '#4a3220'); R(-14, 4, 8, 8, '#ffe9a8'); R(7, 4, 8, 8, '#ffe9a8'); break;
    case 'tent': P([[0, -24], [26, 22], [-26, 22]]); P([[0, -6], [11, 22], [-11, 22]], it.color2); C(0, -24, 3.5, it.color2); break;
    case 'cloud': ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.92; C(-14, 2, 12, '#fff'); C(2, -6, 16, '#fff'); C(17, 3, 11, '#fff'); ctx.globalAlpha = 1; break;
    case 'sun': case 'moon': C(0, 0, 16, it.kind === 'sun' ? '#ffd166' : '#f4f1de');
      if (it.kind === 'moon') { ctx.beginPath(); ctx.arc(8, -5, 13, 0, 7); ctx.fillStyle = S.theme.sky[0]; ctx.fill(); }
      else { ctx.strokeStyle = '#f2a03d'; ctx.lineWidth = 4; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20); ctx.lineTo(Math.cos(a) * 27, Math.sin(a) * 27); ctx.stroke(); } } break;
    case 'star': { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 8 : 19; pts.push([Math.cos(a) * r, Math.sin(a) * r]); } P(pts); C(0, 0, 3, it.color2); } break;
    case 'flower': ctx.strokeStyle = '#2d6a4f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 24); ctx.lineTo(0, 2); ctx.stroke();
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; C(Math.cos(a) * 10, -8 + Math.sin(a) * 10, 7); } C(0, -8, 6, it.color2); break;
    case 'mushroom': R(-5, 2, 10, 20, '#f4ead5'); ctx.beginPath(); ctx.arc(0, 4, 20, Math.PI, 0); ctx.closePath(); ctx.fillStyle = it.color; ctx.fill(); ctx.stroke(); C(-8, -6, 3.5, '#fff'); C(6, -11, 3, '#fff'); break;
    case 'lamp': R(-2, -6, 4, 30, '#333a45'); C(0, -14, 10, '#ffe9a8'); P([[-11, -20], [11, -20], [6, -27], [-6, -27]], it.color); break;
    case 'boat': P([[-26, 8], [26, 8], [17, 22], [-17, 22]]); R(-2, -26, 4, 34, '#6b4423'); P([[3, -26], [3, 4], [22, 4]], '#ffffff'); P([[-3, -20], [-3, 4], [-17, 4]], it.color2); break;
    case 'buoy': P([[-12, 16], [12, 16], [7, -8], [-7, -8]]); R(-12, 2, 24, 7, '#ffffff'); C(0, -14, 5, it.color2); break;
    case 'bird': ctx.strokeStyle = it.color; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(-11, 0, 11, Math.PI * 1.1, Math.PI * 1.95); ctx.stroke(); ctx.beginPath(); ctx.arc(11, 0, 11, Math.PI * 1.05, Math.PI * 1.9); ctx.stroke(); break;
    case 'balloon': C(0, -12, 17); P([[-6, 2], [6, 2], [0, 10]], it.color2); ctx.strokeStyle = '#555'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 10); ctx.quadraticCurveTo(6, 18, 0, 27); ctx.stroke(); break;
    case 'fish': ctx.beginPath(); ctx.ellipse(0, 0, 22, 12, 0, 0, 7); ctx.fillStyle = it.color; ctx.fill(); ctx.stroke(); P([[-20, 0], [-32, -11], [-32, 11]], it.color2); C(11, -3, 3, '#20242e'); ctx.beginPath(); ctx.arc(4, 0, 9, -1.1, 1.1); ctx.stroke(); break;
    case 'coral': ctx.strokeStyle = it.color; ctx.lineWidth = 7; ctx.lineCap = 'round';
      for (const [dx, h] of [[-12, 20], [0, 30], [12, 16]]) { ctx.beginPath(); ctx.moveTo(dx, 22); ctx.lineTo(dx, 22 - h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(dx, 22 - h * 0.6); ctx.lineTo(dx + (dx ? Math.sign(dx) * 8 : 9), 22 - h * 0.6 - 9); ctx.stroke(); } break;
    case 'rock': P([[-22, 16], [-14, -6], [2, -16], [18, -4], [23, 16]], '#8d99ae'); P([[-14, -6], [2, -16], [6, 16], [-8, 16]], '#aab6c6'); break;
    default: C(0, 0, 16);
  }
  if (it.mark) { ctx.strokeStyle = '#20242e'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-14, -20); ctx.lineTo(14, 14); ctx.moveTo(14, -20); ctx.lineTo(-14, 14); ctx.stroke(); }
  ctx.restore();
}
function render(now = 0) {
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = '#141d3a'; ctx.fillRect(0, 0, cv.width, cv.height);
  const sh = S.shake > now ? (Math.random() - 0.5) * 7 : 0;
  ctx.save(); ctx.translate(sh, 0);
  drawScene(10, false); drawScene(10 + PW + GAP, true);
  // found rings on both panels
  for (const i of S.found) { const d = S.diffs[i];
    for (const ox of [10, 10 + PW + GAP]) { ctx.strokeStyle = '#37e08b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(ox + d.x, TOP + d.y, d.r, 0, 7); ctx.stroke();
      ctx.fillStyle = '#37e08b'; ctx.font = 'bold 20px system-ui'; ctx.textAlign = 'center'; ctx.fillText('✓', ox + d.x + d.r - 2, TOP + d.y - d.r + 8); } }
  for (const m of S.marks) if (m.until > now) { ctx.strokeStyle = '#ff5d4d'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(m.x - 13, m.y - 13); ctx.lineTo(m.x + 13, m.y + 13); ctx.moveTo(m.x + 13, m.y - 13); ctx.lineTo(m.x - 13, m.y + 13); ctx.stroke(); }
  if (S.hintPulse && S.hintPulse.until > now) { const d = S.hintPulse.d, p = 1 + 0.25 * Math.sin(now / 90);
    for (const ox of [10, 10 + PW + GAP]) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; ctx.setLineDash([8, 7]);
      ctx.beginPath(); ctx.arc(ox + d.x, TOP + d.y, d.r * p + 8, 0, 7); ctx.stroke(); ctx.setLineDash([]); } }
  if (S.mode === 'play') { ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(10 + S.ring.x, TOP + S.ring.y, 20, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(10 + PW + GAP + S.ring.x, TOP + S.ring.y, 20, 0, 7); ctx.stroke(); }
  ctx.restore();
}
// ---------- sound (procedural WebAudio) ----------
let AC = null;
function tone(f, t = 0.12, type = 'sine', vol = 0.16, delay = 0) {
  if (S.muted) return;
  AC = AC || new (window.AudioContext || window.webkitAudioContext)();
  const o = AC.createOscillator(), g = AC.createGain(), at = AC.currentTime + delay;
  o.type = type; o.frequency.setValueAtTime(f, at); g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + t); o.connect(g).connect(AC.destination); o.start(at); o.stop(at + t + 0.02);
}
const sfx = { good: () => { tone(740); tone(1108, 0.18, 'sine', 0.16, 0.08); }, bad: () => tone(150, 0.22, 'sawtooth', 0.1),
  hint: () => tone(1568, 0.25, 'triangle', 0.12), win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, i * 0.11)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.25, 'triangle', 0.14, i * 0.14)) };
// ---------- game flow ----------
function msg(t) { $('msg').textContent = t; }
function syncHud() {
  $('level').textContent = `${S.level + 1} / ${THEMES.length}`;
  $('found').textContent = `${S.found.size} / ${S.diffs.length || DIFFS[S.diff].n}`;
  $('time').textContent = Math.max(0, Math.ceil(S.timeLeft));
  $('time').className = S.timeLeft <= 12 && S.mode === 'play' ? 'low' : '';
  $('score').textContent = S.score; $('hints').textContent = S.hints;
  $('barFill').style.width = `${Math.max(0, S.timeLeft / DIFFS[S.diff].time * 100)}%`;
  $('dots').innerHTML = THEMES.map((_, i) => `<i class="${S.stars[i] ? 'done' : i === S.level ? 'now' : ''}"></i>`).join('');
}
function overlay(title, text, btn, eyebrow = 'TWINLIGHT') {
  $('ovTitle').textContent = title; $('ovText').textContent = text; $('startBtn').textContent = btn; $('ovEyebrow').textContent = eyebrow;
  $('overlay').classList.remove('hide');
}
function startGame() { S.score = 0; S.level = 0; S.stars = []; startLevel(0); }
function startLevel(l) {
  S.level = l; buildLevel(l); S.mode = 'play'; $('overlay').classList.add('hide'); cv.focus(); syncHud();
}
function endLevel(won) {
  S.mode = won ? 'between' : 'over';
  if (won) {
    const bonus = Math.round(S.timeLeft * 10 * DIFFS[S.diff].mult); S.score += bonus;
    const stars = S.hints === 3 ? 3 : S.hints >= 1 ? 2 : 1; S.stars[S.level] = stars; sfx.win();
    if (S.level + 1 >= THEMES.length) {
      if (S.score > S.best) { S.best = S.score; localStorage.setItem('twinlight-best', S.best); $('best').textContent = S.best; }
      overlay('🏆 Master of Twinlight!', `All ${THEMES.length} scenes solved. Final score ${S.score} (time bonus +${bonus}). Best ${S.best}.`, '▶ Play again', 'CAMPAIGN COMPLETE');
      S.mode = 'menu';
    } else overlay(`${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} ${S.theme.name} solved!`,
      `Every difference found with ${Math.ceil(S.timeLeft)}s to spare. Time bonus +${bonus}. Score ${S.score}. Next: ${THEMES[S.level + 1].name}.`,
      `▶ Level ${S.level + 2}`, `LEVEL ${S.level + 1} COMPLETE`);
  } else { sfx.lose();
    overlay('⏰ Time up!', `You found ${S.found.size} of ${S.diffs.length} in ${S.theme.name}. The rings show what you caught — retry the scene with fresh eyes. Score ${S.score}.`, '↻ Retry level', 'OUT OF TIME');
  }
  syncHud();
}
function guess(px, py) { // panel-local coordinates
  if (S.mode !== 'play') return;
  const i = S.diffs.findIndex((d, j) => !S.found.has(j) && Math.hypot(d.x - px, d.y - py) <= d.r + 6);
  if (i >= 0) {
    S.found.add(i); S.combo++;
    const pts = Math.round((100 + S.combo * 25) * DIFFS[S.diff].mult); S.score += pts; sfx.good();
    msg(S.found.size === S.diffs.length ? 'That was the last one!' : `Found it! +${pts}${S.combo > 1 ? ` · combo ×${S.combo}` : ''} — ${S.diffs.length - S.found.size} to go.`);
    if (S.found.size === S.diffs.length) { syncHud(); render(performance.now()); setTimeout(() => endLevel(true), 650); S.mode = 'between'; return; }
  } else {
    S.combo = 0; S.timeLeft = Math.max(0, S.timeLeft - 5); S.shake = performance.now() + 220; sfx.bad();
    msg('No difference there — minus 5 seconds.');
    if (S.timeLeft <= 0) { syncHud(); endLevel(false); return; }
  }
  syncHud();
}
function useHint() {
  if (S.mode !== 'play') return;
  if (S.hints <= 0) { msg('No hints left this level.'); return; }
  const left = S.diffs.filter((_, j) => !S.found.has(j));
  if (!left.length) return;
  S.hints--; S.score = Math.max(0, S.score - 40);
  S.hintPulse = { d: left[Math.floor(Math.random() * left.length)], until: performance.now() + 2600 };
  sfx.hint(); msg('The dashed ring is hiding a difference. (−40 pts)'); syncHud();
}
// ---------- input ----------
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * cv.width / r.width, y = (e.clientY - r.top) * cv.height / r.height;
  const lx = x - 10, rx = x - 10 - PW - GAP, py = y - TOP;
  if (py < 0 || py > PH) return;
  if (lx >= 0 && lx <= PW) { S.ring = { x: lx, y: py }; guess(lx, py); }
  else if (rx >= 0 && rx <= PW) { S.ring = { x: rx, y: py }; guess(rx, py); }
  else { S.marks.push({ x, y, until: performance.now() + 500 }); }
});
document.addEventListener('keydown', e => {
  const step = e.shiftKey ? 28 : 13;
  if (e.key.startsWith('Arrow')) { e.preventDefault();
    if (e.key === 'ArrowLeft') S.ring.x -= step; if (e.key === 'ArrowRight') S.ring.x += step;
    if (e.key === 'ArrowUp') S.ring.y -= step; if (e.key === 'ArrowDown') S.ring.y += step;
    S.ring.x = Math.max(8, Math.min(PW - 8, S.ring.x)); S.ring.y = Math.max(8, Math.min(PH - 8, S.ring.y)); }
  else if (e.key === 'Enter' && S.mode === 'play') guess(S.ring.x, S.ring.y);
  else if (e.key.toLowerCase() === 'h') useHint();
  else if (e.key.toLowerCase() === 'p') togglePause();
  else if (e.key.toLowerCase() === 'm') toggleSound();
});
function togglePause() {
  if (S.mode === 'play') { S.mode = 'paused'; overlay('⏸ Paused', 'The pictures wait. No peeking at the clock — it is stopped too.', '▶ Resume', 'PAUSED'); }
  else if (S.mode === 'paused') { S.mode = 'play'; $('overlay').classList.add('hide'); }
}
function toggleSound() { S.muted = !S.muted; $('soundBtn').textContent = S.muted ? '🔇 Muted' : '🔊 Sound'; }
document.querySelectorAll('[data-diff]').forEach(b => b.onclick = () => {
  S.diff = b.dataset.diff; document.querySelectorAll('[data-diff]').forEach(x => x.classList.toggle('sel', x === b));
  if (S.mode === 'menu') { buildLevel(S.level); syncHud(); } tone(880, 0.07, 'triangle', 0.08);
});
$('startBtn').onclick = () => {
  if (S.mode === 'paused') return togglePause();
  if (S.mode === 'between' && S.found.size === S.diffs.length && S.level + 1 < THEMES.length) return startLevel(S.level + 1);
  if (S.mode === 'over') return startLevel(S.level);
  startGame();
};
$('hintBtn').onclick = useHint; $('pauseBtn').onclick = togglePause;
$('restartBtn').onclick = () => { if (S.mode !== 'menu') startLevel(S.level); };
$('soundBtn').onclick = toggleSound;
// ---------- loop + screenshot states ----------
function loop(now) {
  if (S.mode === 'play') {
    if (S.lastTick) { S.timeLeft -= (now - S.lastTick) / 1000;
      if (S.timeLeft <= 0) { S.timeLeft = 0; syncHud(); endLevel(false); } else syncHud(); }
  }
  S.lastTick = now; render(now); requestAnimationFrame(loop);
}
buildLevel(0); syncHud();
const shot = new URLSearchParams(location.search).get('shot');
if (shot === 'play') { S.mode = 'play'; $('overlay').classList.add('hide'); S.score = 725; S.timeLeft = 54;
  S.found = new Set([0, 2]); S.ring = { x: S.diffs[1].x, y: S.diffs[1].y }; syncHud(); }
if (shot === 'end') { S.mode = 'between'; S.score = 4825; S.stars = [3, 3, 2, 3, 2]; S.level = 5; buildLevel(5);
  S.found = new Set(S.diffs.keys()); overlay('🏆 Master of Twinlight!', 'All 6 scenes solved. Final score 4825. Best 4825.', '▶ Play again', 'CAMPAIGN COMPLETE'); syncHud(); }
requestAnimationFrame(loop);
