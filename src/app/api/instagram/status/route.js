import { NextResponse } from 'next/server';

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

export async function GET(request) {
  const session = validateAdminSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Acceso no autorizado.' }, { status: 401 });
  }

  const accessToken = String(process.env.INSTAGRAM_ACCESS_TOKEN || '').trim();
  const userId = String(process.env.INSTAGRAM_USER_ID || '').trim();
  const verifyToken = String(process.env.INSTAGRAM_VERIFY_TOKEN || 'escuelamps_ig_2026').trim();

  return NextResponse.json({
    connected: Boolean(accessToken && userId),
    hasAccessToken: Boolean(accessToken),
    hasUserId: Boolean(userId),
    userIdPreview: userId ? `${userId.slice(0, 4)}...${userId.slice(-4)}` : null,
    verifyToken,
    webhookUrl: 'https://www.escuelamps.com/api/instagram/webhook',
  });
}
