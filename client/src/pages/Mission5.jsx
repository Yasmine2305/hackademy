import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useGame } from '../context/GameContext.jsx';
import { compileFilter } from '../utils/pcapFilter.js';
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

const PRESETS = ['dns', 'ip.addr == 198.51.100.23', 'tcp.flags.syn == 1', 'ip.id == 0x7f3a', 'http'];
const QUESTION = [
  'Non : l’attaquant est parti après le transfert de 23:47',
  'Oui : srv-03 contacte encore 198.51.100.23, toutes les 60 secondes',
];

/** Octets « bruts » d'une trame, pour la vue hexadécimale (déterministes, illustratifs). */
function frameBytes(f) {
  const [no, , src, dst, , len, info, d] = f;
  const ip = (a) => a.split('.').map((n) => Number(n).toString(16).padStart(2, '0'));
  const head = ['45', '00', (len >> 8).toString(16).padStart(2, '0'), (len & 255).toString(16).padStart(2, '0')];
  const id = d.id && d.id !== '—' ? [d.id.slice(2, 4), d.id.slice(4, 6)] : ['00', '00'];
  const text = (d.ua ? `User-Agent: ${d.ua} ` : '') + info;
  const payload = [...text.slice(0, 28)].map((c) => (c.charCodeAt(0) & 255).toString(16).padStart(2, '0'));
  if (src.split('.').length !== 4) return [...head, ...id, ...payload];
  return [...head, ...id, '40', '00', '40', no % 2 ? '06' : '11', ...ip(src), ...ip(dst), ...payload];
}

function Detail({ frame }) {
  if (!frame) return <p className="m c-m pad">Sélectionnez une trame pour voir son contenu.</p>;
  const [no, time, src, dst, proto, len, info, d] = frame;
  const bytes = frameBytes(frame);
  const rows = [];
  for (let i = 0; i < bytes.length; i += 16) rows.push(bytes.slice(i, i + 16));
  return (
    <div className="wsd">
      <ul className="tree">
        <li>
          ▸ Frame {no} : {len} octets capturés, {time}
        </li>
        {proto !== 'ARP' && (
          <li>
            ▸ Internet Protocol v4, Src: <b>{src}</b>, Dst: <b>{dst}</b>
            <ul>
              <li>
                Identification : <b className="c-a">{d.id}</b>
              </li>
            </ul>
          </li>
        )}
        {d.sp !== undefined && (
          <li>
            ▸ {['DNS', 'NTP'].includes(proto) ? 'User Datagram' : 'Transmission Control'} Protocol, Src Port: {d.sp},
            Dst Port: {d.dp}
            {d.flags && (
              <ul>
                <li>Flags : {d.flags}</li>
                {d.retrans && <li className="c-r">[Analyse : retransmission, accusé jamais reçu]</li>}
              </ul>
            )}
          </li>
        )}
        <li>
          ▸ {proto} : {info}
          {d.ua && (
            <ul>
              <li>
                User-Agent : <b className="c-r">{d.ua}</b>
              </li>
            </ul>
          )}
        </li>
      </ul>
      <pre className="wshex" aria-label="Octets de la trame">
        {rows.map((r, i) => (
          <div key={i}>
            <span className="c-d">{(i * 16).toString(16).padStart(4, '0')}</span> {r.join(' ').padEnd(47)}{' '}
            <span className="c-m">
              {r.map((b) => {
                const c = parseInt(b, 16);
                return c >= 32 && c < 127 ? String.fromCharCode(c) : '.';
              })}
            </span>
          </div>
        ))}
      </pre>
    </div>
  );
}

function Mission5Page() {
  const { scenario, view, dispatch, busy } = useGame();
  const frames = scenario.act2.frames;
  const [draft, setDraft] = useState('');
  const [applied, setApplied] = useState('');
  const [sel, setSel] = useState(null);
  const list = useRef(null);
  const marks = view.act2.frameMarks;
  const q = view.act2.q5;

  const { rows, error } = useMemo(() => {
    try {
      const fn = compileFilter(applied);
      return { rows: frames.filter(fn), error: null };
    } catch (e) {
      return { rows: frames, error: e.message };
    }
  }, [frames, applied]);
  const draftError = useMemo(() => {
    try {
      compileFilter(draft);
      return null;
    } catch (e) {
      return e.message;
    }
  }, [draft]);

  const selected = frames.find((f) => f[0] === sel);
  const apply = (f) => {
    setDraft(f);
    setApplied(f);
  };
  const mark = (n) => dispatch({ type: 'markFrame', frame: n });

  function onKeyDown(e) {
    const btns = [...list.current.querySelectorAll('.wsr')];
    const i = btns.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const j = e.key === 'ArrowDown' ? Math.min(i + 1, btns.length - 1) : Math.max(i - 1, 0);
      btns[j]?.focus();
      setSel(Number(btns[j]?.dataset.frame));
    } else if (e.key === 'm' && i >= 0) {
      e.preventDefault();
      mark(Number(btns[i].dataset.frame));
    }
  }

  return (
    <main id="main">
      <div className="wrap">
        <PageHead
          title="Lire la capture réseau"
          crumb="centre/mission_5"
          tlp="amber"
          lead="Le pare-feu a enregistré le trafic de srv-03 cette nuit-là. L’attaquant est-il encore là ?"
        />
        <MissionTabs current={5} />
        <MissionDone n={5} solved={view.missions[5].solved} to="/centre/mission-6" label="Mission suivante" />
        <Debrief n={5} />
        <div className="grid g-main">
          <div className="stack">
            <Pane title="wireshark · srv-03.pcapng" right={`${rows.length}/${frames.length} trames`} className="flush">
              <Scene
                type="network"
                className="m3d"
                tip="glisser pour tourner"
                label="Topologie : srv-03, le DNS interne et le serveur de l’attaquant"
              />
              <form
                className={`wsfilter${error ? ' bad' : applied ? ' ok' : ''}`}
                onSubmit={(e) => {
                  e.preventDefault();
                  setApplied(draft);
                }}
              >
                <label className="find">
                  <b className="c-g">filtre</b>
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="ex. ip.addr == 198.51.100.23 && !dns"
                    aria-label="Filtre d’affichage"
                    aria-invalid={!!draftError}
                    spellCheck={false}
                  />
                </label>
                <button type="submit" className="chip on">
                  appliquer ↵
                </button>
                {applied && (
                  <button type="button" className="chip" onClick={() => apply('')}>
                    effacer
                  </button>
                )}
              </form>
              <div className="presets">
                {PRESETS.map((p) => (
                  <button key={p} type="button" className="chip" onClick={() => apply(p)}>
                    {p}
                  </button>
                ))}
              </div>
              {(error || draftError) && (
                <div className="wserr" role="alert">
                  <b className="c-r">[filtre]</b> {draftError || error}
                </div>
              )}
              <div className="wslist" role="list" aria-label="Trames capturées" ref={list} onKeyDown={onKeyDown}>
                <div className="wsr wsh" aria-hidden="true">
                  <span>n°</span>
                  <span>temps</span>
                  <span>source</span>
                  <span>destination</span>
                  <span>proto</span>
                  <span>long.</span>
                  <span>info</span>
                  <span />
                </div>
                {rows.map((f) => {
                  const m = marks[f[0]];
                  return (
                    <button
                      key={f[0]}
                      type="button"
                      role="listitem"
                      data-frame={f[0]}
                      className={`wsr p-${f[4].toLowerCase()}${sel === f[0] ? ' sel' : ''}${m ? (m === '?' ? ' q' : ' tagged') : ''}`}
                      onClick={() => setSel(f[0])}
                      onDoubleClick={() => mark(f[0])}
                      aria-pressed={!!m}
                      aria-label={`Trame ${f[0]}, ${f[4]}, ${f[2]} vers ${f[3]}, ${f[6]}${m ? ', marquée' : ''}`}
                    >
                      <span>{f[0]}</span>
                      <span>{f[1].slice(0, 8)}</span>
                      <span>{f[2]}</span>
                      <span>{f[3]}</span>
                      <span>{f[4]}</span>
                      <span>{f[5]}</span>
                      <span className="inf">{f[6]}</span>
                      <span className="tg">{m ? (m === '?' ? '?' : m) : ''}</span>
                    </button>
                  );
                })}
                {!rows.length && <div className="pad m c-m">Aucune trame ne correspond à ce filtre.</div>}
              </div>
              <div className="lessfoot">
                <span>clic : détail · double-clic ou m : marquer · ↑↓ : naviguer</span>
                {selected && (
                  <button type="button" className="btn sm go" disabled={busy} onClick={() => mark(selected[0])}>
                    {marks[selected[0]] ? 'Retirer la marque' : `Marquer la trame ${selected[0]}`}
                  </button>
                )}
              </div>
              <Detail frame={selected} />
            </Pane>
            <Pane title="décision">
              <h3 style={{ fontSize: 15 }}>Le transfert de 23:47 est terminé. L’attaquant est-il toujours actif ?</h3>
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
                      onClick={() => dispatch({ type: 'answerQ5', choice: i })}
                    >
                      <b>{String.fromCharCode(65 + i)}</b>
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
              {q?.correct && (
                <div className="fb">
                  <b className="c-g">[ok]</b>
                  <span>
                    Une balise régulière, signée nyx-agent : le malware attend ses ordres. Il faut le confiner, tout de
                    suite.
                  </span>
                </div>
              )}
            </Pane>
          </div>
          <div className="stack side">
            <Objective n={5}>
              Marquez 4 trames : la résolution du domaine sosie, l’ouverture du tunnel, le paquet 0x7F3A retransmis, et
              la preuve que le malware est toujours actif.
            </Objective>
            <TrainingPane n={5} />
            <HintPane mission="m5" />
            <GlossPane terms={['DNS', 'SYN / ACK', 'Retransmission', 'Balise', 'C2 / C&C']} />
          </div>
        </div>
        <div className="actions">
          <Link className="btn" to="/centre/mission-4">
            Mission précédente
          </Link>
          <Link className={`btn${view.missions[5].solved ? ' go' : ''}`} to="/centre/mission-6">
            Mission suivante
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function Mission5() {
  return (
    <Act2Gate>
      <Mission5Page />
    </Act2Gate>
  );
}
