import { Link } from 'react-router-dom';
import { useGame } from '../context/GameContext.jsx';
import { LESSONS } from '../academy/lessons.jsx';
import { ICONS } from '../assets/pixels.js';
import { PageHead, Pane, PixelIcon } from '../components/ui/ui.jsx';

/** Catalogue de l'Académie : 8 cours courts, chacun validé par un quiz corrigé par le serveur. */
export default function Academie() {
  const { scenario, view } = useGame();
  const done = view.lessons.length;
  const pct = Math.round((done / LESSONS.length) * 100);
  // cours conseillés : ceux des missions où le joueur a fait au moins 2 erreurs
  const advised = new Set(
    Object.entries(scenario.lessonFor)
      .filter(([m]) => (view.errM[m] || 0) >= 2)
      .map(([, l]) => l),
  );

  return (
    <main id="main">
      <div className="wrap">
        <PageHead
          title="Académie"
          crumb="academie"
          tlp="green"
          lead="Huit cours de cinq minutes pour comprendre ce que vous faites sur le terrain. Chaque quiz réussi rapporte un jeton d’indice gratuit."
        />
        <div className="kpi">
          <div>
            cours validés
            <b>
              {done}
              <small>/{LESSONS.length}</small>
            </b>
          </div>
          <div>
            jetons d’indice
            <b>{view.tokens}</b>
          </div>
          <div>
            progression
            <b>
              {pct}
              <small>%</small>
            </b>
          </div>
          <div>
            grade<b style={{ fontSize: 20 }}>{view.level.name}</b>
          </div>
        </div>
        {advised.size > 0 && (
          <div className="toast warn" role="status">
            <p>
              <b className="c-a m">FORMATION CONSEILLÉE.</b> Vous avez buté sur une mission : les cours marqués «
              conseillé » expliquent ce qu’il fallait voir.
            </p>
          </div>
        )}
        <div className="acad">
          {LESSONS.map((l, i) => {
            const meta = scenario.academy[l.id];
            const ok = view.lessons.includes(l.id);
            return (
              <Link
                key={l.id}
                to={`/academie/${l.id}`}
                className={`lcard${ok ? ' ok' : ''}${advised.has(l.id) ? ' adv' : ''}`}
              >
                <span className="lnum">{String(i + 1).padStart(2, '0')}</span>
                <PixelIcon rows={ICONS[l.icon]} size={36} color={ok ? 'var(--green)' : 'var(--cyan)'} />
                <h3>{meta.title}</h3>
                <p>{l.goals[0]}.</p>
                <span className="lmeta">
                  <span>{l.level}</span>
                  <span>{l.minutes} min</span>
                  {meta.mission && <span>mission {meta.mission}</span>}
                </span>
                <span className={`st ${ok ? 'ok' : advised.has(l.id) ? 'run' : 'todo'}`}>
                  {ok ? 'VALIDÉ' : advised.has(l.id) ? 'CONSEILLÉ' : 'À SUIVRE'}
                </span>
              </Link>
            );
          })}
        </div>
        <div className="grid g-2" style={{ marginTop: 24 }}>
          <Pane title="comment ça marche">
            <ul className="chk">
              <li>
                <b>[1]</b>Lisez le cours et manipulez le labo interactif.
              </li>
              <li>
                <b>[2]</b>Répondez au quiz : le serveur corrige et explique chaque réponse.
              </li>
              <li>
                <b>[3]</b>Tout juste ? Le cours est validé et vous gagnez un jeton d’indice (indice gratuit en mission).
              </li>
            </ul>
          </Pane>
          <Pane title="pour aller plus loin">
            <p style={{ fontSize: 15 }}>
              Mettez vos connaissances à l’épreuve dans le <Link to="/terminal">terminal de srv-03</Link> : six flags y
              sont cachés, à trouver avec de vraies commandes Linux.
            </p>
          </Pane>
        </div>
      </div>
    </main>
  );
}
