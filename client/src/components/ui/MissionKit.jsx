/* Éléments communs aux six pages de mission : onglets, indices, glossaire, objectif, formation, débriefing. */
import { Fragment } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useGame } from '../../context/GameContext.jsx';
import { Pane } from './ui.jsx';

const TABS = [
  ['/centre/mission-1', 1, 'journaux'],
  ['/centre/mission-2', 2, 'décodage'],
  ['/centre/mission-3', 3, 'chronologie'],
  ['/centre/mission-4', 4, 'hameçonnage'],
  ['/centre/mission-5', 5, 'capture'],
  ['/centre/mission-6', 6, 'riposte'],
];

/** Onglets de l'acte en cours (missions 1-3 ou 4-6). */
export function MissionTabs({ current }) {
  const { view } = useGame();
  const act = current > 3 ? 2 : 1;
  const tabs = TABS.filter(([, n]) => (act === 1 ? n <= 3 : n > 3));
  return (
    <nav className="mtabs" aria-label={`Missions de l’acte ${act === 1 ? 'I' : 'II'}`}>
      <span className="actlbl">acte {act === 1 ? 'I' : 'II'}</span>
      {tabs.map(([to, n, name]) => {
        const on = current === n;
        const cls = on ? 'on' : view.missions[n].solved ? 'done' : undefined;
        return (
          <NavLink key={n} to={to} className={cls} aria-current={on ? 'page' : undefined}>
            {n}:{name}
            {on ? '*' : ''}
            <small>{view.missions[n].done}/4</small>
          </NavLink>
        );
      })}
    </nav>
  );
}

/** Indices payants (ou payés avec un jeton de l'Académie). Le texte n'arrive du serveur qu'une fois l'indice pris. */
export function HintPane({ mission }) {
  const { scenario, view, dispatch, busy } = useGame();
  const counts = { ...scenario?.hintCounts, ...scenario?.act2?.hintCounts };
  const total = counts[mission] ?? 3;
  const used = view.hints[mission] || {};
  const crisis = view.mode === 'crise';

  if (crisis) {
    return (
      <Pane title="indices" right="mode crise">
        <p className="m c-r" style={{ fontSize: 13 }}>
          Pas d’indice en mode Crise. Vous êtes seul face à l’incident.
        </p>
      </Pane>
    );
  }

  return (
    <Pane title="indices" right={view.tokens ? `${view.tokens} jeton${view.tokens > 1 ? 's' : ''}` : undefined}>
      <div>
        {Array.from({ length: total }, (_, i) => {
          const text = used[i];
          const free = view.free.includes(`${mission}:${i}`);
          return (
            <div className="hint" key={i}>
              <div className="hintrow">
                <button
                  type="button"
                  aria-expanded={!!text}
                  disabled={busy && !text}
                  onClick={() => !text && dispatch({ type: 'useHint', mission, index: i })}
                >
                  Indice {i + 1}
                  <span>{text ? (free ? 'jeton' : 'utilisé') : '−5 pts'}</span>
                </button>
                {!text && view.tokens > 0 && (
                  <button
                    type="button"
                    className="tok"
                    disabled={busy}
                    onClick={() => dispatch({ type: 'useHint', mission, index: i, token: true })}
                    title="Utiliser un jeton gagné à l’Académie : indice gratuit"
                  >
                    jeton
                  </button>
                )}
              </div>
              {text && <p>{text}</p>}
            </div>
          );
        })}
      </div>
      {!view.tokens && (
        <p className="m c-m tokhelp">
          Astuce : chaque quiz réussi à l’<Link to="/academie">Académie</Link> rapporte un jeton d’indice gratuit.
        </p>
      )}
    </Pane>
  );
}

export function GlossPane({ terms }) {
  const { scenario, view } = useGame();
  if (view.mode === 'crise') return null;
  const g = { ...scenario?.glossary, ...scenario?.act2?.glossary };
  return (
    <Pane title="man glossaire">
      <dl className="gloss">
        {terms.map((k) => (
          <Fragment key={k}>
            <dt>{k}</dt>
            <dd>{g[k]}</dd>
          </Fragment>
        ))}
      </dl>
    </Pane>
  );
}

export function Objective({ n, children }) {
  const { view } = useGame();
  return (
    <Pane title="objectif" right={`${view.missions[n].done}/4 octets`}>
      <p>{children}</p>
    </Pane>
  );
}

/**
 * Formation recommandée : après deux erreurs sur une mission, on propose le cours qui correspond
 * (et on rappelle qu'il rapporte un jeton d'indice).
 */
export function TrainingPane({ n }) {
  const { scenario, view } = useGame();
  const lesson = scenario?.lessonFor?.[`m${n}`];
  const errors = view.errM[`m${n}`] || 0;
  if (!lesson || errors < 2 || view.missions[n].solved) return null;
  const passed = view.lessons.includes(lesson);
  const title = scenario.academy[lesson].title;
  return (
    <Pane title="formation recommandée" className="train" right={`${errors} erreurs`}>
      <p>
        Vous butez sur cette mission ? Le cours <b>« {title} »</b> explique exactement ce qu’il faut repérer, en 5
        minutes.
      </p>
      <Link className="btn go sm" to={`/academie/${lesson}`} style={{ marginTop: 12 }}>
        {passed ? 'Revoir le cours' : 'Suivre le cours (+1 jeton)'}
      </Link>
    </Pane>
  );
}

/** Débriefing envoyé par le serveur une fois la mission résolue. */
export function Debrief({ n }) {
  const { scenario, view } = useGame();
  const d = view.debrief[n];
  if (!d) return null;
  const lesson = scenario?.lessonFor?.[`m${n}`];
  return (
    <section className="pane debrief" aria-labelledby={`deb-${n}`}>
      <i className="led" />
      <i className="hl" />
      <h2 className="t" id={`deb-${n}`}>
        débriefing · mission {n}
      </h2>
      <div className="r">{d.errors ? `${d.errors} erreur${d.errors > 1 ? 's' : ''}` : 'sans faute'}</div>
      <div className="debg">
        <div>
          <b className="c-g">ce qu’il fallait voir</b>
          <p>{d.seen}</p>
        </div>
        <div>
          <b className="c-a">le piège classique</b>
          <p>{d.trap}</p>
        </div>
        <div>
          <b className="c-c">le geste du pro</b>
          <p>{d.pro}</p>
        </div>
      </div>
      {lesson && (
        <p className="m c-m" style={{ fontSize: 13, marginTop: 14 }}>
          Pour aller plus loin : <Link to={`/academie/${lesson}`}>{scenario.academy[lesson].title}</Link>
        </p>
      )}
    </section>
  );
}

/** Garde de l'acte II : tant que le paquet 0x7F3A n'est pas complet, on renvoie vers l'acte I. */
export function Act2Gate({ children }) {
  const { view } = useGame();
  if (view.act2.unlocked) return children;
  return (
    <main id="main">
      <div className="wrap" style={{ padding: '64px 0' }}>
        <div className="pane locked">
          <i className="led" />
          <i className="hl" />
          <h2 className="t">acte II · verrouillé</h2>
          <h1 style={{ fontSize: 34, marginTop: 8 }}>Riposte</h1>
          <p style={{ marginTop: 12, maxWidth: 640 }}>
            L’acte II commence quand le paquet 0x7F3A est complet. Il vous manque encore {12 - view.count} octet
            {12 - view.count > 1 ? 's' : ''} dans l’acte I.
          </p>
          <div className="row" style={{ marginTop: 20 }}>
            <Link className="btn go" to="/centre">
              Retour au centre
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
