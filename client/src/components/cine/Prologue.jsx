import { useCallback, useEffect, useRef, useState } from 'react';
import { useGame } from '../../context/GameContext.jsx';
import { prefersReducedMotion } from '../../hooks/hooks.js';
import { music, sfx, unlock } from '../../services/sound.js';
import { holdStage, releaseStage } from '../../utils/stageHold.js';

/**
 * Prologue « comme au cinéma », joué à chaque visite.
 *
 *   0. Écran titre : « appuyez sur une touche » (ce geste autorise le son).
 *   1. Cold open, côté attaquant : la nuit du 12 mars, un terminal dans le noir.
 *   2. L'exfiltration : pluie d'octets, archive qui part.
 *   3. La signature : « NYX », l'historique effacé, silence.
 *   4. Coupure brutale : l'alarme au SOC, 08:31.
 *   5. La mission : douze octets ont survécu.
 *   6. Titre : HACKADEMY · THE MISSING PACKET.
 *
 * Tout est rythmé par une seule horloge (CUES), synchronisée avec la musique et les effets.
 */

/** Ligne de terminal tapée caractère par caractère. */
function Typed({ text, speed = 38, delay = 0, onDone, className = '' }) {
  const [n, setN] = useState(0);
  const [go, setGo] = useState(delay === 0);
  useEffect(() => {
    if (go) return undefined;
    const t = setTimeout(() => setGo(true), delay);
    return () => clearTimeout(t);
  }, [go, delay]);
  useEffect(() => {
    if (!go) return undefined;
    if (n >= text.length) {
      onDone?.();
      return undefined;
    }
    const t = setTimeout(
      () => {
        setN((v) => v + 1);
        if (text[n] !== ' ') sfx.play('key');
      },
      speed + Math.random() * speed * 0.8,
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go, n, text, speed]);
  if (!go) return null;
  return (
    <div className={className}>
      {text.slice(0, n)}
      {n < text.length && <i className="pcur">▌</i>}
    </div>
  );
}

/** Pluie d'octets hexadécimaux (canvas), pour la scène d'exfiltration. */
function HexRain({ color = '#3dffa0' }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    const g = c.getContext('2d');
    let raf;
    const size = 15;
    const resize = () => {
      c.width = c.clientWidth;
      c.height = c.clientHeight;
    };
    resize();
    const cols = Math.ceil(c.width / (size * 1.6));
    const drops = Array.from({ length: cols }, () => Math.random() * -40);
    const hex = '0123456789abcdef';
    const draw = () => {
      g.fillStyle = 'rgba(1, 3, 8, 0.16)';
      g.fillRect(0, 0, c.width, c.height);
      g.font = `600 ${size}px JetBrains Mono, monospace`;
      drops.forEach((y, i) => {
        const ch = hex[(Math.random() * 16) | 0] + hex[(Math.random() * 16) | 0];
        g.fillStyle = Math.random() < 0.04 ? '#ffc23d' : color;
        g.globalAlpha = 0.35 + Math.random() * 0.6;
        g.fillText(ch, i * size * 1.6, y * size);
        drops[i] = y * size > c.height && Math.random() > 0.97 ? 0 : y + 0.55;
      });
      g.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };
    draw();
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [color]);
  return <canvas ref={ref} className="hexrain" aria-hidden="true" />;
}

/** Barre de progression d'un transfert. */
function Upload() {
  const [p, setP] = useState(0);
  useEffect(() => {
    if (p >= 100) return undefined;
    const t = setTimeout(() => setP((v) => Math.min(100, v + 1 + Math.random() * 4)), 70);
    return () => clearTimeout(t);
  }, [p]);
  const pct = Math.floor(p);
  return (
    <div className="pup">
      <div>
        clients.tgz <span>→ 198.51.100.23</span>
      </div>
      <div className="pbar">
        <i style={{ width: `${pct}%` }} />
      </div>
      <div className="pnum">
        {pct} % · {((pct / 100) * 412).toFixed(0)} Mo / 412 Mo
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Scènes                                                              */
/* ------------------------------------------------------------------ */
function SceneAttacker() {
  const [step, setStep] = useState(0);
  return (
    <div className="pterm">
      <div className="ptbar">nyx@void — ~</div>
      <Typed
        className="pl"
        text="nyx@void:~$ hydra -l root -P mots.txt ssh://srv-03.defensys.fr"
        onDone={() => setStep(1)}
      />
      {step >= 1 && (
        <>
          <div className="pl dim">[22][ssh] srv-03 · root : échec</div>
          <div className="pl dim">[22][ssh] srv-03 · root : échec</div>
          <div className="pl dim">[22][ssh] srv-03 · root : échec</div>
          <Typed
            className="pl"
            delay={900}
            text="nyx@void:~$ ssh svc-backup@srv-03.defensys.fr"
            onDone={() => setStep(2)}
          />
        </>
      )}
      {step >= 2 && (
        <>
          <Typed className="pl" delay={500} speed={90} text="mot de passe : ••••••••••••" onDone={() => setStep(3)} />
        </>
      )}
      {step >= 3 && <div className="pl ok">Bienvenue sur srv-03.</div>}
    </div>
  );
}

function SceneExfil() {
  return (
    <>
      <HexRain />
      <div className="pexfil">
        <Typed className="pl" speed={24} text="svc-backup@srv-03:~$ tar czf /tmp/.b.tgz /var/backups/clients" />
        <Upload />
      </div>
    </>
  );
}

function SceneSignature() {
  return (
    <div className="psig">
      <Typed className="pl" speed={55} text="svc-backup@srv-03:~$ shred -u ~/.bash_history" />
      <div className="pnyx" data-text="NYX">
        NYX
      </div>
    </div>
  );
}

function SceneAlarm() {
  return (
    <div className="palarm">
      <div className="psweep" aria-hidden="true" />
      <div className="ploc">08:31 · SOC Defensys · Tunis</div>
      <div className="pal">ALERTE · PRIORITÉ 1</div>
      <div className="plog">kernel: nf_conntrack: flow 10.0.3.3 → 198.51.100.23 id=0x7f3a lost</div>
    </div>
  );
}

function ScenePacket() {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= 12) return undefined;
    const t = setTimeout(() => {
      setN((v) => v + 1);
      sfx.play('key');
    }, 260);
    return () => clearTimeout(t);
  }, [n]);
  return (
    <div className="ppkt">
      <small>paquet 0x7F3A · 12 octets manquants</small>
      <div>
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} className={i < n ? 'on' : ''}>
            ??
          </span>
        ))}
      </div>
    </div>
  );
}

function SceneTitle() {
  return (
    <div className="ptitle">
      <div className="plogo">
        HACK<i>A</i>DEMY
      </div>
      <div className="psub">THE MISSING PACKET</div>
      <div className="pcase">dossier #0417</div>
    </div>
  );
}

/** Horloge du film (secondes) : scène, sous-titre, effets et ambiance. */
const SCENES = [
  [0, 'black'],
  [5, 'attacker'],
  [21, 'exfil'],
  [32, 'signature'],
  [39.5, 'alarm'],
  [46, 'packet'],
  [58.5, 'title'],
];
const SUBS = [
  [1.2, 'loc', 'Quelque part · 12 mars 2026 · 23:38'],
  [6.5, 'nyx', 'Ils dorment. Leurs serveurs, eux, ne dorment jamais.'],
  [13, 'nyx', 'Il suffisait d’un seul mot de passe.'],
  [19, null, ''],
  [22.5, 'nyx', 'Quatre mille clients. Quarante secondes.'],
  [27, 'nyx', 'Un paquet s’est perdu en route. Aucune importance.'],
  [32.5, 'nyx', 'Personne ne saura jamais que nous étions là.'],
  [37.5, null, ''],
  [41.5, 'voice', 'Ils ont effacé leurs traces.'],
  [44, 'voice', 'Presque toutes.'],
  [47, 'voice', 'Douze octets ont survécu.'],
  [51, 'voice', 'Un paquet que personne n’a jamais reçu.'],
  [54.5, 'voice', 'Retrouvez-les. Remontez jusqu’à eux.'],
  [58, null, ''],
];
const SOUND_CUES = [
  [0, () => music.setMood('cine', 4)],
  [0.3, () => sfx.play('whisper')],
  [4.6, () => sfx.play('hit')],
  [18.5, () => sfx.play('impact')],
  [21, () => sfx.play('whoosh')],
  [31.5, () => sfx.play('glitch')],
  [33.5, () => sfx.play('glitch')],
  [35, () => sfx.play('riser')],
  [38.2, () => music.duck(0, 0.4)],
  [
    39.5,
    () => {
      music.setMood('tension', 1);
      sfx.play('impact');
      sfx.play('alarm');
    },
  ],
  [40.5, () => music.unduck(2)],
  [46, () => sfx.play('heartbeat')],
  [55.5, () => sfx.play('riser')],
  [
    58.5,
    () => {
      music.setMood('calm', 6);
      sfx.play('reveal');
    },
  ],
];
const LENGTH = 66;

export default function Prologue() {
  const { cine, closeCine } = useGame();
  const open = cine === 'prologue';
  const [phase, setPhase] = useState('gate'); // gate | film
  const [t, setT] = useState(0);
  const start = useRef(0);
  const fired = useRef(new Set());
  const skipBtn = useRef(null);
  const gateBtn = useRef(null);
  const reduced = prefersReducedMotion();

  // à chaque ouverture : écran titre (ou directement le film si le son est déjà autorisé par un clic)
  useEffect(() => {
    if (!open) return undefined;
    holdStage();
    setPhase('gate');
    setT(0);
    fired.current = new Set();
    document.body.style.overflow = 'hidden';
    gateBtn.current?.focus();
    return () => {
      document.body.style.overflow = '';
      music.unduck(1);
      releaseStage();
    };
  }, [open]);

  const begin = useCallback(() => {
    unlock();
    if (reduced) {
      setT(SCENES.at(-1)[0] + 1);
      setPhase('film');
      sfx.play('reveal');
      return;
    }
    start.current = performance.now();
    setPhase('film');
    setTimeout(() => skipBtn.current?.focus(), 50);
  }, [reduced]);

  const finish = useCallback(() => {
    music.unduck(1);
    if (music.mood === 'cine') music.setMood('calm', 3);
    closeCine();
  }, [closeCine]);

  // horloge du film
  useEffect(() => {
    if (!open || phase !== 'film' || reduced) return undefined;
    let raf;
    const tick = () => {
      const now = (performance.now() - start.current) / 1000;
      setT(now);
      SOUND_CUES.forEach(([at, fn], i) => {
        if (now >= at && !fired.current.has(i)) {
          fired.current.add(i);
          try {
            fn();
          } catch {
            /* audio indisponible */
          }
        }
      });
      if (now < LENGTH) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [open, phase, reduced]);

  // clavier : n'importe quelle touche lance le film ; Échap le passe ; Entrée à la fin pour entrer
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (phase === 'gate') {
        if (e.key === 'Escape') finish();
        else if (!['Tab', 'Shift'].includes(e.key)) {
          e.preventDefault();
          begin();
        }
      } else if (e.key === 'Escape' || (e.key === 'Enter' && t >= LENGTH - 3)) {
        e.preventDefault();
        finish();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, phase, t, begin, finish]);

  if (!open) return null;

  if (phase === 'gate') {
    return (
      <div className="prologue gate" role="dialog" aria-modal="true" aria-label="Écran titre">
        <div className="pgrain" aria-hidden="true" />
        <div className="pgate">
          <div className="plogo small">
            HACK<i>A</i>DEMY
          </div>
          <p className="pwarn">🎧 Montez le son. Cette histoire s’écoute.</p>
          <button ref={gateBtn} type="button" className="ppress" onClick={begin}>
            Appuyez sur une touche pour commencer
          </button>
        </div>
        <button type="button" className="pskip" onClick={finish}>
          Passer l’introduction <kbd>Échap</kbd>
        </button>
      </div>
    );
  }

  const scene = [...SCENES].reverse().find(([at]) => t >= at)?.[1] ?? 'black';
  const sub = [...SUBS].reverse().find(([at]) => t >= at);
  const ended = t >= LENGTH - 3;

  return (
    <div className={`prologue film s-${scene}`} role="dialog" aria-modal="true" aria-label="Prologue">
      <div className="pscreen">
        <div className="pstage" key={scene}>
          {scene === 'attacker' && <SceneAttacker />}
          {scene === 'exfil' && <SceneExfil />}
          {scene === 'signature' && <SceneSignature />}
          {scene === 'alarm' && <SceneAlarm />}
          {scene === 'packet' && <ScenePacket />}
          {scene === 'title' && <SceneTitle />}
        </div>
        {sub && sub[1] && (
          <p key={sub[0]} className={`psubt ${sub[1]}`} aria-live="polite">
            {sub[2]}
          </p>
        )}
      </div>
      <div className="pvig" aria-hidden="true" />
      <div className="pgrain" aria-hidden="true" />
      <div className="pbars" aria-hidden="true">
        <i />
        <i />
      </div>
      <div className="pctl">
        <div className="pprog" aria-hidden="true">
          <i style={{ width: `${Math.min(100, (t / LENGTH) * 100)}%` }} />
        </div>
        <button ref={skipBtn} type="button" className={`btn sm${ended ? ' go' : ''}`} onClick={finish}>
          {ended ? 'Entrer dans le SOC' : 'Passer'} <kbd>{ended ? '↵' : 'Échap'}</kbd>
        </button>
      </div>
    </div>
  );
}
