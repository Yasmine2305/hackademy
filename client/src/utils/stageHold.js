/**
 * « Scène en attente » : tant que le prologue couvre l'écran, la 3D du site n'est ni chargée
 * ni animée derrière lui. Sans cela, le navigateur calculait des scènes invisibles pendant
 * l'écran titre (mesuré avec Lighthouse : temps de blocage ×2, performance mobile 72 → 51).
 *
 *   holdStage() / releaseStage()   appelés par le prologue
 *   whenStageFree()                attendu par Scene.jsx et Ambient.jsx avant de charger Three.js
 */
function prologuePending() {
  try {
    return sessionStorage.getItem('hackademy.prologue') !== 'vu';
  } catch {
    return false;
  }
}

// le prologue s'ouvre au premier rendu : la scène est donc en attente dès le chargement du module
let held = typeof window !== 'undefined' && prologuePending();
const waiters = [];

export function holdStage() {
  held = true;
}

export function releaseStage() {
  held = false;
  waiters.splice(0).forEach((resolve) => resolve());
}

export const whenStageFree = () => (held ? new Promise((resolve) => waiters.push(resolve)) : Promise.resolve());
