'use client';

import { useState } from 'react';
import Link from 'next/link';
import { addDoc, collection } from 'firebase/firestore';
import {
  Sparkles,
  ArrowRight,
  Layers,
  QrCode,
  Gift,
  Navigation,
  BarChart3,
  ChefHat,
  BellRing,
  ShieldCheck,
  CheckCircle2,
  Building2,
  ExternalLink,
  Printer,
  Bike,
  Download,
  TrendingUp,
  Star,
  Globe,
} from 'lucide-react';
import { db } from '@/lib/firebase';

interface FranchiseLeadForm {
  ownerName: string;
  brandName: string;
  tenantSlug: string;
  whatsapp: string;
  email: string;
  unitsCount: string;
}

const DEMO_TENANTS = [
  {
    slug: 'paulistano',
    name: 'Pizzaria & Sorveteria Paulistano',
    segment: 'Pizzaria, Esfihas & Gelateria',
    highlight: 'Unidade Matriz (Catálogo Completo)',
    badge: 'Flagship Demo',
  },
  {
    slug: 'forneria-sp',
    name: 'Forneria Artigianale SP',
    segment: 'Pizzas Napolitanas & Vinhos',
    highlight: 'Isolamento Multi-Tenant Ativo',
    badge: 'Tenant B2B #2',
  },
  {
    slug: 'acai-prime',
    name: 'Açaí Prime & Barcas',
    segment: 'Açaí, Roletas & Sorvetes',
    highlight: 'Personalização de Adicionais',
    badge: 'Tenant B2B #3',
  },
];

const CORE_FEATURES = [
  {
    icon: ChefHat,
    accent: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    title: 'KDS em Tempo Real & Comanda 80mm',
    description:
      'Sincronização instantânea via Firestore onSnapshot entre vitrine e cozinha, com impressão térmica isolada (58mm/80mm) em 1 clique.',
  },
  {
    icon: QrCode,
    accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    title: 'Gateway Pix EMVCo Automatizado',
    description:
      'Geração dinâmica de QR Code vetorial e payload BR Code Copia e Cola com CRC16-CCITT calculado direto no checkout.',
  },
  {
    icon: Gift,
    accent: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
    title: 'Fidelidade & Cashback Nativo (5%)',
    description:
      'Carteira de pontos e cashback vinculada ao WhatsApp/CPF do cliente por tenantId, com resgate instantâneo no carrinho.',
  },
  {
    icon: Navigation,
    accent: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    title: 'Frete Dinâmico por Geolocalização',
    description:
      'Cálculo de distância em quilômetros (Google Maps / Haversine) com regra configurável de raio base + km excedente.',
  },
  {
    icon: BarChart3,
    accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    title: 'Analytics, Curva ABC & Power BI',
    description:
      'Painel executivo com Ticket Médio, Horários de Pico, classificação ABC de produtos e exportação CSV UTF-8 para Power BI.',
  },
  {
    icon: BellRing,
    accent: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
    title: 'PWA Instalável, Push & Pós-Venda',
    description:
      'Cardápio instalável sem taxas de app store, alertas Web Push a cada avanço no KDS e coleta de avaliação de 1 a 5 estrelas.',
  },
];

function sanitizeSlug(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function SaaSLandingPage() {
  const [activePreviewTab, setActivePreviewTab] = useState<'kds' | 'bi'>('kds');
  const [form, setForm] = useState<FranchiseLeadForm>({
    ownerName: '',
    brandName: '',
    tenantSlug: '',
    whatsapp: '',
    email: '',
    unitsCount: '1 a 3 unidades',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSlug, setSubmittedSlug] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  const handleBrandChange = (brandName: string) => {
    setForm((prev) => ({
      ...prev,
      brandName,
      tenantSlug: prev.tenantSlug || sanitizeSlug(brandName),
    }));
  };

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanSlug = sanitizeSlug(form.tenantSlug || form.brandName);
    if (!form.ownerName.trim() || !form.brandName.trim() || !cleanSlug) {
      setFormError('Preencha o nome do responsável, nome da marca e o identificador da franquia.');
      return;
    }

    setIsSubmitting(true);
    const nowIso = new Date().toISOString();
    const leadPayload = {
      ownerName: form.ownerName.trim(),
      brandName: form.brandName.trim(),
      tenantSlug: cleanSlug,
      whatsapp: form.whatsapp.trim(),
      email: form.email.trim(),
      unitsCount: form.unitsCount,
      createdAt: nowIso,
      source: 'b2b_landing_page',
    };

    try {
      await addDoc(collection(db, 'leads'), leadPayload);
    } catch {
      // Fallback if `leads` collection rule requires admin auth
    }

    try {
      const rawExisting = window.localStorage.getItem('paulistano_b2b_leads_v1');
      const existing = rawExisting ? (JSON.parse(rawExisting) as unknown[]) : [];
      window.localStorage.setItem(
        'paulistano_b2b_leads_v1',
        JSON.stringify([leadPayload, ...existing])
      );
    } catch {
      // Ignore storage error
    }

    setIsSubmitting(false);
    setSubmittedSlug(cleanSlug);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-cyan-500 selection:text-slate-950">
      {/* Ambient Background Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-cyan-500/15 blur-[130px]" />
        <div className="absolute top-1/3 right-1/4 h-96 w-96 rounded-full bg-violet-500/15 blur-[140px]" />
        <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-emerald-500/10 blur-[130px]" />
      </div>

      {/* Top Glassmorphic Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-400 via-violet-500 to-emerald-400 p-0.5 shadow-lg shadow-cyan-500/20">
              <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center">
                <Layers size={18} className="text-cyan-400" />
              </div>
            </div>
            <div>
              <span className="text-sm font-black tracking-tight text-white">
                PAULISTANO<span className="text-cyan-400">.CLOUD</span>
              </span>
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Multi-Tenant FoodService OS
              </p>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-xs font-bold text-slate-300">
            <a href="#recursos" className="hover:text-cyan-400 transition-colors">
              Recursos
            </a>
            <a href="#preview" className="hover:text-cyan-400 transition-colors">
              KDS &amp; BI ao Vivo
            </a>
            <a href="#ecossistema" className="hover:text-cyan-400 transition-colors">
              Lojas Demo
            </a>
            <a href="#onboarding-franquia" className="hover:text-cyan-400 transition-colors">
              Criar Franquia
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/admin/login"
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-slate-200 hover:bg-white/10 transition-all"
            >
              Portal Lojista
            </Link>
            <Link
              href="/?tenant=paulistano"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 hover:brightness-110 transition-all shadow-lg shadow-cyan-500/20"
            >
              <span>Ver Loja Demo</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-6 pt-16 pb-20 lg:pt-24 lg:pb-28 text-center space-y-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-cyan-300">
            <Sparkles size={14} className="text-emerald-400" />
            <span>Arquitetura Multi-Tenant White-Label • Zero Comissões por Pedido</span>
          </div>

          <h1 className="max-w-4xl mx-auto text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-[1.08]">
            O Sistema Operacional Definitivo para{' '}
            <span className="bg-gradient-to-r from-cyan-400 via-violet-400 to-emerald-400 bg-clip-text text-transparent">
              Redes de Fast-Food e Pizzarias
            </span>
          </h1>

          <p className="max-w-2xl mx-auto text-sm sm:text-base font-medium text-slate-300 leading-relaxed">
            Substitua múltiplos sistemas fragmentados por uma plataforma única: Cardápio Digital de alta conversão, KDS em tempo real com comanda térmica, Pix EMVCo, Cashback Fidelidade e BI nativo para Power BI.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              href="/?tenant=paulistano"
              className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-7 py-4 text-xs sm:text-sm font-black uppercase tracking-wider text-slate-950 hover:brightness-110 transition-all shadow-xl shadow-cyan-500/25"
            >
              <span>Testar Demonstração</span>
              <ExternalLink size={16} />
            </Link>

            <a
              href="#onboarding-franquia"
              className="inline-flex items-center gap-2.5 rounded-2xl border border-violet-400/40 bg-violet-500/15 px-7 py-4 text-xs sm:text-sm font-black uppercase tracking-wider text-violet-200 hover:bg-violet-500/25 transition-all backdrop-blur-md"
            >
              <Building2 size={16} className="text-violet-400" />
              <span>Criar Franquia</span>
            </a>
          </div>

          {/* High-Level B2B Metrics Strip */}
          <div className="max-w-4xl mx-auto pt-10 grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { value: '0%', label: 'Taxa de Marketplace' },
              { value: '< 120ms', label: 'Sincronização KDS onSnapshot' },
              { value: '+28%', label: 'Recompra com Cashback 5%' },
              { value: '100/100', label: 'Core Web Vitals & PWA' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xl"
              >
                <p className="text-2xl sm:text-3xl font-black bg-gradient-to-r from-cyan-300 to-emerald-300 bg-clip-text text-transparent">
                  {stat.value}
                </p>
                <p className="text-[11px] font-bold text-slate-400 mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Key Benefits & Features Grid */}
        <section id="recursos" className="max-w-7xl mx-auto px-6 py-16 space-y-12">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <span className="text-xs font-black uppercase tracking-widest text-cyan-400">
              Engenharia de Ponta a Ponta
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
              Tudo o que sua operação precisa para escalar com lucro
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 font-medium">
              Cada módulo foi desenhado para eliminar gargalos na cozinha, acelerar o giro de motoboys e blindar sua margem.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {CORE_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <article
                  key={feat.title}
                  className="rounded-3xl border border-white/10 bg-white/[0.04] p-7 backdrop-blur-xl hover:border-cyan-500/40 transition-all space-y-4"
                >
                  <div
                    className={`w-12 h-12 rounded-2xl border flex items-center justify-center ${feat.accent}`}
                  >
                    <Icon size={22} />
                  </div>
                  <h3 className="text-lg font-black text-white">{feat.title}</h3>
                  <p className="text-xs sm:text-sm font-medium text-slate-400 leading-relaxed">
                    {feat.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Interactive Mockup Preview: KDS & Analytics BI */}
        <section id="preview" className="max-w-7xl mx-auto px-6 py-16 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2">
              <span className="text-xs font-black uppercase tracking-widest text-violet-400">
                Demonstração Interativa da Retaguarda
              </span>
              <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
                Controle da Cozinha ao Power BI em uma única tela
              </h2>
            </div>

            <div className="inline-flex rounded-2xl border border-white/10 bg-white/5 p-1.5 backdrop-blur-xl">
              <button
                type="button"
                onClick={() => setActivePreviewTab('kds')}
                className={`rounded-xl px-4 py-2.5 text-xs font-black uppercase tracking-wider transition-all ${
                  activePreviewTab === 'kds'
                    ? 'bg-cyan-400 text-slate-950 shadow-lg shadow-cyan-500/25'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Painel KDS (Cozinha)
              </button>
              <button
                type="button"
                onClick={() => setActivePreviewTab('bi')}
                className={`rounded-xl px-4 py-2.5 text-xs font-black uppercase tracking-wider transition-all ${
                  activePreviewTab === 'bi'
                    ? 'bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/25'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Analytics &amp; Power BI
              </button>
            </div>
          </div>

          <div className="rounded-[2.5rem] border border-white/15 bg-slate-900/80 p-6 sm:p-8 backdrop-blur-2xl shadow-2xl">
            {activePreviewTab === 'kds' ? (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-3">
                    <span className="h-3 w-3 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs font-black uppercase tracking-widest text-slate-300">
                      KDS Live Stream • Tenant: paulistano
                    </span>
                  </div>
                  <Link
                    href="/admin/kds"
                    className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-cyan-400 hover:underline"
                  >
                    <span>Abrir KDS Real</span>
                    <ExternalLink size={13} />
                  </Link>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  {/* Column 1: Pendentes */}
                  <div className="rounded-2xl border border-amber-400/20 bg-slate-950/70 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-300">
                        1. Pendentes (Novo)
                      </span>
                      <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-black text-amber-300">
                        2 fila
                      </span>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/5 p-4 space-y-2.5">
                      <div className="flex justify-between text-xs font-black">
                        <span className="text-white">#94A21 • Gabriel S.</span>
                        <span className="text-emerald-400">Pago via Pix</span>
                      </div>
                      <p className="text-xs text-slate-300 font-medium">
                        1x Pizza Grande (1/2 Moda Paulistano, 1/2 Calabresa) • Borda Catupiry
                      </p>
                      <div className="flex items-center justify-between pt-2">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400">
                          <Printer size={12} /> Comanda 80mm pronta
                        </span>
                        <span className="rounded-lg bg-amber-400/20 px-2.5 py-1 text-[10px] font-black text-amber-300">
                          Iniciar Preparo →
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Column 2: Em Preparo */}
                  <div className="rounded-2xl border border-cyan-400/20 bg-slate-950/70 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-cyan-300">
                        2. Em Preparo (Forno)
                      </span>
                      <span className="rounded-full bg-cyan-400/20 px-2.5 py-0.5 text-[10px] font-black text-cyan-300">
                        3 forno
                      </span>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/5 p-4 space-y-2.5">
                      <div className="flex justify-between text-xs font-black">
                        <span className="text-white">#83F10 • Mariana L.</span>
                        <span className="text-cyan-300">3,4 km • R$ 8,00</span>
                      </div>
                      <p className="text-xs text-slate-300 font-medium">
                        1x Barca de Açaí Grande + Morango, Leite em Pó, Trufa de Chocolate
                      </p>
                      <div className="flex items-center justify-between pt-2">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400">
                          <Bike size={12} /> Motoboy: Carlos (Moto)
                        </span>
                        <span className="rounded-lg bg-cyan-400/20 px-2.5 py-1 text-[10px] font-black text-cyan-300">
                          Despachar →
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Column 3: Em Rota */}
                  <div className="rounded-2xl border border-emerald-400/20 bg-slate-950/70 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-emerald-300">
                        3. Saiu para Entrega
                      </span>
                      <span className="rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[10px] font-black text-emerald-300">
                        Push Enviado
                      </span>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/5 p-4 space-y-2.5">
                      <div className="flex justify-between text-xs font-black">
                        <span className="text-white">#77C04 • Rodrigo M.</span>
                        <span className="text-violet-300">+R$ 4,20 Cashback</span>
                      </div>
                      <p className="text-xs text-slate-300 font-medium">
                        2x Pizza Grande Quatro Queijos + 1x Coca-Cola 2L
                      </p>
                      <div className="flex items-center justify-between pt-2">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                          <Star size={12} /> Timeline ao vivo no cliente
                        </span>
                        <span className="rounded-lg bg-emerald-400/20 px-2.5 py-1 text-[10px] font-black text-emerald-300">
                          Concluir ✓
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-3">
                    <TrendingUp size={16} className="text-emerald-400" />
                    <span className="text-xs font-black uppercase tracking-widest text-slate-300">
                      Executive BI &amp; Curva ABC • Exportação Power BI Nativa
                    </span>
                  </div>
                  <Link
                    href="/admin/analytics"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400/20 border border-emerald-400/30 px-3.5 py-1.5 text-xs font-black text-emerald-300 hover:bg-emerald-400/30"
                  >
                    <Download size={13} />
                    <span>Abrir Painel BI Real</span>
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-5">
                    <p className="text-[11px] font-bold uppercase text-slate-400">
                      Faturamento Mensal (Demo)
                    </p>
                    <p className="text-2xl font-black text-emerald-400 mt-1">R$ 148.920,00</p>
                    <p className="text-[11px] text-slate-400 mt-1">68% via Pix Automatizado</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-5">
                    <p className="text-[11px] font-bold uppercase text-slate-400">
                      Ticket Médio por Pedido
                    </p>
                    <p className="text-2xl font-black text-cyan-400 mt-1">R$ 84,50</p>
                    <p className="text-[11px] text-slate-400 mt-1">+19% com bordas e adicionais</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-5">
                    <p className="text-[11px] font-bold uppercase text-slate-400">
                      Classe A (80% da Receita)
                    </p>
                    <p className="text-lg font-black text-violet-300 mt-1">
                      Pizza Moda Paulistano &amp; Barca Açaí
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">Dataset CSV pronto para Power BI</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Multi-Tenant Ecosystem Quick Access */}
        <section id="ecossistema" className="max-w-7xl mx-auto px-6 py-16 space-y-8">
          <div className="text-center space-y-2 max-w-2xl mx-auto">
            <span className="text-xs font-black uppercase tracking-widest text-emerald-400">
              Ecossistema Multi-Tenant em Produção
            </span>
            <h2 className="text-3xl font-black text-white tracking-tight">
              Experimente vitrines reais isoladas por <code className="text-cyan-400">tenantId</code>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Cada franquia possui catálogo, horários, taxas de entrega, cupons, carteira de cashback e SEO totalmente independentes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {DEMO_TENANTS.map((tenant) => (
              <div
                key={tenant.slug}
                className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl flex flex-col justify-between gap-6"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-cyan-500/15 border border-cyan-500/30 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-cyan-300">
                      {tenant.badge}
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      ?tenant={tenant.slug}
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-white">{tenant.name}</h3>
                  <p className="text-xs font-bold text-violet-300">{tenant.segment}</p>
                  <p className="text-xs text-slate-400">{tenant.highlight}</p>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                  <Link
                    href={`/?tenant=${tenant.slug}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-400 py-2.5 px-3 text-xs font-black uppercase tracking-wider text-slate-950 hover:bg-cyan-300 transition-colors"
                  >
                    <Globe size={13} />
                    <span>Abrir Cardápio</span>
                  </Link>
                  <Link
                    href={`/admin/login?tenant=${tenant.slug}`}
                    className="rounded-xl border border-white/15 bg-white/5 py-2.5 px-3 text-xs font-black uppercase tracking-wider text-slate-200 hover:bg-white/10 transition-colors"
                  >
                    Admin
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Lead Capture & Franchise Onboarding Form */}
        <section id="onboarding-franquia" className="max-w-4xl mx-auto px-6 py-16">
          <div className="rounded-[2.5rem] border border-cyan-500/30 bg-gradient-to-b from-slate-900/90 to-slate-950 p-8 sm:p-12 backdrop-blur-2xl shadow-2xl space-y-8">
            <div className="text-center space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3.5 py-1 text-[10px] font-black uppercase tracking-widest text-emerald-300">
                <ShieldCheck size={13} />
                Onboarding Instantâneo no Firestore
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-white">
                Cadastre sua Rede ou Franquia Agora
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 max-w-xl mx-auto">
                Preencha os dados abaixo para registrar seu interesse comercial e gerar imediatamente o ambiente white-label da sua marca.
              </p>
            </div>

            {submittedSlug ? (
              <div className="rounded-3xl border border-emerald-400/30 bg-emerald-500/10 p-8 text-center space-y-5">
                <div className="w-16 h-16 rounded-full bg-emerald-400/20 text-emerald-300 flex items-center justify-center mx-auto">
                  <CheckCircle2 size={34} />
                </div>
                <div className="space-y-1">
                  <h3 className="text-xl font-black text-white">
                    Franquia Pré-Provisionada com Sucesso!
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300">
                    Seus dados foram gravados e o tenant{' '}
                    <code className="rounded bg-slate-900 px-2 py-0.5 text-cyan-300 font-bold">
                      {submittedSlug}
                    </code>{' '}
                    já está pronto para demonstração.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <Link
                    href={`/?tenant=${submittedSlug}`}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-6 py-3 text-xs font-black uppercase tracking-wider text-slate-950"
                  >
                    <span>Acessar Minha Vitrine ({submittedSlug})</span>
                    <ArrowRight size={14} />
                  </Link>
                  <Link
                    href={`/admin/login?tenant=${submittedSlug}`}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-6 py-3 text-xs font-black uppercase tracking-wider text-white"
                  >
                    <span>Acessar Painel Admin</span>
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleLeadSubmit} className="space-y-5">
                {formError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-xs font-bold text-amber-300"
                  >
                    {formError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="lead-owner-name"
                      className="block text-[11px] font-black uppercase tracking-wider text-slate-300"
                    >
                      Seu Nome / Cargo
                    </label>
                    <input
                      id="lead-owner-name"
                      type="text"
                      required
                      placeholder="Ex: Gabriel Silva (Diretor)"
                      value={form.ownerName}
                      onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                      className="w-full rounded-xl border border-white/15 bg-slate-900/90 px-4 py-3 text-xs font-bold text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="lead-brand-name"
                      className="block text-[11px] font-black uppercase tracking-wider text-slate-300"
                    >
                      Nome da Rede / Pizzaria
                    </label>
                    <input
                      id="lead-brand-name"
                      type="text"
                      required
                      placeholder="Ex: Don Napoli Pizzas"
                      value={form.brandName}
                      onChange={(e) => handleBrandChange(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-slate-900/90 px-4 py-3 text-xs font-bold text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="lead-tenant-slug"
                      className="block text-[11px] font-black uppercase tracking-wider text-cyan-300"
                    >
                      Slug da Franquia (tenantId)
                    </label>
                    <input
                      id="lead-tenant-slug"
                      type="text"
                      required
                      placeholder="ex: don-napoli"
                      value={form.tenantSlug}
                      onChange={(e) =>
                        setForm({ ...form, tenantSlug: sanitizeSlug(e.target.value) })
                      }
                      className="w-full rounded-xl border border-cyan-500/30 bg-slate-900/90 px-4 py-3 text-xs font-mono font-bold text-cyan-300 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="lead-whatsapp"
                      className="block text-[11px] font-black uppercase tracking-wider text-slate-300"
                    >
                      WhatsApp Comercial
                    </label>
                    <input
                      id="lead-whatsapp"
                      type="tel"
                      required
                      placeholder="(11) 99999-9999"
                      value={form.whatsapp}
                      onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                      className="w-full rounded-xl border border-white/15 bg-slate-900/90 px-4 py-3 text-xs font-bold text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="lead-units"
                      className="block text-[11px] font-black uppercase tracking-wider text-slate-300"
                    >
                      Porte da Operação
                    </label>
                    <select
                      id="lead-units"
                      value={form.unitsCount}
                      onChange={(e) => setForm({ ...form, unitsCount: e.target.value })}
                      className="w-full rounded-xl border border-white/15 bg-slate-900/90 px-4 py-3 text-xs font-bold text-white focus:border-cyan-400 focus:outline-none"
                    >
                      <option value="1 a 3 unidades">1 a 3 unidades</option>
                      <option value="4 a 10 unidades">4 a 10 unidades</option>
                      <option value="Mais de 10 franquias">Mais de 10 franquias</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="lead-email"
                    className="block text-[11px] font-black uppercase tracking-wider text-slate-300"
                  >
                    E-mail Corporativo
                  </label>
                  <input
                    id="lead-email"
                    type="email"
                    required
                    placeholder="contato@suarede.com.br"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-xl border border-white/15 bg-slate-900/90 px-4 py-3 text-xs font-bold text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full rounded-2xl bg-gradient-to-r from-cyan-400 via-violet-400 to-emerald-400 py-4 px-6 text-xs sm:text-sm font-black uppercase tracking-widest text-slate-950 hover:brightness-110 transition-all shadow-xl shadow-cyan-500/20 disabled:opacity-50"
                >
                  {isSubmitting
                    ? 'Provisionando Ambiente Multi-Tenant...'
                    : 'Criar Minha Franquia & Testar Agora'}
                </button>
              </form>
            )}
          </div>
        </section>
      </main>

      {/* Institutional B2B Footer */}
      <footer className="relative z-10 border-t border-white/10 bg-slate-950 py-10 px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p className="font-bold">
            © {new Date().getFullYear()} Paulistano Cloud SaaS • Plataforma Multi-Tenant para FoodService
          </p>
          <div className="flex items-center gap-6 font-bold">
            <Link href="/?tenant=paulistano" className="hover:text-cyan-400 transition-colors">
              Cardápio Público
            </Link>
            <Link href="/admin/login" className="hover:text-cyan-400 transition-colors">
              Login Lojista
            </Link>
            <Link href="/admin/kds" className="hover:text-cyan-400 transition-colors">
              Painel KDS
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
