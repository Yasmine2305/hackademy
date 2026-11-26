import { Link } from 'react-router-dom';
import { useGame } from '../context/GameContext.jsx';
import { useClock } from '../hooks/hooks.js';
import { hhmm } from '../utils/format.js';
import Scene from '../components/three/Scene.jsx';
import Hexdump from '../components/ui/Hexdump.jsx';
import { PageHead, Pane } from '../components/ui/ui.jsx';
import { Countdown } from '../components/ui/Countdown.jsx';

const MISSIONS = [
  [1, '/centre/mission-1', 'Analyser les journaux', 'less + grep'],
  [2, '/centre/mission-2', 'Décoder le message', 'CyberChef'],
  [3, '/centre/mission-3', 'Reconstituer l’attaque', 'MITRE ATT&CK'],
];
const MISSIONS2 = [
  [4, '/centre/mission-4', 'Démasquer l’hameçonnage', 'en-têtes mail'],
  [5, '/centre/mission-5', 'Lire la capture réseau', 'Wireshark'],
  [6, '/centre/mission-6', 'Confiner l’incident', 'iptables'],
];

function MissionList({ list, view, locked }) {
  return (
    <div className="ml">
      {list.map(([n, to, title, tool]) => {
        const m = view.missions[n];
        const st = locked
          ? ['todo', 'VERROUILLÉE']
          : m.solved
            ? ['ok', 'RÉSOLUE']
            : m.done
              ? ['run', 'EN COURS']
              : ['todo', 'À FAIRE'];
        const body = (
          <>
            <span className="num">0{n}</span>
            <span>
              <h3>{title}</h3>
              <small>
                {tool} · {m.done}/4 octets
              </small>
            </span>
            <span className={`st ${st[0]}`}>{st[1]}</span>
          </>
        );
        return locked ? (
          <div key={n} className="mlock" aria-disabled="true">
            {body}
          </div>
        ) : (
          <Link key={n} to={to}>
            {body}
          </Link>
        );
      })}
    </div>
  );
}

export default function Centre() {
  const { scenario, state, view } = useGame();
  const clock = useClock(state.startedAt, state.finishedAt);
  const missing = 12 - view.count;
  const log = state.log.length
    ? state.log
    : [{ at: null, kind: 'système', text: 'en attente : acceptez la mission dans le briefing' }];

  return (
    <main id="main">
      <div className="wrap">
        <PageHead
          title="Centre d’opérations"
          crumb="centre"
          tlp="amber"
          lead="Le paquet 0x7F3A est votre tableau de preuves. Résolvez les missions pour le réassembler."
        />
        <div className="kpi">
          <div>
            score provisoire
            <b>
              {view.score}
              <small>/{view.mode === 'crise' ? 150 : 100}</small>
            </b>
          </div>
          <div>
            octets restaurés
            <b>
              {view.count}
              <small>/12</small>
            </b>
          </div>
          <div>
            {view.act2.unlocked ? 'paquet 0x9C41' : 'indices utilisés'}
            <b>
              {view.act2.unlocked ? view.act2.count : view.hintsUsed}
              <small>{view.act2.unlocked ? '/12' : '/9'}</small>
            </b>
          </div>
          <div>
            {view.mode === 'crise' ? (
              <>
                chrono crise
                <b>
                  <Countdown />
                </b>
              </>
            ) : (
              <>
                temps écoulé<b>{clock}</b>
              </>
            )}
          </div>
        </div>
        <div className="grid g-main">
          <div className="stack">
            <Pane
              title="evidence_board · paquet 0x7F3A"
              right="en-tête IPv4 + TCP · 12 octets de données"
              className="hot"
            >
              <Scene
                type="lattice"
                className="board3d"
                tip="glisser pour tourner"
                label="Le paquet en volume : les octets prouvés rentrent en vert"
                opts={{ header: scenario.header, found: view.found }}
              />
              <div style={{ overflowX: 'auto' }}>
                <Hexdump header={scenario.header} found={view.found} big />
              </div>
              <ul className="ev">
                {view.found.map((f, i) => (
                  <li key={i} className={f ? 'f' : 'm'}>
                    <span className="id">{f ? f.hex : '??'}</span>
                    <span>
                      {f ? (
                        <>
                          {f.t}
                          <small>{f.s}</small>
                        </>
                      ) : (
                        <>
                          Preuve {String(i + 1).padStart(2, '0')}
                          <small>mission {scenario.proofMissions[i]} à résoudre</small>
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </Pane>
            {view.act2.unlocked && (
              <Pane title="evidence_board · paquet 0x9C41" right="réponse du serveur C2 · acte II" className="hot">
                <div style={{ overflowX: 'auto' }}>
                  <Hexdump header={scenario.act2.header} found={view.act2.found} big />
                </div>
                <ul className="ev">
                  {view.act2.found.map((f, i) => (
                    <li key={i} className={f ? 'f' : 'm'}>
                      <span className="id">{f ? f.hex : '??'}</span>
                      <span>
                        {f ? (
                          <>
                            {f.t}
                            <small>{f.s}</small>
                          </>
                        ) : (
                          <>
                            Preuve {String(i + 13).padStart(2, '0')}
                            <small>mission {scenario.act2.proofMissions[i]} à résoudre</small>
                          </>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </Pane>
            )}
          </div>
          <div className="stack">
            <Pane title="acte I · l’intrusion" right={`${[1, 2, 3].filter((n) => view.missions[n].solved).length}/3`}>
              <MissionList list={MISSIONS} view={view} />
            </Pane>
            <Pane
              title="acte II · riposte"
              right={view.act2.unlocked ? `${[4, 5, 6].filter((n) => view.missions[n].solved).length}/3` : 'verrouillé'}
              className={view.act2.unlocked ? 'hot' : 'locked'}
            >
              {!view.act2.unlocked && (
                <p className="m c-m" style={{ fontSize: 13, marginBottom: 10 }}>
                  Terminez l’acte I pour découvrir comment l’attaquant a obtenu le mot de passe.
                </p>
              )}
              <MissionList list={MISSIONS2} view={view} locked={!view.act2.unlocked} />
            </Pane>
            <div className="quick">
              <Link to="/academie" className="qk">
                <b>Académie</b>
                <small>
                  {view.lessons.length}/8 cours · {view.tokens} jeton{view.tokens > 1 ? 's' : ''}
                </small>
              </Link>
              <Link to="/terminal" className="qk">
                <b>Terminal srv-03</b>
                <small>{view.flags.length}/6 flags</small>
              </Link>
            </div>
            <Pane title="topologie">
              <Scene
                type="network"
                className="net3d"
                tip="glisser pour tourner"
                label="Topologie : attaquant, pare-feu, serveur, destination"
              />
            </Pane>
            <Pane title="tail -f activite.log">
              <div className="tail" aria-live="polite">
                {log.slice(-8).map((l, i) => (
                  <div key={i}>
                    {hhmm(l.at)} <b>{l.kind}</b> {l.text}
                  </div>
                ))}
              </div>
            </Pane>
          </div>
        </div>
        <div className="actions">
          <Link className="btn" to="/briefing">
            Relire le briefing
          </Link>
          {view.act2.complete ? (
            <Link className="btn go" to="/rapport/riposte">
              Rapport final <kbd>↵</kbd>
            </Link>
          ) : view.complete ? (
            <div className="row">
              <Link className="btn" to="/rapport">
                Rapport #0417
              </Link>
              <Link className="btn go" to="/centre/mission-4">
                Acte II : Riposte <kbd>↵</kbd>
              </Link>
            </div>
          ) : (
            <button type="button" className="btn" disabled>
              Rapport : {missing} octet{missing > 1 ? 's' : ''} manquant{missing > 1 ? 's' : ''}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
