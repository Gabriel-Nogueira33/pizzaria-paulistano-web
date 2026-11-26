'use client';

import Link from 'next/link';
import { ArrowLeft, Layers, LogOut } from 'lucide-react';
import AdminAuthGuard from '@/components/admin/admin-auth-guard';
import SuperAdminFranchises from '@/components/admin/super-admin-franchises';

export default function SuperAdminPage() {
  return (
    <AdminAuthGuard>
      {({ session, logout }) => (
        <div className="min-h-screen bg-slate-950 text-slate-100 p-6 sm:p-10 selection:bg-cyan-400 selection:text-slate-950">
          <div className="max-w-7xl mx-auto space-y-8">
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
              <div className="flex items-center gap-4">
                <Link
                  href="/admin/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-slate-200 hover:bg-white/10 transition-colors"
                >
                  <ArrowLeft size={15} />
                  <span>Voltar ao Dashboard</span>
                </Link>
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-400 flex items-center justify-center">
                    <Layers size={18} />
                  </div>
                  <div>
                    <h1 className="text-sm font-black uppercase tracking-wider text-white">
                      Holding Multi-Tenant • Super Admin
                    </h1>
                    <p className="text-[11px] font-medium text-slate-400">
                      Sessão autenticada: {session.email}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/15 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-violet-200 hover:bg-violet-500/25 transition-colors"
              >
                <LogOut size={14} />
                <span>Encerrar Sessão</span>
              </button>
            </header>

            <SuperAdminFranchises />
          </div>
        </div>
      )}
    </AdminAuthGuard>
  );
}
