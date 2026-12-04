/**
 * POST /api/admin/session — cria a sessão de admin (cookie HttpOnly).
 * DELETE /api/admin/session — limpa o cookie (logout).
 *
 * O POST recebe o Firebase ID Token do cliente (obtido após o login com
 * e-mail/senha no Firebase Auth), verifica a assinatura com a JWKS do
 * Google (`jose`) e grava o cookie `paulistano_admin_token` com
 * HttpOnly + Secure (em produção) + SameSite=Lax, válido por 7 dias.
 * O token passa a ser a sessão: nada de token forjável em localStorage.
 *
 * A verificação do PAPEL (admin/superadmin) é feita no cliente
 * (lib/admin-auth.ts, documento `admins/{uid}`) e nas regras do
 * Firestore; esta rota só prova que o token é um ID token válido do
 * projeto. Sem o projectId configurado, responde 503.
 */
import { NextResponse } from 'next/server';
import { jwtVerify, createRemoteJWKSet } from 'jose';
import { getFirebaseProjectId } from '@/lib/firebase-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Mesmo nome usado em lib/admin-auth.ts e no middleware. */
const ADMIN_TOKEN_COOKIE_NAME = 'paulistano_admin_token';
const ADMIN_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 dias

const GOOGLE_JWKS_URL = new URL(
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
);
const jwks = createRemoteJWKSet(GOOGLE_JWKS_URL);

export async function POST(req: Request) {
  const projectId = getFirebaseProjectId();
  if (!projectId) {
    return NextResponse.json(
      { error: 'Projeto Firebase não configurado no servidor.' },
      { status: 503 },
    );
  }

  let body: { idToken?: unknown };
  try {
    body = (await req.json()) as { idToken?: unknown };
  } catch {
    return NextResponse.json({ error: 'Requisição inválida.' }, { status: 400 });
  }
  const idToken = typeof body.idToken === 'string' ? body.idToken : '';
  if (!idToken) {
    return NextResponse.json({ error: 'Token de autenticação ausente.' }, { status: 400 });
  }

  try {
    await jwtVerify(idToken, jwks, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    });
  } catch {
    return NextResponse.json({ error: 'Token de autenticação inválido.' }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_TOKEN_COOKIE_NAME, idToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_TOKEN_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
