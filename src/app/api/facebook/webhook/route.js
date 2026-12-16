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

const FB_API_VERSION = 'v21.0';
const FB_GRAPH_BASE = `https://graph.facebook.com/${FB_API_VERSION}`;

function getConfig() {
  return {
    verifyToken: String(process.env.FACEBOOK_VERIFY_TOKEN || 'escuelamps_fb_2026').trim(),
    accessToken: String(process.env.FACEBOOK_PAGE_ACCESS_TOKEN || '').trim(),
    pageId: String(process.env.FACEBOOK_PAGE_ID || '').trim(),
  };
}

async function callFacebookGraph(path, payload, accessToken) {
  if (!accessToken) {
    return { ok: false, error: 'FACEBOOK_PAGE_ACCESS_TOKEN no configurado en el servidor.' };
  }
  try {
    const res = await fetch(`${FB_GRAPH_BASE}/${path}`, {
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
    await setDoc(ref, { processedAt: serverTimestamp(), channel: 'facebook' });
    return false;
  } catch (err) {
    console.warn('Error verificando deduplicación Facebook:', err);
    return false;
  }
}

function getFacebookChatDocId(rawId) {
  const safeId = String(rawId || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  return safeId.startsWith('fb_') ? safeId : `fb_${safeId}`;
}

async function saveFacebookChatMessage(rawUserId, { username, text, sender, triggerType, ruleName, buttons }) {
  try {
    const chatDocId = getFacebookChatDocId(rawUserId);
    const chatRef = doc(db, 'instagram_chats', chatDocId);
    const updateData = {
      userId: String(rawUserId),
      lastMessage: String(text || '').slice(0, 240),
      lastMessageTime: serverTimestamp(),
      updatedAt: serverTimestamp(),
      channel: 'facebook',
    };
    if (username) updateData.username = String(username);
    if (ruleName) updateData.lastRuleName = String(ruleName);

    await setDoc(chatRef, updateData, { merge: true });

    await addDoc(collection(chatRef, 'messages'), {
      text: String(text || ''),
      sender, // 'user' | 'bot' | 'admin'
      channel: 'facebook',
      triggerType: triggerType || 'dm',
      ruleName: ruleName || null,
      buttons: Array.isArray(buttons) && buttons.length > 0 ? buttons : null,
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    console.error('Error guardando mensaje de Facebook en Firestore:', err);
  }
}

async function saveFacebookLog(entry) {
  try {
    await addDoc(collection(db, 'instagram_logs'), {
      ...entry,
      channel: 'facebook',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Error guardando log de Facebook:', err);
  }
}

/**
 * GET - Handshake de verificación del Webhook de Facebook Page en Meta for Developers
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
 * POST - Recepción de comentarios en publicaciones de la Página (feed) y DMs de Messenger (messaging)
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { accessToken, pageId: envPageId } = getConfig();

    if (body.object !== 'page' || !Array.isArray(body.entry)) {
      return NextResponse.json({ status: 'IGNORED' }, { status: 200 });
    }

    // Cargar reglas activas desde Firestore
    let rules = [];
    try {
      const rulesSnap = await getDocs(collection(db, 'instagram_rules'));
      rules = rulesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (err) {
      console.error('Error cargando reglas para Facebook:', err);
    }

    for (const entry of body.entry) {
      const pageId = envPageId || String(entry.id || '').trim();

      // 1. EVENTOS DE COMENTARIOS EN POSTS / REELS DE LA PÁGINA (feed)
      if (Array.isArray(entry.changes)) {
        for (const change of entry.changes) {
          if (change.field !== 'feed' || !change.value) continue;

          const val = change.value;
          if (val.item !== 'comment' || val.verb !== 'add') continue;

          const commentId = String(val.comment_id || '').trim();
          const commentText = String(val.message || '').trim();
          const fromId = String(val.from?.id || '').trim();
          const fromName = String(val.from?.name || fromId || 'Usuario Facebook').trim();
          const postId = String(val.post_id || '').trim();

          if (!commentId || !commentText) continue;
          // Evitar bucles: ignorar comentarios propios de la Página de Escuela MPS
          if (pageId && fromId && fromId === pageId) continue;

          if (await isAlreadyProcessed(`fb_comment_${commentId}`)) continue;

          const match = matchInstagramRule(rules, {
            triggerType: 'comment',
            text: commentText,
            mediaId: postId,
            channel: 'facebook',
          });

          if (!match) continue;

          const { rule, matchedKeyword } = match;
          const chatKey = fromId || `comment_${commentId}`;

          await saveFacebookChatMessage(chatKey, {
            username: fromName,
            text: `[Comentario FB] ${commentText}`,
            sender: 'user',
            triggerType: 'comment',
            ruleName: rule.name,
          });

          // 1a. Respuesta pública opcional al comentario en Facebook
          let publicReplyResult = null;
          const publicReplyText = pickPublicReply(rule);
          if (publicReplyText && accessToken) {
            publicReplyResult = await callFacebookGraph(
              `${commentId}/comments`,
              { message: publicReplyText },
              accessToken
            );
          }

          // 1b. Respuesta privada por Messenger (Private Reply usando comment_id)
          let dmResult = null;
          if (rule.dmText && accessToken && pageId) {
            const messagePayload = buildInstagramMessagePayload(rule.dmText, rule.buttons);
            dmResult = await callFacebookGraph(
              `${pageId}/messages`,
              {
                recipient: { comment_id: commentId },
                message: messagePayload,
              },
              accessToken
            );

            if (dmResult.ok) {
              await saveFacebookChatMessage(chatKey, {
                username: fromName,
                text: rule.dmText,
                sender: 'bot',
                triggerType: 'comment',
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
            console.warn('Error actualizando triggersCount (FB):', incErr);
          }

          await saveFacebookLog({
            type: 'comment',
            username: fromName,
            commentId,
            mediaId: postId,
            text: commentText,
            ruleId: rule.id,
            ruleName: rule.name,
            matchedKeyword,
            publicReplySent: Boolean(publicReplyResult?.ok),
            dmSent: Boolean(dmResult?.ok),
            error:
              dmResult && !dmResult.ok
                ? dmResult.error
                : publicReplyResult && !publicReplyResult.ok
                  ? publicReplyResult.error
                  : null,
          });
        }
      }

      // 2. EVENTOS DE MENSAJES DIRECTOS DE FACEBOOK MESSENGER
      if (Array.isArray(entry.messaging)) {
        for (const event of entry.messaging) {
          if (!event.message || event.message.is_echo) continue;

          const senderId = String(event.sender?.id || '').trim();
          const mid = String(event.message?.mid || '').trim();
          const msgText = String(event.message?.text || '').trim();

          if (!senderId || !msgText) continue;
          if (pageId && senderId === pageId) continue;
          if (mid && (await isAlreadyProcessed(`fb_msg_${mid}`))) continue;

          await saveFacebookChatMessage(senderId, {
            text: msgText,
            sender: 'user',
            triggerType: 'dm',
          });

          // Verificar si el bot está pausado manualmente para este chat
          let isPaused = false;
          try {
            const chatSnap = await getDoc(doc(db, 'instagram_chats', getFacebookChatDocId(senderId)));
            if (chatSnap.exists() && chatSnap.data().botPaused === true) {
              isPaused = true;
            }
          } catch (pauseErr) {
            console.warn('Error verificando botPaused (FB):', pauseErr);
          }

          if (isPaused) continue;

          const match = matchInstagramRule(rules, {
            triggerType: 'dm',
            text: msgText,
            channel: 'facebook',
          });

          if (!match) continue;

          const { rule, matchedKeyword } = match;
          let dmResult = null;

          if (rule.dmText && accessToken && pageId) {
            const messagePayload = buildInstagramMessagePayload(rule.dmText, rule.buttons);
            dmResult = await callFacebookGraph(
              `${pageId}/messages`,
              {
                recipient: { id: senderId },
                message: messagePayload,
              },
              accessToken
            );

            if (dmResult.ok) {
              await saveFacebookChatMessage(senderId, {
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
            console.warn('Error actualizando triggersCount (FB DM):', incErr);
          }

          await saveFacebookLog({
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
    console.error('Error en webhook de Facebook:', error);
    return NextResponse.json({ status: 'ERROR_HANDLED' }, { status: 200 });
  }
}
