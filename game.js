'use strict';
/* =========================================================
   Whack-a-Mole: Monster Detective
   HTML + CSS + JavaScript murni (tanpa library)
   ========================================================= */

const $ = (s, r = document) => r.querySelector(s);

/* ---------- Save data (LocalStorage) ---------- */
const SAVE_KEY = 'monsterDetective_v1';
function loadSave() {
  const def = { unlocked: 1, high: 0, best: {}, seen: {}, caught: {}, muted: false };
  try { return Object.assign(def, JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); }
  catch (e) { return def; }
}
let save = loadSave();
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* abaikan */ } }

/* ---------- Utils ---------- */
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const takeRandom = a => a.splice(Math.floor(Math.random() * a.length), 1)[0];
function weighted(pool) {
  let tot = 0;
  for (const k in pool) tot += pool[k];
  let r = Math.random() * tot;
  for (const k in pool) { r -= pool[k]; if (r <= 0) return k; }
  return Object.keys(pool)[0];
}
function shade(hex, p) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = p < 0 ? 0 : 255, a = Math.abs(p);
  r = Math.round((t - r) * a + r); g = Math.round((t - g) * a + g); b = Math.round((t - b) * a + b);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

/* =========================================================
   SOUND (Web Audio, tanpa file aset)
   ========================================================= */
const Sound = {
  ctx: null,
  init() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no audio */ } }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  tone(freq, dur, type = 'square', vol = .12, slide = 0, delay = 0) {
    if (save.muted || !this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + .02);
  },
  seq(notes, type = 'triangle', step = .07, dur = .12, vol = .12) { notes.forEach((f, i) => this.tone(f, dur, type, vol, 0, i * step)); },
  hit() { this.tone(620, .07, 'square', .1, 500); this.tone(160, .12, 'triangle', .22, -60); },
  wrong() { this.tone(260, .35, 'sawtooth', .13, -170); this.tone(130, .3, 'square', .08, -50, .05); },
  meh() { this.tone(330, .16, 'triangle', .12, -120); },
  whiff() { this.tone(140, .06, 'triangle', .05, -40); },
  gold() { this.seq([660, 880, 1100, 1320, 1760], 'triangle', .05); },
  power() { this.seq([520, 780, 1040], 'sine', .06, .14, .14); },
  shield() { this.seq([400, 600, 400], 'sine', .06); },
  freeze() { this.seq([1400, 1200, 1000, 800], 'sine', .05, .2, .1); },
  combo(n) { this.seq([523, 659, 784, 1046].slice(0, Math.min(4, 1 + Math.floor(n / 3))), 'square', .05, .1, .08); },
  wake() { this.tone(200, .25, 'sawtooth', .08, 300); },
  poof() { this.tone(900, .12, 'sine', .08, -600); },
  tick() { this.tone(1000, .04, 'square', .05); },
  count() { this.tone(600, .12, 'square', .1); },
  go() { this.tone(900, .25, 'square', .12, 300); },
  boss() { this.tone(300, .15, 'square', .14, -150); this.tone(90, .25, 'sawtooth', .14, -30); },
  rage() { this.tone(110, .6, 'sawtooth', .16, -40); this.tone(165, .6, 'sawtooth', .1, -50); },
  win() { this.seq([523, 659, 784, 1046, 784, 1046], 'square', .1, .16, .1); },
  lose() { this.seq([392, 330, 262, 196], 'triangle', .15, .25, .14); }
};

/* =========================================================
   MONSTER ART (SVG dibuat dari kode)
   ========================================================= */
const COL = { red: '#ff4d6d', blue: '#62c9ff', green: '#86e36b', gold: '#ffcc33', orange: '#ff9f43' };

function monsterSVG(o) {
  if (o.part === 'eye') return bossEyeSVG();
  if (o.part === 'horn') return bossHornSVG();
  const c = COL[o.color] || o.color, d = shade(c, -.45), l = shade(c, .4);
  let s = '';
  if (o.horns) {
    s += `<path d="M30 36 Q16 14 22 -4 Q36 12 47 26Z" fill="#fff1d0" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>`;
    s += `<path d="M90 36 Q104 14 98 -4 Q84 12 73 26Z" fill="#fff1d0" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>`;
  }
  if (o.crown) s += `<path d="M38 24 L41 0 L52 14 L60 -6 L68 14 L79 0 L82 24Z" fill="#fff07a" stroke="#b8860b" stroke-width="3" stroke-linejoin="round"/><circle cx="60" cy="10" r="3" fill="#ff4d6d"/>`;

  if (o.shape === 'ghost') {
    s += `<path d="M18 114 L18 58 Q18 16 60 16 Q102 16 102 58 L102 114 Q92 102 81 114 Q70 102 60 114 Q50 102 39 114 Q28 102 18 114Z" fill="${c}" stroke="${d}" stroke-width="4" stroke-linejoin="round" opacity=".95"/><ellipse cx="42" cy="36" rx="10" ry="6" fill="#fff" opacity=".5"/>`;
  } else if (o.shape === 'slime') {
    s += `<path d="M10 116 Q8 82 26 62 Q38 28 60 28 Q82 28 94 60 Q112 82 110 116Z" fill="${c}" stroke="${d}" stroke-width="4" stroke-linejoin="round"/><path d="M26 74 Q24 88 28 96" stroke="${l}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/><circle cx="44" cy="46" r="6" fill="#fff" opacity=".5"/>`;
  } else {
    s += `<path d="M16 116 L16 64 Q16 18 60 18 Q104 18 104 64 L104 116Z" fill="${c}" stroke="${d}" stroke-width="4" stroke-linejoin="round"/><ellipse cx="60" cy="98" rx="28" ry="15" fill="${l}" opacity=".45"/><ellipse cx="37" cy="36" rx="9" ry="5" fill="#fff" opacity=".45"/>`;
  }

  const n = o.eyes || 2;
  const xs = n === 1 ? [60] : n === 3 ? [38, 60, 82] : [43, 77];
  const ey = o.shape === 'slime' ? 60 : 54;
  xs.forEach(x => {
    if (o.mood === 'sleep') {
      s += `<path d="M${x - 9} ${ey} Q${x} ${ey + 8} ${x + 9} ${ey}" stroke="#2a1030" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      return;
    }
    const r = n === 1 ? 14 : 10;
    s += `<circle cx="${x}" cy="${ey}" r="${r}" fill="#fff" stroke="${d}" stroke-width="2.5"/><circle cx="${x + 1}" cy="${ey + 1}" r="${r * .5}" fill="#1d0b26"/><circle cx="${x + 3}" cy="${ey - 2}" r="${r * .18}" fill="#fff"/>`;
    if (o.mood === 'evil') {
      const br = x < 60 ? `M${x - 12} ${ey - 17} L${x + 10} ${ey - 10}` : x > 60 ? `M${x - 10} ${ey - 10} L${x + 12} ${ey - 17}` : `M${x - 12} ${ey - 15} L${x + 12} ${ey - 15}`;
      s += `<path d="${br}" stroke="${d}" stroke-width="5" stroke-linecap="round"/>`;
    }
  });

  const my = ey + 24;
  if (o.mood === 'evil') {
    s += `<path d="M38 ${my - 2} Q60 ${my + 20} 82 ${my - 2}Z" fill="#3a0716" stroke="${d}" stroke-width="2.5" stroke-linejoin="round"/><path d="M44 ${my - 1} L48 ${my + 7} L52 ${my}Z M68 ${my} L72 ${my + 7} L76 ${my - 1}Z" fill="#fff"/>`;
  } else if (o.mood === 'happy') {
    s += `<path d="M42 ${my} Q60 ${my + 16} 78 ${my}" stroke="#1d0b26" stroke-width="4.5" fill="none" stroke-linecap="round"/><circle cx="28" cy="${my - 6}" r="6" fill="#ff8fb8" opacity=".6"/><circle cx="92" cy="${my - 6}" r="6" fill="#ff8fb8" opacity=".6"/>`;
  } else if (o.mood === 'meh') {
    s += `<path d="M48 ${my + 2} Q60 ${my - 2} 72 ${my + 4}" stroke="#1d0b26" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  } else if (o.mood === 'sleep') {
    s += `<ellipse cx="60" cy="${my + 2}" rx="5" ry="6" fill="#3a0716"/>`;
  }
  if (o.bolt) s += `<path d="M100 2 L86 32 L98 32 L88 60 L114 24 L101 24 L110 2Z" fill="#fff35c" stroke="#c98a00" stroke-width="3" stroke-linejoin="round"/>`;
  return `<svg viewBox="0 -8 120 126" xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
}

function bossEyeSVG() {
  return `<svg viewBox="0 -8 120 126" xmlns="http://www.w3.org/2000/svg">
    <path d="M10 116 L10 60 Q10 12 60 12 Q110 12 110 60 L110 116Z" fill="#7b3fe4" stroke="#3d1580" stroke-width="4"/>
    <path d="M22 30 Q30 22 40 30 M80 30 Q90 22 98 30" stroke="#3d1580" stroke-width="4" fill="none" stroke-linecap="round"/>
    <ellipse cx="60" cy="64" rx="38" ry="30" fill="#fff" stroke="#3d1580" stroke-width="4"/>
    <path d="M26 58 Q34 62 38 56 M94 70 Q86 66 82 72 M30 78 Q36 74 40 80" stroke="#ff6b81" stroke-width="2" fill="none"/>
    <circle cx="60" cy="66" r="18" fill="#ff2e4d"/><circle cx="60" cy="66" r="9" fill="#14000a"/><circle cx="66" cy="59" r="5" fill="#fff"/>
  </svg>`;
}
function bossHornSVG() {
  return `<svg viewBox="0 -8 120 126" xmlns="http://www.w3.org/2000/svg">
    <path d="M22 118 Q18 70 40 40 Q58 14 98 -4 Q78 24 76 52 Q74 86 96 118Z" fill="#5a2a8a" stroke="#2a0d4a" stroke-width="4" stroke-linejoin="round"/>
    <path d="M32 98 Q44 92 60 96 M36 78 Q48 70 64 74 M46 58 Q56 50 70 52" stroke="#2a0d4a" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M90 4 Q95 16 90 24 Q85 16 90 4Z" fill="#8cff4a"/>
    <path d="M74 38 Q77 54 72 66" stroke="#8cff4a" stroke-width="6" fill="none" stroke-linecap="round"/>
    <circle cx="71" cy="74" r="4" fill="#8cff4a"/>
    <text x="52" y="92" font-size="22" text-anchor="middle">☠️</text>
  </svg>`;
}

/* ---------- Data monster ---------- */
const LOOK = {
  red:   { color: 'red',   shape: 'blob',  eyes: 2, mood: 'evil' },
  blue:  { color: 'blue',  shape: 'ghost', eyes: 2, mood: 'happy' },
  slime: { color: 'green', shape: 'slime', eyes: 1, mood: 'meh' },
  gold:  { color: 'gold',  shape: 'blob',  eyes: 2, mood: 'happy', crown: true }
};

const INFO = {
  red:    { name: 'Red Rascal',     act: 'TANGKAP',       cls: 'good', desc: 'Monster merah bertanduk, pembuat onar yang kabur dari lab.', abil: '+10 poin tiap tangkapan.' },
  blue:   { name: 'Blue Ghost',     act: 'JANGAN PUKUL',  cls: 'bad',  desc: 'Hantu baik penjaga lab yang ikut membantu mencari monster.', abil: 'Salah pukul: -5 poin, combo hangus.' },
  slime:  { name: 'Green Slime',    act: 'ABAIKAN',       cls: 'meh',  desc: 'Lendir netral yang cuma numpang lewat.', abil: 'Dipukul: -2 poin, combo hangus.' },
  gold:   { name: 'Golden Goblin',  act: 'BONUS +25',     cls: 'gold', desc: 'Monster langka bermahkota. Munculnya sebentar sekali!', abil: '+25 poin.' },
  speed:  { name: 'Speedy Zap',     act: 'CEPAT!',        cls: 'good', desc: 'Monster kilat yang cuma muncul sekejap.', abil: '+15 poin, butuh refleks.' },
  sleepy: { name: 'Sleepy Snore',   act: 'TUNGGU BANGUN', cls: 'meh',  desc: 'Pura-pura tidur, lalu bangun jadi jahat.', abil: 'Pukul setelah bangun: +12 poin.' },
  mimic:  { name: 'Mimic',          act: 'TUNGGU "?"',    cls: 'meh',  desc: 'Penyamar ulung. Tubuhnya bergoyang dan ada tanda "?". Tunggu wujud aslinya.', abil: 'Kalau aslinya pelaku: +15 poin.' },
  twin:   { name: 'Twin Trouble',   act: 'CARI TANDUK',   cls: 'good', desc: 'Monster oranye yang muncul berdua dengan pita TWIN. Hanya yang bertanduk pelakunya.', abil: '+12 poin untuk yang benar.' },
  eye:    { name: 'Mata Merah',     act: 'PUKUL!',        cls: 'good', desc: 'Titik lemah Dr. Mastermind.', abil: '+15 poin, HP boss -1.' },
  horn:   { name: 'Tanduk Beracun', act: 'HINDARI',       cls: 'bad',  desc: 'Tanduk Dr. Mastermind yang beracun.', abil: 'Dipukul: -8 poin.' },
  boss:   { name: 'Dr. Mastermind', act: 'BOSS',          cls: 'bad',  desc: 'Monster raksasa, dalang semua kekacauan di lab.', abil: 'Kalahkan dengan memukul matanya.' }
};
const ENCY = ['red', 'blue', 'slime', 'gold', 'speed', 'sleepy', 'mimic', 'twin', 'boss'];

// Red Rascal SELALU bertanduk, supaya tidak ada monster lain yang tampak sama.
const HORNED = { ...LOOK.red, horns: true };
const TWIN_LOOK = { color: 'orange', shape: 'blob', eyes: 2, mood: 'evil', horns: true };

function lookFor(type, tl = HORNED) {
  switch (type) {
    case 'red': return tl;
    case 'blue': return LOOK.blue;
    case 'slime': return LOOK.slime;
    case 'gold': return LOOK.gold;
    case 'speed': return { ...tl, bolt: true };
    case 'sleepy': return { ...tl, mood: 'sleep' };
    case 'mimic': return tl;
    case 'twin': return TWIN_LOOK;
    case 'eye': case 'boss': return { part: 'eye' };
    case 'horn': return { part: 'horn' };
  }
  return HORNED;
}
// Gambar monster untuk legenda & ensiklopedia (Mimic diberi tanda "?" agar beda).
function artFor(type, tl) {
  const svg = monsterSVG(lookFor(type, tl));
  return type === 'mimic' ? svg + '<span class="badge q">?</span>' : svg;
}

/* ---------- Power-up ---------- */
const POWER = {
  mag:    { icon: '🔍', name: 'Kaca Pembesar', short: 'Lihat', key: '1', dur: 5 },
  freeze: { icon: '❄️', name: 'Time Freeze',   short: 'Freeze', key: '2', dur: 3 },
  double: { icon: '✨', name: 'Double Score',  short: 'x2', key: '3', dur: 5 },
  shield: { icon: '🛡️', name: 'Shield',        short: 'Shield', key: '4', dur: 0 }
};

/* =========================================================
   LEVEL
   ========================================================= */
const LEVELS = [
  {
    id: 1, code: 'CASE #001', name: 'Rookie Detective', diff: 'Easy',
    holes: 4, cols: 2, time: 45, interval: .95, life: 1.6, goal: 180, stars: [320, 450], power: .06,
    pool: { red: 65, blue: 35 },
    targetLook: HORNED,
    story: 'Alarm lab berbunyi! Beberapa Red Monster kabur dan bersembunyi di lubang taman belakang. Hati-hati, Blue Ghost penjaga lab juga sedang patroli di sana.',
    mission: 'Find the Red Monster! Hindari Blue Ghost.',
    legend: ['red', 'blue'],
    chips: [['red', 'TANGKAP', 'good'], ['blue', 'LINDUNGI', 'bad']]
  },
  {
    id: 2, code: 'CASE #002', name: 'Monster Hunter', diff: 'Medium',
    holes: 6, cols: 3, time: 40, interval: .74, life: 1.22, goal: 280, stars: [420, 540], power: .08,
    pool: { red: 38, blue: 22, slime: 14, gold: 5, speed: 12, sleepy: 9 },
    targetLook: HORNED,
    story: 'Monster makin banyak dan makin gesit. Ada Golden Goblin langka, Green Slime yang cuma numpang lewat, dan Sleepy Snore yang pura-pura tidur.',
    mission: 'Tangkap semua monster merah, termasuk yang super cepat!',
    legend: ['red', 'speed', 'sleepy', 'gold', 'blue', 'slime'],
    chips: [['red', 'TANGKAP', 'good'], ['blue', 'LINDUNGI', 'bad'], ['slime', 'ABAIKAN', 'meh'], ['gold', 'BONUS', 'gold']]
  },
  {
    id: 3, code: 'CASE #003', name: 'The Mastermind', diff: 'Hard',
    holes: 9, cols: 3, time: 35, interval: .64, life: 1.08, goal: 300, stars: [430, 550], power: .09,
    pool: { red: 26, blue: 20, slime: 7, gold: 4, speed: 8, sleepy: 7, mimic: 14, twin: 14 },
    targetLook: HORNED,
    story: 'Kaki tangan Dr. Mastermind ikut beraksi! Twin Trouble muncul berdua, tapi hanya satu yang bertanduk dan bersalah. Mimic juga menyamar, tunggu wujud aslinya.',
    mission: 'Tangkap Red Rascal & Twin yang BERTANDUK!',
    clue: '🔎 Twin asli = BERTANDUK',
    legend: ['red', 'twin', 'mimic', 'speed', 'sleepy', 'gold', 'blue', 'slime'],
    chips: [['red', 'TANGKAP', 'good'], ['twin', 'CARI TANDUK', 'good'], ['blue', 'LINDUNGI', 'bad'], ['slime', 'ABAIKAN', 'meh']]
  },
  {
    id: 4, code: 'CASE #004', name: 'Boss: Dr. Mastermind', diff: 'Boss',
    holes: 9, cols: 3, time: 40, interval: .62, life: 1.0, goal: 0, power: .07, boss: true, bossHP: 24,
    pool: { eye: 52, horn: 36, blue: 12 },
    targetLook: HORNED,
    story: 'Semua jejak mengarah ke Dr. Mastermind, monster raksasa di balik kekacauan ini! Ia mengintip dari semua lubang. Pukul matanya yang merah, hindari tanduk beracunnya.',
    mission: 'Pukul MATA MERAH sampai HP boss habis!',
    legend: ['eye', 'horn', 'blue'],
    chips: [['eye', 'PUKUL', 'good'], ['horn', 'HINDARI', 'bad'], ['blue', 'LINDUNGI', 'bad']]
  }
];

const MAX_MISTAKES = 5;
const COMBO_BONUS = { 3: 10, 5: 25, 10: 50 };
const RANKS = [
  { min: 0,   name: 'Rookie',           icon: '🔰' },
  { min: 700,  name: 'Junior Detective', icon: '🔎' },
  { min: 1400, name: 'Senior Detective', icon: '🕵️' },
  { min: 1950, name: 'Master Detective', icon: '👑' }
];
const rankOf = s => RANKS.slice().reverse().find(r => s >= r.min);

/* =========================================================
   STATE
   ========================================================= */
const G = {
  lvIndex: 0, lvl: null,
  running: false, paused: false, countdown: false,
  score: 0, time: 0, combo: 0, bestCombo: 0, mistakes: 0,
  correct: 0, wrongHits: 0, neutralHits: 0,
  holes: [], spawnT: 0, clock: 0,
  fx: { mag: 0, freeze: 0, double: 0 }, shield: 0,
  inv: { mag: 0, freeze: 0, double: 0, shield: 0 },
  bossHP: 0, enraged: false, lastSec: -1, raf: 0, last: 0, timeBonus: 0
};
let runTotal = 0;
let timers = [];
const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

/* =========================================================
   SCREENS
   ========================================================= */
let backTarget = 'menu';
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $('#screen-' + id).classList.add('active');
  document.body.classList.toggle('playing', id === 'game');
}

function renderMenu() {
  $('#logoMonster').innerHTML = monsterSVG({ ...HORNED });
  $('#menuHigh').textContent = save.high;
  $('#btnMute').textContent = save.muted ? '🔇 Suara: OFF' : '🔊 Suara: ON';
  show('menu');
}

function renderLevels() {
  const list = $('#levelList');
  list.innerHTML = '';
  LEVELS.forEach((L, i) => {
    const locked = L.id > save.unlocked;
    const best = save.best[L.id];
    const el = document.createElement('div');
    el.className = 'level-item' + (locked ? ' locked' : '');
    const icon = L.boss ? bossEyeSVG() : monsterSVG(i === 0 ? HORNED : i === 1 ? { ...HORNED, bolt: true } : TWIN_LOOK);
    el.innerHTML = `<div class="lv-icon">${locked ? '<div class="lock">🔒</div>' : icon}</div>
      <div class="lv-main"><small>${L.code}</small><b>${L.name}</b><span class="diff ${L.diff}">${L.diff}</span></div>
      <div class="lv-best">${locked ? (i > 0 ? 'Selesaikan<br>' + LEVELS[i - 1].code : '') : best ? '🏆 ' + best : (L.boss ? 'Kalahkan boss' : 'Min. ' + L.goal)}</div>`;
    if (!locked) el.onclick = () => { Sound.init(); runTotal = 0; openBrief(i, 'levels'); };
    list.appendChild(el);
  });
  backTarget = 'menu';
  show('levels');
}

function renderEncy() {
  const grid = $('#encyGrid');
  grid.innerHTML = '';
  let found = 0;
  ENCY.forEach(t => {
    const seen = !!save.seen[t];
    if (seen) found++;
    const inf = INFO[t];
    const c = document.createElement('div');
    c.className = 'ency-card' + (seen ? '' : ' locked');
    c.innerHTML = `<div class="es">${artFor(t)}</div>
      <b>${seen ? inf.name : '???'}</b>
      <p>${seen ? inf.desc : 'Belum ditemukan. Terus selidiki kasus!'}</p>
      ${seen ? `<p><span class="tag ${inf.cls}">${inf.act}</span> ${inf.abil}</p><div class="caught">Ditangkap: ${save.caught[t] || 0}x</div>` : ''}`;
    grid.appendChild(c);
  });
  $('#encyProgress').textContent = `Ditemukan ${found}/${ENCY.length} monster`;
  show('ency');
}

function legendHTML(types, tl) {
  return types.map(t => {
    const inf = INFO[t];
    return `<div class="legend-item"><div class="lg-svg">${artFor(t, tl)}</div><b>${inf.name}</b><span class="tag ${inf.cls}">${inf.act}</span></div>`;
  }).join('');
}

function openBrief(idx, from = 'menu') {
  G.lvIndex = idx;
  const L = LEVELS[idx];
  $('#briefCase').textContent = L.code;
  $('#briefDiff').textContent = L.diff;
  $('#briefDiff').className = 'diff ' + L.diff;
  $('#briefTitle').textContent = L.name;
  $('#briefStory').textContent = L.story;
  $('#briefMission').textContent = L.mission;
  $('#briefLegend').innerHTML = legendHTML(L.legend, L.targetLook);
  $('#briefGoal').innerHTML = L.boss
    ? `🎯 Kalahkan boss (HP ${L.bossHP}) dalam ${L.time} detik · Maks. ${MAX_MISTAKES} kesalahan`
    : `🎯 Skor minimal <span class="gold">${L.goal}</span> dalam ${L.time} detik · Maks. ${MAX_MISTAKES} kesalahan`;
  backTarget = from;
  show('brief');
}

/* =========================================================
   GAMEPLAY SETUP
   ========================================================= */
function buildBoard(L) {
  const board = $('#board');
  board.innerHTML = '';
  board.className = 'board c' + L.cols + (L.boss ? ' boss' : '');
  board.style.setProperty('--cols', L.cols);
  G.holes = [];
  for (let i = 0; i < L.holes; i++) {
    const h = document.createElement('div');
    h.className = 'hole';
    h.innerHTML = '<div class="pit"></div><div class="mask"><div class="mon"></div></div>';
    h.addEventListener('pointerdown', e => onHoleDown(i, e));
    board.appendChild(h);
    G.holes.push({ el: h, mon: h.querySelector('.mon'), m: null, cool: 0 });
  }
}

/* Ukur ruang yang benar-benar tersisa, lalu hitung ukuran lubang
   supaya papan selalu muat (tidak menabrak HUD / tombol power-up). */
function fitBoard() {
  const L = G.lvl;
  if (!L || !$('#screen-game').classList.contains('active')) return;
  const wrap = $('#boardWrap');
  const aw = wrap.clientWidth, ah = wrap.clientHeight;
  if (!aw || !ah) return;
  const cols = L.cols, rows = Math.ceil(L.holes / cols);
  // lebar papan  = cell * (cols + gap*(cols-1) + padX*2)
  // tinggi papan = cell * (rows + gap*(rows-1) + padTop + padBot) + bayangan
  const GAP = .12, PADX = .15, PADT = .26, PADB = .14, SHADOW = 12;
  const kw = cols + GAP * (cols - 1) + PADX * 2;
  const kh = rows + GAP * (rows - 1) + PADT + PADB;
  const cell = Math.max(40, Math.floor(Math.min(aw / kw, (ah - SHADOW) / kh, 150)));
  $('#board').style.setProperty('--cell', cell + 'px');
}
if (window.ResizeObserver) new ResizeObserver(fitBoard).observe($('#boardWrap'));
window.addEventListener('resize', fitBoard);
window.addEventListener('orientationchange', () => setTimeout(fitBoard, 250));

function buildMission(L) {
  let html = L.chips.map(([t, label, cls]) =>
    `<div class="chip ${cls}"><span class="cs">${monsterSVG(lookFor(t, L.targetLook))}</span>${label}</div>`).join('');
  if (L.clue) html += `<div class="chip clue">${L.clue}</div>`;
  $('#mission').innerHTML = html;
}

function buildPowers() {
  $('#powers').innerHTML = Object.entries(POWER).map(([k, p]) =>
    `<button class="pw-btn empty" data-pw="${k}"><span class="key">${p.key}</span><span class="ic">${p.icon}</span><small>${p.short}</small><span class="cnt">0</span></button>`).join('');
  document.querySelectorAll('.pw-btn').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); usePower(b.dataset.pw); }));
}

function startLevel(idx) {
  Sound.init();
  stopGame();
  const L = LEVELS[idx];
  G.lvIndex = idx; G.lvl = L;
  Object.assign(G, {
    score: 0, time: L.time, combo: 0, bestCombo: 0, mistakes: 0,
    correct: 0, wrongHits: 0, neutralHits: 0, spawnT: .6, clock: 0,
    fx: { mag: 0, freeze: 0, double: 0 }, shield: 0,
    inv: { mag: 0, freeze: 0, double: 0, shield: 0 },
    bossHP: L.bossHP || 0, enraged: false, lastSec: -1, paused: false, timeBonus: 0
  });
  if (L.boss) G.inv.shield = 1; // bekal untuk boss
  buildBoard(L);
  buildMission(L);
  $('#bossBar').classList.toggle('hidden', !L.boss);
  if (L.boss) { $('#bossFace').innerHTML = bossEyeSVG(); $('#bossRage').textContent = ''; updateBoss(); }
  $('#pauseOverlay').classList.add('hidden');
  $('#banner').className = '';
  $('#fxLayer').innerHTML = '';
  $('#toast').classList.remove('show');
  $('#status').classList.remove('notice');
  updatePowers(); updateHUD(true); updateFx();
  show('game');
  fitBoard();
  runCountdown();
}

function runCountdown() {
  G.countdown = true;
  const ov = $('#countdown'), num = $('#countNum');
  ov.classList.remove('hidden');
  const steps = ['3', '2', '1', 'GO!'];
  steps.forEach((s, i) => later(() => {
    num.textContent = s;
    num.style.animation = 'none'; void num.offsetWidth; num.style.animation = '';
    i < 3 ? Sound.count() : Sound.go();
  }, i * 650));
  later(() => {
    ov.classList.add('hidden');
    G.countdown = false;
    G.running = true;
    G.last = performance.now();
    G.raf = requestAnimationFrame(loop);
  }, steps.length * 650);
}

function stopGame() {
  G.running = false;
  G.countdown = false;
  cancelAnimationFrame(G.raf);
  clearTimers();
  G.holes.forEach(h => { h.m = null; h.mon.className = 'mon'; h.mon.innerHTML = ''; });
  $('#countdown').classList.add('hidden');
}

/* =========================================================
   GAME LOOP
   ========================================================= */
function loop(t) {
  if (!G.running) return;
  const dt = Math.min(.05, (t - G.last) / 1000);
  G.last = t;
  if (!G.paused) update(dt);
  if (G.running) G.raf = requestAnimationFrame(loop);
}

function update(dt) {
  G.clock += dt;

  // efek power-up
  for (const k in G.fx) {
    if (G.fx[k] > 0) {
      G.fx[k] -= dt;
      if (G.fx[k] <= 0) {
        G.fx[k] = 0;
        if (k === 'mag') renderAll();
        if (k === 'freeze') $('#board').classList.remove('frozen');
      }
    }
  }
  const frozen = G.fx.freeze > 0;

  if (!frozen) {
    G.time -= dt;
    // spawn
    G.spawnT -= dt;
    if (G.spawnT <= 0) {
      spawn();
      const iv = G.lvl.interval * (G.enraged ? .72 : 1);
      G.spawnT = iv * rand(.7, 1.3);
    }
    // monster aktif
    G.holes.forEach((h, i) => {
      const m = h.m;
      if (!m) return;
      m.age += dt;
      if (m.disguised && (m.age >= m.revealAt || G.fx.mag > 0)) {
        m.disguised = false;
        m.look = m.trueLook;
        Sound.poof();
        render(i);
      }
      if (m.wakeAt && m.role === 'neutral' && m.age >= m.wakeAt) {
        m.role = 'target';
        m.look = m.wakeLook;
        render(i);
        h.mon.classList.add('wake');
        Sound.wake();
      }
      if (m.age >= m.life) hide(i, false);
    });
  }

  // detik terakhir
  const sec = Math.ceil(G.time);
  if (sec !== G.lastSec) {
    G.lastSec = sec;
    if (sec <= 5 && sec > 0 && !frozen) Sound.tick();
  }

  updateHUD();
  updateFx();

  if (G.time <= 0) { G.time = 0; endLevel('time'); }
}

/* ---------- Spawn ---------- */
function freeHoles() {
  return G.holes.map((h, i) => (!h.m && G.clock >= h.cool) ? i : -1).filter(i => i >= 0);
}

function spawn() {
  const L = G.lvl;
  const free = freeHoles();
  if (!free.length) return;
  if (Math.random() < L.power) {
    place(pick(free), { type: 'power', role: 'power', kind: weighted({ mag: 30, freeze: 25, double: 25, shield: 20 }), life: 1.7 });
    return;
  }
  let kind = weighted(L.pool);
  if (kind === 'twin') {
    if (free.length < 2) kind = 'red';
    else {
      const a = takeRandom(free), b = takeRandom(free);
      place(a, makeTwin(true));
      place(b, makeTwin(false));
      return;
    }
  }
  place(pick(free), makeMonster(kind));
}

function makeTwin(real) {
  const life = G.lvl.life + .45;
  return { type: 'twin', role: real ? 'target' : 'protect', look: { ...TWIN_LOOK, horns: real }, life, pts: 12, twin: true };
}

function makeMonster(kind) {
  const L = G.lvl, tl = L.targetLook;
  const life = L.life * (G.enraged ? .8 : 1);
  switch (kind) {
    case 'red':    return { type: 'red', role: 'target', look: { ...tl }, life, pts: 10 };
    case 'blue':   return { type: 'blue', role: 'protect', look: { ...LOOK.blue }, life: life * 1.1 };
    case 'slime':  return { type: 'slime', role: 'neutral', look: { ...LOOK.slime }, life: life * 1.1 };
    case 'gold':   return { type: 'gold', role: 'gold', look: { ...LOOK.gold }, life: Math.max(.7, life * .7), pts: 25 };
    case 'speed':  return { type: 'speed', role: 'target', look: { ...tl, bolt: true }, life: .62, pts: 15 };
    case 'sleepy': return { type: 'sleepy', role: 'neutral', look: { ...tl, mood: 'sleep' }, wakeLook: { ...tl }, wakeAt: 1.0, life: life + 1.1, pts: 12 };
    case 'mimic': {
      const looksBad = Math.random() < .5; // tampak seperti pelaku, padahal Blue Ghost
      return looksBad
        ? { type: 'mimic', role: 'protect', look: { ...tl }, trueLook: { ...LOOK.blue }, disguised: true, revealAt: .75, life: life + .9 }
        : { type: 'mimic', role: 'target', look: { ...LOOK.blue }, trueLook: { ...tl }, disguised: true, revealAt: .75, life: life + .9, pts: 15 };
    }
    case 'eye':  return { type: 'eye', role: 'boss', look: { part: 'eye' }, life, pts: 15 };
    case 'horn': return { type: 'horn', role: 'poison', look: { part: 'horn' }, life: life * 1.15 };
  }
  return { type: 'red', role: 'target', look: { ...tl }, life, pts: 10 };
}

function place(i, m) {
  const h = G.holes[i];
  m.age = 0;
  h.m = m;
  h.mon.className = 'mon';
  render(i);
  void h.mon.offsetWidth;
  h.mon.classList.add('up');
  if (m.type !== 'power') markSeen(m.type === 'eye' || m.type === 'horn' ? 'boss' : m.type);
}

function render(i) {
  const h = G.holes[i], m = h.m;
  if (!m) return;
  let html = m.type === 'power' ? `<div class="pwr">${POWER[m.kind].icon}</div>` : monsterSVG(m.look);
  if (m.disguised) html += '<span class="badge q">?</span>';
  if (m.twin) html += '<span class="ribbon">TWIN</span>';
  if (m.type === 'sleepy' && m.role === 'neutral') html += '<span class="zzz">z<span>z</span><span>Z</span></span>';
  if (G.fx.mag > 0 && m.type !== 'power') {
    const r = m.role;
    const [cls, ic] = (r === 'target' || r === 'gold' || r === 'boss') ? ['good', '✔'] :
      (r === 'protect' || r === 'poison') ? ['bad', '✖'] : ['meh', m.type === 'sleepy' ? '⏳' : '–'];
    html += `<span class="badge scan ${cls}">${ic}</span>`;
  }
  h.mon.innerHTML = html;
  h.mon.classList.toggle('mimic', !!m.disguised);
}
function renderAll() { G.holes.forEach((h, i) => render(i)); }

function hide(i, hit) {
  const h = G.holes[i];
  h.m = null;
  h.cool = G.clock + (hit ? .45 : .3);
  if (hit) {
    h.mon.classList.add('hit');
    later(() => h.mon.classList.remove('up'), 170);
  } else {
    h.mon.classList.remove('up');
  }
}

/* =========================================================
   INPUT & SCORING
   ========================================================= */
function fxPos(e) {
  const r = $('#boardWrap').getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function holeCenter(i) {
  const r = $('#boardWrap').getBoundingClientRect(), hr = G.holes[i].el.getBoundingClientRect();
  return { x: hr.left - r.left + hr.width / 2, y: hr.top - r.top + hr.height * .4 };
}

function onHoleDown(i, e) {
  e.preventDefault();
  if (!G.running || G.paused || G.countdown) return;
  swing();
  const h = G.holes[i], m = h.m;
  if (!m || m.done) { Sound.whiff(); return; }
  m.done = true;
  resolveHit(i, m, e.pointerType === 'mouse' ? fxPos(e) : holeCenter(i));
}

function resolveHit(i, m, pos) {
  const mult = G.fx.double > 0 ? 2 : 1;
  switch (m.role) {
    case 'target':
    case 'gold':
    case 'boss': {
      const pts = (m.pts || 10) * mult;
      addScore(pts);
      G.correct++;
      G.combo++;
      G.bestCombo = Math.max(G.bestCombo, G.combo);
      floatText(pos, '+' + pts, m.role === 'gold' ? 'gold' : 'good');
      burst(pos, m.role === 'gold' ? '#ffd23f' : m.role === 'boss' ? '#ff2e4d' : '#ff4d6d', m.role === 'gold' ? 18 : 10);
      if (m.role === 'gold') Sound.gold(); else if (m.role === 'boss') Sound.boss(); else Sound.hit();
      if (m.type === 'mimic') floatText({ x: pos.x, y: pos.y + 30 }, 'Mimic ketahuan!', 'small good');
      markCaught(m.type === 'eye' ? 'boss' : m.type);
      hide(i, true);
      comboCheck();
      if (m.role === 'boss') {
        G.bossHP--;
        updateBoss(true);
        if (G.bossHP <= 0) { endLevel('boss'); return; }
        if (!G.enraged && G.bossHP <= G.lvl.bossHP / 2) {
          G.enraged = true;
          $('#bossRage').textContent = '😡 MURKA!';
          bannerText('BOSS MURKA!', 'Dia makin cepat!', true);
          Sound.rage();
        }
      }
      break;
    }
    case 'protect':
    case 'poison':
      mistake(i, m, pos, m.role === 'poison' ? 8 : 5);
      break;
    case 'neutral':
      addScore(-2);
      G.neutralHits++;
      breakCombo();
      floatText(pos, '-2', 'meh');
      floatText({ x: pos.x, y: pos.y + 28 }, m.type === 'sleepy' ? 'Masih tidur!' : 'Cuma slime...', 'small meh');
      Sound.meh();
      hide(i, true);
      break;
    case 'power':
      G.inv[m.kind]++;
      floatText(pos, POWER[m.kind].icon + ' ' + POWER[m.kind].name, 'power small');
      burst(pos, '#8fd8ff', 12);
      Sound.power();
      hide(i, true);
      updatePowers();
      break;
  }
}

const WRONG_MSG = {
  blue: 'Itu monster baik!', mimic: 'Ketipu Mimic!',
  twin: 'Twin tanpa tanduk!', horn: 'Tanduk beracun!'
};

function mistake(i, m, pos, pen) {
  if (G.shield > 0) {
    G.shield = 0;
    floatText(pos, '🛡️ Terlindungi!', 'power');
    Sound.shield();
    hide(i, true);
    updatePowers();
    updateFx();
    return;
  }
  addScore(-pen);
  G.mistakes++;
  G.wrongHits++;
  breakCombo();
  floatText(pos, '-' + pen, 'bad');
  floatText({ x: pos.x, y: pos.y + 30 }, WRONG_MSG[m.type] || 'Salah target!', 'small bad');
  Sound.wrong();
  shake();
  hide(i, true);
  updateHUD(true);
  if (G.mistakes >= MAX_MISTAKES) endLevel('mistakes');
}

function comboCheck() {
  const c = G.combo;
  let bonus = COMBO_BONUS[c] || 0;
  if (!bonus && c > 10 && c % 10 === 0) bonus = 50;
  if (bonus) {
    addScore(bonus);
    bannerText(`COMBO x${c}!`, `+${bonus} bonus`);
    Sound.combo(c);
  }
}
function breakCombo() {
  if (G.combo >= 3) floatText({ x: $('#boardWrap').clientWidth / 2, y: 30 }, 'Combo putus!', 'small bad');
  G.combo = 0;
}
function addScore(n) { G.score = Math.max(0, G.score + n); bump('#hudScore'); }

/* ---------- Power-up ---------- */
function usePower(k) {
  if (!G.running || G.paused || G.countdown) return;
  if (G.inv[k] <= 0) { Sound.whiff(); return; }
  if (k === 'shield') {
    if (G.shield) { toast('🛡️ Shield masih aktif'); return; }
    G.shield = 1;
    Sound.shield();
  } else {
    G.fx[k] = POWER[k].dur;
    if (k === 'mag') { Sound.power(); renderAll(); }
    if (k === 'freeze') { Sound.freeze(); $('#board').classList.add('frozen'); }
    if (k === 'double') Sound.gold();
  }
  G.inv[k]--;
  bannerText(POWER[k].icon + ' ' + POWER[k].name);
  updatePowers();
  updateFx();
}

/* =========================================================
   HUD & FX
   ========================================================= */
let hudCache = {};
function setText(sel, v) { if (hudCache[sel] !== v) { hudCache[sel] = v; $(sel).textContent = v; } }

function updateHUD(force) {
  if (force) hudCache = {};
  setText('#hudScore', G.score);
  setText('#hudTime', Math.max(0, Math.ceil(G.time)));
  setText('#hudCombo', G.combo ? 'x' + G.combo : '0');
  $('#hudTimeBar').style.width = (Math.max(0, G.time) / G.lvl.time * 100) + '%';
  const tb = $('#boxTime');
  tb.classList.toggle('low', G.time <= 5 && G.fx.freeze <= 0);
  tb.classList.toggle('frozen', G.fx.freeze > 0);
  $('#boxScore').classList.toggle('double', G.fx.double > 0);
  $('#boxCombo').classList.toggle('combo-hot', G.combo >= 3);
  if (force || hudCache.miss !== G.mistakes) {
    hudCache.miss = G.mistakes;
    let p = '';
    for (let i = 0; i < MAX_MISTAKES; i++) p += `<i class="${i < G.mistakes ? 'on' : ''}"></i>`;
    $('#hudMiss').innerHTML = p;
  }
}

function updateFx() {
  const chips = [];
  if (G.fx.mag > 0) chips.push(`🔍 ${G.fx.mag.toFixed(1)}s`);
  if (G.fx.freeze > 0) chips.push(`❄️ ${G.fx.freeze.toFixed(1)}s`);
  if (G.fx.double > 0) chips.push(`✨ x2 ${G.fx.double.toFixed(1)}s`);
  if (G.shield > 0) chips.push('🛡️ Shield aktif');
  const html = chips.map(c => `<span class="fx-chip">${c}</span>`).join('');
  if (hudCache.fx !== html) { hudCache.fx = html; $('#effects').innerHTML = html; }
}

function updatePowers() {
  document.querySelectorAll('.pw-btn').forEach(b => {
    const k = b.dataset.pw, n = G.inv[k];
    b.querySelector('.cnt').textContent = n;
    b.classList.toggle('empty', n <= 0);
    b.classList.toggle('active', k === 'shield' ? G.shield > 0 : G.fx[k] > 0);
  });
}

function updateBoss(hit) {
  $('#bossHp').style.width = (G.bossHP / G.lvl.bossHP * 100) + '%';
  if (hit) {
    const b = $('#bossBar');
    b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
  }
}

function bump(sel) {
  const el = $(sel);
  el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
}

function floatText(pos, text, cls) {
  const d = document.createElement('div');
  d.className = 'float ' + cls;
  d.textContent = text;
  const wrap = $('#boardWrap');
  d.style.top = Math.max(16, Math.min(wrap.clientHeight - 16, pos.y)) + 'px';
  d.style.left = pos.x + 'px';
  $('#fxLayer').appendChild(d);
  // geser agar teks tidak keluar dari tepi kiri/kanan layar
  const half = d.offsetWidth / 2 + 6, w = wrap.clientWidth;
  d.style.left = (half * 2 >= w ? w / 2 : Math.max(half, Math.min(w - half, pos.x))) + 'px';
  setTimeout(() => d.remove(), 950);
}

function burst(pos, color, n = 10) {
  const layer = $('#fxLayer');
  for (let k = 0; k < n; k++) {
    const p = document.createElement('div');
    p.className = 'pt';
    const a = Math.random() * Math.PI * 2, dist = rand(30, 70);
    p.style.left = pos.x + 'px';
    p.style.top = pos.y + 'px';
    p.style.background = Math.random() < .3 ? '#fff' : color;
    p.style.setProperty('--dx', Math.cos(a) * dist + 'px');
    p.style.setProperty('--dy', Math.sin(a) * dist + 'px');
    layer.appendChild(p);
    setTimeout(() => p.remove(), 650);
  }
}

function bannerText(main, sub = '', bad = false, stay = false) {
  const b = $('#banner');
  b.innerHTML = main + (sub ? `<small>${sub}</small>` : '');
  b.className = '';
  void b.offsetWidth;
  b.className = (stay ? 'stay' : 'show') + (bad ? ' bad' : '');
}

function shake() {
  const s = $('#screen-game'), b = $('#board');
  s.classList.remove('shake'); b.classList.remove('danger');
  void s.offsetWidth;
  s.classList.add('shake'); b.classList.add('danger');
  setTimeout(() => { s.classList.remove('shake'); b.classList.remove('danger'); }, 360);
}

let toastT;
function toast(msg) {
  // Toast tampil di baris status (di atas tombol power-up), menggantikan
  // chip efek sementara, jadi tidak pernah menutupi elemen lain.
  const t = $('#toast'), row = $('#status');
  t.textContent = msg;
  t.classList.add('show');
  row.classList.add('notice');
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.classList.remove('show'); row.classList.remove('notice'); }, 1800);
}

/* ---------- Koleksi ---------- */
function markSeen(t) {
  if (!INFO[t] || t === 'eye' || t === 'horn') return;
  if (!save.seen[t]) {
    save.seen[t] = 1;
    persist();
    toast('📖 Monster baru tercatat: ' + INFO[t].name);
  }
}
function markCaught(t) {
  if (!INFO[t]) return;
  save.caught[t] = (save.caught[t] || 0) + 1;
}

/* =========================================================
   END LEVEL & RESULT
   ========================================================= */
function endLevel(reason) {
  if (!G.running) return;
  G.running = false;
  cancelAnimationFrame(G.raf);
  document.body.classList.remove('playing');
  G.holes.forEach((h, i) => { if (h.m) hide(i, false); });

  const L = G.lvl;
  const pass = L.boss ? reason === 'boss' : (reason === 'time' && G.score >= L.goal);
  if (L.boss && pass) {
    G.timeBonus = Math.round(G.time) * 5;
    G.score += G.timeBonus;
  }

  let stars = 0;
  if (pass) {
    if (L.boss) stars = 1 + (G.mistakes <= 2 ? 1 : 0) + (G.time >= 10 ? 1 : 0);
    else {
      const [s2, s3] = L.stars || [L.goal * 1.6, L.goal * 2.2];
      stars = G.score >= s3 ? 3 : G.score >= s2 ? 2 : 1;
    }
    runTotal += G.score;
    save.unlocked = Math.min(LEVELS.length, Math.max(save.unlocked, L.id + 1));
    save.best[L.id] = Math.max(save.best[L.id] || 0, G.score);
  }
  save.high = Math.max(save.high, runTotal);
  persist();

  const msg = reason === 'boss' ? ['BOSS KALAH!', 'Dr. Mastermind tertangkap!'] :
    reason === 'mistakes' ? ['KASUS GAGAL', 'Terlalu banyak salah tangkap'] :
    ['WAKTU HABIS!', pass ? 'Kasus terpecahkan' : 'Skor belum cukup'];
  bannerText(msg[0], msg[1], !pass, true);
  pass ? Sound.win() : Sound.lose();

  later(() => showResult(pass, reason, stars), 1500);
}

function showResult(pass, reason, stars) {
  const L = G.lvl;
  const hits = G.correct + G.wrongHits + G.neutralHits;
  const acc = hits ? Math.round(G.correct / hits * 100) + '%' : '—';
  $('#resCase').textContent = L.code + ' · ' + L.name;
  $('#resTitle').textContent = pass ? (L.boss ? '🏆 KASUS DITUTUP!' : '✅ CASE CLOSED!') : '❌ CASE FAILED';
  $('#resSub').textContent = pass
    ? (L.boss ? 'Dr. Mastermind berhasil ditangkap. Lab aman kembali!' : 'Kerja bagus, Detektif! Kasus berikutnya terbuka.')
    : reason === 'mistakes' ? `Kamu salah tangkap ${MAX_MISTAKES} kali. Baca petunjuk lebih teliti!`
    : L.boss ? 'Waktu habis sebelum boss kalah. Coba lagi!'
    : `Butuh skor minimal ${L.goal}. Sedikit lagi!`;
  $('#resStars').innerHTML = [0, 1, 2].map(k => `<span class="${k < stars ? '' : 'off'}">⭐</span>`).join('');
  $('#resScore').textContent = G.score;
  $('#resStats').innerHTML = `
    <div class="stat"><small>Tangkapan benar</small><b class="good">${G.correct}</b></div>
    <div class="stat"><small>Salah tangkap</small><b class="bad">${G.wrongHits}</b></div>
    <div class="stat"><small>Combo terbaik</small><b class="gold">x${G.bestCombo}</b></div>
    <div class="stat"><small>Akurasi</small><b>${acc}</b></div>
    ${G.timeBonus ? `<div class="stat full"><small>Bonus sisa waktu</small><b class="gold">+${G.timeBonus}</b></div>` : ''}
    <div class="stat full"><small>Total skor investigasi</small><b class="gold">${runTotal}</b></div>`;

  const btns = [];
  if (pass && !L.boss) btns.push(`<button class="btn primary" id="rNext">➡ Kasus Berikutnya</button>`);
  if (pass && L.boss) btns.push(`<button class="btn primary" id="rFinal">🕵️ Lihat Laporan Akhir</button>`);
  btns.push(`<button class="btn ${pass ? '' : 'primary'}" id="rRetry">🔄 Ulangi Kasus</button>`);
  if (!pass && runTotal > 0) btns.push(`<button class="btn" id="rFinal">🕵️ Akhiri & Lihat Rank</button>`);
  btns.push(`<button class="btn" id="rMenu">🏠 Menu Utama</button>`);
  $('#resButtons').innerHTML = btns.join('');

  const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
  on('rNext', () => openBrief(G.lvIndex + 1, 'menu'));
  on('rRetry', () => startLevel(G.lvIndex));
  on('rFinal', showFinal);
  on('rMenu', renderMenu);
  show('result');
}

function showFinal() {
  const r = rankOf(runTotal);
  $('#finalBadge').textContent = r.icon;
  $('#finalRank').textContent = r.name;
  $('#finalScore').textContent = runTotal;
  $('#finalHigh').textContent = '🏆 High score: ' + save.high;
  $('#finalRanks').innerHTML = RANKS.map((k, i) => {
    const max = RANKS[i + 1] ? RANKS[i + 1].min - 1 : null;
    return `<div class="${k === r ? 'me' : ''}">${k.icon} ${k.name}<br>${k.min}${max !== null ? '–' + max : '+'}</div>`;
  }).join('');
  const found = ENCY.filter(t => save.seen[t]).length;
  $('#finalColl').textContent = `📖 Koleksi monster: ${found}/${ENCY.length}`;
  show('final');
}

/* =========================================================
   PAUSE, HAMMER, KEYBOARD
   ========================================================= */
function setPause(p) {
  if (!G.running) return;
  G.paused = p;
  $('#pauseOverlay').classList.toggle('hidden', !p);
  document.body.classList.toggle('playing', !p);
  if (!p) G.last = performance.now();
}

const hammer = $('#hammer');
window.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  hammer.classList.add('moved');
  hammer.style.left = e.clientX + 'px';
  hammer.style.top = e.clientY + 'px';
});
function swing() {
  hammer.classList.add('swing');
  setTimeout(() => hammer.classList.remove('swing'), 110);
}

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (G.running && !G.countdown) {
    if (k === 'p' || k === 'escape') { setPause(!G.paused); return; }
    const pw = Object.keys(POWER).find(p => POWER[p].key === k);
    if (pw) usePower(pw);
  }
});

document.addEventListener('visibilitychange', () => { if (document.hidden && G.running && !G.paused) setPause(true); });

/* =========================================================
   BUTTONS
   ========================================================= */
$('#btnPlay').onclick = () => { Sound.init(); runTotal = 0; openBrief(0, 'menu'); };
$('#btnLevels').onclick = renderLevels;
$('#btnEncy').onclick = () => { backTarget = 'menu'; renderEncy(); };
$('#btnHow').onclick = () => { backTarget = 'menu'; show('how'); };
$('#btnMute').onclick = () => { save.muted = !save.muted; persist(); renderMenu(); };
$('#btnStart').onclick = () => startLevel(G.lvIndex);
$('#btnPause').onclick = () => setPause(true);
$('#btnResume').onclick = () => setPause(false);
$('#btnRestart').onclick = () => startLevel(G.lvIndex);
$('#btnQuit').onclick = () => { stopGame(); renderMenu(); };
$('#btnAgain').onclick = () => { runTotal = 0; openBrief(0, 'menu'); };
$('#btnFinalEncy').onclick = () => { backTarget = 'final'; renderEncy(); };
$('#btnFinalMenu').onclick = renderMenu;
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => {
  if (backTarget === 'levels') renderLevels();
  else if (backTarget === 'final') show('final');
  else renderMenu();
});

buildPowers();
renderMenu();
