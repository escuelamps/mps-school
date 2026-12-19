'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MessageSquare, Calendar, LogOut, Wallet, Lock, User, Key, ArrowRight, Eye, EyeOff, FileSpreadsheet, Users, ClipboardCheck, BookOpen, ExternalLink, X, DollarSign, Download, Smartphone } from 'lucide-react';
import './admin.css';
import { auth } from '@/lib/firebase';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { STRINGS } from '@/constants/strings';

export default function AdminPage() {
  const router = useRouter();
  
  // Estado de Autenticación
  const [username, setUsername] = useState(null);
  const [cargo, setCargo] = useState('direccion');
  const [cargoTitle, setCargoTitle] = useState('Dirección General');
  const [loadingSession, setLoadingSession] = useState(true);

  // Estado del Formulario de Login
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showTeacherTools, setShowTeacherTools] = useState(false);

  // Estado PWA exclusiva de Admin
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [installPlatform, setInstallPlatform] = useState('other'); // 'ios' | 'mac-safari' | 'other'

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent || '';
    const isIosDevice =
      /iPad|iPhone|iPod/i.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    const isMacSafari =
      !isIosDevice &&
      /Macintosh/i.test(ua) &&
      /Safari/i.test(ua) &&
      !/Chrome|Chromium|Edg|Firefox|OPR/i.test(ua);
    setInstallPlatform(isIosDevice ? 'ios' : isMacSafari ? 'mac-safari' : 'other');

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
      setShowInstallGuide(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsStandalone(true);
      }
      setDeferredPrompt(null);
    } else {
      setShowInstallGuide(true);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('timeout') === 'true') {
        setError('Tu sesión ha expirado, por favor ingresa de nuevo');
        setUsername(null);
        setLoadingSession(false);
        localStorage.removeItem('mps_admin_last_activity');
        // Limpiar inmediatamente el parámetro de la URL para que no quede en el historial al dar Atrás
        window.history.replaceState({}, '', '/admin');
        fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
        try { auth.signOut(); } catch(e) {}
        return;
      }
    }

    const checkSession = () => {
      fetch('/api/auth/me')
        .then(res => res.json())
        .then(data => {
          const validCargos = ['direccion', 'coordinacion_academica', 'administracion', 'recepcion'];
          if (data.username && validCargos.includes(data.cargo)) {
            setUsername(data.username);
            setCargo(data.cargo);
            setCargoTitle(data.cargoTitle || 'Dirección General');
          } else {
            setUsername(null);
            setCargo(null);
            setCargoTitle(null);
            if (data.username) {
              fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
              try { auth.signOut(); } catch(e) {}
            }
          }
          setLoadingSession(false);
        })
        .catch(err => {
          console.error("Error al obtener sesión:", err);
          setUsername(null);
          setCargo(null);
          setCargoTitle(null);
          setLoadingSession(false);
        });
    };

    // Comprobar si ya está logueado al cargar
    checkSession();

    // Soporte para BFCache (cuando el usuario presiona Atrás / Adelante en el navegador)
    const handlePageShow = (event) => {
      if (event.persisted) {
        checkSession();
      }
    };
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, []);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoggingIn(true);

    try {
      // 1. Bloquear cualquier usuario que no sea uno de los cargos institucionales autorizados
      const rawInput = loginUsername.trim().toLowerCase();
      const rawUser = rawInput.replace('@escuelamps.com', '').trim();
      const ALLOWED_ADMIN_USERS = [
        'direccion',
        'coordinacion',
        'administracion',
        'admin',
        'contabilidad',
        'recepcion',
        'secretaria'
      ];

      if (!ALLOWED_ADMIN_USERS.includes(rawUser)) {
        setError('Usuario o contraseña incorrectos.');
        setIsLoggingIn(false);
        return;
      }

      // 2. Iniciar sesión con el correo oficial del cargo ('admin' entra como 'administracion')
      const resolvedUser = rawUser === 'admin' ? 'administracion' : rawUser;
      const email = `${resolvedUser}@escuelamps.com`;

      let userCredential;
      try {
        userCredential = await signInWithEmailAndPassword(auth, email, loginPassword);
      } catch (authErr) {
        // Si el usuario institucional por cargo no existía aún en Firebase Auth, crearlo en el primer login
        if (authErr.code === 'auth/user-not-found' || authErr.code === 'auth/invalid-credential') {
          try {
            const { createUserWithEmailAndPassword } = await import('firebase/auth');
            userCredential = await createUserWithEmailAndPassword(auth, email, loginPassword);
          } catch (createErr) {
            throw authErr;
          }
        } else {
          throw authErr;
        }
      }
      
      // 2. Obtener el Token de Seguridad
      const token = await userCredential.user.getIdToken();

      // 3. Enviar el Token al servidor Next.js para crear la sesión (cookie)
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });

      const data = await res.json();

      if (res.ok) {
        setUsername(data.username);
        setCargo(data.cargo || 'direccion');
        setCargoTitle(data.cargoTitle || 'Dirección General');
        window.history.replaceState({}, '', '/admin');
        router.refresh();
      } else {
        setError(data.message || 'Credenciales inválidas o no eres administrador');
        // Cerrar sesión en Firebase si el servidor rechaza (ej. no es admin)
        await auth.signOut();
      }
    } catch (err) {
      console.error(err);
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError(STRINGS.AUTH.INVALID_CREDENTIALS);
      } else if (err.code === 'auth/invalid-email') {
        setError('El formato del correo es inválido.');
      } else {
        setError(STRINGS.STATUS.NETWORK_ERROR);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await auth.signOut();
    } catch(e) { console.error("Firebase logout error", e); }
    localStorage.removeItem('mps_admin_last_activity');
    await fetch('/api/auth/logout', { method: 'POST' });
    setUsername(null);
    setCargo(null);
    setCargoTitle(null);
    setLoginUsername('');
    setLoginPassword('');
    window.location.replace('/admin');
  };

  if (loadingSession) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p>Cargando...</p>
      </div>
    );
  }

  // SI NO ESTÁ LOGUEADO: Mostrar Login
  if (!username) {
    return (
      <div className="login-container">
        <div className="login-bg-glow"></div>
        <div className="login-content">
          <div className="login-icon-box">
            <Lock size={32} color="#00DE85" />
          </div>
          
          <h2 className="login-title">{STRINGS.AUTH.TITLE}</h2>
          <p className="login-subtitle">{STRINGS.AUTH.SUBTITLE}</p>
          
          <div className="login-card">
            <form onSubmit={handleLoginSubmit}>
              {error && (
                <div className="login-error">
                  <p>{error}</p>
                </div>
              )}
              
              <div className="form-group">
                <label className="form-label">{STRINGS.AUTH.USERNAME_LABEL}</label>
                <div className="input-wrapper">
                  <div className="input-icon">
                    <User size={20} />
                  </div>
                  <input
                    type="text"
                    required
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    className="login-input"
                    placeholder="usuario"
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">{STRINGS.AUTH.PASSWORD_LABEL}</label>
                <div className="input-wrapper">
                  <div className="input-icon">
                    <Key size={20} />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="login-input"
                    placeholder="••••••••"
                    style={{ paddingRight: '2.5rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: 'absolute',
                      right: '1rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: '#94a3b8',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center'
                    }}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={isLoggingIn} className="login-button">
                {isLoggingIn ? (
                  <span>{STRINGS.AUTH.LOADING}</span>
                ) : (
                  <>{STRINGS.AUTH.SUBMIT_BUTTON} <ArrowRight size={18} /></>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // SI ESTÁ LOGUEADO: Mostrar Hub
  return (
    <div style={{ minHeight: '100vh', width: '100%', background: 'var(--bg-primary)', display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
      {/* Barra superior con navegación y cerrar sesión */}
      <header style={{
        width: '100%',
        padding: '0.85rem 1.25rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '0.65rem',
        borderBottom: '1px solid var(--glass-border)',
        background: 'var(--bg-secondary)',
        position: 'sticky',
        top: 0,
        zIndex: 50,
        backdropFilter: 'blur(8px)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#00DE85' }}></div>
          <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)', letterSpacing: '0.5px' }}>
            ESCUELA MPS <span style={{ opacity: 0.5, fontWeight: 400, marginLeft: '0.25rem' }}>| Panel de Administración</span>
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => router.push('/app')}
            style={{
              background: 'rgba(0, 222, 133, 0.14)',
              border: '1px solid rgba(0, 222, 133, 0.45)',
              color: 'var(--accent, #00DE85)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              fontWeight: 700,
              fontSize: '0.88rem',
              padding: '0.5rem 0.95rem',
              borderRadius: '8px',
              transition: 'all 0.2s ease'
            }}
            onMouseOver={(e) => e.currentTarget.style.background = 'rgba(0, 222, 133, 0.24)'}
            onMouseOut={(e) => e.currentTarget.style.background = 'rgba(0, 222, 133, 0.14)'}
          >
            <Smartphone size={16} /> Abrir App MPS
          </button>
          {!isStandalone && (
            <button
              onClick={handleInstallPwa}
              style={{
                background: 'rgba(0, 222, 133, 0.1)',
                border: '1px solid rgba(0, 222, 133, 0.35)',
                color: 'var(--accent, #00DE85)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                fontWeight: 600,
                fontSize: '0.88rem',
                padding: '0.5rem 0.95rem',
                borderRadius: '8px',
                transition: 'all 0.2s ease'
              }}
              onMouseOver={(e) => e.currentTarget.style.background = 'rgba(0, 222, 133, 0.2)'}
              onMouseOut={(e) => e.currentTarget.style.background = 'rgba(0, 222, 133, 0.1)'}
            >
              <Download size={16} /> Instalar App
            </button>
          )}
          <button 
            onClick={handleLogout}
            style={{ 
              background: 'rgba(239, 68, 68, 0.08)', 
              border: '1px solid rgba(239, 68, 68, 0.2)', 
              color: '#ef4444', 
              cursor: 'pointer', 
              display: 'flex', 
              alignItems: 'center', 
              gap: '0.5rem', 
              fontWeight: 600,
              fontSize: '0.9rem',
              padding: '0.5rem 1rem',
              borderRadius: '8px',
              transition: 'all 0.2s ease'
            }}
            onMouseOver={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.16)'}
            onMouseOut={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.08)'}
          >
            <LogOut size={16} /> {STRINGS.AUTH.LOGOUT_BUTTON}
          </button>
        </div>
      </header>

      {/* Contenido principal */}
      <main style={{
        flex: 1,
        width: '100%',
        maxWidth: '1200px',
        margin: '0 auto',
        padding: '2.5rem 2rem 5rem 2rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center'
      }}>
        {/* ENCABEZADO BASADO EN CARGO INSTITUCIONAL */}
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.35rem 0.9rem',
            background: 'rgba(0, 222, 133, 0.12)',
            border: '1px solid var(--accent, #00DE85)',
            borderRadius: '999px',
            color: 'var(--accent, #00DE85)',
            fontSize: '0.8rem',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '1px',
            marginBottom: '0.75rem'
          }}>
            Cargo: {cargoTitle || 'Dirección General'}
          </div>
          <h1 style={{ fontFamily: 'Outfit', fontSize: '2.4rem', fontWeight: 700, marginBottom: '0.5rem', color: 'var(--text-primary)' }}>
            Panel de <span style={{ color: 'var(--accent, #00DE85)' }}>{cargoTitle || 'Administración'}</span>
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '1.05rem' }}>
            ¿A qué módulo deseas entrar hoy?
          </p>
        </div>

        {(() => {
          const isDireccion = cargo === 'direccion' || username === 'Dirección';
          const isCoordinacion = cargo === 'coordinacion_academica' || username === 'Coordinación';
          const isAdministracion = cargo === 'administracion' || username === 'Administración';
          const isRecepcion = cargo === 'recepcion' || username === 'Recepción';

          return (
            <div style={{
              display: 'grid',
              gridTemplateColumns: isCoordinacion && !isDireccion
                ? 'repeat(auto-fit, minmax(280px, 1fr))' 
                : 'repeat(auto-fill, minmax(300px, 1fr))',
              gap: '1.5rem',
              width: '100%',
              maxWidth: isCoordinacion && !isDireccion ? '700px' : '1100px',
              justifyContent: 'center'
            }}>
              
              {/* Card Profesores (Dirección y Coordinación) */}
              {(isDireccion || isCoordinacion) && (
                <div 
                  onClick={() => router.push('/admin/nosotros')}
                  style={{
                    background: 'var(--panel-bg)',
                    border: '1px solid var(--glass-border)',
                    borderRadius: '16px',
                    padding: '2rem 1.5rem',
                    cursor: 'pointer',
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.06)',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    height: '100%'
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.transform = 'translateY(-4px)';
                    e.currentTarget.style.boxShadow = '0 10px 15px -3px rgba(0,0,0,0.1)';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.transform = 'none';
                    e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.06)';
                  }}
                >
                  <div style={{ width: '60px', height: '60px', borderRadius: '16px', background: '#f3e8ff', color: '#7e22ce', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem' }}>
                    <User size={30} />
                  </div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.5rem', color: 'var(--text-primary)' }}>Profesores</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.45 }}>Directorio general de todos los profesores y gestión docente.</p>
                </div>
              )}

              {/* Card Planillas y Clases MPS (Dirección y Coordinación) */}
              {(isDireccion || isCoordinacion) && (
                <div 
                  onClick={() => setShowTeacherTools(true)}
                  style={{
                    background: 'var(--panel-bg)',
                    border: '1px solid var(--glass-border)',
                    borderRadius: '16px',
                    padding: '2rem 1.5rem',
                    cursor: 'pointer',
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.06)',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    height: '100%'
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.transform = 'translateY(-4px)';
                    e.currentTarget.style.boxShadow = '0 10px 15px -3px rgba(0,0,0,0.1)';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.transform = 'none';
                    e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.06)';
                  }}
                >
                  <div style={{ width: '60px', height: '60px', borderRadius: '16px', background: '#e0f2fe', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem' }}>
                    <ClipboardCheck size={30} />
                  </div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.5rem', color: 'var(--text-primary)' }}>Planillas y Clases MPS</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.45 }}>Registro de planillas docentes, firmas y seguimiento de Clases MPS.</p>
                </div>
              )}

              {/* Card Estudiantes Activos (Dirección, Coordinación y Administración) */}
              {(isDireccion || isCoordinacion || isAdministracion) && (
                <div 
                  onClick={() => router.push('/admin/estudiantes-activos')}
                  style={{
                    background: 'var(--panel-bg)',
                    border: '1px solid var(--glass-border)',
                    borderRadius: '16px',
                    padding: '2rem 1.5rem',
                    cursor: 'pointer',
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.06)',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    height: '100%'
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.transform = 'translateY(-4px)';
                    e.currentTarget.style.boxShadow = '0 10px 15px -3px rgba(0,0,0,0.1)';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.transform = 'none';
                    e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.06)';
                  }}
                >
                  <div style={{ width: '60px', height: '60px', borderRadius: '16px', background: '#e0e7ff', color: '#3730a3', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem' }}>
                    <Users size={30} />
                  </div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.5rem', color: 'var(--text-primary)' }}>Estudiantes Activos</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.45 }}>Directorio oficial y estado actual de los estudiantes.</p>
                </div>
              )}

              {/* Card Matrículas (Dirección y Administración) */}
              {(isDireccion || isAdministracion) && (
                <div 
                  onClick={() => router.push('/admin/matriculas')}
                  style={{
                    background: 'var(--panel-bg)',
                    border: '1px solid var(--glass-border)',
                    borderRadius: '16px',
                    padding: '2rem 1.5rem',
                    cursor: 'pointer',
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.06)',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    height: '100%'
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.transform = 'translateY(-4px)';
                    e.currentTarget.style.boxShadow = '0 10px 15px -3px rgba(0,0,0,0.1)';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.transform = 'none';
                    e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.06)';
                  }}
                >
                  <div style={{ width: '60px', height: '60px', borderRadius: '16px', background: '#dcfce7', color: '#166534', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem' }}>
                    <FileSpreadsheet size={30} />
                  </div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.5rem', color: 'var(--text-primary)' }}>Matrículas</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.45 }}>Consolidado y registro oficial de matrículas de la escuela.</p>
                </div>
              )}

              {/* Card Agenda MPS (Dirección, Coordinación y Recepción) */}
              {(isDireccion || isCoordinacion || isRecepcion) && (
                <div 
                  onClick={() => router.push('/admin/agenda')}
                  style={{
                    background: 'var(--panel-bg)',
                    border: '1px solid var(--glass-border)',
                    borderRadius: '16px',
                    padding: '2rem 1.5rem',
                    cursor: 'pointer',
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.06)',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    height: '100%'
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.transform = 'translateY(-4px)';
                    e.currentTarget.style.boxShadow = '0 10px 15px -3px rgba(0,0,0,0.1)';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.transform = 'none';
                    e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.06)';
                  }}
                >
                  <div style={{ width: '60px', height: '60px', borderRadius: '16px', background: '#e0f2fe', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem' }}>
                    <Calendar size={30} />
                  </div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.5rem', color: 'var(--text-primary)' }}>Agenda MPS (Horarios)</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.45 }}>Configura las clases disponibles y cupos de la escuela.</p>
                </div>
              )}

              {/* Card Reservas y Pagos (Dirección, Administración y Recepción) */}
              {(isDireccion || isAdministracion || isRecepcion) && (
                <div 
                  onClick={() => router.push('/admin/reservas')}
                  style={{
                    background: 'var(--panel-bg)',
                    border: '1px solid var(--glass-border)',
                    borderRadius: '16px',
                    padding: '2rem 1.5rem',
                    cursor: 'pointer',
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.06)',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    height: '100%'
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.transform = 'translateY(-4px)';
                    e.currentTarget.style.boxShadow = '0 10px 15px -3px rgba(0,0,0,0.1)';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.transform = 'none';
                    e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.06)';
                  }}
                >
                  <div style={{ width: '60px', height: '60px', borderRadius: '16px', background: '#dcf8c6', color: '#09624C', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem' }}>
                    <Calendar size={30} />
                  </div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.5rem', color: 'var(--text-primary)' }}>Reservas, pagos y generador de códigos de descuento</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.45 }}>Aprobación y verificación de comprobantes Nequi y pagos.</p>
                </div>
              )}

              {/* Card Cenas MPS (Dirección y Administración) */}
              {(isDireccion || isAdministracion) && (
                <div 
                  onClick={() => router.push('/admin/cenas')}
                  style={{
                    background: 'var(--panel-bg)',
                    border: '1px solid var(--glass-border)',
                    borderRadius: '16px',
                    padding: '2rem 1.5rem',
                    cursor: 'pointer',
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.06)',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    height: '100%'
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.transform = 'translateY(-4px)';
                    e.currentTarget.style.boxShadow = '0 10px 15px -3px rgba(0,0,0,0.1)';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.transform = 'none';
                    e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.06)';
                  }}
                >
                  <div style={{ width: '60px', height: '60px', borderRadius: '16px', background: '#fee2e2', color: '#b91c1c', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem' }}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>
                  </div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.5rem', color: 'var(--text-primary)' }}>Cenas MPS</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.45 }}>Control de reservas, opciones de menú y pagos de la cena especial.</p>
                </div>
              )}

              {/* Card ManyMPS (Dirección y Administración) */}
              {(isDireccion || isAdministracion) && (
                <div 
                  onClick={() => router.push('/admin/instagram')}
                  style={{
                    background: 'var(--panel-bg)',
                    border: '1px solid var(--glass-border)',
                    borderRadius: '16px',
                    padding: '2rem 1.5rem',
                    cursor: 'pointer',
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.06)',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    height: '100%'
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.transform = 'translateY(-4px)';
                    e.currentTarget.style.boxShadow = '0 10px 15px -3px rgba(0,0,0,0.1)';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.transform = 'none';
                    e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.06)';
                  }}
                >
                  <div style={{ width: '60px', height: '60px', borderRadius: '16px', background: 'linear-gradient(135deg, #f58529, #dd2a7b, #8134af)', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem' }}>
                    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                    </svg>
                  </div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.5rem', color: 'var(--text-primary)' }}>ManyMPS</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.45 }}>Automatización de comentarios en Reels, DMs con botones y bandeja de mensajes.</p>
                </div>
              )}

              {/* Card Atención WhatsApp (Dirección y Recepción) */}
              {(isDireccion || isRecepcion) && (
                <div 
                  onClick={() => router.push('/admin/chats')}
                  style={{
                    background: 'var(--panel-bg)',
                    border: '1px solid var(--glass-border)',
                    borderRadius: '16px',
                    padding: '2rem 1.5rem',
                    cursor: 'pointer',
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.06)',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    height: '100%'
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.transform = 'translateY(-4px)';
                    e.currentTarget.style.boxShadow = '0 10px 15px -3px rgba(0,0,0,0.1)';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.transform = 'none';
                    e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.06)';
                  }}
                >
                  <div style={{ width: '60px', height: '60px', borderRadius: '16px', background: '#dbeafe', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem' }}>
                    <MessageSquare size={30} />
                  </div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.5rem', color: 'var(--text-primary)' }}>Atención WhatsApp</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.45 }}>Supervisión de chats en vivo y atención a estudiantes.</p>
                </div>
              )}

              {/* Card Contabilidad Central (Dirección y Administración) */}
              {(isDireccion || isAdministracion) && (
                <div 
                  onClick={() => router.push('/admin/contabilidad')}
                  style={{
                    background: 'var(--panel-bg)',
                    border: '1px solid var(--glass-border)',
                    borderRadius: '16px',
                    padding: '2rem 1.5rem',
                    cursor: 'pointer',
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.06)',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    height: '100%'
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.transform = 'translateY(-4px)';
                    e.currentTarget.style.boxShadow = '0 10px 15px -3px rgba(0,0,0,0.1)';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.transform = 'none';
                    e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.06)';
                  }}
                >
                  <div style={{ width: '60px', height: '60px', borderRadius: '16px', background: '#fef08a', color: '#854d0e', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem' }}>
                    <Wallet size={30} />
                  </div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.5rem', color: 'var(--text-primary)' }}>Contabilidad</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.45 }}>Control financiero, liquidación de profesores, gestión de estudiantes y cuentas de cobro.</p>
                </div>
              )}

              {/* Card Tarifas y Costos Oficiales MPS */}
              <div 
                onClick={() => router.push('/admin/tarifas')}
                style={{
                  background: 'var(--panel-bg)',
                  border: '1px solid var(--glass-border)',
                  borderRadius: '16px',
                  padding: '2rem 1.5rem',
                  cursor: 'pointer',
                  boxShadow: '0 4px 6px -1px rgba(0,0,0,0.06)',
                  transition: 'all 0.2s ease',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  height: '100%'
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.transform = 'translateY(-4px)';
                  e.currentTarget.style.boxShadow = '0 10px 15px -3px rgba(0,0,0,0.1)';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.transform = 'none';
                  e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.06)';
                }}
              >
                <div style={{ width: '60px', height: '60px', borderRadius: '16px', background: '#ecfdf5', color: '#09624C', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem' }}>
                  <DollarSign size={30} />
                </div>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.5rem', color: 'var(--text-primary)' }}>Tarifas y Costos</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.45 }}>Configuración dinámica de precios oficiales, paquetes de clases individuales, grupales y a domicilio.</p>
              </div>

            </div>
          );
        })()}
      </main>

      {/* Modal de Herramientas de Profesores */}
      {showTeacherTools && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.7)',
          backdropFilter: 'blur(5px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '1.5rem'
        }}>
          <div style={{
            background: 'var(--panel-bg)',
            border: '1px solid var(--glass-border)',
            borderRadius: '20px',
            padding: '2.5rem',
            maxWidth: '550px',
            width: '100%',
            position: 'relative',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3)'
          }}>
            <button
              onClick={() => setShowTeacherTools(false)}
              style={{
                position: 'absolute',
                top: '1.5rem',
                right: '1.5rem',
                background: 'none',
                border: 'none',
                color: 'var(--text-secondary)',
                cursor: 'pointer'
              }}
            >
              <X size={24} />
            </button>

            <h3 style={{ fontSize: '1.5rem', color: 'var(--text-primary)', marginBottom: '0.5rem' }}>Planillas y Herramientas Docentes</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', marginBottom: '2rem' }}>
              Accesos directos para control y seguimiento de clases:
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div
                onClick={() => {
                  setShowTeacherTools(false);
                  router.push('/admin/planillas/registro');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '1.2rem',
                  borderRadius: '12px',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--glass-border)',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  transition: 'background 0.2s'
                }}
                onMouseOver={(e) => e.currentTarget.style.background = 'rgba(0, 222, 133, 0.1)'}
                onMouseOut={(e) => e.currentTarget.style.background = 'var(--bg-secondary)'}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <ClipboardCheck size={20} color="#00DE85" /> Formulario de Registro de Planilla
                </span>
                <ArrowRight size={16} color="#00DE85" />
              </div>

              <div
                onClick={() => {
                  setShowTeacherTools(false);
                  router.push('/admin/planillas/respuestas');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '1.2rem',
                  borderRadius: '12px',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--glass-border)',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  transition: 'background 0.2s'
                }}
                onMouseOver={(e) => e.currentTarget.style.background = 'rgba(56, 189, 248, 0.1)'}
                onMouseOut={(e) => e.currentTarget.style.background = 'var(--bg-secondary)'}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <FileSpreadsheet size={20} color="#38bdf8" /> Ver Respuestas y Firmas de Planillas
                </span>
                <ArrowRight size={16} color="#38bdf8" />
              </div>

              <div
                onClick={() => {
                  setShowTeacherTools(false);
                  router.push('/admin/classroom');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '1.2rem',
                  borderRadius: '12px',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--glass-border)',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  transition: 'background 0.2s'
                }}
                onMouseOver={(e) => e.currentTarget.style.background = 'rgba(168, 85, 247, 0.1)'}
                onMouseOut={(e) => e.currentTarget.style.background = 'var(--bg-secondary)'}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <BookOpen size={20} color="#a855f7" /> Clases MPS (Procesos)
                </span>
                <ArrowRight size={16} color="#a855f7" />
              </div>

              <div
                onClick={() => {
                  setShowTeacherTools(false);
                  router.push('/admin/nosotros');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '1.2rem',
                  borderRadius: '12px',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--glass-border)',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  transition: 'background 0.2s'
                }}
                onMouseOver={(e) => e.currentTarget.style.background = 'rgba(245, 158, 11, 0.1)'}
                onMouseOut={(e) => e.currentTarget.style.background = 'var(--bg-secondary)'}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <Users size={20} color="#f59e0b" /> Base de Datos Profesores
                </span>
                <ArrowRight size={16} color="#f59e0b" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL GUÍA DE INSTALACIÓN PWA (iOS / Mac Safari / Android) */}
      {showInstallGuide && (
        <div
          onClick={() => setShowInstallGuide(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 10, 12, 0.78)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            zIndex: 10050,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-secondary)',
              border: '1.5px solid rgba(0, 222, 133, 0.35)',
              borderRadius: '18px',
              padding: '1.5rem',
              maxWidth: '420px',
              width: '100%',
              maxHeight: '88vh',
              overflowY: 'auto',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.55)',
              color: 'var(--text-primary)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Smartphone size={22} color="var(--accent, #00DE85)" />
                <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  {installPlatform === 'ios'
                    ? 'Instalar MPS Admin en iPhone'
                    : installPlatform === 'mac-safari'
                      ? 'Instalar MPS Admin en Mac'
                      : 'Instalar MPS Admin'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallGuide(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px' }}
              >
                <X size={20} />
              </button>
            </div>

            {installPlatform === 'ios' ? (
              <>
                <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginTop: 0, marginBottom: '1rem' }}>
                  En iPhone, Apple realiza la instalación desde el menú de <strong>Safari</strong>. Sigue estos 4 pasos:
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                  {[
                    {
                      num: '1',
                      title: 'Asegúrate de estar en Safari',
                      desc: 'Si abriste este link desde WhatsApp o Instagram, toca primero el ícono de la brújula (Abrir en Safari).'
                    },
                    {
                      num: '2',
                      title: 'Toca el botón Compartir (⬆️)',
                      desc: 'Está en la barra inferior de Safari, en el centro (es un cuadrito con una flecha hacia arriba).'
                    },
                    {
                      num: '3',
                      title: 'Toca "Agregar a inicio"',
                      desc: 'Desliza el menú hacia arriba para verlo (ícono + dentro de un cuadrito). Si no aparece, toca "Más" abajo.'
                    },
                    {
                      num: '4',
                      title: 'Pulsa "Agregar" arriba a la derecha',
                      desc: '¡Listo! El ícono de MPS Admin aparecerá en tu pantalla de inicio como una app en pantalla completa.'
                    }
                  ].map((s) => (
                    <div
                      key={s.num}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.75rem',
                        padding: '0.8rem 0.9rem',
                        borderRadius: '12px',
                        background: 'var(--bg-primary)',
                        border: '1px solid var(--glass-border)'
                      }}
                    >
                      <span style={{
                        width: '26px',
                        height: '26px',
                        borderRadius: '50%',
                        background: 'var(--accent, #00DE85)',
                        color: '#000F11',
                        fontWeight: 800,
                        fontSize: '0.82rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginTop: '1px'
                      }}>
                        {s.num}
                      </span>
                      <div>
                        <div style={{ fontWeight: 700, marginBottom: '0.2rem', color: 'var(--text-primary)' }}>{s.title}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>{s.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : installPlatform === 'mac-safari' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                  En Safari para Mac puedes agregar MPS Admin directo a tu Dock:
                </p>
                <div style={{ padding: '0.9rem 1rem', borderRadius: '12px', background: 'var(--bg-primary)', border: '1px solid var(--glass-border)', lineHeight: 1.6 }}>
                  <div><strong>1.</strong> En la barra superior de tu Mac haz clic en <strong>Archivo</strong>.</div>
                  <div><strong>2.</strong> Selecciona <strong>&ldquo;Agregar al Dock...&rdquo;</strong> y confirma <strong>Agregar</strong>.</div>
                </div>
              </div>
            ) : (
              <>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginTop: 0, marginBottom: '1rem' }}>
                  Agrega el panel administrativo a tu dispositivo para abrirlo como aplicación:
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                  <div style={{ padding: '0.85rem 1rem', borderRadius: '12px', background: 'var(--bg-primary)', border: '1px solid var(--glass-border)', lineHeight: 1.5 }}>
                    <div style={{ fontWeight: 700, marginBottom: '0.3rem', color: 'var(--accent, #00DE85)' }}>En Android / PC (Chrome o Edge):</div>
                    <div>1. Toca el menú <strong>⋮</strong> (arriba a la derecha) o el ícono de instalar en la barra de dirección.</div>
                    <div>2. Selecciona <strong>&ldquo;Instalar aplicación&rdquo;</strong> o <strong>&ldquo;Agregar a la pantalla principal&rdquo;</strong>.</div>
                  </div>

                  <div style={{ padding: '0.85rem 1rem', borderRadius: '12px', background: 'var(--bg-primary)', border: '1px solid var(--glass-border)', lineHeight: 1.5 }}>
                    <div style={{ fontWeight: 700, marginBottom: '0.3rem', color: 'var(--accent, #00DE85)' }}>En iPhone (Safari):</div>
                    <div>1. Toca el botón <strong>Compartir (⬆️)</strong> abajo en el centro.</div>
                    <div>2. Desliza hacia arriba y toca <strong>&ldquo;Agregar a inicio&rdquo;</strong> → <strong>Agregar</strong>.</div>
                  </div>
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowInstallGuide(false)}
              style={{
                marginTop: '1.2rem',
                width: '100%',
                padding: '0.8rem',
                borderRadius: '10px',
                border: 'none',
                background: 'var(--accent, #00DE85)',
                color: '#000F11',
                fontWeight: 800,
                cursor: 'pointer',
                fontSize: '0.92rem'
              }}
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
