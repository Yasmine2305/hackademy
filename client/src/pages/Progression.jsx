import { useAuth } from '../context/AuthContext.jsx';
import { useGame } from '../context/GameContext.jsx';
import { useAsync, useClock } from '../hooks/hooks.js';
import AccountPanel from '../components/account/AccountPanel.jsx';
import Leaderboard from '../components/progress/Leaderboard.jsx';
import { SkeletonLines } from '../components/ui/Skeleton.jsx';
import Button from '../components/ui/Button.jsx';
import { api } from '../services/api.js';
import { guestStore } from '../services/storage.js';
import { dayTime, formatDuration } from '../utils/format.js';
import { Link } from 'react-router-dom';
import { BADGE_ICONS, ICONS, identRows } from '../assets/pixels.js';
import { LESSONS } from '../academy/lessons.jsx';
import Scene from '../components/three/Scene.jsx';
import { PageHead, Pane, PixelIcon } from '../components/ui/ui.jsx';

function Bar({ label, pct }) {
  const on = Math.round(pct / 5);
  return (
    <div className="bar" role="img" aria-label={`${label} : ${pct} %`}>
      <span>{label}</span>
      <span className="tr">
        {Array.from({ length: 20 }, (_, i) => (
          <i key={i} className={i < on ? 'on' : ''} />
        ))}
      </span>
      <b>{pct}%</b>
    </div>
  );
}

export default function Progression() {
  const { user } = useAuth();
  const { scenario, state, view, savedAt, restore } = useGame();
  const clock = useClock(state.startedAt, state.finishedAt);
  // sauvegardes et rapports : depuis l'API si connecté, depuis ce navigateur sinon
  const saved = useAsync(
    () =>
      user
        ? Promise.all([api.snapshots(), api.reports()])
        : Promise.resolve([{ snapshots: guestStore.snapshots() }, { reports: [] }]),
    [user, savedAt, state.finishedAt],
  );
  const snapshots = saved.data?.[0].snapshots ?? [];
  const reports = saved.data?.[1].reports ?? [];

  const name = user?.username || 'invité';
  const m = view.missions;
  const lv = view.level;
  const pctLv = lv.next ? Math.round(((view.xp - lv.min) / (lv.next - lv.min)) * 100) : 100;

  return (
    <main id="main">
      <div className="wrap">
        <PageHead
          title="Votre progression"
          crumb="progression"
          tlp="green"
          lead="Ce que vous savez faire maintenant, et ce qui est en sécurité sur le serveur."
        />
        <div className="grid g-prog">
          <div className="stack">
            <Pane title="$ id">
              <Scene
                type="voxel"
                className="ava3d"
                tip="glisser pour tourner"
                opts={{ rows: identRows(name), color: 'green' }}
                label={`Avatar en voxels de ${name}`}
              />
              <div className="idc">
                <b>uid=0417({name})</b>
                <br />
                gid=100(soc) groups=100(soc),27(analystes)
              </div>
              <div className="kv" style={{ marginTop: 12 }}>
                <div>
                  <span>score</span>
                  <b className="c-g">
                    {view.score}
                    {view.act2.unlocked ? ` + ${view.act2.score}` : ''}
                  </b>
                </div>
                <div>
                  <span>grade</span>
                  <b>{view.level.name}</b>
                </div>
                <div>
                  <span>enquêtes</span>
                  <b>
                    {reports.length
                      ? `${reports.length} terminée${reports.length > 1 ? 's' : ''}`
                      : view.complete
                        ? '1 terminée'
                        : state.startedAt
                          ? '1 en cours'
                          : 'aucune'}
                  </b>
                </div>
                <div>
                  <span>temps</span>
                  <b>{clock}</b>
                </div>
              </div>
              <AccountPanel />
            </Pane>
            <Pane title="grade" right={`${view.xp} XP`} className="hot">
              <div className="grade">
                <small>
                  niveau {lv.index + 1}/{scenario.levels.length}
                </small>
                <b>{lv.name}</b>
                <div className="xpbar" role="img" aria-label={`${pctLv} % vers le grade suivant`}>
                  <i style={{ width: `${pctLv}%` }} />
                </div>
                <small>
                  {lv.next
                    ? `${lv.next - view.xp} XP avant « ${scenario.levels[lv.index + 1][1]} »`
                    : 'Grade maximal atteint.'}
                </small>
              </div>
              <ul className="xpsrc">
                <li>
                  <span>octets restaurés (meilleur score)</span>
                  <b>10 XP</b>
                </li>
                <li>
                  <span>cours validé</span>
                  <b>30 XP</b>
                </li>
                <li>
                  <span>flag du terminal</span>
                  <b>40 XP</b>
                </li>
                <li>
                  <span>badge</span>
                  <b>20 XP</b>
                </li>
              </ul>
              <Link className="btn go sm" to="/certificat" style={{ marginTop: 14, width: '100%' }}>
                Voir mon certificat
              </Link>
            </Pane>
            <Pane title="sauvegardes" right={user ? 'sync serveur' : 'ce navigateur'}>
              <div aria-busy={saved.loading}>
                {saved.loading && !saved.data ? (
                  <SkeletonLines lines={3} />
                ) : snapshots.length ? (
                  snapshots.map((s) => (
                    <div className="bk" key={s.id}>
                      <span>
                        {s.label}
                        <small>{dayTime(s.created_at)}</small>
                      </span>
                      <Button size="sm" onClick={() => restore(s)}>
                        Restaurer
                      </Button>
                    </div>
                  ))
                ) : (
                  <p className="m c-m" style={{ fontSize: 13 }}>
                    Aucun point de restauration pour l’instant. Il s’en crée un à l’ouverture du dossier, à chaque
                    mission résolue et au rapport (les 3 derniers sont gardés).
                  </p>
                )}
              </div>
            </Pane>
          </div>
          <div className="stack">
            <Pane title="progression par mission">
              <Bar label="1 journaux" pct={Math.round((m[1].done / 4) * 100)} />
              <Bar label="2 décodage" pct={Math.round((m[2].done / 4) * 100)} />
              <Bar label="3 chronologie" pct={Math.round((m[3].done / 4) * 100)} />
              <Bar label="4 hameçonnage" pct={Math.round((m[4].done / 4) * 100)} />
              <Bar label="5 capture" pct={Math.round((m[5].done / 4) * 100)} />
              <Bar label="6 riposte" pct={Math.round((m[6].done / 4) * 100)} />
            </Pane>
            <Pane title="badges" right={`${view.badges.length}/${scenario.badges.length}`}>
              <div className="badges b12">
                {scenario.badges.map(([id, label, how]) => {
                  const on = view.badges.includes(id);
                  return (
                    <div key={id} className={`bdg${on ? '' : ' off'}`} title={how}>
                      <PixelIcon rows={ICONS[BADGE_ICONS[id]]} color={on ? 'var(--green)' : 'var(--dim)'} />
                      {label}
                      <small>{how}</small>
                    </div>
                  );
                })}
              </div>
            </Pane>
            <div className="grid g-2">
              <Pane title="académie" right={`${view.lessons.length}/${LESSONS.length}`}>
                <ul className="chk">
                  {LESSONS.map((l) => {
                    const ok = view.lessons.includes(l.id);
                    return (
                      <li key={l.id}>
                        <b className={ok ? '' : 'q'}>{ok ? '[x]' : '[ ]'}</b>
                        <Link to={`/academie/${l.id}`}>{scenario.academy[l.id].title}</Link>
                      </li>
                    );
                  })}
                </ul>
              </Pane>
              <Pane title="git log --oneline" right={user ? 'rapports signés' : undefined}>
                <div className="glog">
                  {reports.map((r) => (
                    <div key={r.id} title={`SHA-256 ${r.sha256}`}>
                      <i>*</i> <u>{r.sha256.slice(0, 7)}</u> {r.case_id === '0417-II' ? 'acte II' : 'enquête'} #
                      {r.case_id}
                      {r.mode === 'crise' ? ' [crise]' : ''}, {r.score}/
                      {r.mode === 'crise' && r.case_id === '0417' ? 150 : 100}
                      {r.duration_s != null ? `, ${formatDuration(r.duration_s)}` : ''}
                    </div>
                  ))}
                  {state.startedAt && !view.complete && (
                    <div>
                      <i>*</i> <u>HEAD</u> enquête #0417 en cours, {view.count}/12 octets
                    </div>
                  )}
                  {user && (
                    <div>
                      <i>*</i> <u>0000000</u> compte créé, {dayTime(user.createdAt)}
                    </div>
                  )}
                  {!user && !state.startedAt && <div className="c-m">Aucune enquête pour l’instant.</div>}
                </div>
              </Pane>
            </div>
            <Leaderboard me={user?.username} refreshKey={reports.length} />
          </div>
        </div>
      </div>
    </main>
  );
}
