import { initializeApp, type FirebaseApp } from 'firebase/app';
import type { Analytics } from 'firebase/analytics';

// Firebase web config values are public identifiers (not secrets); access is controlled by Firebase security rules.
const firebaseConfig = {
  apiKey: 'AIzaSyCvKABoEhDTZR7aBlpmMxSLJARA28ZH2mM',
  authDomain: 'kromavex-8c3d6.firebaseapp.com',
  projectId: 'kromavex-8c3d6',
  storageBucket: 'kromavex-8c3d6.firebasestorage.app',
  messagingSenderId: '977932636154',
  appId: '1:977932636154:web:9fc55dcb43751a0ffe5e43',
  measurementId: 'G-Z0JQNGVYZJ',
};

export const app: FirebaseApp = initializeApp(firebaseConfig);

let analytics: Analytics | null = null;
let started = false;

// Analytics is loaded lazily so it never blocks startup or offline editing. It only starts in production builds,
// in browsers that support it, and once the device is online (retrying a single time when the connection returns).
export function initAnalytics(): void {
  if (started || !import.meta.env.PROD) return;
  const start = async () => {
    if (started) return;
    started = true;
    try {
      const { getAnalytics, isSupported } = await import('firebase/analytics');
      if (await isSupported()) analytics = getAnalytics(app);
    } catch {
      /* analytics is optional; never break the editor */
    }
  };
  if (navigator.onLine) void start();
  else window.addEventListener('online', () => void start(), { once: true });
}

export function getAppAnalytics(): Analytics | null {
  return analytics;
}
