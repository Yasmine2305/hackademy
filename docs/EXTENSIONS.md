# Hackademy — Extensions : acte II, Académie, terminal, mode Crise

> Groupe 2 · Hackademy · Yasmine Sellami · Ameni Kharrat

L’enquête de l’objectif 3 tenait en trois missions. Cette version en fait une expérience complète :
une **suite** (acte II, trois missions), une **école** (l’Académie, qui se déclenche quand on échoue),
un **terrain de jeu libre** (le terminal de srv-03), un **défi** (le mode Crise) et une **progression
à long terme** (XP, grades, badges, certificat). Le principe de sécurité ne change pas : **aucune
réponse n’est dans le navigateur**, tout est vérifié par le serveur.

---

## 1. Acte II « Riposte » (missions 4, 5, 6)

Débloqué quand le paquet 0x7F3A de l’acte I est complet. Le rapport #0417 a prouvé l’exfiltration ;
reste à comprendre **comment** l’attaquant a eu le mot de passe, **s’il est encore là**, et à le
**mettre dehors**. Chaque preuve restaure un octet d’un second paquet, 0x9C41 : la réponse du serveur
de commande de l’attaquant, dont les 12 octets de données forment `OPERATOR:NYX`.

| Mission | Outil réel imité | Ce que le joueur fait | Ce qu’il apprend |
|---|---|---|---|
| 4 · Hameçonnage | client mail (mutt), en-têtes | Signale les 4 preuves techniques d’un courriel piégé ; les en-têtes complets sont masqués par défaut, la vraie destination du lien n’apparaît qu’au survol | Domaine sosie, SPF/DKIM, lien trompeur, double extension, bon réflexe (signaler, ne pas répondre) |
| 5 · Capture réseau | Wireshark | Tape de **vrais filtres d’affichage** (`ip.addr == …`, `dns`, `ip.id == 0x7f3a`, `tcp.flags.syn == 1`, `&&`, `!`, `contains`), inspecte le détail et les octets de chaque trame, marque 4 trames | DNS, poignée de main TCP, retransmission (on retrouve le paquet perdu de l’acte I !), balise de malware toutes les 60 s |
| 6 · Confinement | iptables + plan de réponse | Construit des règles de pare-feu (la commande `iptables` s’affiche en direct) et choisit les bonnes mesures parmi 8 ; un tableau montre en direct quels flux sont coupés | INPUT/OUTPUT, source/destination, NIST : confiner sans détruire les preuves ; pourquoi ne pas éteindre, effacer ou contre-attaquer (illégal) |

Les mauvaises décisions ne sont pas juste « fausses » : le serveur explique pourquoi
(« Éteindre la machine efface la mémoire vive… », « Attaquer en retour est illégal, art. 323-1 du Code pénal »).
Les signaux plausibles mais non décisifs (l’urgence d’un mail, une règle secondaire, notifier la CNIL)
ne coûtent rien et sont expliqués.

Fin de l’acte : rapport final #0417-II (attribution, chronologie complète de 18:02 à 08:12, nouveaux IOC,
recommandations : DMARC, MFA, formation, notification CNIL), signé SHA-256 côté serveur pour les comptes.

**Solutions (démonstration)** : M4 : afficher tous les en-têtes, signaler l’expéditeur, `spf=fail`, le lien,
la pièce jointe, réponse B. M5 : trames 3, 6, 12 et 14 (ou 16, 18), réponse B. M6 : `INPUT -s 203.0.113.66 DROP`,
`OUTPUT -d 198.51.100.23 DROP`, « Isoler srv-03 », « Révoquer les accès ».

---

## 2. L’Académie : apprendre quand on échoue

Huit cours courts (4 à 6 minutes), chacun avec **objectifs, trois sections, un labo interactif et un quiz** :

| Cours | Labo interactif | Mission liée |
|---|---|---|
| Les fondamentaux | Triade CIA appliquée au dossier | — |
| Lire un journal d’authentification | Anatomie d’une ligne de auth.log (survol) | 1 |
| Encodage, chiffrement, hachage | Atelier en direct : Base64, ROT-N (curseur), hexadécimal, **SHA-256 réel** (Web Crypto) | 2 |
| MITRE ATT&CK et la chaîne d’attaque | Tactiques cliquables | 3 |
| Démasquer un hameçonnage | Jeu « légitime ou piège ? » (dont un homoglyphe cyrillique) | 4 |
| Lire une capture réseau | Poignée de main TCP animée pas à pas, jusqu’à la perte du 0x7F3A | 5 |
| Répondre à un incident | Cycle NIST SP 800-61 | 6 |
| Survivre dans un terminal Linux | Aide-mémoire des commandes | terminal |

**Le lien avec l’échec** :
- après **2 erreurs** sur une mission, un panneau « Formation recommandée » apparaît dans la mission
  et le cours correspondant est marqué « CONSEILLÉ » dans l’Académie ;
- chaque mission résolue affiche un **débriefing** envoyé par le serveur : ce qu’il fallait voir,
  le piège classique, le geste du pro, et le nombre d’erreurs commises ;
- chaque quiz réussi rapporte un **jeton d’indice** : un indice gratuit, utilisable dans n’importe
  quelle mission. Apprendre devient la meilleure stratégie de jeu.

Les quiz sont **corrigés par le serveur** (`server/src/game/academy.js`) : le navigateur reçoit les
questions, jamais les réponses ni les explications, qui n’arrivent qu’après une tentative. Réessayer
est gratuit.

---

## 3. Le terminal de srv-03

Une copie forensique (lecture seule) du serveur compromis, avec un vrai interpréteur de commandes
**exécuté côté serveur** (`server/src/game/shell.js`, fonction pure, aucun accès au vrai disque) :
`ls -la`, `cd`, `cat`, `head`, `tail`, `grep -i -v -c`, `find -name`, `file`, `wc`, `base64 -d`,
`rot13`, `whois`, `ps`, `netstat`, `history`, **tubes** (`cat auth.log | grep Accepted`), historique
avec ↑↓, complétion avec Tab, Ctrl+L.

Six flags à trouver, chacun relié à une vraie technique d’enquête :

| Défi | Technique |
|---|---|
| Historique effacé ? | fichier caché (`ls -a /var/tmp`), copie d’éditeur laissée avant le `shred` |
| Tâche planifiée suspecte | lire `/etc/cron.d`, le script, puis `base64 -d` (persistance par cron) |
| Qui est derrière 198.51.100.23 ? | `whois` |
| Porte dérobée | clé SSH ajoutée dans `authorized_keys` |
| Configuration illisible | dossier caché `/opt/.nyx`, configuration en ROT13 |
| ??? | easter egg (indice dans `/etc/motd`) |

Easter eggs : `sudo` (« … n’est pas dans le fichier sudoers. Cet incident sera signalé. »),
`rm -rf /`, `nmap` (rappel de la loi), `exit`, `hackademy`.

---

## 4. Mode Crise

Choisi dans le briefing (ou en rejouant depuis le rapport) : **15 minutes** pour l’acte I, **pas d’indice
ni de glossaire**, erreurs à **−8**. Terminé dans les temps : score **×1,5** (jusqu’à 150). Compte à
rebours dans le rail et le centre d’opérations (il clignote sous 2 minutes), cinématique d’intro
dédiée, badge « Sang-froid » et **classement séparé** (`GET /api/leaderboard?mode=crise`, colonne
`mode` ajoutée à la table `reports` par une migration automatique).

---

## 5. Progression : XP, grades, badges, certificat

- **XP** : 10 par octet (meilleur résultat), 30 par cours, 40 par flag, 20 par badge.
- **6 grades** : Stagiaire → Analyste N1 → N2 → N3 → Chasseur de menaces → Légende du SOC
  (notification à chaque promotion).
- **12 badges** calculés par le serveur : Premier octet, Enquêteur, Sans filet, Sans faute, Éclair
  (< 10 min), Sang-froid (Crise), Riposte, Œil de lynx (mission 4 sans erreur), Premier cours, Érudit,
  Root (5 flags), Curieux (flag secret).
- **Rejouer** efface l’enquête mais **garde** cours, jetons dépensés, flags, badges et XP
  (sinon on pourrait regagner des jetons à l’infini).
- **Certificat** imprimable (`/certificat`) : scores des deux actes, compétences acquises, badges,
  empreinte SHA-256.

---

## 6. Mise en scène

- **Cinématiques** plein écran : intro (alerte, glitch « THE MISSING PACKET », 12 octets manquants,
  variante « MODE CRISE »), fin d’acte I (EXFIL:BACKUP octet par octet, annonce de l’acte II), fin
  d’acte II (OPERATOR:NYX, « NYX » géant, bilan). Échap pour passer ; avec « réduire les animations »,
  seule l’image finale s’affiche. Le focus est piégé puis rendu, `role="dialog"`.
- **Prologue façon film, à chaque visite** (une fois par session de navigation, rejouable depuis
  l’accueil ou le panneau son) : écran titre « appuyez sur une touche » (ce geste autorise le son),
  bandes noires de cinéma, grain de pellicule, vignettage, sous-titres. Une minute en six scènes :
  la nuit du 12 mars du point de vue de l’attaquant (terminal dans le noir, force brute, connexion),
  la pluie d’octets de l’exfiltration, la signature « NYX » et l’historique effacé, un silence… puis
  coupure brute sur l’alarme du SOC à 08:31, les douze octets manquants, et le titre.
  (`components/cine/Prologue.jsx`, horloge unique qui synchronise scènes, sous-titres et sons.)
- **Musique d’ambiance générative et adaptative** (`services/sound.js`, Web Audio API, **aucun
  fichier**) : nappe de cordes synthétiques en ré mineur (Dm9 – B♭maj7 – Gm9 – A7sus), basse, vent,
  cloches lointaines aléatoires, le tout dans une réverbération de grande salle calculée en direct.
  L’ambiance suit le joueur : *calme et mystérieuse* à l’accueil et à l’Académie, *tension* en mission
  (battement de cœur, ostinato grave), *crise* en mode Crise (tempo 96, tic-tac d’horloge), *cinéma*
  pendant les cinématiques. Effets de film : impacts « braaam », montées, souffles, alarme.
- **Panneau son** dans l’en-tête : couper tout, volume de la musique et des effets séparés, revoir le
  prologue. Le moteur s’active au premier clic ou à la première touche (règle des navigateurs).
- Nouvelles icônes pixel (courriel, réseau, pare-feu, terminal, 8 badges) et scènes 3D en voxels.

---

## 7. Fichiers ajoutés ou modifiés

| Fichier | Rôle |
|---|---|
| `server/src/game/act2.js` | Scénario de l’acte II (secrets + contenu public) |
| `server/src/game/academy.js` | Quiz (réponses), cours conseillé par mission, débriefings |
| `server/src/game/shell.js` | Terminal simulé, système de fichiers, flags |
| `server/src/game/engine.js` | Moteur étendu : acte II, jetons, Crise, badges, XP |
| `server/src/routes/game.js` | `POST /terminal`, contenu public étendu, rapports d’acte II, classement par mode |
| `server/test/extensions.test.js` | 16 tests : acte II, quiz, jetons, Crise, flags, terminal, aucune fuite |
| `client/src/pages/Mission4-6.jsx`, `RapportRiposte.jsx`, `Academie.jsx`, `Lecon.jsx`, `Terminal.jsx`, `Certificat.jsx` | Nouvelles pages |
| `client/src/academy/lessons.jsx` | Contenu des cours et labos interactifs |
| `client/src/utils/pcapFilter.js` (+ tests) | Analyseur de filtres d’affichage façon Wireshark |
| `client/src/components/cine/Cinematic.jsx` | Cinématiques |
| `client/src/services/sound.js` | Sons synthétisés |
| `client/src/components/ui/Countdown.jsx` | Chrono du mode Crise |
| `client/src/styles/extensions.css` | Styles des nouveautés (même charte) |
| `e2e/site.spec.mjs` | Nouvelles pages, acte II complet, quiz, terminal |

**Tests** : `npm test` → 40 tests serveur + 16 tests client. `npm run test:e2e` → parcours complet des
deux actes, quiz et terminal dans chaque navigateur.
