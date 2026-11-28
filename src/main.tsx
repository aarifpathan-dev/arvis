import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { HudErrorBoundary } from './components/HudErrorBoundary.tsx';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element missing.');

createRoot(root).render(
  <StrictMode>
    <HudErrorBoundary>
      <App />
    </HudErrorBoundary>
  </StrictMode>,
);
