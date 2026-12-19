import AppPwaRegister from './AppPwaRegister';

export const metadata = {
  title: 'Escuela MPS | App Oficial',
  description: 'App Oficial de Escuela MPS — Agenda, Directorio, Contabilidad, Planillas, Clases y Master Piano Series',
  manifest: '/app-manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Escuela MPS',
  },
  icons: {
    apple: '/icons/apple-touch-icon.png',
  },
};

export const viewport = {
  themeColor: '#000F11',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function AppLayout({ children }) {
  return (
    <>
      <AppPwaRegister />
      {children}
    </>
  );
}
