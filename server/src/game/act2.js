/**
 * Acte II « Riposte » — suite du dossier #0417.
 *
 * Le rapport de l'acte I a prouvé l'exfiltration. Reste à comprendre comment le mot de passe de
 * svc-backup a fuité (mission 4), si l'attaquant est toujours là (mission 5), puis à le mettre dehors
 * (mission 6). Chaque preuve restaure un octet d'un second paquet : la réponse du serveur de commande
 * de l'attaquant (0x9C41), dont les 12 octets de données signent l'opérateur.
 *
 * Même règle que l'acte I : les réponses (SECRETS) ne quittent jamais le serveur.
 */

/* ------------------------------------------------------------------ */
/* SECRETS                                                             */
/* ------------------------------------------------------------------ */

/** Paquet 0x9C41 : IPv4 (somme de contrôle valide) + TCP, puis 12 octets « OPERATOR:NYX ». */
export const PACKET2 = (
  '45 00 00 34 9c 41 40 00 3a 06 6d 35 c6 33 64 17 0a 00 03 03 ' +
  '1f 90 cc 14 9e 0b 47 21 6a 70 c2 05 50 18 01 f6 3b 9a 00 00 ' +
  '4f 50 45 52 41 54 4f 52 3a 4e 59 58'
).split(' ');
export const WORD2 = 'OPERATOR:NYX';

/** Mission 4 : éléments du courriel → octet restauré. */
export const MAIL_TO_BYTE = { from: 0, auth: 1, link: 2, att: 3 };
/** Signaux réels mais non techniques : pas de pénalité, pas d'octet. */
export const MAIL_PLAUSIBLE = {
  urgent: 'Bon réflexe : l’urgence est un levier classique. Mais il faut une preuve technique.',
};
export const Q4_ANSWER = 1;

/** Mission 5 : trames de la capture → octet restauré. */
export const FRAME_TO_BYTE = { 3: 0, 6: 1, 12: 2, 14: 3, 16: 3, 18: 3 };
export const FRAME_PLAUSIBLE = [4, 7, 8, 9, 10, 11, 15, 17, 19];
export const Q5_ANSWER = 1;

/** Mission 6 : règles de pare-feu attendues (chaîne, champ, adresse, cible) → octet. */
export const RULES_GOOD = [
  { chain: 'INPUT', field: 'src', ip: '203.0.113.66', target: 'DROP', byte: 0 },
  { chain: 'OUTPUT', field: 'dst', ip: '198.51.100.23', target: 'DROP', byte: 1 },
];
/** Règles utiles mais secondaires : acceptées, sans octet ni pénalité. */
export const RULES_PLAUSIBLE = [
  { chain: 'INPUT', field: 'src', ip: '198.51.100.23', target: 'DROP' },
  { chain: 'OUTPUT', field: 'dst', ip: '203.0.113.66', target: 'DROP' },
];
/** Adresses légitimes : les bloquer casse le service. */
export const LEGIT_IPS = ['10.0.0.53', '10.0.3.41', '10.0.0.12'];

/** Mesures de réponse : bonnes (octet), plausibles (sans pénalité), mauvaises (erreur). */
export const PLAYBOOK_GOOD = { isolate: 2, revoke: 3 };
export const PLAYBOOK_PLAUSIBLE = {
  notify: 'Obligatoire sous 72 h (RGPD), mais ce n’est pas une mesure de confinement.',
  backup: 'À faire, mais après l’éradication : sinon vous restaurez sur une machine encore infectée.',
};
export const PLAYBOOK_BAD = {
  shutdown: 'Éteindre la machine efface la mémoire vive : processus et clés du malware sont perdus.',
  wipe: 'Effacer les journaux détruit vos preuves, c’est exactement ce que voulait l’attaquant.',
  hackback: 'Attaquer en retour est illégal (art. 323-1 du Code pénal), même contre un attaquant.',
  ignore: 'Le malware contacte encore son serveur toutes les 60 s : attendre, c’est le laisser faire.',
};

export const PROOFS2 = [
  { m: 4, t: 'Domaine sosie', s: 'defensys-it.com' },
  { m: 4, t: 'SPF en échec', s: 'Authentication-Results' },
  { m: 4, t: 'Lien trompeur', s: 'texte ≠ destination' },
  { m: 4, t: 'Pièce jointe piégée', s: '.pdf.exe' },
  { m: 5, t: 'Résolution DNS', s: 'cdn-update.defensys-it.com' },
  { m: 5, t: 'Ouverture du tunnel', s: 'SYN → 198.51.100.23:443' },
  { m: 5, t: 'Paquet 0x7F3A retrouvé', s: 'retransmission · trame 12' },
  { m: 5, t: 'Balise toutes les 60 s', s: 'nyx-agent/0.7' },
  { m: 6, t: 'Entrée bloquée', s: 'INPUT -s 203.0.113.66 DROP' },
  { m: 6, t: 'Sortie bloquée', s: 'OUTPUT -d 198.51.100.23 DROP' },
  { m: 6, t: 'srv-03 isolé', s: 'VLAN de quarantaine' },
  { m: 6, t: 'Accès révoqués', s: 'svc-backup + clé SSH' },
];

export const HINTS2 = {
  m4: [
    'Comparez le domaine de l’expéditeur avec celui de l’entreprise, lettre par lettre.',
    'Une ligne d’en-tête dit si le serveur expéditeur était autorisé : cherchez « spf= ».',
    'Survolez le lien (ou donnez-lui le focus) : la vraie destination s’affiche en bas du message.',
  ],
  m5: [
    'Essayez le filtre dns, puis ip.addr == 198.51.100.23.',
    'Le filtre ip.id == 0x7f3a retrouve le paquet perdu de l’acte I.',
    'Après 23:50, srv-03 envoie une petite requête HTTP à intervalle régulier : regardez la colonne Temps.',
  ],
  m6: [
    'Une règle INPUT filtre ce qui entre (champ source), une règle OUTPUT ce qui sort (champ destination).',
    'Bloquez l’attaquant à l’entrée et le serveur de commande à la sortie. Ne touchez pas au DNS interne.',
    'Confiner, ce n’est pas éteindre : on garde la machine allumée pour l’analyse, mais on la coupe du réseau.',
  ],
};

/** Rapport final de l'acte II : envoyé seulement quand les 12 octets du paquet 0x9C41 sont retrouvés. */
export const REPORT2 = {
  title: 'Attribution et confinement : opérateur NYX',
  verdict:
    'Le 12 mars à 18:02, l.martin, administrateur des sauvegardes, a reçu un faux message du « Service IT » ' +
    'envoyé depuis le domaine sosie defensys-it.com. Il a saisi le mot de passe de svc-backup sur la page piégée. ' +
    'L’attaquant s’en est servi à 23:44, a exfiltré les données, puis a laissé un agent (nyx-agent) et une clé SSH ' +
    'pour revenir. Les règles de filtrage et l’isolement de srv-03 ont coupé le canal de commande à 08:12.',
  timeline: [
    ['18:02', 'T1566.002', 'Courriel d’hameçonnage avec lien'],
    ['18:09', 'T1056.003', 'Mot de passe saisi sur la fausse page'],
    ['23:44', 'T1078', 'Connexion avec svc-backup'],
    ['23:46', 'T1071.001', 'Tunnel vers cdn-update.defensys-it.com'],
    ['23:50', 'T1098.004', 'Clé SSH ajoutée (persistance)'],
    ['08:12', 'M1037', 'Filtrage et isolement de srv-03'],
  ],
  iocs: [
    ['Domaine', 'defensys-it.com'],
    ['Expéditeur', 'it-support@defensys-it.com'],
    ['Agent', 'nyx-agent/0.7 · /opt/.nyx'],
    ['Balise', 'HTTP GET /cdn/pixel.gif · 60 s'],
  ],
  recommendations: [
    'Activer DMARC en mode « reject » pour defensys.fr et surveiller les domaines sosies',
    'Imposer la double authentification (MFA) sur tous les comptes à privilèges',
    'Former les équipes à reconnaître l’hameçonnage (exercices réguliers)',
    'Notifier la CNIL sous 72 h : des données clients ont quitté l’entreprise',
  ],
};

/* ------------------------------------------------------------------ */
/* PUBLIC                                                              */
/* ------------------------------------------------------------------ */

/**
 * Courriel reçu par l.martin. Chaque élément cliquable a un identifiant ; aucune indication de
 * ce qui est suspect n'est envoyée.
 */
export const MAIL = {
  headers: [
    ['Return-Path', '<bounce@mx1.defensys-it.com>', null],
    ['Received', 'from mx1.defensys-it.com (198.51.100.23) by mail.defensys.fr', null],
    ['Authentication-Results', 'mail.defensys.fr; spf=fail smtp.mailfrom=defensys-it.com; dkim=none', 'auth'],
    ['From', '"Service IT Defensys" <it-support@defensys-it.com>', 'from'],
    ['To', 'Laurent Martin <l.martin@defensys.fr>', 'to'],
    ['Date', 'Thu, 12 Mar 2026 18:02:41 +0100', 'date'],
    ['Subject', 'URGENT : votre mot de passe expire dans 2 h', 'urgent'],
  ],
  greeting: ['greet', 'Bonjour Laurent,'],
  body: [
    'Suite à la migration du VPN, les mots de passe des comptes de service doivent être revalidés avant ce soir 20 h.',
    'Sans action de votre part, les sauvegardes nocturnes seront suspendues.',
  ],
  link: {
    id: 'link',
    text: 'https://intranet.defensys.fr/reset',
    href: 'http://defensys-it.com/reset.php?u=svc-backup',
  },
  attachment: { id: 'att', name: 'Procedure_VPN.pdf.exe', size: '412 Ko' },
  signature: ['sig', 'Service IT · Defensys · poste 4410'],
};
export const MAIL_IDS = ['from', 'auth', 'link', 'att', 'urgent', 'to', 'date', 'greet', 'sig'];

/**
 * Capture réseau de srv-03 (10.0.3.3), nuit du 12 au 13 mars.
 * [n°, heure, source, destination, protocole, longueur, info, détails]
 */
export const FRAMES = [
  [
    1,
    '23:44:30.102',
    '10.0.3.3',
    '10.0.0.53',
    'DNS',
    74,
    'Standard query A ntp.defensys.fr',
    { id: '0x7e01', sp: 41822, dp: 53 },
  ],
  [
    2,
    '23:44:30.104',
    '10.0.0.53',
    '10.0.3.3',
    'DNS',
    90,
    'Standard query response A 10.0.0.12',
    { id: '0x2b11', sp: 53, dp: 41822 },
  ],
  [
    3,
    '23:45:41.880',
    '10.0.3.3',
    '10.0.0.53',
    'DNS',
    82,
    'Standard query A cdn-update.defensys-it.com',
    { id: '0x7e14', sp: 50117, dp: 53 },
  ],
  [
    4,
    '23:45:41.883',
    '10.0.0.53',
    '10.0.3.3',
    'DNS',
    98,
    'Standard query response A 198.51.100.23',
    { id: '0x2b19', sp: 53, dp: 50117 },
  ],
  [
    5,
    '23:45:52.410',
    '10.0.3.41',
    '10.0.3.3',
    'SSH',
    110,
    'Client: Encrypted packet (len=44)',
    { id: '0x5521', sp: 40022, dp: 22 },
  ],
  [
    6,
    '23:46:58.001',
    '10.0.3.3',
    '198.51.100.23',
    'TCP',
    66,
    '52201 → 443 [SYN] Seq=0 Win=64240',
    { id: '0x7f33', sp: 52201, dp: 443, flags: 'SYN' },
  ],
  [
    7,
    '23:46:58.094',
    '198.51.100.23',
    '10.0.3.3',
    'TCP',
    66,
    '443 → 52201 [SYN, ACK] Seq=0 Ack=1',
    { id: '0x0000', sp: 443, dp: 52201, flags: 'SYN,ACK' },
  ],
  [
    8,
    '23:46:58.095',
    '10.0.3.3',
    '198.51.100.23',
    'TCP',
    54,
    '52201 → 443 [ACK] Seq=1 Ack=1',
    { id: '0x7f34', sp: 52201, dp: 443, flags: 'ACK' },
  ],
  [
    9,
    '23:46:58.097',
    '10.0.3.3',
    '198.51.100.23',
    'TLS',
    583,
    'Client Hello (SNI=cdn-update.defensys-it.com)',
    { id: '0x7f35', sp: 52201, dp: 443, flags: 'PSH,ACK' },
  ],
  [
    10,
    '23:47:01.220',
    '10.0.3.3',
    '198.51.100.23',
    'TLS',
    1514,
    'Application Data [TCP segment, Len=1448]',
    { id: '0x7f38', sp: 52201, dp: 443, flags: 'ACK' },
  ],
  [
    11,
    '23:47:01.221',
    '10.0.3.3',
    '198.51.100.23',
    'TLS',
    1514,
    'Application Data [TCP segment, Len=1448]',
    { id: '0x7f39', sp: 52201, dp: 443, flags: 'ACK' },
  ],
  [
    12,
    '23:47:03.512',
    '10.0.3.3',
    '198.51.100.23',
    'TCP',
    1514,
    '[TCP Retransmission] 52201 → 443 [PSH, ACK] Len=1448',
    { id: '0x7f3a', sp: 52201, dp: 443, flags: 'PSH,ACK', retrans: true },
  ],
  [13, '23:48:10.000', '10.0.3.3', '10.0.0.12', 'NTP', 90, 'NTP Version 4, client', { id: '0x7f41', sp: 123, dp: 123 }],
  [
    14,
    '23:50:12.004',
    '10.0.3.3',
    '198.51.100.23',
    'HTTP',
    248,
    'GET /cdn/pixel.gif?id=srv-03 HTTP/1.1',
    { id: '0x7f52', sp: 52244, dp: 8080, flags: 'PSH,ACK', ua: 'nyx-agent/0.7' },
  ],
  [
    15,
    '23:50:12.098',
    '198.51.100.23',
    '10.0.3.3',
    'HTTP',
    106,
    'HTTP/1.1 204 No Content',
    { id: '0x9c3f', sp: 8080, dp: 52244, flags: 'PSH,ACK' },
  ],
  [
    16,
    '23:51:12.006',
    '10.0.3.3',
    '198.51.100.23',
    'HTTP',
    248,
    'GET /cdn/pixel.gif?id=srv-03 HTTP/1.1',
    { id: '0x7f5d', sp: 52244, dp: 8080, flags: 'PSH,ACK', ua: 'nyx-agent/0.7' },
  ],
  [
    17,
    '23:51:12.101',
    '198.51.100.23',
    '10.0.3.3',
    'HTTP',
    106,
    'HTTP/1.1 204 No Content',
    { id: '0x9c40', sp: 8080, dp: 52244, flags: 'PSH,ACK' },
  ],
  [
    18,
    '23:52:12.003',
    '10.0.3.3',
    '198.51.100.23',
    'HTTP',
    248,
    'GET /cdn/pixel.gif?id=srv-03 HTTP/1.1',
    { id: '0x7f66', sp: 52244, dp: 8080, flags: 'PSH,ACK', ua: 'nyx-agent/0.7' },
  ],
  [
    19,
    '23:52:12.097',
    '198.51.100.23',
    '10.0.3.3',
    'HTTP',
    118,
    'HTTP/1.1 200 OK (12 octets) [paquet 0x9C41, chiffré]',
    { id: '0x9c41', sp: 8080, dp: 52244, flags: 'PSH,ACK' },
  ],
  [20, '23:53:40.550', '10.0.3.3', '10.0.0.255', 'ARP', 42, 'Who has 10.0.3.1? Tell 10.0.3.3', { id: '—' }],
];

/** Adresses proposées dans l'éditeur de règles. */
export const FW_IPS = ['203.0.113.66', '198.51.100.23', '10.0.0.53', '10.0.3.41', '10.0.0.12'];

/** Mesures du plan de réponse (ordre d'affichage mélangé). */
export const PLAYBOOK = {
  shutdown: { n: 'Éteindre srv-03', d: 'Couper l’alimentation pour stopper l’attaque tout de suite.' },
  isolate: { n: 'Isoler srv-03', d: 'Basculer la machine sur un VLAN de quarantaine, sans l’éteindre.' },
  wipe: { n: 'Purger les journaux', d: 'Supprimer les journaux compromis pour repartir sur une base propre.' },
  revoke: { n: 'Révoquer les accès', d: 'Nouveau secret pour svc-backup, retrait de la clé SSH inconnue.' },
  notify: { n: 'Notifier la CNIL', d: 'Déclarer la fuite de données personnelles.' },
  hackback: { n: 'Contre-attaquer', d: 'Scanner et saturer 198.51.100.23 pour faire tomber l’attaquant.' },
  backup: { n: 'Restaurer la sauvegarde', d: 'Remettre srv-03 dans son état du 11 mars.' },
  ignore: { n: 'Surveiller sans agir', d: 'Observer l’attaquant encore 24 h pour en apprendre plus.' },
};
export const PLAYBOOK_POOL = ['shutdown', 'isolate', 'wipe', 'notify', 'revoke', 'hackback', 'backup', 'ignore'];

export const GLOSSARY2 = {
  SPF: 'Liste des serveurs autorisés à envoyer les courriels d’un domaine. « fail » : expéditeur non autorisé.',
  DKIM: 'Signature cryptographique d’un courriel. « none » : message non signé.',
  'Domaine sosie': 'Nom proche du vrai (defensys-it.com au lieu de defensys.fr) pour tromper l’œil.',
  'Double extension': 'Fichier.pdf.exe : Windows masque souvent la dernière extension, la vraie.',
  DNS: 'Annuaire d’Internet : traduit un nom (cdn-update…) en adresse IP.',
  'SYN / ACK': 'Poignée de main TCP : SYN ouvre la connexion, SYN-ACK et ACK la confirment.',
  Retransmission: 'Paquet renvoyé car son accusé de réception n’est jamais arrivé.',
  Balise: 'Beacon : le malware contacte son serveur de commande à intervalle régulier.',
  'C2 / C&C': 'Serveur de commande et de contrôle : d’où l’attaquant pilote ses agents.',
  'INPUT / OUTPUT': 'Chaînes du pare-feu Linux : trafic qui entre dans la machine, ou qui en sort.',
  DROP: 'Le pare-feu jette le paquet sans répondre.',
  Confinement: 'Phase de la réponse à incident : empêcher l’attaque de s’étendre, sans détruire les preuves.',
};

export function publicAct2() {
  return {
    packetId: '0x9C41',
    header: PACKET2.slice(0, 40),
    proofMissions: PROOFS2.map((p) => p.m),
    mail: MAIL,
    frames: FRAMES,
    fwIps: FW_IPS,
    playbook: PLAYBOOK,
    playbookPool: PLAYBOOK_POOL,
    hintCounts: { m4: HINTS2.m4.length, m5: HINTS2.m5.length, m6: HINTS2.m6.length },
    glossary: GLOSSARY2,
  };
}
