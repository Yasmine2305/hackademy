/* Tests des extensions : acte II, Académie, jetons, mode Crise, terminal, badges et niveaux. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAction, blankState, buildView, sanitizeState } from '../src/game/engine.js';
import { runCommand, parse, FLAGS } from '../src/game/shell.js';
import { publicContent } from '../src/routes/game.js';

const T0 = new Date('2026-03-13T08:31:00Z');
const at = (min) => new Date(T0.getTime() + min * 60_000);

function play(actions, state = blankState(), now = T0) {
  let res = { state, events: [], milestones: [], result: null };
  for (const a of actions) res = applyAction(res.state, a, typeof now === 'function' ? now() : now);
  return res;
}

const ACT1 = [
  { type: 'start' },
  ...[2, 6, 7, 10].map((line) => ({ type: 'tagLog', line })),
  { type: 'answerQ1', choice: 1 },
  { type: 'setRecipe', ops: ['b64', 'rot'] },
  { type: 'markEntity', entity: 'ip' },
  { type: 'markEntity', entity: 'hr' },
  ...['a', 'b', 'c', 'd', 'e'].map((card, slot) => ({ type: 'placeCard', card, slot })),
  { type: 'checkChain' },
];
const M4 = [
  ...['from', 'auth', 'link', 'att'].map((id) => ({ type: 'flagMail', id })),
  { type: 'answerQ4', choice: 1 },
];
const M5 = [...[3, 6, 12, 14].map((frame) => ({ type: 'markFrame', frame })), { type: 'answerQ5', choice: 1 }];
const M6 = [
  { type: 'addRule', rule: { chain: 'INPUT', field: 'src', ip: '203.0.113.66', target: 'DROP' } },
  { type: 'addRule', rule: { chain: 'OUTPUT', field: 'dst', ip: '198.51.100.23', target: 'DROP' } },
  { type: 'toggleAct', act: 'isolate' },
  { type: 'toggleAct', act: 'revoke' },
];

test('acte II verrouillé tant que l’acte I n’est pas fini', () => {
  assert.throws(() => play([{ type: 'flagMail', id: 'from' }]), /acte I/);
  const v = buildView(blankState());
  assert.equal(v.act2.unlocked, false);
  assert.equal(v.act2.count, 0);
});

test('acte II complet : 12 octets, mot OPERATOR:NYX, jalon et rapport final', () => {
  const r = play([...ACT1, ...M4, ...M5, ...M6]);
  const v = buildView(r.state);
  assert.equal(v.act2.count, 12);
  assert.equal(v.act2.complete, true);
  assert.equal(v.act2.report.word, 'OPERATOR:NYX');
  assert.equal(v.act2.found.map((f) => f.ch).join(''), 'OPERATOR:NYX');
  assert.ok(r.milestones.includes('acte II terminé'));
  assert.equal(v.act2.score, 100);
  assert.ok(v.badges.includes('acte2') && v.badges.includes('lynx'));
  assert.ok(v.debrief[6].seen);
});

test('mission 4 : élément anodin = erreur, urgence = signal sans pénalité', () => {
  const base = play(ACT1).state;
  const r1 = play([{ type: 'flagMail', id: 'date' }], base);
  assert.equal(r1.state.errors2, 1);
  assert.equal(r1.state.errM.m4, 1);
  assert.equal(r1.state.errors, 0, 'les erreurs de l’acte II ne touchent pas le score de l’acte I');
  const r2 = play([{ type: 'flagMail', id: 'urgent' }], base);
  assert.equal(r2.state.errors2, 0);
  assert.equal(r2.events[0].kind, 'info');
});

test('mission 5 : les balises répétées visent le même octet', () => {
  const base = play(ACT1).state;
  const r = play(
    [14, 16, 18].map((frame) => ({ type: 'markFrame', frame })),
    base,
  );
  assert.deepEqual(r.state.frames, [18]);
  assert.equal(buildView(r.state).act2.count, 1);
});

test('mission 6 : bloquer le DNS interne ou contre-attaquer est une erreur', () => {
  const base = play(ACT1).state;
  const r = play(
    [
      { type: 'addRule', rule: { chain: 'OUTPUT', field: 'dst', ip: '10.0.0.53', target: 'DROP' } },
      { type: 'toggleAct', act: 'hackback' },
      { type: 'toggleAct', act: 'shutdown' },
    ],
    base,
  );
  assert.equal(r.state.errors2, 3);
  assert.equal(r.state.rules.length, 0, 'une règle fausse n’est pas gardée');
  assert.deepEqual(r.state.acts, []);
  assert.throws(() => play([{ type: 'addRule', rule: { chain: 'X', field: 'src', ip: '1.2.3.4' } }], base), /invalide/);
});

test('Académie : quiz corrigé côté serveur, cours validé, +1 jeton', () => {
  const bad = play([{ type: 'answerQuiz', lesson: 'encodage', answers: [0, 0, 0] }]);
  assert.equal(bad.result.passed, false);
  assert.equal(bad.state.lessons.length, 0);
  assert.equal(bad.result.why.length, 3);
  const ok = play([{ type: 'answerQuiz', lesson: 'encodage', answers: [1, 2, 1] }]);
  assert.equal(ok.result.passed, true);
  const v = buildView(ok.state);
  assert.deepEqual(v.lessons, ['encodage']);
  assert.equal(v.tokens, 1);
  assert.ok(v.badges.includes('eleve'));
});

test('jeton d’indice : indice gratuit, une seule fois', () => {
  const s = play([{ type: 'answerQuiz', lesson: 'journaux', answers: [1, 0, 1] }]).state;
  const r = play([{ type: 'useHint', mission: 'm1', index: 0, token: true }], s);
  assert.equal(buildView(r.state).tokens, 0);
  assert.equal(r.state.free.length, 1);
  assert.throws(() => play([{ type: 'useHint', mission: 'm1', index: 1, token: true }], r.state), /jeton/i);
  // indice gratuit : le score de l'acte I ne baisse pas
  const full = play(ACT1, r.state);
  assert.equal(buildView(full.state).score, 100);
});

test('rejouer garde les cours, flags et badges, efface l’enquête', () => {
  const s = play([
    ...ACT1,
    { type: 'answerQuiz', lesson: 'bases', answers: [1, 0, 1] },
    { type: 'submitFlag', flag: FLAGS.whois.flag },
  ]).state;
  const r = play([{ type: 'reset', mode: 'crise' }], s);
  const v = buildView(r.state);
  assert.equal(v.count, 0);
  assert.deepEqual(v.lessons, ['bases']);
  assert.deepEqual(v.flags, ['whois']);
  assert.ok(v.badges.includes('acte1'));
  assert.equal(v.mode, 'crise');
  assert.ok(v.xp > 0);
});

test('mode Crise : pas d’indice, erreurs à −8, ×1,5 dans les temps', () => {
  const start = play([{ type: 'start', mode: 'crise' }]).state;
  assert.throws(() => play([{ type: 'useHint', mission: 'm1', index: 0 }], start), /Crise/);
  const err = play([{ type: 'tagLog', line: 1 }], start);
  assert.match(err.events[0].text, /−8 pts/);
  let minute = 0;
  const fast = play(ACT1.slice(1), start, () => at((minute += 0.2)));
  const v = buildView(fast.state);
  assert.equal(v.crisis.onTime, true);
  assert.equal(v.score, 150);
  assert.ok(v.badges.includes('crise'));
  const slow = play(ACT1.slice(1), start, () => at(20));
  assert.equal(buildView(slow.state).score, 100);
  assert.equal(buildView(slow.state).crisis.onTime, false);
});

test('flags : valides, doublons et faux flags sans pénalité', () => {
  const r = play([
    { type: 'submitFlag', flag: FLAGS.cron.flag },
    { type: 'submitFlag', flag: FLAGS.cron.flag },
    { type: 'submitFlag', flag: 'FLAG{nope}' },
  ]);
  assert.deepEqual(r.state.flags, ['cron']);
  assert.equal(r.state.errors, 0);
  const all = play(Object.values(FLAGS).map((f) => ({ type: 'submitFlag', flag: f.flag })));
  const v = buildView(all.state);
  assert.ok(v.badges.includes('root') && v.badges.includes('curieux'));
});

test('sanitizeState accepte une ancienne partie (v1) et rejette les valeurs forgées', () => {
  const s = sanitizeState({
    tags: [2],
    errors: 3,
    lessons: ['bases', 'inexistant'],
    tokensSpent: 9,
    flags: ['whois', 'faux'],
    earned: ['root', 'pirate'],
    rules: [{ chain: 'INPUT', field: 'src', ip: '6.6.6.6', target: 'DROP' }],
    acts: ['hackback', 'isolate'],
    mode: 'dieu',
  });
  assert.deepEqual(s.lessons, ['bases']);
  assert.equal(s.tokensSpent, 1);
  assert.deepEqual(s.flags, ['whois']);
  assert.deepEqual(s.earned, ['root']);
  assert.deepEqual(s.rules, []);
  assert.deepEqual(s.acts, ['isolate']);
  assert.equal(s.mode, 'normal');
  assert.equal(s.errM.m4, 0);
});

test('niveaux : l’XP fait monter de grade', () => {
  let state = blankState();
  const events = [];
  for (const a of [...ACT1, ...M4, ...M5, ...M6]) {
    const r = applyAction(state, a, T0);
    state = r.state;
    events.push(...r.events);
  }
  const v = buildView(state);
  assert.ok(v.xp >= 220);
  assert.notEqual(v.level.name, 'Stagiaire');
  assert.ok(events.some((e) => e.kind === 'level'));
});

/* ------------------------------ terminal ------------------------------ */
const sh = (line, cwd) => runCommand(line, cwd);

test('terminal : ls, cd, cat, et dossiers interdits', () => {
  assert.equal(sh('pwd').out[0], '/home/analyste');
  assert.match(sh('ls').out[0], /LISEZMOI\.txt/);
  const cd = sh('cd /var/log');
  assert.equal(cd.cwd, '/var/log');
  assert.equal(cd.prompt, '/var/log');
  assert.match(sh('cat auth.log', '/var/log').out.join('\n'), /Accepted password for svc-backup/);
  assert.match(sh('cat /etc/shadow').out[0], /Permission/);
  assert.match(sh('ls /root').out[0], /Permission/);
  assert.match(sh('cd ../../..', '/var/log').cwd, /^\/$/);
});

test('terminal : tubes, grep, find, fichiers cachés', () => {
  const g = sh('cat /var/log/auth.log | grep -c Failed');
  assert.equal(g.out[0], '3');
  assert.ok(!sh('ls /var/tmp').out.join('').includes('.bash_history.swp'));
  assert.ok(sh('ls -a /var/tmp').out.join('').includes('.bash_history.swp'));
  assert.ok(sh('find / -name "*.conf"').out.includes('/opt/.nyx/agent.conf'));
  assert.deepEqual(parse('grep "a b" f | wc -l'), [
    ['grep', 'a b', 'f'],
    ['wc', '-l'],
  ]);
});

test('terminal : chaque flag est atteignable avec de vraies commandes', () => {
  const out = (line) => sh(line).out.join('\n');
  assert.ok(out('cat /var/tmp/.bash_history.swp').includes(FLAGS.historique.flag));
  assert.ok(out('cat /usr/local/bin/backup-check | base64 -d').includes(FLAGS.cron.flag));
  assert.ok(out('whois 198.51.100.23').includes(FLAGS.whois.flag));
  assert.ok(out('cat ~/../svc-backup/.ssh/authorized_keys').includes(FLAGS.porte.flag));
  assert.ok(!out('cat /opt/.nyx/agent.conf').includes(FLAGS.config.flag));
  assert.ok(out('rot13 /opt/.nyx/agent.conf').includes(FLAGS.config.flag));
  assert.ok(out('sudo make me a sandwich').includes(FLAGS.sandwich.flag));
  assert.match(out('sudo cat /etc/shadow'), /sudoers/);
  assert.match(out('rm -rf /'), /lecture seule/);
  assert.match(out('frobnicate'), /introuvable/);
});

test('contenu public : ni réponses, ni flags, ni mot final de l’acte II', () => {
  const raw = JSON.stringify(publicContent());
  assert.ok(!raw.includes('FLAG{'));
  assert.ok(!raw.includes('OPERATOR'));
  assert.ok(!raw.includes('EXFIL'));
  assert.ok(!raw.includes('"why"'), 'les explications des quiz ne fuitent pas');
  const quiz = Object.values(publicContent().academy).flatMap((l) => l.quiz);
  assert.ok(
    quiz.every((q) => !('a' in q)),
    'les bonnes réponses des quiz ne fuitent pas',
  );
});
