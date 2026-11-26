import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useGame } from '../context/GameContext.jsx';
import { api } from '../services/api.js';
import { sfx } from '../services/sound.js';
import { PageHead, Pane } from '../components/ui/ui.jsx';

const COMMANDS = [
  'help',
  'man',
  'ls',
  'cd',
  'pwd',
  'cat',
  'head',
  'tail',
  'grep',
  'find',
  'file',
  'wc',
  'base64',
  'rot13',
  'whois',
  'ps',
  'netstat',
  'ss',
  'id',
  'whoami',
  'hostname',
  'uname',
  'date',
  'history',
  'echo',
  'clear',
  'submit',
  'flags',
  'sudo',
];
const BOOT = [
  { k: 'sys', t: 'Connexion à la copie forensique de srv-03… établie (lecture seule).' },
  { k: 'sys', t: 'Tapez « cat LISEZMOI.txt » pour commencer, « help » pour l’aide.' },
];
const STORE = 'hackademy.terminal';

/** Terminal de srv-03. Chaque commande est exécutée par le serveur sur une copie simulée de la machine. */
export default function Terminal() {
  const { scenario, view, dispatch } = useGame();
  const saved = (() => {
    try {
      return JSON.parse(sessionStorage.getItem(STORE)) || null;
    } catch {
      return null;
    }
  })();
  const [lines, setLines] = useState(saved?.lines || BOOT);
  const [cwd, setCwd] = useState(saved?.cwd || '/home/analyste');
  const [prompt, setPrompt] = useState(saved?.prompt || '~');
  const [input, setInput] = useState('');
  const [hist, setHist] = useState(saved?.hist || []);
  const [hi, setHi] = useState(-1);
  const [running, setRunning] = useState(false);
  const [open, setOpen] = useState({});
  const screen = useRef(null);
  const field = useRef(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify({ lines: lines.slice(-300), cwd, prompt, hist: hist.slice(-50) }));
    } catch {
      /* stockage indisponible */
    }
    screen.current?.scrollTo(0, screen.current.scrollHeight);
  }, [lines, cwd, prompt, hist]);

  const print = (arr) => setLines((l) => [...l, ...arr].slice(-400));

  async function run(raw) {
    const line = raw.trim();
    print([{ k: 'in', t: line, p: prompt }]);
    if (!line) return;
    setHist((h) => [...h.filter((x) => x !== line), line]);
    setHi(-1);
    const [cmd, ...args] = line.split(/\s+/);

    if (cmd === 'submit') {
      const flag = args.join(' ');
      if (!flag) return print([{ k: 'err', t: 'usage : submit FLAG{...}' }]);
      const r = await dispatch({ type: 'submitFlag', flag });
      const id = r?.result?.flag;
      print([
        id
          ? { k: 'ok', t: `✔ flag accepté : « ${scenario.flags.find((f) => f.id === id).title} »` }
          : { k: 'err', t: '✘ flag invalide.' },
      ]);
      return;
    }
    if (cmd === 'flags') {
      print(
        scenario.flags.map((f) => ({
          k: view.flags.includes(f.id) ? 'ok' : 'out',
          t: `${view.flags.includes(f.id) ? '[x]' : '[ ]'} ${f.title}`,
        })),
      );
      return;
    }

    setRunning(true);
    try {
      const r = await api.terminal(line, cwd);
      if (r.clear) setLines([]);
      else
        print(
          r.out.map((t) => ({
            k: /Permission|introuvable|Aucun|invalide|usage|illégal|lecture seule|sudoers/.test(t) ? 'err' : 'out',
            t,
          })),
        );
      setCwd(r.cwd);
      setPrompt(r.prompt);
      if (r.out.some((t) => t.includes('FLAG{'))) {
        sfx.play('glitch');
        print([{ k: 'sys', t: 'Un flag ! Validez-le avec : submit FLAG{...}' }]);
      }
    } catch (e) {
      print([{ k: 'err', t: e.message }]);
    } finally {
      setRunning(false);
      field.current?.focus();
    }
  }

  function onKeyDown(e) {
    if (e.key.length === 1) sfx.play('key');
    if (e.key === 'Enter') {
      e.preventDefault();
      if (running) return;
      const v = input;
      setInput('');
      run(v);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!hist.length) return;
      const i = hi < 0 ? hist.length - 1 : Math.max(0, hi - 1);
      setHi(i);
      setInput(hist[i]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (hi < 0) return;
      const i = hi + 1;
      if (i >= hist.length) {
        setHi(-1);
        setInput('');
      } else {
        setHi(i);
        setInput(hist[i]);
      }
    } else if (e.key === 'Tab') {
      // complétion des noms de commande
      if (!input || input.includes(' ')) return;
      e.preventDefault();
      const m = COMMANDS.filter((c) => c.startsWith(input));
      if (m.length === 1) setInput(`${m[0]} `);
      else if (m.length > 1)
        print([
          { k: 'in', t: input, p: prompt },
          { k: 'out', t: m.join('  ') },
        ]);
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      setLines([]);
    }
  }

  const found = view.flags.length;
  const total = scenario.flags.length;

  return (
    <main id="main">
      <div className="wrap">
        <PageHead
          title="Terminal srv-03"
          crumb="terminal"
          tlp="amber"
          lead="Une copie forensique du serveur compromis. Fouillez avec de vraies commandes Linux et retrouvez les flags laissés par l’attaquant."
        />
        <div className="grid g-main">
          <div className="stack">
            <div className="tty2" onClick={() => field.current?.focus()} role="presentation">
              <div className="ttybar">
                <i />
                <i />
                <i />
                <span>analyste@srv-03 — copie forensique (lecture seule)</span>
              </div>
              <div className="ttyscreen" ref={screen} aria-live="polite" aria-label="Sortie du terminal">
                {lines.map((l, i) =>
                  l.k === 'in' ? (
                    <div key={i} className="tl in">
                      <span className="ps">
                        analyste@srv-03:<b>{l.p}</b>$
                      </span>{' '}
                      {l.t}
                    </div>
                  ) : (
                    <div key={i} className={`tl ${l.k}`}>
                      {l.t || ' '}
                    </div>
                  ),
                )}
                <div className="tl in live">
                  <label htmlFor="tty-in" className="ps">
                    analyste@srv-03:<b>{prompt}</b>$
                  </label>
                  <input
                    id="tty-in"
                    ref={field}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={onKeyDown}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    autoFocus
                    disabled={running}
                    aria-label="Commande"
                  />
                </div>
              </div>
            </div>
            <p className="m c-m" style={{ fontSize: 12 }}>
              ↑↓ historique · Tab compléter · Ctrl+L effacer · submit FLAG{'{…}'} valider · flags avancée
            </p>
          </div>
          <div className="stack side">
            <Pane title="défis" right={`${found}/${total} flags`}>
              <ul className="flagl">
                {scenario.flags.map((f) => {
                  const ok = view.flags.includes(f.id);
                  return (
                    <li key={f.id} className={ok ? 'ok' : undefined}>
                      <div>
                        <b>{ok ? '[x]' : '[ ]'}</b> {f.title}
                      </div>
                      {!ok && (
                        <button
                          type="button"
                          className="chip"
                          aria-expanded={!!open[f.id]}
                          onClick={() => setOpen((o) => ({ ...o, [f.id]: !o[f.id] }))}
                        >
                          {open[f.id] ? 'masquer la piste' : 'piste'}
                        </button>
                      )}
                      {open[f.id] && !ok && <p>{f.hint}</p>}
                    </li>
                  );
                })}
              </ul>
              <p className="m c-m" style={{ fontSize: 12, marginTop: 12 }}>
                Les pistes du terminal sont gratuites. Chaque flag : +40 XP.
              </p>
            </Pane>
            <Pane title="essayez">
              <ul className="tries">
                {['cat LISEZMOI.txt', 'ls -la /var/tmp', 'cat /var/log/auth.log | grep Accepted', 'ps', 'netstat'].map(
                  (c) => (
                    <li key={c}>
                      <button
                        type="button"
                        className="chip"
                        disabled={running}
                        onClick={() => {
                          run(c);
                          field.current?.focus();
                        }}
                      >
                        $ {c}
                      </button>
                    </li>
                  ),
                )}
              </ul>
            </Pane>
            <Pane title="débutant ?">
              <p>
                Le cours <Link to="/academie/terminal">Survivre dans un terminal Linux</Link> explique les commandes en
                4 minutes.
              </p>
            </Pane>
          </div>
        </div>
      </div>
    </main>
  );
}
