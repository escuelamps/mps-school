'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import {
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Plus,
  Edit2,
  Trash2,
  Power,
  PowerOff,
  MessageCircle,
  Send,
  Zap,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Play,
  ExternalLink,
  X,
  Bot,
  Settings,
} from 'lucide-react';
import {
  matchInstagramRule,
  pickPublicReply,
  sanitizeButtons,
} from '@/lib/instagramRules';
import '../admin.css';

const EMPTY_RULE = {
  name: '',
  channel: 'both', // 'instagram' | 'facebook' | 'both'
  trigger: 'comment', // 'comment' | 'dm' | 'both'
  matchAny: false,
  keywords: 'musica, piano, info, clases',
  mediaId: '',
  sendPublicReply: true,
  publicReplies: '¡Listo! Revisa tu DM 🎶\n¡Te acabo de enviar toda la info por mensaje privado! ✨\n¡Mira tus mensajes! 🎸',
  dmText: '¡Hola! Gracias por tu interés en Escuela MPS 🎶\n\nHaz nuestro diagnóstico gratuito de 2 minutos o inscríbete directamente aquí:',
  buttons: [
    { title: 'Evaluación Gratis', url: 'https://www.escuelamps.com/evaluacion' },
    { title: 'Inscribirme Ahora', url: 'https://www.escuelamps.com/checkout' },
  ],
  active: true,
};

const QUICK_LINKS = [
  { label: 'Evaluación', title: 'Evaluación Gratis', url: 'https://www.escuelamps.com/evaluacion' },
  { label: 'Checkout', title: 'Inscribirme Ahora', url: 'https://www.escuelamps.com/checkout' },
  { label: 'Matrícula', title: 'Formulario Matrícula', url: 'https://www.escuelamps.com/registro' },
  { label: 'Cursos', title: 'Ver Cursos MPS', url: 'https://www.escuelamps.com/cursos' },
];

export default function InstagramAutoPage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTab] = useState('rules'); // 'rules' | 'inbox' | 'setup'

  // Estado conexión Meta
  const [metaStatus, setMetaStatus] = useState({
    connected: false,
    hasAccessToken: false,
    hasUserId: false,
    userIdPreview: null,
    verifyToken: 'escuelamps_ig_2026',
    webhookUrl: 'https://www.escuelamps.com/api/instagram/webhook',
    facebook: {
      connected: false,
      hasAccessToken: false,
      hasPageId: false,
      pageIdPreview: null,
      verifyToken: 'escuelamps_fb_2026',
      webhookUrl: 'https://www.escuelamps.com/api/facebook/webhook',
    },
  });
  const [copiedField, setCopiedField] = useState('');

  // Reglas
  const [rules, setRules] = useState([]);
  const [loadingRules, setLoadingRules] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState(null);
  const [ruleForm, setRuleForm] = useState(EMPTY_RULE);
  const [savingRule, setSavingRule] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Bandeja de chats y logs
  const [chats, setChats] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [manualText, setManualText] = useState('');
  const [sendingManual, setSendingManual] = useState(false);
  const [logs, setLogs] = useState([]);
  const messagesEndRef = useRef(null);

  // Simulador
  const [simChannel, setSimChannel] = useState('instagram');
  const [simTrigger, setSimTrigger] = useState('comment');
  const [simMediaId, setSimMediaId] = useState('');
  const [simInput, setSimInput] = useState('Hola quiero info de clases de piano!');
  const [simResult, setSimResult] = useState(null);

  // 1. Verificar sesión administrativa (Dirección y Administración)
  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => {
        const isAllowed = data.cargo === 'direccion' || data.cargo === 'administracion';
        if (!data.username || !isAllowed) {
          router.replace('/admin');
        } else {
          setAuthChecked(true);
        }
      })
      .catch(() => router.replace('/admin'));
  }, [router]);

  // 2. Consultar estado de variables Meta en el servidor
  useEffect(() => {
    if (!authChecked) return;
    fetch('/api/instagram/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setMetaStatus(data);
      })
      .catch(() => {});
  }, [authChecked]);

  // 3. Suscripción en tiempo real a reglas, chats y logs
  useEffect(() => {
    if (!authChecked) return;

    const unsubRules = onSnapshot(
      collection(db, 'instagram_rules'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setRules(list);
        setLoadingRules(false);
      },
      (err) => {
        console.error('Error cargando reglas Instagram:', err);
        setLoadingRules(false);
      }
    );

    const chatsQuery = query(
      collection(db, 'instagram_chats'),
      orderBy('lastMessageTime', 'desc'),
      limit(50)
    );
    const unsubChats = onSnapshot(
      chatsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setChats(list);
        setSelectedChat((prev) => {
          if (!prev) return null;
          return list.find((c) => c.id === prev.id) || prev;
        });
      },
      () => {}
    );

    const logsQuery = query(
      collection(db, 'instagram_logs'),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const unsubLogs = onSnapshot(
      logsQuery,
      (snap) => {
        setLogs(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      () => {}
    );

    return () => {
      unsubRules();
      unsubChats();
      unsubLogs();
    };
  }, [authChecked]);

  // 4. Suscripción a mensajes del chat seleccionado
  useEffect(() => {
    if (!selectedChat?.id) {
      setChatMessages([]);
      return;
    }
    const q = query(
      collection(db, 'instagram_chats', selectedChat.id, 'messages'),
      orderBy('timestamp', 'asc')
    );
    const unsub = onSnapshot(q, (snap) => {
      setChatMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    });
    return () => unsub();
  }, [selectedChat?.id]);

  const showToast = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: '', text: '' }), 4000);
  };

  const handleCopy = (value, field) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(''), 2000);
    }
  };

  // --- CRUD DE REGLAS ---
  const openCreateModal = () => {
    setEditingRuleId(null);
    setRuleForm(EMPTY_RULE);
    setIsModalOpen(true);
  };

  const openEditModal = (rule) => {
    setEditingRuleId(rule.id);
    setRuleForm({
      name: rule.name || '',
      channel: rule.channel || 'instagram',
      trigger: rule.trigger || 'comment',
      matchAny: Boolean(rule.matchAny),
      keywords: Array.isArray(rule.keywords) ? rule.keywords.join(', ') : String(rule.keywords || ''),
      mediaId: rule.mediaId || '',
      sendPublicReply: rule.sendPublicReply !== false,
      publicReplies: Array.isArray(rule.publicReplies)
        ? rule.publicReplies.join('\n')
        : String(rule.publicReplies || ''),
      dmText: rule.dmText || '',
      buttons: Array.isArray(rule.buttons) ? rule.buttons : [],
      active: rule.active !== false,
    });
    setIsModalOpen(true);
  };

  const handleSaveRule = async (e) => {
    e.preventDefault();
    if (!ruleForm.name.trim()) {
      showToast('error', 'Ingresa un nombre para la automatización.');
      return;
    }
    if (!ruleForm.matchAny && !ruleForm.keywords.trim()) {
      showToast('error', 'Ingresa al menos una palabra clave o marca "Responder a cualquier mensaje".');
      return;
    }
    if (!ruleForm.dmText.trim()) {
      showToast('error', 'Escribe el mensaje privado (DM) que recibirá el usuario.');
      return;
    }

    setSavingRule(true);
    try {
      const payload = {
        name: ruleForm.name.trim(),
        channel: ruleForm.channel || 'instagram',
        trigger: ruleForm.trigger,
        matchAny: Boolean(ruleForm.matchAny),
        keywords: ruleForm.keywords
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean),
        mediaId: ruleForm.mediaId.trim(),
        sendPublicReply: Boolean(ruleForm.sendPublicReply),
        publicReplies: ruleForm.publicReplies
          .split('\n')
          .map((r) => r.trim())
          .filter(Boolean),
        dmText: ruleForm.dmText.trim(),
        buttons: sanitizeButtons(ruleForm.buttons),
        active: Boolean(ruleForm.active),
        updatedAt: serverTimestamp(),
      };

      if (editingRuleId) {
        await updateDoc(doc(db, 'instagram_rules', editingRuleId), payload);
        showToast('success', 'Automatización actualizada correctamente.');
      } else {
        await addDoc(collection(db, 'instagram_rules'), {
          ...payload,
          triggersCount: 0,
          createdAt: serverTimestamp(),
        });
        showToast('success', 'Automatización creada correctamente.');
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error('Error guardando regla:', err);
      showToast('error', 'Error al guardar la automatización: ' + err.message);
    } finally {
      setSavingRule(false);
    }
  };

  const handleToggleRule = async (rule) => {
    try {
      await updateDoc(doc(db, 'instagram_rules', rule.id), {
        active: !(rule.active !== false),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      showToast('error', 'No se pudo cambiar el estado de la regla.');
    }
  };

  const handleDeleteRule = async (rule) => {
    if (!confirm(`¿Eliminar la automatización "${rule.name}"?`)) return;
    try {
      await deleteDoc(doc(db, 'instagram_rules', rule.id));
      showToast('success', 'Automatización eliminada.');
    } catch (err) {
      showToast('error', 'Error al eliminar la automatización.');
    }
  };

  // --- BOTONES EN EL FORMULARIO ---
  const handleAddButton = (preset = null) => {
    if ((ruleForm.buttons || []).length >= 3) return;
    const next = preset
      ? { title: preset.title, url: preset.url }
      : { title: '', url: 'https://www.escuelamps.com/' };
    setRuleForm((prev) => ({ ...prev, buttons: [...(prev.buttons || []), next] }));
  };

  const handleUpdateButton = (idx, field, val) => {
    setRuleForm((prev) => {
      const updated = [...(prev.buttons || [])];
      updated[idx] = { ...updated[idx], [field]: val };
      return { ...prev, buttons: updated };
    });
  };

  const handleRemoveButton = (idx) => {
    setRuleForm((prev) => ({
      ...prev,
      buttons: (prev.buttons || []).filter((_, i) => i !== idx),
    }));
  };

  // --- INBOX: PAUSAR BOT Y ENVIAR MANUAL ---
  const handleToggleBotForChat = async (chat) => {
    try {
      await setDoc(
        doc(db, 'instagram_chats', chat.id),
        { botPaused: !chat.botPaused },
        { merge: true }
      );
    } catch (err) {
      showToast('error', 'No se pudo actualizar el estado del bot.');
    }
  };

  const handleSendManualDm = async (e) => {
    e.preventDefault();
    if (!selectedChat || !manualText.trim() || sendingManual) return;

    setSendingManual(true);
    try {
      const res = await fetch('/api/instagram/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientId: selectedChat.userId || selectedChat.id,
          text: manualText.trim(),
          channel: selectedChat.channel || 'instagram',
          chatDocId: selectedChat.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Error enviando mensaje.');
      } else {
        setManualText('');
      }
    } catch {
      showToast('error', 'Error de red enviando el mensaje.');
    } finally {
      setSendingManual(false);
    }
  };

  // --- SIMULADOR ---
  const handleRunSimulator = (e) => {
    e.preventDefault();
    const match = matchInstagramRule(rules, {
      triggerType: simTrigger,
      text: simInput,
      mediaId: simMediaId,
      channel: simChannel,
    });

    if (!match) {
      setSimResult({ matched: false });
      return;
    }

    const publicReply = simTrigger === 'comment' ? pickPublicReply(match.rule) : '';
    setSimResult({
      matched: true,
      rule: match.rule,
      matchedKeyword: match.matchedKeyword,
      publicReply,
      buttons: sanitizeButtons(match.rule.buttons),
    });
  };

  if (!authChecked) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)', color: 'var(--text-primary)' }}>
        Verificando sesión administrativa...
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', color: 'var(--text-primary)', paddingBottom: '4rem' }}>
      {/* HEADER */}
      <header style={{
        padding: '1rem 1.5rem',
        borderBottom: '1px solid var(--glass-border)',
        background: 'var(--panel-bg)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.8rem',
        position: 'sticky',
        top: 0,
        zIndex: 40,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
          <button
            onClick={() => router.push('/admin')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--glass-border)',
              color: 'var(--text-primary)',
              padding: '0.5rem 0.85rem',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '0.88rem',
            }}
          >
            <ArrowLeft size={16} /> Panel
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #f58529, #dd2a7b, #8134af)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
            }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
              </svg>
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>ManyMPS</h1>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                Instagram y Facebook Messenger • Escuela MPS
              </span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => setActiveTab('setup')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.4rem 0.85rem',
              borderRadius: '999px',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
              border: metaStatus.connected ? '1px solid rgba(0, 222, 133, 0.4)' : '1px solid rgba(245, 158, 11, 0.45)',
              background: metaStatus.connected ? 'rgba(0, 222, 133, 0.12)' : 'rgba(245, 158, 11, 0.12)',
              color: metaStatus.connected ? '#00DE85' : '#f59e0b',
            }}
          >
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: metaStatus.connected ? '#00DE85' : '#f59e0b' }} />
            {metaStatus.connected ? 'IG Conectado' : 'IG Pendiente'}
          </button>

          <button
            onClick={() => setActiveTab('setup')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.4rem 0.85rem',
              borderRadius: '999px',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
              border: metaStatus.facebook?.connected ? '1px solid rgba(24, 119, 242, 0.45)' : '1px solid rgba(245, 158, 11, 0.45)',
              background: metaStatus.facebook?.connected ? 'rgba(24, 119, 242, 0.14)' : 'rgba(245, 158, 11, 0.12)',
              color: metaStatus.facebook?.connected ? '#60a5fa' : '#f59e0b',
            }}
          >
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: metaStatus.facebook?.connected ? '#3b82f6' : '#f59e0b' }} />
            {metaStatus.facebook?.connected ? 'FB Conectado' : 'FB Pendiente'}
          </button>
        </div>
      </header>

      <main style={{ maxWidth: '1150px', margin: '0 auto', padding: '1.5rem 1.25rem' }}>
        {/* TOAST */}
        {feedback.text && (
          <div style={{
            padding: '0.85rem 1.1rem',
            borderRadius: '10px',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            fontWeight: 600,
            fontSize: '0.9rem',
            background: feedback.type === 'error' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(0, 222, 133, 0.12)',
            border: feedback.type === 'error' ? '1px solid rgba(239, 68, 68, 0.35)' : '1px solid rgba(0, 222, 133, 0.35)',
            color: feedback.type === 'error' ? '#ef4444' : '#00DE85',
          }}>
            {feedback.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
            {feedback.text}
          </div>
        )}

        {/* TABS */}
        <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
          {[
            { id: 'rules', label: `Automatizaciones (${rules.length})`, icon: <Zap size={16} /> },
            { id: 'inbox', label: `Bandeja de Chats (${chats.length})`, icon: <MessageCircle size={16} /> },
            { id: 'setup', label: 'Conexión Meta y Simulador', icon: <Settings size={16} /> },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.7rem 1.1rem',
                  borderRadius: '10px',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                  border: active ? '1.5px solid var(--accent, #00DE85)' : '1px solid var(--glass-border)',
                  background: active ? 'rgba(0, 222, 133, 0.12)' : 'var(--panel-bg)',
                  color: active ? 'var(--accent, #00DE85)' : 'var(--text-primary)',
                }}
              >
                {tab.icon}
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* ===============================================================
            PESTAÑA 1: AUTOMATIZACIONES (REGLAS TIPO MANYCHAT)
           =============================================================== */}
        {activeTab === 'rules' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800 }}>Reglas de Respuesta Automática</h2>
                <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                  Define qué palabra clave activa un comentario público y un DM con botones hacia tu web.
                </p>
              </div>
              <button
                onClick={openCreateModal}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.75rem 1.2rem',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'var(--accent, #00DE85)',
                  color: '#000F11',
                  fontWeight: 800,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                }}
              >
                <Plus size={18} /> Nueva Automatización
              </button>
            </div>

            {loadingRules ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                Cargando automatizaciones...
              </div>
            ) : rules.length === 0 ? (
              <div style={{
                background: 'var(--panel-bg)',
                border: '1px dashed var(--glass-border)',
                borderRadius: '16px',
                padding: '3rem 1.5rem',
                textAlign: 'center',
              }}>
                <Zap size={36} color="var(--accent, #00DE85)" style={{ marginBottom: '0.75rem' }} />
                <h3 style={{ margin: '0 0 0.4rem 0' }}>Aún no tienes automatizaciones</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', maxWidth: '460px', margin: '0 auto 1.25rem auto' }}>
                  Crea tu primera regla (por ejemplo, cuando comenten <strong>MÚSICA</strong> o <strong>PIANO</strong> en un Reel) y pruébala de inmediato en el Simulador.
                </p>
                <button
                  onClick={openCreateModal}
                  style={{
                    padding: '0.75rem 1.4rem',
                    borderRadius: '10px',
                    border: 'none',
                    background: 'var(--accent, #00DE85)',
                    color: '#000F11',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  + Crear primera automatización
                </button>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.1rem' }}>
                {rules.map((rule) => {
                  const isActive = rule.active !== false;
                  const ruleChannel = rule.channel || 'instagram';
                  const channelLabel =
                    ruleChannel === 'facebook' ? 'FB' : ruleChannel === 'both' ? 'IG + FB' : 'IG';
                  const channelStyle =
                    ruleChannel === 'facebook'
                      ? { background: 'rgba(24, 119, 242, 0.16)', color: '#60a5fa' }
                      : ruleChannel === 'both'
                        ? { background: 'rgba(139, 92, 246, 0.16)', color: '#c084fc' }
                        : { background: 'rgba(221, 42, 123, 0.16)', color: '#f472b6' };
                  const triggerLabel =
                    rule.trigger === 'comment'
                      ? 'Comentario Reel/Post'
                      : rule.trigger === 'dm'
                        ? 'DM / Messenger'
                        : 'Comentario + DM';
                  const kwList = Array.isArray(rule.keywords)
                    ? rule.keywords
                    : String(rule.keywords || '').split(',').map((k) => k.trim()).filter(Boolean);
                  const validButtons = sanitizeButtons(rule.buttons);

                  return (
                    <div
                      key={rule.id}
                      style={{
                        background: 'var(--panel-bg)',
                        border: isActive ? '1px solid rgba(0, 222, 133, 0.35)' : '1px solid var(--glass-border)',
                        borderRadius: '14px',
                        padding: '1.25rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.8rem',
                        opacity: isActive ? 1 : 0.65,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.6rem' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.3rem' }}>
                            <span style={{
                              fontSize: '0.7rem',
                              fontWeight: 800,
                              padding: '0.2rem 0.5rem',
                              borderRadius: '999px',
                              ...channelStyle,
                            }}>
                              {channelLabel}
                            </span>
                            <span style={{
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              padding: '0.2rem 0.55rem',
                              borderRadius: '999px',
                              background: 'rgba(221, 42, 123, 0.14)',
                              color: '#ec4899',
                            }}>
                              {triggerLabel}
                            </span>
                            <span style={{
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              padding: '0.2rem 0.55rem',
                              borderRadius: '999px',
                              background: 'var(--bg-secondary)',
                              color: 'var(--text-secondary)',
                            }}>
                              {rule.triggersCount || 0} envíos
                            </span>
                          </div>
                          <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>{rule.name}</h3>
                        </div>

                        <button
                          onClick={() => handleToggleRule(rule)}
                          title={isActive ? 'Pausar regla' : 'Activar regla'}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.35rem 0.65rem',
                            borderRadius: '8px',
                            border: 'none',
                            cursor: 'pointer',
                            fontWeight: 700,
                            fontSize: '0.76rem',
                            background: isActive ? 'rgba(0, 222, 133, 0.16)' : 'rgba(148, 163, 184, 0.16)',
                            color: isActive ? '#00DE85' : 'var(--text-secondary)',
                          }}
                        >
                          {isActive ? <Power size={14} /> : <PowerOff size={14} />}
                          {isActive ? 'ON' : 'OFF'}
                        </button>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                        {rule.matchAny ? (
                          <span style={{ fontSize: '0.76rem', padding: '0.2rem 0.55rem', borderRadius: '6px', background: 'rgba(56, 189, 248, 0.14)', color: '#38bdf8', fontWeight: 700 }}>
                            Cualquier comentario / mensaje
                          </span>
                        ) : (
                          kwList.map((kw, idx) => (
                            <span
                              key={idx}
                              style={{
                                fontSize: '0.76rem',
                                padding: '0.2rem 0.55rem',
                                borderRadius: '6px',
                                background: 'var(--bg-secondary)',
                                border: '1px solid var(--glass-border)',
                                fontWeight: 600,
                              }}
                            >
                              {kw}
                            </span>
                          ))
                        )}
                      </div>

                      <div style={{
                        fontSize: '0.84rem',
                        color: 'var(--text-secondary)',
                        background: 'var(--bg-secondary)',
                        padding: '0.75rem',
                        borderRadius: '10px',
                        whiteSpace: 'pre-wrap',
                        lineHeight: 1.45,
                      }}>
                        {rule.dmText}
                        {validButtons.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.6rem' }}>
                            {validButtons.map((b, i) => (
                              <span
                                key={i}
                                style={{
                                  fontSize: '0.73rem',
                                  fontWeight: 700,
                                  color: 'var(--accent, #00DE85)',
                                  border: '1px solid rgba(0, 222, 133, 0.35)',
                                  padding: '0.2rem 0.55rem',
                                  borderRadius: '6px',
                                }}
                              >
                                🔗 {b.title}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {rule.mediaId && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          Solo publicación ID: <code>{rule.mediaId}</code>
                        </div>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: 'auto', paddingTop: '0.3rem' }}>
                        <button
                          onClick={() => openEditModal(rule)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.45rem 0.8rem',
                            borderRadius: '8px',
                            border: '1px solid var(--glass-border)',
                            background: 'var(--bg-secondary)',
                            color: 'var(--text-primary)',
                            fontWeight: 600,
                            fontSize: '0.82rem',
                            cursor: 'pointer',
                          }}
                        >
                          <Edit2 size={14} /> Editar
                        </button>
                        <button
                          onClick={() => handleDeleteRule(rule)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.45rem 0.8rem',
                            borderRadius: '8px',
                            border: '1px solid rgba(239, 68, 68, 0.3)',
                            background: 'rgba(239, 68, 68, 0.08)',
                            color: '#ef4444',
                            fontWeight: 600,
                            fontSize: '0.82rem',
                            cursor: 'pointer',
                          }}
                        >
                          <Trash2 size={14} /> Eliminar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ===============================================================
            PESTAÑA 2: BANDEJA DE CHATS E HISTORIAL (INBOX)
           =============================================================== */}
        {activeTab === 'inbox' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.2rem' }}>
            {/* LISTA DE CONVERSACIONES */}
            <div style={{
              background: 'var(--panel-bg)',
              border: '1px solid var(--glass-border)',
              borderRadius: '14px',
              padding: '1rem',
              maxHeight: '560px',
              overflowY: 'auto',
            }}>
              <h3 style={{ margin: '0 0 0.8rem 0', fontSize: '1rem', fontWeight: 800 }}>
                Conversaciones Recientes
              </h3>
              {chats.length === 0 ? (
                <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  Todavía no han llegado mensajes ni comentarios reales desde Instagram. Apenas conectes el webhook de Meta, aparecerán aquí en tiempo real.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {chats.map((chat) => {
                    const isSel = selectedChat?.id === chat.id;
                    return (
                      <div
                        key={chat.id}
                        onClick={() => setSelectedChat(chat)}
                        style={{
                          padding: '0.8rem',
                          borderRadius: '10px',
                          cursor: 'pointer',
                          border: isSel ? '1.5px solid var(--accent, #00DE85)' : '1px solid var(--glass-border)',
                          background: isSel ? 'rgba(0, 222, 133, 0.1)' : 'var(--bg-secondary)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem', gap: '0.4rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                            <span style={{
                              fontSize: '0.65rem',
                              fontWeight: 800,
                              padding: '0.12rem 0.4rem',
                              borderRadius: '6px',
                              background: chat.channel === 'facebook' ? 'rgba(24, 119, 242, 0.18)' : 'rgba(221, 42, 123, 0.16)',
                              color: chat.channel === 'facebook' ? '#60a5fa' : '#f472b6',
                              flexShrink: 0,
                            }}>
                              {chat.channel === 'facebook' ? 'FB' : 'IG'}
                            </span>
                            <strong style={{ fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {chat.channel === 'facebook' ? (chat.username || chat.userId || chat.id) : `@${chat.username || chat.userId || chat.id}`}
                            </strong>
                          </div>
                          <span style={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            padding: '0.15rem 0.45rem',
                            borderRadius: '999px',
                            background: chat.botPaused ? 'rgba(245, 158, 11, 0.15)' : 'rgba(0, 222, 133, 0.15)',
                            color: chat.botPaused ? '#f59e0b' : '#00DE85',
                            flexShrink: 0,
                          }}>
                            {chat.botPaused ? 'Manual' : 'Bot ON'}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {chat.lastMessage || 'Sin mensajes'}
                        </div>
                        {chat.lastRuleName && (
                          <div style={{ fontSize: '0.72rem', color: '#ec4899', marginTop: '0.25rem', fontWeight: 600 }}>
                            ⚡ {chat.lastRuleName}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {logs.length > 0 && (
                <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--glass-border)', paddingTop: '1rem' }}>
                  <h4 style={{ margin: '0 0 0.6rem 0', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    Últimos Disparos Automáticos
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {logs.slice(0, 8).map((log) => (
                      <div key={log.id} style={{ fontSize: '0.78rem', padding: '0.5rem 0.65rem', borderRadius: '8px', background: 'var(--bg-secondary)' }}>
                        <span style={{
                          fontSize: '0.65rem',
                          fontWeight: 800,
                          padding: '0.1rem 0.35rem',
                          borderRadius: '4px',
                          marginRight: '0.35rem',
                          background: log.channel === 'facebook' ? 'rgba(24, 119, 242, 0.18)' : 'rgba(221, 42, 123, 0.16)',
                          color: log.channel === 'facebook' ? '#60a5fa' : '#f472b6',
                        }}>
                          {log.channel === 'facebook' ? 'FB' : 'IG'}
                        </span>
                        <strong>{log.channel === 'facebook' ? log.username : `@${log.username}`}</strong> → {log.ruleName} ({log.dmSent ? 'DM enviado' : 'Pendiente token'})
                        {log.error && <div style={{ color: '#ef4444', marginTop: '0.2rem' }}>{log.error}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* VENTANA DE CHAT SELECCIONADO */}
            <div style={{
              background: 'var(--panel-bg)',
              border: '1px solid var(--glass-border)',
              borderRadius: '14px',
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              minHeight: '480px',
              maxHeight: '560px',
            }}>
              {!selectedChat ? (
                <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--text-secondary)', padding: '2rem' }}>
                  <MessageCircle size={32} style={{ opacity: 0.4, marginBottom: '0.5rem' }} />
                  <div>Selecciona una conversación para ver el historial y responder manualmente.</div>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.75rem', marginBottom: '0.75rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <span style={{
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          padding: '0.15rem 0.45rem',
                          borderRadius: '6px',
                          background: selectedChat.channel === 'facebook' ? 'rgba(24, 119, 242, 0.18)' : 'rgba(221, 42, 123, 0.16)',
                          color: selectedChat.channel === 'facebook' ? '#60a5fa' : '#f472b6',
                        }}>
                          {selectedChat.channel === 'facebook' ? 'Facebook Messenger' : 'Instagram'}
                        </span>
                        <strong style={{ fontSize: '0.98rem' }}>
                          {selectedChat.channel === 'facebook'
                            ? (selectedChat.username || selectedChat.userId)
                            : `@${selectedChat.username || selectedChat.userId}`}
                        </strong>
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                        ID: {selectedChat.userId || selectedChat.id}
                      </div>
                    </div>
                    <button
                      onClick={() => handleToggleBotForChat(selectedChat)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        padding: '0.45rem 0.85rem',
                        borderRadius: '8px',
                        border: 'none',
                        cursor: 'pointer',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        background: selectedChat.botPaused ? 'rgba(0, 222, 133, 0.16)' : 'rgba(245, 158, 11, 0.16)',
                        color: selectedChat.botPaused ? '#00DE85' : '#f59e0b',
                      }}
                    >
                      {selectedChat.botPaused ? <Power size={14} /> : <PowerOff size={14} />}
                      {selectedChat.botPaused ? 'Reactivar Bot' : 'Pausar Bot'}
                    </button>
                  </div>

                  <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.6rem', paddingRight: '0.25rem' }}>
                    {chatMessages.map((msg) => {
                      const isUser = msg.sender === 'user';
                      const isFb = (msg.channel || selectedChat.channel) === 'facebook';
                      return (
                        <div
                          key={msg.id}
                          style={{
                            alignSelf: isUser ? 'flex-start' : 'flex-end',
                            maxWidth: '85%',
                            padding: '0.7rem 0.9rem',
                            borderRadius: '12px',
                            fontSize: '0.86rem',
                            lineHeight: 1.45,
                            whiteSpace: 'pre-wrap',
                            background: isUser ? 'var(--bg-secondary)' : 'rgba(0, 222, 133, 0.16)',
                            border: isUser ? '1px solid var(--glass-border)' : '1px solid rgba(0, 222, 133, 0.35)',
                          }}
                        >
                          <div style={{ fontSize: '0.7rem', fontWeight: 700, opacity: 0.7, marginBottom: '0.2rem' }}>
                            {isUser ? (isFb ? 'Usuario FB' : 'Usuario IG') : msg.sender === 'bot' ? '🤖 Bot Automático' : '👤 Admin Manual'}
                          </div>
                          {msg.text}
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>

                  <form onSubmit={handleSendManualDm} style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem', borderTop: '1px solid var(--glass-border)', paddingTop: '0.75rem' }}>
                    <input
                      type="text"
                      placeholder="Escribe una respuesta manual por DM..."
                      value={manualText}
                      onChange={(e) => setManualText(e.target.value)}
                      style={{
                        flex: 1,
                        padding: '0.7rem 0.9rem',
                        borderRadius: '10px',
                        border: '1px solid var(--glass-border)',
                        background: 'var(--bg-secondary)',
                        color: 'var(--text-primary)',
                        fontSize: '0.9rem',
                      }}
                    />
                    <button
                      type="submit"
                      disabled={sendingManual || !manualText.trim()}
                      style={{
                        padding: '0.7rem 1rem',
                        borderRadius: '10px',
                        border: 'none',
                        background: 'var(--accent, #00DE85)',
                        color: '#000F11',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                      }}
                    >
                      <Send size={16} /> Enviar
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        )}

        {/* ===============================================================
            PESTAÑA 3: CONEXIÓN META Y SIMULADOR
           =============================================================== */}
        {activeTab === 'setup' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
            {/* CONEXIÓN CON META */}
            <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--glass-border)', borderRadius: '16px', padding: '1.4rem' }}>
              <h2 style={{ margin: '0 0 0.4rem 0', fontSize: '1.15rem', fontWeight: 800 }}>
                Estado de Conexión con Meta
              </h2>
              <p style={{ margin: '0 0 1.1rem 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Variables configuradas en Vercel → Settings → Environment Variables:
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.65rem 0.85rem', borderRadius: '10px', background: 'var(--bg-secondary)', fontSize: '0.85rem' }}>
                  <code>INSTAGRAM_ACCESS_TOKEN</code>
                  <span style={{ fontWeight: 700, color: metaStatus.hasAccessToken ? '#00DE85' : '#f59e0b' }}>
                    {metaStatus.hasAccessToken ? '✓ Configurado' : 'Pendiente'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.65rem 0.85rem', borderRadius: '10px', background: 'var(--bg-secondary)', fontSize: '0.85rem' }}>
                  <code>INSTAGRAM_USER_ID</code>
                  <span style={{ fontWeight: 700, color: metaStatus.hasUserId ? '#00DE85' : '#f59e0b' }}>
                    {metaStatus.hasUserId ? `✓ ${metaStatus.userIdPreview}` : 'Pendiente'}
                  </span>
                </div>
              </div>

              {/* DATOS PARA PEGAR EN META */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', marginBottom: '1.25rem' }}>
                <div style={{ padding: '0.8rem', borderRadius: '10px', background: 'var(--bg-secondary)', border: '1px solid var(--glass-border)' }}>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '0.3rem', fontWeight: 700 }}>
                    URL de Devolución de Llamada (Webhook)
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <code style={{ fontSize: '0.8rem', wordBreak: 'break-all' }}>{metaStatus.webhookUrl}</code>
                    <button
                      type="button"
                      onClick={() => handleCopy(metaStatus.webhookUrl, 'url')}
                      style={{ padding: '0.35rem 0.65rem', borderRadius: '6px', border: '1px solid var(--glass-border)', background: 'var(--panel-bg)', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem', fontWeight: 700, flexShrink: 0 }}
                    >
                      {copiedField === 'url' ? <Check size={13} color="#00DE85" /> : <Copy size={13} />}
                      {copiedField === 'url' ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                </div>

                <div style={{ padding: '0.8rem', borderRadius: '10px', background: 'var(--bg-secondary)', border: '1px solid var(--glass-border)' }}>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '0.3rem', fontWeight: 700 }}>
                    Token de Verificación (Verify Token)
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <code style={{ fontSize: '0.85rem', fontWeight: 700 }}>{metaStatus.verifyToken}</code>
                    <button
                      type="button"
                      onClick={() => handleCopy(metaStatus.verifyToken, 'token')}
                      style={{ padding: '0.35rem 0.65rem', borderRadius: '6px', border: '1px solid var(--glass-border)', background: 'var(--panel-bg)', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem', fontWeight: 700, flexShrink: 0 }}
                    >
                      {copiedField === 'token' ? <Check size={13} color="#00DE85" /> : <Copy size={13} />}
                      {copiedField === 'token' ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                </div>
              </div>

              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                <strong style={{ color: 'var(--text-primary)' }}>Pasos en Meta for Developers (Instagram):</strong>
                <ol style={{ paddingLeft: '1.1rem', margin: '0.4rem 0 0 0' }}>
                  <li>Abre tu App en <strong>developers.facebook.com</strong> → <em>Instagram API with Instagram Login</em>.</li>
                  <li>Genera el token de la cuenta profesional de Escuela MPS y guarda <code>INSTAGRAM_ACCESS_TOKEN</code> e <code>INSTAGRAM_USER_ID</code> en Vercel (luego haz Redeploy).</li>
                  <li>En <strong>Configurar Webhooks</strong>, pega la URL y el Verify Token de arriba y pulsa <em>Verificar y guardar</em>.</li>
                  <li>Suscríbete a los campos <code>comments</code>, <code>messages</code> y <code>messaging_postbacks</code>.</li>
                </ol>
              </div>

              {/* FACEBOOK PAGE / MESSENGER */}
              <div style={{ marginTop: '1.5rem', paddingTop: '1.3rem', borderTop: '1px solid var(--glass-border)' }}>
                <h3 style={{ margin: '0 0 0.4rem 0', fontSize: '1.05rem', fontWeight: 800, color: '#60a5fa' }}>
                  Conexión Facebook Page y Messenger
                </h3>
                <p style={{ margin: '0 0 0.9rem 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Variables de Facebook en Vercel → Settings → Environment Variables:
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.8rem', borderRadius: '10px', background: 'var(--bg-secondary)', fontSize: '0.83rem' }}>
                    <code>FACEBOOK_PAGE_ACCESS_TOKEN</code>
                    <span style={{ fontWeight: 700, color: metaStatus.facebook?.hasAccessToken ? '#00DE85' : '#f59e0b' }}>
                      {metaStatus.facebook?.hasAccessToken ? '✓ Configurado' : 'Pendiente'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.8rem', borderRadius: '10px', background: 'var(--bg-secondary)', fontSize: '0.83rem' }}>
                    <code>FACEBOOK_PAGE_ID</code>
                    <span style={{ fontWeight: 700, color: metaStatus.facebook?.hasPageId ? '#00DE85' : '#f59e0b' }}>
                      {metaStatus.facebook?.hasPageId ? `✓ ${metaStatus.facebook.pageIdPreview}` : 'Pendiente'}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', marginBottom: '1rem' }}>
                  <div style={{ padding: '0.75rem', borderRadius: '10px', background: 'var(--bg-secondary)', border: '1px solid var(--glass-border)' }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '0.3rem', fontWeight: 700 }}>
                      Webhook Facebook Page
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                      <code style={{ fontSize: '0.78rem', wordBreak: 'break-all' }}>
                        {metaStatus.facebook?.webhookUrl || 'https://www.escuelamps.com/api/facebook/webhook'}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopy(metaStatus.facebook?.webhookUrl || 'https://www.escuelamps.com/api/facebook/webhook', 'fb_url')}
                        style={{ padding: '0.35rem 0.65rem', borderRadius: '6px', border: '1px solid var(--glass-border)', background: 'var(--panel-bg)', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem', fontWeight: 700, flexShrink: 0 }}
                      >
                        {copiedField === 'fb_url' ? <Check size={13} color="#00DE85" /> : <Copy size={13} />}
                        {copiedField === 'fb_url' ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>
                  </div>

                  <div style={{ padding: '0.75rem', borderRadius: '10px', background: 'var(--bg-secondary)', border: '1px solid var(--glass-border)' }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '0.3rem', fontWeight: 700 }}>
                      Token de Verificación Facebook
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                      <code style={{ fontSize: '0.84rem', fontWeight: 700 }}>
                        {metaStatus.facebook?.verifyToken || 'escuelamps_fb_2026'}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopy(metaStatus.facebook?.verifyToken || 'escuelamps_fb_2026', 'fb_token')}
                        style={{ padding: '0.35rem 0.65rem', borderRadius: '6px', border: '1px solid var(--glass-border)', background: 'var(--panel-bg)', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem', fontWeight: 700, flexShrink: 0 }}
                      >
                        {copiedField === 'fb_token' ? <Check size={13} color="#00DE85" /> : <Copy size={13} />}
                        {copiedField === 'fb_token' ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  <strong style={{ color: 'var(--text-primary)' }}>Pasos en Meta for Developers (Facebook):</strong>
                  <ol style={{ paddingLeft: '1.1rem', margin: '0.35rem 0 0 0' }}>
                    <li>En tu misma app <strong>mps-asistente</strong> → <em>Casos de uso → Agregar casos de uso</em> → agrega <strong>Messenger</strong>.</li>
                    <li>Conecta la Página de Facebook de Escuela MPS, genera el <em>Page Access Token</em> y guarda <code>FACEBOOK_PAGE_ACCESS_TOKEN</code> y <code>FACEBOOK_PAGE_ID</code> en Vercel (+ Redeploy).</li>
                    <li>En Webhooks (objeto <strong>Page</strong>), pega la URL y Verify Token de Facebook arriba.</li>
                    <li>Suscríbete a <code>feed</code> (comentarios) y <code>messages</code> / <code>messaging_postbacks</code> (Messenger).</li>
                  </ol>
                </div>
              </div>
            </div>

            {/* SIMULADOR INTERACTIVO */}
            <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--glass-border)', borderRadius: '16px', padding: '1.4rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
                <Bot size={20} color="var(--accent, #00DE85)" />
                <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>Simulador en Vivo</h2>
              </div>
              <p style={{ margin: '0 0 1rem 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Prueba tus reglas aquí para Instagram o Facebook antes de activar una campaña.
              </p>

              <form onSubmit={handleRunSimulator} style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setSimChannel('instagram')}
                    style={{
                      padding: '0.55rem',
                      borderRadius: '8px',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      border: simChannel === 'instagram' ? '1.5px solid #ec4899' : '1px solid var(--glass-border)',
                      background: simChannel === 'instagram' ? 'rgba(221, 42, 123, 0.14)' : 'var(--bg-secondary)',
                      color: simChannel === 'instagram' ? '#f472b6' : 'var(--text-primary)',
                    }}
                  >
                    Instagram
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimChannel('facebook')}
                    style={{
                      padding: '0.55rem',
                      borderRadius: '8px',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      border: simChannel === 'facebook' ? '1.5px solid #3b82f6' : '1px solid var(--glass-border)',
                      background: simChannel === 'facebook' ? 'rgba(24, 119, 242, 0.14)' : 'var(--bg-secondary)',
                      color: simChannel === 'facebook' ? '#60a5fa' : 'var(--text-primary)',
                    }}
                  >
                    Facebook
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setSimTrigger('comment')}
                    style={{
                      padding: '0.6rem',
                      borderRadius: '8px',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      border: simTrigger === 'comment' ? '1.5px solid var(--accent, #00DE85)' : '1px solid var(--glass-border)',
                      background: simTrigger === 'comment' ? 'rgba(0, 222, 133, 0.12)' : 'var(--bg-secondary)',
                      color: simTrigger === 'comment' ? 'var(--accent, #00DE85)' : 'var(--text-primary)',
                    }}
                  >
                    Comentario Reel/Post
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimTrigger('dm')}
                    style={{
                      padding: '0.6rem',
                      borderRadius: '8px',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      border: simTrigger === 'dm' ? '1.5px solid var(--accent, #00DE85)' : '1px solid var(--glass-border)',
                      background: simTrigger === 'dm' ? 'rgba(0, 222, 133, 0.12)' : 'var(--bg-secondary)',
                      color: simTrigger === 'dm' ? 'var(--accent, #00DE85)' : 'var(--text-primary)',
                    }}
                  >
                    DM / Historia
                  </button>
                </div>

                {simTrigger === 'comment' && (
                  <input
                    type="text"
                    placeholder="ID de publicación (opcional)"
                    value={simMediaId}
                    onChange={(e) => setSimMediaId(e.target.value)}
                    style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.85rem' }}
                  />
                )}

                <input
                  type="text"
                  placeholder="Escribe un comentario o DM de prueba..."
                  value={simInput}
                  onChange={(e) => setSimInput(e.target.value)}
                  style={{ padding: '0.75rem 0.9rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.9rem' }}
                />

                <button
                  type="submit"
                  style={{
                    padding: '0.75rem',
                    borderRadius: '10px',
                    border: 'none',
                    background: 'var(--accent, #00DE85)',
                    color: '#000F11',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
                  }}
                >
                  <Play size={16} /> Probar Reglas
                </button>
              </form>

              {simResult && (
                <div style={{ marginTop: '1.1rem', padding: '1rem', borderRadius: '12px', background: 'var(--bg-secondary)', border: '1px solid var(--glass-border)' }}>
                  {!simResult.matched ? (
                    <div style={{ color: '#f59e0b', fontSize: '0.88rem', fontWeight: 600 }}>
                      No coincidió ninguna regla activa. El mensaje quedaría en la bandeja para respuesta humana.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      <div style={{ fontSize: '0.8rem', color: '#00DE85', fontWeight: 700 }}>
                        ✓ Coincidió regla: &ldquo;{simResult.rule.name}&rdquo; (palabra: {simResult.matchedKeyword})
                      </div>

                      {simResult.publicReply && (
                        <div style={{ padding: '0.65rem 0.8rem', borderRadius: '8px', background: 'var(--panel-bg)', border: '1px solid var(--glass-border)', fontSize: '0.84rem' }}>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, marginBottom: '0.2rem' }}>
                            Respuesta pública al comentario:
                          </div>
                          {simResult.publicReply}
                        </div>
                      )}

                      <div style={{ padding: '0.85rem', borderRadius: '12px', background: 'var(--panel-bg)', border: '1px solid rgba(0, 222, 133, 0.35)' }}>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, marginBottom: '0.35rem' }}>
                          Vista previa del DM enviado:
                        </div>
                        <div style={{ fontSize: '0.88rem', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                          {simResult.rule.dmText}
                        </div>
                        {simResult.buttons?.length > 0 && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.75rem' }}>
                            {simResult.buttons.map((btn, idx) => (
                              <a
                                key={idx}
                                href={btn.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '0.4rem',
                                  padding: '0.55rem',
                                  borderRadius: '8px',
                                  background: 'rgba(0, 222, 133, 0.14)',
                                  border: '1px solid rgba(0, 222, 133, 0.4)',
                                  color: 'var(--accent, #00DE85)',
                                  textDecoration: 'none',
                                  fontWeight: 700,
                                  fontSize: '0.84rem',
                                }}
                              >
                                {btn.title} <ExternalLink size={13} />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* MODAL CREAR / EDITAR AUTOMATIZACIÓN */}
      {isModalOpen && (
        <div
          onClick={() => setIsModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(6px)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--panel-bg)',
              border: '1px solid var(--glass-border)',
              borderRadius: '18px',
              padding: '1.5rem',
              maxWidth: '580px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.1rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>
                {editingRuleId ? 'Editar Automatización' : 'Nueva Automatización'}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveRule} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                  Nombre de la regla *
                </label>
                <input
                  type="text"
                  placeholder="Ej. Reel Clases de Piano — Palabra PIANO"
                  value={ruleForm.name}
                  onChange={(e) => setRuleForm((p) => ({ ...p, name: e.target.value }))}
                  style={{ width: '100%', padding: '0.7rem 0.85rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                    Canal
                  </label>
                  <select
                    value={ruleForm.channel || 'instagram'}
                    onChange={(e) => setRuleForm((p) => ({ ...p, channel: e.target.value }))}
                    style={{ width: '100%', padding: '0.7rem 0.85rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                  >
                    <option value="both">Instagram + Facebook</option>
                    <option value="instagram">Solo Instagram</option>
                    <option value="facebook">Solo Facebook</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                    Cuándo se activa
                  </label>
                  <select
                    value={ruleForm.trigger}
                    onChange={(e) => setRuleForm((p) => ({ ...p, trigger: e.target.value }))}
                    style={{ width: '100%', padding: '0.7rem 0.85rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                  >
                    <option value="comment">Comentario en Reel / Post</option>
                    <option value="dm">DM / Messenger / Historia</option>
                    <option value="both">Ambos (Comentario y DM)</option>
                  </select>
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={ruleForm.matchAny}
                  onChange={(e) => setRuleForm((p) => ({ ...p, matchAny: e.target.checked }))}
                  style={{ accentColor: '#00DE85', width: '16px', height: '16px' }}
                />
                Responder a cualquier comentario o mensaje (sin exigir palabra clave)
              </label>

              {!ruleForm.matchAny && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                    Palabras clave (separadas por coma) *
                  </label>
                  <input
                    type="text"
                    placeholder="piano, musica, info, precio, clases"
                    value={ruleForm.keywords}
                    onChange={(e) => setRuleForm((p) => ({ ...p, keywords: e.target.value }))}
                    style={{ width: '100%', padding: '0.7rem 0.85rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                  />
                </div>
              )}

              {ruleForm.trigger !== 'dm' && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                      ID de Post/Reel específico (opcional — dejar vacío para TODOS)
                    </label>
                    <input
                      type="text"
                      placeholder="Vacío = aplica a todas las publicaciones"
                      value={ruleForm.mediaId}
                      onChange={(e) => setRuleForm((p) => ({ ...p, mediaId: e.target.value }))}
                      style={{ width: '100%', padding: '0.7rem 0.85rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', cursor: 'pointer', marginBottom: '0.4rem' }}>
                      <input
                        type="checkbox"
                        checked={ruleForm.sendPublicReply}
                        onChange={(e) => setRuleForm((p) => ({ ...p, sendPublicReply: e.target.checked }))}
                        style={{ accentColor: '#00DE85', width: '16px', height: '16px' }}
                      />
                      Responder públicamente el comentario (rotación anti-spam, 1 frase por línea)
                    </label>
                    {ruleForm.sendPublicReply && (
                      <textarea
                        rows={3}
                        value={ruleForm.publicReplies}
                        onChange={(e) => setRuleForm((p) => ({ ...p, publicReplies: e.target.value }))}
                        style={{ width: '100%', padding: '0.7rem 0.85rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.86rem' }}
                      />
                    )}
                  </div>
                </>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                  Mensaje Privado (DM) *
                </label>
                <textarea
                  rows={4}
                  value={ruleForm.dmText}
                  onChange={(e) => setRuleForm((p) => ({ ...p, dmText: e.target.value }))}
                  style={{ width: '100%', padding: '0.7rem 0.85rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.88rem' }}
                />
              </div>

              {/* BOTONES CON ENLACE (MÁX 3 SEGÚN META) */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <label style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                    Botones con enlace (máx. 3)
                  </label>
                  <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                    {QUICK_LINKS.map((ql) => (
                      <button
                        key={ql.label}
                        type="button"
                        disabled={(ruleForm.buttons || []).length >= 3}
                        onClick={() => handleAddButton(ql)}
                        style={{
                          fontSize: '0.72rem',
                          padding: '0.2rem 0.5rem',
                          borderRadius: '6px',
                          border: '1px solid var(--glass-border)',
                          background: 'var(--bg-secondary)',
                          color: 'var(--accent, #00DE85)',
                          cursor: 'pointer',
                          fontWeight: 700,
                        }}
                      >
                        + {ql.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {(ruleForm.buttons || []).map((btn, idx) => (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr auto', gap: '0.4rem', alignItems: 'center' }}>
                      <input
                        type="text"
                        maxLength={20}
                        placeholder="Texto (máx 20)"
                        value={btn.title}
                        onChange={(e) => handleUpdateButton(idx, 'title', e.target.value)}
                        style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.82rem' }}
                      />
                      <input
                        type="url"
                        placeholder="https://www.escuelamps.com/..."
                        value={btn.url}
                        onChange={(e) => handleUpdateButton(idx, 'url', e.target.value)}
                        style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.82rem' }}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveButton(idx)}
                        style={{ padding: '0.5rem', borderRadius: '8px', border: 'none', background: 'rgba(239, 68, 68, 0.12)', color: '#ef4444', cursor: 'pointer' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                  {(ruleForm.buttons || []).length < 3 && (
                    <button
                      type="button"
                      onClick={() => handleAddButton()}
                      style={{
                        padding: '0.5rem',
                        borderRadius: '8px',
                        border: '1px dashed var(--glass-border)',
                        background: 'transparent',
                        color: 'var(--text-secondary)',
                        cursor: 'pointer',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                      }}
                    >
                      + Agregar botón personalizado
                    </button>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  style={{ padding: '0.7rem 1.1rem', borderRadius: '10px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontWeight: 600, cursor: 'pointer' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingRule}
                  style={{ padding: '0.7rem 1.3rem', borderRadius: '10px', border: 'none', background: 'var(--accent, #00DE85)', color: '#000F11', fontWeight: 800, cursor: 'pointer' }}
                >
                  {savingRule ? 'Guardando...' : editingRuleId ? 'Guardar Cambios' : 'Crear Automatización'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
