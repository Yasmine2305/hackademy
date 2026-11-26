import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '../../context/GameContext.jsx';
import { prefersReducedMotion } from '../../hooks/hooks.js';
import { sfx } from '../../services/sound.js';

/** Texte tapé lettre par lettre (avec un léger bruit de clavier). */
function Type({ text, speed = 22, className }) {
  const [n, setN] = useState(prefersReducedMotion() ? text.length : 0);
  useEffect(() => {
    if (n >= text.length) return undefined;
    const t = setTimeout(() => {
      setN((v) => v + 1);
      if (n % 3 === 0) sfx.play('key');
    }, speed);
    return () => clearTimeout(t);
  }, [n, text, speed]);
  return (
    <div className={className}>
      {text.slice(0, n)}
      {n < text.length && <i className="cur">▌</i>}
    </div>
  );
}

/** Un mot qui se révèle octet par octet : hexadécimal d'abord, puis ASCII. */
function Bytes({ word, label }) {
  const [n, setN] = useState(prefersReducedMotion() ? word.length : 0);
  useEffect(() => {
    if (n >= word.length) return undefined;
    const t = setTimeout(() => {
      setN((v) => v + 1);
      sfx.play('byte');
    }, 170);
    return () => clearTimeout(t);
  }, [n, word]);
  return (
    <div className="cbytes">
      <small>{label}</small>
      <div className="crow">
        {[...word].map((c, i) => (
          <span key={i} className={i < n ? 'ok' : ''}>
            {i < n ? c.charCodeAt(0).toString(16) : '??'}
          </span>
        ))}
      </div>
      <div className="cword" data-text={word}>
        {[...word].map((c, i) => (
          <span key={i} className={i < n ? 'on' : ''}>
            {i < n ? c : '·'}
          </span>
        ))}
      </div>
    </div>
  );
}

function Glitch({ children, className = '' }) {
  useEffect(() => sfx.play('glitch'), []);
  return (
    <div className={`cglitch ${className}`} data-text={children}>
      {children}
    </div>
  );
}

/** Scénarios : chaque étape a une durée (ms) et un rendu. */
function scenesFor(name, view) {
  const crisis = view.mode === 'crise';
  if (name === 'intro')
    return [
      [
        2600,
        () => (
          <>
            <Type className="cl dim" text="13/03 08:31:00  soc-defensys  ALERTE · priorité 1" />
            <Type
              className="cl red"
              speed={14}
              text="kernel: nf_conntrack: flow 10.0.3.3 -> 198.51.100.23 id=0x7f3a lost"
            />
          </>
        ),
      ],
      [2200, () => <Glitch className="big">THE MISSING PACKET</Glitch>],
      [
        3000,
        () => (
          <>
            <div className="cpkt">
              {Array.from({ length: 12 }, (_, i) => (
                <span key={i} style={{ animationDelay: `${i * 0.08}s` }}>
                  ??
                </span>
              ))}
            </div>
            <Type className="cl" text="Douze octets ont disparu. Chaque preuve vous en rend un." />
          </>
        ),
      ],
      [
        2600,
        () =>
          crisis ? (
            <>
              <Glitch className="big red">MODE CRISE</Glitch>
              <Type className="cl red" text="15:00 au chrono. Pas d’indice. Chaque erreur coûte double." />
            </>
          ) : (
            <>
              <div className="ccase">DOSSIER #0417</div>
              <Type className="cl" text="Analyste, à vous de jouer." />
            </>
          ),
      ],
    ];
  if (name === 'act1')
    return [
      [3200, () => <Bytes word="EXFIL:BACKUP" label="paquet 0x7F3A · 12/12 octets" />],
      [
        2600,
        () => (
          <>
            <Type className="cl" text="Les données clients sont parties par le compte de sauvegarde." />
            <Type className="cl dim" speed={30} text="Mais comment l’attaquant a-t-il eu le mot de passe ?" />
          </>
        ),
      ],
      [
        3000,
        () => (
          <>
            <Glitch className="big">ACTE II · RIPOSTE</Glitch>
            <Type className="cl green" text="Missions 4, 5 et 6 débloquées. Le rapport #0417 est signé." />
          </>
        ),
      ],
    ];
  return [
    [3200, () => <Bytes word="OPERATOR:NYX" label="paquet 0x9C41 · réponse du serveur C2" />],
    [2400, () => <Glitch className="huge red">NYX</Glitch>],
    [
      3400,
      () => (
        <>
          <Type className="cl green" text="Balise coupée. Accès révoqués. srv-03 en quarantaine." />
          <Type className="cl" speed={28} text="L’opérateur NYX a perdu la main. Dossier #0417 clos." />
          <div className="cstats">
            <span>
              acte I<b>{view.score}</b>
            </span>
            <span>
              acte II<b>{view.act2.score}</b>
            </span>
            <span>
              grade<b>{view.level.name}</b>
            </span>
          </div>
        </>
      ),
    ],
  ];
}

const AFTER = { intro: '/centre', act1: '/rapport', act2: '/rapport/riposte' };

/** Cinématique plein écran, jouée par-dessus le site. Échap ou « Passer » pour fermer. */
export default function Cinematic() {
  const { cine: raw, closeCine, view } = useGame();
  // le prologue a son propre composant (Prologue.jsx)
  const cine = raw === 'prologue' ? null : raw;
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const btn = useRef(null);
  const scenes = cine ? scenesFor(cine, view) : [];
  const last = step >= scenes.length - 1;
  const reduced = prefersReducedMotion();

  useEffect(() => {
    if (!cine) return undefined;
    setStep(reduced ? scenesFor(cine, view).length - 1 : 0);
    sfx.play(cine === 'intro' ? 'boot' : 'reveal');
    const prev = document.activeElement;
    btn.current?.focus();
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      prev?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cine]);

  const duration = scenes[step]?.[0];
  useEffect(() => {
    if (!cine || reduced || last || !duration) return undefined;
    const t = setTimeout(() => setStep((s) => s + 1), duration);
    return () => clearTimeout(t);
  }, [cine, step, last, reduced, duration]);

  const finish = () => {
    const to = AFTER[cine];
    closeCine();
    if (to) navigate(to);
  };

  useEffect(() => {
    if (!cine) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') finish();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!cine) return null;
  // la fonction de rendu est appelée (et non montée comme composant) : les animations
  // de frappe ne redémarrent pas quand l'état du jeu change pendant la cinématique
  const render = scenes[Math.min(step, scenes.length - 1)][1];
  return (
    <div className={`cine c-${cine}`} role="dialog" aria-modal="true" aria-label="Cinématique">
      <div className="cscan" aria-hidden="true" />
      <div className="cstage" key={step}>
        {render()}
      </div>
      <div className="cbar">
        <div className="cdots" aria-hidden="true">
          {scenes.map((_, i) => (
            <i key={i} className={i <= step ? 'on' : ''} />
          ))}
        </div>
        <button ref={btn} type="button" className={`btn sm${last ? ' go' : ''}`} onClick={finish}>
          {last ? 'Continuer' : 'Passer'} <kbd>Échap</kbd>
        </button>
      </div>
    </div>
  );
}
