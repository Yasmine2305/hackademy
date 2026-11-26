/** Plan du site : chemin, titre, section active du menu, et paquet affiché dans le rail. */
export const ROUTES = [
  { path: '/', title: 'Accueil', section: 'accueil' },
  { path: '/acces', title: 'Accès analyste', section: null },
  { path: '/briefing', title: 'Briefing', section: 'briefing' },
  { path: '/centre', title: 'Centre d’opérations', section: 'centre', inCase: true },
  { path: '/centre/mission-1', title: 'Mission 1 — Journaux', section: 'centre', inCase: true },
  { path: '/centre/mission-2', title: 'Mission 2 — Décodage', section: 'centre', inCase: true },
  { path: '/centre/mission-3', title: 'Mission 3 — Chronologie', section: 'centre', inCase: true },
  { path: '/centre/mission-4', title: 'Mission 4 — Hameçonnage', section: 'centre', inCase: true, act: 2 },
  { path: '/centre/mission-5', title: 'Mission 5 — Capture réseau', section: 'centre', inCase: true, act: 2 },
  { path: '/centre/mission-6', title: 'Mission 6 — Confinement', section: 'centre', inCase: true, act: 2 },
  { path: '/rapport', title: 'Rapport', section: 'rapport', inCase: true },
  { path: '/rapport/riposte', title: 'Rapport final — Riposte', section: 'rapport', inCase: true, act: 2 },
  { path: '/academie', title: 'Académie', section: 'academie' },
  { path: '/terminal', title: 'Terminal srv-03', section: 'terminal' },
  { path: '/progression', title: 'Progression', section: 'progression' },
  { path: '/certificat', title: 'Certificat', section: 'progression' },
  { path: '/a-propos', title: 'À propos', section: 'apropos' },
  { path: '/charte', title: 'Charte graphique', section: null },
];

/** Pages à paramètre (un cours de l'Académie). */
const DYNAMIC = [{ re: /^\/academie\/[a-z]+$/, title: 'Cours', section: 'academie' }];

export const routeFor = (pathname) => {
  const p = pathname.replace(/\/$/, '') || '/';
  return ROUTES.find((r) => r.path === p) || DYNAMIC.find((r) => r.re.test(p));
};

/** Menu principal (desktop) et barre d'onglets (mobile) : [chemin, section, libellé court]. */
export const NAV = [
  ['/', 'accueil', 'accueil'],
  ['/briefing', 'briefing', 'brief'],
  ['/centre', 'centre', 'centre'],
  ['/rapport', 'rapport', 'rapport'],
  ['/academie', 'academie', 'cours'],
  ['/terminal', 'terminal', 'shell'],
  ['/progression', 'progression', 'profil'],
  ['/a-propos', 'apropos', 'infos'],
];
