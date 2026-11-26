import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { guestStore } from '../services/storage.js';
import { sfx } from '../services/sound.js';
import { useAuth } from './AuthContext.jsx';
import { useToast } from './ToastContext.jsx';

/**
 * État de l'enquête. Le navigateur ne sait pas ce qui est juste :
 * chaque action part au serveur, qui renvoie le nouvel état et la « vue »
 * (octets mérités, score, statut des missions, notifications).
 */
const GameContext = createContext(null);

const PROLOGUE_KEY = 'hackademy.prologue';
function prologueSeen() {
  try {
    return sessionStorage.getItem(PROLOGUE_KEY) === 'vu';
  } catch {
    return true;
  }
}
function markPrologueSeen() {
  try {
    sessionStorage.setItem(PROLOGUE_KEY, 'vu');
  } catch {
    /* stockage indisponible */
  }
}

const EMPTY_VIEW = {
  found: new Array(12).fill(null),
  count: 0,
  score: 0,
  rank: 'Analyste junior',
  hintsUsed: 0,
  errors: 0,
  missions: { 1: { done: 0, solved: false }, 2: { done: 0, solved: false }, 3: { done: 0, solved: false } },
  marks: {},
  q1: null,
  recipeClear: false,
  chainWrong: [],
  hints: { m1: {}, m2: {}, m3: {}, m4: {}, m5: {}, m6: {} },
  free: [],
  complete: false,
  report: null,
  act2: {
    unlocked: false,
    found: new Array(12).fill(null),
    count: 0,
    score: 0,
    hintsUsed: 0,
    errors: 0,
    complete: false,
    report: null,
    mailMarks: {},
    frameMarks: {},
    q4: null,
    q5: null,
    rules: [],
    acts: [],
  },
  mode: 'normal',
  crisis: null,
  errM: { m1: 0, m2: 0, m3: 0, m4: 0, m5: 0, m6: 0 },
  debrief: {},
  lessons: [],
  tokens: 0,
  flags: [],
  badges: [],
  xp: 0,
  level: { name: 'Stagiaire', index: 0, xp: 0, min: 0, next: 80 },
};
EMPTY_VIEW.missions[4] = { done: 0, solved: false };
EMPTY_VIEW.missions[5] = { done: 0, solved: false };
EMPTY_VIEW.missions[6] = { done: 0, solved: false };

/** Acquis qui ne reculent jamais (cours, flags, badges) : gardés quand on restaure une sauvegarde. */
const KEEP = ['lessons', 'tokensSpent', 'flags', 'earned', 'best'];

/** Son joué pour chaque type de notification (le plus important d'abord). */
const SOUND_FOR = ['level', 'badge', 'success', 'byte', 'error', 'info'];

export function GameProvider({ children }) {
  const { user, ready } = useAuth();
  const { notify } = useToast();
  const [scenario, setScenario] = useState(null);
  const [state, setState] = useState(null);
  const [view, setView] = useState(EMPTY_VIEW);
  const [savedAt, setSavedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const stateRef = useRef(null);
  const queue = useRef(Promise.resolve());
  const [attempt, setAttempt] = useState(0);
  // le prologue se joue à chaque visite (une fois par session de navigation)
  const [cine, setCine] = useState(() => (prologueSeen() ? null : 'prologue'));
  const userRef = useRef(user);
  userRef.current = user;

  const accept = useCallback((r) => {
    stateRef.current = r.state;
    setState(r.state);
    setView(r.view);
    if (r.savedAt !== undefined) setSavedAt(r.savedAt);
    if (!userRef.current) guestStore.save(r.state);
  }, []);

  // contenu public du scénario (journaux, cartes, glossaire…)
  useEffect(() => {
    api
      .scenario()
      .then(setScenario)
      .catch((e) => setError(e.message));
  }, [attempt]);

  // (re)charge la partie quand on se connecte ou se déconnecte
  useEffect(() => {
    if (!ready) return;
    setLoading(true);
    const p = user ? api.getGame() : api.evaluate(guestStore.load());
    p.then((r) => {
      accept(r);
      setError(null);
      if (!user) setSavedAt(null);
    })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [user, ready, accept, attempt]);

  /** Relance le chargement après une erreur réseau (bouton « Réessayer »). */
  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  /** Envoie une action ; les appels sont mis en file pour garder l'ordre des clics. */
  const dispatch = useCallback(
    (action) => {
      const run = async () => {
        setBusy(true);
        try {
          const r = await api.action(action, userRef.current ? undefined : stateRef.current);
          accept(r);
          r.events.forEach((e) => notify(e.kind, e.text));
          const kinds = r.events.map((e) => e.kind);
          const top = SOUND_FOR.find((k) => kinds.includes(k));
          if (top) sfx.play(top);
          if (!userRef.current) r.milestones.forEach((m) => guestStore.addSnapshot(m, r.state));
          if (r.milestones.includes('acte II terminé')) setCine('act2');
          else if (r.milestones.includes('rapport signé')) setCine('act1');
          return r;
        } catch (e) {
          notify('error', e.message);
          sfx.play('error');
          return null;
        } finally {
          setBusy(false);
        }
      };
      const p = queue.current.then(run);
      queue.current = p.catch(() => null);
      return p;
    },
    [accept, notify],
  );

  /** Revient à un point de restauration (serveur si connecté, navigateur sinon). */
  const restore = useCallback(
    async (snapshot) => {
      try {
        const keep = Object.fromEntries(KEEP.map((k) => [k, stateRef.current?.[k]]));
        const r = userRef.current ? await api.restore(snapshot.id) : await api.evaluate({ ...snapshot.state, ...keep });
        accept(r);
        notify('success', `Partie restaurée : ${snapshot.label}.`);
        return true;
      } catch (e) {
        notify('error', e.message);
        return false;
      }
    },
    [accept, notify],
  );

  /** Cinématiques : 'intro' (briefing), 'act1' et 'act2' (fin de chaque acte). */
  const playCine = useCallback((name) => setCine(name), []);
  const closeCine = useCallback(() => {
    setCine((c) => {
      if (c === 'prologue') markPrologueSeen();
      return null;
    });
  }, []);

  const value = useMemo(
    () => ({
      scenario,
      state,
      view,
      savedAt,
      loading,
      error,
      busy,
      dispatch,
      restore,
      retry,
      cine,
      playCine,
      closeCine,
    }),
    [scenario, state, view, savedAt, loading, error, busy, dispatch, restore, retry, cine, playCine, closeCine],
  );
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame doit être utilisé dans <GameProvider>');
  return ctx;
}
