'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Store,
  Mail,
  Lock,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { DEFAULT_TENANT_ID, resolveTenantId } from '@/lib/firebase';
import { getAdminSession, signInAdmin } from '@/lib/admin-auth';

export default function AdminLoginPage() {
  const router = useRouter();
  const [tenantId, setTenantId] = useState(DEFAULT_TENANT_ID);
  const [email, setEmail] = useState('admin@paulistano.com.br');
  const [password, setPassword] = useState('');
  const [nextPath, setNextPath] = useState('/admin/dashboard');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const resolvedTenant = resolveTenantId();
    setTenantId(resolvedTenant);

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const requestedNext = params.get('next');
      if (requestedNext && requestedNext.startsWith('/admin') && !requestedNext.startsWith('/admin/login')) {
        setNextPath(requestedNext);
      }
    }

    const existing = getAdminSession();
    if (existing) {
      router.replace('/admin/dashboard');
    }
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      await signInAdmin({
        tenantId,
        email,
        password,
      });
      router.replace(nextPath);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Não foi possível autenticar. Verifique suas credenciais e tente novamente.';
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFDFB] flex flex-col justify-between p-6 selection:bg-[#ED1C24] selection:text-white">
      {/* Top Navigation */}
      <header className="max-w-6xl w-full mx-auto py-4 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-gray-500 hover:text-[#2D1B14] transition-colors"
        >
          <ArrowLeft size={16} />
          Voltar ao Cardápio Público
        </Link>
        <Link
          href="/landing"
          className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-amber-800 hover:bg-amber-100 transition-colors"
        >
          <ShieldCheck size={13} className="text-[#F9A825]" />
          <span>Conhecer Plataforma B2B SaaS</span>
        </Link>
      </header>

      {/* Main Login Card */}
      <main className="flex-1 flex items-center justify-center py-8">
        <div className="w-full max-w-md rounded-[2.5rem] border border-gray-100 bg-white p-8 sm:p-10 shadow-2xl shadow-gray-200/60 space-y-8">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-[#ED1C24] text-white flex items-center justify-center shadow-xl shadow-red-600/25 mb-4">
              <Store size={30} />
            </div>
            <h1 className="font-serif font-black text-3xl text-[#2D1B14] tracking-tight">
              Portal do Lojista
            </h1>
            <p className="text-xs font-medium text-gray-400">
              Acesse o painel administrativo e o KDS da sua unidade
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-bold text-red-700"
            >
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Tenant ID Field */}
            <div className="space-y-1.5">
              <label
                htmlFor="login-tenant-id"
                className="block text-[11px] font-black uppercase tracking-wider text-gray-500"
              >
                Identificador da Loja (Tenant ID)
              </label>
              <div className="relative">
                <Store size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  id="login-tenant-id"
                  type="text"
                  required
                  disabled={isSubmitting}
                  value={tenantId}
                  onChange={(e) => setTenantId(e.target.value.toLowerCase())}
                  placeholder="paulistano"
                  className="w-full rounded-2xl border border-gray-200 bg-gray-50 pl-11 pr-4 py-3.5 text-xs font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none transition-all"
                />
              </div>
              <p className="text-[10px] text-gray-400 font-medium">
                Padrão da matriz: <strong className="text-[#2D1B14]">paulistano</strong>
              </p>
            </div>

            {/* Email Field */}
            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="block text-[11px] font-black uppercase tracking-wider text-gray-500"
              >
                E-mail Administrativo
              </label>
              <div className="relative">
                <Mail size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  id="login-email"
                  type="email"
                  required
                  disabled={isSubmitting}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@paulistano.com.br"
                  className="w-full rounded-2xl border border-gray-200 bg-gray-50 pl-11 pr-4 py-3.5 text-xs font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none transition-all"
                />
              </div>
            </div>

            {/* Password / Access Key Field */}
            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-[11px] font-black uppercase tracking-wider text-gray-500"
              >
                Senha ou Chave de Acesso
              </label>
              <div className="relative">
                <Lock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  id="login-password"
                  type="password"
                  required
                  minLength={6}
                  disabled={isSubmitting}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-2xl border border-gray-200 bg-gray-50 pl-11 pr-4 py-3.5 text-xs font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-2xl bg-[#ED1C24] py-4 px-6 text-xs font-black uppercase tracking-widest text-white shadow-xl shadow-red-600/20 hover:bg-[#C1121F] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>{isSubmitting ? 'Autenticando...' : 'Entrar no Painel'}</span>
              {!isSubmitting && <ArrowRight size={16} />}
            </button>
          </form>
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center py-4">
        <p className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-300">
          Plataforma Paulistano SaaS • Isolamento por Tenant
        </p>
      </footer>
    </div>
  );
}
