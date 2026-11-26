'use client';

import {
  signInWithEmailAndPassword,
  signInAnonymously,
  signOut,
} from 'firebase/auth';
import { auth } from './firebase';
import { DEFAULT_TENANT_ID } from './tenant';

export const ADMIN_SESSION_STORAGE_KEY = 'paulistano_admin_session_v1';
export const ADMIN_TOKEN_COOKIE_NAME = 'paulistano_admin_token';
export const ADMIN_TENANT_COOKIE_NAME = 'paulistano_admin_tenant';

export interface AdminSession {
  email: string;
  tenantId: string;
  authenticatedAt: string;
  authMode: 'firebase' | 'tenant_key';
}

function setSessionCookies(tenantId: string, tokenValue: string) {
  if (typeof document === 'undefined') return;
  const maxAge = 60 * 60 * 24 * 7; // 7 days
  document.cookie = `${ADMIN_TOKEN_COOKIE_NAME}=${encodeURIComponent(tokenValue)}; path=/; max-age=${maxAge}; SameSite=Lax`;
  document.cookie = `${ADMIN_TENANT_COOKIE_NAME}=${encodeURIComponent(tenantId)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

function clearSessionCookies() {
  if (typeof document === 'undefined') return;
  document.cookie = `${ADMIN_TOKEN_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
  document.cookie = `${ADMIN_TENANT_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}

export function getAdminSession(): AdminSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (
      typeof parsed.email !== 'string' ||
      typeof parsed.tenantId !== 'string' ||
      !parsed.tenantId.trim()
    ) {
      return null;
    }
    return {
      email: parsed.email,
      tenantId: parsed.tenantId.trim().toLowerCase(),
      authenticatedAt:
        typeof parsed.authenticatedAt === 'string'
          ? parsed.authenticatedAt
          : new Date().toISOString(),
      authMode: parsed.authMode === 'firebase' ? 'firebase' : 'tenant_key',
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
    throw new Error('A senha ou chave de acesso deve ter pelo menos 6 caracteres.');
  }

  let authMode: 'firebase' | 'tenant_key' = 'tenant_key';

  // 1. Try Firebase Email/Password authentication first
  try {
    await signInWithEmailAndPassword(auth, trimmedEmail, trimmedPassword);
    authMode = 'firebase';
  } catch (firebaseErr: unknown) {
    const errorCode =
      typeof firebaseErr === 'object' &&
      firebaseErr !== null &&
      'code' in firebaseErr &&
      typeof (firebaseErr as { code: unknown }).code === 'string'
        ? (firebaseErr as { code: string }).code
        : '';

    // Reject explicitly wrong passwords when account exists in Firebase Auth
    if (errorCode === 'auth/wrong-password') {
      throw new Error('Senha incorreta para este usuário administrativo.');
    }

    // Fallback: validate against configured access key or try anonymous auth token for Firestore rules
    const configuredKey = process.env.NEXT_PUBLIC_ADMIN_ACCESS_KEY?.trim();
    if (configuredKey && trimmedPassword !== configuredKey) {
      throw new Error('Credenciais administrativas inválidas.');
    }

    try {
      await signInAnonymously(auth);
      authMode = 'firebase';
    } catch {
      authMode = 'tenant_key';
    }
  }

  const session: AdminSession = {
    email: trimmedEmail,
    tenantId: normalizedTenant,
    authenticatedAt: new Date().toISOString(),
    authMode,
  };

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(session));
  }

  const tokenPayload = `${normalizedTenant}:${trimmedEmail}:${Date.now()}`;
  setSessionCookies(normalizedTenant, tokenPayload);

  return session;
}

export async function signOutAdmin(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // Ignore Firebase signOut errors if offline or in tenant_key mode
  }

  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
  }
  clearSessionCookies();
}
