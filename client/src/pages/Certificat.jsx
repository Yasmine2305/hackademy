import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useGame } from '../context/GameContext.jsx';
import { BADGE_ICONS, ICONS } from '../assets/pixels.js';
import { PageHead, Pane, PixelIcon } from '../components/ui/ui.jsx';

async function fingerprint(text) {
  if (!globalThis.crypto?.subtle) return '—';
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Certificat imprimable : se débloque avec l'acte I, s'enrichit avec l'acte II, l'Académie et le terminal. */
export default function Certificat() {
  const { user } = useAuth();
  const { scenario, state, view } = useGame();
  const name = user?.username || 'Analyste invité';
  const [hash, setHash] = useState('');
  const payload = JSON.stringify({
    name,
    xp: view.xp,
    level: view.level.name,
    a1: view.complete && view.score,
    a2: view.act2.complete && view.act2.score,
    at: state.finishedAt2 || state.finishedAt,
  });
  useEffect(() => {
    fingerprint(payload).then(setHash);
  }, [payload]);

  if (!view.complete) {
    return (
      <main id="main">
        <div className="wrap">
          <PageHead title="Certificat" crumb="certificat" tlp="green" lead="Votre certificat d’analyste se mérite." />
          <Pane title="verrouillé">
            <p>
              Terminez l’acte I (paquet 0x7F3A complet, {view.count}/12 octets pour l’instant) pour obtenir votre
              certificat. Il s’enrichira avec l’acte II, l’Académie et les flags du terminal.
            </p>
            <div className="row" style={{ marginTop: 16 }}>
              <Link className="btn go" to="/centre">
                Retour au centre
              </Link>
            </div>
          </Pane>
        </div>
      </main>
    );
  }

  const date = new Date(state.finishedAt2 || state.finishedAt).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const skills = [
    [true, 'Analyse de journaux d’authentification'],
    [true, 'Décodage Base64 et ROT13'],
    [true, 'Chronologie MITRE ATT&CK'],
    [view.act2.complete, 'Analyse d’un hameçonnage'],
    [view.act2.complete, 'Lecture d’une capture réseau'],
    [view.act2.complete, 'Confinement d’un incident'],
  ];

  return (
    <main id="main">
      <div className="wrap">
        <PageHead
          title="Certificat"
          crumb="certificat"
          tlp="green"
          lead="Imprimez-le ou enregistrez-le en PDF : il résume ce que vous savez faire."
        />
        <article className="cert" aria-label={`Certificat de ${name}`}>
          <div className="certin">
            <div className="certh">
              <span className="logo-p">
                HACK<i>A</i>DEMY
              </span>
              <span>DOSSIER #0417 · THE MISSING PACKET</span>
            </div>
            <small className="certk">certificat de compétences</small>
            <p className="certname">{name}</p>
            <p className="certl">
              a mené l’enquête sur l’incident #0417 de Defensys
              {view.act2.complete
                ? ', identifié l’opérateur NYX et confiné l’attaque'
                : ' et signé le rapport d’incident'}
              , au grade de <b>{view.level.name}</b>.
            </p>
            <div className="certs">
              <div>
                acte I<b>{view.score}</b>
                <small>{view.mode === 'crise' ? 'mode crise' : 'sur 100'}</small>
              </div>
              <div>
                acte II<b>{view.act2.complete ? view.act2.score : '—'}</b>
                <small>sur 100</small>
              </div>
              <div>
                cours<b>{view.lessons.length}</b>
                <small>sur 8</small>
              </div>
              <div>
                flags<b>{view.flags.length}</b>
                <small>sur 6</small>
              </div>
              <div>
                XP<b>{view.xp}</b>
                <small>{view.level.name}</small>
              </div>
            </div>
            <ul className="certsk">
              {skills.map(([ok, t]) => (
                <li key={t} className={ok ? 'ok' : ''}>
                  <b>{ok ? '✔' : '·'}</b> {t}
                </li>
              ))}
            </ul>
            <div className="certb" aria-label="Badges obtenus">
              {scenario.badges
                .filter(([id]) => view.badges.includes(id))
                .map(([id, label]) => (
                  <span key={id} title={label}>
                    <PixelIcon rows={ICONS[BADGE_ICONS[id]]} size={26} color="#067a47" />
                    {label}
                  </span>
                ))}
            </div>
            <div className="certf">
              <span>Délivré le {date}</span>
              <span className="certhash">empreinte SHA-256 · {hash.slice(0, 32)}…</span>
            </div>
          </div>
        </article>
        <div className="actions">
          <Link className="btn" to="/progression">
            Retour à la progression
          </Link>
          <button type="button" className="btn go" onClick={() => window.print()}>
            Imprimer / PDF
          </button>
        </div>
      </div>
    </main>
  );
}
