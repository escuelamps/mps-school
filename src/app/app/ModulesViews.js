'use client';

import { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  User,
  MapPin,
  Mail,
  Search,
  CheckCircle2,
  TrendingUp,
  ShoppingCart,
  GraduationCap,
  ExternalLink,
  Plus,
  X,
  FileCheck,
  Camera,
  Star,
  Flame,
  Clock,
  Calendar,
  Eraser,
  History,
  MessageCircle,
} from 'lucide-react';
import { db } from '@/lib/firebase';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  where,
} from 'firebase/firestore';

const GREEN = '#00DE85';

function formatCOP(amount) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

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

function TopBar({ title, subtitle, onBack, rightAction, colors }) {
  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 30,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
        padding: '0.85rem 1rem',
        background: colors.surface,
        borderBottom: `1px solid ${colors.border}`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
        <button
          type="button"
          onClick={onBack}
          aria-label="Volver"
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
          <ArrowLeft size={22} />
        </button>
        <div style={{ minWidth: 0 }}>
          <h1
            style={{
              margin: 0,
              fontSize: '1.05rem',
              fontWeight: 800,
              color: colors.text,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {title}
          </h1>
          {subtitle && (
            <div style={{ fontSize: '0.74rem', color: colors.subtext }}>{subtitle}</div>
          )}
        </div>
      </div>
      {rightAction && <div style={{ flexShrink: 0 }}>{rightAction}</div>}
    </header>
  );
}

/* ============================================================================
   1. PERFIL (ProfileScreen.kt)
   ============================================================================ */
export function ProfileView({ user, userProfile, isDarkMode, onBack }) {
  const colors = getThemeColors(isDarkMode);
  const [photoDataUrl, setPhotoDataUrl] = useState(null);
  const [totalXp, setTotalXp] = useState(0);
  const [streakDays, setStreakDays] = useState(1);
  const fileInputRef = useRef(null);

  useEffect(() => {
    try {
      const savedPhoto = localStorage.getItem('mps_profile_photo');
      if (savedPhoto) setPhotoDataUrl(savedPhoto);
      const localXp = parseInt(localStorage.getItem('mps_total_xp') || '0', 10) || 0;
      setTotalXp(localXp);
    } catch {}

    if (user?.uid) {
      getDoc(doc(db, 'users', user.uid))
        .then((snap) => {
          if (snap.exists()) {
            const data = snap.data();
            const xpDb = Number(data.totalXP || 0);
            setTotalXp((prev) => Math.max(prev, xpDb));
            if (typeof data.streakDays === 'number') setStreakDays(data.streakDays);
          }
        })
        .catch(() => {});
    }
  }, [user?.uid]);

  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 256;
        const scale = Math.min(maxDim / img.width, maxDim / img.height, 1);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.85);
        setPhotoDataUrl(compressed);
        try {
          localStorage.setItem('mps_profile_photo', compressed);
        } catch {}
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div style={{ minHeight: '100vh', background: colors.bg, color: colors.text }}>
      <TopBar title="Mi Perfil" onBack={onBack} colors={colors} />
      <div style={{ maxWidth: '520px', margin: '0 auto', padding: '1.5rem 1.25rem 3rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '1.8rem' }}>
          <div style={{ position: 'relative', marginBottom: '0.85rem' }}>
            <div
              onClick={() => fileInputRef.current?.click()}
              style={{
                width: '108px',
                height: '108px',
                borderRadius: '50%',
                background: GREEN,
                border: `3px solid ${colors.surface}`,
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              {photoDataUrl ? (
                <img src={photoDataUrl} alt="Perfil" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <span style={{ fontSize: '2.5rem', fontWeight: 800, color: '#000F11' }}>
                  {(userProfile.name || 'U').slice(0, 1).toUpperCase()}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{
                position: 'absolute',
                right: 0,
                bottom: 0,
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: GREEN,
                color: '#000F11',
                border: `2px solid ${colors.bg}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <Camera size={17} />
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePhotoSelect} style={{ display: 'none' }} />
          </div>

          <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800 }}>{userProfile.name}</h2>
          <span
            style={{
              marginTop: '0.35rem',
              padding: '0.25rem 0.7rem',
              borderRadius: '8px',
              background: 'rgba(0, 222, 133, 0.16)',
              color: GREEN,
              fontWeight: 700,
              fontSize: '0.78rem',
            }}
          >
            {userProfile.roleLabel}
          </span>
          <span style={{ marginTop: '0.3rem', fontSize: '0.82rem', color: colors.subtext }}>
            {userProfile.email}
          </span>
        </div>

        <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1rem', fontWeight: 800 }}>
          Progreso: Master Piano Series 🏆
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1.5rem' }}>
          <div style={{ background: colors.surface, border: `1px solid ${colors.border}`, borderRadius: '14px', padding: '1rem' }}>
            <Star size={22} color="#F59E0B" />
            <div style={{ fontSize: '1.2rem', fontWeight: 800, marginTop: '0.45rem' }}>{totalXp} XP</div>
            <div style={{ fontSize: '0.78rem', color: colors.subtext }}>Total XP</div>
          </div>
          <div style={{ background: colors.surface, border: `1px solid ${colors.border}`, borderRadius: '14px', padding: '1rem' }}>
            <Flame size={22} color="#EF4444" />
            <div style={{ fontSize: '1.2rem', fontWeight: 800, marginTop: '0.45rem' }}>{streakDays} Días 🔥</div>
            <div style={{ fontSize: '0.78rem', color: colors.subtext }}>Racha Diaria</div>
          </div>
        </div>

        <div style={{ background: colors.surface, border: `1px solid ${colors.border}`, borderRadius: '14px', padding: '1.1rem', fontSize: '0.86rem', color: colors.subtext, lineHeight: 1.55 }}>
          <strong style={{ color: colors.text, display: 'block', marginBottom: '0.3rem' }}>Escuela Musical Mi Primer Sol</strong>
          Tu perfil se sincroniza en tiempo real con tu cuenta institucional de Escuela MPS. Toca tu foto para personalizarla localmente en este dispositivo.
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   2. AGENDA DE CLASES (AgendaScreen.kt)
   ============================================================================ */
export function AgendaView({ isDarkMode, onBack }) {
  const colors = getThemeColors(isDarkMode);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAgenda = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'agenda_slots'));
      setSlots(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (e) {
      console.error('Error cargando agenda:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAgenda();
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: colors.bg, color: colors.text }}>
      <TopBar
        title="Agenda de Clases"
        subtitle="Horarios y asignación de salas"
        onBack={onBack}
        colors={colors}
        rightAction={
          <button
            type="button"
            onClick={loadAgenda}
            style={{ background: 'transparent', border: 'none', color: colors.text, padding: '0.4rem', cursor: 'pointer' }}
            title="Actualizar"
          >
            <RefreshCw size={20} />
          </button>
        }
      />

      <div style={{ maxWidth: '640px', margin: '0 auto', padding: '1rem 1.1rem 3rem' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.8rem',
            padding: '0.95rem 1rem',
            borderRadius: '14px',
            background: 'rgba(0, 222, 133, 0.14)',
            marginBottom: '1rem',
          }}
        >
          <span style={{ fontSize: '1.5rem' }}>📅</span>
          <div>
            <div style={{ fontWeight: 800, color: GREEN, fontSize: '0.95rem' }}>Clases de la Escuela</div>
            <div style={{ fontSize: '0.78rem', color: colors.subtext }}>{slots.length} sesiones registradas</div>
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: colors.subtext }}>Cargando agenda...</div>
        ) : slots.length === 0 ? (
          <div
            style={{
              background: colors.surface,
              border: `1px solid ${colors.border}`,
              borderRadius: '16px',
              padding: '2.2rem 1.25rem',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '2.2rem', marginBottom: '0.6rem' }}>📋</div>
            <div style={{ fontWeight: 800, fontSize: '1rem', marginBottom: '0.3rem' }}>No hay clases programadas</div>
            <div style={{ fontSize: '0.84rem', color: colors.subtext }}>
              Las sesiones agendadas en la escuela aparecerán aquí.
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {slots.map((slot) => (
              <div
                key={slot.id}
                style={{
                  background: colors.surface,
                  border: `1px solid ${colors.border}`,
                  borderRadius: '16px',
                  padding: '1rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.9rem',
                }}
              >
                <div
                  style={{
                    minWidth: '62px',
                    height: '60px',
                    borderRadius: '12px',
                    background: 'rgba(59, 130, 246, 0.15)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0.25rem',
                  }}
                >
                  <span style={{ fontWeight: 800, color: '#3B82F6', fontSize: '0.92rem' }}>{slot.startTime || '--:--'}</span>
                  <span style={{ fontSize: '0.7rem', color: colors.subtext }}>{slot.endTime || ''}</span>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.96rem', marginBottom: '0.15rem' }}>
                    {slot.studentName || 'Estudiante'}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem', color: colors.subtext }}>
                    <User size={13} /> Profe: {slot.teacherName || 'Por asignar'}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.35rem' }}>
                    {slot.instrument && (
                      <span
                        style={{
                          padding: '0.15rem 0.5rem',
                          borderRadius: '6px',
                          background: 'rgba(0, 222, 133, 0.15)',
                          color: GREEN,
                          fontSize: '0.72rem',
                          fontWeight: 700,
                        }}
                      >
                        {slot.instrument}
                      </span>
                    )}
                    {slot.room && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.75rem', color: colors.subtext }}>
                        <MapPin size={12} /> {slot.room}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   3. DIRECTORIO (DirectoryScreen.kt)
   ============================================================================ */
export function DirectoryView({ isDarkMode, onBack }) {
  const colors = getThemeColors(isDarkMode);
  const [selectedTab, setSelectedTab] = useState('student');
  const [searchQuery, setSearchQuery] = useState('');
  const [usersList, setUsersList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDocs(collection(db, 'users'))
      .then((snap) => {
        setUsersList(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: data.name || data.username || 'Usuario',
              email: data.email || '',
              role: data.role || 'student',
              instrument: data.instrument || '',
            };
          })
        );
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const studentsCount = usersList.filter((u) => u.role === 'student').length;
  const teachersCount = usersList.filter((u) => u.role === 'teacher' || u.role === 'admin').length;

  const filtered = usersList.filter((u) => {
    const matchesTab = selectedTab === 'student' ? u.role === 'student' : u.role === 'teacher' || u.role === 'admin';
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch = !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    return matchesTab && matchesSearch;
  });

  return (
    <div style={{ minHeight: '100vh', background: colors.bg, color: colors.text }}>
      <TopBar title="Directorio MPS" subtitle="Estudiantes y Equipo Docente" onBack={onBack} colors={colors} />
      <div style={{ maxWidth: '640px', margin: '0 auto', padding: '1rem 1.1rem 3rem' }}>
        <div style={{ position: 'relative', marginBottom: '0.9rem' }}>
          <Search size={18} color={colors.subtext} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nombre o correo..."
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '0.78rem 0.9rem 0.78rem 2.5rem',
              borderRadius: '14px',
              border: `1px solid ${colors.border}`,
              background: colors.inputBg,
              color: colors.text,
              fontSize: '0.92rem',
            }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '1rem' }}>
          {[
            { id: 'student', label: `Estudiantes (${studentsCount})` },
            { id: 'teacher', label: `Profesores (${teachersCount})` },
          ].map((tab) => {
            const active = selectedTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedTab(tab.id)}
                style={{
                  padding: '0.7rem',
                  borderRadius: '10px',
                  fontWeight: 700,
                  fontSize: '0.86rem',
                  cursor: 'pointer',
                  border: active ? `1.5px solid ${GREEN}` : `1px solid ${colors.border}`,
                  background: active ? 'rgba(0, 222, 133, 0.14)' : colors.surface,
                  color: active ? GREEN : colors.text,
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: colors.subtext }}>Cargando directorio...</div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.5rem', color: colors.subtext }}>No se encontraron registros.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {filtered.map((item) => (
              <div
                key={item.id}
                style={{
                  background: colors.surface,
                  border: `1px solid ${colors.border}`,
                  borderRadius: '14px',
                  padding: '0.9rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.85rem',
                }}
              >
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    background: item.role === 'student' ? GREEN : '#3B82F6',
                    color: item.role === 'student' ? '#000F11' : '#FFFFFF',
                    fontWeight: 800,
                    fontSize: '1.05rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {item.name.slice(0, 1).toUpperCase()}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{item.name}</div>
                  {item.email && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.78rem', color: colors.subtext, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      <Mail size={12} /> {item.email}
                    </div>
                  )}
                  {item.instrument && (
                    <span
                      style={{
                        display: 'inline-block',
                        marginTop: '0.3rem',
                        padding: '0.12rem 0.45rem',
                        borderRadius: '6px',
                        background: 'rgba(0, 222, 133, 0.14)',
                        color: GREEN,
                        fontSize: '0.72rem',
                        fontWeight: 700,
                      }}
                    >
                      {item.instrument}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   4. CONTABILIDAD Y MATRÍCULAS (AccountingScreen.kt)
   ============================================================================ */
export function AccountingView({ isDarkMode, onBack }) {
  const colors = getThemeColors(isDarkMode);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'pagos_pendientes'), orderBy('createdAt', 'desc'), limit(40));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => {
          const data = d.data();
          const cliente = data.cliente || {};
          const producto = data.producto || {};
          return {
            id: d.id,
            studentName: cliente.nombre || data.studentName || 'Estudiante MPS',
            studentPhone: cliente.telefono || '',
            courseTitle: producto.titulo || data.courseTitle || 'Matrícula General',
            totalAmount: Number(producto.totalCOP ?? data.totalAmount ?? data.monto ?? 0),
            paymentMethod: String(data.metodoPago || 'nequi'),
            status: String(data.estado || data.status || 'PENDIENTE'),
            dateString: String(data.fecha || '').slice(0, 10) || 'Reciente',
            kitIncluded: Boolean(producto.kitIncluido),
          };
        });
        setPayments(items);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, []);

  const totalRecaudado = payments.reduce((sum, p) => sum + (p.totalAmount || 0), 0);

  return (
    <div style={{ minHeight: '100vh', background: colors.bg, color: colors.text }}>
      <TopBar
        title="Contabilidad y Matrículas"
        subtitle="Resumen Administrativo y Pagos Web"
        onBack={onBack}
        colors={colors}
        rightAction={
          <a
            href="/checkout"
            style={{ color: GREEN, display: 'flex', alignItems: 'center', padding: '0.35rem' }}
            title="Abrir Checkout"
          >
            <ShoppingCart size={21} />
          </a>
        }
      />

      <div style={{ maxWidth: '640px', margin: '0 auto', padding: '1rem 1.1rem 3rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1.35rem' }}>
          <div style={{ background: 'rgba(0, 222, 133, 0.14)', borderRadius: '16px', padding: '1rem' }}>
            <CheckCircle2 size={22} color={GREEN} />
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: GREEN, marginTop: '0.45rem' }}>
              {payments.length} Registros
            </div>
            <div style={{ fontSize: '0.76rem', color: colors.subtext }}>Matrículas / Pagos Web</div>
          </div>

          <div style={{ background: 'rgba(59, 130, 246, 0.14)', borderRadius: '16px', padding: '1rem' }}>
            <TrendingUp size={22} color="#3B82F6" />
            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#3B82F6', marginTop: '0.45rem' }}>
              {formatCOP(totalRecaudado)}
            </div>
            <div style={{ fontSize: '0.76rem', color: colors.subtext }}>Recaudo Registrado</div>
          </div>
        </div>

        <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '0.98rem', fontWeight: 800 }}>
          Pagos y Matrículas en Tiempo Real 💳
        </h3>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '2.5rem', color: colors.subtext }}>Cargando pagos...</div>
        ) : payments.length === 0 ? (
          <div style={{ background: colors.surface, border: `1px solid ${colors.border}`, borderRadius: '14px', padding: '1.2rem', color: colors.subtext, fontSize: '0.86rem' }}>
            Aún no hay pagos registrados en el Checkout.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            {payments.map((pago) => {
              const methodLower = pago.paymentMethod.toLowerCase();
              const isBold = methodLower.includes('pse') || methodLower.includes('tarjeta') || methodLower.includes('bold');
              const isApproved = pago.status.includes('APROBADO') || pago.status.includes('APPROVED');
              const cleanPhone = String(pago.studentPhone || '').replace(/\D/g, '');
              return (
                <div
                  key={pago.id}
                  style={{
                    background: colors.surface,
                    border: `1px solid ${colors.border}`,
                    borderRadius: '14px',
                    padding: '1rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.6rem' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 800, fontSize: '0.94rem' }}>{pago.studentName}</div>
                      <div style={{ fontSize: '0.76rem', color: colors.subtext, marginTop: '0.15rem' }}>
                        {pago.courseTitle} • {pago.dateString}
                      </div>
                      {pago.kitIncluded && (
                        <div style={{ fontSize: '0.73rem', color: '#FFA41B', fontWeight: 700, marginTop: '0.2rem' }}>
                          🎁 Con Kit de Iniciación
                        </div>
                      )}
                    </div>
                    <div style={{ fontWeight: 800, color: GREEN, fontSize: '0.95rem', flexShrink: 0 }}>
                      {formatCOP(pago.totalAmount)}
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.7rem', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          padding: '0.18rem 0.55rem',
                          borderRadius: '6px',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          background: isBold ? 'rgba(0, 158, 227, 0.16)' : 'rgba(218, 0, 129, 0.16)',
                          color: isBold ? '#38BDF8' : '#F472B6',
                        }}
                      >
                        {isBold ? `Bold (${pago.paymentMethod.toUpperCase()})` : 'Nequi / Bre-B'}
                      </span>
                      <span
                        style={{
                          padding: '0.18rem 0.55rem',
                          borderRadius: '6px',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          background: isApproved ? 'rgba(0, 222, 133, 0.16)' : 'rgba(245, 158, 11, 0.16)',
                          color: isApproved ? GREEN : '#F59E0B',
                        }}
                      >
                        {isApproved ? 'Aprobado' : 'Por Verificar'}
                      </span>
                    </div>

                    {cleanPhone.length >= 7 && (
                      <a
                        href={`https://wa.me/57${cleanPhone}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          padding: '0.3rem 0.6rem',
                          borderRadius: '8px',
                          background: 'rgba(37, 211, 102, 0.15)',
                          color: '#25D366',
                          textDecoration: 'none',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                        }}
                      >
                        <MessageCircle size={14} /> WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   5. CLASES MPS / PROCESOS (ClasesMpsScreen.kt)
   ============================================================================ */
export function ClasesMpsView({ isDarkMode, onBack }) {
  const colors = getThemeColors(isDarkMode);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDocs(collection(db, 'courses'))
      .then((snap) => {
        setCourses(
          snap.docs
            .map((d) => {
              const data = d.data();
              const name = data.name || data.title;
              if (!name) return null;
              return {
                id: d.id,
                name,
                teacher: data.teacher || data.profesor || 'Docente MPS',
                description: data.description || '',
                room: data.room || data.aula || 'Sala MPS',
                classroomUrl: data.classroomUrl || data.url || 'https://classroom.google.com',
              };
            })
            .filter(Boolean)
        );
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: colors.bg, color: colors.text }}>
      <TopBar title="Clases MPS (Procesos)" subtitle="Procesos formativos y material" onBack={onBack} colors={colors} />
      <div style={{ maxWidth: '640px', margin: '0 auto', padding: '1rem 1.1rem 3rem' }}>
        <div style={{ background: 'rgba(0, 222, 133, 0.12)', borderRadius: '16px', padding: '1.1rem', marginBottom: '1.3rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '0.9rem' }}>
            <div style={{ width: '46px', height: '46px', borderRadius: '12px', background: GREEN, color: '#000F11', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <GraduationCap size={24} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>Google Classroom Oficial</div>
              <div style={{ fontSize: '0.78rem', color: colors.subtext }}>
                Accede a las tareas, calificaciones y anuncios
              </div>
            </div>
          </div>
          <a
            href="https://classroom.google.com/h/tv"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              width: '100%',
              padding: '0.75rem',
              borderRadius: '10px',
              background: GREEN,
              color: '#000F11',
              fontWeight: 800,
              textDecoration: 'none',
              fontSize: '0.9rem',
            }}
          >
            <ExternalLink size={17} /> Abrir Classroom Oficial
          </a>
        </div>

        <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '0.98rem', fontWeight: 800 }}>Cursos y Procesos Activos</h3>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: colors.subtext }}>Cargando cursos...</div>
        ) : courses.length === 0 ? (
          <div style={{ background: colors.surface, border: `1px solid ${colors.border}`, borderRadius: '14px', padding: '1.8rem 1rem', textAlign: 'center' }}>
            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🎶</div>
            <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>No hay cursos registrados</div>
            <div style={{ fontSize: '0.82rem', color: colors.subtext }}>
              Las materias sincronizadas en la escuela aparecerán aquí.
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {courses.map((course) => (
              <div key={course.id} style={{ background: colors.surface, border: `1px solid ${colors.border}`, borderRadius: '14px', padding: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <strong style={{ fontSize: '0.95rem' }}>{course.name}</strong>
                  <span style={{ padding: '0.2rem 0.55rem', borderRadius: '8px', background: 'rgba(59, 130, 246, 0.15)', color: '#3B82F6', fontSize: '0.72rem', fontWeight: 700 }}>
                    {course.room}
                  </span>
                </div>
                <div style={{ fontSize: '0.8rem', color: GREEN, fontWeight: 600, marginTop: '0.25rem' }}>
                  Docente: {course.teacher}
                </div>
                {course.description && (
                  <p style={{ fontSize: '0.8rem', color: colors.subtext, margin: '0.5rem 0 0.75rem 0', lineHeight: 1.4 }}>
                    {course.description}
                  </p>
                )}
                <a
                  href={course.classroomUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    padding: '0.55rem',
                    borderRadius: '8px',
                    border: `1px solid ${GREEN}`,
                    color: GREEN,
                    textDecoration: 'none',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    marginTop: '0.5rem',
                  }}
                >
                  <ExternalLink size={14} /> Ver Proceso y Tareas
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   6. HISTORIAL DE PLANILLAS (PlanillasListScreen.kt)
   ============================================================================ */
export function PlanillasListView({ isDarkMode, onBack, onCreateNew }) {
  const colors = getThemeColors(isDarkMode);
  const [planillas, setPlanillas] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedFirma, setSelectedFirma] = useState(null);

  useEffect(() => {
    const q = query(collection(db, 'planillas'), orderBy('createdAt', 'desc'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setPlanillas(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              profesor: data.profesor || 'Profesor',
              estudiante: data.estudiante || 'Estudiante',
              fecha: data.fecha || '',
              hora: data.hora || '',
              instrumento: data.instrumento || 'Música',
              contenido: data.contenido || '',
              firma: data.firma || '',
            };
          })
        );
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, []);

  const filtered = planillas.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.estudiante.toLowerCase().includes(q) ||
      item.profesor.toLowerCase().includes(q) ||
      item.instrumento.toLowerCase().includes(q) ||
      item.fecha.includes(q)
    );
  });

  return (
    <div style={{ minHeight: '100vh', background: colors.bg, color: colors.text, paddingBottom: '5.5rem' }}>
      <TopBar
        title="Historial de Planillas"
        subtitle={`${planillas.length} clases registradas`}
        onBack={onBack}
        colors={colors}
      />

      <div style={{ maxWidth: '640px', margin: '0 auto', padding: '1rem 1.1rem' }}>
        <div style={{ position: 'relative', marginBottom: '1rem' }}>
          <Search size={18} color={GREEN} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por alumno, profesor o fecha..."
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '0.75rem 2.4rem',
              borderRadius: '12px',
              border: `1px solid ${colors.border}`,
              background: colors.inputBg,
              color: colors.text,
              fontSize: '0.9rem',
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              style={{ position: 'absolute', right: '0.6rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: colors.subtext, cursor: 'pointer' }}
            >
              <X size={16} />
            </button>
          )}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: colors.subtext }}>Cargando planillas...</div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 1rem', color: colors.subtext }}>
            <FileCheck size={42} style={{ opacity: 0.45, marginBottom: '0.6rem' }} />
            <div style={{ fontWeight: 700, color: colors.text, marginBottom: '0.3rem' }}>No hay planillas registradas</div>
            <div style={{ fontSize: '0.82rem' }}>Usa el botón &ldquo;+&rdquo; para registrar la primera clase.</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {filtered.map((item) => (
              <div key={item.id} style={{ background: colors.surface, border: `1px solid ${colors.border}`, borderRadius: '14px', padding: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                    <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'rgba(0, 222, 133, 0.15)', color: GREEN, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <FileCheck size={18} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 800, fontSize: '0.92rem' }}>{item.estudiante}</div>
                      <div style={{ fontSize: '0.76rem', color: colors.subtext }}>Prof. {item.profesor}</div>
                    </div>
                  </div>
                  <span style={{ padding: '0.18rem 0.55rem', borderRadius: '8px', background: 'rgba(59, 130, 246, 0.15)', color: '#3B82F6', fontSize: '0.72rem', fontWeight: 700, flexShrink: 0 }}>
                    {item.instrumento}
                  </span>
                </div>

                {item.contenido && (
                  <p style={{ fontSize: '0.82rem', color: colors.subtext, margin: '0.65rem 0 0.65rem 0', lineHeight: 1.4 }}>
                    {item.contenido}
                  </p>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
                  <span style={{ fontSize: '0.74rem', color: colors.subtext }}>
                    {item.fecha} {item.hora ? `• ${item.hora}` : ''}
                  </span>
                  {item.firma && (
                    <button
                      type="button"
                      onClick={() => setSelectedFirma(item)}
                      style={{
                        padding: '0.3rem 0.7rem',
                        borderRadius: '8px',
                        border: `1px solid ${GREEN}`,
                        background: 'rgba(0, 222, 133, 0.12)',
                        color: GREEN,
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        cursor: 'pointer',
                      }}
                    >
                      Ver Firma
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* FAB Nueva Planilla */}
      <button
        type="button"
        onClick={onCreateNew}
        aria-label="Nueva Planilla"
        style={{
          position: 'fixed',
          right: '1.25rem',
          bottom: '1.5rem',
          width: '56px',
          height: '56px',
          borderRadius: '16px',
          background: GREEN,
          color: '#000F11',
          border: 'none',
          boxShadow: '0 8px 24px rgba(0, 222, 133, 0.4)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          zIndex: 40,
        }}
      >
        <Plus size={26} />
      </button>

      {/* Modal Firma Digital */}
      {selectedFirma && (
        <div
          onClick={() => setSelectedFirma(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
            zIndex: 100,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: colors.surface,
              borderRadius: '18px',
              padding: '1.35rem',
              width: '100%',
              maxWidth: '400px',
              textAlign: 'center',
            }}
          >
            <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.05rem', fontWeight: 800 }}>Firma de Asistencia</h3>
            <div style={{ fontSize: '0.8rem', color: GREEN, fontWeight: 700, marginBottom: '1rem' }}>
              {selectedFirma.estudiante} • {selectedFirma.profesor}
            </div>
            <div style={{ background: '#0B1416', borderRadius: '12px', padding: '0.6rem', height: '175px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <img
                src={selectedFirma.firma.startsWith('data:') ? selectedFirma.firma : `data:image/png;base64,${selectedFirma.firma}`}
                alt="Firma digital"
                style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
              />
            </div>
            <div style={{ fontSize: '0.78rem', color: colors.subtext, margin: '0.85rem 0 1rem' }}>
              Fecha: {selectedFirma.fecha} | Hora: {selectedFirma.hora}
            </div>
            <button
              type="button"
              onClick={() => setSelectedFirma(null)}
              style={{
                width: '100%',
                padding: '0.75rem',
                borderRadius: '10px',
                border: 'none',
                background: GREEN,
                color: '#000F11',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   7. CREAR PLANILLA DOCENTE CON FIRMA TÁCTIL (TeacherWorksheetScreen.kt)
   ============================================================================ */
const INSTRUMENTOS_LIST = [
  'Piano',
  'Canto',
  'Guitarra',
  'Batería',
  'Violín',
  'Bajo',
  'Iniciación Musical',
  'Producción Musical',
  'Técnica Vocal',
];

export function TeacherWorksheetView({ user, userProfile, isDarkMode, onBack, onViewList }) {
  const colors = getThemeColors(isDarkMode);
  const now = new Date();
  const defaultDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const defaultTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const [profesor, setProfesor] = useState(userProfile.name || 'Docente MPS');
  const [estudiante, setEstudiante] = useState('');
  const [fecha, setFecha] = useState(defaultDate);
  const [hora, setHora] = useState(defaultTime);
  const [instrumento, setInstrumento] = useState('Piano');
  const [contenido, setContenido] = useState('');
  const [profesoresList, setProfesoresList] = useState([userProfile.name || 'Docente MPS']);
  const [estudiantesList, setEstudiantesList] = useState([]);
  const [hasSignature, setHasSignature] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);

  const canvasRef = useRef(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    getDocs(query(collection(db, 'users'), where('role', 'in', ['teacher', 'admin'])))
      .then((snap) => {
        const names = [...new Set(snap.docs.map((d) => (d.data().name || d.data().username || '').trim()).filter(Boolean))].sort();
        if (names.length > 0) {
          setProfesoresList((prev) => [...new Set([...prev, ...names])]);
        }
      })
      .catch(() => {});

    getDocs(collection(db, 'users'))
      .then((snap) => {
        const students = [
          ...new Set(
            snap.docs
              .filter((d) => (d.data().role || 'student') === 'student')
              .map((d) => (d.data().name || d.data().username || '').trim())
              .filter(Boolean)
          ),
        ].sort();
        setEstudiantesList(students);
      })
      .catch(() => {});
  }, [user?.uid]);

  const getCanvasPoint = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getCanvasPoint(e);
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    setHasSignature(true);
  };

  const handlePointerMove = (e) => {
    if (!drawingRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pt = getCanvasPoint(e);
    const ctx = canvas.getContext('2d');
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!profesor.trim()) {
      setErrorMsg('Selecciona un profesor.');
      return;
    }
    if (!estudiante.trim()) {
      setErrorMsg('Ingresa el nombre del estudiante.');
      return;
    }
    if (!hasSignature || !canvasRef.current) {
      setErrorMsg('Por favor firma con el dedo en el recuadro antes de guardar.');
      return;
    }

    setSubmitting(true);
    try {
      const base64Signature = canvasRef.current.toDataURL('image/png');
      await addDoc(collection(db, 'planillas'), {
        profesor: profesor.trim(),
        estudiante: estudiante.trim(),
        fecha,
        hora,
        instrumento: instrumento.trim(),
        contenido: contenido.trim() || `Clase de ${estudiante.trim()} con ${profesor.trim()}`,
        firma: base64Signature,
        createdAt: new Date().toISOString(),
        source: 'pwa_app',
      });
      setShowSuccess(true);
    } catch (err) {
      setErrorMsg('Error guardando la planilla: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = {
    width: '100%',
    boxSizing: 'border-box',
    padding: '0.78rem 0.9rem',
    borderRadius: '12px',
    border: `1px solid ${colors.border}`,
    background: colors.inputBg,
    color: colors.text,
    fontSize: '0.94rem',
  };

  return (
    <div style={{ minHeight: '100vh', background: colors.bg, color: colors.text }}>
      <TopBar
        title="Planilla Docente"
        subtitle="Registro de clase y firma digital"
        onBack={onBack}
        colors={colors}
        rightAction={
          <button
            type="button"
            onClick={onViewList}
            style={{ background: 'transparent', border: 'none', color: GREEN, padding: '0.35rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 700, fontSize: '0.8rem' }}
          >
            <History size={20} />
          </button>
        }
      />

      <form onSubmit={handleSubmit} style={{ maxWidth: '600px', margin: '0 auto', padding: '1rem 1.15rem 3rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.35rem' }}>Profesor</label>
          <select value={profesor} onChange={(e) => setProfesor(e.target.value)} style={inputStyle}>
            {profesoresList.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.35rem' }}>Estudiante *</label>
          <input
            type="text"
            list="mps-students-list"
            placeholder="Nombre del estudiante..."
            value={estudiante}
            onChange={(e) => setEstudiante(e.target.value)}
            style={inputStyle}
          />
          <datalist id="mps-students-list">
            {estudiantesList.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.35rem' }}>
              <Calendar size={14} color="#F59E0B" /> Fecha
            </label>
            <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.35rem' }}>
              <Clock size={14} color="#8B5CF6" /> Hora
            </label>
            <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} style={inputStyle} />
          </div>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.35rem' }}>Asignatura / Instrumento</label>
          <select value={instrumento} onChange={(e) => setInstrumento(e.target.value)} style={inputStyle}>
            {INSTRUMENTOS_LIST.map((inst) => (
              <option key={inst} value={inst}>{inst}</option>
            ))}
          </select>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.35rem' }}>Contenido trabajado en clase</label>
          <textarea
            rows={3}
            placeholder="Escalas, repertorio, técnica vocal, ritmo..."
            value={contenido}
            onChange={(e) => setContenido(e.target.value)}
            style={{ ...inputStyle, resize: 'vertical' }}
          />
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
            <label style={{ fontSize: '0.82rem', fontWeight: 700 }}>Firma Digital de Asistencia *</label>
            <button
              type="button"
              onClick={clearSignature}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                background: 'rgba(239, 68, 68, 0.12)',
                border: 'none',
                color: '#EF4444',
                padding: '0.28rem 0.6rem',
                borderRadius: '8px',
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Eraser size={13} /> Limpiar
            </button>
          </div>
          <div
            style={{
              position: 'relative',
              background: '#0B1416',
              borderRadius: '14px',
              border: `1.5px solid ${hasSignature ? GREEN : colors.border}`,
              overflow: 'hidden',
              height: '170px',
            }}
          >
            <canvas
              ref={canvasRef}
              width={600}
              height={300}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ width: '100%', height: '100%', touchAction: 'none', cursor: 'crosshair', display: 'block' }}
            />
            {!hasSignature && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'rgba(255,255,255,0.35)',
                  fontSize: '0.88rem',
                  pointerEvents: 'none',
                }}
              >
                ✍️ Firma aquí con el dedo...
              </div>
            )}
          </div>
        </div>

        {errorMsg && (
          <div style={{ padding: '0.75rem', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.14)', color: '#EF4444', fontSize: '0.84rem', fontWeight: 600 }}>
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          style={{
            width: '100%',
            padding: '0.9rem',
            borderRadius: '14px',
            border: 'none',
            background: GREEN,
            color: '#000F11',
            fontWeight: 800,
            fontSize: '0.98rem',
            cursor: submitting ? 'not-allowed' : 'pointer',
            marginTop: '0.25rem',
          }}
        >
          {submitting ? 'Guardando planilla...' : '✓ Guardar Planilla y Firma'}
        </button>
      </form>

      {showSuccess && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
            zIndex: 100,
          }}
        >
          <div style={{ background: colors.surface, borderRadius: '18px', padding: '1.6rem', maxWidth: '380px', width: '100%', textAlign: 'center' }}>
            <CheckCircle2 size={46} color={GREEN} style={{ marginBottom: '0.7rem' }} />
            <h3 style={{ margin: '0 0 0.4rem 0', fontSize: '1.15rem', fontWeight: 800 }}>¡Planilla Registrada!</h3>
            <p style={{ fontSize: '0.86rem', color: colors.subtext, margin: '0 0 1.25rem 0', lineHeight: 1.45 }}>
              Se guardó la clase de <strong>{estudiante}</strong> ({instrumento}) con <strong>{profesor}</strong>.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <button
                type="button"
                onClick={() => {
                  setShowSuccess(false);
                  setEstudiante('');
                  setContenido('');
                  clearSignature();
                }}
                style={{ width: '100%', padding: '0.78rem', borderRadius: '10px', border: 'none', background: GREEN, color: '#000F11', fontWeight: 800, cursor: 'pointer' }}
              >
                Registrar Otra Planilla
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSuccess(false);
                  onViewList();
                }}
                style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: `1px solid ${colors.border}`, background: 'transparent', color: colors.text, fontWeight: 700, cursor: 'pointer' }}
              >
                Ver Historial de Planillas
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
