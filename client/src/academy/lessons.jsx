/**
 * Contenu des cours de l'Académie (le texte n'est pas secret : il vit dans le navigateur).
 * Les quiz, eux, sont envoyés et corrigés par le serveur (server/src/game/academy.js).
 *
 * Chaque cours : niveau, durée, objectifs, sections (titre + paragraphes), un « labo »
 * interactif, et la mission où on applique.
 */
import { useEffect, useMemo, useState } from 'react';
import { OPS } from '../utils/decoders.js';

/* ------------------------------------------------------------------ */
/* Labos interactifs                                                   */
/* ------------------------------------------------------------------ */

/** Anatomie d'une ligne de journal : on survole chaque partie. */
function LogAnatomy() {
  const parts = [
    ['Mar 12 23:44:51', 'horodatage', 'Quand. Toujours vérifier le fuseau horaire du serveur.'],
    ['srv-03', 'machine', 'Où. Le nom de l’hôte qui a écrit la ligne.'],
    ['sshd[1296]', 'programme[PID]', 'Qui écrit : le service SSH, processus n° 1296.'],
    ['Accepted password', 'événement', 'Quoi : un mot de passe accepté. Après des « Failed », c’est l’alerte.'],
    ['for svc-backup', 'compte', 'Le compte visé. « svc- » = compte de service, pas un humain.'],
    ['from 203.0.113.66', 'source', 'D’où. La même IP que la rafale d’échecs : l’attaquant.'],
    ['port 52190 ssh2', 'détails', 'Port source côté client et version du protocole.'],
  ];
  const [on, setOn] = useState(3);
  return (
    <div className="lab">
      <div className="anat" role="group" aria-label="Parties d’une ligne de journal">
        {parts.map(([t, k], i) => (
          <button
            key={k}
            type="button"
            className={on === i ? 'on' : undefined}
            onMouseEnter={() => setOn(i)}
            onFocus={() => setOn(i)}
            onClick={() => setOn(i)}
          >
            {t}
          </button>
        ))}
      </div>
      <p className="labout" aria-live="polite">
        <b className="c-a">{parts[on][1]}</b> · {parts[on][2]}
      </p>
    </div>
  );
}

async function sha256(text) {
  if (!globalThis.crypto?.subtle) return 'indisponible (page non sécurisée)';
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Atelier : encodage, ROT-N et empreinte SHA-256 en direct. */
function EncodeLab() {
  const [text, setText] = useState('EXFIL vers 198.51.100.23');
  const [n, setN] = useState(13);
  const [hash, setHash] = useState('');
  useEffect(() => {
    let alive = true;
    sha256(text).then((h) => alive && setHash(h));
    return () => {
      alive = false;
    };
  }, [text]);
  const b64 = useMemo(() => {
    try {
      return btoa(unescape(encodeURIComponent(text)));
    } catch {
      return '—';
    }
  }, [text]);
  const rot = text.replace(/[a-z]/gi, (c) => {
    const b = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - b + n) % 26) + b);
  });
  const hex = OPS.hex ? [...new TextEncoder().encode(text)].map((b) => b.toString(16).padStart(2, '0')).join(' ') : '';
  return (
    <div className="lab">
      <label className="field">
        <span>Votre texte</span>
        <input value={text} maxLength={60} onChange={(e) => setText(e.target.value)} />
      </label>
      <dl className="labgrid">
        <dt>Base64 (encodage)</dt>
        <dd>{b64}</dd>
        <dt>
          ROT-{n} (substitution){' '}
          <input
            type="range"
            min="1"
            max="25"
            value={n}
            onChange={(e) => setN(Number(e.target.value))}
            aria-label="Décalage ROT"
          />
        </dt>
        <dd>{rot}</dd>
        <dt>Hexadécimal (encodage)</dt>
        <dd>{hex}</dd>
        <dt>SHA-256 (hachage)</dt>
        <dd className="c-a">{hash}</dd>
      </dl>
      <p className="m c-m" style={{ fontSize: 13 }}>
        Changez une seule lettre : l’empreinte SHA-256 change entièrement. Le Base64, lui, ne change que localement.
      </p>
    </div>
  );
}

/** La chaîne d'attaque : tactiques ATT&CK cliquables. */
function KillChain() {
  const steps = [
    ['Reconnaissance', 'TA0043', 'Repérer la cible : serveurs exposés, adresses mail des employés.'],
    ['Accès initial', 'TA0001', 'Entrer : hameçonnage, mot de passe deviné, faille web.'],
    ['Persistance', 'TA0003', 'Pouvoir revenir : clé SSH ajoutée, tâche planifiée.'],
    ['Accès aux identifiants', 'TA0006', 'Voler des mots de passe : force brute (T1110), fausse page.'],
    ['Collecte', 'TA0009', 'Rassembler les données : archive (T1560).'],
    ['Commande et contrôle', 'TA0011', 'Garder la main à distance : balise HTTP (T1071).'],
    ['Exfiltration', 'TA0010', 'Sortir les données (T1048).'],
    ['Impact', 'TA0040', 'Chiffrer, détruire, ou effacer ses traces.'],
  ];
  const [on, setOn] = useState(1);
  return (
    <div className="lab">
      <ol className="kc">
        {steps.map(([n, id], i) => (
          <li key={id}>
            <button type="button" className={on === i ? 'on' : undefined} onClick={() => setOn(i)}>
              <small>{id}</small>
              {n}
            </button>
          </li>
        ))}
      </ol>
      <p className="labout" aria-live="polite">
        <b className="c-a">{steps[on][0]}</b> · {steps[on][2]}
      </p>
    </div>
  );
}

/** Vrai ou faux domaine ? Entraînement libre (pas noté). */
function DomainGame() {
  const items = [
    ['https://intranet.defensys.fr/conges', true, 'Le domaine se termine par defensys.fr.'],
    ['https://defensys-it.com/reset', false, 'Domaine différent : defensys-it.com n’est pas defensys.fr.'],
    ['https://defensys.fr.login-secure.net', false, 'Le vrai domaine est login-secure.net : lisez de droite à gauche.'],
    ['https://mail.defensys.fr', true, 'Sous-domaine légitime de defensys.fr.'],
    ['https://defensуs.fr', false, 'Le « у » est une lettre cyrillique : attaque par homoglyphe.'],
    ['https://www.defensys.fr/rh', true, 'www est un sous-domaine du vrai domaine.'],
  ];
  const [ans, setAns] = useState({});
  const score = Object.entries(ans).filter(([i, v]) => items[i][1] === v).length;
  return (
    <div className="lab">
      <ul className="dgame">
        {items.map(([url, real, why], i) => (
          <li key={url}>
            <code>{url}</code>
            <span className="row">
              <button
                type="button"
                className={`chip${ans[i] === true ? ' on' : ''}`}
                aria-pressed={ans[i] === true}
                onClick={() => setAns((a) => ({ ...a, [i]: true }))}
              >
                légitime
              </button>
              <button
                type="button"
                className={`chip${ans[i] === false ? ' on' : ''}`}
                aria-pressed={ans[i] === false}
                onClick={() => setAns((a) => ({ ...a, [i]: false }))}
              >
                piège
              </button>
            </span>
            {ans[i] !== undefined && (
              <small className={ans[i] === real ? 'c-g' : 'c-r'}>
                {ans[i] === real ? '[ok] ' : '[non] '}
                {why}
              </small>
            )}
          </li>
        ))}
      </ul>
      <p className="m c-m" style={{ fontSize: 13 }}>
        {Object.keys(ans).length}/{items.length} répondus · {score} juste{score > 1 ? 's' : ''}
      </p>
    </div>
  );
}

/** Poignée de main TCP, animée pas à pas. */
function Handshake() {
  const steps = [
    ['→', 'SYN', 'srv-03 : « je voudrais ouvrir une connexion » (numéro de séquence x)'],
    ['←', 'SYN-ACK', 'serveur : « d’accord, j’ai reçu x » (numéro y, accusé x+1)'],
    ['→', 'ACK', 'srv-03 : « reçu y » : la connexion est ouverte'],
    ['→', 'DATA', 'les données circulent… et chaque segment attend son accusé'],
    ['×', 'perte', 'pas d’accusé : le segment est renvoyé (retransmission). C’est le 0x7F3A !'],
  ];
  const [i, setI] = useState(0);
  return (
    <div className="lab">
      <div className="hs">
        <span className="hsn">srv-03</span>
        <div className="hsl">
          {steps.slice(0, i + 1).map(([d, n, t], k) => (
            <div
              key={n}
              className={`hsm ${d === '←' ? 'back' : ''}${d === '×' ? ' lost' : ''}${k === i ? ' now' : ''}`}
            >
              <b>
                {d === '←' ? '◀' : ''} {n} {d === '←' ? '' : '▶'}
              </b>
              <small>{t}</small>
            </div>
          ))}
        </div>
        <span className="hsn">198.51.100.23</span>
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <button type="button" className="btn sm" disabled={i === 0} onClick={() => setI(i - 1)}>
          ◀ Étape précédente
        </button>
        <button type="button" className="btn sm go" disabled={i === steps.length - 1} onClick={() => setI(i + 1)}>
          Étape suivante ▶
        </button>
      </div>
    </div>
  );
}

/** Cycle de réponse à incident (NIST SP 800-61). */
function NistCycle() {
  const phases = [
    ['Préparation', 'Outils, procédures, contacts, sauvegardes testées. Avant que ça arrive.'],
    ['Détection et analyse', 'Trier les alertes, confirmer l’incident, mesurer son étendue (missions 1 à 5).'],
    ['Confinement, éradication, restauration', 'Isoler, retirer l’attaquant, puis remettre en service (mission 6).'],
    ['Retour d’expérience', 'Qu’est-ce qui a manqué ? On corrige, on forme, on documente.'],
  ];
  const [on, setOn] = useState(2);
  return (
    <div className="lab">
      <div className="nist">
        {phases.map(([n], i) => (
          <button key={n} type="button" className={on === i ? 'on' : undefined} onClick={() => setOn(i)}>
            <small>0{i + 1}</small>
            {n}
          </button>
        ))}
      </div>
      <p className="labout" aria-live="polite">
        <b className="c-a">{phases[on][0]}</b> · {phases[on][1]}
      </p>
    </div>
  );
}

/** Aide-mémoire des commandes. */
function CheatSheet() {
  const rows = [
    ['ls -la', 'tout lister, fichiers cachés compris'],
    ['cd /var/log', 'aller dans un dossier'],
    ['cat fichier', 'afficher un fichier'],
    ['grep -i motif fichier', 'chercher dans un fichier'],
    ['cmd1 | cmd2', 'envoyer la sortie de cmd1 à cmd2'],
    ['find / -name "*.conf"', 'chercher des fichiers par nom'],
    ['file binaire', 'le vrai type d’un fichier'],
    ['ps · netstat', 'processus et connexions en cours'],
  ];
  return (
    <div className="lab">
      <table className="mantab">
        <tbody>
          {rows.map(([c, d]) => (
            <tr key={c}>
              <td>
                <code>{c}</code>
              </td>
              <td>{d}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** La triade CIA, avec un exemple tiré de l'enquête. */
function Triad() {
  const t = [
    ['C', 'Confidentialité', 'Seules les bonnes personnes lisent. Atteinte : le fichier clients exfiltré.'],
    ['I', 'Intégrité', 'Les données ne sont pas modifiées. Atteinte : l’historique effacé par l’attaquant.'],
    ['D', 'Disponibilité', 'Le service répond quand on en a besoin. Atteinte : une sauvegarde détruite.'],
  ];
  return (
    <div className="lab triad">
      {t.map(([l, n, d]) => (
        <div key={l}>
          <b>{l}</b>
          <h4>{n}</h4>
          <p>{d}</p>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Cours                                                               */
/* ------------------------------------------------------------------ */
export const LESSONS = [
  {
    id: 'bases',
    icon: 'shd',
    level: 'débutant',
    minutes: 4,
    goals: ['Connaître la triade CIA', 'Distinguer menace, vulnérabilité et risque', 'Savoir ce que fait un SOC'],
    sections: [
      [
        'Protéger quoi ?',
        'La sécurité informatique protège trois propriétés de l’information : sa confidentialité, son intégrité et sa disponibilité. On parle de triade CIA (en anglais : Confidentiality, Integrity, Availability). Chaque incident en touche au moins une.',
      ],
      [
        'Menace, vulnérabilité, risque',
        'Une vulnérabilité est une faiblesse (un mot de passe faible). Une menace est quelqu’un ou quelque chose qui peut l’exploiter (un attaquant sur Internet). Le risque combine les deux avec l’impact : risque = menace × vulnérabilité × impact.',
      ],
      [
        'Le SOC',
        'Le Security Operations Center est la tour de contrôle : il collecte les journaux, trie les alertes, enquête et coordonne la réponse. Dans Hackademy, vous êtes analyste SOC.',
      ],
    ],
    lab: Triad,
    labTitle: 'La triade CIA, appliquée au dossier #0417',
  },
  {
    id: 'journaux',
    icon: 'log',
    level: 'débutant',
    minutes: 5,
    goals: ['Lire une ligne de syslog', 'Reconnaître une force brute', 'Repérer la connexion qui compte'],
    sections: [
      [
        'Un journal, c’est une boîte noire',
        'Chaque service écrit ce qu’il fait dans un journal (log). Sur Linux, les connexions SSH sont dans /var/log/auth.log. Une ligne = un événement, toujours dans le même ordre : quand, où, qui, quoi.',
      ],
      [
        'La signature d’une force brute',
        'Des « Failed password » en rafale, depuis une même adresse, sur des comptes privilégiés (root, admin) : un programme essaie des milliers de mots de passe. Seul, c’est du bruit. Suivi d’un « Accepted », c’est une intrusion.',
      ],
      [
        'Filtrer, puis remonter le temps',
        'Un analyste ne lit pas tout. Il filtre par adresse suspecte, repère la première réussite, puis regarde ce qui se passe juste après : sessions ouvertes, commandes sudo, connexions sortantes.',
      ],
    ],
    lab: LogAnatomy,
    labTitle: 'Anatomie d’une ligne de auth.log (survolez chaque partie)',
  },
  {
    id: 'encodage',
    icon: 'key',
    level: 'débutant',
    minutes: 6,
    goals: ['Ne plus confondre encodage et chiffrement', 'Reconnaître du Base64', 'Comprendre le hachage'],
    sections: [
      [
        'Trois opérations, trois buts',
        'L’encodage change la représentation (Base64, hexadécimal) : tout le monde peut revenir en arrière. Le chiffrement cache le sens avec une clé (AES) : sans clé, impossible de lire. Le hachage calcule une empreinte (SHA-256) : on ne revient jamais en arrière.',
      ],
      [
        'Reconnaître du Base64',
        'Alphabet A–Z, a–z, 0–9, + et /, une longueur multiple de 4, souvent un ou deux = à la fin. Les attaquants l’utilisent pour faire passer du texte dans des canaux qui n’acceptent pas tous les caractères… ou pour tromper un œil pressé.',
      ],
      [
        'ROT13 et César',
        'Le chiffre de César décale chaque lettre d’un nombre fixe. ROT13 décale de 13 : comme l’alphabet a 26 lettres, l’appliquer deux fois redonne le texte. Ça ne protège rien, mais ça cache un mot-clé à un filtre automatique.',
      ],
    ],
    lab: EncodeLab,
    labTitle: 'Atelier en direct : encodez, décalez, hachez',
  },
  {
    id: 'attck',
    icon: 'clk',
    level: 'intermédiaire',
    minutes: 5,
    goals: ['Lire une technique ATT&CK', 'Remettre une attaque dans l’ordre', 'Relier chaque étape à une preuve'],
    sections: [
      [
        'Un dictionnaire des attaques',
        'MITRE ATT&CK est une base publique qui décrit ce que font réellement les attaquants. Les tactiques sont les objectifs (entrer, rester, voler…), les techniques sont les moyens, numérotés : T1110 = force brute.',
      ],
      [
        'Une logique implacable',
        'Une attaque suit un ordre imposé par la réalité : on ne peut pas exfiltrer avant d’être entré, ni envoyer une archive avant de l’avoir créée. C’est ce qui permet de reconstituer une chronologie, même avec des preuves en désordre.',
      ],
      [
        'Toujours une preuve',
        'Dans un rapport, chaque étape cite sa source : « T1560, auth.log ligne 9 ». Une chronologie sans preuve est une opinion.',
      ],
    ],
    lab: KillChain,
    labTitle: 'Les grandes tactiques d’une attaque (cliquez)',
  },
  {
    id: 'phishing',
    icon: 'mail',
    level: 'débutant',
    minutes: 5,
    goals: ['Lire un domaine correctement', 'Comprendre SPF et DKIM', 'Adopter le bon réflexe'],
    sections: [
      [
        '90 % des attaques commencent par un mail',
        'L’hameçonnage (phishing) trompe une personne pour qu’elle donne un mot de passe ou ouvre un fichier piégé. Il joue sur l’urgence, l’autorité et la peur : « votre compte expire dans 2 h ».',
      ],
      [
        'Le nom affiché ment, le domaine non',
        'N’importe qui peut écrire « Service IT » comme nom d’expéditeur. Ce qui compte est le domaine, après le @, et dans un lien, ce qui précède le premier / : on le lit de droite à gauche. Survolez toujours un lien avant de cliquer.',
      ],
      [
        'Les en-têtes ne mentent pas',
        'SPF vérifie que le serveur expéditeur est autorisé pour ce domaine, DKIM qu’une signature valide est présente, DMARC dit quoi faire en cas d’échec. « spf=fail » est une preuve technique.',
      ],
    ],
    lab: DomainGame,
    labTitle: 'Entraînement : légitime ou piège ?',
  },
  {
    id: 'reseau',
    icon: 'net',
    level: 'intermédiaire',
    minutes: 6,
    goals: ['Lire une trame', 'Comprendre la poignée de main TCP', 'Repérer une balise de malware'],
    sections: [
      [
        'Une capture, ce sont des enveloppes',
        'Chaque trame a une adresse source, une destination, un protocole et un contenu. Wireshark les affiche dans l’ordre, et les filtres (ip.addr == …, dns, tcp.port == 443) font ressortir celles qui comptent.',
      ],
      [
        'Le DNS trahit les intentions',
        'Avant de contacter un serveur par son nom, une machine demande son adresse au DNS. Une requête vers un domaine inconnu, juste avant un gros transfert, est un indice fort.',
      ],
      [
        'Les machines sont trop ponctuelles',
        'Un malware contacte son serveur de commande (C2) à intervalle fixe pour recevoir ses ordres : c’est une balise (beacon). Des requêtes identiques toutes les 60 secondes pile, ce n’est pas un humain.',
      ],
    ],
    lab: Handshake,
    labTitle: 'La poignée de main TCP, pas à pas',
  },
  {
    id: 'riposte',
    icon: 'fw',
    level: 'intermédiaire',
    minutes: 5,
    goals: ['Connaître les phases du NIST', 'Confiner sans détruire les preuves', 'Écrire une règle de pare-feu'],
    sections: [
      [
        'Ne pas paniquer, suivre le plan',
        'Le guide NIST SP 800-61 découpe la réponse en quatre phases. L’ordre compte : confiner avant d’éradiquer, éradiquer avant de restaurer, sinon l’attaquant revient par la même porte.',
      ],
      [
        'Confiner ≠ éteindre',
        'Éteindre une machine efface la mémoire vive : processus malveillants, connexions, clés. On l’isole plutôt sur un réseau de quarantaine. Et on ne supprime jamais un journal : c’est une preuve.',
      ],
      [
        'Le pare-feu, en deux mots',
        'INPUT filtre ce qui entre dans la machine, OUTPUT ce qui en sort. -s désigne la source, -d la destination, -j DROP jette le paquet. Pour couper une balise, on bloque la sortie vers le C2.',
      ],
    ],
    lab: NistCycle,
    labTitle: 'Le cycle de réponse à incident (NIST)',
  },
  {
    id: 'terminal',
    icon: 'term',
    level: 'débutant',
    minutes: 4,
    goals: ['Se déplacer dans Linux', 'Trouver un fichier caché', 'Enchaîner des commandes'],
    sections: [
      [
        'L’arborescence Linux',
        'Tout part de / (la racine). /etc contient la configuration, /var/log les journaux, /home les dossiers des utilisateurs, /tmp et /var/tmp les fichiers temporaires, /opt les logiciels ajoutés… et parfois les outils d’un attaquant.',
      ],
      [
        'Les fichiers cachés',
        'Un nom qui commence par un point (.bash_history, .ssh) n’apparaît pas avec ls. Il faut ls -a. Les attaquants adorent les dossiers comme /opt/.nyx.',
      ],
      [
        'Le tube |',
        'Le tube envoie la sortie d’une commande à la suivante : cat auth.log | grep Accepted. C’est la base de toute enquête en ligne de commande.',
      ],
    ],
    lab: CheatSheet,
    labTitle: 'Aide-mémoire : à essayer dans le terminal de srv-03',
  },
];

export const lessonById = (id) => LESSONS.find((l) => l.id === id);
