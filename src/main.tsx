import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (registration && 'sync' in registration) {
        void (
          registration as ServiceWorkerRegistration & {
            sync?: { register: (tag: string) => Promise<void> };
          }
        ).sync
          ?.register('puzzle-bus-sync-queue')
          .catch(() => undefined);
      }
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
