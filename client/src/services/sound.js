/**
 * Moteur audio de Hackademy : musique d'ambiance générative + effets sonores.
 * Tout est synthétisé en direct avec la Web Audio API : aucun fichier à télécharger.
 *
 *   sfx.play('impact')        effet ponctuel (octet, erreur, impact de film…)
 *   music.setMood('tension')  ambiance : calm | tension | crisis | cine | silence
 *   music.duck(0, 1.5)        baisse la musique (silence dramatique), music.unduck() la rétablit
 *   audioPrefs.set({ music: 0.6 })  réglages (gardés dans le navigateur)
 *
 * Les navigateurs interdisent le son avant un geste de l'utilisateur : le moteur s'active
 * au premier clic ou à la première touche, n'importe où sur la page (unlock()).
 *
 * Chaîne : voix → bus musique / bus effets (+ réverbération) → maître → compresseur → haut-parleurs.
 */
const KEY = 'hackademy.audio.v2';
const DEFAULTS = { music: 0.55, sfx: 0.8, mute: false };
const listeners = new Set();

function readPrefs() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}
let prefs = typeof window !== 'undefined' ? readPrefs() : { ...DEFAULTS };

let ctx = null;
let master;
let musicBus;
let sfxBus;
let duckGain;
let musicVerb;
let sfxVerb;
let noiseBuf;

const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** Réponse impulsionnelle d'une grande salle : bruit stéréo qui décroît. */
function impulse(seconds, decay) {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = ctx.createBuffer(2, len, rate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay;
  }
  return buf;
}

function build() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  try {
    ctx = new AC();
  } catch {
    return false;
  }
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 4;
  comp.connect(ctx.destination);
  master = ctx.createGain();
  master.connect(comp);
  duckGain = ctx.createGain();
  duckGain.connect(master);
  musicBus = ctx.createGain();
  musicBus.connect(duckGain);
  sfxBus = ctx.createGain();
  sfxBus.connect(master);
  const ir = impulse(5, 2.6);
  musicVerb = ctx.createConvolver();
  musicVerb.buffer = ir;
  musicVerb.connect(musicBus);
  sfxVerb = ctx.createConvolver();
  sfxVerb.buffer = ir;
  sfxVerb.connect(sfxBus);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  applyPrefs();
  return true;
}

function applyPrefs() {
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(prefs.mute ? 0 : 1, t, 0.08);
  musicBus.gain.setTargetAtTime(prefs.music * 0.7, t, 0.2);
  sfxBus.gain.setTargetAtTime(prefs.sfx * 0.9, t, 0.05);
}

/** Active le moteur (à appeler pendant un geste de l'utilisateur). Renvoie true si le son est prêt. */
export function unlock() {
  if (typeof window === 'undefined') return false;
  if (!ctx && !build()) return false;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  music.start();
  return true;
}
export const isUnlocked = () => Boolean(ctx && ctx.state === 'running');

if (typeof window !== 'undefined') {
  const once = () => {
    if (unlock()) {
      ['pointerdown', 'keydown', 'touchstart'].forEach((e) => window.removeEventListener(e, once, true));
    }
  };
  ['pointerdown', 'keydown', 'touchstart'].forEach((e) => window.addEventListener(e, once, true));
}

/* ------------------------------------------------------------------ */
/* Briques de synthèse                                                 */
/* ------------------------------------------------------------------ */

/** Note simple avec enveloppe. dest : bus de sortie ; verb : part envoyée en réverbération. */
function note(f, start, dur, { type = 'sine', vol = 0.5, slideTo, attack = 0.01, dest, verb = 0, pan = 0 } = {}) {
  if (!ctx) return;
  const out = dest || sfxBus;
  const t0 = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  let node = o.connect(g);
  if (pan && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    node = node.connect(p);
  }
  node.connect(out);
  if (verb) {
    const s = ctx.createGain();
    s.gain.value = verb;
    node.connect(s).connect(out === musicBus ? musicVerb : sfxVerb);
  }
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

/** Souffle de bruit filtré, avec balayage de fréquence possible. */
function noise(
  start,
  dur,
  { vol = 0.3, freq = 1800, to, q = 1, type = 'bandpass', attack = 0.005, dest, verb = 0 } = {},
) {
  if (!ctx) return;
  const out = dest || sfxBus;
  const t0 = ctx.currentTime + start;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t0);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  const node = src.connect(f).connect(g);
  node.connect(out);
  if (verb) {
    const s = ctx.createGain();
    s.gain.value = verb;
    node.connect(s).connect(out === musicBus ? musicVerb : sfxVerb);
  }
  src.start(t0, Math.random());
  src.stop(t0 + dur + 0.05);
}

/** Grosse note de cinéma (« braaam ») : cluster de dents de scie grave qui se referme. */
function braam(start = 0, root = 26, vol = 0.5) {
  if (!ctx) return;
  const t0 = ctx.currentTime + start;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.Q.value = 4;
  f.frequency.setValueAtTime(1800, t0);
  f.frequency.exponentialRampToValueAtTime(140, t0 + 4.5);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.06);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 5.5);
  f.connect(g);
  g.connect(sfxBus);
  const s = ctx.createGain();
  s.gain.value = 0.5;
  g.connect(s).connect(sfxVerb);
  [0, 7, 12, 15, 19].forEach((iv, i) => {
    [-9, 9].forEach((cents) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = midi(root + iv);
      o.detune.value = cents + i;
      o.connect(f);
      o.start(t0);
      o.stop(t0 + 5.6);
    });
  });
  note(midi(root - 12) * 1.5, start, 2.5, { vol: vol * 1.4, slideTo: midi(root - 12) * 0.8 });
  noise(start, 0.9, { vol: vol * 0.5, freq: 400, type: 'lowpass', verb: 0.4 });
}

/* ------------------------------------------------------------------ */
/* Effets sonores                                                      */
/* ------------------------------------------------------------------ */
const SOUNDS = {
  byte: () => {
    note(1046, 0, 0.18, { type: 'triangle', vol: 0.45, verb: 0.3 });
    note(1568, 0.07, 0.35, { type: 'triangle', vol: 0.35, verb: 0.4 });
  },
  error: () => {
    note(146, 0, 0.3, { type: 'square', vol: 0.18, slideTo: 92 });
    note(138, 0, 0.3, { type: 'sawtooth', vol: 0.12, slideTo: 86 });
    noise(0, 0.1, { vol: 0.15, freq: 500 });
  },
  success: () =>
    [587, 698, 880, 1175].forEach((f, i) => note(f, i * 0.09, 0.9, { type: 'triangle', vol: 0.35, verb: 0.5 })),
  badge: () => {
    [1175, 1397, 1760, 2349].forEach((f, i) => note(f, i * 0.07, 1.2, { type: 'sine', vol: 0.3, verb: 0.7 }));
    noise(0, 0.6, { vol: 0.05, freq: 7000, type: 'highpass', verb: 0.6 });
  },
  level: () => {
    [294, 440, 587, 698, 880].forEach((f, i) => note(f, i * 0.11, 1.6, { type: 'sawtooth', vol: 0.1, verb: 0.6 }));
    note(73, 0, 2.5, { vol: 0.5 });
  },
  info: () => note(784, 0, 0.12, { vol: 0.2, verb: 0.2 }),
  click: () => note(1900, 0, 0.035, { vol: 0.06, type: 'sine' }),
  key: () => noise(0, 0.025, { vol: 0.08, freq: rand(3000, 4500), q: 2 }),
  boot: () => {
    note(55, 0, 1.6, { type: 'sawtooth', vol: 0.2, slideTo: 110, verb: 0.4 });
    noise(0.1, 0.8, { vol: 0.08, freq: 900, verb: 0.4 });
  },
  glitch: () => {
    noise(0, 0.14, { vol: 0.25, freq: 2500, q: 6 });
    note(1800, 0.02, 0.07, { type: 'square', vol: 0.08, slideTo: 300 });
    noise(0.16, 0.06, { vol: 0.18, freq: 5000, q: 8 });
  },
  reveal: () => {
    braam(0, 26, 0.35);
    [62, 65, 69, 74, 77].forEach((n, i) =>
      note(midi(n), 0.4 + i * 0.16, 2.6, { type: 'triangle', vol: 0.18, verb: 0.8 }),
    );
  },
  impact: () => braam(0, 26, 0.55),
  hit: () => {
    note(90, 0, 0.6, { vol: 0.7, slideTo: 38 });
    noise(0, 0.25, { vol: 0.3, freq: 300, type: 'lowpass', verb: 0.5 });
  },
  riser: () => {
    noise(0, 3.2, { vol: 0.22, freq: 200, to: 7000, q: 3, attack: 2.8, verb: 0.5 });
    note(110, 0, 3.2, { type: 'sawtooth', vol: 0.06, slideTo: 440, attack: 2.8, verb: 0.4 });
  },
  whoosh: () => noise(0, 0.9, { vol: 0.25, freq: 4000, to: 250, q: 1.5, attack: 0.25, verb: 0.3 }),
  alarm: () => {
    for (let i = 0; i < 6; i++) {
      note(i % 2 ? 622 : 830, i * 0.42, 0.4, { type: 'square', vol: 0.07, verb: 0.5 });
      note(i % 2 ? 311 : 415, i * 0.42, 0.4, { type: 'sawtooth', vol: 0.05 });
    }
  },
  heartbeat: () => {
    note(70, 0, 0.3, { vol: 0.6, slideTo: 40 });
    note(62, 0.24, 0.35, { vol: 0.45, slideTo: 36 });
  },
  whisper: () => noise(0, 1.4, { vol: 0.05, freq: 2600, q: 0.7, attack: 0.5, verb: 0.8 }),
};

export const sfx = {
  play(name) {
    if (!ctx || prefs.mute || !prefs.sfx) return;
    try {
      SOUNDS[name]?.();
    } catch {
      /* audio indisponible : on reste silencieux */
    }
  },
  /** Compatibilité : « son activé » = non coupé. */
  get enabled() {
    return !prefs.mute;
  },
  setEnabled(on) {
    audioPrefs.set({ mute: !on });
  },
  subscribe(fn) {
    const w = () => fn(!prefs.mute);
    listeners.add(w);
    return () => listeners.delete(w);
  },
};

/* ------------------------------------------------------------------ */
/* Musique générative                                                  */
/* ------------------------------------------------------------------ */

/** Grille d'accords en ré mineur (notes MIDI) : Dm9 – B♭maj7 – Gm9 – A7sus. */
const CHORDS = [
  [38, 50, 57, 62, 64, 69],
  [34, 46, 53, 57, 62, 65],
  [31, 43, 50, 58, 62, 65],
  [33, 45, 52, 57, 62, 67],
];
const SCALE = [62, 64, 65, 67, 69, 70, 72, 74, 76, 77, 81];

/** Niveau de chaque couche selon l'ambiance. */
const MOODS = {
  silence: { pad: 0, sub: 0, bells: 0, wind: 0, pulse: 0, arp: 0, tick: 0, cutoff: 500, bpm: 60 },
  calm: { pad: 0.5, sub: 0.28, bells: 0.55, wind: 0.22, pulse: 0, arp: 0, tick: 0, cutoff: 900, bpm: 58 },
  tension: { pad: 0.42, sub: 0.34, bells: 0.22, wind: 0.2, pulse: 0.42, arp: 0.24, tick: 0, cutoff: 1150, bpm: 64 },
  crisis: { pad: 0.36, sub: 0.42, bells: 0.08, wind: 0.28, pulse: 0.66, arp: 0.36, tick: 0.32, cutoff: 1700, bpm: 96 },
  cine: { pad: 0.6, sub: 0.45, bells: 0.18, wind: 0.36, pulse: 0, arp: 0, tick: 0, cutoff: 700, bpm: 58 },
};

const M = {
  started: false,
  mood: 'calm',
  layers: {},
  voices: [],
  filter: null,
  chord: 0,
  beat: 0,
  next: 0,
  timer: null,
};

function layer(name) {
  const g = ctx.createGain();
  g.gain.value = 0;
  g.connect(musicBus);
  const s = ctx.createGain();
  s.gain.value = name === 'bells' ? 0.9 : name === 'pad' ? 0.35 : 0.15;
  g.connect(s).connect(musicVerb);
  M.layers[name] = g;
  return g;
}

function startMusic() {
  ['pad', 'sub', 'bells', 'wind', 'pulse', 'arp', 'tick'].forEach(layer);
  // nappe : 6 voix, chacune deux dents de scie désaccordées, dans un passe-bas qui respire
  M.filter = ctx.createBiquadFilter();
  M.filter.type = 'lowpass';
  M.filter.Q.value = 1.2;
  M.filter.frequency.value = 800;
  M.filter.connect(M.layers.pad);
  const lfo = ctx.createOscillator();
  const lfoAmt = ctx.createGain();
  lfo.frequency.value = 0.045;
  lfoAmt.gain.value = 380;
  lfo.connect(lfoAmt).connect(M.filter.frequency);
  lfo.start();
  CHORDS[0].slice(1).forEach((n, i) => {
    const vg = ctx.createGain();
    vg.gain.value = 0.09;
    vg.connect(M.filter);
    const pair = [-7, 7].map((cents) => {
      const o = ctx.createOscillator();
      o.type = i < 2 ? 'triangle' : 'sawtooth';
      o.frequency.value = midi(n);
      o.detune.value = cents;
      if (ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = cents > 0 ? 0.35 : -0.35;
        o.connect(p).connect(vg);
      } else o.connect(vg);
      o.start();
      return o;
    });
    M.voices.push(pair);
  });
  // basse : sinus grave
  M.sub = ctx.createOscillator();
  M.sub.type = 'sine';
  M.sub.frequency.value = midi(CHORDS[0][0]);
  const sg = ctx.createGain();
  sg.gain.value = 0.55;
  M.sub.connect(sg).connect(M.layers.sub);
  M.sub.start();
  // vent : bruit filtré qui ondule
  const w = ctx.createBufferSource();
  w.buffer = noiseBuf;
  w.loop = true;
  const wf = ctx.createBiquadFilter();
  wf.type = 'bandpass';
  wf.Q.value = 0.8;
  wf.frequency.value = 500;
  const wl = ctx.createOscillator();
  const wla = ctx.createGain();
  wl.frequency.value = 0.07;
  wla.gain.value = 300;
  wl.connect(wla).connect(wf.frequency);
  wl.start();
  const wg = ctx.createGain();
  wg.gain.value = 0.25;
  w.connect(wf).connect(wg).connect(M.layers.wind);
  w.start();

  M.next = ctx.currentTime + 0.1;
  M.timer = setInterval(schedule, 120);
  applyMood(0.01);
}

function setChord(i, t) {
  M.chord = i;
  const ch = CHORDS[i];
  M.voices.forEach((pair, v) => pair.forEach((o) => o.frequency.setTargetAtTime(midi(ch[v + 1]), t, 1.4)));
  M.sub.frequency.setTargetAtTime(midi(ch[0]), t, 0.8);
}

/** Planifie les notes des 0,5 prochaines secondes (battement, arpège, cloches, tic-tac). */
function schedule() {
  if (!ctx || ctx.state !== 'running') return;
  const mood = MOODS[M.mood];
  const spb = 60 / mood.bpm;
  while (M.next < ctx.currentTime + 0.5) {
    const t = M.next;
    const b = M.beat;
    if (b % 8 === 0) setChord((b / 8) % CHORDS.length, t);
    const st = t - ctx.currentTime;
    const ch = CHORDS[M.chord];
    // battement de cœur (deux coups)
    if (mood.pulse > 0 && b % 2 === 0) {
      note(64, st, 0.32, { vol: 0.9, slideTo: 36, dest: M.layers.pulse });
      note(58, st + spb * 0.32, 0.34, { vol: 0.6, slideTo: 34, dest: M.layers.pulse });
    }
    // ostinato grave en doubles croches
    if (mood.arp > 0) {
      [0, 1, 2, 3].forEach((k) => {
        const n = ch[0] + [12, 19, 24, 19][k]; // fondamentale, quinte, octave, quinte
        note(midi(n), st + (k * spb) / 4, spb / 4.5, { type: 'sawtooth', vol: k ? 0.18 : 0.26, dest: M.layers.arp });
      });
    }
    // tic-tac d'horloge (mode Crise)
    if (mood.tick > 0) {
      noise(st, 0.03, { vol: 0.5, freq: 6500, q: 4, dest: M.layers.tick });
      noise(st + spb / 2, 0.025, { vol: 0.3, freq: 5200, q: 4, dest: M.layers.tick });
    }
    // cloches : notes rares, lointaines, mystérieuses
    if (mood.bells > 0 && Math.random() < 0.32) {
      const n = pick(SCALE) + (Math.random() < 0.3 ? 12 : 0);
      note(midi(n), st + rand(0, spb), rand(2.5, 4.5), {
        type: Math.random() < 0.5 ? 'triangle' : 'sine',
        vol: rand(0.12, 0.28),
        dest: M.layers.bells,
        pan: rand(-0.7, 0.7),
      });
    }
    M.beat += 1;
    M.next += spb;
  }
}

function applyMood(time = 3) {
  if (!ctx || !M.started) return;
  const mood = MOODS[M.mood];
  const t = ctx.currentTime;
  Object.entries(M.layers).forEach(([k, g]) => g.gain.setTargetAtTime(mood[k] ?? 0, t, time / 3));
  M.filter.frequency.setTargetAtTime(mood.cutoff, t, time / 3);
}

export const music = {
  start() {
    if (!ctx || M.started) return;
    M.started = true;
    try {
      startMusic();
    } catch {
      M.started = false;
    }
  },
  setMood(name, time = 3) {
    if (!MOODS[name] || name === M.mood) return;
    M.mood = name;
    applyMood(time);
  },
  get mood() {
    return M.mood;
  },
  /** Baisse (ou coupe) la musique quelques instants : silence avant un impact. */
  duck(level = 0, time = 0.6) {
    if (!ctx) return;
    duckGain.gain.setTargetAtTime(level, ctx.currentTime, time / 3);
  },
  unduck(time = 1.5) {
    if (!ctx) return;
    duckGain.gain.setTargetAtTime(1, ctx.currentTime, time / 3);
  },
};

/* ------------------------------------------------------------------ */
/* Réglages                                                            */
/* ------------------------------------------------------------------ */
export const audioPrefs = {
  get: () => ({ ...prefs }),
  set(patch) {
    prefs = { ...prefs, ...patch };
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
      /* navigation privée */
    }
    applyPrefs();
    listeners.forEach((fn) => fn(prefs));
  },
  subscribe(fn) {
    const w = () => fn({ ...prefs });
    listeners.add(w);
    return () => listeners.delete(w);
  },
};
