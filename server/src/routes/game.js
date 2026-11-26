import { Router } from 'express';
import crypto from 'node:crypto';
import { requireAuth } from '../middleware/auth.js';
import {
  applyAction,
  buildView,
  sanitizeState,
  blankState,
  computeScore,
  computeScore2,
  BADGES,
  LEVELS,
  CRISIS,
} from '../game/engine.js';
import { publicScenario, WORD } from '../game/scenario.js';
import { publicAct2, WORD2 } from '../game/act2.js';
import { publicAcademy, LESSON_FOR_MISSION } from '../game/academy.js';
import { publicFlags, runCommand } from '../game/shell.js';

/** Empreinte SHA-256 du rapport signé : rejouable et vérifiable. */
export function reportHash({ username, score, finishedAt, caseId = '0417', word = WORD }) {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify({ case: caseId, username, score, word, finishedAt }))
    .digest('hex');
}

/** Tout ce que le navigateur peut savoir : aucune réponse, aucun flag. */
export function publicContent() {
  return {
    ...publicScenario(),
    act2: publicAct2(),
    academy: publicAcademy(),
    lessonFor: LESSON_FOR_MISSION,
    flags: publicFlags(),
    badges: BADGES,
    levels: LEVELS,
    crisis: { limitS: CRISIS.limitS, perError: CRISIS.perError, multiplier: CRISIS.multiplier },
  };
}

const seconds = (from, to) => (from && to ? Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 1000)) : null);

export function gameRoutes(repo) {
  const r = Router();
  const content = publicContent();

  r.get('/scenario', (_req, res) => {
    res.set('Cache-Control', 'public, max-age=300');
    res.json(content);
  });

  /** Partie enregistrée du joueur connecté. */
  r.get('/game', requireAuth, (req, res) => {
    const row = repo.getProgress(req.user.id);
    const state = row ? sanitizeState(row.state) : blankState();
    res.json({ state, view: buildView(state), savedAt: row?.updatedAt ?? null });
  });

  /** Évalue une partie invitée (stockée dans le navigateur) sans rien enregistrer. */
  r.post('/game/evaluate', (req, res) => {
    const state = sanitizeState(req.body?.state);
    res.json({ state, view: buildView(state) });
  });

  /**
   * Applique une action de jeu.
   *  - connecté : l'état fait foi côté serveur, il est relu puis sauvegardé ;
   *  - invité   : l'état est fourni par le navigateur, nettoyé, puis renvoyé.
   */
  r.post('/game/action', (req, res) => {
    const action = req.body?.action;
    const current = req.user ? (repo.getProgress(req.user.id)?.state ?? blankState()) : req.body?.state;
    const { state, events, milestones, result } = applyAction(current, action);
    const view = buildView(state);
    let savedAt = null;
    if (req.user) {
      savedAt = repo.saveProgress(req.user.id, state);
      milestones.forEach((label) => repo.addSnapshot(req.user.id, label, state));
      const username = req.user.username;
      if (milestones.includes('rapport signé')) {
        const score = computeScore(state);
        repo.addReport(req.user.id, {
          caseId: '0417',
          mode: state.mode,
          score,
          durationS: seconds(state.startedAt, state.finishedAt),
          sha256: reportHash({ username, score, finishedAt: state.finishedAt }),
        });
      }
      if (milestones.includes('acte II terminé')) {
        const score = computeScore2(state);
        repo.addReport(req.user.id, {
          caseId: '0417-II',
          mode: state.mode,
          score,
          durationS: seconds(state.finishedAt, state.finishedAt2),
          sha256: reportHash({ username, score, finishedAt: state.finishedAt2, caseId: '0417-II', word: WORD2 }),
        });
      }
    }
    res.json({ state, view, events, milestones, result, savedAt });
  });

  /** Terminal de srv-03 : chaque commande est exécutée ici, sur une copie simulée. */
  r.post('/terminal', (req, res) => {
    const line = req.body?.line;
    if (typeof line !== 'string') return res.status(400).json({ error: 'Commande manquante.' });
    res.json(runCommand(line, req.body?.cwd));
  });

  /* --------- Progression : points de restauration et rapports --------- */
  r.get('/progress/snapshots', requireAuth, (req, res) => {
    res.json({ snapshots: repo.listSnapshots(req.user.id) });
  });

  r.post('/progress/snapshots/:id/restore', requireAuth, (req, res) => {
    const snap = repo.getSnapshot(req.user.id, Number(req.params.id));
    if (!snap) return res.status(404).json({ error: 'Point de restauration introuvable.' });
    // les acquis (cours, flags, badges) ne reculent pas quand on restaure une enquête
    const current = sanitizeState(repo.getProgress(req.user.id)?.state);
    const state = sanitizeState({
      ...snap.state,
      lessons: current.lessons,
      tokensSpent: current.tokensSpent,
      flags: current.flags,
      earned: current.earned,
      best: current.best,
    });
    const savedAt = repo.saveProgress(req.user.id, state);
    res.json({ state, view: buildView(state), savedAt });
  });

  r.get('/progress/reports', requireAuth, (req, res) => {
    res.json({ reports: repo.listReports(req.user.id) });
  });

  /** Classement public : meilleur rapport de chaque analyste (aucune donnée privée), par mode. */
  r.get('/leaderboard', (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
    const mode = req.query.mode === 'crise' ? 'crise' : 'normal';
    res.set('Cache-Control', 'no-cache');
    res.json(repo.leaderboard(limit, mode));
  });

  return r;
}
