'use client';

import { useState, useEffect } from 'react';
import {
  Menu,
  X,
  Calendar,
  Users,
  Wallet,
  CreditCard,
  ClipboardCheck,
  GraduationCap,
  Music,
  Trophy,
  Sun,
  Moon,
  LogOut,
  Download,
  Smartphone,
  Share,
  PlusSquare,
  Eye,
  EyeOff,
  ChevronRight,
  User,
  Lock,
  ArrowRight,
  Home,
} from 'lucide-react';
import { auth, db } from '@/lib/firebase';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  ProfileView,
  AgendaView,
  DirectoryView,
  AccountingView,
  ClasesMpsView,
  PlanillasListView,
  TeacherWorksheetView,
} from './ModulesViews';
import { SongSelectView, PianoGameView } from './PianoGameView';

const GREEN = '#00DE85';

function getThemeColors(isDarkMode) {
  return isDarkMode
    ? {
        bg: '#000F11',
        surface: '#061D1F',
        surfaceAlt: '#0B282A',
        border: 'rgba(255,255,255,0.1)',
        text: '#F1F7F6',
        subtext: '#94A3B8',
        inputBg: '#041719',
      }
    : {
        bg: '#F4F7F6',
        surface: '#FFFFFF',
        surfaceAlt: '#ECF3F1',
        border: 'rgba(0,15,17,0.1)',
        text: '#000F11',
        subtext: '#475569',
        inputBg: '#FFFFFF',
      };
}

function getRoleLabel(role) {
  const normalized = (role || '').toLowerCase();
  if (normalized === 'admin' || normalized === 'administrador' || normalized === 'direccion') {
    return 'Directora / Administradora';
  }
  if (normalized === 'teacher' || normalized === 'profesor' || normalized === 'docente') {
    return 'Docente';
  }
  return 'Estudiante';
}

export default function EscuelaMpsAppPage() {
  // Autenticación y perfil
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Login form
  const [userInput, setUserInput] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Navegación y tema
  const [view, setView] = useState('home');
  const [selectedSong, setSelectedSong] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true);

  // Instalación PWA
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [installPlatform, setInstallPlatform] = useState('other'); // 'ios' | 'mac-safari' | 'other'
  const [showInstallModal, setShowInstallModal] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const savedTheme = window.localStorage.getItem('mps_app_dark_mode');
    if (savedTheme !== null) {
      setIsDarkMode(savedTheme === 'true');
    }

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent || '';
    const isIos =
      /iPad|iPhone|iPod/i.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    const isMacSafari =
      !isIos && /Macintosh/i.test(ua) && /Safari/i.test(ua) && !/Chrome|Chromium|Edg|Firefox/i.test(ua);

    if (isIos) {
      setInstallPlatform('ios');
    } else if (isMacSafari) {
      setInstallPlatform('mac-safari');
    } else {
      setInstallPlatform('other');
    }

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onAppInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
      setShowInstallModal(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          if (db) {
            const snap = await getDoc(doc(db, 'users', firebaseUser.uid));
            if (snap.exists()) {
              setUserProfile(snap.data());
            } else {
              const fallbackName =
                firebaseUser.displayName ||
                (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'Usuario MPS');
              const isAdminEmail = (firebaseUser.email || '').toLowerCase().includes('administracion') ||
                (firebaseUser.email || '').toLowerCase().includes('direccion');
              setUserProfile({
                name: fallbackName,
                email: firebaseUser.email || '',
                role: isAdminEmail ? 'admin' : 'student',
              });
            }
          }
        } catch (err) {
          console.error('Error cargando perfil de usuario:', err);
        }
      } else {
        setUserProfile(null);
        setView('home');
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('mps_app_dark_mode', String(next));
      }
      return next;
    });
  };

  const handleInstallClick = async () => {
    setDrawerOpen(false);
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          setDeferredPrompt(null);
        }
        return;
      } catch (e) {
        // Fallback al modal instructivo
      }
    }
    setShowInstallModal(true);
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    const raw = userInput.trim().toLowerCase();
    if (!raw || !password) {
      setLoginError('Ingresa tu usuario y contraseña.');
      return;
    }

    let email = raw;
    if (!email.includes('@')) {
      if (email === 'admin') {
        email = 'administracion@escuelamps.com';
      } else {
        email = `${email}@escuelamps.com`;
      }
    }

    setLoggingIn(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      setPassword('');
    } catch (err) {
      console.error('Login error:', err);
      if (
        err.code === 'auth/invalid-credential' ||
        err.code === 'auth/wrong-password' ||
        err.code === 'auth/user-not-found'
      ) {
        setLoginError('Usuario o contraseña incorrectos.');
      } else if (err.code === 'auth/invalid-email') {
        setLoginError('El formato del usuario o correo no es válido.');
      } else if (err.code === 'auth/too-many-requests') {
        setLoginError('Demasiados intentos. Espera un momento e intenta de nuevo.');
      } else {
        setLoginError('No se pudo iniciar sesión. Verifica tu conexión.');
      }
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    setDrawerOpen(false);
    try {
      await signOut(auth);
      setView('home');
      setSelectedSong(null);
    } catch (e) {
      console.error('Logout error:', e);
    }
  };

  const colors = getThemeColors(isDarkMode);
  const displayName =
    userProfile?.name ||
    user?.displayName ||
    (user?.email ? user.email.split('@')[0] : 'Usuario MPS');
  const roleLabel = getRoleLabel(userProfile?.role);
  const avatarInitial = (displayName || 'M').trim().charAt(0).toUpperCase();

  // Modal de instalación reutilizable (Login y Home)
  const installModal = showInstallModal ? (
    <div
      role="dialog"
      aria-modal="true"
      onClick={() => setShowInstallModal(false)}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10050,
        background: 'rgba(0, 0, 0, 0.78)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.1rem',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '400px',
          background: isDarkMode ? '#061D1F' : '#FFFFFF',
          color: colors.text,
          border: `1px solid ${colors.border}`,
          borderRadius: '22px',
          padding: '1.4rem',
          boxShadow: '0 24px 50px rgba(0,0,0,0.45)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.9rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '12px',
                background: 'rgba(0, 222, 133, 0.14)',
                color: GREEN,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Smartphone size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800 }}>Instalar Escuela MPS</h3>
              <p style={{ margin: 0, fontSize: '0.76rem', color: colors.subtext }}>
                {installPlatform === 'ios'
                  ? 'Pasos en iPhone / iPad (Safari)'
                  : installPlatform === 'mac-safari'
                  ? 'Pasos en Mac (Safari)'
                  : 'Instalar en tu dispositivo'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowInstallModal(false)}
            aria-label="Cerrar"
            style={{
              background: 'transparent',
              border: 'none',
              color: colors.subtext,
              cursor: 'pointer',
              padding: '0.25rem',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {installPlatform === 'ios' ? (
          <ol
            style={{
              margin: '0 0 1.2rem',
              paddingLeft: '1.2rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.7rem',
              fontSize: '0.88rem',
              lineHeight: 1.45,
            }}
          >
            <li>
              Asegúrate de tener esta página abierta en <strong>Safari</strong> (<code>escuelamps.com/app</code>).
            </li>
            <li>
              Toca el botón <strong>Compartir</strong>{' '}
              <Share size={14} style={{ display: 'inline', verticalAlign: '-2px', color: GREEN }} /> en la barra inferior de Safari.
            </li>
            <li>
              Desliza hacia abajo y toca <strong>Agregar a inicio</strong>{' '}
              <PlusSquare size={14} style={{ display: 'inline', verticalAlign: '-2px', color: GREEN }} />.
            </li>
            <li>
              Toca <strong>Agregar</strong> arriba a la derecha. ¡Listo! Tendrás el ícono de{' '}
              <strong>Escuela MPS</strong> en tu pantalla de inicio.
            </li>
          </ol>
        ) : installPlatform === 'mac-safari' ? (
          <ol
            style={{
              margin: '0 0 1.2rem',
              paddingLeft: '1.2rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.7rem',
              fontSize: '0.88rem',
              lineHeight: 1.45,
            }}
          >
            <li>
              En la barra superior de Safari haz clic en <strong>Archivo</strong> (File).
            </li>
            <li>
              Elige <strong>Agregar al Dock…</strong> (Add to Dock).
            </li>
            <li>
              Confirma con <strong>Agregar</strong> para usar <strong>Escuela MPS</strong> como app nativa en tu Mac.
            </li>
          </ol>
        ) : (
          <ol
            style={{
              margin: '0 0 1.2rem',
              paddingLeft: '1.2rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.7rem',
              fontSize: '0.88rem',
              lineHeight: 1.45,
            }}
          >
            <li>
              Toca el menú <strong>⋮</strong> (tres puntos) arriba a la derecha en Chrome.
            </li>
            <li>
              Selecciona <strong>Instalar aplicación</strong> o <strong>Agregar a la pantalla principal</strong>.
            </li>
            <li>
              Confirma en <strong>Instalar</strong> y abre <strong>Escuela MPS</strong> desde tu inicio.
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={() => setShowInstallModal(false)}
          style={{
            width: '100%',
            background: GREEN,
            color: '#000F11',
            border: 'none',
            borderRadius: '12px',
            padding: '0.8rem',
            fontWeight: 800,
            fontSize: '0.92rem',
            cursor: 'pointer',
          }}
        >
          Entendido
        </button>
      </div>
    </div>
  ) : null;

  // Pantalla de carga inicial
  if (authLoading) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          background: '#000F11',
          color: '#F1F7F6',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.85rem',
        }}
      >
        <div
          style={{
            width: '58px',
            height: '58px',
            borderRadius: '18px',
            background: 'rgba(0, 222, 133, 0.14)',
            border: '1px solid rgba(0, 222, 133, 0.4)',
            color: GREEN,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 900,
            fontSize: '1.2rem',
          }}
        >
          MPS
        </div>
        <p style={{ margin: 0, fontSize: '0.9rem', color: '#94A3B8' }}>Cargando Escuela MPS...</p>
      </div>
    );
  }

  // PANTALLA DE LOGIN (réplica de LoginScreen.kt)
  if (!user) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          background: colors.bg,
          color: colors.text,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem 1.2rem',
        }}
      >
        <div style={{ width: '100%', maxWidth: '400px' }}>
          <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
            <div
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '22px',
                background: 'linear-gradient(135deg, rgba(0,222,133,0.22), rgba(0,222,133,0.06))',
                border: '1px solid rgba(0,222,133,0.45)',
                color: GREEN,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 1rem',
                fontWeight: 900,
                fontSize: '1.5rem',
                letterSpacing: '1px',
              }}
            >
              MPS
            </div>
            <h1 style={{ margin: '0 0 0.3rem', fontSize: '1.65rem', fontWeight: 900, color: colors.text }}>
              Escuela MPS
            </h1>
            <p style={{ margin: 0, fontSize: '0.9rem', color: colors.subtext }}>
              Mi Primer Sonido • App Oficial
            </p>
          </div>

          <form
            onSubmit={handleLoginSubmit}
            style={{
              background: colors.surface,
              border: `1px solid ${colors.border}`,
              borderRadius: '22px',
              padding: '1.5rem 1.35rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
              boxShadow: isDarkMode ? '0 16px 40px rgba(0,0,0,0.35)' : '0 10px 25px rgba(0,0,0,0.06)',
            }}
          >
            {loginError && (
              <div
                style={{
                  background: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  color: '#EF4444',
                  borderRadius: '12px',
                  padding: '0.75rem 0.9rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                }}
              >
                {loginError}
              </div>
            )}

            <div>
              <label
                htmlFor="mps-user"
                style={{
                  display: 'block',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  color: colors.subtext,
                  marginBottom: '0.4rem',
                }}
              >
                Usuario o correo
              </label>
              <div style={{ position: 'relative' }}>
                <User
                  size={18}
                  style={{
                    position: 'absolute',
                    left: '0.85rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: colors.subtext,
                  }}
                />
                <input
                  id="mps-user"
                  type="text"
                  autoCapitalize="none"
                  autoCorrect="off"
                  required
                  value={userInput}
                  onChange={(e) => setUserInput(e.target.value)}
                  placeholder="tu.usuario o correo"
                  style={{
                    width: '100%',
                    padding: '0.85rem 0.9rem 0.85rem 2.6rem',
                    borderRadius: '13px',
                    border: `1px solid ${colors.border}`,
                    background: colors.inputBg,
                    color: colors.text,
                    fontSize: '0.96rem',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="mps-pass"
                style={{
                  display: 'block',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  color: colors.subtext,
                  marginBottom: '0.4rem',
                }}
              >
                Contraseña
              </label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={18}
                  style={{
                    position: 'absolute',
                    left: '0.85rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: colors.subtext,
                  }}
                />
                <input
                  id="mps-pass"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  style={{
                    width: '100%',
                    padding: '0.85rem 2.75rem 0.85rem 2.6rem',
                    borderRadius: '13px',
                    border: `1px solid ${colors.border}`,
                    background: colors.inputBg,
                    color: colors.text,
                    fontSize: '0.96rem',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Mostrar u ocultar contraseña"
                  style={{
                    position: 'absolute',
                    right: '0.75rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: colors.subtext,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              style={{
                width: '100%',
                background: GREEN,
                color: '#000F11',
                border: 'none',
                borderRadius: '14px',
                padding: '0.92rem',
                fontSize: '0.98rem',
                fontWeight: 800,
                cursor: loggingIn ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                marginTop: '0.25rem',
                opacity: loggingIn ? 0.75 : 1,
              }}
            >
              {loggingIn ? 'Ingresando...' : <>Ingresar <ArrowRight size={18} /></>}
            </button>
          </form>

          {!isStandalone && (
            <button
              type="button"
              onClick={handleInstallClick}
              style={{
                width: '100%',
                marginTop: '1rem',
                background: 'rgba(0, 222, 133, 0.1)',
                border: '1px solid rgba(0, 222, 133, 0.35)',
                color: GREEN,
                borderRadius: '14px',
                padding: '0.82rem 1rem',
                fontSize: '0.9rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
              }}
            >
              <Download size={17} /> Instalar App en mi celular
            </button>
          )}
        </div>

        {installModal}
      </div>
    );
  }

  // ENRUTAMIENTO INTERNO (réplica de NavigationGraph.kt)
  if (view === 'profile') {
    return (
      <>
        <ProfileView
          user={user}
          userProfile={userProfile}
          isDarkMode={isDarkMode}
          onBack={() => setView('home')}
        />
        {installModal}
      </>
    );
  }

  if (view === 'agenda') {
    return <AgendaView isDarkMode={isDarkMode} onBack={() => setView('home')} />;
  }

  if (view === 'directory') {
    return <DirectoryView isDarkMode={isDarkMode} onBack={() => setView('home')} />;
  }

  if (view === 'accounting') {
    return <AccountingView isDarkMode={isDarkMode} onBack={() => setView('home')} />;
  }

  if (view === 'clases_mps') {
    return <ClasesMpsView isDarkMode={isDarkMode} onBack={() => setView('home')} />;
  }

  if (view === 'planillas_list') {
    return (
      <PlanillasListView
        isDarkMode={isDarkMode}
        onBack={() => setView('home')}
        onCreateNew={() => setView('teacher_worksheet')}
      />
    );
  }

  if (view === 'teacher_worksheet') {
    return (
      <TeacherWorksheetView
        user={user}
        userProfile={userProfile}
        isDarkMode={isDarkMode}
        onBack={() => setView('planillas_list')}
        onViewList={() => setView('planillas_list')}
      />
    );
  }

  if (view === 'song_select') {
    return (
      <SongSelectView
        isDarkMode={isDarkMode}
        onSelectSong={(song) => {
          setSelectedSong(song);
          setView('piano_game');
        }}
        onBack={() => setView('home')}
      />
    );
  }

  if (view === 'piano_game' && selectedSong) {
    return (
      <PianoGameView
        song={selectedSong}
        user={user}
        isDarkMode={isDarkMode}
        onBack={() => setView('song_select')}
      />
    );
  }

  // MÓDULOS PRINCIPALES (HomeScreen.kt)
  const dashboardItems = [
    {
      id: 'agenda',
      title: 'Agenda y Clases',
      subtitle: 'Horarios, salones y profesores asignados',
      icon: Calendar,
      accent: '#00DE85',
      onClick: () => setView('agenda'),
    },
    {
      id: 'directory',
      title: 'Estudiantes y Profesores',
      subtitle: 'Directorio institucional de la academia',
      icon: Users,
      accent: '#3B82F6',
      onClick: () => setView('directory'),
    },
    {
      id: 'accounting',
      title: 'Contabilidad y Matrículas',
      subtitle: 'Pagos pendientes, historial y comprobantes',
      icon: Wallet,
      accent: '#F59E0B',
      onClick: () => setView('accounting'),
    },
    {
      id: 'planillas_list',
      title: 'Planillas Docentes',
      subtitle: 'Registro de clases, asistencia y firma digital',
      icon: ClipboardCheck,
      accent: '#A855F7',
      onClick: () => setView('planillas_list'),
    },
    {
      id: 'clases_mps',
      title: 'Clases MPS',
      subtitle: 'Aulas virtuales, cursos y material de apoyo',
      icon: GraduationCap,
      accent: '#06B6D4',
      onClick: () => setView('clases_mps'),
    },
    {
      id: 'checkout',
      title: 'Pagar Matrícula o Mensualidad',
      subtitle: 'Bold, PSE, tarjetas, Nequi y Bre-B',
      icon: CreditCard,
      accent: '#10B981',
      onClick: () => {
        window.location.href = '/checkout';
      },
    },
  ];

  const drawerItems = [
    { label: 'Inicio', icon: Home, onClick: () => { setView('home'); setDrawerOpen(false); } },
    { label: 'Agenda', icon: Calendar, onClick: () => { setView('agenda'); setDrawerOpen(false); } },
    { label: 'Estudiantes y Profesores', icon: Users, onClick: () => { setView('directory'); setDrawerOpen(false); } },
    { label: 'Contabilidad y Matrículas', icon: Wallet, onClick: () => { setView('accounting'); setDrawerOpen(false); } },
    {
      label: 'Pagar Matrícula o Mensualidad',
      icon: CreditCard,
      onClick: () => {
        setDrawerOpen(false);
        window.location.href = '/checkout';
      },
    },
    { label: 'Planillas Docentes', icon: ClipboardCheck, onClick: () => { setView('planillas_list'); setDrawerOpen(false); } },
    { label: 'Clases MPS', icon: GraduationCap, onClick: () => { setView('clases_mps'); setDrawerOpen(false); } },
    { label: 'MPS: Master Piano Series', icon: Music, onClick: () => { setView('song_select'); setDrawerOpen(false); } },
  ];

  // HOME SCREEN
  return (
    <div style={{ minHeight: '100dvh', background: colors.bg, color: colors.text, paddingBottom: '2.5rem' }}>
      {/* TopBar */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 40,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0.85rem 1rem',
          background: colors.surface,
          borderBottom: `1px solid ${colors.border}`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Abrir menú"
            style={{
              background: 'transparent',
              border: 'none',
              color: colors.text,
              padding: '0.35rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '10px',
            }}
          >
            <Menu size={24} />
          </button>
          <span
            style={{
              fontWeight: 900,
              fontSize: '1.2rem',
              letterSpacing: '0.8px',
              color: GREEN,
            }}
          >
            MPS
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          {!isStandalone && (
            <button
              type="button"
              onClick={handleInstallClick}
              style={{
                background: 'rgba(0, 222, 133, 0.14)',
                border: '1px solid rgba(0, 222, 133, 0.35)',
                color: GREEN,
                borderRadius: '999px',
                padding: '0.4rem 0.75rem',
                fontSize: '0.78rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
              }}
            >
              <Download size={14} /> Instalar
            </button>
          )}
          <button
            type="button"
            onClick={() => setView('profile')}
            aria-label="Ver perfil"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              background: GREEN,
              color: '#000F11',
              border: 'none',
              fontWeight: 900,
              fontSize: '0.95rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {avatarInitial}
          </button>
        </div>
      </header>

      {/* Contenido Home */}
      <main
        style={{
          padding: '1.1rem 1rem',
          maxWidth: '640px',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
        }}
      >
        {/* Tarjeta de Bienvenida */}
        <section
          style={{
            background: colors.surface,
            border: `1px solid ${colors.border}`,
            borderRadius: '20px',
            padding: '1.2rem 1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.85rem',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: GREEN, marginBottom: '0.2rem' }}>
              {roleLabel}
            </div>
            <h1
              style={{
                margin: 0,
                fontSize: '1.32rem',
                fontWeight: 900,
                color: colors.text,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              ¡Hola, {displayName}!
            </h1>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: colors.subtext }}>
              Bienvenido a Escuela MPS
            </p>
          </div>
          <button
            type="button"
            onClick={() => setView('profile')}
            style={{
              background: colors.surfaceAlt,
              color: colors.text,
              border: `1px solid ${colors.border}`,
              borderRadius: '12px',
              padding: '0.55rem 0.85rem',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            Mi Perfil
          </button>
        </section>

        {/* Tarjeta Destacada: Juego MPS Master Piano Series */}
        <button
          type="button"
          onClick={() => setView('song_select')}
          style={{
            width: '100%',
            textAlign: 'left',
            background: 'linear-gradient(135deg, #00DE85 0%, #00A86B 100%)',
            color: '#000F11',
            border: 'none',
            borderRadius: '22px',
            padding: '1.25rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            boxShadow: '0 10px 26px rgba(0, 222, 133, 0.25)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.95rem', minWidth: 0 }}>
            <div
              style={{
                width: '52px',
                height: '52px',
                borderRadius: '16px',
                background: 'rgba(0, 15, 17, 0.14)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Trophy size={27} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.7px',
                  opacity: 0.8,
                }}
              >
                Juego Oficial • Gana XP y Bonos
              </div>
              <div style={{ fontSize: '1.1rem', fontWeight: 900, margin: '0.15rem 0' }}>
                MPS: Master Piano Series
              </div>
              <div style={{ fontSize: '0.82rem', fontWeight: 600, opacity: 0.85 }}>
                6 obras clásicas interactivas para practicar tu ritmo
              </div>
            </div>
          </div>
          <ChevronRight size={22} style={{ flexShrink: 0 }} />
        </button>

        {/* Tarjetas de Módulos */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {dashboardItems.map((item) => {
            const IconComp = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  background: colors.surface,
                  border: `1px solid ${colors.border}`,
                  borderRadius: '18px',
                  padding: '1rem 1.1rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.9rem',
                  boxShadow: isDarkMode ? 'none' : '0 3px 10px rgba(0,0,0,0.03)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', minWidth: 0 }}>
                  <div
                    style={{
                      width: '46px',
                      height: '46px',
                      borderRadius: '14px',
                      background: `${item.accent}20`,
                      color: item.accent,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <IconComp size={22} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: '0.96rem', color: colors.text }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: colors.subtext, marginTop: '0.15rem' }}>
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                <ChevronRight size={18} color={colors.subtext} style={{ flexShrink: 0 }} />
              </button>
            );
          })}
        </div>
      </main>

      {/* Drawer Lateral (réplica de ModalNavigationDrawer en HomeScreen.kt) */}
      {drawerOpen && (
        <div
          onClick={() => setDrawerOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9998,
            background: 'rgba(0, 0, 0, 0.65)',
            display: 'flex',
          }}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '82%',
              maxWidth: '320px',
              height: '100%',
              background: isDarkMode ? '#061D1F' : '#FFFFFF',
              color: colors.text,
              borderRight: `1px solid ${colors.border}`,
              display: 'flex',
              flexDirection: 'column',
              overflowY: 'auto',
            }}
          >
            {/* Cabecera Perfil Drawer */}
            <div
              style={{
                padding: '1.35rem 1.15rem 1.1rem',
                borderBottom: `1px solid ${colors.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setView('profile');
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  textAlign: 'left',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    background: GREEN,
                    color: '#000F11',
                    fontWeight: 900,
                    fontSize: '1.1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {avatarInitial}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 800,
                      fontSize: '0.96rem',
                      color: colors.text,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {displayName}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: GREEN, fontWeight: 700 }}>
                    {roleLabel}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Cerrar menú"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: colors.subtext,
                  cursor: 'pointer',
                  padding: '0.25rem',
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Navegación Drawer */}
            <nav style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.3rem', flex: 1 }}>
              {drawerItems.map((item) => {
                const IconComp = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.onClick}
                    style={{
                      width: '100%',
                      background: 'transparent',
                      border: 'none',
                      color: colors.text,
                      borderRadius: '12px',
                      padding: '0.78rem 0.85rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.8rem',
                      fontSize: '0.9rem',
                      fontWeight: 700,
                      textAlign: 'left',
                    }}
                  >
                    <IconComp size={19} color={GREEN} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Footer Drawer */}
            <div
              style={{
                padding: '0.85rem',
                borderTop: `1px solid ${colors.border}`,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
              }}
            >
              <button
                type="button"
                onClick={toggleDarkMode}
                style={{
                  width: '100%',
                  background: colors.surfaceAlt,
                  border: `1px solid ${colors.border}`,
                  color: colors.text,
                  borderRadius: '12px',
                  padding: '0.72rem 0.85rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '0.86rem',
                  fontWeight: 700,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem' }}>
                  {isDarkMode ? <Moon size={17} color={GREEN} /> : <Sun size={17} color="#F59E0B" />}
                  {isDarkMode ? 'Modo Oscuro' : 'Modo Claro'}
                </span>
                <span style={{ fontSize: '0.75rem', color: colors.subtext }}>Cambiar</span>
              </button>

              {!isStandalone && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  style={{
                    width: '100%',
                    background: 'rgba(0, 222, 133, 0.12)',
                    border: '1px solid rgba(0, 222, 133, 0.35)',
                    color: GREEN,
                    borderRadius: '12px',
                    padding: '0.72rem 0.85rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    fontSize: '0.86rem',
                    fontWeight: 800,
                  }}
                >
                  <Download size={17} /> Instalar App
                </button>
              )}

              <button
                type="button"
                onClick={handleLogout}
                style={{
                  width: '100%',
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.25)',
                  color: '#EF4444',
                  borderRadius: '12px',
                  padding: '0.72rem 0.85rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  fontSize: '0.86rem',
                  fontWeight: 700,
                }}
              >
                <LogOut size={17} /> Cerrar Sesión
              </button>
            </div>
          </aside>
        </div>
      )}

      {installModal}
    </div>
  );
}
