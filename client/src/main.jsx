import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { GameProvider } from './context/GameContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import './assets/fonts.js';
import './styles/global.css';
import './styles/additions.css';
import './styles/extensions.css';
import './styles/prologue.css';
import { initUiScale } from './utils/uiScale.js';

initUiScale();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <GameProvider>
            <App />
          </GameProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
);
