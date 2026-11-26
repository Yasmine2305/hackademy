# API REST Hackademy

Base : `/api`. Corps en JSON. Les routes marquées 🔒 demandent l’en-tête
`Authorization: Bearer <jeton>` obtenu à l’inscription ou à la connexion.
Toutes les erreurs ont la forme `{ "error": "message lisible" }` (plus `fields` pour un formulaire).

## Scénario

| Méthode | Route | Description |
|---|---|---|
| GET | `/scenario` | Contenu public : en-tête du paquet (40 octets), journaux, cartes ATT&CK, message encodé, glossaire, nombre d’indices ; `act2` (courriel, trames de la capture, adresses du pare-feu, plan de réponse, glossaire), `academy` (titres et questions des quiz, **sans** les réponses), `flags` (titres et pistes, **sans** les flags), `badges`, `levels`, `crisis`. **Aucune réponse.** |
| POST | `/terminal` | `{ line, cwd }` → `{ out: [lignes], cwd, prompt, clear? }` : exécute une commande dans la copie simulée de srv-03 (lecture seule, côté serveur). |
| GET | `/health` | `{ ok: true }` |

## Comptes

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| POST | `/auth/register` | `{ username, password, guestState? }` | `201 { token, user }` · `400` invalide · `409` identifiant pris |
| POST | `/auth/login` | `{ username, password, guestState? }` | `200 { token, user }` · `401` · `429` trop de tentatives |
| GET 🔒 | `/auth/me` | — | `{ user }` |
| POST 🔒 | `/auth/logout` | — | `204` |
| DELETE 🔒 | `/auth/me` | `{ password }` | `204` (compte, progression, sauvegardes et rapports supprimés) |
| PATCH 🔒 | `/auth/password` | `{ current, next }` | `204` (les autres sessions sont fermées) · `400` trop court ou identique · `401` mot de passe actuel faux |

`guestState` : la partie jouée sans compte. Elle est reprise si le compte n’a pas encore de partie.

## Partie

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET 🔒 | `/game` | — | `{ state, view, savedAt }` |
| POST | `/game/evaluate` | `{ state }` | `{ state, view }` (partie invitée, rien n’est stocké) |
| POST | `/game/action` | `{ action, state? }` | `{ state, view, events, milestones, result, savedAt }` |

Connecté : l’état stocké sur le serveur fait foi (le `state` envoyé est ignoré) et il est sauvegardé.
Invité : le `state` envoyé est nettoyé, l’action appliquée, le nouvel état renvoyé.

### Actions

| `type` | Paramètres | Effet |
|---|---|---|
| `start` | `mode?` (`normal` ou `crise`) | Démarre le chronomètre, ouvre le dossier |
| `tagLog` | `line` (1-12) | Marque / démarque une ligne du journal (ligne anodine : −4 pts) |
| `answerQ1` | `choice` (0 ou 1) | Question de priorité de la mission 1 |
| `useHint` | `mission` (`m1`…`m6`), `index`, `token?` | Achète un indice (−5 pts), ou le paie avec un jeton de l’Académie (`token: true`, 0 pt). Refusé en mode Crise |
| `setRecipe` | `ops` (tableau de `b64`, `rot`, `hex`, `cae`, `url`) | Recette de décodage |
| `markEntity` | `entity` (`ip` ou `hr`) | Relève une information du texte clair (recette correcte exigée) |
| `placeCard` | `card` (`a`…`e`), `slot` (0-4 ou `null`) | Place une technique dans la chaîne |
| `checkChain` | — | Vérifie l’ordre (erreur : −4 pts) |
| `flagMail` | `id` (élément du courriel) | Mission 4 : signale un élément (anodin : erreur ; urgence : signal sans pénalité) |
| `answerQ4` | `choice` (0-2) | Mission 4 : bon réflexe face au courriel |
| `markFrame` | `frame` (1-20) | Mission 5 : marque une trame de la capture |
| `answerQ5` | `choice` (0 ou 1) | Mission 5 : l’attaquant est-il encore actif ? |
| `addRule` | `rule` `{ chain, field, ip, target }` | Mission 6 : règle de pare-feu (fausse règle : erreur, non gardée) |
| `removeRule` | `index` | Mission 6 : retire une règle |
| `toggleAct` | `act` | Mission 6 : mesure du plan de réponse (mauvaise mesure : erreur expliquée) |
| `answerQuiz` | `lesson`, `answers` (index) | Académie : corrige le quiz → `result { correct, why, passed }` ; réussi : cours validé, +1 jeton |
| `submitFlag` | `flag` | Terminal : valide un flag → `result { flag }` (faux flag : sans pénalité) |
| `reset` | `mode?` | Recommence l’enquête (actes I et II). Les cours, flags, badges et l’XP sont gardés |

Les actions des missions 4 à 6 sont refusées (`400`) tant que l’acte I n’est pas terminé.

### `view` (ce que le joueur a mérité)

```json
{
  "found": [{ "hex": "45", "ch": "E", "t": "Rafale d’échecs SSH", "s": "203.0.113.66 · 23:41" }, null, "…"],
  "count": 1, "score": 4, "rank": "Analyste junior", "hintsUsed": 0, "errors": 0,
  "missions": { "1": { "done": 1, "solved": false }, "2": { "…": "…" }, "3": { "…": "…" } },
  "marks": { "2": "45" }, "q1": null, "recipeClear": false, "chainWrong": [],
  "hints": { "m1": {}, "m2": {}, "m3": {} },
  "complete": false, "report": null
}
```

La vue contient aussi : `act2` (mêmes champs pour le paquet 0x9C41 : `found`, `count`, `score`, `complete`, `report`, marques du courriel et des trames, règles, mesures), `mode`, `crisis` (`deadline`, `onTime`, `multiplier`), `errM` (erreurs par mission), `debrief` (débriefing des missions résolues), `lessons`, `tokens`, `flags`, `badges`, `xp`, `level`.

Score de chaque acte : `round(octets / 12 × 100) − 5 × indices payants − 4 × erreurs`, jamais négatif.
Mode Crise : erreurs à −8, pas d’indice ; acte I terminé en 15 minutes : score × 1,5.

## Progression 🔒

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/progress/snapshots` | Les 3 derniers points de restauration |
| POST | `/progress/snapshots/:id/restore` | `{ state, view, savedAt }` |
| GET | `/progress/reports` | Rapports signés : score, durée, SHA-256 |

## Classement

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/leaderboard?limit=10&mode=normal` | `{ mode, entries: [{ username, score, duration_s, created_at }], players }` : meilleur rapport (acte I) de chaque analyste dans le mode demandé (`normal` ou `crise`), trié par score puis par temps. Aucune donnée privée. |

## Contact

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| POST | `/contact` | `{ email, message }` | `201` · `400 { fields }` · `429` |
