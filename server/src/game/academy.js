/**
 * Académie : quiz de fin de cours.
 *
 * Le texte des cours vit dans le navigateur (client/src/academy/lessons.jsx) : ce n'est pas un secret.
 * Les quiz, eux, sont ici : le navigateur reçoit les questions et les choix, jamais la bonne réponse
 * ni l'explication, qui n'arrivent qu'après une tentative.
 *
 * Réussir un quiz (toutes les réponses justes) valide le cours et rapporte un jeton d'indice :
 * un indice gratuit, utilisable dans n'importe quelle mission.
 */

/** `a` = index de la bonne réponse, `why` = explication montrée après la tentative. */
export const ACADEMY = {
  bases: {
    title: 'Les fondamentaux',
    mission: null,
    quiz: [
      {
        q: 'Un attaquant copie le fichier des clients sans rien modifier. Quel principe est atteint ?',
        o: ['La disponibilité', 'La confidentialité', 'L’intégrité'],
        a: 1,
        why: 'Les données ont été lues par quelqu’un qui n’en avait pas le droit : c’est la confidentialité. Rien n’est modifié (intégrité) ni rendu inaccessible (disponibilité).',
      },
      {
        q: 'Un mot de passe faible sur un compte exposé à Internet, c’est…',
        o: ['Une vulnérabilité', 'Une menace', 'Un incident'],
        a: 0,
        why: 'La vulnérabilité est la faiblesse. La menace est celui qui pourrait l’exploiter. L’incident, c’est quand il le fait.',
      },
      {
        q: 'Quel est le rôle premier d’un SOC ?',
        o: [
          'Développer les applications de l’entreprise',
          'Surveiller, détecter et répondre aux incidents de sécurité',
          'Vendre des antivirus',
        ],
        a: 1,
        why: 'Le Security Operations Center surveille en continu, trie les alertes et pilote la réponse aux incidents.',
      },
    ],
  },
  journaux: {
    title: 'Lire un journal d’authentification',
    mission: 1,
    quiz: [
      {
        q: 'Trois lignes « Failed password for root » en 7 secondes depuis la même IP évoquent…',
        o: ['Un utilisateur distrait', 'Une attaque par force brute', 'Une panne du serveur SSH'],
        a: 1,
        why: 'Des échecs rapprochés, depuis une même source, sur un compte privilégié : c’est la signature d’une force brute (T1110).',
      },
      {
        q: 'Après une rafale d’échecs, quelle ligne est la plus grave ?',
        o: [
          'Un « Accepted password » depuis la même IP',
          'Un « Accepted publickey » depuis le réseau interne',
          'Une tâche cron qui démarre',
        ],
        a: 0,
        why: 'Une réussite juste après des échecs, depuis la même adresse, veut dire que l’attaquant a trouvé un mot de passe.',
      },
      {
        q: 'Que signifie le préfixe « svc- » dans « svc-backup » ?',
        o: ['Un compte d’administrateur humain', 'Un compte de service, utilisé par un programme', 'Un compte invité'],
        a: 1,
        why: 'Un compte de service lance des tâches automatiques. Une connexion interactive par mot de passe avec ce compte est anormale.',
      },
    ],
  },
  encodage: {
    title: 'Encodage, chiffrement, hachage',
    mission: 2,
    quiz: [
      {
        q: 'Base64 protège-t-il un message ?',
        o: [
          'Oui, il faut une clé pour le lire',
          'Non, c’est un encodage réversible par tous',
          'Oui, il est irréversible',
        ],
        a: 1,
        why: 'Base64 change seulement la représentation. N’importe qui le décode sans clé.',
      },
      {
        q: 'Quelle opération est faite pour être irréversible ?',
        o: ['Le chiffrement AES', 'L’encodage hexadécimal', 'Le hachage SHA-256'],
        a: 2,
        why: 'Un hachage ne se « déchiffre » pas : on ne peut que comparer deux empreintes. C’est pour cela qu’on stocke les mots de passe hachés.',
      },
      {
        q: 'ROT13 appliqué deux fois à « NYX » donne…',
        o: ['ALK', 'NYX', 'XYN'],
        a: 1,
        why: 'L’alphabet a 26 lettres : décaler de 13 puis encore de 13 revient au point de départ.',
      },
    ],
  },
  attck: {
    title: 'MITRE ATT&CK et la chaîne d’attaque',
    mission: 3,
    quiz: [
      {
        q: 'Que décrit une technique comme T1110 dans ATT&CK ?',
        o: ['Un logiciel antivirus', 'Une façon concrète d’attaquer (ici : la force brute)', 'Un numéro de CVE'],
        a: 1,
        why: 'ATT&CK catalogue les comportements des attaquants. T1110 = Brute Force, sous la tactique « Credential Access ».',
      },
      {
        q: 'Dans quel ordre logique ? Archiver (T1560) / Exfiltrer (T1048)',
        o: ['Exfiltrer puis archiver', 'Archiver puis exfiltrer', 'L’ordre n’a pas d’importance'],
        a: 1,
        why: 'On compresse d’abord les données pour les envoyer en un seul transfert, plus rapide et plus discret.',
      },
      {
        q: 'Pourquoi l’effacement des traces (T1070) arrive-t-il en dernier ?',
        o: [
          'Parce que l’attaquant n’a plus besoin de ses commandes une fois le travail fini',
          'Parce que c’est obligatoire',
          'Il arrive toujours en premier',
        ],
        a: 0,
        why: 'Effacer trop tôt gênerait l’attaquant lui-même. Il nettoie une fois ses objectifs atteints.',
      },
    ],
  },
  phishing: {
    title: 'Démasquer un hameçonnage',
    mission: 4,
    quiz: [
      {
        q: 'Lequel de ces domaines appartient vraiment à Defensys (defensys.fr) ?',
        o: ['defensys-it.com', 'intranet.defensys.fr', 'defensys.fr.secure-login.net'],
        a: 1,
        why: 'Seul le domaine qui se termine par « defensys.fr » est le bon. Dans le troisième, le vrai domaine est secure-login.net.',
      },
      {
        q: '« spf=fail » dans l’en-tête Authentication-Results signifie…',
        o: [
          'Le message est trop gros',
          'Le serveur expéditeur n’est pas autorisé à envoyer pour ce domaine',
          'Le destinataire n’existe pas',
        ],
        a: 1,
        why: 'SPF liste les serveurs autorisés d’un domaine. Un échec veut dire que l’expéditeur se fait passer pour quelqu’un d’autre.',
      },
      {
        q: 'Vous recevez un mail douteux. Le bon réflexe ?',
        o: [
          'Cliquer pour vérifier si le lien marche',
          'Répondre pour demander si c’est vrai',
          'Ne rien ouvrir et le signaler au SOC',
        ],
        a: 2,
        why: 'Signaler permet au SOC de bloquer le domaine pour tout le monde. Répondre confirme à l’attaquant que l’adresse est active.',
      },
    ],
  },
  reseau: {
    title: 'Lire une capture réseau',
    mission: 5,
    quiz: [
      {
        q: 'Quelle est la première trame d’une connexion TCP ?',
        o: ['ACK', 'SYN', 'FIN'],
        a: 1,
        why: 'La poignée de main en trois temps : SYN → SYN-ACK → ACK.',
      },
      {
        q: 'Avant de contacter cdn-update.defensys-it.com, une machine envoie d’abord…',
        o: ['Une requête DNS', 'Un ping', 'Un courriel'],
        a: 0,
        why: 'Elle doit traduire le nom en adresse IP : c’est le rôle du DNS. Les requêtes DNS trahissent donc souvent les domaines malveillants.',
      },
      {
        q: 'Une petite requête HTTP envoyée exactement toutes les 60 s vers la même IP, c’est probablement…',
        o: ['Une mise à jour Windows', 'Une balise (beacon) de malware', 'Un utilisateur qui navigue'],
        a: 1,
        why: 'Un humain n’est pas régulier à la seconde près. Cette régularité est typique d’un agent qui attend ses ordres.',
      },
    ],
  },
  riposte: {
    title: 'Répondre à un incident',
    mission: 6,
    quiz: [
      {
        q: 'Quelle phase vient juste après la détection, selon le NIST ?',
        o: ['La restauration', 'Le confinement', 'Les leçons apprises'],
        a: 1,
        why: 'Préparation → Détection et analyse → Confinement, éradication, restauration → Retour d’expérience.',
      },
      {
        q: 'Pourquoi ne pas éteindre une machine compromise ?',
        o: [
          'Pour ne pas perdre la mémoire vive, qui contient des preuves',
          'Parce que ça l’abîme',
          'On peut toujours l’éteindre sans risque',
        ],
        a: 0,
        why: 'Processus actifs, connexions, clés de chiffrement : tout cela disparaît à l’extinction. On isole du réseau à la place.',
      },
      {
        q: 'Pour empêcher srv-03 d’envoyer des données vers 198.51.100.23, il faut une règle…',
        o: ['INPUT, source 198.51.100.23', 'OUTPUT, destination 198.51.100.23', 'INPUT, destination 10.0.3.3'],
        a: 1,
        why: 'C’est srv-03 qui ouvre la connexion vers l’extérieur : c’est donc le trafic sortant (OUTPUT) qu’il faut couper.',
      },
    ],
  },
  terminal: {
    title: 'Survivre dans un terminal Linux',
    mission: null,
    quiz: [
      {
        q: 'Quelle commande affiche aussi les fichiers cachés (qui commencent par un point) ?',
        o: ['ls', 'ls -a', 'cat -a'],
        a: 1,
        why: 'L’option -a (all) de ls montre les fichiers cachés, souvent utilisés pour dissimuler un outil.',
      },
      {
        q: 'Pour trouver « 203.0.113.66 » dans auth.log, on tape…',
        o: ['grep 203.0.113.66 auth.log', 'find 203.0.113.66', 'cd auth.log'],
        a: 0,
        why: 'grep cherche un motif dans le contenu d’un fichier. find cherche des noms de fichiers.',
      },
      {
        q: 'Dans quel dossier trouve-t-on les journaux système ?',
        o: ['/etc', '/var/log', '/home'],
        a: 1,
        why: '/var contient les données qui varient ; /var/log rassemble les journaux. /etc contient la configuration.',
      },
    ],
  },
};
export const LESSON_IDS = Object.keys(ACADEMY);

/** Cours conseillé pour chaque mission (affiché après des erreurs). */
export const LESSON_FOR_MISSION = {
  m1: 'journaux',
  m2: 'encodage',
  m3: 'attck',
  m4: 'phishing',
  m5: 'reseau',
  m6: 'riposte',
};

/** Corrige un quiz. Renvoie le détail, sans rien modifier. */
export function gradeQuiz(lesson, answers) {
  const quiz = ACADEMY[lesson].quiz;
  const correct = quiz.map((q, i) => answers[i] === q.a);
  return { lesson, correct, why: quiz.map((q) => q.why), passed: correct.every(Boolean) };
}

/** Questions sans les réponses, pour le navigateur. */
export function publicAcademy() {
  return Object.fromEntries(
    LESSON_IDS.map((id) => [
      id,
      { title: ACADEMY[id].title, mission: ACADEMY[id].mission, quiz: ACADEMY[id].quiz.map(({ q, o }) => ({ q, o })) },
    ]),
  );
}

/**
 * Débriefing de chaque mission, envoyé seulement une fois la mission résolue :
 * ce qu'il fallait voir, l'erreur la plus fréquente, et le geste du métier.
 */
export const DEBRIEF = {
  1: {
    seen: 'Une force brute (L2–4), un refus (L6), puis la réussite avec svc-backup depuis la même IP (L7), et le flux perdu (L10).',
    trap: 'Marquer la connexion de noc-admin (L5) : elle vient du réseau interne et utilise une clé, c’est normal.',
    pro: 'Un analyste filtre d’abord par adresse source, puis remonte le temps autour de chaque réussite suspecte.',
  },
  2: {
    seen: 'Le message était encodé deux fois : Base64, puis ROT13. Le texte clair donnait la destination et l’heure.',
    trap: 'Croire que c’est chiffré. Base64 et ROT13 ne protègent rien : ils masquent seulement.',
    pro: 'Le « = » final, l’alphabet utilisé et la longueur multiple de 4 suffisent à reconnaître du Base64.',
  },
  3: {
    seen: 'Entrer (T1110, T1078), préparer (T1560), sortir (T1048), effacer (T1070).',
    trap: 'Placer l’exfiltration avant l’archivage : on prépare toujours le colis avant de l’envoyer.',
    pro: 'Relier chaque technique à une preuve (une ligne de journal) : un rapport sans preuve ne vaut rien.',
  },
  4: {
    seen: 'Domaine sosie, SPF en échec, lien dont la destination diffère du texte, pièce jointe à double extension.',
    trap: 'Se fier au nom affiché « Service IT Defensys » : n’importe qui peut écrire ce qu’il veut dans ce champ.',
    pro: 'Lire les en-têtes techniques (Received, Authentication-Results) plutôt que l’apparence du message.',
  },
  5: {
    seen: 'Requête DNS vers le domaine sosie, ouverture du tunnel, retransmission du paquet 0x7F3A, puis une balise toutes les 60 s.',
    trap: 'S’arrêter au transfert de 23:47 : le malware est resté et contacte encore son serveur.',
    pro: 'Filtrer par adresse, puis regarder la régularité des horaires : les machines sont trop ponctuelles pour être humaines.',
  },
  6: {
    seen: 'Bloquer l’entrée de l’attaquant et la sortie vers le C2, isoler srv-03 sans l’éteindre, révoquer svc-backup et la clé SSH.',
    trap: 'Éteindre ou effacer : on détruit les preuves dont la police et l’assurance auront besoin.',
    pro: 'Confiner d’abord, éradiquer ensuite, restaurer en dernier, et tout noter dans la main courante.',
  },
};
