'use client';

import { useState, useEffect } from 'react';
import { 
  ShoppingCart, Package, 
  Users, BarChart3, LogOut,
  Plus, Search, Filter, MoreVertical,
  CheckCircle2, Clock, AlertCircle,
  ArrowLeft
} from 'lucide-react';
import Link from 'next/link';

const RECENT_ORDERS = [
  { id: '#9421', customer: 'Gabriel Oliveira', total: 145.00, status: 'Concluído', time: '12 min atrás' },
  { id: '#9422', customer: 'Juliana Costa', total: 82.50, status: 'Processando', time: '25 min atrás' },
  { id: '#9423', customer: 'Marcos Silva', total: 210.00, status: 'Pendente', time: '42 min atrás' },
];

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('orders');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return (
    <div className="min-h-screen bg-[#FFFDFB] flex selection:bg-[#ED1C24] selection:text-white">
      {/* Sidebar */}
      <aside className="w-72 border-r border-gray-100 bg-white p-8 flex flex-col gap-12">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-[#ED1C24] rounded-2xl flex items-center justify-center text-white shadow-xl shadow-red-600/20">
            <Package size={24} />
          </div>
          <div>
            <h1 className="font-serif font-black text-xl tracking-tight text-[#2D1B14]">Paulistano</h1>
            <p className="text-[10px] font-black uppercase text-[#F9A825] tracking-widest">Painel Administrativo</p>
          </div>
        </div>

        <nav className="flex-1 space-y-3">
          {[
            { id: 'orders', icon: ShoppingCart, label: 'Pedidos' },
            { id: 'products', icon: Package, label: 'Cardápio' },
            { id: 'customers', icon: Users, label: 'Clientes' },
            { id: 'analytics', icon: BarChart3, label: 'Relatórios' },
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
          <Link href="/" className="flex items-center gap-4 px-5 py-4 text-sm font-bold text-gray-400 hover:text-[#2D1B14] transition-all">
            <ArrowLeft size={20} />
            Voltar ao Site
          </Link>
          <button className="w-full flex items-center gap-4 px-5 py-4 text-sm font-bold text-[#ED1C24] hover:bg-red-50 rounded-2xl transition-all">
            <LogOut size={20} />
            Sair
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-12 overflow-y-auto bg-[#FFFDFB]">
        <header className="flex justify-between items-end mb-16">
          <div>
            <h2 className="text-5xl font-serif font-black text-[#2D1B14] mb-3 leading-tight tracking-tight">
              Dashboard de <br /> Gestão
            </h2>
            <p className="text-sm text-gray-400 font-medium">Controle total sobre a excelência Paulistano.</p>
          </div>
          <button className="bg-[#ED1C24] text-white text-xs font-black uppercase tracking-widest px-8 py-5 rounded-full flex items-center gap-3 shadow-2xl shadow-red-600/10 hover:bg-[#C1121F] transition-all active:scale-95">
            <Plus size={18} />
            Novo Produto
          </button>
        </header>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-16">
          {[
            { label: 'Faturamento', value: 'R$ 1.240,00', color: 'text-[#2D1B14]' },
            { label: 'Pedidos Ativos', value: '24', color: 'text-[#ED1C24]' },
            { label: 'Ticket Médio', value: 'R$ 65,00', color: 'text-[#2D1B14]' },
            { label: 'Avaliação', value: '4.9/5', color: 'text-[#F9A825]' },
          ].map((stat, i) => (
            <div key={i} className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-500 group">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 mb-6 group-hover:text-[#ED1C24] transition-colors">{stat.label}</p>
              <h3 className={`text-3xl font-black ${stat.color}`}>{stat.value}</h3>
            </div>
          ))}
        </div>

        {/* Orders Table */}
        <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden">
          <div className="p-10 border-b border-gray-50 flex items-center justify-between">
            <h3 className="font-serif text-2xl font-black text-[#2D1B14]">Últimos Pedidos</h3>
            <div className="relative group">
              <Search size={18} className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#ED1C24] transition-colors" />
              <input 
                type="text" 
                placeholder="Filtrar pedidos..." 
                className="bg-gray-50 border-none rounded-full pl-14 pr-8 py-4 text-xs font-medium w-80 outline-none focus:ring-2 focus:ring-[#ED1C24]/10 transition-all"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50/50 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">
                  <th className="px-10 py-6">Identificação</th>
                  <th className="px-10 py-6">Cliente</th>
                  <th className="px-10 py-6">Valor Total</th>
                  <th className="px-10 py-6">Status do Processo</th>
                  <th className="px-10 py-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {RECENT_ORDERS.map((order) => (
                  <tr key={order.id} className="hover:bg-gray-50/50 transition-all group">
                    <td className="px-10 py-8 text-xs font-mono font-bold text-[#ED1C24]">{order.id}</td>
                    <td className="px-10 py-8">
                      <div className="flex flex-col">
                        <span className="text-sm font-black text-[#2D1B14]">{order.customer}</span>
                        <span className="text-[10px] text-gray-400 font-medium">Cliente Frequente</span>
                      </div>
                    </td>
                    <td className="px-10 py-8 text-sm font-black text-[#2D1B14]">R$ {order.total.toFixed(2).replace('.', ',')}</td>
                    <td className="px-10 py-8">
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${
                          order.status === 'Concluído' ? 'bg-emerald-500' :
                          order.status === 'Processando' ? 'bg-amber-500' :
                          'bg-red-500'
                        }`} />
                        <span className={`text-[10px] font-black uppercase tracking-widest ${
                          order.status === 'Concluído' ? 'text-emerald-600' :
                          order.status === 'Processando' ? 'text-amber-600' :
                          'text-red-600'
                        }`}>
                          {order.status}
                        </span>
                      </div>
                    </td>
                    <td className="px-10 py-8 text-right">
                      <button className="w-10 h-10 rounded-full flex items-center justify-center text-gray-300 hover:bg-white hover:text-[#2D1B14] hover:shadow-lg transition-all"><MoreVertical size={18} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}

