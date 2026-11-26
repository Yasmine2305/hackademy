import { useEffect, useState } from 'react';
import { useGame } from '../../context/GameContext.jsx';

/** Compte à rebours du mode Crise (15 minutes pour l'acte I). */
export function useCountdown() {
  const { view, state } = useGame();
  const deadline = view.crisis?.deadline ? Date.parse(view.crisis.deadline) : null;
  const done = Boolean(state.finishedAt);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!deadline || done) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [deadline, done]);
  if (!deadline) return null;
  const end = done ? Date.parse(state.finishedAt) : now;
  const left = Math.max(0, Math.round((deadline - end) / 1000));
  return { left, expired: left === 0 && !view.crisis.onTime, done, onTime: view.crisis.onTime };
}

export function Countdown() {
  const c = useCountdown();
  if (!c) return null;
  const mm = String(Math.floor(c.left / 60)).padStart(2, '0');
  const ss = String(c.left % 60).padStart(2, '0');
  const cls = c.done ? (c.onTime ? 'ok' : 'late') : c.left < 120 ? 'hot' : '';
  return (
    <span className={`cdown ${cls}`} role="timer" aria-label={`Mode Crise : ${mm} minutes ${ss} secondes restantes`}>
      <b>CRISE</b> {c.done ? (c.onTime ? 'tenu ×1,5' : 'délai dépassé') : c.expired ? 'délai dépassé' : `${mm}:${ss}`}
    </span>
  );
}
