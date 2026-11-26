import { useEffect, useRef, useState } from 'react';
import { useGame } from '../../context/GameContext.jsx';
import { Cells } from '../ui/ui.jsx';
import { Countdown } from '../ui/Countdown.jsx';

/** Rail de réassemblage : le paquet de l'acte en cours, toujours visible pendant l'enquête. */
export default function Rail({ act = 1 }) {
  const { view } = useGame();
  const two = act === 2 && view.act2.unlocked;
  const found = two ? view.act2.found : view.found;
  const count = two ? view.act2.count : view.count;
  const score = two ? view.act2.score : view.score;
  const prev = useRef(null);
  const [fresh, setFresh] = useState([]);

  // fait « sauter » les octets qui viennent d'être restaurés
  useEffect(() => {
    const now = found.map(Boolean);
    if (prev.current && prev.current.length === now.length) {
      const gained = now.map((v, i) => (v && !prev.current[i] ? i : -1)).filter((i) => i >= 0);
      if (gained.length) {
        setFresh(gained);
        const t = setTimeout(() => setFresh([]), 700);
        prev.current = now;
        return () => clearTimeout(t);
      }
    }
    prev.current = now;
    return undefined;
  }, [found]);

  return (
    <div className={`rail${two ? ' act2' : ''}${view.mode === 'crise' ? ' crisis' : ''}`}>
      <div className="wrap">
        <span className="lbl">paquet {two ? '0x9C41' : '0x7F3A'}</span>
        <Cells found={found} fresh={fresh} />
        <span className="ascii">{found.map((f, i) => (f ? f.ch : <em key={i}>·</em>))}</span>
        {view.mode === 'crise' && !two && <Countdown />}
        <span className="cnt">
          {count}/12 octets · {score} pts
        </span>
      </div>
    </div>
  );
}
