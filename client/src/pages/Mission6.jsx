import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGame } from '../context/GameContext.jsx';
import Scene from '../components/three/Scene.jsx';
import { MissionDone, PageHead, Pane } from '../components/ui/ui.jsx';
import { ICONS } from '../assets/pixels.js';
import {
  Act2Gate,
  Debrief,
  GlossPane,
  HintPane,
  MissionTabs,
  Objective,
  TrainingPane,
} from '../components/ui/MissionKit.jsx';

const LABEL_IP = {
  '203.0.113.66': 'attaquant (SSH)',
  '198.51.100.23': 'serveur C2',
  '10.0.0.53': 'DNS interne',
  '10.0.3.41': 'poste noc-admin',
  '10.0.0.12': 'serveur NTP',
};

const cmd = (r) => `iptables -A ${r.chain} ${r.field === 'src' ? '-s' : '-d'} ${r.ip} -j ${r.target}`;

/** État des flux surveillés : bloqués ou non par les règles en place. */
function Flows({ rules, acts }) {
  const isolated = acts.some((a) => a.id === 'isolate');
  const has = (chain, field, ip) =>
    rules.some((r) => r.chain === chain && r.field === field && r.ip === ip && r.target === 'DROP');
  const flows = [
    ['203.0.113.66 → srv-03:22', 'SSH de l’attaquant', isolated || has('INPUT', 'src', '203.0.113.66')],
    ['srv-03 → 198.51.100.23:8080', 'balise nyx-agent', isolated || has('OUTPUT', 'dst', '198.51.100.23')],
    ['srv-03 → 10.0.0.53:53', 'DNS interne (légitime)', false],
  ];
  return (
    <ul className="flows">
      {flows.map(([f, label, blocked]) => (
        <li key={f} className={blocked ? 'blk' : 'live'}>
          <i />
          <span>
            {f}
            <small>{label}</small>
          </span>
          <b>{blocked ? 'BLOQUÉ' : 'ACTIF'}</b>
        </li>
      ))}
    </ul>
  );
}

function Mission6Page() {
  const { scenario, view, dispatch, busy } = useGame();
  const a2 = scenario.act2;
  const [rule, setRule] = useState({ chain: 'INPUT', field: 'src', ip: a2.fwIps[0], target: 'DROP' });
  const set = (k) => (e) => setRule((r) => ({ ...r, [k]: e.target.value }));
  const selected = Object.fromEntries(view.act2.acts.map((a) => [a.id, a.status]));

  return (
    <main id="main">
      <div className="wrap">
        <PageHead
          title="Confiner l’incident"
          crumb="centre/mission_6"
          tlp="red"
          lead="Le malware parle encore à son serveur. Coupez-le, sans détruire les preuves ni casser le réseau."
        />
        <MissionTabs current={6} />
        <MissionDone n={6} solved={view.missions[6].solved} to="/rapport/riposte" label="Rapport final" />
        <Debrief n={6} />
        <div className="grid g-main">
          <div className="stack">
            <Pane title="pare-feu · srv-03" right="iptables" className="flush">
              <Scene
                type="voxel"
                className="m3d mailvox"
                opts={{ rows: ICONS.shd, color: view.missions[6].solved ? 'green' : 'amber', small: true }}
                label="Un bouclier en voxels : le pare-feu"
              />
              <div className="fw">
                <div className="fwb" role="group" aria-label="Nouvelle règle">
                  <label>
                    chaîne
                    <select value={rule.chain} onChange={set('chain')}>
                      <option value="INPUT">INPUT (entrant)</option>
                      <option value="OUTPUT">OUTPUT (sortant)</option>
                    </select>
                  </label>
                  <label>
                    champ
                    <select value={rule.field} onChange={set('field')}>
                      <option value="src">-s source</option>
                      <option value="dst">-d destination</option>
                    </select>
                  </label>
                  <label>
                    adresse
                    <select value={rule.ip} onChange={set('ip')}>
                      {a2.fwIps.map((ip) => (
                        <option key={ip} value={ip}>
                          {ip} · {LABEL_IP[ip]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    cible
                    <select value={rule.target} onChange={set('target')}>
                      <option value="DROP">DROP (jeter)</option>
                      <option value="ACCEPT">ACCEPT (laisser passer)</option>
                    </select>
                  </label>
                </div>
                <div className="fwcmd">
                  <code>
                    <b className="c-g">root@fw-01:~#</b> {cmd(rule)}
                  </code>
                  <button
                    type="button"
                    className="btn go sm"
                    disabled={busy || view.act2.rules.length >= 6}
                    onClick={() => dispatch({ type: 'addRule', rule })}
                  >
                    Appliquer <kbd>↵</kbd>
                  </button>
                </div>
                <div className="fwlist" aria-live="polite">
                  <div className="m c-m" style={{ fontSize: 12 }}>
                    règles actives ({view.act2.rules.length}/6)
                  </div>
                  {view.act2.rules.length ? (
                    view.act2.rules.map((r, i) => (
                      <div key={cmd(r)} className={`fwr ${r.status}`}>
                        <code>{cmd(r)}</code>
                        <span className="st">{r.status === 'ok' ? 'DÉCISIVE' : 'SECONDAIRE'}</span>
                        <button
                          type="button"
                          aria-label={`Retirer la règle ${cmd(r)}`}
                          onClick={() => dispatch({ type: 'removeRule', index: i })}
                        >
                          ×
                        </button>
                      </div>
                    ))
                  ) : (
                    <p className="m c-m" style={{ fontSize: 13 }}>
                      Aucune règle : tout passe.
                    </p>
                  )}
                </div>
                <Flows rules={view.act2.rules} acts={view.act2.acts} />
              </div>
            </Pane>
            <Pane title="plan de réponse" right="choisissez les bonnes mesures">
              <div className="pbook">
                {a2.playbookPool.map((id) => {
                  const p = a2.playbook[id];
                  const st = selected[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`pb${st ? ` on ${st}` : ''}`}
                      aria-pressed={!!st}
                      disabled={busy}
                      onClick={() => dispatch({ type: 'toggleAct', act: id })}
                    >
                      <b>{p.n}</b>
                      <span>{p.d}</span>
                      {st && <small>{st === 'ok' ? 'mesure décisive' : 'utile, mais pas maintenant'}</small>}
                    </button>
                  );
                })}
              </div>
            </Pane>
          </div>
          <div className="stack side">
            <Objective n={6}>
              Deux règles de pare-feu (l’entrée de l’attaquant, la sortie vers son serveur) et deux mesures de
              confinement. Chaque mauvaise décision coûte des points… et des preuves.
            </Objective>
            <TrainingPane n={6} />
            <HintPane mission="m6" />
            <GlossPane terms={['INPUT / OUTPUT', 'DROP', 'Confinement', 'C2 / C&C']} />
          </div>
        </div>
        <div className="actions">
          <Link className="btn" to="/centre/mission-5">
            Mission précédente
          </Link>
          <Link className={`btn${view.act2.complete ? ' go' : ''}`} to="/rapport/riposte">
            Rapport final
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function Mission6() {
  return (
    <Act2Gate>
      <Mission6Page />
    </Act2Gate>
  );
}
