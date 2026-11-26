/**
 * Moteur de jeu : fonctions pures, sans base de données ni HTTP.
 *
 *   blankState()          → nouvelle partie
 *   sanitizeState(raw)    → partie nettoyée (on ne fait jamais confiance au client)
 *   applyAction(s, a, now)→ { state, events, milestones, result } ou lève une GameError
 *   buildView(s, now)     → ce que l'interface affiche (octets mérités, score, statut des missions…)
 *
 * Toute la logique « est-ce juste ? » vit ici, côté serveur.
 *
 * Contenu :
 *   - acte I  (missions 1-3) : paquet 0x7F3A, mot EXFIL:BACKUP
 *   - acte II (missions 4-6) : paquet 0x9C41, mot OPERATOR:NYX — débloqué par l'acte I
 *   - Académie : quiz corrigés ici, chaque cours validé rapporte un jeton d'indice gratuit
 *   - Terminal : flags à trouver dans la copie de srv-03
 *   - Mode Crise : chrono de 15 min, pas d'indice, erreurs doublées, score ×1,5 dans les temps
 *   - Badges et niveaux d'analyste (XP)
 */
import {
  PACKET,
  PAYLOAD_OFFSET,
  WORD,
  LOG_TO_BYTE,
  LOG_PLAUSIBLE,
  Q1_ANSWER,
  RECIPE,
  ENTITIES,
  CHAIN_ORDER,
  PROOFS,
  HINTS,
  REPORT,
  LOGS,
  CARDS,
  OPERATIONS,
} from './scenario.js';
import {
  PACKET2,
  WORD2,
  MAIL_TO_BYTE,
  MAIL_PLAUSIBLE,
  MAIL_IDS,
  Q4_ANSWER,
  FRAMES,
  FRAME_TO_BYTE,
  FRAME_PLAUSIBLE,
  Q5_ANSWER,
  RULES_GOOD,
  RULES_PLAUSIBLE,
  LEGIT_IPS,
  FW_IPS,
  PLAYBOOK,
  PLAYBOOK_GOOD,
  PLAYBOOK_PLAUSIBLE,
  PLAYBOOK_BAD,
  PROOFS2,
  HINTS2,
  REPORT2,
} from './act2.js';
import { ACADEMY, LESSON_IDS, DEBRIEF, gradeQuiz } from './academy.js';
import { FLAG_IDS, flagFor } from './shell.js';

export const BYTES = 12;
export const POINTS_PER_HINT = 5;
export const POINTS_PER_ERROR = 4;
export const CRISIS = { limitS: 15 * 60, perError: 8, multiplier: 1.5 };
const MAX_LOG = 30;
const ACT1 = ['m1', 'm2', 'm3'];
const ACT2 = ['m4', 'm5', 'm6'];
const MISSION_KEYS = [...ACT1, ...ACT2];
const ALL_HINTS = { ...HINTS, ...HINTS2 };
const MISSION_NAMES = {
  1: 'journaux',
  2: 'décodage',
  3: 'chronologie',
  4: 'hameçonnage',
  5: 'capture réseau',
  6: 'confinement',
};
const MODES = ['normal', 'crise'];

/** Badges : [id, nom, condition affichée]. */
export const BADGES = [
  ['premier', 'Premier octet', 'Restaurer un premier octet'],
  ['acte1', 'Enquêteur', 'Terminer l’acte I'],
  ['sansfilet', 'Sans filet', 'Acte I sans aucun indice'],
  ['sansfaute', 'Sans faute', 'Acte I sans aucune erreur'],
  ['eclair', 'Éclair', 'Acte I en moins de 10 minutes'],
  ['crise', 'Sang-froid', 'Acte I en mode Crise, dans les temps'],
  ['acte2', 'Riposte', 'Terminer l’acte II'],
  ['lynx', 'Œil de lynx', 'Mission 4 sans aucune erreur'],
  ['eleve', 'Premier cours', 'Réussir un quiz de l’Académie'],
  ['erudit', 'Érudit', 'Réussir tous les quiz de l’Académie'],
  ['root', 'Root', 'Trouver les 5 flags du terminal'],
  ['curieux', 'Curieux', 'Trouver le flag secret'],
];
const BADGE_IDS = BADGES.map((b) => b[0]);

/** Niveaux d'analyste : [XP minimum, titre]. */
export const LEVELS = [
  [0, 'Stagiaire'],
  [80, 'Analyste N1'],
  [220, 'Analyste N2'],
  [400, 'Analyste N3'],
  [600, 'Chasseur de menaces'],
  [820, 'Légende du SOC'],
];

export class GameError extends Error {
  constructor(message) {
    super(message);
    this.name = 'GameError';
    this.status = 400;
  }
}

const emptyHints = () => Object.fromEntries(MISSION_KEYS.map((k) => [k, []]));
const emptyErr = () => Object.fromEntries(MISSION_KEYS.map((k) => [k, 0]));

export function blankState() {
  return {
    v: 2,
    mode: 'normal',
    // acte I
    tags: [],
    q1: null,
    rec: [],
    ents: [],
    chain: [null, null, null, null, null],
    checked: false,
    // acte II
    mail: [],
    q4: null,
    frames: [],
    q5: null,
    rules: [],
    acts: [],
    // commun
    hints: emptyHints(),
    free: [],
    errors: 0,
    errors2: 0,
    errM: emptyErr(),
    startedAt: null,
    finishedAt: null,
    finishedAt2: null,
    log: [],
    // gardé quand on rejoue
    lessons: [],
    tokensSpent: 0,
    flags: [],
    earned: [],
    best: [0, 0],
  };
}

/* ------------------------------------------------------------------ */
/* Nettoyage d'un état venu du navigateur                              */
/* ------------------------------------------------------------------ */
const LOG_IDS = LOGS.map((l) => l[0]);
const CARD_IDS = Object.keys(CARDS);
const FRAME_IDS = FRAMES.map((f) => f[0]);
const ACT_IDS = Object.keys(PLAYBOOK);
const isInt = (n) => Number.isInteger(n);
const uniq = (arr) => [...new Set(arr)];
const isoOrNull = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);
const sameRule = (a, b) => a.chain === b.chain && a.field === b.field && a.ip === b.ip && a.target === b.target;

function cleanRule(r) {
  if (!r || typeof r !== 'object') return null;
  if (!['INPUT', 'OUTPUT'].includes(r.chain)) return null;
  if (!['src', 'dst'].includes(r.field)) return null;
  if (!FW_IPS.includes(r.ip)) return null;
  if (!['DROP', 'ACCEPT'].includes(r.target)) return null;
  return { chain: r.chain, field: r.field, ip: r.ip, target: r.target };
}

export function sanitizeState(raw) {
  const s = blankState();
  if (!raw || typeof raw !== 'object') return s;
  if (MODES.includes(raw.mode)) s.mode = raw.mode;
  if (Array.isArray(raw.tags)) s.tags = uniq(raw.tags.filter((t) => LOG_IDS.includes(t)));
  if (raw.q1 === 0 || raw.q1 === 1) s.q1 = raw.q1;
  if (Array.isArray(raw.rec)) s.rec = raw.rec.filter((o) => OPERATIONS.includes(o)).slice(0, 8);
  if (Array.isArray(raw.ents)) s.ents = uniq(raw.ents.filter((e) => ENTITIES.includes(e)));
  if (Array.isArray(raw.chain) && raw.chain.length === 5) {
    const seen = new Set();
    s.chain = raw.chain.map((c) => {
      if (CARD_IDS.includes(c) && !seen.has(c)) {
        seen.add(c);
        return c;
      }
      return null;
    });
  }
  s.checked = raw.checked === true && s.chain.every(Boolean);

  if (Array.isArray(raw.mail)) s.mail = uniq(raw.mail.filter((m) => MAIL_IDS.includes(m)));
  if ([0, 1, 2].includes(raw.q4)) s.q4 = raw.q4;
  if (Array.isArray(raw.frames)) s.frames = uniq(raw.frames.filter((f) => FRAME_IDS.includes(f)));
  if ([0, 1].includes(raw.q5)) s.q5 = raw.q5;
  if (Array.isArray(raw.rules)) {
    for (const r of raw.rules.map(cleanRule).filter(Boolean)) {
      if (s.rules.length < 6 && !s.rules.some((x) => sameRule(x, r))) s.rules.push(r);
    }
  }
  if (Array.isArray(raw.acts)) s.acts = uniq(raw.acts.filter((a) => ACT_IDS.includes(a) && !PLAYBOOK_BAD[a]));

  if (raw.hints && typeof raw.hints === 'object') {
    for (const k of MISSION_KEYS) {
      const list = Array.isArray(raw.hints[k]) ? raw.hints[k] : [];
      s.hints[k] = uniq(list.filter((i) => isInt(i) && i >= 0 && i < ALL_HINTS[k].length));
    }
  }
  if (Array.isArray(raw.free)) {
    s.free = uniq(raw.free.filter((f) => typeof f === 'string' && /^m[1-6]:\d$/.test(f))).filter((f) => {
      const [k, i] = f.split(':');
      return s.hints[k].includes(Number(i));
    });
  }
  if (isInt(raw.errors) && raw.errors >= 0) s.errors = Math.min(raw.errors, 99);
  if (isInt(raw.errors2) && raw.errors2 >= 0) s.errors2 = Math.min(raw.errors2, 99);
  if (raw.errM && typeof raw.errM === 'object') {
    for (const k of MISSION_KEYS) if (isInt(raw.errM[k]) && raw.errM[k] >= 0) s.errM[k] = Math.min(raw.errM[k], 99);
  }
  s.startedAt = isoOrNull(raw.startedAt);
  s.finishedAt = isoOrNull(raw.finishedAt);
  s.finishedAt2 = isoOrNull(raw.finishedAt2);
  if (Array.isArray(raw.log)) {
    s.log = raw.log
      .filter((e) => e && typeof e.text === 'string' && isoOrNull(e.at))
      .slice(-MAX_LOG)
      .map((e) => ({ at: isoOrNull(e.at), kind: String(e.kind || 'info').slice(0, 12), text: e.text.slice(0, 120) }));
  }
  if (Array.isArray(raw.lessons)) s.lessons = uniq(raw.lessons.filter((l) => LESSON_IDS.includes(l)));
  if (isInt(raw.tokensSpent) && raw.tokensSpent >= 0) s.tokensSpent = Math.min(raw.tokensSpent, s.lessons.length);
  if (Array.isArray(raw.flags)) s.flags = uniq(raw.flags.filter((f) => FLAG_IDS.includes(f)));
  if (Array.isArray(raw.earned)) s.earned = uniq(raw.earned.filter((b) => BADGE_IDS.includes(b)));
  if (Array.isArray(raw.best) && raw.best.length === 2) {
    s.best = raw.best.map((n) => (isInt(n) && n >= 0 ? Math.min(n, BYTES) : 0));
  }
  return s;
}

/* ------------------------------------------------------------------ */
/* Évaluation — acte I                                                 */
/* ------------------------------------------------------------------ */

/** Tableau de 12 booléens : quels octets du paquet 0x7F3A sont prouvés. */
export function foundBytes(s) {
  const f = new Array(BYTES).fill(false);
  s.tags.forEach((t) => {
    if (LOG_TO_BYTE[t] !== undefined) f[LOG_TO_BYTE[t]] = true;
  });
  if (s.rec[0] === RECIPE[0]) f[4] = true;
  if (s.rec[0] === RECIPE[0] && s.rec[1] === RECIPE[1]) f[5] = true;
  if (s.ents.includes('ip')) f[6] = true;
  if (s.ents.includes('hr')) f[7] = true;
  if (s.checked) {
    if (s.chain[0] === CHAIN_ORDER[0] && s.chain[1] === CHAIN_ORDER[1]) f[8] = true;
    if (s.chain[2] === CHAIN_ORDER[2]) f[9] = true;
    if (s.chain[3] === CHAIN_ORDER[3]) f[10] = true;
    if (s.chain[4] === CHAIN_ORDER[4]) f[11] = true;
  }
  return f;
}

const countHints = (s, keys) => keys.reduce((n, k) => n + s.hints[k].length, 0);
const paidHints = (s, keys) =>
  keys.reduce((n, k) => n + s.hints[k].filter((i) => !s.free.includes(`${k}:${i}`)).length, 0);
export const hintsUsed = (s) => countHints(s, ACT1);
const perError = (s) => (s.mode === 'crise' ? CRISIS.perError : POINTS_PER_ERROR);

/** Le mode Crise a-t-il été terminé dans les temps ? (null tant que l'acte I n'est pas fini) */
export function crisisOnTime(s) {
  if (s.mode !== 'crise' || !s.finishedAt || !s.startedAt) return null;
  return Date.parse(s.finishedAt) - Date.parse(s.startedAt) <= CRISIS.limitS * 1000;
}

export function computeScore(s, found = foundBytes(s)) {
  const n = found.filter(Boolean).length;
  const base = Math.max(
    0,
    Math.round((n / BYTES) * 100) - POINTS_PER_HINT * paidHints(s, ACT1) - perError(s) * s.errors,
  );
  return crisisOnTime(s) ? Math.round(base * CRISIS.multiplier) : base;
}

export function missionDone(s, m, found = foundBytes(s)) {
  return PROOFS.reduce((acc, p, i) => acc + (p.m === m && found[i] ? 1 : 0), 0);
}

export function missionSolved(s, m, found = foundBytes(s)) {
  return missionDone(s, m, found) === 4 && (m !== 1 || s.q1 === Q1_ANSWER);
}

export const recipeIsClear = (s) => s.rec.length === RECIPE.length && s.rec.every((o, i) => o === RECIPE[i]);

export const rankFor = (score, complete) => (complete && score >= 80 ? 'Analyste confirmé' : 'Analyste junior');

/* ------------------------------------------------------------------ */
/* Évaluation — acte II                                                */
/* ------------------------------------------------------------------ */
const act1Complete = (s, f = foundBytes(s)) => f.every(Boolean);

const ruleStatus = (r) => {
  const good = RULES_GOOD.find((g) => sameRule(g, r));
  if (good) return { ok: true, byte: good.byte };
  if (RULES_PLAUSIBLE.some((p) => sameRule(p, r))) return { ok: false, plausible: true };
  return { ok: false };
};

/** Tableau de 12 booléens : quels octets du paquet 0x9C41 sont prouvés. */
export function foundBytes2(s, f1 = foundBytes(s)) {
  const f = new Array(BYTES).fill(false);
  if (!act1Complete(s, f1)) return f;
  s.mail.forEach((m) => {
    if (MAIL_TO_BYTE[m] !== undefined) f[MAIL_TO_BYTE[m]] = true;
  });
  s.frames.forEach((n) => {
    if (FRAME_TO_BYTE[n] !== undefined) f[4 + FRAME_TO_BYTE[n]] = true;
  });
  s.rules.forEach((r) => {
    const st = ruleStatus(r);
    if (st.ok) f[8 + st.byte] = true;
  });
  s.acts.forEach((a) => {
    if (PLAYBOOK_GOOD[a] !== undefined) f[8 + PLAYBOOK_GOOD[a]] = true;
  });
  return f;
}

export function missionDone2(m, found2) {
  return PROOFS2.reduce((acc, p, i) => acc + (p.m === m && found2[i] ? 1 : 0), 0);
}

function missionSolved2(s, m, found2) {
  if (missionDone2(m, found2) !== 4) return false;
  if (m === 4) return s.q4 === Q4_ANSWER;
  if (m === 5) return s.q5 === Q5_ANSWER;
  return true;
}

/** L'acte II est terminé quand les 3 missions sont résolues (octets + questions). */
const act2Complete = (s, f2) => [4, 5, 6].every((m) => missionSolved2(s, m, f2));

export function computeScore2(s, found2 = foundBytes2(s)) {
  const n = found2.filter(Boolean).length;
  return Math.max(0, Math.round((n / BYTES) * 100) - POINTS_PER_HINT * paidHints(s, ACT2) - perError(s) * s.errors2);
}

/* ------------------------------------------------------------------ */
/* Badges et niveau                                                    */
/* ------------------------------------------------------------------ */
function computeBadges(s, f1, f2) {
  const out = new Set(s.earned);
  const done1 = act1Complete(s, f1);
  if (f1.some(Boolean)) out.add('premier');
  if (done1) {
    out.add('acte1');
    if (countHints(s, ACT1) === 0) out.add('sansfilet');
    if (s.errors === 0) out.add('sansfaute');
    if (s.startedAt && Date.parse(s.finishedAt) - Date.parse(s.startedAt) < 10 * 60 * 1000) out.add('eclair');
    if (crisisOnTime(s)) out.add('crise');
  }
  if (act2Complete(s, f2)) out.add('acte2');
  if (missionSolved2(s, 4, f2) && s.errM.m4 === 0) out.add('lynx');
  if (s.lessons.length) out.add('eleve');
  if (s.lessons.length === LESSON_IDS.length) out.add('erudit');
  if (FLAG_IDS.filter((f) => f !== 'sandwich').every((f) => s.flags.includes(f))) out.add('root');
  if (s.flags.includes('sandwich')) out.add('curieux');
  return BADGE_IDS.filter((b) => out.has(b));
}

export function levelFor(xp) {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1][0]) i++;
  return { name: LEVELS[i][1], index: i, xp, min: LEVELS[i][0], next: LEVELS[i + 1]?.[0] ?? null };
}

export function computeXp(s) {
  return 10 * s.best[0] + 10 * s.best[1] + 30 * s.lessons.length + 40 * s.flags.length + 20 * s.earned.length;
}

/* ------------------------------------------------------------------ */
/* Vue                                                                 */
/* ------------------------------------------------------------------ */
function hintsText(s) {
  const out = {};
  for (const k of MISSION_KEYS) out[k] = Object.fromEntries(s.hints[k].map((i) => [i, ALL_HINTS[k][i]]));
  return out;
}

function remarkFor(s, k) {
  const n = s.hints[k].length;
  const e = s.errM[k];
  const parts = [n ? `${n} indice${n > 1 ? 's' : ''}` : 'sans indice'];
  if (k !== 'm3' && e) parts.push(`${e} erreur${e > 1 ? 's' : ''}`);
  return parts.join(', ');
}

/** Vue envoyée au navigateur : seulement ce que le joueur a mérité. */
export function buildView(s, now = new Date()) {
  const found = foundBytes(s);
  const count = found.filter(Boolean).length;
  const score = computeScore(s, found);
  const complete = count === BYTES;
  const marks = {};
  s.tags.forEach((t) => {
    marks[t] = LOG_TO_BYTE[t] !== undefined ? PACKET[PAYLOAD_OFFSET + LOG_TO_BYTE[t]] : '?';
  });
  const found2 = foundBytes2(s, found);
  const count2 = found2.filter(Boolean).length;
  const complete2 = complete && act2Complete(s, found2);

  const missions = {};
  [1, 2, 3].forEach((m) => {
    missions[m] = { done: missionDone(s, m, found), solved: missionSolved(s, m, found) };
  });
  [4, 5, 6].forEach((m) => {
    missions[m] = { done: missionDone2(m, found2), solved: missionSolved2(s, m, found2) };
  });

  let report = null;
  if (complete) {
    const e = s.errors;
    report = {
      ...REPORT,
      word: WORD,
      remarks: {
        m1: remarkFor(s, 'm1'),
        m2: remarkFor(s, 'm2'),
        m3: remarkFor(s, 'm3') + (e ? `, ${e} erreur${e > 1 ? 's' : ''} : ${REPORT.chainError}` : ''),
      },
    };
    delete report.chainError;
  }
  const report2 = complete2
    ? { ...REPORT2, word: WORD2, remarks: { m4: remarkFor(s, 'm4'), m5: remarkFor(s, 'm5'), m6: remarkFor(s, 'm6') } }
    : null;

  // débriefing des missions résolues
  const debrief = {};
  for (let m = 1; m <= 6; m++) if (missions[m].solved) debrief[m] = { ...DEBRIEF[m], errors: s.errM[`m${m}`] };

  const mailMarks = {};
  s.mail.forEach((id) => {
    mailMarks[id] = MAIL_TO_BYTE[id] !== undefined ? PACKET2[PAYLOAD_OFFSET + MAIL_TO_BYTE[id]] : '?';
  });
  const frameMarks = {};
  s.frames.forEach((n) => {
    frameMarks[n] = FRAME_TO_BYTE[n] !== undefined ? PACKET2[PAYLOAD_OFFSET + 4 + FRAME_TO_BYTE[n]] : '?';
  });

  const deadline =
    s.mode === 'crise' && s.startedAt ? new Date(Date.parse(s.startedAt) + CRISIS.limitS * 1000).toISOString() : null;
  const xp = computeXp(s);

  return {
    found: found.map((ok, i) =>
      ok ? { hex: PACKET[PAYLOAD_OFFSET + i], ch: WORD[i], t: PROOFS[i].t, s: PROOFS[i].s } : null,
    ),
    count,
    score,
    rank: rankFor(score, complete),
    hintsUsed: hintsUsed(s),
    errors: s.errors,
    missions,
    marks,
    q1: s.q1 === null ? null : { choice: s.q1, correct: s.q1 === Q1_ANSWER },
    recipeClear: recipeIsClear(s),
    chainWrong: s.checked ? s.chain.map((c, i) => (c !== CHAIN_ORDER[i] ? i : -1)).filter((i) => i >= 0) : [],
    hints: hintsText(s),
    free: s.free,
    complete,
    report,

    // acte II
    act2: {
      unlocked: complete,
      found: found2.map((ok, i) =>
        ok ? { hex: PACKET2[PAYLOAD_OFFSET + i], ch: WORD2[i], t: PROOFS2[i].t, s: PROOFS2[i].s } : null,
      ),
      count: count2,
      score: computeScore2(s, found2),
      hintsUsed: countHints(s, ACT2),
      errors: s.errors2,
      complete: complete2,
      report: report2,
      mailMarks,
      frameMarks,
      q4: s.q4 === null ? null : { choice: s.q4, correct: s.q4 === Q4_ANSWER },
      q5: s.q5 === null ? null : { choice: s.q5, correct: s.q5 === Q5_ANSWER },
      rules: s.rules.map((r) => {
        const st = ruleStatus(r);
        return { ...r, status: st.ok ? 'ok' : 'plausible' };
      }),
      acts: s.acts.map((a) => ({ id: a, status: PLAYBOOK_GOOD[a] !== undefined ? 'ok' : 'plausible' })),
    },

    // mode Crise
    mode: s.mode,
    crisis:
      s.mode === 'crise'
        ? {
            limitS: CRISIS.limitS,
            deadline,
            expired: !s.finishedAt && deadline ? now.getTime() > Date.parse(deadline) : false,
            onTime: crisisOnTime(s),
            multiplier: CRISIS.multiplier,
          }
        : null,

    // apprentissage et méta-jeu
    errM: s.errM,
    debrief,
    lessons: s.lessons,
    tokens: s.lessons.length - s.tokensSpent,
    flags: s.flags,
    badges: s.earned,
    xp,
    level: levelFor(xp),
  };
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */
const clone = (s) => JSON.parse(JSON.stringify(s));

function pushLog(s, now, kind, text) {
  s.log.push({ at: now.toISOString(), kind, text });
  if (s.log.length > MAX_LOG) s.log = s.log.slice(-MAX_LOG);
}

/** Erreur du joueur : compte pour la mission (débriefing) et pour l'acte (score). */
function mistake(s, m, ev, text) {
  s.errM[m] += 1;
  if (ACT1.includes(m)) s.errors += 1;
  else s.errors2 += 1;
  ev.push({ kind: 'error', text: `${text} −${perError(s)} pts.` });
}

function requireAct2(s) {
  if (!act1Complete(s)) throw new GameError('Terminez d’abord l’acte I : le paquet 0x7F3A doit être complet.');
}

const ACTIONS = {
  start(s, { mode }, now) {
    if (!s.startedAt) {
      if (MODES.includes(mode)) s.mode = mode;
      s.startedAt = now.toISOString();
      pushLog(s, now, 'système', s.mode === 'crise' ? 'dossier #0417 ouvert · MODE CRISE' : 'dossier #0417 ouvert');
    }
  },

  /* ----------------------------- acte I ----------------------------- */
  tagLog(s, { line }, _now, ev) {
    if (!LOG_IDS.includes(line)) throw new GameError('Ligne de journal inconnue.');
    const i = s.tags.indexOf(line);
    if (i >= 0) {
      s.tags.splice(i, 1);
      return;
    }
    if (LOG_TO_BYTE[line] !== undefined) {
      // une seule ligne par octet : on remplace les autres lignes qui visent le même
      s.tags = s.tags.filter((t) => LOG_TO_BYTE[t] !== LOG_TO_BYTE[line]);
      s.tags.push(line);
    } else if (LOG_PLAUSIBLE.includes(line)) {
      s.tags.push(line);
      ev.push({ kind: 'info', text: 'Ligne suspecte, mais elle ne restaure aucun octet.' });
    } else {
      s.tags.push(line);
      mistake(s, 'm1', ev, `Ligne ${line} : rien d’anormal ici.`);
    }
  },

  answerQ1(s, { choice }, _now, ev) {
    if (choice !== 0 && choice !== 1) throw new GameError('Réponse invalide.');
    if (choice !== Q1_ANSWER && s.q1 !== choice) mistake(s, 'm1', ev, 'Mauvaise priorité.');
    s.q1 = choice;
  },

  useHint(s, { mission, index, token }, _now, ev) {
    if (!MISSION_KEYS.includes(mission)) throw new GameError('Mission inconnue.');
    if (!isInt(index) || index < 0 || index >= ALL_HINTS[mission].length) throw new GameError('Indice inconnu.');
    if (s.mode === 'crise') throw new GameError('Mode Crise : pas d’indice. Vous êtes seul face à l’incident.');
    if (ACT2.includes(mission)) requireAct2(s);
    if (s.hints[mission].includes(index)) return;
    if (token) {
      if (s.lessons.length - s.tokensSpent <= 0)
        throw new GameError('Aucun jeton : réussissez un quiz de l’Académie pour en gagner un.');
      s.tokensSpent += 1;
      s.free.push(`${mission}:${index}`);
      ev.push({ kind: 'info', text: 'Jeton utilisé : indice gratuit.' });
    }
    s.hints[mission].push(index);
  },

  setRecipe(s, { ops }) {
    if (!Array.isArray(ops) || ops.length > 8 || !ops.every((o) => OPERATIONS.includes(o))) {
      throw new GameError('Recette invalide.');
    }
    s.rec = ops.slice();
  },

  markEntity(s, { entity }, _now, ev) {
    if (!ENTITIES.includes(entity)) throw new GameError('Information inconnue.');
    if (!recipeIsClear(s)) throw new GameError('Décodez d’abord le message.');
    if (!s.ents.includes(entity)) s.ents.push(entity);
    else ev.push({ kind: 'info', text: 'Information déjà relevée.' });
  },

  placeCard(s, { card, slot }) {
    if (!CARD_IDS.includes(card)) throw new GameError('Carte inconnue.');
    if (slot !== null && slot !== undefined && !(isInt(slot) && slot >= 0 && slot < 5))
      throw new GameError('Étape inconnue.');
    s.chain = s.chain.map((c) => (c === card ? null : c));
    if (slot !== null && slot !== undefined) s.chain[slot] = card;
    s.checked = false;
  },

  checkChain(s, _a, _now, ev) {
    if (!s.chain.every(Boolean)) throw new GameError('Placez les cinq techniques avant de vérifier.');
    s.checked = true;
    const wrong = s.chain.filter((c, i) => c !== CHAIN_ORDER[i]).length;
    if (wrong) mistake(s, 'm3', ev, `${wrong} étape${wrong > 1 ? 's' : ''} à revoir.`);
  },

  /* ----------------------------- acte II ---------------------------- */
  flagMail(s, { id }, _now, ev) {
    requireAct2(s);
    if (!MAIL_IDS.includes(id)) throw new GameError('Élément du courriel inconnu.');
    const i = s.mail.indexOf(id);
    if (i >= 0) {
      s.mail.splice(i, 1);
      return;
    }
    if (MAIL_TO_BYTE[id] !== undefined) s.mail.push(id);
    else if (MAIL_PLAUSIBLE[id]) {
      s.mail.push(id);
      ev.push({ kind: 'info', text: MAIL_PLAUSIBLE[id] });
    } else {
      s.mail.push(id);
      mistake(s, 'm4', ev, 'Cet élément est normal : ce n’est pas une preuve.');
    }
  },

  answerQ4(s, { choice }, _now, ev) {
    requireAct2(s);
    if (![0, 1, 2].includes(choice)) throw new GameError('Réponse invalide.');
    if (choice !== Q4_ANSWER && s.q4 !== choice) mistake(s, 'm4', ev, 'Mauvais réflexe.');
    s.q4 = choice;
  },

  markFrame(s, { frame }, _now, ev) {
    requireAct2(s);
    if (!FRAME_IDS.includes(frame)) throw new GameError('Trame inconnue.');
    const i = s.frames.indexOf(frame);
    if (i >= 0) {
      s.frames.splice(i, 1);
      return;
    }
    const byte = FRAME_TO_BYTE[frame];
    if (byte !== undefined) {
      s.frames = s.frames.filter((f) => FRAME_TO_BYTE[f] !== byte);
      s.frames.push(frame);
    } else if (FRAME_PLAUSIBLE.includes(frame)) {
      s.frames.push(frame);
      ev.push({ kind: 'info', text: `Trame ${frame} : liée à l’attaque, mais elle n’apporte rien de nouveau.` });
    } else {
      s.frames.push(frame);
      mistake(s, 'm5', ev, `Trame ${frame} : trafic légitime.`);
    }
  },

  answerQ5(s, { choice }, _now, ev) {
    requireAct2(s);
    if (![0, 1].includes(choice)) throw new GameError('Réponse invalide.');
    if (choice !== Q5_ANSWER && s.q5 !== choice) mistake(s, 'm5', ev, 'Regardez après 23:50.');
    s.q5 = choice;
  },

  addRule(s, { rule }, _now, ev) {
    requireAct2(s);
    const r = cleanRule(rule);
    if (!r) throw new GameError('Règle invalide.');
    if (s.rules.some((x) => sameRule(x, r))) throw new GameError('Cette règle existe déjà.');
    if (s.rules.length >= 6) throw new GameError('Six règles maximum : retirez-en une.');
    const st = ruleStatus(r);
    if (st.ok) {
      s.rules.push(r);
      return;
    }
    if (st.plausible) {
      s.rules.push(r);
      ev.push({ kind: 'info', text: 'Règle utile, mais secondaire : regardez qui ouvre la connexion.' });
      return;
    }
    if (r.target === 'ACCEPT') return mistake(s, 'm6', ev, 'ACCEPT laisse passer le trafic : ce n’est pas un blocage.');
    if (LEGIT_IPS.includes(r.ip))
      return mistake(s, 'm6', ev, `${r.ip} est un service interne légitime : vous le coupez.`);
    return mistake(s, 'm6', ev, 'Règle sans effet : vérifiez la chaîne et le champ (source ou destination).');
  },

  removeRule(s, { index }) {
    requireAct2(s);
    if (!isInt(index) || index < 0 || index >= s.rules.length) throw new GameError('Règle inconnue.');
    s.rules.splice(index, 1);
  },

  toggleAct(s, { act }, _now, ev) {
    requireAct2(s);
    if (!ACT_IDS.includes(act)) throw new GameError('Mesure inconnue.');
    const i = s.acts.indexOf(act);
    if (i >= 0) {
      s.acts.splice(i, 1);
      return;
    }
    if (PLAYBOOK_BAD[act]) return mistake(s, 'm6', ev, PLAYBOOK_BAD[act]);
    s.acts.push(act);
    if (PLAYBOOK_PLAUSIBLE[act]) ev.push({ kind: 'info', text: PLAYBOOK_PLAUSIBLE[act] });
  },

  /* ------------------------ Académie, terminal ----------------------- */
  answerQuiz(s, { lesson, answers }, _now, ev, out) {
    if (!LESSON_IDS.includes(lesson)) throw new GameError('Cours inconnu.');
    const n = ACADEMY[lesson].quiz.length;
    if (!Array.isArray(answers) || answers.length !== n || !answers.every((a) => isInt(a) && a >= 0 && a < 4))
      throw new GameError('Répondez à toutes les questions.');
    const result = gradeQuiz(lesson, answers);
    out.result = result;
    if (!result.passed) {
      const ok = result.correct.filter(Boolean).length;
      ev.push({ kind: 'info', text: `${ok}/${n} bonnes réponses. Relisez les explications et réessayez.` });
    } else if (!s.lessons.includes(lesson)) {
      s.lessons.push(lesson);
      ev.push({ kind: 'success', text: `Cours validé : « ${ACADEMY[lesson].title} ». +1 jeton d’indice.` });
    } else ev.push({ kind: 'info', text: 'Cours déjà validé. Bravo pour la révision.' });
  },

  submitFlag(s, { flag }, now, ev, out) {
    if (typeof flag !== 'string' || flag.length > 80) throw new GameError('Flag invalide.');
    const id = flagFor(flag);
    out.result = { flag: id };
    if (!id) {
      ev.push({ kind: 'info', text: 'Flag invalide. Format : FLAG{...}' });
      return;
    }
    if (s.flags.includes(id)) {
      ev.push({ kind: 'info', text: 'Flag déjà validé.' });
      return;
    }
    s.flags.push(id);
    pushLog(s, now, 'terminal', `flag « ${id} » trouvé`);
    ev.push({ kind: 'success', text: `Flag validé (${s.flags.length}/${FLAG_IDS.length}) : +40 XP.` });
  },

  reset(s, { mode }, now) {
    const keep = {
      lessons: s.lessons,
      tokensSpent: s.tokensSpent,
      flags: s.flags,
      earned: s.earned,
      best: s.best,
      mode: MODES.includes(mode) ? mode : s.mode,
    };
    Object.assign(s, blankState(), keep);
    s.startedAt = now.toISOString();
    pushLog(s, now, 'système', s.mode === 'crise' ? 'enquête relancée · MODE CRISE' : 'enquête relancée');
  },
};

export const ACTION_TYPES = Object.keys(ACTIONS);

/**
 * Applique une action. Renvoie le nouvel état, les notifications à afficher,
 * les jalons franchis (utilisés pour les points de restauration) et un résultat éventuel
 * (correction d'un quiz, flag reconnu).
 */
export function applyAction(state, action, now = new Date()) {
  if (!action || typeof action.type !== 'string' || !Object.hasOwn(ACTIONS, action.type)) {
    throw new GameError('Action inconnue.');
  }
  const prev = sanitizeState(state);
  const next = clone(prev);
  const events = [];
  const out = {};
  ACTIONS[action.type](next, action, now, events, out);

  // octets gagnés → notification et journal d'activité
  const before = foundBytes(prev);
  const after = foundBytes(next);
  const gained = after.map((v, i) => (v && !before[i] ? i : -1)).filter((i) => i >= 0);
  gained.forEach((i) => {
    events.push({ kind: 'byte', text: `Octet ${i + 1}/12 restauré : 0x${PACKET[PAYLOAD_OFFSET + i]}` });
  });
  [1, 2, 3].forEach((m) => {
    const d0 = missionDone(prev, m, before);
    const d1 = missionDone(next, m, after);
    if (d1 > d0) pushLog(next, now, 'preuve', `${MISSION_NAMES[m]} : ${d1}/4 octets`);
  });
  const before2 = foundBytes2(prev, before);
  const after2 = foundBytes2(next, after);
  after2.forEach((v, i) => {
    if (v && !before2[i])
      events.push({ kind: 'byte', text: `Paquet 0x9C41 : octet ${i + 1}/12, 0x${PACKET2[PAYLOAD_OFFSET + i]}` });
  });
  [4, 5, 6].forEach((m) => {
    const d0 = missionDone2(m, before2);
    const d1 = missionDone2(m, after2);
    if (d1 > d0) pushLog(next, now, 'preuve', `${MISSION_NAMES[m]} : ${d1}/4 octets`);
  });

  // jalons
  const milestones = [];
  if (action.type === 'start' && !prev.startedAt) milestones.push('dossier ouvert');
  [1, 2, 3].forEach((m) => {
    if (missionSolved(next, m, after) && !missionSolved(prev, m, before)) {
      milestones.push(`mission ${m} résolue`);
      pushLog(next, now, 'mission', `mission ${m} résolue`);
      events.push({ kind: 'success', text: `Mission ${m} résolue : quatre octets de plus.` });
    }
  });
  const wasComplete = before.every(Boolean);
  const isComplete = after.every(Boolean);
  if (isComplete && !wasComplete) {
    if (!next.finishedAt) next.finishedAt = now.toISOString();
    milestones.push('rapport signé');
    pushLog(next, now, 'rapport', 'paquet complet, rapport disponible');
    events.push({ kind: 'success', text: 'Paquet complet : le rapport est débloqué.' });
    if (next.mode === 'crise') {
      events.push(
        crisisOnTime(next)
          ? { kind: 'success', text: `Mode Crise tenu dans les temps : score ×${CRISIS.multiplier}.` }
          : { kind: 'info', text: 'Mode Crise : délai dépassé, pas de multiplicateur cette fois.' },
      );
    }
  }
  [4, 5, 6].forEach((m) => {
    if (missionSolved2(next, m, after2) && !missionSolved2(prev, m, before2)) {
      milestones.push(`mission ${m} résolue`);
      pushLog(next, now, 'mission', `mission ${m} résolue`);
      events.push({ kind: 'success', text: `Mission ${m} résolue.` });
    }
  });
  if (act2Complete(next, after2) && !act2Complete(prev, before2)) {
    if (!next.finishedAt2) next.finishedAt2 = now.toISOString();
    milestones.push('acte II terminé');
    pushLog(next, now, 'rapport', 'paquet 0x9C41 complet : opérateur identifié');
    events.push({ kind: 'success', text: 'Paquet 0x9C41 complet : l’opérateur est identifié.' });
  }

  // méta-jeu : meilleurs scores et badges (gardés quand on rejoue)
  next.best = [
    Math.max(next.best[0], after.filter(Boolean).length),
    Math.max(next.best[1], after2.filter(Boolean).length),
  ];
  const badges = computeBadges(next, after, after2);
  const newBadges = badges.filter((b) => !next.earned.includes(b));
  next.earned = badges;
  newBadges.forEach((b) => {
    const [, name] = BADGES.find((x) => x[0] === b);
    events.push({ kind: 'badge', text: `Badge débloqué : ${name}` });
  });
  const lv0 = levelFor(computeXp(prev)).index;
  const lv1 = levelFor(computeXp(next));
  if (lv1.index > lv0) events.push({ kind: 'level', text: `Nouveau grade : ${lv1.name}` });

  return { state: next, events, milestones, result: out.result ?? null };
}
