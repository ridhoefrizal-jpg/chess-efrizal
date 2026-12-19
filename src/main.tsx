import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import './styles/index.css';

function showFatal(message: string) {
  const pre = document.createElement('pre');
  pre.style.cssText =
    'color:#F3EFE5;padding:16px;white-space:pre-wrap;font-size:12px';
  pre.textContent = message;
  document.body.appendChild(pre);
}

window.addEventListener('error', (e) => showFatal(`Error: ${e.message}`));
window.addEventListener('unhandledrejection', (e) =>
  showFatal(`Promise: ${String(e.reason)}`),
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
