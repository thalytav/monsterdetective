'use strict';
/* =========================================================
   Whack-a-Mole: Monster Detective
   HTML + CSS + JavaScript murni (tanpa library)
   ========================================================= */

const $ = (s, r = document) => r.querySelector(s);

/* ---------- Save data (LocalStorage) ---------- */
const SAVE_KEY = 'monsterDetective_v1';
function loadSave() {
  const def = { high: 0, bestWave: 0, plays: 0, bossDefeated: 0, bestCombo: 0, seen: {}, caught: {}, achTier: {}, muted: false, tutDone: false };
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

/* ---------- BGM (Web Audio procedural loop) ---------- */
const BGM = {
  timer: null, step: 0,
  mel: [262, 0, 311, 330, 392, 0, 330, 294, 262, 0, 311, 349, 392, 440, 392, 330],
  bass: [131, 131, 156, 156, 196, 196, 165, 147, 131, 131, 156, 175, 196, 196, 165, 147],
  start() {
    if (this.timer || save.muted) return;
    Sound.init();
    this.timer = setInterval(() => {
      if (save.muted || !Sound.ctx || !G.running || G.paused || G.pickingPerk) return;
      const i = this.step++ % this.mel.length;
      if (this.mel[i]) Sound.tone(this.mel[i], .16, 'triangle', .018);
      if (this.bass[i] && i % 2 === 0) Sound.tone(this.bass[i], .22, 'sine', .025);
    }, 280);
  },
  stop() { clearInterval(this.timer); this.timer = null; }
};

/* =========================================================
   MONSTER ART (SVG dibuat dari kode)
   ========================================================= */
const COL = { red: '#ff4d6d', blue: '#62c9ff', green: '#86e36b', gold: '#ffcc33', orange: '#ff9f43' };

function monsterSVG(o) {
  if (o.part === 'eye') return bossEyeSVG();
  if (o.part === 'horn') return bossHornSVG();
  if (o.part === 'silhouette') return silhouetteSVG();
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
    <circle cx="52" cy="86" r="10" fill="#f3e9ff" stroke="#2a0d4a" stroke-width="2.5"/>
    <circle cx="48.5" cy="85" r="2.2" fill="#2a0d4a"/><circle cx="55.5" cy="85" r="2.2" fill="#2a0d4a"/>
    <path d="M48 92h8" stroke="#2a0d4a" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}
function silhouetteSVG() {
  return `<svg viewBox="0 -8 120 126" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 116 L16 64 Q16 18 60 18 Q104 18 104 64 L104 116Z" fill="#3a3e52" stroke="#1b1d29" stroke-width="4" stroke-linejoin="round"/>
    <ellipse cx="42" cy="40" rx="10" ry="5" fill="#fff" opacity=".16"/>
  </svg>`;
}

/* ---------- Data monster ---------- */
const LOOK = {
  red: { color: 'red', shape: 'blob', eyes: 2, mood: 'evil' },
  blue: { color: 'blue', shape: 'ghost', eyes: 2, mood: 'happy' },
  slime: { color: 'green', shape: 'slime', eyes: 1, mood: 'meh' },
  gold: { color: 'gold', shape: 'blob', eyes: 2, mood: 'happy', crown: true }
};

const INFO = {
  red: { name: 'Red Rascal', act: 'TANGKAP', cls: 'good', desc: 'Monster merah bertanduk, pembuat onar yang kabur dari lab.', abil: '+10 poin tiap tangkapan.' },
  blue: { name: 'Blue Ghost', act: 'JANGAN PUKUL', cls: 'bad', desc: 'Hantu baik penjaga lab yang ikut membantu mencari monster.', abil: 'Salah pukul: -1 Nyawa, combo hangus.' },
  slime: { name: 'Green Slime', act: 'ABAIKAN', cls: 'meh', desc: 'Lendir netral yang cuma numpang lewat.', abil: 'Dipukul: -2 poin, combo hangus.' },
  gold: { name: 'Golden Goblin', act: 'BONUS +25', cls: 'gold', desc: 'Monster langka bermahkota. Munculnya sebentar sekali!', abil: '+25 poin.' },
  speed: { name: 'Speedy Zap', act: 'CEPAT!', cls: 'good', desc: 'Monster kilat yang cuma muncul sekejap.', abil: '+15 poin, butuh refleks.' },
  sleepy: { name: 'Sleepy Snore', act: 'TUNGGU BANGUN', cls: 'meh', desc: 'Pura-pura tidur, lalu bangun jadi jahat.', abil: 'Pukul setelah bangun: +12 poin.' },
  mimic: { name: 'Mimic', act: 'TUNGGU "?"', cls: 'meh', desc: 'Penyamar ulung. Tubuhnya bergoyang dan ada tanda "?". Tunggu wujud aslinya.', abil: 'Kalau aslinya pelaku: +15 poin.' },
  twin: { name: 'Twin Trouble', act: 'CARI TANDUK', cls: 'good', desc: 'Monster oranye yang muncul berdua. Hanya yang bertanduk pelakunya.', abil: '+12 poin untuk yang benar.' },
  eye: { name: 'Mata Merah', act: 'PUKUL!', cls: 'good', desc: 'Titik lemah Dr. Mastermind.', abil: '+15 poin, HP boss -1.' },
  horn: { name: 'Tanduk Beracun', act: 'HINDARI', cls: 'bad', desc: 'Tanduk Dr. Mastermind yang beracun.', abil: 'Dipukul: -1 Nyawa, combo hangus.' },
  boss: { name: 'Dr. Mastermind', act: 'BOSS', cls: 'bad', desc: 'Monster raksasa, dalang semua kekacauan di lab.', abil: 'Kalahkan dengan memukul matanya.' }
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
    case 'mimic': return { part: 'silhouette' };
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

/* ---------- Power-up (otomatis aktif saat dipukul) ---------- */
const POWER = {
  freeze: { name: 'Slow-Mo', dur: 5 },
  double: { name: 'Double Score', dur: 6 },
  shield: { name: 'Shield', dur: 0 },
  heal: { name: 'Obat Lab', dur: 0 }
};

function powerSVG(k) {
  if (k === 'freeze') return `<svg viewBox="0 0 36 36"><path d="M18 4v28M6 11l24 14M30 11L6 25" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/><circle cx="18" cy="18" r="4" fill="#62c9ff" stroke="#fff" stroke-width="2"/></svg>`;
  if (k === 'double') return `<svg viewBox="0 0 36 36"><path d="M8 12l10 12M18 12L8 24" stroke="#ffd23f" stroke-width="4" stroke-linecap="round"/><path d="M21 13c2-2 6-2 6 1.5 0 3.5-6 6-6 9.5h7" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  if (k === 'shield') return `<svg viewBox="0 0 36 36"><path d="M18 4l11 4v9c0 8-4.5 13-11 16C11.5 30 7 25 7 17V8z" fill="#62c9ff" stroke="#0c2847" stroke-width="2.5" stroke-linejoin="round"/><path d="M18 8l7 2.5V17c0 5.5-2.8 9.2-7 11.5z" fill="#b8ecff" opacity=".65"/></svg>`;
  return `<svg viewBox="0 0 36 36"><path d="M18 31s-11-7.2-11-15.2A6.5 6.5 0 0 1 18 11a6.5 6.5 0 0 1 11 4.8C29 23.8 18 31 18 31z" fill="#ff4d6d" stroke="#4a0918" stroke-width="2.4" stroke-linejoin="round"/></svg>`;
}
const HEART_SVG = `<svg viewBox="0 0 24 24"><path d="M12 21s-8.5-5.5-8.5-11.5A5 5 0 0 1 12 6.2a5 5 0 0 1 8.5 3.3C20.5 15.5 12 21 12 21z" fill="#ff4d6d" stroke="#4a0918" stroke-width="2" stroke-linejoin="round"/></svg>`;
const CRACKED_HEART_SVG = `<svg viewBox="0 0 28 28"><path d="M14 24.5s-10-6.5-10-13.5A5.8 5.8 0 0 1 14 7.2a5.8 5.8 0 0 1 10 3.8c0 7-10 13.5-10 13.5z" fill="#ff4d6d" stroke="#4a0918" stroke-width="2.2" stroke-linejoin="round"/><path d="M14 7.5l-2.2 4.3 3.2 2.4-2.6 4.6 1.8 4.7" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* =========================================================
   CONTINUOUS ARCADE WAVES
   ========================================================= */
const MAX_LIVES = 5;
const COMBO_BONUS = { 3: 10, 5: 25, 10: 50 };
const RANKS = [
  { min: 0, name: 'Rookie' },
  { min: 500, name: 'Junior Detective' },
  { min: 1200, name: 'Senior Detective' },
  { min: 2200, name: 'Master Detective' }
];
const rankOf = s => RANKS.slice().reverse().find(r => s >= r.min);

function getWaveConfig(wave) {
  const tl = HORNED;
  if (wave === 1) {
    return {
      wave, holes: 4, cols: 2, time: 20, interval: 1.05, life: 1.70, power: 0.05,
      pool: { red: 68, blue: 32 }, targetLook: tl,
      chips: [['red', 'TANGKAP', 'good'], ['blue', 'JANGAN PUKUL', 'bad']],
      tipTitle: 'Dasar Patroli', tipSub: 'Kenali target pertamamu sebelum mulai:',
      tips: [
        { type: 'red', cls: 'good', badge: 'PUKUL', desc: 'Monster jahat bertanduk. Pukul untuk +10 poin!' },
        { type: 'blue', cls: 'bad', badge: 'JANGAN PUKUL', desc: 'Hantu penjaga baik. Salah pukul = -1 Nyawa!' }
      ]
    };
  }
  if (wave === 2) {
    return {
      wave, holes: 4, cols: 2, time: 22, interval: 0.98, life: 1.60, power: 0.06,
      pool: { red: 54, blue: 28, slime: 18 }, targetLook: tl,
      chips: [['red', 'TANGKAP', 'good'], ['blue', 'JANGAN PUKUL', 'bad'], ['slime', 'ABAIKAN', 'meh']],
      tipTitle: 'Monster Baru: Green Slime', tipSub: 'Papan masih 2×2. Tambah 1 monster baru:',
      tips: [
        { type: 'slime', cls: 'meh', badge: 'ABAIKAN', desc: 'Lendir netral. Biarkan lewat (dipukul = -2 poin & combo putus).' }
      ]
    };
  }
  if (wave === 3) {
    return {
      wave, holes: 6, cols: 3, time: 25, interval: 0.92, life: 1.50, power: 0.07,
      pool: { red: 42, blue: 22, slime: 12, speed: 15, gold: 9 }, targetLook: tl,
      chips: [['red', 'TANGKAP', 'good'], ['speed', 'CEPAT!', 'good'], ['gold', 'BONUS +25', 'gold'], ['blue', 'JANGAN PUKUL', 'bad']],
      tipTitle: 'Papan Melebar Jadi 3×2!', tipSub: 'Ada 2 monster baru yang bisa kamu pukul:',
      tips: [
        { type: 'speed', cls: 'good', badge: 'PUKUL CEPAT', desc: 'Muncul sebentar sekali. Pukul cepat untuk +15 poin!' },
        { type: 'gold', cls: 'good', badge: 'BONUS +25', desc: 'Monster langka bermahkota. Beri +25 poin!' }
      ]
    };
  }
  if (wave === 4) {
    return {
      wave, holes: 6, cols: 3, time: 26, interval: 0.90, life: 1.46, power: 0.08,
      pool: { red: 36, blue: 22, slime: 12, speed: 12, gold: 6, sleepy: 12 }, targetLook: tl,
      chips: [['red', 'TANGKAP', 'good'], ['sleepy', 'TUNGGU BANGUN', 'meh'], ['blue', 'JANGAN PUKUL', 'bad'], ['slime', 'ABAIKAN', 'meh']],
      tipTitle: 'Monster Baru: Sleepy Snore', tipSub: 'Papan tetap 3×2. Perhatikan matanya:',
      tips: [
        { type: 'sleepy', cls: 'meh', badge: 'TUNGGU BANGUN', desc: 'Jangan dipukul saat masih tidur! Tunggu sampai bangun jadi merah.' }
      ]
    };
  }
  if (wave === 5) {
    return {
      wave, holes: 9, cols: 3, time: 28, interval: 0.85, life: 1.38, power: 0.08,
      pool: { red: 30, blue: 20, slime: 10, speed: 10, gold: 5, sleepy: 9, mimic: 16 }, targetLook: tl,
      chips: [['red', 'TANGKAP', 'good'], ['mimic', 'TUNGGU "?"', 'meh'], ['blue', 'JANGAN PUKUL', 'bad'], ['slime', 'ABAIKAN', 'meh']],
      tipTitle: 'Papan Penuh 3×3 + Penyamar!', tipSub: 'Hati-hati dengan Mimic yang bergoyang:',
      tips: [
        { type: 'mimic', cls: 'meh', badge: 'TUNGGU "?" HILANG', desc: 'Bisa menyamar jadi Red atau Blue! Tunggu tanda "?" hilang untuk lihat wujud aslinya.' }
      ]
    };
  }
  if (wave === 6) {
    return {
      wave, holes: 9, cols: 3, time: 30, interval: 0.82, life: 1.32, power: 0.09,
      pool: { red: 26, blue: 20, slime: 8, speed: 9, gold: 4, sleepy: 8, mimic: 12, twin: 13 }, targetLook: tl,
      chips: [['red', 'TANGKAP', 'good'], ['twin', 'CARI TANDUK', 'good'], ['mimic', 'TUNGGU "?"', 'meh'], ['blue', 'JANGAN PUKUL', 'bad']],
      clue: 'Twin asli = BERTANDUK',
      tipTitle: 'Monster Baru: Twin Trouble', tipSub: 'Muncul berdua dengan warna oranye:',
      tips: [
        { type: 'twin', cls: 'good', badge: 'YANG BERTANDUK', desc: 'Pukul HANYA kembar yang BERTANDUK! Yang polos tidak bersalah (-1 Nyawa).' }
      ]
    };
  }
  if (wave === 7 || (wave > 7 && (wave - 7) % 4 === 0)) {
    const bossLoop = wave === 7 ? 0 : Math.floor((wave - 7) / 4);
    const speed = Math.max(0.74, Math.pow(0.93, bossLoop));
    return {
      wave, holes: 9, cols: 3, time: 38, interval: 0.78 * speed, life: 1.40 * speed, power: 0.07,
      boss: true, bossHP: 12 + bossLoop * 3,
      pool: { eye: 64, horn: 26, blue: 10 }, targetLook: tl,
      chips: [['eye', 'PUKUL MATA', 'good'], ['horn', 'HINDARI', 'bad'], ['blue', 'JANGAN PUKUL', 'bad']],
      tipTitle: 'BOSS: Dr. Mastermind!', tipSub: 'Kalahkan sebelum waktu habis (+200 Skor & +1 Nyawa), atau gagal!',
      tips: [
        { type: 'eye', cls: 'good', badge: 'PUKUL MATA', desc: 'Pukul mata merahnya untuk mengurangi HP boss!' },
        { type: 'horn', cls: 'bad', badge: 'HINDARI', desc: 'Tanduk beracun! Dipukul = -1 Nyawa.' }
      ]
    };
  }

  // Wave 8+ (Endless Loop)
  const loop = Math.floor((wave - 8) / 4) + 1;
  const speed = Math.max(0.74, Math.pow(0.93, loop));
  return {
    wave, holes: 9, cols: 3, time: 30, interval: 0.82 * speed, life: 1.32 * speed, power: 0.09,
    pool: { red: 26, blue: 20, slime: 8, speed: 10, gold: 5, sleepy: 8, mimic: 12, twin: 11 }, targetLook: tl,
    chips: [['red', 'TANGKAP', 'good'], ['twin', 'CARI TANDUK', 'good'], ['mimic', 'TUNGGU "?"', 'meh'], ['blue', 'JANGAN PUKUL', 'bad']],
    clue: 'Twin asli = BERTANDUK',
    tipTitle: `Gelombang ${wave}!`, tipSub: 'Semua monster aktif dan kecepatan sedikit meningkat!',
    tips: [
      { type: 'red', cls: 'good', badge: 'TARGET', desc: 'Tangkap Red Rascal, Speedy, Gold, & Twin bertanduk.' },
      { type: 'blue', cls: 'bad', badge: 'HINDARI', desc: 'Hindari Blue Ghost, Twin polos, & tunggu Mimic/Sleepy.' }
    ]
  };
}

/* =========================================================
   STATE
   ========================================================= */
const G = {
  wave: 1, lvl: null,
  running: false, paused: false, countdown: false, pickingPerk: false, tutorial: false, tutStep: 0,
  score: 0, time: 0, combo: 0, bestCombo: 0, lives: MAX_LIVES,
  correct: 0, wrongHits: 0, neutralHits: 0, bossesDefeated: 0,
  waveCaught: 0, waveMissed: 0,
  holes: [], spawnT: 0, clock: 0,
  fx: { freeze: 0, double: 0 }, shield: 0,
  bossHP: 0, enraged: false, lastSec: -1, raf: 0, last: 0
};
let timers = [];
const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

/* =========================================================
   SCREENS
   ========================================================= */
const MUTE_SVG = muted => muted
  ? `<svg viewBox="0 0 24 24"><path d="M11 5L6 9H3v6h3l5 4V5z" fill="#ff9bab" stroke="#26121b" stroke-width="2" stroke-linejoin="round"/><path d="M16 9l5 6M21 9l-5 6" stroke="#ff9bab" stroke-width="2.5" stroke-linecap="round"/></svg>`
  : `<svg viewBox="0 0 24 24"><path d="M11 5L6 9H3v6h3l5 4V5z" fill="#fff" stroke="#14223b" stroke-width="2" stroke-linejoin="round"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="#ffd23f" stroke-width="2.3" stroke-linecap="round"/></svg>`;

let menuPeekT = null;
function stopMenuBg() { clearTimeout(menuPeekT); menuPeekT = null; }
function startMenuBg() {
  stopMenuBg();
  const wrap = $('#menuHoles');
  if (!wrap) return;
  if (!wrap.children.length) {
    wrap.innerHTML = Array.from({ length: 4 }, () =>
      `<div class="menu-hole"><div class="pit"></div><div class="mask"><div class="mon"></div></div></div>`
    ).join('');
  }
  const monsters = [HORNED, LOOK.blue, LOOK.gold, LOOK.slime];
  const mons = [...wrap.querySelectorAll('.mon')];
  const step = () => {
    if (!$('#screen-menu').classList.contains('active')) return;
    const avail = mons.filter(m => !m.classList.contains('up'));
    if (avail.length) {
      const m = pick(avail);
      m.innerHTML = monsterSVG(pick(monsters));
      m.classList.add('up');
      setTimeout(() => m.classList.remove('up'), rand(1000, 1700));
    }
    menuPeekT = setTimeout(step, rand(550, 1100));
  };
  step();
}

let backTarget = 'menu';
function initHowDemos() {
  if ($('#demoHit').innerHTML) return;
  $('#demoHit').innerHTML = monsterSVG(HORNED);
  $('#demoAvoid').innerHTML = monsterSVG(LOOK.blue);
  $('#demoSleepy').innerHTML = monsterSVG({ ...HORNED, mood: 'sleep' }) + '<span class="zzz">z<span>z</span><span>Z</span></span>';
  $('#demoMimic').innerHTML = silhouetteSVG() + '<span class="badge q">?</span>';
  $('#demoMimic').classList.add('wobble');
  $('#demoTwin').innerHTML = monsterSVG(TWIN_LOOK);
  $('#demoBoss').innerHTML = bossEyeSVG();
  $('#demoBoss').classList.add('bob');
  $('#ruleHeart').innerHTML = HEART_SVG;
  $('#ruleTarget').innerHTML = monsterSVG(HORNED);
  $('#ruleBoss').innerHTML = bossEyeSVG();
  $('#phFreeze').innerHTML = powerSVG('freeze');
  $('#phDouble').innerHTML = powerSVG('double');
  $('#phShield').innerHTML = powerSVG('shield');
  $('#phHeal').innerHTML = powerSVG('heal');
}

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $('#screen-' + id).classList.add('active');
  document.body.classList.toggle('playing', id === 'game');
  if (id === 'menu') startMenuBg(); else stopMenuBg();
  if (id === 'how') initHowDemos();
}

/* =========================================================
   ACHIEVEMENTS & TIERED BADGES (I - V)
   ========================================================= */
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
const TIER_PAL = [
  { bg: '#2c3a57', rim: '#161f33', inner: '#43557a' }, // 0: terkunci
  { bg: '#cd7f32', rim: '#5e340c', inner: '#f0ab67' }, // I: Bronze
  { bg: '#b8c4d4', rim: '#485466', inner: '#eef3fa' }, // II: Silver
  { bg: '#ffd23f', rim: '#7a4b00', inner: '#fff3a8' }, // III: Gold
  { bg: '#4dc9ff', rim: '#0b4f75', inner: '#b8ecff' }, // IV: Sapphire
  { bg: '#ff54b0', rim: '#690c42', inner: '#ffb8e0' }  // V: Mythic
];

function badgeSVG(icon, tier) {
  const p = TIER_PAL[tier] || TIER_PAL[0];
  let art = '';
  if (icon === 'trophy') {
    art = `<path d="M18 18h20v8a10 10 0 0 1-20 0v-8z" fill="#fff4b8" stroke="${p.rim}" stroke-width="2.2"/><path d="M18 21h-4v4a4 4 0 0 0 4 4M38 21h4v4a4 4 0 0 1-4 4" fill="none" stroke="#fff4b8" stroke-width="2.2"/><path d="M28 36v6M21 43h14" stroke="#fff4b8" stroke-width="2.5" stroke-linecap="round"/>`;
  } else if (icon === 'wave') {
    art = `<path d="M12 31c4-6 8-6 12 0s8 6 12 0 6-4 8 0" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/><path d="M14 22l4-5 5 5 5-7 5 7 5-5 4 5" fill="none" stroke="#fff3a8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else if (icon === 'mag') {
    art = `<circle cx="25" cy="25" r="9" fill="#d6f5ff" stroke="${p.rim}" stroke-width="2.6"/><path d="M32 32l9 9" stroke="${p.rim}" stroke-width="4.2" stroke-linecap="round"/><circle cx="22" cy="22" r="2.5" fill="#fff"/>`;
  } else if (icon === 'hammer') {
    art = `<rect x="16" y="15" width="20" height="10" rx="3" transform="rotate(-25 26 20)" fill="#ffdf7a" stroke="${p.rim}" stroke-width="2.4"/><path d="M27 25l10 14" stroke="#6a3a00" stroke-width="4.2" stroke-linecap="round"/>`;
  } else if (icon === 'crown') {
    art = `<path d="M14 36l3-15 7 7 4-11 4 11 7-7 3 15z" fill="#fff07a" stroke="${p.rim}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="28" cy="26" r="2.5" fill="#ff4d6d"/>`;
  } else if (icon === 'boss') {
    art = `<ellipse cx="28" cy="28" rx="14" ry="10" fill="#fff" stroke="${p.rim}" stroke-width="2.5"/><circle cx="28" cy="28" r="6.5" fill="#ff2e4d"/><circle cx="28" cy="28" r="3" fill="#14000a"/><circle cx="30" cy="26" r="1.8" fill="#fff"/>`;
  } else if (icon === 'flame') {
    art = `<path d="M28 13c5 6 10 11 10 18a10 10 0 1 1-20 0c0-5 3-9 6-12 0 4 2 5 4 5 0-4 0-8 0-11z" fill="#fff3a8" stroke="${p.rim}" stroke-width="2.3" stroke-linejoin="round"/><path d="M28 27c2.5 2.5 4 4.5 4 7a4 4 0 1 1-8 0c0-2.5 1.5-4.5 4-7z" fill="#ff5470"/>`;
  } else if (icon === 'book') {
    art = `<path d="M16 17h18a3 3 0 0 1 3 3v20H20a4 4 0 0 0-4 4V17z" fill="#fff3a8" stroke="${p.rim}" stroke-width="2.3" stroke-linejoin="round"/><path d="M16 36h21" stroke="${p.rim}" stroke-width="2.2"/><path d="M22 23h10M22 28h8" stroke="${p.rim}" stroke-width="2.2" stroke-linecap="round"/>`;
  }
  return `<svg viewBox="0 0 56 60">
    <path d="M28 3L50 11v17c0 14-9.5 24-22 29C15.5 52 6 42 6 28V11z" fill="${p.bg}" stroke="${p.rim}" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M28 7L46 13.8V28c0 11.4-7.8 19.6-18 24C17.8 47.6 10 39.4 10 28V13.8z" fill="none" stroke="${p.inner}" stroke-width="2" opacity=".75"/>
    ${art}
  </svg>`;
}

const totalCaughtCount = () => Object.values(save.caught || {}).reduce((a, b) => a + b, 0);

const fmt = n => n.toLocaleString('id-ID');

const ACHIEVEMENTS = [
  { id: 'score', icon: 'trophy', name: 'Pemburu Skor', desc: t => `Raih skor ${fmt(t)} dalam 1 patroli`, tiers: [300, 1000, 2500, 5000, 10000], get: () => Math.max(save.high || 0, G.score || 0) },
  { id: 'wave', icon: 'wave', name: 'Penjaga Lab', desc: t => `Capai Wave ${t}`, tiers: [3, 6, 10, 15, 25], get: () => Math.max(save.bestWave || 0, G.wave || 0) },
  { id: 'plays', icon: 'mag', name: 'Detektif Rajin', desc: t => `Main sebanyak ${t} kali`, tiers: [3, 10, 30, 75, 150], get: () => save.plays || 0 },
  { id: 'caught', icon: 'hammer', name: 'Palu Kilat', desc: t => `Tangkap ${fmt(t)} monster jahat`, tiers: [30, 150, 400, 1000, 2500], get: () => totalCaughtCount() },
  { id: 'gold', icon: 'crown', name: 'Pemburu Emas', desc: t => `Tangkap ${t} Golden Goblin`, tiers: [1, 5, 15, 40, 100], get: () => save.caught.gold || 0 },
  { id: 'boss', icon: 'boss', name: 'Penakluk Mastermind', desc: t => `Kalahkan Boss ${t} kali`, tiers: [1, 3, 8, 20, 50], get: () => save.bossDefeated || 0 },
  { id: 'combo', icon: 'flame', name: 'Raja Combo', desc: t => `Capai Combo x${t}`, tiers: [5, 12, 22, 35, 60], get: () => Math.max(save.bestCombo || 0, G.bestCombo || 0) },
  { id: 'ency', icon: 'book', name: 'Kolektor Arsip', desc: t => `Temukan ${t} jenis monster`, tiers: [2, 4, 6, 8, ENCY.length], get: () => ENCY.filter(k => save.seen[k]).length }
];

function calcTier(ach, val) {
  let t = 0;
  for (let i = 0; i < ach.tiers.length; i++) if (val >= ach.tiers[i]) t = i + 1;
  return t;
}

function checkAchievements(silent = false) {
  if (!save.achTier) save.achTier = {};
  let changed = false;
  ACHIEVEMENTS.forEach(a => {
    const t = calcTier(a, a.get());
    const prev = save.achTier[a.id] || 0;
    if (t !== prev) {
      save.achTier[a.id] = t;
      changed = true;
      if (!silent && t > prev) toast(`Lencana Naik Tingkat: ${a.name} ${ROMAN[t]}!`);
    }
  });
  if (changed) persist();
}

function openAchDialog(a) {
  const val = a.get();
  const tier = save.achTier[a.id] || 0;
  const next = a.tiers[tier] || a.tiers[a.tiers.length - 1];
  const pct = tier >= 5 ? 100 : Math.min(100, Math.round(val / next * 100));
  $('#achModalBadge').innerHTML = badgeSVG(a.icon, tier);
  $('#achModalTitle').textContent = a.name;
  $('#achModalTier').textContent = tier >= 5 ? 'Tingkat V (MAX)' : tier ? 'Tingkat ' + ROMAN[tier] : 'Terkunci';
  $('#achModalGoal').textContent = a.desc(next);
  $('#achModalBar').style.width = pct + '%';
  $('#achModalVal').textContent = tier >= 5 ? `${fmt(val)} (MAX)` : `${fmt(val)} / ${fmt(next)}`;
  $('#achModalTiers').innerHTML = a.tiers.map((t, idx) =>
    `<div class="ach-tier-box ${idx + 1 <= tier ? 'done' : ''}"><b>${ROMAN[idx + 1]}</b>${fmt(t)}</div>`
  ).join('');
  $('#achDialog').classList.remove('hidden');
}

function renderAch() {
  checkAchievements(true);
  let totalUnlocked = 0;
  const maxTotal = ACHIEVEMENTS.length * 5;
  $('#achGrid').innerHTML = ACHIEVEMENTS.map((a, idx) => {
    const tier = save.achTier[a.id] || 0;
    totalUnlocked += tier;
    return `
      <div class="ach-card t${tier}" data-ach="${idx}">
        <div class="ach-badge">${badgeSVG(a.icon, tier)}</div>
        <div class="ach-title">${a.name}</div>
        <span class="ach-tier-pill">${tier >= 5 ? 'Tingkat V (MAX)' : tier ? 'Tingkat ' + ROMAN[tier] : 'Terkunci'}</span>
      </div>`;
  }).join('');
  $('#achGrid').querySelectorAll('.ach-card').forEach(c => c.onclick = () => openAchDialog(ACHIEVEMENTS[+c.dataset.ach]));
  $('#achDialog').classList.add('hidden');
  $('#achProgress').textContent = `Tingkatan Terbuka: ${totalUnlocked} / ${maxTotal} Lencana`;
  show('ach');
}

/* =========================================================
   DAILY QUESTS (Reset harian, ringkas)
   ========================================================= */
const DAILY_POOL = [
  { id: 'catch25', ico: 'hammer', title: 'Tangkap 25 monster', type: 'catch', target: 25 },
  { id: 'play2', ico: 'mag', title: 'Main 2 patroli', type: 'play', target: 2 },
  { id: 'wave4', ico: 'wave', title: 'Capai Wave 4', type: 'wave', target: 4 },
  { id: 'score500', ico: 'trophy', title: 'Raih skor 500', type: 'score', target: 500 },
  { id: 'gold2', ico: 'crown', title: 'Tangkap 2 Golden Goblin', type: 'gold', target: 2 },
  { id: 'boss1', ico: 'boss', title: 'Kalahkan 1 Boss', type: 'boss', target: 1 }
];

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function ensureDaily() {
  const today = todayStr();
  if (save.daily && save.daily.date === today && Array.isArray(save.daily.quests)) return;
  const pool = [...DAILY_POOL];
  const quests = [];
  for (let i = 0; i < 3; i++) {
    const q = takeRandom(pool);
    quests.push({ id: q.id, val: 0, done: false });
  }
  save.daily = { date: today, quests };
  persist();
}

function updateDaily(type, amount, isMax = false) {
  ensureDaily();
  let changed = false;
  save.daily.quests.forEach(q => {
    const def = DAILY_POOL.find(d => d.id === q.id);
    if (!def || def.type !== type || q.done) return;
    q.val = isMax ? Math.max(q.val, amount) : q.val + amount;
    if (q.val >= def.target) {
      q.val = def.target;
      q.done = true;
      toast(`Misi Selesai: ${def.title}!`);
    }
    changed = true;
  });
  if (changed) persist();
}

function renderDaily() {
  ensureDaily();
  let doneCnt = 0;
  $('#dailyList').innerHTML = save.daily.quests.map(q => {
    const def = DAILY_POOL.find(d => d.id === q.id);
    if (!def) return '';
    if (q.done) doneCnt++;
    const pct = Math.min(100, Math.round(q.val / def.target * 100));
    return `
      <div class="daily-row ${q.done ? 'done' : ''}">
        <span class="daily-ico">${badgeSVG(def.ico, q.done ? 3 : 1)}</span>
        <div class="daily-info">
          <b>${def.title}</b>
          <div class="ach-bar"><i style="width:${pct}%"></i></div>
        </div>
        <span class="daily-val">${q.done ? 'Selesai' : `${q.val}/${def.target}`}</span>
      </div>`;
  }).join('');
  $('#dailyProgress').textContent = `Selesai ${doneCnt} / ${save.daily.quests.length} · Reset tiap hari`;
  show('daily');
}

function renderMenu() {
  $('#logoMonster').innerHTML = monsterSVG({ ...HORNED });
  $('#menuHigh').textContent = save.high;
  $('#menuBestWave').textContent = save.bestWave || 0;
  const mb = $('#btnMute');
  mb.innerHTML = MUTE_SVG(save.muted);
  mb.classList.toggle('muted', !!save.muted);
  mb.title = save.muted ? 'Suara: OFF' : 'Suara: ON';
  show('menu');
}

let encySpread = 0;
const ENCY_PER_SPREAD = 4;

function makeEncyCard(t) {
  const seen = !!save.seen[t];
  const inf = INFO[t];
  const c = document.createElement('div');
  c.className = 'ency-card' + (seen ? '' : ' locked');
  c.innerHTML = `<div class="es">${artFor(t)}</div>
    <b>${seen ? inf.name : '???'}</b>
    <p>${seen ? inf.desc : 'Belum ditemukan. Terus berpatroli!'}</p>
    ${seen ? `<div class="ency-act"><span class="tag ${inf.cls}">${inf.act}</span><small class="ency-abil">${inf.abil}</small></div>` : ''}`;
  return c;
}

function renderEncy(dir = 0) {
  const totalSpreads = Math.ceil(ENCY.length / ENCY_PER_SPREAD);
  encySpread = Math.max(0, Math.min(totalSpreads - 1, encySpread));
  const slice = ENCY.slice(encySpread * ENCY_PER_SPREAD, (encySpread + 1) * ENCY_PER_SPREAD);
  const left = $('#encyLeft'), right = $('#encyRight');
  left.innerHTML = ''; right.innerHTML = '';

  slice.slice(0, 2).forEach(t => left.appendChild(makeEncyCard(t)));
  slice.slice(2, 4).forEach(t => right.appendChild(makeEncyCard(t)));
  if (slice.length <= 2) {
    right.innerHTML = `<div class="ency-note"><b>Catatan Detektif</b><br>Terus berpatroli untuk menemukan semua <b>${ENCY.length} jenis monster</b> di lab rahasia!</div>`;
  }

  const found = ENCY.filter(t => save.seen[t]).length;
  $('#encyProgress').textContent = `${found}/${ENCY.length}`;
  $('#encyNumL').textContent = `Hal. ${encySpread * 2 + 1}`;
  $('#encyNumR').textContent = `Hal. ${encySpread * 2 + 2}`;
  $('#encySpreadLabel').textContent = `${encySpread + 1} / ${totalSpreads}`;
  $('#encyPrev').disabled = encySpread === 0;
  $('#encyNext').disabled = encySpread >= totalSpreads - 1;

  if (dir) {
    const fl = $('#encyFlip');
    fl.className = 'flip-sheet';
    void fl.offsetWidth;
    fl.classList.add(dir > 0 ? 'next' : 'prev');
    setTimeout(() => { fl.className = 'flip-sheet'; }, 530);
  }
  show('ency');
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
let stageScale = 1;
function fitStage() {
  stageScale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  document.documentElement.style.setProperty('--stage-scale', stageScale);
}
fitStage();
window.addEventListener('resize', fitStage);
window.addEventListener('orientationchange', () => setTimeout(fitStage, 250));

if (window.ResizeObserver) new ResizeObserver(fitBoard).observe($('#boardWrap'));
window.addEventListener('resize', fitBoard);
window.addEventListener('orientationchange', () => setTimeout(fitBoard, 250));

function buildMission(L) {
  let html = L.chips.map(([t, label, cls]) =>
    `<div class="chip ${cls}"><span class="cs">${monsterSVG(lookFor(t, L.targetLook))}</span>${label}</div>`).join('');
  if (L.clue) html += `<div class="chip clue">${L.clue}</div>`;
  if (!L.boss) html += `<div class="chip good" id="waveAccChip">Tertangkap: 100% (Min 70%)</div>`;
  $('#mission').innerHTML = html;
}

function startRun(skipTut = false) {
  Sound.init();
  stopGame();
  if (!skipTut && !save.tutDone && !save.plays) {
    startTutorial();
    return;
  }
  save.plays = (save.plays || 0) + 1;
  persist();
  updateDaily('play', 1);
  checkAchievements(true);
  Object.assign(G, {
    wave: 1, score: 0, combo: 0, bestCombo: 0, lives: MAX_LIVES,
    correct: 0, wrongHits: 0, neutralHits: 0, bossesDefeated: 0,
    fx: { freeze: 0, double: 0 }, shield: 0,
    paused: false, pickingPerk: false, tutorial: false, tutStep: 0
  });
  $('#tutBar').classList.add('hidden');
  setupWave(1);
  show('game');
  fitBoard();
  runCountdown();
}

/* =========================================================
   INTERACTIVE TUTORIAL (First-Time Players)
   ========================================================= */
function clearTutGlow() {
  ['#boxScore', '#boxTime', '#hudLives'].forEach(s => { const el = $(s); if (el) el.closest('.hud-box').classList.remove('tut-glow'); });
  $('#screen-game').classList.remove('tut-hud', 'tut-board');
  G.holes.forEach(h => h.el.classList.remove('tut-target'));
}

function startTutorial() {
  Sound.init();
  stopGame();
  const L = { wave: 1, holes: 4, cols: 2, time: 20, interval: 1, life: 1.7, targetLook: HORNED, chips: [['red', 'TANGKAP', 'good'], ['blue', 'JANGAN PUKUL', 'bad']] };
  Object.assign(G, {
    wave: 1, lvl: L, running: true, paused: false, countdown: false, pickingPerk: false,
    tutorial: true, tutStep: 0, score: 0, time: 20, combo: 0, bestCombo: 0, lives: MAX_LIVES,
    correct: 0, wrongHits: 0, neutralHits: 0, waveCaught: 0, waveMissed: 0,
    fx: { freeze: 0, double: 0 }, shield: 0, spawnT: 999, clock: 0, lastSec: -1
  });
  buildBoard(L);
  buildMission(L);
  $('#bossBar').classList.add('hidden');
  $('#pauseOverlay').classList.add('hidden');
  $('#waveTipOverlay').classList.add('hidden');
  $('#gameOverOverlay').classList.add('hidden');
  $('#banner').className = '';
  $('#fxLayer').innerHTML = '';
  $('#tutBar').classList.remove('hidden');
  updateHUD(true);
  updateFx();
  show('game');
  fitBoard();
  G.last = performance.now();
  G.raf = requestAnimationFrame(loop);
  tutGoStep(0);
}

function tutGoStep(step) {
  if (!G.running || !G.tutorial) return;
  G.tutStep = step;
  G.holes.forEach((h, i) => { if (h.m) hide(i, false); });
  clearTutGlow();
  const nextBtn = $('#btnTutNext');
  nextBtn.classList.add('hidden');
  $('#tutStep').textContent = step < 5 ? `TUR ${step + 1}/5` : 'SELESAI';

  if (step === 0) {
    $('#screen-game').classList.add('tut-hud');
    ['#boxScore', '#boxTime', '#hudLives'].forEach(s => $(s).closest('.hud-box').classList.add('tut-glow'));
    $('#tutMsg').textContent = 'Ini Skor, Waktu Wave, dan 5 Nyawamu.';
    nextBtn.textContent = 'Lanjut';
    nextBtn.classList.remove('hidden');
    nextBtn.onclick = () => { Sound.count(); tutGoStep(1); };
  } else if (step === 1) {
    $('#screen-game').classList.add('tut-board');
    G.holes[0].el.classList.add('tut-target');
    $('#tutMsg').textContent = 'Pukul Red Rascal untuk menangkapnya!';
    place(0, { type: 'red', role: 'target', look: { ...HORNED }, life: 999, pts: 10 });
  } else if (step === 2) {
    $('#screen-game').classList.add('tut-board');
    G.holes[1].el.classList.add('tut-target');
    $('#tutMsg').textContent = 'Blue Ghost itu baik! Jangan dipukul, tunggu lewat.';
    place(1, { type: 'blue', role: 'protect', look: { ...LOOK.blue }, life: 2.3 });
  } else if (step === 3) {
    $('#screen-game').classList.add('tut-board');
    G.holes[2].el.classList.add('tut-target');
    $('#tutMsg').textContent = 'Pukul gelembung item untuk aktifkan Double Score!';
    place(2, { type: 'power', role: 'power', kind: 'double', life: 999 });
  } else if (step === 4) {
    $('#screen-game').classList.add('tut-board');
    G.holes[3].el.classList.add('tut-target');
    $('#tutMsg').textContent = 'Sleepy masih tidur! Tunggu bangun lalu pukul.';
    place(3, { type: 'sleepy', role: 'neutral', look: { ...HORNED, mood: 'sleep' }, wakeLook: { ...HORNED }, wakeAt: 1.4, life: 999, pts: 15 });
  } else {
    save.tutDone = true;
    persist();
    $('#tutMsg').textContent = 'Siap berpatroli! Tangkap min. 70% monster tiap wave.';
    nextBtn.textContent = 'Mulai Patroli';
    nextBtn.classList.remove('hidden');
    nextBtn.onclick = () => startRun(true);
  }
}

function setupWave(waveNum) {
  const L = getWaveConfig(waveNum);
  G.wave = waveNum;
  G.lvl = L;
  G.time = L.time;
  G.spawnT = 0.55;
  G.clock = 0;
  G.lastSec = -1;
  G.waveCaught = 0;
  G.waveMissed = 0;
  G.bossHP = L.bossHP || 0;
  G.enraged = false;
  if (waveNum > 1) updateDaily('wave', waveNum, true);
  if (L.boss && !G.shield) G.shield = 1; // bekal shield otomatis di boss wave
  buildBoard(L);
  buildMission(L);
  $('#board').classList.toggle('frozen', G.fx.freeze > 0);
  $('#bossBar').classList.toggle('hidden', !L.boss);
  if (L.boss) { $('#bossFace').innerHTML = bossEyeSVG(); $('#bossRage').textContent = ''; updateBoss(); }
  $('#pauseOverlay').classList.add('hidden');
  $('#pauseMain').classList.remove('hidden');
  $('#quitConfirm').classList.add('hidden');
  $('#waveTipOverlay').classList.add('hidden');
  $('#gameOverOverlay').classList.add('hidden');
  $('#banner').className = '';
  $('#fxLayer').innerHTML = '';
  $('#toast').classList.remove('show');
  $('#status').classList.remove('notice');
  updateHUD(true);
  updateFx();
  fitBoard();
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
    BGM.start();
    const L = G.lvl;
    if (L && L.banner) bannerText(L.banner, L.sub || '');
    G.raf = requestAnimationFrame(loop);
  }, steps.length * 650);
}

let tipTimer = null;
function stopGame() {
  G.running = false;
  G.countdown = false;
  G.pickingPerk = false;
  G.tutorial = false;
  clearTutGlow();
  BGM.stop();
  cancelAnimationFrame(G.raf);
  clearInterval(tipTimer);
  clearTimers();
  G.holes.forEach(h => { h.m = null; h.mon.className = 'mon'; h.mon.innerHTML = ''; });
  $('#countdown').classList.add('hidden');
  $('#waveTipOverlay').classList.add('hidden');
  $('#gameOverOverlay').classList.add('hidden');
  $('#tutBar').classList.add('hidden');
}

/* =========================================================
   GAME LOOP
   ========================================================= */
function loop(t) {
  if (!G.running) return;
  const dt = Math.min(.05, (t - G.last) / 1000);
  G.last = t;
  if (!G.paused && !G.pickingPerk) update(dt);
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
        if (k === 'freeze') $('#board').classList.remove('frozen');
      }
    }
  }
  const frozen = G.fx.freeze > 0;
  const mdt = frozen ? dt * 0.35 : dt;

  if (!frozen && !G.tutorial) G.time -= dt;

  // spawn (tetap jalan saat Slow-Mo, tapi lebih santai)
  if (!G.tutorial) {
    G.spawnT -= mdt;
    if (G.spawnT <= 0) {
      spawn();
      const iv = G.lvl.interval * (G.enraged ? .88 : 1);
      G.spawnT = iv * rand(.7, 1.3);
    }
  }
  // monster aktif
  G.holes.forEach((h, i) => {
    const m = h.m;
    if (!m) return;
    m.age += mdt;
    if (m.disguised && m.age >= m.revealAt) {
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

  // detik terakhir
  const sec = Math.ceil(G.time);
  if (sec !== G.lastSec) {
    G.lastSec = sec;
    if (sec <= 5 && sec > 0 && !frozen && !G.tutorial) Sound.tick();
  }

  updateHUD();
  updateFx();

  if (!G.tutorial && G.time <= 0) { G.time = 0; endWave(G.lvl.boss ? 'bossTimeout' : 'time'); }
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
    const pPool = { double: 35, freeze: 32, shield: 33 };
    if (G.lives < MAX_LIVES) pPool.heal = 18;
    place(pick(free), { type: 'power', role: 'power', kind: weighted(pPool), life: 1.8 });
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
  const life = L.life * (G.enraged ? .95 : 1);
  switch (kind) {
    case 'red': return { type: 'red', role: 'target', look: { ...tl }, life, pts: 10 };
    case 'blue': return { type: 'blue', role: 'protect', look: { ...LOOK.blue }, life: life * 1.1 };
    case 'slime': return { type: 'slime', role: 'neutral', look: { ...LOOK.slime }, life: life * 1.1 };
    case 'gold': return { type: 'gold', role: 'gold', look: { ...LOOK.gold }, life: Math.max(.85, life * .78), pts: 25 };
    case 'speed': return { type: 'speed', role: 'target', look: { ...tl, bolt: true }, life: Math.max(.75, life * .68), pts: 15 };
    case 'sleepy': return { type: 'sleepy', role: 'neutral', look: { ...tl, mood: 'sleep' }, wakeLook: { ...tl }, wakeAt: 1.0, life: life + 1.1, pts: 12 };
    case 'mimic': {
      const looksBad = Math.random() < .5;
      return looksBad
        ? { type: 'mimic', role: 'protect', look: { part: 'silhouette' }, trueLook: { ...LOOK.blue }, disguised: true, revealAt: .75, life: life + .9 }
        : { type: 'mimic', role: 'target', look: { part: 'silhouette' }, trueLook: { ...tl }, disguised: true, revealAt: .75, life: life + .9, pts: 15 };
    }
    case 'eye': return { type: 'eye', role: 'boss', look: { part: 'eye' }, life, pts: 15 };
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
  let html = m.type === 'power' ? `<div class="pwr">${powerSVG(m.kind)}</div>` : monsterSVG(m.look);
  if (m.disguised) html += '<span class="badge q">?</span>';
  if (m.type === 'sleepy' && m.role === 'neutral') html += '<span class="zzz">z<span>z</span><span>Z</span></span>';
  h.mon.innerHTML = html;
  h.mon.classList.toggle('mimic', !!m.disguised);
}
function renderAll() { G.holes.forEach((h, i) => render(i)); }

function hide(i, hit) {
  const h = G.holes[i];
  const missed = h.m;
  h.m = null;
  h.cool = G.clock + (hit ? .45 : .3);
  if (!hit && missed && missed.role === 'target' && G.running && !G.pickingPerk && !G.tutorial) {
    G.waveMissed++;
    if (G.combo >= 3) breakCombo('Target kabur!');
  }
  if (G.tutorial && !hit && missed && G.tutStep === 2) {
    bannerText('Bagus!', 'Monster baik selamat');
    later(() => tutGoStep(3), 750);
  }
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
  return { x: (e.clientX - r.left) / stageScale, y: (e.clientY - r.top) / stageScale };
}
function holeCenter(i) {
  const r = $('#boardWrap').getBoundingClientRect(), hr = G.holes[i].el.getBoundingClientRect();
  return { x: (hr.left - r.left + hr.width / 2) / stageScale, y: (hr.top - r.top + hr.height * .4) / stageScale };
}

function onHoleDown(i, e) {
  e.preventDefault();
  if (!G.running || G.paused || G.countdown || G.pickingPerk) return;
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
      if (m.role === 'target') G.waveCaught++;
      G.combo++;
      G.bestCombo = Math.max(G.bestCombo, G.combo);
      floatText(pos, '+' + pts, m.role === 'gold' ? 'gold' : 'good');
      burst(pos, m.role === 'gold' ? '#ffd23f' : m.role === 'boss' ? '#ff2e4d' : '#ff4d6d', m.role === 'gold' ? 18 : 10);
      if (m.role === 'gold') Sound.gold(); else if (m.role === 'boss') Sound.boss(); else Sound.hit();
      if (m.type === 'mimic') floatText({ x: pos.x, y: pos.y + 30 }, 'Mimic ketahuan!', 'small good');
      markCaught(m.type === 'eye' ? 'boss' : m.type);
      hide(i, true);
      comboCheck();
      if (G.tutorial && (G.tutStep === 1 || G.tutStep === 4)) {
        const nextS = G.tutStep + 1;
        later(() => tutGoStep(nextS), 650);
      }
      if (m.role === 'boss') {
        G.bossHP--;
        updateBoss(true);
        if (G.bossHP <= 0) { endWave('boss'); return; }
        if (!G.enraged && G.bossHP <= G.lvl.bossHP / 2) {
          G.enraged = true;
          $('#bossRage').textContent = 'MURKA!';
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
      if (G.tutorial && G.tutStep === 4) {
        m.done = false;
        floatText(pos, 'Masih tidur!', 'small meh');
        Sound.meh();
        return;
      }
      addScore(-2);
      G.neutralHits++;
      breakCombo();
      floatText(pos, '-2', 'meh');
      floatText({ x: pos.x, y: pos.y + 28 }, m.type === 'sleepy' ? 'Masih tidur!' : 'Cuma slime...', 'small meh');
      Sound.meh();
      hide(i, true);
      break;
    case 'power':
      activatePower(m.kind, pos);
      hide(i, true);
      if (G.tutorial && G.tutStep === 3) later(() => tutGoStep(4), 750);
      break;
  }
}

const WRONG_MSG = {
  blue: 'Itu monster baik!', mimic: 'Ketipu Mimic!',
  twin: 'Twin tanpa tanduk!', horn: 'Tanduk beracun!'
};

function mistake(i, m, pos) {
  if (G.tutorial) {
    floatHeart(pos);
    Sound.wrong();
    shake();
    hide(i, true);
    later(() => tutGoStep(3), 900);
    return;
  }
  if (G.shield > 0) {
    G.shield = 0;
    floatText(pos, 'Terlindungi!', 'power');
    Sound.shield();
    hide(i, true);
    updateFx();
    return;
  }
  G.lives--;
  G.wrongHits++;
  breakCombo();
  floatHeart(pos);
  Sound.wrong();
  shake();
  hide(i, true);
  updateHUD(true);
  if (G.lives <= 0) endRun();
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
function breakCombo(msg = 'Combo putus!') {
  if (G.combo >= 3) floatText({ x: $('#boardWrap').clientWidth / 2, y: 30 }, msg, 'small bad');
  G.combo = 0;
}
function addScore(n) {
  G.score = Math.max(0, G.score + n);
  bump('#hudScore');
  if (n > 0) updateDaily('score', G.score, true);
}

/* ---------- Power-up (Auto-aktif saat dipukul) ---------- */
function activatePower(k, pos) {
  const p = POWER[k];
  if (!p) return;
  if (k === 'shield') {
    if (G.shield) {
      addScore(25);
      floatText(pos, 'Shield +25!', 'power small');
    } else {
      G.shield = 1;
      floatText(pos, 'Shield Aktif!', 'power small');
    }
    Sound.shield();
  } else if (k === 'heal') {
    if (G.lives < MAX_LIVES) {
      G.lives++;
      updateHUD(true);
      floatText(pos, '+1 Nyawa!', 'good');
    } else {
      addScore(50);
      floatText(pos, '+50 Skor!', 'gold');
    }
    Sound.win();
  } else {
    G.fx[k] = p.dur;
    if (k === 'freeze') { Sound.freeze(); $('#board').classList.add('frozen'); }
    if (k === 'double') Sound.gold();
    floatText(pos, `${p.name}!`, 'power small');
  }
  burst(pos, '#8fd8ff', 12);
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
  setText('#hudWave', 'WAVE ' + G.wave);
  setText('#hudTime', Math.max(0, Math.ceil(G.time)));
  setText('#hudCombo', G.combo ? 'x' + G.combo : '0');
  $('#hudTimeBar').style.width = (Math.max(0, G.time) / G.lvl.time * 100) + '%';
  const tb = $('#boxTime');
  tb.classList.toggle('low', G.time <= 5 && G.fx.freeze <= 0);
  tb.classList.toggle('frozen', G.fx.freeze > 0);
  $('#boxScore').classList.toggle('double', G.fx.double > 0);
  $('#boxCombo').classList.toggle('combo-hot', G.combo >= 3);
  if (force || hudCache.lives !== G.lives) {
    hudCache.lives = G.lives;
    let p = '';
    for (let i = 0; i < MAX_LIVES; i++) p += `<span class="${i < G.lives ? '' : 'lost'}">${HEART_SVG}</span>`;
    $('#hudLives').innerHTML = p;
  }
  const ac = $('#waveAccChip');
  if (ac) {
    const tot = G.waveCaught + G.waveMissed;
    const pct = tot ? Math.round(G.waveCaught / tot * 100) : 100;
    ac.textContent = `Tertangkap: ${pct}% (Min 70%)`;
    ac.className = 'chip ' + (pct >= 70 ? 'good' : 'bad');
  }
}

function updateFx() {
  const chips = [];
  if (G.fx.freeze > 0) chips.push(`Slow-Mo ${G.fx.freeze.toFixed(1)}s`);
  if (G.fx.double > 0) chips.push(`Skor x2 ${G.fx.double.toFixed(1)}s`);
  if (G.shield > 0) chips.push('Shield aktif');
  const html = chips.map(c => `<span class="fx-chip">${c}</span>`).join('');
  if (hudCache.fx !== html) { hudCache.fx = html; $('#effects').innerHTML = html; }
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

function floatHeart(pos) {
  const d = document.createElement('div');
  d.className = 'float heart';
  d.innerHTML = CRACKED_HEART_SVG;
  const wrap = $('#boardWrap');
  d.style.top = Math.max(20, Math.min(wrap.clientHeight - 20, pos.y)) + 'px';
  d.style.left = Math.max(22, Math.min(wrap.clientWidth - 22, pos.x)) + 'px';
  $('#fxLayer').appendChild(d);
  setTimeout(() => d.remove(), 950);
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
  const b = $('#board');
  b.classList.remove('danger');
  void b.offsetWidth;
  b.classList.add('danger');
  setTimeout(() => b.classList.remove('danger'), 300);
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
  if (G.tutorial || !INFO[t] || t === 'eye' || t === 'horn') return;
  if (!save.seen[t]) {
    save.seen[t] = 1;
    persist();
    toast('Monster baru tercatat: ' + INFO[t].name);
  }
}
function markCaught(t) {
  if (G.tutorial || !INFO[t]) return;
  save.caught[t] = (save.caught[t] || 0) + 1;
  save.bestCombo = Math.max(save.bestCombo || 0, G.bestCombo || 0);
  updateDaily('catch', 1);
  if (t === 'gold') updateDaily('gold', 1);
  checkAchievements(false);
}

/* =========================================================
   WAVE TRANSITION (TIPS) & GAME OVER
   ========================================================= */
function endWave(reason) {
  if (!G.running || G.pickingPerk) return;
  if (reason === 'bossTimeout') {
    endRun('Dr. Mastermind kabur!');
    return;
  }
  G.pickingPerk = true;
  G.holes.forEach((h, i) => { if (h.m) hide(i, false); });

  if (reason === 'boss') {
    G.bossesDefeated++;
    save.bossDefeated = (save.bossDefeated || 0) + 1;
    updateDaily('boss', 1);
    const bonus = 200 + Math.round(G.time) * 3;
    G.score += bonus;
    const healed = G.lives < MAX_LIVES;
    if (healed) G.lives++;
    const note = `+${bonus} Skor` + (healed ? ' & +1 Nyawa' : ' (Nyawa penuh!)');
    bannerText('BOSS KALAH!', note);
    Sound.win();
  } else {
    const tot = G.waveCaught + G.waveMissed;
    const catchRate = tot ? Math.round(G.waveCaught / tot * 100) : 0;
    if (catchRate < 70) {
      G.lives--;
      updateHUD(true);
      if (G.lives <= 0) {
        G.pickingPerk = false;
        endRun(`Terlalu banyak kabur (${catchRate}%)!`);
        return;
      }
      bannerText(`BANYAK KABUR (${catchRate}%)`, 'Min. 70% tertangkap · -1 Nyawa!', true);
      Sound.wrong();
    } else {
      bannerText(`WAVE ${G.wave} BERSIH!`, `Tertangkap ${catchRate}% · Bersiap...`);
      Sound.win();
    }
  }
  updateHUD(true);
  later(() => {
    const nextW = G.wave + 1;
    setupWave(nextW);
    openWaveTips(nextW, () => {
      G.pickingPerk = false;
      G.last = performance.now();
    });
  }, 1100);
}

function openWaveTips(waveNum, onDone) {
  const L = getWaveConfig(waveNum);
  const gridTxt = `${L.cols}×${Math.ceil(L.holes / L.cols)}`;
  $('#tipWaveTag').textContent = `WAVE ${waveNum} · PAPAN ${gridTxt}`;
  $('#tipTitle').textContent = L.tipTitle || `Gelombang ${waveNum}`;
  $('#tipSub').textContent = L.tipSub || 'Perhatikan targetmu:';

  $('#tipCards').innerHTML = (L.tips || []).map(t => `
    <div class="tip-row ${t.cls}">
      <div class="tip-art">${artFor(t.type, L.targetLook)}</div>
      <div class="tip-info"><b>${INFO[t.type] ? INFO[t.type].name : t.type}</b><small>${t.desc}</small></div>
      <span class="tip-badge">${t.badge}</span>
    </div>
  `).join('');

  const proceed = () => {
    clearInterval(tipTimer);
    $('#waveTipOverlay').classList.add('hidden');
    Sound.count();
    onDone();
  };

  $('#btnTipReady').onclick = proceed;
  $('#waveTipOverlay').classList.remove('hidden');

  let left = waveNum <= 7 ? 5.5 : 3.5;
  const total = left;
  $('#tipTimerBar').style.width = '100%';
  $('#tipSec').textContent = Math.ceil(left);
  clearInterval(tipTimer);
  tipTimer = setInterval(() => {
    if (G.paused) return;
    left -= 0.1;
    $('#tipTimerBar').style.width = Math.max(0, left / total * 100) + '%';
    $('#tipSec').textContent = Math.max(1, Math.ceil(left));
    if (left <= 0) proceed();
  }, 100);
}

function endRun(reason = 'Semua nyawa habis!') {
  if (!G.running) return;
  G.running = false;
  G.pickingPerk = false;
  clearInterval(tipTimer);
  cancelAnimationFrame(G.raf);
  document.body.classList.remove('playing');
  G.holes.forEach((h, i) => { if (h.m) hide(i, false); });

  const isNewHigh = G.score > save.high;
  save.high = Math.max(save.high, G.score);
  save.bestWave = Math.max(save.bestWave || 0, G.wave);
  save.bestCombo = Math.max(save.bestCombo || 0, G.bestCombo);
  persist();
  checkAchievements(true);

  $('#goSub').textContent = reason;
  $('#gameOverOverlay').classList.remove('hidden');
  Sound.lose();

  later(() => showFinal(isNewHigh), 1500);
}

function showFinal(isNewHigh = false) {
  const r = rankOf(G.score);
  const hits = G.correct + G.wrongHits + G.neutralHits;
  const acc = hits ? Math.round(G.correct / hits * 100) + '%' : '—';
  $('#finalNewHigh').classList.toggle('hidden', !isNewHigh);
  $('#finalRank').textContent = r.name;
  $('#finalScore').textContent = fmt(G.score);
  $('#finalHigh').textContent = `High Score: ${fmt(save.high)}`;
  $('#finalStats').innerHTML = `
    <div class="stat"><small>Wave</small><b class="gold">${G.wave}</b></div>
    <div class="stat"><small>Boss</small><b class="good">${G.bossesDefeated}</b></div>
    <div class="stat"><small>Akurasi</small><b>${acc}</b></div>`;
  show('final');
}

/* =========================================================
   PAUSE, HAMMER, KEYBOARD
   ========================================================= */
function setPause(p) {
  if (!G.running) return;
  G.paused = p;
  $('#pauseMain').classList.remove('hidden');
  $('#quitConfirm').classList.add('hidden');
  $('#pauseOverlay').classList.toggle('hidden', !p);
  document.body.classList.toggle('playing', !p);
  if (!p) G.last = performance.now();
}

const hammer = $('#hammer');
window.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  const overBoard = e.target && e.target.closest && e.target.closest('#board');
  hammer.classList.toggle('moved', !!overBoard);
  if (overBoard) {
    hammer.style.left = e.clientX + 'px';
    hammer.style.top = e.clientY + 'px';
  }
});
function swing() {
  hammer.classList.add('swing');
  setTimeout(() => hammer.classList.remove('swing'), 110);
}

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (G.running && !G.countdown && !G.pickingPerk) {
    if (k === 'p' || k === 'escape') { setPause(!G.paused); return; }
  }
});

document.addEventListener('visibilitychange', () => { if (document.hidden && G.running && !G.paused) setPause(true); });

/* =========================================================
   BUTTONS
   ========================================================= */
$('#btnPlay').onclick = () => startRun(false);
$('#btnReplayTut').onclick = startTutorial;
$('#btnDaily').onclick = () => { backTarget = 'menu'; renderDaily(); };
$('#btnAch').onclick = () => { backTarget = 'menu'; renderAch(); };
$('#achModalClose').onclick = () => $('#achDialog').classList.add('hidden');
$('#achDialog').onclick = e => { if (e.target.id === 'achDialog') $('#achDialog').classList.add('hidden'); };
$('#btnEncy').onclick = () => { backTarget = 'menu'; encySpread = 0; renderEncy(); };
$('#encyPrev').onclick = () => { Sound.poof(); encySpread--; renderEncy(-1); };
$('#encyNext').onclick = () => { Sound.poof(); encySpread++; renderEncy(1); };
$('#btnHow').onclick = () => { backTarget = 'menu'; show('how'); };
$('#btnCredits').onclick = () => { backTarget = 'menu'; show('credits'); };
$('#btnMute').onclick = () => {
  save.muted = !save.muted;
  persist();
  if (save.muted) BGM.stop(); else if (G.running) BGM.start();
  renderMenu();
};
$('#btnPause').onclick = () => setPause(true);
$('#btnResume').onclick = () => setPause(false);
$('#btnRestart').onclick = () => startRun(true);
$('#btnQuit').onclick = () => { $('#pauseMain').classList.add('hidden'); $('#quitConfirm').classList.remove('hidden'); };
$('#btnQuitNo').onclick = () => { $('#quitConfirm').classList.add('hidden'); $('#pauseMain').classList.remove('hidden'); };
$('#btnQuitYes').onclick = () => { stopGame(); renderMenu(); };
$('#btnAgain').onclick = () => startRun(true);
$('#btnFinalMenu').onclick = renderMenu;
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => {
  if (backTarget === 'final') show('final');
  else renderMenu();
});

renderMenu();
