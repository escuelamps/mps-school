'use client';

import { useEffect } from 'react';

export default function AdminPwaRegister() {
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/admin', updateViaCache: 'none' })
        .catch((err) => {
          console.warn('No se pudo registrar Service Worker de Admin PWA:', err);
        });
    }
  }, []);

  return null;
}
