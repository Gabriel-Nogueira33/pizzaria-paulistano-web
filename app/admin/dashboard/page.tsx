'use client';

import { useState, useEffect } from 'react';
import { 
  ShoppingCart, Package,
  Users, BarChart3, LogOut,
  Plus,
  ArrowLeft,
  ExternalLink,
  Bike,
  Clock,
  Ticket,
  Layers,
  Star,
  Building2
} from 'lucide-react';
import Link from 'next/link';
import ProductManagement from '@/components/admin/product-management';
import KdsBoard from '@/components/admin/kds-board';
import DeliveryManagement from '@/components/admin/delivery-management';
import HoursManagement from '@/components/admin/hours-management';
import CouponManagement from '@/components/admin/coupon-management';
import CategoryManagement from '@/components/admin/category-management';
import AnalyticsDashboard from '@/components/admin/analytics-dashboard';
import FeedbackManagement from '@/components/admin/feedback-management';
import SuperAdminFranchises from '@/components/admin/super-admin-franchises';
import AdminAuthGuard from '@/components/admin/admin-auth-guard';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('orders');
  const [mounted, setMounted] = useState(false);
  const [createProductRequest, setCreateProductRequest] = useState(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return (
    <AdminAuthGuard>
      {({ session, logout }) => (
        <div className="min-h-screen bg-[#FFFDFB] print:min-h-0 print:bg-white flex print:block selection:bg-[#ED1C24] selection:text-white">
          {/* Sidebar */}
          <aside className="w-72 border-r border-gray-100 bg-white p-8 flex flex-col gap-12 print:hidden kds-screen-only">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-[#ED1C24] rounded-2xl flex items-center justify-center text-white shadow-xl shadow-red-600/20">
                <Package size={24} />
              </div>
              <div className="min-w-0">
                <h1 className="font-serif font-black text-xl tracking-tight text-[#2D1B14] capitalize truncate">
                  {session.tenantId}
                </h1>
                <p className="text-[10px] font-black uppercase text-[#F9A825] tracking-widest truncate">
                  Painel Administrativo
                </p>
                <p className="text-[10px] text-gray-400 font-medium truncate" title={session.email}>
                  {session.email}
                </p>
              </div>
            </div>

            <nav className="flex-1 space-y-3">
              {[
                { id: 'orders', icon: ShoppingCart, label: 'Pedidos (KDS)' },
                { id: 'products', icon: Package, label: 'Cardápio' },
                { id: 'categories', icon: Layers, label: 'Categorias' },
                { id: 'delivery', icon: Bike, label: 'Entregas & Taxas' },
                { id: 'hours', icon: Clock, label: 'Horários & Status' },
                { id: 'coupons', icon: Ticket, label: 'Cupons & Promos' },
                { id: 'feedbacks', icon: Star, label: 'Avaliações & NPS' },
                { id: 'analytics', icon: BarChart3, label: 'Analytics & BI' },
                { id: 'super-admin', icon: Building2, label: 'Super Admin (Rede)' },
                { id: 'customers', icon: Users, label: 'Clientes' },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-5 py-4 rounded-[1.25rem] transition-all group ${
                    activeTab === item.id 
                    ? 'bg-[#2D1B14] text-white shadow-lg' 
                    : 'text-gray-400 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <item.icon size={20} className={activeTab === item.id ? 'text-[#F9A825]' : 'group-hover:text-[#2D1B14] transition-colors'} />
                    <span className="text-sm font-bold">{item.label}</span>
                  </div>
                  {activeTab === item.id && <div className="w-1.5 h-1.5 rounded-full bg-[#F9A825]" />}
                </button>
              ))}
            </nav>

            <div className="space-y-4 pt-8 border-t border-gray-50">
              <Link href="/admin/super" className="flex items-center justify-between px-5 py-4 text-sm font-bold text-slate-100 bg-slate-900 hover:bg-slate-800 rounded-2xl transition-all">
                <span>Painel Master (Rede)</span>
                <ExternalLink size={16} className="text-cyan-400" />
              </Link>
              <Link href="/admin/kds" className="flex items-center justify-between px-5 py-4 text-sm font-bold text-[#2D1B14] bg-amber-50 hover:bg-amber-100 rounded-2xl transition-all">
                <span>Tela KDS (Cozinha)</span>
                <ExternalLink size={16} className="text-[#F9A825]" />
              </Link>
              <Link href="/" className="flex items-center gap-4 px-5 py-4 text-sm font-bold text-gray-400 hover:text-[#2D1B14] transition-all">
                <ArrowLeft size={20} />
                Voltar ao Site
              </Link>
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center gap-4 px-5 py-4 text-sm font-bold text-[#ED1C24] hover:bg-red-50 rounded-2xl transition-all"
              >
                <LogOut size={20} />
                Sair
              </button>
            </div>
          </aside>

          {/* Main Content */}
          <main className="flex-1 p-12 overflow-y-auto bg-[#FFFDFB] print:p-0 print:m-0 print:bg-white print:overflow-visible">
            <header className="flex justify-between items-end mb-16 print:hidden kds-screen-only">
              <div>
                <h2 className="text-5xl font-serif font-black text-[#2D1B14] mb-3 leading-tight tracking-tight">
                  Dashboard de <br /> Gestão
                </h2>
                <p className="text-sm text-gray-400 font-medium">
                  Controle total sobre a operação da unidade <strong className="text-[#2D1B14] capitalize">{session.tenantId}</strong>.
                </p>
              </div>
              <button
                onClick={() => {
                  setActiveTab('products');
                  setCreateProductRequest((request) => request + 1);
                }}
                className="bg-[#ED1C24] text-white text-xs font-black uppercase tracking-widest px-8 py-5 rounded-full flex items-center gap-3 shadow-2xl shadow-red-600/10 hover:bg-[#C1121F] transition-all active:scale-95"
              >
                <Plus size={18} />
                Novo Produto
              </button>
            </header>

            {activeTab === 'products' ? (
              <ProductManagement createRequest={createProductRequest} />
            ) : activeTab === 'categories' ? (
              <CategoryManagement />
            ) : activeTab === 'orders' ? (
              <KdsBoard />
            ) : activeTab === 'delivery' ? (
              <DeliveryManagement />
            ) : activeTab === 'hours' ? (
              <HoursManagement />
            ) : activeTab === 'coupons' ? (
              <CouponManagement />
            ) : activeTab === 'feedbacks' ? (
              <FeedbackManagement />
            ) : activeTab === 'super-admin' ? (
              <SuperAdminFranchises />
            ) : activeTab === 'customers' ? (
              <section className="min-h-[40vh] rounded-[2rem] border border-gray-100 bg-white p-12 text-center flex flex-col items-center justify-center">
                <Users size={32} className="mb-4 text-gray-300" />
                <h3 className="text-xl font-black text-[#2D1B14]">Clientes</h3>
                <p className="mt-2 max-w-md text-sm text-gray-500">Ainda não há uma fonte de dados de clientes conectada a este painel.</p>
              </section>
            ) : (
              <AnalyticsDashboard />
            )}
          </main>
        </div>
      )}
    </AdminAuthGuard>
  );
}

