import AdminInactivityProvider from './AdminInactivityProvider';
import AdminPwaRegister from './AdminPwaRegister';

export const metadata = {
  title: 'MPS Admin | Panel Administrativo',
  description: 'Panel Administrativo Oficial de Escuela MPS',
  manifest: '/admin-manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'MPS Admin',
  },
  icons: {
    apple: '/icons/apple-touch-icon.png',
  },
};

export const viewport = {
  themeColor: '#000F11',
};

export default function AdminLayout({ children }) {
  return (
    <AdminInactivityProvider>
      <AdminPwaRegister />
      {children}
    </AdminInactivityProvider>
  );
}
