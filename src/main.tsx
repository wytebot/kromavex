import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './style.css';
import './fonts.css';
import { initAnalytics } from './firebase';

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);

// Offline support: the service worker caches the whole app after the first visit. No account or server is involved.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}

initAnalytics();
