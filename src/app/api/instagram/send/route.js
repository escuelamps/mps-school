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
    const { recipientId, text } = await request.json();
    const cleanRecipient = String(recipientId || '').trim();
    const cleanText = String(text || '').trim();

    if (!cleanRecipient || !cleanText) {
      return NextResponse.json({ error: 'Falta recipientId o texto del mensaje.' }, { status: 400 });
    }

    const accessToken = String(process.env.INSTAGRAM_ACCESS_TOKEN || '').trim();
    const userId = String(process.env.INSTAGRAM_USER_ID || '').trim();

    if (!accessToken || !userId) {
      return NextResponse.json(
        { error: 'Faltan INSTAGRAM_ACCESS_TOKEN o INSTAGRAM_USER_ID en las variables de entorno de Vercel.' },
        { status: 500 }
      );
    }

    const res = await fetch(`https://graph.instagram.com/v21.0/${userId}/messages`, {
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
    const chatRef = doc(db, 'instagram_chats', safeId);
    await setDoc(
      chatRef,
      {
        userId: cleanRecipient,
        lastMessage: cleanText.slice(0, 240),
        lastMessageTime: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    await addDoc(collection(chatRef, 'messages'), {
      text: cleanText,
      sender: 'admin',
      sentBy: session.username || session.cargo || 'admin',
      timestamp: serverTimestamp(),
    });

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Error enviando DM manual de Instagram:', error);
    return NextResponse.json({ error: 'Error interno al enviar mensaje.' }, { status: 500 });
  }
}
