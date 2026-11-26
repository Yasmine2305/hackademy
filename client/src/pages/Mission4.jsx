import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGame } from '../context/GameContext.jsx';
import Scene from '../components/three/Scene.jsx';
import { MissionDone, PageHead, Pane } from '../components/ui/ui.jsx';
import {
  Act2Gate,
  Debrief,
  GlossPane,
  HintPane,
  MissionTabs,
  Objective,
  TrainingPane,
} from '../components/ui/MissionKit.jsx';

/** Enveloppe en pixels (voxels 3D). */
const ENVELOPE = ['11111111', '11000011', '10100101', '10011001', '10000001', '10000001', '11111111', '00000000'];
/** En-têtes visibles dans un client de messagerie ordinaire. */
const BASIC = ['From', 'To', 'Date', 'Subject'];
const QUESTION = [
  'Ouvrir la pièce jointe dans sa session, pour vérifier ce qu’elle contient',
  'Signaler au SOC, bloquer defensys-it.com et réinitialiser le secret de svc-backup',
  'Répondre à l’expéditeur pour lui demander de confirmer sa demande',
];

/** Un élément du courriel qu'on peut signaler comme preuve. */
function Mark({ id, children, className = '', ...rest }) {
  const { view, dispatch, busy } = useGame();
  const mark = view.act2.mailMarks[id];
  const cls = mark ? (mark === '?' ? ' q' : ' ok') : '';
  return (
    <button
      type="button"
      className={`mk${cls} ${className}`}
      aria-pressed={!!mark}
      disabled={busy}
      onClick={() => dispatch({ type: 'flagMail', id })}
      {...rest}
    >
      {children}
      {mark && <span className="mkb">{mark === '?' ? '?' : `0x${mark}`}</span>}
    </button>
  );
}

function Mission4Page() {
  const { scenario, view, dispatch, busy } = useGame();
  const mail = scenario.act2.mail;
  const [full, setFull] = useState(false);
  const [status, setStatus] = useState('');
  const headers = full ? mail.headers : mail.headers.filter(([k]) => BASIC.includes(k));
  const q = view.act2.q4;

  return (
    <main id="main">
      <div className="wrap">
        <PageHead
          title="Démasquer l’hameçonnage"
          crumb="centre/mission_4"
          tlp="amber"
          lead="Comment le mot de passe de svc-backup a-t-il fuité ? La réponse dort dans la boîte de réception de l.martin."
        />
        <MissionTabs current={4} />
        <MissionDone n={4} solved={view.missions[4].solved} to="/centre/mission-5" label="Mission suivante" />
        <Debrief n={4} />
        <div className="grid g-main">
          <div className="stack">
            <Pane title="mutt · INBOX de l.martin" right="message 3/41 · 12 mars 18:02" className="flush">
              <Scene
                type="voxel"
                className="m3d mailvox"
                opts={{ rows: ENVELOPE, color: 'amber', small: true }}
                label="Une enveloppe en voxels : le courriel suspect"
              />
              <div className="mail">
                <div className="mailbar">
                  <span className="m c-m">Cliquez sur chaque élément qui prouve que ce courriel est un piège.</span>
                  <button type="button" className="chip" aria-pressed={full} onClick={() => setFull((f) => !f)}>
                    {full ? 'masquer les en-têtes' : 'afficher tous les en-têtes'}
                  </button>
                </div>
                <dl className="mhdr">
                  {headers.map(([k, v, id]) => (
                    <div key={k}>
                      <dt>{k}:</dt>
                      <dd>{id ? <Mark id={id}>{v}</Mark> : <span className="plain">{v}</span>}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mbody">
                  <p>
                    <Mark id={mail.greeting[0]}>{mail.greeting[1]}</Mark>
                  </p>
                  {mail.body.map((t) => (
                    <p key={t}>{t}</p>
                  ))}
                  <p>
                    Revalidez votre accès ici :{' '}
                    <Mark
                      id={mail.link.id}
                      className="lnk"
                      onMouseEnter={() => setStatus(mail.link.href)}
                      onMouseLeave={() => setStatus('')}
                      onFocus={() => setStatus(mail.link.href)}
                      onBlur={() => setStatus('')}
                    >
                      {mail.link.text}
                    </Mark>
                  </p>
                  <div className="attach">
                    <span className="m c-m">pièce jointe</span>
                    <Mark id={mail.attachment.id}>
                      📎 {mail.attachment.name} <small>({mail.attachment.size})</small>
                    </Mark>
                  </div>
                  <p className="msig">
                    <Mark id={mail.signature[0]}>{mail.signature[1]}</Mark>
                  </p>
                </div>
                <div className="mstatus" aria-live="polite">
                  {status ? (
                    <>
                      <b className="c-a">lien →</b> {status}
                    </>
                  ) : (
                    <span className="c-m">survolez un lien pour voir sa vraie destination</span>
                  )}
                </div>
              </div>
            </Pane>
            <Pane title="décision">
              <h3 style={{ fontSize: 15 }}>Un collègue reçoit le même message. Que fait le SOC ?</h3>
              <div className="qopts">
                {QUESTION.map((label, i) => {
                  const chosen = q?.choice === i;
                  const cls = chosen ? (q.correct ? ' on' : ' bad') : '';
                  return (
                    <button
                      key={i}
                      type="button"
                      className={`opt${cls}`}
                      aria-pressed={chosen}
                      disabled={busy}
                      onClick={() => dispatch({ type: 'answerQ4', choice: i })}
                    >
                      <b>{String.fromCharCode(65 + i)}</b>
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
              {q &&
                (q.correct ? (
                  <div className="fb">
                    <b className="c-g">[ok]</b>
                    <span>
                      Exact. On ne touche à rien, on signale, et on coupe l’accès que l’attaquant a déjà obtenu : le mot
                      de passe saisi sur la fausse page est compromis.
                    </span>
                  </div>
                ) : (
                  <div className="fb">
                    <b className="c-r">[non]</b>
                    <span>
                      Ouvrir la pièce jointe infecte la machine ; répondre confirme à l’attaquant que l’adresse est lue.
                    </span>
                  </div>
                ))}
            </Pane>
          </div>
          <div className="stack side">
            <Objective n={4}>
              Trouvez les 4 preuves techniques : l’expéditeur, l’authentification, la destination du lien et la pièce
              jointe. Les apparences ne comptent pas.
            </Objective>
            <TrainingPane n={4} />
            <HintPane mission="m4" />
            <GlossPane terms={['SPF', 'DKIM', 'Domaine sosie', 'Double extension']} />
          </div>
        </div>
        <div className="actions">
          <Link className="btn" to="/centre">
            Retour au centre
          </Link>
          <Link className={`btn${view.missions[4].solved ? ' go' : ''}`} to="/centre/mission-5">
            Mission suivante
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function Mission4() {
  return (
    <Act2Gate>
      <Mission4Page />
    </Act2Gate>
  );
}
