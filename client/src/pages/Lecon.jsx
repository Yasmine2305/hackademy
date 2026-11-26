import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useGame } from '../context/GameContext.jsx';
import { LESSONS, lessonById } from '../academy/lessons.jsx';
import { ICONS } from '../assets/pixels.js';
import { PageHead, Pane, PixelIcon } from '../components/ui/ui.jsx';
import NotFound from './NotFound.jsx';

const MISSION_PATH = (n) => `/centre/mission-${n}`;

/** Quiz : les réponses partent au serveur, qui renvoie la correction et les explications. */
function Quiz({ id, quiz }) {
  const { view, dispatch, busy } = useGame();
  const [answers, setAnswers] = useState(() => quiz.map(() => null));
  const [result, setResult] = useState(null);
  const passed = view.lessons.includes(id);
  const complete = answers.every((a) => a !== null);

  async function submit(e) {
    e.preventDefault();
    const before = passed;
    const r = await dispatch({ type: 'answerQuiz', lesson: id, answers });
    if (r?.result) setResult({ ...r.result, fresh: r.result.passed && !before });
  }
  const pick = (qi, oi) => {
    setResult(null);
    setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)));
  };

  return (
    <form className="quiz" onSubmit={submit}>
      {quiz.map((q, qi) => {
        const ok = result ? result.correct[qi] : null;
        return (
          <fieldset key={qi} className={ok === true ? 'ok' : ok === false ? 'bad' : undefined}>
            <legend>
              <b>Q{qi + 1}.</b> {q.q}
            </legend>
            <div className="qopts">
              {q.o.map((o, oi) => (
                <label key={oi} className={`opt${answers[qi] === oi ? (ok === false ? ' bad' : ' on') : ''}`}>
                  <input
                    type="radio"
                    name={`q${qi}`}
                    checked={answers[qi] === oi}
                    onChange={() => pick(qi, oi)}
                    className="sr"
                  />
                  <b>{String.fromCharCode(65 + oi)}</b>
                  <span>{o}</span>
                </label>
              ))}
            </div>
            {result && (
              <div className="fb">
                <b className={ok ? 'c-g' : 'c-r'}>{ok ? '[ok]' : '[non]'}</b>
                <span>{result.why[qi]}</span>
              </div>
            )}
          </fieldset>
        );
      })}
      <div className="row" style={{ marginTop: 16, alignItems: 'center' }}>
        <button type="submit" className="btn go" disabled={!complete || busy}>
          {passed ? 'Revalider mes réponses' : 'Valider le quiz'} <kbd>↵</kbd>
        </button>
        {result?.passed && <span className="m c-g">Cours validé{result.fresh ? ' : +1 jeton' : ''} ✔</span>}
        {result && !result.passed && (
          <span className="m c-a">
            {result.correct.filter(Boolean).length}/{quiz.length} : corrigez et réessayez, sans pénalité.
          </span>
        )}
      </div>
    </form>
  );
}

export default function Lecon() {
  const { id } = useParams();
  const { scenario, view } = useGame();
  const lesson = lessonById(id);
  const meta = scenario.academy[id];
  if (!lesson || !meta) return <NotFound />;
  const Lab = lesson.lab;
  const idx = LESSONS.indexOf(lesson);
  const next = LESSONS[idx + 1];
  const passed = view.lessons.includes(id);

  return (
    <main id="main">
      <div className="wrap">
        <PageHead
          title={meta.title}
          crumb={`academie/${id}`}
          tlp="green"
          lead={`Cours ${idx + 1}/${LESSONS.length} · ${lesson.level} · ${lesson.minutes} minutes`}
        />
        <div className="grid g-main">
          <div className="stack">
            <Pane title={`cat cours_${String(idx + 1).padStart(2, '0')}.md`} className="lesson">
              {lesson.sections.map(([h, p], i) => (
                <section key={h}>
                  <h3>
                    <span className="c-g m">{String(i + 1).padStart(2, '0')}</span> {h}
                  </h3>
                  <p>{p}</p>
                </section>
              ))}
            </Pane>
            <Pane title="labo" right="interactif" className="hot">
              <h3 style={{ fontSize: 15, marginBottom: 12 }}>{lesson.labTitle}</h3>
              <Lab />
            </Pane>
            <Pane title="quiz" right={passed ? 'validé' : `${meta.quiz.length} questions`}>
              <Quiz id={id} quiz={meta.quiz} key={id} />
            </Pane>
          </div>
          <div className="stack side">
            <Pane title="objectifs">
              <div className="lic">
                <PixelIcon rows={ICONS[lesson.icon]} size={44} color={passed ? 'var(--green)' : 'var(--cyan)'} />
                <span className={`st ${passed ? 'ok' : 'todo'}`}>{passed ? 'VALIDÉ' : 'À VALIDER'}</span>
              </div>
              <ul className="chk" style={{ marginTop: 12 }}>
                {lesson.goals.map((g) => (
                  <li key={g}>
                    <b className={passed ? '' : 'q'}>{passed ? '[x]' : '[ ]'}</b>
                    {g}
                  </li>
                ))}
              </ul>
            </Pane>
            {meta.mission && (
              <Pane title="sur le terrain">
                <p>Ce cours prépare à la mission {meta.mission}.</p>
                <Link className="btn sm" style={{ marginTop: 12 }} to={MISSION_PATH(meta.mission)}>
                  Aller à la mission {meta.mission}
                </Link>
              </Pane>
            )}
            {id === 'terminal' && (
              <Pane title="sur le terrain">
                <p>Six flags vous attendent dans la copie de srv-03.</p>
                <Link className="btn sm" style={{ marginTop: 12 }} to="/terminal">
                  Ouvrir le terminal
                </Link>
              </Pane>
            )}
            <Pane title="jetons">
              <p>
                Vous avez <b className="c-g">{view.tokens}</b> jeton{view.tokens > 1 ? 's' : ''} d’indice.
              </p>
            </Pane>
          </div>
        </div>
        <div className="actions">
          <Link className="btn" to="/academie">
            Tous les cours
          </Link>
          {next && (
            <Link className={`btn${passed ? ' go' : ''}`} to={`/academie/${next.id}`}>
              Cours suivant : {scenario.academy[next.id].title}
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}
