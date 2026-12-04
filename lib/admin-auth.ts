'use client';

import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { DEFAULT_TENANT_ID } from './tenant';

export const ADMIN_SESSION_STORAGE_KEY = 'paulistano_admin_session_v1';
export const ADMIN_TOKEN_COOKIE_NAME = 'paulistano_admin_token';
export const ADMIN_TENANT_COOKIE_NAME = 'paulistano_admin_tenant';

export type AdminRole = 'admin' | 'superadmin';

export interface AdminSession {
  uid: string;
  email: string;
  tenantId: string;
  role: AdminRole;
  /** De onde veio o papel: documento `admins/{uid}` ou modo legado (sem documento). */
  roleSource: 'admins_doc' | 'legacy';
  authenticatedAt: string;
}

function setTenantCookie(tenantId: string) {
  if (typeof document === 'undefined') return;
  const maxAge = 60 * 60 * 24 * 7; // 7 days
  document.cookie = `${ADMIN_TENANT_COOKIE_NAME}=${encodeURIComponent(tenantId)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

function clearTenantCookie() {
  if (typeof document === 'undefined') return;
  document.cookie = `${ADMIN_TENANT_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}

function saveSession(session: AdminSession) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(session));
}

function clearStoredSession() {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
  }
  clearTenantCookie();
}

/** Cria/atualiza o cookie HttpOnly da sessão a partir do ID token atual. */
export async function refreshAdminSessionCookie(forceRefresh = false): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;
  try {
    const idToken = await user.getIdToken(forceRefresh);
    const res = await fetch('/api/admin/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function getAdminSession(): AdminSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (
      typeof parsed.uid !== 'string' ||
      !parsed.uid ||
      typeof parsed.email !== 'string' ||
      typeof parsed.tenantId !== 'string' ||
      !parsed.tenantId.trim()
    ) {
      // Sessão legada (sem uid) não é mais válida: exige novo login.
      return null;
    }
    const role = parsed.role === 'superadmin' ? 'superadmin' : 'admin';
    return {
      uid: parsed.uid,
      email: parsed.email,
      tenantId: parsed.tenantId.trim().toLowerCase(),
      role,
      roleSource: parsed.roleSource === 'admins_doc' ? 'admins_doc' : 'legacy',
      authenticatedAt:
        typeof parsed.authenticatedAt === 'string'
          ? parsed.authenticatedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function signInAdmin(params: {
  tenantId: string;
  email: string;
  password: string;
}): Promise<AdminSession> {
  const normalizedTenant = (params.tenantId || DEFAULT_TENANT_ID)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '');
  if (!normalizedTenant) {
    throw new Error('Informe um identificador de loja (tenantId) válido.');
  }
  const trimmedEmail = params.email.trim().toLowerCase();
  const trimmedPassword = params.password.trim();
  if (!trimmedEmail || !trimmedEmail.includes('@')) {
    throw new Error('Informe um e-mail administrativo válido.');
  }
  if (trimmedPassword.length < 6) {
    throw new Error('A senha deve ter pelo menos 6 caracteres.');
  }

  // Autenticação somente por Firebase Auth. Não há mais chave de acesso
  // embutida no cliente (NEXT_PUBLIC_ADMIN_ACCESS_KEY foi removida).
  let uid: string;
  try {
    const cred = await signInWithEmailAndPassword(auth, trimmedEmail, trimmedPassword);
    uid = cred.user.uid;
  } catch {
    throw new Error('Credenciais administrativas inválidas.');
  }

  // Papel por usuário: documento `admins/{uid}` (tenantId + role).
  // Enquanto o documento não existir (bootstrap pendente, veja
  // docs/ADMIN_SETUP.md), usa o papel legado `admin` com aviso, para não
  // travar o login entre o deploy e o bootstrap.
  let role: AdminRole = 'admin';
  let roleSource: AdminSession['roleSource'] = 'legacy';
  let rejected = false;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', uid));
    if (adminSnap.exists()) {
      const data = adminSnap.data();
      const docTenant = typeof data.tenantId === 'string' ? data.tenantId : '';
      const docRole =
        data.role === 'superadmin' ? 'superadmin' : data.role === 'admin' ? 'admin' : null;
      if (docRole && (docTenant === normalizedTenant || docRole === 'superadmin')) {
        role = docRole;
        roleSource = 'admins_doc';
      } else if (docRole) {
        rejected = true;
      }
    } else {
      console.warn(
        '[admin-auth] Documento admins/%s não encontrado; usando papel legado até o bootstrap (docs/ADMIN_SETUP.md).',
        uid,
      );
    }
  } catch (err) {
    // Leitura negada ou ausente (regras ainda não publicadas): papel legado.
    console.warn('[admin-auth] Não foi possível ler o papel do admin; usando papel legado.', err);
  }
  if (rejected) {
    await signOut(auth);
    throw new Error('Este usuário não é administrador desta loja.');
  }

  const session: AdminSession = {
    uid,
    email: trimmedEmail,
    tenantId: normalizedTenant,
    role,
    roleSource,
    authenticatedAt: new Date().toISOString(),
  };
  saveSession(session);
  setTenantCookie(normalizedTenant);

  // O cookie HttpOnly com o ID token é criado no servidor.
  const cookieOk = await refreshAdminSessionCookie(true);
  if (!cookieOk) {
    console.warn('[admin-auth] Não foi possível criar o cookie de sessão no servidor.');
  }
  return session;
}

export async function signOutAdmin(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // Ignora erros do signOut quando offline.
  }
  clearStoredSession();
  try {
    await fetch('/api/admin/session', { method: 'DELETE' });
  } catch {
    // Ignora falhas de rede no logout.
  }
}
