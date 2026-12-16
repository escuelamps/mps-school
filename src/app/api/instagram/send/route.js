import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, setDoc, collection, addDoc, serverTimestamp } from 'firebase/firestore';

function validateAdminSession(request) {
  const authCookie = request.cookies.get('mps_admin_session');
  if (!authCookie?.value) return null;
  try {
    const session = JSON.parse(authCookie.value);
    const allowed = session.cargo === 'direccion' || session.cargo === 'administracion';
    return allowed ? session : null;
  } catch {
    return null;
  }
}

export async function POST(request) {
  const session = validateAdminSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Acceso no autorizado.' }, { status: 401 });
  }

  try {
    const { recipientId, text, channel = 'instagram', chatDocId } = await request.json();
    const cleanRecipient = String(recipientId || '').trim();
    const cleanText = String(text || '').trim();
    const isFacebook = channel === 'facebook';

    if (!cleanRecipient || !cleanText) {
      return NextResponse.json({ error: 'Falta recipientId o texto del mensaje.' }, { status: 400 });
    }

    const accessToken = String(
      isFacebook ? process.env.FACEBOOK_PAGE_ACCESS_TOKEN : process.env.INSTAGRAM_ACCESS_TOKEN || ''
    ).trim();
    const accountId = String(
      isFacebook ? process.env.FACEBOOK_PAGE_ID : process.env.INSTAGRAM_USER_ID || ''
    ).trim();

    if (!accessToken || !accountId) {
      return NextResponse.json(
        {
          error: isFacebook
            ? 'Faltan FACEBOOK_PAGE_ACCESS_TOKEN o FACEBOOK_PAGE_ID en las variables de entorno de Vercel.'
            : 'Faltan INSTAGRAM_ACCESS_TOKEN o INSTAGRAM_USER_ID en las variables de entorno de Vercel.',
        },
        { status: 500 }
      );
    }

    const graphHost = isFacebook ? 'https://graph.facebook.com' : 'https://graph.instagram.com';
    const res = await fetch(`${graphHost}/v21.0/${accountId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        recipient: { id: cleanRecipient },
        message: { text: cleanText.slice(0, 1000) },
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.error?.message || 'Meta rechazó el envío del mensaje.' },
        { status: res.status }
      );
    }

    // Guardar en historial de Firestore
    const safeId = cleanRecipient.replace(/[^a-zA-Z0-9_-]/g, '_');
    const resolvedDocId = chatDocId
      ? String(chatDocId)
      : isFacebook
        ? safeId.startsWith('fb_')
          ? safeId
          : `fb_${safeId}`
        : safeId;
    const chatRef = doc(db, 'instagram_chats', resolvedDocId);
    await setDoc(
      chatRef,
      {
        userId: cleanRecipient,
        channel: isFacebook ? 'facebook' : 'instagram',
        lastMessage: cleanText.slice(0, 240),
        lastMessageTime: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    await addDoc(collection(chatRef, 'messages'), {
      text: cleanText,
      sender: 'admin',
      channel: isFacebook ? 'facebook' : 'instagram',
      sentBy: session.username || session.cargo || 'admin',
      timestamp: serverTimestamp(),
    });

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Error enviando DM manual de Instagram:', error);
    return NextResponse.json({ error: 'Error interno al enviar mensaje.' }, { status: 500 });
  }
}
