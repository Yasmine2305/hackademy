import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useGame } from '../context/GameContext.jsx';
import Scene from '../components/three/Scene.jsx';
import Hexdump from '../components/ui/Hexdump.jsx';
import { PageHead, Pane, Tlp } from '../components/ui/ui.jsx';
import { formatDuration } from '../utils/format.js';

/** Rapport final de l'acte II : attribution (opérateur NYX) et confinement. */
export default function RapportRiposte() {
  const { scenario, state, view, playCine } = useGame();
  const { user } = useAuth();
  const a2 = view.act2;

  if (!a2.complete) {
    const missing = 12 - a2.count;
    return (
      <main id="main">
        <div className="wrap">
          <PageHead
            title="Rapport final"
            crumb="rapport/riposte"
            tlp="red"
            lead="Le rapport d’attribution se débloque quand le paquet 0x9C41 est complet."
          />
          <Pane title="paquet 0x9C41 · réponse du serveur C2">
            <div style={{ overflowX: 'auto' }}>
              <Hexdump header={scenario.act2.header} found={a2.found} big />
            </div>
            <p style={{ marginTop: 20 }}>
              {view.act2.unlocked
                ? `Il manque encore ${missing} octet${missing > 1 ? 's' : ''}, ou une décision à prendre dans les missions 4 à 6.`
                : 'Terminez d’abord l’acte I : le rapport #0417 doit être signé.'}
            </p>
            <div className="row" style={{ marginTop: 16 }}>
              <Link className="btn go" to={view.act2.unlocked ? '/centre/mission-4' : '/centre'}>
                {view.act2.unlocked ? 'Reprendre l’acte II' : 'Retour au centre'} <kbd>↵</kbd>
              </Link>
            </div>
          </Pane>
        </div>
      </main>
    );
  }

  const r = a2.report;
  const dur =
    state.finishedAt && state.finishedAt2
      ? formatDuration(Math.round((Date.parse(state.finishedAt2) - Date.parse(state.finishedAt)) / 1000))
      : '—';

  return (
    <main id="main">
      <div className="wrap">
        <PageHead
          title="Rapport final #0417-II"
          crumb="rapport/riposte"
          tlp="red"
          lead="L’intrusion est expliquée de bout en bout, et l’attaquant a perdu son accès."
        />
        <div className="grid g-rep">
          <article className="paper">
            <div className="tlpb">
              <Tlp level="red" />
            </div>
            <div className="m" style={{ fontSize: 12, color: 'var(--ink2)' }}>
              DEFENSYS · CENTRE D’OPÉRATIONS DE SÉCURITÉ · ATTRIBUTION
            </div>
            <h1>{r.title}</h1>
            <div className="meta">
              <div>
                référence<b>#0417-II</b>
              </div>
              <div>
                analyste<b>{user?.username || 'invité'}</b>
              </div>
              <div>
                vecteur<b>hameçonnage</b>
              </div>
              <div>
                statut<b style={{ color: 'var(--ink-green)' }}>CONFINÉ</b>
              </div>
            </div>
            <div className="reveal">
              <Scene type="word" opts={{ word: r.word }} label={`Les 12 octets du paquet 0x9C41 forment ${r.word}`} />
              <div className="rt">
                <div className="big">{r.word}</div>
                <small>
                  12 octets de la réponse du serveur de commande : l’agent obéissait à un opérateur nommé NYX.
                </small>
              </div>
            </div>
            <h3>Verdict</h3>
            <p>{r.verdict}</p>
            <h3>Correction par mission</h3>
            <table className="ptab">
              <thead>
                <tr>
                  <th>Mission</th>
                  <th>Résultat</th>
                  <th>Remarque</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>4 · Hameçonnage</td>
                  <td className="ok">4/4</td>
                  <td>{r.remarks.m4}</td>
                </tr>
                <tr>
                  <td>5 · Capture réseau</td>
                  <td className="ok">4/4</td>
                  <td>{r.remarks.m5}</td>
                </tr>
                <tr>
                  <td>6 · Confinement</td>
                  <td className="ok">4/4</td>
                  <td>{r.remarks.m6}</td>
                </tr>
              </tbody>
            </table>
            <h3>Chronologie complète</h3>
            <table className="ptab">
              <thead>
                <tr>
                  <th>Heure</th>
                  <th>ATT&amp;CK</th>
                  <th>Événement</th>
                </tr>
              </thead>
              <tbody>
                {r.timeline.map((t) => (
                  <tr key={t[1] + t[0]}>
                    <td>{t[0]}</td>
                    <td>{t[1]}</td>
                    <td>{t[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h3>Nouveaux indicateurs de compromission</h3>
            <table className="ptab">
              <tbody>
                {r.iocs.map((t) => (
                  <tr key={t[0]}>
                    <td>{t[0]}</td>
                    <td>{t[1]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h3>Recommandations</h3>
            <ul className="reco">
              {r.recommendations.map((t, i) => (
                <li key={i}>
                  <b>{String(i + 1).padStart(2, '0')}</b>
                  {t}
                </li>
              ))}
            </ul>
            <div className="sig">
              Analyste : {user?.username || 'invité'} · clôturé le {new Date(state.finishedAt2).toLocaleString('fr-FR')}
            </div>
            <div className="tlpb" style={{ paddingBottom: 0, marginBottom: -24 }}>
              <Tlp level="red" />
            </div>
          </article>
          <div className="stack">
            <Pane title="score acte II">
              <div className="score">
                {a2.score}
                <small>/100</small>
              </div>
              <div className="kv" style={{ marginTop: 16 }}>
                <div>
                  <span>octets</span>
                  <b>+100</b>
                </div>
                <div>
                  <span>indices ({a2.hintsUsed})</span>
                  <b className="c-a">−{(a2.hintsUsed - view.free.filter((f) => /^m[456]/.test(f)).length) * 5}</b>
                </div>
                <div>
                  <span>erreurs ({a2.errors})</span>
                  <b className="c-a">−{a2.errors * (view.mode === 'crise' ? 8 : 4)}</b>
                </div>
                <div>
                  <span>durée</span>
                  <b>{dur}</b>
                </div>
                <div>
                  <span>grade</span>
                  <b className="c-g">{view.level.name.toUpperCase()}</b>
                </div>
              </div>
            </Pane>
            <Pane title="actions">
              <div className="stack" style={{ gap: 8 }}>
                <button type="button" className="btn go" style={{ width: '100%' }} onClick={() => window.print()}>
                  Exporter en PDF
                </button>
                <button type="button" className="btn" style={{ width: '100%' }} onClick={() => playCine('act2')}>
                  Revoir la cinématique
                </button>
                <Link className="btn" style={{ width: '100%' }} to="/certificat">
                  Mon certificat
                </Link>
                <Link className="btn" style={{ width: '100%' }} to="/terminal">
                  Fouiller srv-03 (terminal)
                </Link>
              </div>
            </Pane>
          </div>
        </div>
      </div>
    </main>
  );
}
