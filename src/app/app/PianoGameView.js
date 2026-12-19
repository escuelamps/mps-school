'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  Music,
  Play,
  Trophy,
  Flame,
  RotateCcw,
  Copy,
  Check,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { db } from '@/lib/firebase';
import {
  doc,
  setDoc,
  increment,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { SONGS_CATALOG, playPianoNote, unlockAudio } from './songsCatalog';

const GREEN = '#00DE85';
const LANE_COLORS = ['#00DE85', '#3B82F6', '#A855F7', '#F59E0B'];
const LANE_KEYS = ['d', 'f', 'j', 'k'];
const FALL_DURATION_MS = 2000;
const TARGET_Y_FRACTION = 0.85;

function getThemeColors(isDarkMode) {
  return isDarkMode
    ? {
        bg: '#000F11',
        surface: '#061D1F',
        surfaceAlt: '#0B282A',
        border: 'rgba(255,255,255,0.1)',
        text: '#F1F7F6',
        subtext: '#94A3B8',
      }
    : {
        bg: '#F4F7F6',
        surface: '#FFFFFF',
        surfaceAlt: '#ECF3F1',
        border: 'rgba(0,15,17,0.1)',
        text: '#000F11',
        subtext: '#475569',
      };
}

function getDifficultyStyle(difficulty) {
  if (difficulty === 'Avanzado') {
    return { bg: 'rgba(239, 68, 68, 0.14)', color: '#EF4444' };
  }
  if (difficulty === 'Intermedio') {
    return { bg: 'rgba(245, 158, 11, 0.16)', color: '#F59E0B' };
  }
  return { bg: 'rgba(0, 222, 133, 0.14)', color: '#00B86B' };
}

export function SongSelectView({ isDarkMode, onSelectSong, onBack }) {
  const colors = getThemeColors(isDarkMode);

  return (
    <div style={{ minHeight: '100dvh', background: colors.bg, color: colors.text, paddingBottom: '2.5rem' }}>
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          padding: '0.9rem 1rem',
          background: colors.surface,
          borderBottom: `1px solid ${colors.border}`,
        }}
      >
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
          <h1 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: colors.text }}>
            MPS: Master Piano Series
          </h1>
          <p style={{ margin: 0, fontSize: '0.78rem', color: colors.subtext }}>
            Elige una obra clásica para tocar y ganar XP
          </p>
        </div>
      </header>

      <div style={{ padding: '1rem', maxWidth: '640px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        <div
          style={{
            background: 'linear-gradient(135deg, #003824 0%, #001B1E 100%)',
            border: '1px solid rgba(0, 222, 133, 0.35)',
            borderRadius: '18px',
            padding: '1rem 1.15rem',
            color: '#F1F7F6',
            display: 'flex',
            alignItems: 'center',
            gap: '0.9rem',
          }}
        >
          <div
            style={{
              width: '46px',
              height: '46px',
              borderRadius: '14px',
              background: 'rgba(0, 222, 133, 0.18)',
              color: GREEN,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Trophy size={24} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '0.96rem', marginBottom: '0.2rem' }}>
              Desafío de Ritmo &amp; Descuento MPS
            </div>
            <div style={{ fontSize: '0.82rem', color: '#CBD5E1', lineHeight: 1.4 }}>
              Completa cualquier canción para sumar XP a tu perfil y desbloquear un bono de{' '}
              <strong style={{ color: GREEN }}>$30.000 COP</strong>.
            </div>
          </div>
        </div>

        {SONGS_CATALOG.map((song) => {
          const diffStyle = getDifficultyStyle(song.difficulty);
          return (
            <button
              key={song.id}
              type="button"
              onClick={() => {
                unlockAudio();
                onSelectSong(song);
              }}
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
                gap: '0.85rem',
                boxShadow: isDarkMode ? 'none' : '0 4px 12px rgba(0,0,0,0.04)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', minWidth: 0 }}>
                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '14px',
                    background: 'rgba(0, 222, 133, 0.14)',
                    color: GREEN,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Music size={22} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 800,
                      fontSize: '0.98rem',
                      color: colors.text,
                      marginBottom: '0.2rem',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {song.title}
                  </div>
                  <div
                    style={{
                      fontSize: '0.8rem',
                      color: colors.subtext,
                      marginBottom: '0.45rem',
                    }}
                  >
                    {song.composer}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.45rem' }}>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '0.18rem 0.55rem',
                        borderRadius: '999px',
                        background: diffStyle.bg,
                        color: diffStyle.color,
                      }}
                    >
                      {song.difficulty}
                    </span>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '0.18rem 0.55rem',
                        borderRadius: '999px',
                        background: 'rgba(245, 158, 11, 0.14)',
                        color: '#F59E0B',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                      }}
                    >
                      <Flame size={12} /> +{song.xpReward} XP
                    </span>
                    <span style={{ fontSize: '0.72rem', color: colors.subtext }}>
                      {song.bpm} BPM • {song.notes.length} notas
                    </span>
                  </div>
                </div>
              </div>

              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  background: GREEN,
                  color: '#000F11',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Play size={18} fill="#000F11" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PianoGameView({ song, user, isDarkMode, onBack }) {
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const stateRef = useRef({
    started: false,
    finished: false,
    startTime: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    notes: [],
    laneFlash: [0, 0, 0, 0],
    floatingTexts: [],
  });

  const [phase, setPhase] = useState('ready'); // 'ready' | 'playing' | 'finished'
  const [hud, setHud] = useState({ score: 0, combo: 0 });
  const [result, setResult] = useState(null);
  const [couponCode, setCouponCode] = useState(null);
  const [savingReward, setSavingReward] = useState(false);
  const [copied, setCopied] = useState(false);

  const resetGameState = useCallback(() => {
    stateRef.current = {
      started: false,
      finished: false,
      startTime: 0,
      score: 0,
      combo: 0,
      maxCombo: 0,
      notes: song.notes.map((n, idx) => ({
        id: idx,
        timeMs: n.timeMs,
        lane: n.lane,
        noteName: n.noteName,
        isHit: false,
        isMissed: false,
      })),
      laneFlash: [0, 0, 0, 0],
      floatingTexts: [],
    };
    setHud({ score: 0, combo: 0 });
    setResult(null);
    setCouponCode(null);
    setCopied(false);
    setPhase('ready');
  }, [song]);

  useEffect(() => {
    resetGameState();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [resetGameState]);

  const saveScoreAndReward = useCallback(
    async (finalScore, maxCombo, totalNotes) => {
      setSavingReward(true);
      try {
        if (typeof window !== 'undefined') {
          const prevXp = Number(window.localStorage.getItem('mps_total_xp') || '0');
          window.localStorage.setItem('mps_total_xp', String(prevXp + finalScore));
        }

        const todayISO = new Date().toISOString().split('T')[0];
        if (db && user?.uid && finalScore > 0) {
          await setDoc(
            doc(db, 'users', user.uid),
            {
              totalXP: increment(finalScore),
              weeklyXP: increment(finalScore),
              lastPlayedDate: todayISO,
            },
            { merge: true }
          );
        }

        if (db && finalScore > 0) {
          const randomNum = Math.floor(1000 + Math.random() * 9000);
          const code = `GAME-${randomNum}`;
          const expiresDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
          await setDoc(doc(db, 'cupones_descuento', code), {
            codigo: code,
            valor: 30000,
            descuentoTipo: 'COP',
            origen: 'juego_app',
            estado: 'ACTIVO',
            createdAt: serverTimestamp(),
            expiresAt: Timestamp.fromDate(expiresDate),
            usosPermitidos: 1,
            usosActuales: 0,
            userId: user?.uid || 'anon',
            userEmail: user?.email || '',
          });
          setCouponCode(code);
        }
      } catch (err) {
        console.error('Error guardando puntaje/cupón:', err);
      } finally {
        setSavingReward(false);
      }

      setResult({
        score: finalScore,
        maxCombo,
        totalNotes,
        accuracy: totalNotes > 0 ? Math.round((finalScore / totalNotes) * 100) : 0,
      });
    },
    [user]
  );

  const handleLaneTap = useCallback((lane) => {
    const st = stateRef.current;
    if (!st.started || st.finished) return;
    if (lane < 0 || lane > 3) return;

    const now = performance.now();
    const elapsed = now - st.startTime;
    st.laneFlash[lane] = now;

    // Buscar nota más temprana en este carril dentro de la ventana de acierto (0.65..1.04)
    let hitNote = null;
    for (let i = 0; i < st.notes.length; i++) {
      const note = st.notes[i];
      if (note.lane !== lane || note.isHit || note.isMissed) continue;
      const yFraction = TARGET_Y_FRACTION - (note.timeMs - elapsed) / FALL_DURATION_MS;
      if (yFraction >= 0.65 && yFraction <= 1.04) {
        hitNote = note;
        break;
      }
    }

    if (hitNote) {
      hitNote.isHit = true;
      st.score += 1;
      st.combo += 1;
      if (st.combo > st.maxCombo) st.maxCombo = st.combo;
      playPianoNote(hitNote.noteName);
      st.floatingTexts.push({
        lane,
        text: `${hitNote.noteName} +1`,
        createdAt: now,
        color: LANE_COLORS[lane],
      });
    } else {
      st.combo = 0;
    }

    setHud({ score: st.score, combo: st.combo });
  }, []);

  // Soporte de teclado D F J K para pruebas en escritorio
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.repeat) return;
      const idx = LANE_KEYS.indexOf(e.key.toLowerCase());
      if (idx !== -1) {
        handleLaneTap(idx);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleLaneTap]);

  const startGame = () => {
    unlockAudio();
    const st = stateRef.current;
    st.started = true;
    st.finished = false;
    st.startTime = performance.now();
    setPhase('playing');
  };

  // Loop de renderizado 60/120fps en HTML5 Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const lastNoteTime = song.notes.length > 0 ? song.notes[song.notes.length - 1].timeMs : 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = parent.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const drawRoundRect = (x, y, w, h, r) => {
      const radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
    };

    const renderFrame = (now) => {
      const parent = canvas.parentElement;
      const width = parent ? parent.clientWidth : 360;
      const height = parent ? parent.clientHeight : 600;
      const laneW = width / 4;
      const targetY = height * TARGET_Y_FRACTION;
      const tileH = height * 0.16;

      // Fondo del tablero
      ctx.fillStyle = isDarkMode ? '#000F11' : '#081B1D';
      ctx.fillRect(0, 0, width, height);

      const st = stateRef.current;

      // Destello por carril al pulsar
      for (let i = 0; i < 4; i++) {
        const dt = now - st.laneFlash[i];
        if (st.laneFlash[i] > 0 && dt < 220) {
          const alpha = (1 - dt / 220) * 0.28;
          ctx.fillStyle = LANE_COLORS[i];
          ctx.globalAlpha = alpha;
          ctx.fillRect(i * laneW, 0, laneW, height);
          ctx.globalAlpha = 1;
        }
      }

      // Líneas divisorias de carriles
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(i * laneW, 0);
        ctx.lineTo(i * laneW, height);
        ctx.stroke();
      }

      // Zona objetivo inferior (banda de acierto)
      ctx.fillStyle = 'rgba(0, 222, 133, 0.07)';
      ctx.fillRect(0, targetY - tileH * 0.55, width, tileH * 0.9);

      // Línea objetivo al 85%
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, targetY);
      ctx.lineTo(width, targetY);
      ctx.stroke();

      // Etiquetas inferiores de carriles
      for (let i = 0; i < 4; i++) {
        const pad = 6;
        const keyY = targetY + 10;
        const keyH = Math.max(36, height - keyY - 12);
        drawRoundRect(i * laneW + pad, keyY, laneW - pad * 2, keyH, 12);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fill();
        ctx.strokeStyle = `${LANE_COLORS[i]}66`;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = LANE_COLORS[i];
        ctx.font = '700 12px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`TECLA ${i + 1}`, i * laneW + laneW / 2, keyY + keyH / 2);
      }

      if (st.started && !st.finished) {
        const elapsed = now - st.startTime;
        let missedAny = false;

        for (let i = 0; i < st.notes.length; i++) {
          const note = st.notes[i];
          if (note.isHit) continue;

          const yFraction = TARGET_Y_FRACTION - (note.timeMs - elapsed) / FALL_DURATION_MS;

          if (yFraction > 1.05 && !note.isMissed) {
            note.isMissed = true;
            st.combo = 0;
            missedAny = true;
          }

          if (yFraction < -0.25 || yFraction > 1.25) continue;

          const x = note.lane * laneW + 7;
          const w = laneW - 14;
          const y = yFraction * height - tileH;

          drawRoundRect(x, y, w, tileH, 12);
          ctx.fillStyle = note.isMissed ? 'rgba(239, 68, 68, 0.72)' : LANE_COLORS[note.lane];
          ctx.fill();

          // Brillo superior de la ficha
          drawRoundRect(x + 3, y + 3, w - 6, Math.min(18, tileH * 0.25), 8);
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fill();

          // Nombre de nota dentro de la ficha
          ctx.fillStyle = note.isMissed ? '#FFFFFF' : '#000F11';
          ctx.font = '800 14px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(note.noteName, x + w / 2, y + tileH / 2);
        }

        if (missedAny) {
          setHud({ score: st.score, combo: st.combo });
        }

        // Textos flotantes de acierto
        st.floatingTexts = st.floatingTexts.filter((ft) => now - ft.createdAt < 450);
        for (let i = 0; i < st.floatingTexts.length; i++) {
          const ft = st.floatingTexts[i];
          const progress = (now - ft.createdAt) / 450;
          ctx.globalAlpha = 1 - progress;
          ctx.fillStyle = ft.color;
          ctx.font = '800 15px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(ft.text, ft.lane * laneW + laneW / 2, targetY - 24 - progress * 34);
          ctx.globalAlpha = 1;
        }

        // Fin de canción
        if (elapsed > lastNoteTime + 1200) {
          st.finished = true;
          setPhase('finished');
          saveScoreAndReward(st.score, st.maxCombo, st.notes.length);
        }
      }

      rafRef.current = requestAnimationFrame(renderFrame);
    };

    rafRef.current = requestAnimationFrame(renderFrame);

    return () => {
      window.removeEventListener('resize', resize);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [song, isDarkMode, saveScoreAndReward]);

  const handleCanvasPointerDown = (e) => {
    if (phase !== 'playing') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const lane = Math.max(0, Math.min(3, Math.floor(relX / (rect.width / 4))));
    handleLaneTap(lane);
  };

  const handleCopyCoupon = async () => {
    if (!couponCode) return;
    try {
      await navigator.clipboard.writeText(couponCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      // Fallback silencioso
    }
  };

  return (
    <div
      style={{
        height: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        background: '#000F11',
        color: '#F1F7F6',
        overflow: 'hidden',
        userSelect: 'none',
        WebkitUserSelect: 'none',
      }}
    >
      {/* HUD Superior */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.6rem',
          padding: '0.75rem 0.9rem',
          background: '#061D1F',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
          <button
            type="button"
            onClick={onBack}
            aria-label="Salir del juego"
            style={{
              background: 'rgba(255,255,255,0.08)',
              border: 'none',
              color: '#F1F7F6',
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <ArrowLeft size={20} />
          </button>
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontWeight: 800,
                fontSize: '0.92rem',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {song.title}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#94A3B8' }}>
              {song.difficulty} • {song.bpm} BPM
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
          <div
            style={{
              background: 'rgba(0, 222, 133, 0.14)',
              border: '1px solid rgba(0, 222, 133, 0.35)',
              color: GREEN,
              padding: '0.32rem 0.65rem',
              borderRadius: '10px',
              fontSize: '0.82rem',
              fontWeight: 800,
            }}
          >
            {hud.score} pts
          </div>
          {hud.combo > 1 && (
            <div
              style={{
                background: 'rgba(245, 158, 11, 0.18)',
                border: '1px solid rgba(245, 158, 11, 0.45)',
                color: '#F59E0B',
                padding: '0.32rem 0.6rem',
                borderRadius: '10px',
                fontSize: '0.8rem',
                fontWeight: 800,
              }}
            >
              x{hud.combo}
            </div>
          )}
        </div>
      </header>

      {/* Área de Juego Canvas */}
      <div style={{ position: 'relative', flex: 1, width: '100%', maxWidth: '560px', margin: '0 auto', overflow: 'hidden' }}>
        <canvas
          ref={canvasRef}
          onPointerDown={handleCanvasPointerDown}
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            touchAction: 'none',
            cursor: phase === 'playing' ? 'pointer' : 'default',
          }}
        />

        {/* Overlay Inicial (desbloquea Web Audio en iOS Safari con el primer toque) */}
        {phase === 'ready' && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(0, 15, 17, 0.86)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1.5rem',
              zIndex: 20,
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: '340px',
                background: '#061D1F',
                border: '1px solid rgba(0, 222, 133, 0.35)',
                borderRadius: '22px',
                padding: '1.6rem 1.4rem',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '16px',
                  background: 'rgba(0, 222, 133, 0.15)',
                  color: GREEN,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 0.9rem',
                }}
              >
                <Volume2 size={28} />
              </div>
              <h2 style={{ margin: '0 0 0.35rem', fontSize: '1.2rem', fontWeight: 800 }}>
                {song.title}
              </h2>
              <p style={{ margin: '0 0 1.25rem', fontSize: '0.86rem', color: '#94A3B8', lineHeight: 1.45 }}>
                Toca cada carril justo cuando la nota llegue a la línea verde. Sube el volumen de tu celular.
              </p>
              <button
                type="button"
                onClick={startGame}
                style={{
                  width: '100%',
                  background: GREEN,
                  color: '#000F11',
                  border: 'none',
                  borderRadius: '14px',
                  padding: '0.95rem 1.2rem',
                  fontSize: '1rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                }}
              >
                <Play size={19} fill="#000F11" /> Tocar Ahora
              </button>
            </div>
          </div>
        )}

        {/* Overlay de Resultados y Bono */}
        {phase === 'finished' && result && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(0, 15, 17, 0.92)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1.25rem',
              zIndex: 30,
              overflowY: 'auto',
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: '370px',
                background: '#061D1F',
                border: '1px solid rgba(0, 222, 133, 0.4)',
                borderRadius: '22px',
                padding: '1.5rem 1.35rem',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  width: '60px',
                  height: '60px',
                  borderRadius: '50%',
                  background: 'rgba(0, 222, 133, 0.16)',
                  color: GREEN,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 0.85rem',
                }}
              >
                <Trophy size={30} />
              </div>

              <h2 style={{ margin: '0 0 0.25rem', fontSize: '1.3rem', fontWeight: 800 }}>
                ¡Obra Completada!
              </h2>
              <p style={{ margin: '0 0 1.15rem', fontSize: '0.84rem', color: '#94A3B8' }}>
                {song.title}
              </p>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '0.55rem',
                  marginBottom: '1.1rem',
                }}
              >
                <div style={{ background: '#0B282A', borderRadius: '14px', padding: '0.7rem 0.4rem' }}>
                  <div style={{ fontSize: '1.2rem', fontWeight: 800, color: GREEN }}>{result.score}</div>
                  <div style={{ fontSize: '0.7rem', color: '#94A3B8' }}>Puntaje / XP</div>
                </div>
                <div style={{ background: '#0B282A', borderRadius: '14px', padding: '0.7rem 0.4rem' }}>
                  <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#F59E0B' }}>x{result.maxCombo}</div>
                  <div style={{ fontSize: '0.7rem', color: '#94A3B8' }}>Combo Máx</div>
                </div>
                <div style={{ background: '#0B282A', borderRadius: '14px', padding: '0.7rem 0.4rem' }}>
                  <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#3B82F6' }}>{result.accuracy}%</div>
                  <div style={{ fontSize: '0.7rem', color: '#94A3B8' }}>Precisión</div>
                </div>
              </div>

              {savingReward && (
                <p style={{ fontSize: '0.8rem', color: '#94A3B8', marginBottom: '1rem' }}>
                  Guardando tu XP y generando tu recompensa...
                </p>
              )}

              {couponCode && (
                <div
                  style={{
                    background: 'rgba(0, 222, 133, 0.1)',
                    border: '1px dashed rgba(0, 222, 133, 0.5)',
                    borderRadius: '14px',
                    padding: '0.85rem',
                    marginBottom: '1.15rem',
                  }}
                >
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      color: GREEN,
                      marginBottom: '0.35rem',
                    }}
                  >
                    <Sparkles size={14} /> ¡Ganaste un bono de $30.000 COP!
                  </div>
                  <div style={{ fontSize: '1.18rem', fontWeight: 900, letterSpacing: '1px', marginBottom: '0.5rem' }}>
                    {couponCode}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCoupon}
                    style={{
                      background: 'rgba(255,255,255,0.1)',
                      color: '#F1F7F6',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '0.45rem 0.85rem',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                    }}
                  >
                    {copied ? <Check size={14} color={GREEN} /> : <Copy size={14} />}
                    {copied ? 'Código copiado' : 'Copiar código'}
                  </button>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <button
                  type="button"
                  onClick={resetGameState}
                  style={{
                    width: '100%',
                    background: GREEN,
                    color: '#000F11',
                    border: 'none',
                    borderRadius: '13px',
                    padding: '0.85rem',
                    fontSize: '0.94rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
                  }}
                >
                  <RotateCcw size={17} /> Volver a jugar
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  style={{
                    width: '100%',
                    background: 'rgba(255,255,255,0.08)',
                    color: '#F1F7F6',
                    border: 'none',
                    borderRadius: '13px',
                    padding: '0.8rem',
                    fontSize: '0.92rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Continuar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
