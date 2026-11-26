'use client';

import Link from 'next/link';
import { ArrowLeft, BarChart3, LayoutDashboard, LogOut } from 'lucide-react';
import AnalyticsDashboard from '@/components/admin/analytics-dashboard';
import AdminAuthGuard from '@/components/admin/admin-auth-guard';

export default function AdminAnalyticsPage() {
  return (
    <AdminAuthGuard>
      {({ session, logout }) => (
        <div className="min-h-screen bg-[#FFFDFB] selection:bg-[#ED1C24] selection:text-white">
          <header className="sticky top-0 z-30 border-b border-gray-100 bg-white/95 backdrop-blur-md px-6 lg:px-10 py-5">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-[#ED1C24] rounded-2xl flex items-center justify-center text-white shadow-xl shadow-red-600/20">
                  <BarChart3 size={24} />
                </div>
                <div>
                  <h1 className="font-serif font-black text-2xl tracking-tight text-[#2D1B14]">
                    Analytics &amp; Business Intelligence
                  </h1>
                  <p className="text-[11px] font-black uppercase text-[#F9A825] tracking-widest">
                    Unidade: {session.tenantId} • Exportação Power BI &amp; Curva ABC
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Link
                  href="/admin/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-black uppercase tracking-wider text-[#2D1B14] hover:bg-gray-50 transition-all"
                >
                  <LayoutDashboard size={15} />
                  Dashboard Admin
                </Link>
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2D1B14] px-4 py-2.5 text-xs font-black uppercase tracking-wider text-white hover:bg-black transition-all"
                >
                  <ArrowLeft size={15} />
                  Cardápio Público
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-[#ED1C24] hover:bg-red-100 transition-all"
                >
                  <LogOut size={15} />
                  Sair
                </button>
              </div>
            </div>
          </header>

          <main className="max-w-7xl mx-auto px-6 lg:px-10 py-8">
            <AnalyticsDashboard />
          </main>
        </div>
      )}
    </AdminAuthGuard>
  );
}
