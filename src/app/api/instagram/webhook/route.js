import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  increment,
  serverTimestamp,
} from 'firebase/firestore';
import {
  matchInstagramRule,
  pickPublicReply,
  buildInstagramMessagePayload,
} from '@/lib/instagramRules';

const IG_API_VERSION = 'v21.0';
const IG_GRAPH_BASE = `https://graph.instagram.com/${IG_API_VERSION}`;

function getConfig() {
  return {
    verifyToken: String(process.env.INSTAGRAM_VERIFY_TOKEN || 'escuelamps_ig_2026').trim(),
    accessToken: String(process.env.INSTAGRAM_ACCESS_TOKEN || '').trim(),
    userId: String(process.env.INSTAGRAM_USER_ID || '').trim(),
  };
}

async function callInstagramGraph(path, payload, accessToken) {
  if (!accessToken) {
    return { ok: false, error: 'INSTAGRAM_ACCESS_TOKEN no configurado en el servidor.' };
  }
  try {
    const res = await fetch(`${IG_GRAPH_BASE}/${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
    if (!res.ok) {
      return { ok: false, status: res.status, error: json?.error?.message || text };
    }
    return { ok: true, data: json };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

async function isAlreadyProcessed(eventKey) {
  try {
    const ref = doc(db, 'instagram_processed', eventKey);
    const snap = await getDoc(ref);
    if (snap.exists()) return true;
    await setDoc(ref, { processedAt: serverTimestamp() });
    return false;
  } catch (err) {
    console.warn('Error verificando deduplicación Instagram:', err);
    return false;
  }
}

async function saveInstagramChatMessage(chatId, { username, text, sender, triggerType, ruleName, buttons }) {
  try {
    const safeId = String(chatId).replace(/[^a-zA-Z0-9_-]/g, '_');
    const chatRef = doc(db, 'instagram_chats', safeId);
    const updateData = {
      userId: String(chatId),
      lastMessage: String(text || '').slice(0, 240),
      lastMessageTime: serverTimestamp(),
      updatedAt: serverTimestamp(),
      channel: 'instagram',
    };
    if (username) updateData.username = String(username);
    if (ruleName) updateData.lastRuleName = String(ruleName);

    await setDoc(chatRef, updateData, { merge: true });

    await addDoc(collection(chatRef, 'messages'), {
      text: String(text || ''),
      sender, // 'user' | 'bot' | 'admin'
      triggerType: triggerType || 'dm',
      ruleName: ruleName || null,
      buttons: Array.isArray(buttons) && buttons.length > 0 ? buttons : null,
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    console.error('Error guardando mensaje de Instagram en Firestore:', err);
  }
}

async function saveInstagramLog(entry) {
  try {
    await addDoc(collection(db, 'instagram_logs'), {
      ...entry,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Error guardando log de Instagram:', err);
  }
}

/**
 * GET - Handshake de verificación del Webhook en Meta for Developers
 */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');
  const { verifyToken } = getConfig();

  if (mode === 'subscribe' && token === verifyToken && challenge) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  return new NextResponse('Forbidden', { status: 403 });
}

/**
 * POST - Recepción de comentarios y mensajes directos de Instagram
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { accessToken, userId } = getConfig();

    if (body.object !== 'instagram' || !Array.isArray(body.entry)) {
      return NextResponse.json({ status: 'IGNORED' }, { status: 200 });
    }

    // Cargar reglas activas desde Firestore
    let rules = [];
    try {
      const rulesSnap = await getDocs(collection(db, 'instagram_rules'));
      rules = rulesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (err) {
      console.error('Error cargando instagram_rules:', err);
    }

    for (const entry of body.entry) {
      const igAccountId = userId || String(entry.id || '').trim();

      // 1. EVENTOS DE COMENTARIOS EN REELS / POSTS
      if (Array.isArray(entry.changes)) {
        for (const change of entry.changes) {
          if (change.field !== 'comments' || !change.value) continue;

          const val = change.value;
          const commentId = String(val.id || '').trim();
          const commentText = String(val.text || '').trim();
          const fromId = String(val.from?.id || '').trim();
          const fromUsername = String(val.from?.username || fromId || 'usuario').trim();
          const mediaId = String(val.media?.id || '').trim();

          if (!commentId || !commentText) continue;
          // Evitar bucles: ignorar comentarios propios de la cuenta de Escuela MPS
          if (igAccountId && fromId && fromId === igAccountId) continue;

          if (await isAlreadyProcessed(`comment_${commentId}`)) continue;

          const match = matchInstagramRule(rules, {
            triggerType: 'comment',
            text: commentText,
            mediaId,
          });

          if (!match) continue;

          const { rule, matchedKeyword } = match;
          const chatKey = fromId || `comment_${commentId}`;

          // Guardar el comentario entrante en el historial del usuario
          await saveInstagramChatMessage(chatKey, {
            username: fromUsername,
            text: `[Comentario] ${commentText}`,
            sender: 'user',
            triggerType: 'comment',
            ruleName: rule.name,
          });

          // 1a. Respuesta pública opcional al comentario
          let publicReplyResult = null;
          const publicReplyText = pickPublicReply(rule);
          if (publicReplyText && accessToken) {
            publicReplyResult = await callInstagramGraph(
              `${commentId}/replies`,
              { message: publicReplyText },
              accessToken
            );
          }

          // 1b. Respuesta privada por DM (Private Reply usando comment_id)
          let dmResult = null;
          if (rule.dmText && accessToken && igAccountId) {
            const messagePayload = buildInstagramMessagePayload(rule.dmText, rule.buttons);
            dmResult = await callInstagramGraph(
              `${igAccountId}/messages`,
              {
                recipient: { comment_id: commentId },
                message: messagePayload,
              },
              accessToken
            );

            if (dmResult.ok) {
              await saveInstagramChatMessage(chatKey, {
                username: fromUsername,
                text: rule.dmText,
                sender: 'bot',
                triggerType: 'comment',
                ruleName: rule.name,
                buttons: rule.buttons,
              });
            }
          }

          // Incrementar contador de disparos de la regla
          try {
            await updateDoc(doc(db, 'instagram_rules', rule.id), {
              triggersCount: increment(1),
              lastTriggeredAt: serverTimestamp(),
            });
          } catch (incErr) {
            console.warn('Error actualizando triggersCount:', incErr);
          }

          await saveInstagramLog({
            type: 'comment',
            username: fromUsername,
            commentId,
            mediaId,
            text: commentText,
            ruleId: rule.id,
            ruleName: rule.name,
            matchedKeyword,
            publicReplySent: Boolean(publicReplyResult?.ok),
            dmSent: Boolean(dmResult?.ok),
            error: dmResult && !dmResult.ok ? dmResult.error : (publicReplyResult && !publicReplyResult.ok ? publicReplyResult.error : null),
          });
        }
      }

      // 2. EVENTOS DE MENSAJES DIRECTOS (DM) Y RESPUESTAS A HISTORIAS
      if (Array.isArray(entry.messaging)) {
        for (const event of entry.messaging) {
          if (!event.message || event.message.is_echo) continue;

          const senderId = String(event.sender?.id || '').trim();
          const mid = String(event.message?.mid || '').trim();
          const msgText = String(event.message?.text || '').trim();

          if (!senderId || !msgText) continue;
          if (igAccountId && senderId === igAccountId) continue;
          if (mid && (await isAlreadyProcessed(`msg_${mid}`))) continue;

          // Guardar mensaje entrante
          await saveInstagramChatMessage(senderId, {
            text: msgText,
            sender: 'user',
            triggerType: 'dm',
          });

          // Verificar si el bot está pausado manualmente para este chat
          let isPaused = false;
          try {
            const chatSnap = await getDoc(doc(db, 'instagram_chats', senderId.replace(/[^a-zA-Z0-9_-]/g, '_')));
            if (chatSnap.exists() && chatSnap.data().botPaused === true) {
              isPaused = true;
            }
          } catch (pauseErr) {
            console.warn('Error verificando botPaused:', pauseErr);
          }

          if (isPaused) continue;

          const match = matchInstagramRule(rules, {
            triggerType: 'dm',
            text: msgText,
          });

          if (!match) continue;

          const { rule, matchedKeyword } = match;
          let dmResult = null;

          if (rule.dmText && accessToken && igAccountId) {
            const messagePayload = buildInstagramMessagePayload(rule.dmText, rule.buttons);
            dmResult = await callInstagramGraph(
              `${igAccountId}/messages`,
              {
                recipient: { id: senderId },
                message: messagePayload,
              },
              accessToken
            );

            if (dmResult.ok) {
              await saveInstagramChatMessage(senderId, {
                text: rule.dmText,
                sender: 'bot',
                triggerType: 'dm',
                ruleName: rule.name,
                buttons: rule.buttons,
              });
            }
          }

          try {
            await updateDoc(doc(db, 'instagram_rules', rule.id), {
              triggersCount: increment(1),
              lastTriggeredAt: serverTimestamp(),
            });
          } catch (incErr) {
            console.warn('Error actualizando triggersCount:', incErr);
          }

          await saveInstagramLog({
            type: 'dm',
            username: senderId,
            text: msgText,
            ruleId: rule.id,
            ruleName: rule.name,
            matchedKeyword,
            dmSent: Boolean(dmResult?.ok),
            error: dmResult && !dmResult.ok ? dmResult.error : null,
          });
        }
      }
    }

    return NextResponse.json({ status: 'EVENT_RECEIVED' }, { status: 200 });
  } catch (error) {
    console.error('Error en webhook de Instagram:', error);
    return NextResponse.json({ status: 'ERROR_HANDLED' }, { status: 200 });
  }
}
