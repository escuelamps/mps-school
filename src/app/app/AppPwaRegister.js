'use client';

import { useEffect } from 'react';

export default function AppPwaRegister() {
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .catch((err) => {
          console.warn('No se pudo registrar Service Worker de Escuela MPS PWA:', err);
        });
    }
  }, []);

  return null;
}
