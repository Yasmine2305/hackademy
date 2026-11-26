import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useGame } from '../../context/GameContext.jsx';
import { routeFor } from '../../routes.js';
import { music, sfx } from '../../services/sound.js';

/**
 * Chef d'orchestre : choisit l'ambiance musicale selon la page et l'état du jeu.
 *   accueil, académie, profil… → calm      missions, centre, terminal → tension
 *   mode Crise en cours        → crisis    cinématique                 → cine
 * (le prologue pilote lui-même la musique)
 * Ajoute aussi un léger clic sonore sur les boutons et les liens.
 */
export default function Soundtrack() {
  const { pathname } = useLocation();
  const { cine, view } = useGame();
  const route = routeFor(pathname);

  useEffect(() => {
    if (cine === 'prologue') return;
    let mood = 'calm';
    if (cine) mood = 'cine';
    else if (route?.inCase || route?.section === 'terminal') {
      const crisisOn = view.mode === 'crise' && !view.complete && !view.crisis?.expired;
      mood = crisisOn && route?.act !== 2 ? 'crisis' : 'tension';
    }
    music.setMood(mood, mood === 'cine' ? 1.5 : 4);
  }, [cine, route, view.mode, view.complete, view.crisis?.expired]);

  useEffect(() => {
    const onClick = (e) => {
      if (e.target.closest?.('button, a, [role="radio"]')) sfx.play('click');
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  return null;
}
