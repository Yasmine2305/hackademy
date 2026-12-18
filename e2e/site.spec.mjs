/**
 * Tests de bout en bout : un vrai navigateur ouvre le site et l'utilise comme une personne.
 * Le même fichier est rejoué sur chaque navigateur déclaré dans playwright.config.mjs.
 */
import { test, expect } from '@playwright/test';

const PAGES = [
  ['/', 'The Missing Packet'],
  ['/acces', 'Accès analyste'],
  ['/briefing', 'Briefing de mission'],
  ['/centre', 'Centre d’opérations'],
  ['/centre/mission-1', 'Analyser les journaux'],
  ['/centre/mission-2', 'Décoder le message'],
  ['/centre/mission-3', 'Reconstituer l’attaque'],
  ['/centre/mission-4', 'Riposte'],
  ['/centre/mission-5', 'Riposte'],
  ['/centre/mission-6', 'Riposte'],
  ['/rapport', 'Rapport d’incident'],
  ['/rapport/riposte', 'Rapport final'],
  ['/academie', 'Académie'],
  ['/academie/encodage', 'Encodage, chiffrement, hachage'],
  ['/terminal', 'Terminal srv-03'],
  ['/progression', 'Votre progression'],
  ['/certificat', 'Certificat'],
  ['/a-propos', 'man hackademy'],
  ['/charte', 'Charte graphique'],
  ['/page-qui-nexiste-pas', 'Ce paquet-là non plus'],
];

/** Relève les erreurs JavaScript et les messages d'erreur de la console. */
function watchErrors(page, browserName) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(`exception : ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    // WebKit écrit ce message quand on change de page alors qu'un morceau de code était
    // encore en téléchargement (chargement interrompu). Vérifié : 0 occurrence quand chaque
    // page se charge jusqu'au bout. On l'ignore donc, et seulement sous WebKit.
    if (browserName === 'webkit' && m.text() === 'TypeError: Importing a module script failed.') return;
    errors.push(`console : ${m.text()}`);
  });
  return errors;
}

/**
 * Le site fait défiler la page en douceur (scroll-behavior: smooth). Pendant les tests,
 * on coupe cette animation : sous WebKit, Playwright attendrait sinon qu'un élément
 * « arrête de bouger » avant de cliquer dessus. Sans effet sur ce qui est vérifié.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    // le prologue (joué à chaque visite) est déjà « vu » : les tests vont droit au site
    sessionStorage.setItem('hackademy.prologue', 'vu');
    document.addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style');
      s.textContent = 'html{scroll-behavior:auto!important}';
      document.head.appendChild(s);
    });
  });
});

/** Passe la cinématique en cours (bouton « Passer » / « Continuer », comme un joueur pressé). */
async function skipCinematic(page) {
  const dialog = page.getByRole('dialog', { name: 'Cinématique' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: /Passer|Continuer/ }).click();
  await expect(dialog).toBeHidden();
}

/** Joue une suite d'actions auprès de l'API et range la partie invitée dans le navigateur. */
async function seedGuest(page, actions) {
  let state = null;
  for (const action of actions) {
    const r = await page.request.post('/api/game/action', { data: { action, state } });
    expect(r.ok(), `action ${action.type}`).toBeTruthy();
    state = (await r.json()).state;
  }
  await page.addInitScript((s) => localStorage.setItem('hackademy.guest.v1', JSON.stringify(s)), state);
  return state;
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

const horizontalOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test.describe('Affichage', () => {
  test('toutes les pages s’affichent, sans erreur ni débordement horizontal', async ({ page, browserName }) => {
    const errors = watchErrors(page, browserName);
    for (const [path, title] of PAGES) {
      await page.goto(path);
      await expect(page.locator('main h1').first(), `titre de ${path}`).toContainText(title);
      expect(await horizontalOverflow(page), `débordement horizontal sur ${path}`).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
  });

  test('tablette (768 px) : barre d’onglets et aucune page qui déborde', async ({ page, isMobile }) => {
    test.skip(isMobile, 'déjà couvert par les projets mobiles');
    await page.setViewportSize({ width: 768, height: 1024 });
    for (const [path] of PAGES) {
      await page.goto(path);
      await expect(page.locator('main')).toBeVisible();
      expect(await horizontalOverflow(page), `débordement horizontal sur ${path}`).toBeLessThanOrEqual(0);
    }
    await expect(page.locator('.tabbar')).toBeVisible();
    await expect(page.locator('.tabbar a')).toHaveCount(8);
  });

  test('navigation adaptée à la taille d’écran', async ({ page, isMobile }) => {
    await page.goto('/');
    if (isMobile) {
      await expect(page.locator('.tabbar')).toBeVisible();
      await page.locator('.tabbar a', { hasText: 'centre' }).click();
    } else {
      await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible();
      await page
        .getByRole('navigation', { name: 'Navigation principale' })
        .getByRole('link', { name: /centre/ })
        .click();
    }
    await expect(page).toHaveURL(/\/centre$/);
    await expect(page.locator('main h1')).toContainText('Centre d’opérations');
  });

  test('3D : chaque scène visible s’affiche (WebGL) ou bascule sur son repli', async ({ page }) => {
    await page.goto('/');
    const scene = page.locator('.scene').first();
    // la scène quitte l'état « chargement » : soit un canvas WebGL, soit la grille de repli
    await expect(scene).not.toHaveClass(/loading3d/, { timeout: 20_000 });
    const hasCanvas = (await scene.locator('canvas').count()) > 0;
    const fallback = await scene.evaluate((el) => el.classList.contains('no3d'));
    expect(hasCanvas || fallback).toBe(true);
    test.info().annotations.push({ type: '3D', description: hasCanvas ? 'WebGL actif' : 'repli sans WebGL' });

    // netteté : la 3D est dessinée avec autant de pixels que l'écran en affiche
    // (densité de l'écran × agrandissement grand écran ; plafond 1,5 sur téléphone, sinon budget
    // d'une image 4K par scène — même règle que pixelRatioFor() dans components/three/engine.js)
    if (hasCanvas) {
      const m = await scene.evaluate((el) => {
        const c = el.querySelector('canvas');
        const ui = window.__uiScale || 1;
        const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 768;
        let want = (window.devicePixelRatio || 1) * ui;
        if (phone) want = Math.min(want, 1.5);
        const w = el.clientWidth;
        const h = el.clientHeight;
        const budget = Math.min(Math.sqrt((3840 * 2160) / (w * h)), 8192 / Math.max(w, h));
        return {
          drawn: c.width / c.getBoundingClientRect().width,
          expected: Math.min(want, Math.max(1, budget)) / ui,
        };
      });
      expect(m.drawn, 'pixels dessinés par pixel affiché').toBeCloseTo(m.expected, 1);
    }
  });

  // Zoom par pincement (pavé tactile) : le navigateur agrandit l'image sans changer devicePixelRatio.
  // Sans correction, la 3D restait à la résolution d'origine et paraissait pixelisée.
  // Le pincement ne peut être simulé que dans les navigateurs Chromium (protocole CDP).
  test('3D : reste nette après un zoom par pincement', async ({ page, browserName, isMobile }) => {
    test.skip(browserName !== 'chromium' || isMobile, 'pincement simulable seulement sous Chromium ordinateur');
    test.skip(Boolean(test.info().project.use.reducedMotion), 'scène statique sur ce banc de test');
    await page.goto('/');
    const scene = page.locator('.scene').first();
    await expect(scene).not.toHaveClass(/loading3d/, { timeout: 20_000 });
    test.skip((await scene.locator('canvas').count()) === 0, 'WebGL indisponible');
    const ratio = () => scene.evaluate((el) => el.querySelector('canvas').width / el.clientWidth);
    const before = await ratio();
    const box = await scene.boundingBox();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.synthesizePinchGesture', {
      x: Math.round(box.x + box.width / 2),
      y: Math.round(box.y + Math.min(box.height, 400) / 2),
      scaleFactor: 2,
      relativeSpeed: 2000,
    });
    // le moteur recalcule 200 ms après la fin du geste
    await expect.poll(ratio, { timeout: 5_000 }).toBeGreaterThan(before * 1.5);
  });
});

test.describe('Grands écrans', () => {
  test('au-delà de 1 600 px, le site s’agrandit pour remplir l’écran', async ({ page }) => {
    await page.goto('/');
    // la page est chargée à la demande (React.lazy) : on attend qu'elle soit affichée avant de mesurer
    await page.locator('main .wrap').first().waitFor();
    const m = await page.evaluate(() => {
      const r = document.querySelector('main .wrap').getBoundingClientRect();
      return { width: window.innerWidth, scale: window.__uiScale, fill: r.width / window.innerWidth };
    });
    const expected = Math.min(3, Math.max(1, m.width / 1600));
    expect(m.scale).toBeCloseTo(expected, 2);
    // la colonne de contenu occupe au moins 85 % de la largeur dès que l'écran dépasse 1 280 px
    if (m.width >= 1280) expect(m.fill).toBeGreaterThan(0.85);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });
});

test.describe('Enquête', () => {
  test('parcours complet : briefing, 3 missions, rapport à 100/100', async ({ page, browserName }) => {
    const errors = watchErrors(page, browserName);
    await page.goto('/briefing');
    await page.getByRole('button', { name: /Accepter la mission/ }).click();
    await skipCinematic(page);
    await expect(page).toHaveURL(/\/centre$/);

    // Mission 1 : marquer les 4 lignes de l'intrusion, puis choisir la bonne priorité
    await page.getByRole('link', { name: /Analyser les journaux/ }).click();
    for (const line of [2, 6, 7, 10]) {
      const row = page.locator(`.ll[data-log="${line}"]`);
      await row.click();
      await expect(row).toHaveAttribute('aria-pressed', 'true');
    }
    await page.locator('.opt').nth(1).click();
    await expect(page.getByText('MISSION 1 RÉSOLUE.')).toBeVisible();

    // Mission 2 : recette Base64 puis ROT13, puis les deux informations du texte clair
    await page.locator('.mtabs a', { hasText: 'décodage' }).click();
    await page.getByRole('button', { name: /From Base64/ }).click();
    await expect(page.locator('.rec .stepc')).toHaveCount(1);
    await page.getByRole('button', { name: /^ROT13/ }).click();
    await expect(page.locator('.io.out button.ent')).toHaveCount(2);
    await page.locator('.io.out button.ent', { hasText: '198.51.100.23' }).click();
    await page.locator('.io.out button.ent', { hasText: '23h47' }).click();
    await expect(page.getByText('MISSION 2 RÉSOLUE.')).toBeVisible();

    // Mission 3 : cliquer une carte, puis l'étape où la poser
    await page.locator('.mtabs a', { hasText: 'chronologie' }).click();
    const order = ['T1110', 'T1078', 'T1560', 'T1048', 'T1070'];
    for (const [slot, id] of order.entries()) {
      await page.locator('.pool .card', { hasText: id }).click();
      await page.locator('.slot').nth(slot).locator('.empty').click();
      await expect(page.locator('.slot').nth(slot)).toContainText(id);
    }
    await page.getByRole('button', { name: 'Vérifier l’ordre' }).click();
    await expect(page.getByText('MISSION 3 RÉSOLUE.')).toBeVisible();

    // Paquet complet : la cinématique de fin d'acte mène au rapport
    await skipCinematic(page);
    await expect(page).toHaveURL(/\/rapport$/);
    await expect(page.locator('.reveal .big')).toHaveText('EXFIL:BACKUP');
    await expect(page.locator('.score')).toContainText('100');
    await expect(page.locator('.rail .cnt')).toContainText('12/12');
    expect(errors).toEqual([]);
  });

  test('acte II : hameçonnage, capture réseau, confinement, rapport final', async ({ page, browserName }) => {
    const errors = watchErrors(page, browserName);
    await seedGuest(page, ACT1);

    // Mission 4 : les 4 preuves techniques du courriel, puis le bon réflexe
    await page.goto('/centre/mission-4');
    await page.getByRole('button', { name: 'afficher tous les en-têtes' }).click();
    for (const text of ['it-support@defensys-it.com', 'spf=fail', 'intranet.defensys.fr/reset', 'Procedure_VPN']) {
      const mark = page.locator('.mk', { hasText: text });
      await mark.click();
      await expect(mark).toHaveAttribute('aria-pressed', 'true');
    }
    await page.locator('.opt').nth(1).click();
    await expect(page.getByText('MISSION 4 RÉSOLUE.', { exact: true })).toBeVisible();

    // Mission 5 : un vrai filtre d'affichage, puis les 4 trames
    await page.locator('.mtabs a', { hasText: 'capture' }).click();
    await page.getByLabel('Filtre d’affichage').fill('ip.id == 0x7f3a');
    await page.getByLabel('Filtre d’affichage').press('Enter');
    await expect(page.locator('.wsr[data-frame]')).toHaveCount(1);
    await page.getByRole('button', { name: 'effacer' }).click();
    for (const frame of [3, 6, 12, 14]) {
      await page.locator(`.wsr[data-frame="${frame}"]`).dblclick();
      await expect(page.locator(`.wsr[data-frame="${frame}"]`)).toHaveAttribute('aria-pressed', 'true');
    }
    await page.locator('.opt').nth(1).click();
    await expect(page.getByText('MISSION 5 RÉSOLUE.', { exact: true })).toBeVisible();

    // Mission 6 : deux règles de pare-feu, deux mesures de confinement
    await page.locator('.mtabs a', { hasText: 'riposte' }).click();
    const rule = async (chain, field, ip) => {
      const selects = page.locator('.fwb select');
      await selects.nth(0).selectOption(chain);
      await selects.nth(1).selectOption(field);
      await selects.nth(2).selectOption(ip);
      await page.getByRole('button', { name: /Appliquer/ }).click();
    };
    await rule('INPUT', 'src', '203.0.113.66');
    await rule('OUTPUT', 'dst', '198.51.100.23');
    await expect(page.locator('.fwr.ok')).toHaveCount(2);
    await page.locator('.pb', { hasText: 'Isoler srv-03' }).click();
    await page.locator('.pb', { hasText: 'Révoquer les accès' }).click();

    await skipCinematic(page);
    await expect(page).toHaveURL(/\/rapport\/riposte$/);
    await expect(page.locator('.reveal .big')).toHaveText('OPERATOR:NYX');
    await expect(page.locator('.score')).toContainText('100');
    expect(errors).toEqual([]);
  });

  test('classement : la ligne du joueur est visible et alignée sur les colonnes', async ({ page }) => {
    const username = `rang_${Math.random().toString(36).slice(2, 8)}`;
    const r = await page.request.post('/api/auth/register', { data: { username, password: 'mot-de-passe-de-test' } });
    const { token } = await r.json();
    const headers = { Authorization: `Bearer ${token}` };
    for (const action of ACT1) await page.request.post('/api/game/action', { data: { action }, headers });
    await page.addInitScript(([k, t]) => localStorage.setItem(k, t), ['hackademy.token', token]);
    await page.goto('/progression');
    const row = page.locator('.lb tr', { hasText: username });
    await expect(row).toBeVisible();
    const left = (l) => l.evaluate((el) => Math.round(el.getBoundingClientRect().left));
    expect(await left(row.locator('td').nth(2))).toBe(await left(page.locator('.lb th').nth(2)));
  });

  test('une mauvaise réponse est signalée et coûte des points', async ({ page }) => {
    await page.goto('/centre/mission-1');
    await page.locator('.ll[data-log="1"]').click();
    await expect(page.locator('.ntf.error')).toContainText('−4 pts');
  });
});

test.describe('Prologue', () => {
  test('écran titre à chaque visite, puis le film, que l’on peut passer', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.removeItem('hackademy.prologue'));
    await page.goto('/');
    const gate = page.getByRole('dialog', { name: 'Écran titre' });
    await expect(gate).toBeVisible();
    await gate.getByRole('button', { name: /Appuyez sur une touche/ }).click();
    const film = page.getByRole('dialog', { name: 'Prologue' });
    await expect(film).toBeVisible();
    // avec « réduire les animations », le film passe directement au titre
    await expect(film.locator('.psubt, .ptitle').first()).toContainText(/12 mars 2026|HACK/);
    await film.getByRole('button', { name: /Passer/ }).click();
    await expect(film).toBeHidden();
    await expect(page.locator('main h1')).toBeVisible();
  });
});

test.describe('Académie et terminal', () => {
  test('quiz : corrigé par le serveur, explications, jeton gagné', async ({ page }) => {
    await page.goto('/academie/encodage');
    const q = page.locator('.quiz fieldset');
    // une erreur sur la première question
    await q.nth(0).locator('label.opt').nth(0).click();
    await q.nth(1).locator('label.opt').nth(2).click();
    await q.nth(2).locator('label.opt').nth(1).click();
    await page.getByRole('button', { name: /Valider le quiz/ }).click();
    await expect(q.nth(0).locator('.fb')).toContainText('[non]');
    await expect(q.nth(1).locator('.fb')).toContainText('[ok]');
    // correction, puis validation
    await q.nth(0).locator('label.opt').nth(1).click();
    await page.getByRole('button', { name: /Valider le quiz/ }).click();
    await expect(page.getByText('Cours validé : +1 jeton')).toBeVisible();
    await page.goto('/academie');
    await expect(page.locator('.lcard.ok')).toHaveCount(1);
  });

  test('terminal : vraies commandes, flag trouvé puis validé', async ({ page, isMobile }) => {
    await page.goto('/terminal');
    const input = page.getByLabel('Commande');
    const run = async (cmd) => {
      await input.fill(cmd);
      await input.press('Enter');
      await expect(input).toBeEnabled();
    };
    await run('ls -a /var/tmp');
    await expect(page.locator('.ttyscreen')).toContainText('.bash_history.swp');
    await run('whois 198.51.100.23 | grep remarks');
    await expect(page.locator('.ttyscreen')).toContainText('FLAG{whois_parle_trop}');
    await run('submit FLAG{whois_parle_trop}');
    await expect(page.locator('.ttyscreen')).toContainText('flag accepté');
    await expect(page.locator('.flagl li.ok')).toHaveCount(1);
    if (!isMobile) {
      // complétion avec Tab
      await input.fill('who');
      await input.press('Tab');
      await expect(input).toHaveValue(/^who(is|ami)? ?$/);
    }
  });
});

test.describe('Formulaires et compte', () => {
  test('contact : erreurs affichées, puis envoi réussi', async ({ page }) => {
    await page.goto('/a-propos#contact');
    const form = page.locator('#contact + .ind form');
    await form.locator('input[type=email]').fill('pas-un-mail');
    await form.locator('textarea').fill('court');
    await form.getByRole('button', { name: /Envoyer/ }).click();
    await expect(form.getByText('Adresse e-mail invalide.')).toBeVisible();
    await expect(form.getByText('10 caractères minimum.')).toBeVisible();

    await form.locator('input[type=email]').fill('vous@exemple.tn');
    await form.locator('textarea').fill('Test automatique multi-navigateurs : tout fonctionne.');
    await form.getByRole('button', { name: /Envoyer/ }).click();
    await expect(page.getByText('Message reçu.')).toBeVisible();
  });

  test('compte : inscription, classement, changement de mot de passe, déconnexion', async ({ page }, info) => {
    const user = `e2e_${info.project.name.replace(/[^a-z]/g, '').slice(0, 8)}_${Math.random().toString(36).slice(2, 6)}`;
    const pw = 'mot-de-passe-de-test';
    await page.goto('/acces');
    await page.getByRole('tab', { name: 'Créer un compte' }).click();
    await page.locator('input[name=username]').fill(user);
    await page.locator('input[name=password]').fill(pw);
    await page.locator('input[name=confirm]').fill(pw);
    await page.getByRole('button', { name: /Créer mon compte/ }).click();
    await expect(page).toHaveURL(/\/briefing$/);

    await page.goto('/progression');
    await expect(page.locator('.idc')).toContainText(user);
    await expect(page.getByRole('heading', { name: 'classement des analystes' })).toBeVisible();
    // le nom d'utilisateur reste entier dans l'en-tête (masqué sur téléphone)
    const chip = page.locator('.top .me');
    if (await chip.isVisible()) {
      const box = await chip.boundingBox();
      expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
    }

    await page.getByRole('button', { name: 'Changer le mot de passe' }).click();
    const zone = page.locator('.danger-zone');
    const inputs = zone.locator('input[type=password]');
    await inputs.nth(0).fill(pw);
    await inputs.nth(1).fill(`${pw}-2`);
    await inputs.nth(2).fill(`${pw}-2`);
    await zone.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.locator('.ntf.success')).toContainText('Mot de passe modifié');

    await page.getByRole('button', { name: 'Se déconnecter' }).click();
    await expect(page.locator('.ntf', { hasText: 'Session fermée' })).toBeVisible();
    await expect(page.locator('.danger-zone')).toContainText('Créer un compte');
  });

  test('recherche « / » : trouve un terme et y mène', async ({ page, isMobile }) => {
    test.skip(isMobile, 'la barre de recherche est masquée sur téléphone');
    await page.goto('/');
    await page.locator('body').press('/');
    await page.keyboard.type('base64');
    await expect(page.locator('#grep-results')).toContainText('Base64');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/centre\/mission-2$/);
  });
});

test.describe('Accessibilité', () => {
  test('clavier : le premier Tab atteint « Aller au contenu »', async ({ page, browserName, isMobile }) => {
    test.skip(isMobile, 'pas de clavier sur téléphone');
    // Safari ne déplace pas le focus sur les liens avec Tab par défaut (réglage du système)
    test.skip(browserName === 'webkit', 'comportement propre à Safari');
    await page.goto('/');
    await page.keyboard.press('Tab');
    await expect(page.locator('.skip')).toBeFocused();
  });

  test('chaque page a un seul h1 et une langue déclarée', async ({ page }) => {
    for (const [path] of PAGES) {
      await page.goto(path);
      await expect(page.locator('main h1').first()).toBeAttached();
      expect(await page.locator('h1').count(), `nombre de h1 sur ${path}`).toBe(1);
    }
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  });
});
