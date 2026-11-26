'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import {
  Building2,
  Globe,
  TrendingUp,
  ShoppingBag,
  Layers,
  Power,
  Plus,
  ExternalLink,
  CheckCircle2,
  PauseCircle,
  Sparkles,
  DollarSign,
} from 'lucide-react';
import {
  db,
  DEFAULT_TENANT_ID,
  getFranchisesSettingsDocId,
  getHoursSettingsDocId,
} from '@/lib/firebase';

export type FranchiseOperationalStatus = 'active' | 'suspended';

export interface FranchiseRegistryItem {
  tenantId: string;
  name: string;
  city: string;
  managerEmail: string;
  status: FranchiseOperationalStatus;
  updatedAt: string;
}

interface RawOrderRecord {
  id: string;
  tenantId: string;
  totalCents: number;
  status: string;
}

const LOCAL_FRANCHISE_STORAGE_KEY = 'paulistano_franchises_master_v1';

const DEFAULT_FRANCHISES: FranchiseRegistryItem[] = [
  {
    tenantId: 'paulistano',
    name: 'Pizzaria & Sorveteria Paulistano (Matriz)',
    city: 'São Paulo - SP',
    managerEmail: 'admin@paulistano.com.br',
    status: 'active',
    updatedAt: '2026-11-01T12:00:00.000Z',
  },
  {
    tenantId: 'forneria-sp',
    name: 'Forneria Artigianale SP (Jardins)',
    city: 'São Paulo - SP',
    managerEmail: 'gestao@forneriasp.com.br',
    status: 'active',
    updatedAt: '2026-11-10T12:00:00.000Z',
  },
  {
    tenantId: 'acai-prime',
    name: 'Açaí Prime & Barcas (Zona Norte)',
    city: 'São Paulo - SP',
    managerEmail: 'operacao@acaiprime.com.br',
    status: 'active',
    updatedAt: '2026-11-12T12:00:00.000Z',
  },
];

const formatBRL = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

function sanitizeTenantSlug(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function parseFranchiseList(raw: unknown): FranchiseRegistryItem[] {
  if (!Array.isArray(raw)) return [];
  const parsed: FranchiseRegistryItem[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const tenantId =
      typeof obj.tenantId === 'string' ? sanitizeTenantSlug(obj.tenantId) : '';
    if (!tenantId) continue;

    parsed.push({
      tenantId,
      name:
        typeof obj.name === 'string' && obj.name.trim()
          ? obj.name.trim()
          : `Unidade ${tenantId.toUpperCase()}`,
      city:
        typeof obj.city === 'string' && obj.city.trim()
          ? obj.city.trim()
          : 'São Paulo - SP',
      managerEmail:
        typeof obj.managerEmail === 'string' && obj.managerEmail.trim()
          ? obj.managerEmail.trim()
          : `gestao@${tenantId}.com.br`,
      status: obj.status === 'suspended' ? 'suspended' : 'active',
      updatedAt:
        typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
          ? obj.updatedAt
          : new Date().toISOString(),
    });
  }

  return parsed;
}

function readLocalFranchises(): FranchiseRegistryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_FRANCHISE_STORAGE_KEY);
    if (!raw) return [];
    return parseFranchiseList(JSON.parse(raw));
  } catch {
    return [];
  }
}

function writeLocalFranchises(list: FranchiseRegistryItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_FRANCHISE_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage write error
  }
}

export default function SuperAdminFranchises() {
  const [registry, setRegistry] = useState<FranchiseRegistryItem[]>(DEFAULT_FRANCHISES);
  const [orders, setOrders] = useState<RawOrderRecord[]>([]);
  const [productCountByTenant, setProductCountByTenant] = useState<Record<string, number>>({});
  const [togglingTenantId, setTogglingTenantId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newCity, setNewCity] = useState('São Paulo - SP');
  const [newEmail, setNewEmail] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  useEffect(() => {
    const localSaved = readLocalFranchises();
    if (localSaved.length > 0) {
      setRegistry(localSaved);
    }

    // 1. Real-time subscription to master franchise settings
    const masterRef = doc(db, 'settings', getFranchisesSettingsDocId());
    const unsubMaster = onSnapshot(
      masterRef,
      (snap) => {
        const latestLocal = readLocalFranchises();
        const remoteList = snap.exists()
          ? parseFranchiseList((snap.data() as Record<string, unknown>).franchises)
          : [];

        const bySlug = new Map<string, FranchiseRegistryItem>();
        for (const unit of [...DEFAULT_FRANCHISES, ...remoteList, ...latestLocal]) {
          const existing = bySlug.get(unit.tenantId);
          if (
            !existing ||
            new Date(unit.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()
          ) {
            bySlug.set(unit.tenantId, unit);
          }
        }
        setRegistry([...bySlug.values()]);
      },
      () => {
        // Fallback to local registry
      }
    );

    // 2. Real-time subscription to all orders across all tenants
    const unsubOrders = onSnapshot(
      collection(db, 'orders'),
      (snap) => {
        const parsedOrders: RawOrderRecord[] = snap.docs.map((docSnap) => {
          const data = docSnap.data() as Record<string, unknown>;
          const tenantId =
            typeof data.tenantId === 'string' && data.tenantId.trim()
              ? sanitizeTenantSlug(data.tenantId)
              : DEFAULT_TENANT_ID;
          const totalCents =
            typeof data.total === 'number' && Number.isFinite(data.total) ? data.total : 0;
          const status =
            typeof data.status === 'string' ? data.status.toLowerCase() : 'pending';
          return {
            id: docSnap.id,
            tenantId,
            totalCents,
            status,
          };
        });
        setOrders(parsedOrders);
      },
      () => {
        // Ignore error
      }
    );

    // 3. Real-time subscription to products to count SKUs per tenant
    const unsubProducts = onSnapshot(
      collection(db, 'products'),
      (snap) => {
        const counts: Record<string, number> = {};
        for (const docSnap of snap.docs) {
          const data = docSnap.data() as Record<string, unknown>;
          const tenantId =
            typeof data.tenantId === 'string' && data.tenantId.trim()
              ? sanitizeTenantSlug(data.tenantId)
              : DEFAULT_TENANT_ID;
          counts[tenantId] = (counts[tenantId] ?? 0) + 1;
        }
        setProductCountByTenant(counts);
      },
      () => {
        // Ignore error
      }
    );

    return () => {
      unsubMaster();
      unsubOrders();
      unsubProducts();
    };
  }, []);

  // Merge registered franchises with any tenantIds discovered dynamically in orders/products
  const consolidatedFranchises = useMemo(() => {
    const bySlug = new Map<string, FranchiseRegistryItem>();
    for (const item of registry) {
      bySlug.set(item.tenantId, item);
    }

    for (const ord of orders) {
      if (!bySlug.has(ord.tenantId)) {
        bySlug.set(ord.tenantId, {
          tenantId: ord.tenantId,
          name: `Franquia ${ord.tenantId.toUpperCase()}`,
          city: 'São Paulo - SP',
          managerEmail: `gestao@${ord.tenantId}.com.br`,
          status: 'active',
          updatedAt: new Date().toISOString(),
        });
      }
    }

    return [...bySlug.values()].map((unit) => {
      const tenantOrders = orders.filter(
        (o) => o.tenantId === unit.tenantId && o.status !== 'cancelled'
      );
      const orderCount = tenantOrders.length;
      const revenueCents = tenantOrders.reduce((acc, o) => acc + o.totalCents, 0);
      const averageTicketCents = orderCount > 0 ? Math.round(revenueCents / orderCount) : 0;
      const skuCount = productCountByTenant[unit.tenantId] ?? 0;

      return {
        ...unit,
        orderCount,
        revenueCents,
        averageTicketCents,
        skuCount,
      };
    });
  }, [registry, orders, productCountByTenant]);

  const networkKpis = useMemo(() => {
    const totalFranchises = consolidatedFranchises.length;
    const activeFranchises = consolidatedFranchises.filter((f) => f.status === 'active').length;
    const suspendedFranchises = totalFranchises - activeFranchises;
    const totalOrders = consolidatedFranchises.reduce((acc, f) => acc + f.orderCount, 0);
    const totalRevenueCents = consolidatedFranchises.reduce(
      (acc, f) => acc + f.revenueCents,
      0
    );
    const networkAverageTicketCents =
      totalOrders > 0 ? Math.round(totalRevenueCents / totalOrders) : 0;

    return {
      totalFranchises,
      activeFranchises,
      suspendedFranchises,
      totalOrders,
      totalRevenueCents,
      networkAverageTicketCents,
    };
  }, [consolidatedFranchises]);

  const persistFranchises = async (nextList: FranchiseRegistryItem[], statusNote: string) => {
    setRegistry(nextList);
    writeLocalFranchises(nextList);
    setFeedbackMsg(statusNote);

    try {
      await setDoc(
        doc(db, 'settings', getFranchisesSettingsDocId()),
        {
          franchises: nextList,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch {
      // Saved in local cache if Firestore rule requires re-authentication
    }
  };

  const handleToggleFranchiseStatus = async (unit: FranchiseRegistryItem) => {
    if (togglingTenantId) return;
    setTogglingTenantId(unit.tenantId);

    const nextStatus: FranchiseOperationalStatus =
      unit.status === 'active' ? 'suspended' : 'active';
    const nowIso = new Date().toISOString();

    const nextList = consolidatedFranchises.map((item) =>
      item.tenantId === unit.tenantId
        ? {
            tenantId: item.tenantId,
            name: item.name,
            city: item.city,
            managerEmail: item.managerEmail,
            status: nextStatus,
            updatedAt: nowIso,
          }
        : {
            tenantId: item.tenantId,
            name: item.name,
            city: item.city,
            managerEmail: item.managerEmail,
            status: item.status,
            updatedAt: item.updatedAt,
          }
    );

    await persistFranchises(
      nextList,
      `Franquia "${unit.name}" (${unit.tenantId}) alterada para ${
        nextStatus === 'active' ? 'ATIVA' : 'SUSPENSA'
      }.`
    );

    // Sync tenant store operating mode (`force_closed` when suspended, `auto` when active)
    try {
      await setDoc(
        doc(db, 'settings', getHoursSettingsDocId(unit.tenantId)),
        {
          tenantId: unit.tenantId,
          mode: nextStatus === 'suspended' ? 'force_closed' : 'auto',
          updatedAt: nowIso,
        },
        { merge: true }
      );
    } catch {
      // Ignore if hours doc write fails
    }

    setTogglingTenantId(null);
  };

  const handleCreateFranchise = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = sanitizeTenantSlug(newSlug || newName);
    if (!newName.trim() || !slug) return;

    const nowIso = new Date().toISOString();
    const newUnit: FranchiseRegistryItem = {
      tenantId: slug,
      name: newName.trim(),
      city: newCity.trim() || 'São Paulo - SP',
      managerEmail: newEmail.trim() || `gestao@${slug}.com.br`,
      status: 'active',
      updatedAt: nowIso,
    };

    const nextList: FranchiseRegistryItem[] = [
      ...consolidatedFranchises
        .filter((f) => f.tenantId !== slug)
        .map((f) => ({
          tenantId: f.tenantId,
          name: f.name,
          city: f.city,
          managerEmail: f.managerEmail,
          status: f.status,
          updatedAt: f.updatedAt,
        })),
      newUnit,
    ];

    await persistFranchises(
      nextList,
      `Nova franquia "${newUnit.name}" (${slug}) provisionada e ativa na rede!`
    );

    setNewName('');
    setNewSlug('');
    setNewEmail('');
    setShowAddForm(false);
  };

  return (
    <div className="rounded-[2.5rem] bg-slate-950 text-slate-100 p-6 sm:p-10 shadow-2xl border border-white/10 space-y-8 relative overflow-hidden">
      {/* Ambient Glassmorphic Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden z-0"
      >
        <div className="absolute -top-24 left-1/4 h-72 w-72 rounded-full bg-cyan-500/15 blur-[110px]" />
        <div className="absolute top-1/3 right-10 h-72 w-72 rounded-full bg-violet-500/15 blur-[120px]" />
        <div className="absolute bottom-0 left-1/3 h-64 w-64 rounded-full bg-emerald-500/10 blur-[110px]" />
      </div>

      {/* Header */}
      <header className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-white/10 pb-8">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1 text-[10px] font-black uppercase tracking-widest text-cyan-300">
            <Sparkles size={13} className="text-emerald-400" />
            <span>Super Admin • Governança Multi-Tenant</span>
          </div>
          <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Painel Master de Franquias &amp; Rede
          </h3>
          <p className="text-xs sm:text-sm font-medium text-slate-400 max-w-2xl">
            Monitore o faturamento consolidado de todas as unidades, acompanhe o volume de pedidos por <code className="text-cyan-300">tenantId</code> e gerencie a ativação operacional em tempo real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-950 hover:brightness-110 transition-all shadow-lg shadow-cyan-500/20"
          >
            <Plus size={16} />
            <span>{showAddForm ? 'Fechar Cadastro' : 'Nova Franquia'}</span>
          </button>
        </div>
      </header>

      {feedbackMsg && (
        <div
          role="status"
          className="relative z-10 rounded-2xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-3 text-xs font-bold text-cyan-200 flex items-center justify-between gap-3 backdrop-blur-xl"
        >
          <span>{feedbackMsg}</span>
          <button
            type="button"
            onClick={() => setFeedbackMsg('')}
            className="text-[10px] font-black uppercase tracking-wider text-cyan-300 hover:underline"
          >
            Fechar
          </button>
        </div>
      )}

      {/* New Franchise Onboarding Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateFranchise}
          className="relative z-10 rounded-3xl border border-violet-400/30 bg-white/[0.04] p-6 backdrop-blur-xl space-y-4"
        >
          <h4 className="text-sm font-black uppercase tracking-wider text-violet-300 flex items-center gap-2">
            <Building2 size={16} />
            Provisionar Nova Unidade na Rede
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label
                htmlFor="super-franchise-name"
                className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1"
              >
                Nome Comercial da Unidade
              </label>
              <input
                id="super-franchise-name"
                type="text"
                required
                placeholder="Ex: Paulistano Moema"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  if (!newSlug) setNewSlug(sanitizeTenantSlug(e.target.value));
                }}
                className="w-full rounded-xl border border-white/15 bg-slate-900/90 px-3.5 py-2.5 text-xs font-bold text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="super-franchise-slug"
                className="block text-[10px] font-black uppercase tracking-wider text-cyan-300 mb-1"
              >
                Identificador (tenantId)
              </label>
              <input
                id="super-franchise-slug"
                type="text"
                required
                placeholder="ex: paulistano-moema"
                value={newSlug}
                onChange={(e) => setNewSlug(sanitizeTenantSlug(e.target.value))}
                className="w-full rounded-xl border border-cyan-500/30 bg-slate-900/90 px-3.5 py-2.5 text-xs font-mono font-bold text-cyan-300 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="super-franchise-city"
                className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1"
              >
                Cidade / UF
              </label>
              <input
                id="super-franchise-city"
                type="text"
                placeholder="São Paulo - SP"
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-900/90 px-3.5 py-2.5 text-xs font-bold text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="super-franchise-email"
                className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1"
              >
                E-mail do Gestor
              </label>
              <input
                id="super-franchise-email"
                type="email"
                placeholder="gestor@unidade.com.br"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-900/90 px-3.5 py-2.5 text-xs font-bold text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-6 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 hover:brightness-110 transition-all"
            >
              Confirmar &amp; Ativar Franquia
            </button>
          </div>
        </form>
      )}

      {/* Consolidated Network KPIs */}
      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              Faturamento Consolidado
            </span>
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-400/20 text-emerald-400 flex items-center justify-center">
              <DollarSign size={20} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-emerald-400">
            {formatBRL(networkKpis.totalRevenueCents)}
          </p>
          <p className="text-[11px] font-medium text-slate-400">
            Receita bruta somada de todas as unidades
          </p>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              Volume Total de Pedidos
            </span>
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/15 border border-cyan-400/20 text-cyan-400 flex items-center justify-center">
              <ShoppingBag size={20} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-cyan-300">
            {networkKpis.totalOrders}
          </p>
          <p className="text-[11px] font-medium text-slate-400">
            Pedidos processados na rede multi-tenant
          </p>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              Ticket Médio da Rede
            </span>
            <div className="w-10 h-10 rounded-2xl bg-violet-500/15 border border-violet-400/20 text-violet-400 flex items-center justify-center">
              <TrendingUp size={20} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-violet-300">
            {formatBRL(networkKpis.networkAverageTicketCents)}
          </p>
          <p className="text-[11px] font-medium text-slate-400">
            Média ponderada entre todas as franquias
          </p>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              Unidades da Rede
            </span>
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/15 border border-cyan-400/20 text-cyan-300 flex items-center justify-center">
              <Layers size={20} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-white">
            {networkKpis.activeFranchises}{' '}
            <span className="text-sm font-bold text-slate-400">
              / {networkKpis.totalFranchises} ativas
            </span>
          </p>
          <p className="text-[11px] font-medium text-slate-400">
            {networkKpis.suspendedFranchises} unidade(s) suspensa(s)
          </p>
        </div>
      </div>

      {/* Franchise Cards / Table */}
      <section className="relative z-10 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Building2 size={16} className="text-cyan-400" />
            Unidades &amp; Franquias Conectadas ({consolidatedFranchises.length})
          </h4>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {consolidatedFranchises.map((unit) => {
            const isActive = unit.status === 'active';
            const isToggling = togglingTenantId === unit.tenantId;

            return (
              <article
                key={unit.tenantId}
                className={`rounded-3xl border p-6 backdrop-blur-xl transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-6 ${
                  isActive
                    ? 'border-white/10 bg-white/[0.04] hover:border-cyan-500/40'
                    : 'border-violet-500/30 bg-violet-950/20 opacity-85'
                }`}
              >
                {/* Left: Identity & Status Badge */}
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-lg bg-slate-900 border border-cyan-500/30 px-2.5 py-0.5 text-xs font-mono font-bold text-cyan-300">
                      tenantId: {unit.tenantId}
                    </span>

                    {isActive ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-300">
                        <CheckCircle2 size={12} />
                        Operação Ativa
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/20 border border-violet-400/40 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-violet-200">
                        <PauseCircle size={12} />
                        Unidade Suspensa
                      </span>
                    )}
                  </div>

                  <h5 className="text-lg font-black text-white truncate">{unit.name}</h5>
                  <p className="text-xs font-medium text-slate-400">
                    {unit.city} • Gestor: <span className="text-slate-300">{unit.managerEmail}</span> •{' '}
                    <span className="text-cyan-300">{unit.skuCount} produtos no catálogo</span>
                  </p>
                </div>

                {/* Middle: Financial & Operational Metrics */}
                <div className="grid grid-cols-3 gap-4 sm:gap-6 border-t lg:border-t-0 border-white/10 pt-4 lg:pt-0">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Pedidos
                    </p>
                    <p className="text-base sm:text-lg font-black text-cyan-300">
                      {unit.orderCount}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Faturamento
                    </p>
                    <p className="text-base sm:text-lg font-black text-emerald-400">
                      {formatBRL(unit.revenueCents)}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Ticket Médio
                    </p>
                    <p className="text-base sm:text-lg font-black text-violet-300">
                      {formatBRL(unit.averageTicketCents)}
                    </p>
                  </div>
                </div>

                {/* Right: Actions & Active/Suspended Toggle */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    href={`/?tenant=${unit.tenantId}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-black uppercase tracking-wider text-slate-200 hover:bg-white/10 transition-colors"
                  >
                    <Globe size={13} className="text-cyan-400" />
                    <span>Vitrine</span>
                    <ExternalLink size={11} />
                  </Link>

                  <button
                    type="button"
                    disabled={isToggling}
                    onClick={() => handleToggleFranchiseStatus(unit)}
                    aria-pressed={isActive}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-black uppercase tracking-wider transition-all disabled:opacity-50 ${
                      isActive
                        ? 'border border-violet-400/40 bg-violet-500/15 text-violet-200 hover:bg-violet-500/25'
                        : 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20'
                    }`}
                  >
                    <Power size={13} />
                    <span>
                      {isToggling
                        ? 'Salvando...'
                        : isActive
                        ? 'Suspender Franquia'
                        : 'Reativar Franquia'}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
