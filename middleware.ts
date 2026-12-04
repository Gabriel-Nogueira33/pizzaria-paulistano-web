import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify, createRemoteJWKSet } from 'jose';

const ADMIN_TOKEN_COOKIE_NAME = 'paulistano_admin_token';

const GOOGLE_JWKS_URL = new URL(
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
);
const jwks = createRemoteJWKSet(GOOGLE_JWKS_URL);

/**
 * Erros do `jose` que indicam token inválido (assinatura, expiração ou
 * formato): rejeitam o acesso. Qualquer outro erro (falha de rede ao
 * buscar a JWKS, timeout) cai no fallback de presença: o cookie existe,
 * então a requisição passa e o guarda do cliente
 * (components/admin/admin-auth-guard.tsx) verifica a sessão com o
 * Firebase Auth. Sem esse fallback, uma indisponibilidade da JWKS do
 * Google trancaria o painel.
 */
function isTokenError(err: unknown): boolean {
  const code = (err as { code?: unknown })?.code;
  return (
    typeof code === 'string' &&
    (code.startsWith('ERR_JWT') || code.startsWith('ERR_JWS'))
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!pathname.startsWith('/admin')) {
    return NextResponse.next();
  }

  const token = request.cookies.get(ADMIN_TOKEN_COOKIE_NAME)?.value?.trim();
  const isLoginPage = pathname === '/admin/login' || pathname.startsWith('/admin/login/');

  if (!token) {
    if (isLoginPage) return NextResponse.next();
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/admin/login';
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  const projectId =
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? process.env.FIREBASE_PROJECT_ID ?? '';
  let tokenValid = false;
  if (projectId) {
    try {
      await jwtVerify(token, jwks, {
        issuer: `https://securetoken.google.com/${projectId}`,
        audience: projectId,
      });
      tokenValid = true;
    } catch (err) {
      if (isTokenError(err)) {
        // Token inválido: volta ao login e limpa o cookie.
        const loginUrl = request.nextUrl.clone();
        loginUrl.pathname = '/admin/login';
        if (!isLoginPage) loginUrl.searchParams.set('next', pathname);
        const res = NextResponse.redirect(loginUrl);
        res.cookies.delete(ADMIN_TOKEN_COOKIE_NAME);
        return res;
      }
      // Falha de rede na JWKS: fallback para presença do cookie.
      tokenValid = true;
    }
  } else {
    // Sem projectId configurado: fallback para presença do cookie.
    tokenValid = true;
  }

  if (tokenValid && isLoginPage) {
    const dashboardUrl = request.nextUrl.clone();
    dashboardUrl.pathname = '/admin/dashboard';
    dashboardUrl.searchParams.delete('next');
    return NextResponse.redirect(dashboardUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*'],
};
