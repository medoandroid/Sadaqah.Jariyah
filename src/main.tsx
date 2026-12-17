import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import { backgroundNotificationBridge } from './services/backgroundNotificationBridge';

// Initialize Web Worker heartbeat & SW message listeners immediately
backgroundNotificationBridge.init();

// Register PWA Service Worker with background prayer & dhikr notifications engine
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (registration) {
          backgroundNotificationBridge.attachRegistration(registration);
        }
      },
      onRegisterError() {
        // Graceful fallback to inline Web Worker & window notifications
      },
    });
  } catch {
    // Graceful fallback
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
