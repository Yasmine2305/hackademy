import { lazy, Suspense } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/layout/Layout.jsx';
import Ambient from './components/three/Ambient.jsx';
import { Loading } from './components/ui/ui.jsx';
import { PageSkeleton } from './components/ui/Skeleton.jsx';
import ErrorBoundary from './components/ui/ErrorBoundary.jsx';
import { useGame } from './context/GameContext.jsx';

// une page = un fichier, chargé à la demande (code splitting)
const Accueil = lazy(() => import('./pages/Accueil.jsx'));
const Acces = lazy(() => import('./pages/Acces.jsx'));
const Briefing = lazy(() => import('./pages/Briefing.jsx'));
const Centre = lazy(() => import('./pages/Centre.jsx'));
const Mission1 = lazy(() => import('./pages/Mission1.jsx'));
const Mission2 = lazy(() => import('./pages/Mission2.jsx'));
const Mission3 = lazy(() => import('./pages/Mission3.jsx'));
const Mission4 = lazy(() => import('./pages/Mission4.jsx'));
const Mission5 = lazy(() => import('./pages/Mission5.jsx'));
const Mission6 = lazy(() => import('./pages/Mission6.jsx'));
const Rapport = lazy(() => import('./pages/Rapport.jsx'));
const RapportRiposte = lazy(() => import('./pages/RapportRiposte.jsx'));
const Academie = lazy(() => import('./pages/Academie.jsx'));
const Lecon = lazy(() => import('./pages/Lecon.jsx'));
const Terminal = lazy(() => import('./pages/Terminal.jsx'));
const Certificat = lazy(() => import('./pages/Certificat.jsx'));
const Progression = lazy(() => import('./pages/Progression.jsx'));
const APropos = lazy(() => import('./pages/APropos.jsx'));
const Charte = lazy(() => import('./pages/Charte.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

/** Chemin → page (l'accueil est la route index). */
const PAGES = [
  ['acces', Acces],
  ['briefing', Briefing],
  ['centre', Centre],
  ['centre/mission-1', Mission1],
  ['centre/mission-2', Mission2],
  ['centre/mission-3', Mission3],
  ['centre/mission-4', Mission4],
  ['centre/mission-5', Mission5],
  ['centre/mission-6', Mission6],
  ['rapport', Rapport],
  ['rapport/riposte', RapportRiposte],
  ['academie', Academie],
  ['academie/:id', Lecon],
  ['terminal', Terminal],
  ['progression', Progression],
  ['certificat', Certificat],
  ['a-propos', APropos],
  ['charte', Charte],
  ['*', NotFound],
];

export default function App() {
  const { scenario, state, error, retry } = useGame();
  // on attend seulement le tout premier chargement ; ensuite les pages restent montées
  const ready = Boolean(scenario && state);

  return (
    <>
      <Ambient />
      <Routes>
        <Route element={<Layout />}>
          {ready ? (
            <>
              <Route
                index
                element={
                  <Page>
                    <Accueil />
                  </Page>
                }
              />
              {PAGES.map(([path, Comp]) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <Page>
                      <Comp />
                    </Page>
                  }
                />
              ))}
            </>
          ) : (
            <Route path="*" element={<Loading error={error} onRetry={retry} />} />
          )}
        </Route>
      </Routes>
    </>
  );
}

/** Chaque page : squelette pendant son chargement, filet de sécurité en cas d’erreur. */
function Page({ children }) {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
    </ErrorBoundary>
  );
}
