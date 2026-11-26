'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  BarChart3,
  DollarSign,
  ShoppingBag,
  TrendingUp,
  CreditCard,
  Download,
  Award,
  AlertCircle,
  RefreshCw,
  Clock,
} from 'lucide-react';
import {
  db,
  DEFAULT_TENANT_ID,
  resolveTenantId,
  matchesTenant,
} from '@/lib/firebase';
import {
  type KdsOrder,
  type KdsOrderItem,
  type OrderStatus,
} from '@/components/admin/kds-board';

interface AbcProductRow {
  name: string;
  quantitySold: number;
  revenueCents: number;
  sharePercent: number;
  cumulativePercent: number;
  classification: 'A' | 'B' | 'C';
}

interface PaymentMethodStat {
  key: 'pix' | 'card' | 'cash' | 'other';
  label: string;
  count: number;
  revenueCents: number;
  sharePercent: number;
}

const formatBRL = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

function normalizeStatus(raw: unknown): OrderStatus {
  if (typeof raw !== 'string') return 'pending';
  const v = raw.trim().toLowerCase();
  if (v === 'preparing' || v === 'em_preparo' || v === 'em preparo') return 'preparing';
  if (v === 'out_for_delivery' || v === 'delivering' || v === 'saiu_para_entrega') {
    return 'out_for_delivery';
  }
  if (v === 'delivered' || v === 'completed' || v === 'entregue') return 'delivered';
  if (v === 'cancelled' || v === 'cancelado') return 'cancelled';
  return 'pending';
}

function parseOrderDate(raw: unknown): Date {
  if (!raw) return new Date(0);
  if (raw instanceof Date) return raw;
  if (
    typeof raw === 'object' &&
    raw !== null &&
    'toDate' in raw &&
    typeof (raw as { toDate: () => Date }).toDate === 'function'
  ) {
    return (raw as { toDate: () => Date }).toDate();
  }
  if (
    typeof raw === 'object' &&
    raw !== null &&
    'seconds' in raw &&
    typeof (raw as { seconds: number }).seconds === 'number'
  ) {
    return new Date((raw as { seconds: number }).seconds * 1000);
  }
  if (typeof raw === 'string' || typeof raw === 'number') {
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date(0);
}

function parseItems(raw: unknown): KdsOrderItem[] {
  if (!Array.isArray(raw)) return [];
  const items: KdsOrderItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const name =
      typeof obj.name === 'string' && obj.name.trim()
        ? obj.name.trim()
        : typeof obj.product_name === 'string' && obj.product_name.trim()
        ? obj.product_name.trim()
        : 'Item do Cardápio';
    const quantity = typeof obj.quantity === 'number' && obj.quantity > 0 ? obj.quantity : 1;
    const price =
      typeof obj.price === 'number' && Number.isFinite(obj.price)
        ? obj.price
        : typeof obj.price_at_time === 'number' && Number.isFinite(obj.price_at_time)
        ? obj.price_at_time
        : 0;
    const flavors = Array.isArray(obj.flavors)
      ? obj.flavors.filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
      : undefined;

    items.push({
      id: typeof obj.id === 'string' ? obj.id : undefined,
      name,
      quantity,
      price,
      flavors,
    });
  }
  return items;
}

function classifyPaymentMethod(rawMethod: string): 'pix' | 'card' | 'cash' | 'other' {
  const normalized = rawMethod.toLowerCase();
  if (normalized.includes('pix')) return 'pix';
  if (
    normalized.includes('cart') ||
    normalized.includes('cred') ||
    normalized.includes('deb')
  ) {
    return 'card';
  }
  if (normalized.includes('dinheiro') || normalized.includes('espécie')) return 'cash';
  return 'other';
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function AnalyticsDashboard() {
  const [tenantId, setTenantId] = useState<string>(DEFAULT_TENANT_ID);
  const [orders, setOrders] = useState<KdsOrder[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const activeTenant = resolveTenantId();
    setTenantId(activeTenant);
    setStatus('loading');
    setErrorMessage('');

    const unsub = onSnapshot(
      collection(db, 'orders'),
      (snapshot) => {
        const loaded: KdsOrder[] = snapshot.docs
          .filter((docSnap) =>
            matchesTenant((docSnap.data() as Record<string, unknown>).tenantId, activeTenant)
          )
          .map((docSnap) => {
            const data = docSnap.data() as Record<string, unknown>;
            const items = parseItems(data.items);
            const fallbackSubtotal = items.reduce((acc, i) => acc + i.price * i.quantity, 0);
            const total =
              typeof data.total === 'number' && Number.isFinite(data.total)
                ? data.total
                : fallbackSubtotal;

            return {
              id: docSnap.id,
              tenantId:
                typeof data.tenantId === 'string' && data.tenantId.trim()
                  ? data.tenantId
                  : activeTenant,
              customerName:
                typeof data.customerName === 'string' && data.customerName.trim()
                  ? data.customerName
                  : typeof data.customer_name === 'string' && data.customer_name.trim()
                  ? data.customer_name
                  : 'Cliente Delivery',
              neighborhood:
                typeof data.neighborhood === 'string' && data.neighborhood.trim()
                  ? data.neighborhood
                  : 'Balcão / Não informado',
              deliveryFee:
                typeof data.deliveryFee === 'number' && Number.isFinite(data.deliveryFee)
                  ? data.deliveryFee
                  : 0,
              paymentMethod:
                typeof data.paymentMethod === 'string' && data.paymentMethod.trim()
                  ? data.paymentMethod
                  : typeof data.payment_method === 'string' && data.payment_method.trim()
                  ? data.payment_method
                  : 'A confirmar',
              items,
              total,
              status: normalizeStatus(data.status),
              createdAt: parseOrderDate(data.createdAt ?? data.created_at),
              courierName:
                typeof data.courierName === 'string' && data.courierName.trim()
                  ? data.courierName
                  : typeof data.deliveredByCourierName === 'string' &&
                    data.deliveredByCourierName.trim()
                  ? data.deliveredByCourierName
                  : undefined,
            };
          });

        loaded.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        setOrders(loaded);
        setStatus('ready');
      },
      (err) => {
        console.error('[Analytics] Erro ao carregar pedidos:', err);
        setErrorMessage(
          'Não foi possível carregar os dados analíticos de pedidos do Firestore.'
        );
        setStatus('error');
      }
    );

    return () => unsub();
  }, [reloadKey]);

  const validOrders = useMemo(
    () => orders.filter((o) => o.status !== 'cancelled'),
    [orders]
  );

  const totalRevenueCents = useMemo(
    () => validOrders.reduce((acc, o) => acc + o.total, 0),
    [validOrders]
  );

  const totalOrdersCount = validOrders.length;

  const averageTicketCents = useMemo(
    () => (totalOrdersCount > 0 ? Math.round(totalRevenueCents / totalOrdersCount) : 0),
    [totalRevenueCents, totalOrdersCount]
  );

  const paymentStats = useMemo<PaymentMethodStat[]>(() => {
    const buckets: Record<
      'pix' | 'card' | 'cash' | 'other',
      { label: string; count: number; revenueCents: number }
    > = {
      pix: { label: 'Pix', count: 0, revenueCents: 0 },
      card: { label: 'Cartão', count: 0, revenueCents: 0 },
      cash: { label: 'Dinheiro', count: 0, revenueCents: 0 },
      other: { label: 'Outros / A confirmar', count: 0, revenueCents: 0 },
    };

    for (const order of validOrders) {
      const key = classifyPaymentMethod(order.paymentMethod);
      buckets[key].count += 1;
      buckets[key].revenueCents += order.total;
    }

    return (['pix', 'card', 'cash', 'other'] as const).map((key) => ({
      key,
      label: buckets[key].label,
      count: buckets[key].count,
      revenueCents: buckets[key].revenueCents,
      sharePercent:
        totalOrdersCount > 0
          ? Math.round((buckets[key].count / totalOrdersCount) * 100)
          : 0,
    }));
  }, [validOrders, totalOrdersCount]);

  const abcCurve = useMemo<AbcProductRow[]>(() => {
    const productMap = new Map<string, { quantitySold: number; revenueCents: number }>();

    for (const order of validOrders) {
      for (const item of order.items) {
        const displayKey =
          item.flavors && item.flavors.length > 0
            ? `${item.name} (${item.flavors.join(' / ')})`
            : item.name;
        const current = productMap.get(displayKey) ?? { quantitySold: 0, revenueCents: 0 };
        current.quantitySold += item.quantity;
        current.revenueCents += item.price * item.quantity;
        productMap.set(displayKey, current);
      }
    }

    const sorted = Array.from(productMap.entries())
      .map(([name, stats]) => ({ name, ...stats }))
      .sort((a, b) => b.revenueCents - a.revenueCents || b.quantitySold - a.quantitySold);

    const totalItemsRevenue = sorted.reduce((acc, row) => acc + row.revenueCents, 0);
    let cumulative = 0;

    return sorted.map((row) => {
      const sharePercent =
        totalItemsRevenue > 0 ? (row.revenueCents / totalItemsRevenue) * 100 : 0;
      cumulative += sharePercent;
      const classification: 'A' | 'B' | 'C' =
        cumulative <= 80 ? 'A' : cumulative <= 95 ? 'B' : 'C';

      return {
        name: row.name,
        quantitySold: row.quantitySold,
        revenueCents: row.revenueCents,
        sharePercent: Number(sharePercent.toFixed(1)),
        cumulativePercent: Number(Math.min(100, cumulative).toFixed(1)),
        classification,
      };
    });
  }, [validOrders]);

  const peakHours = useMemo(() => {
    const hourCounts = new Map<string, { hourLabel: string; count: number; revenueCents: number }>();
    for (const order of validOrders) {
      if (order.createdAt.getTime() <= 0) continue;
      const h = order.createdAt.getHours().toString().padStart(2, '0');
      const hourLabel = `${h}:00 – ${h}:59`;
      const existing = hourCounts.get(hourLabel) ?? { hourLabel, count: 0, revenueCents: 0 };
      existing.count += 1;
      existing.revenueCents += order.total;
      hourCounts.set(hourLabel, existing);
    }
    return Array.from(hourCounts.values())
      .sort((a, b) => b.count - a.count || b.revenueCents - a.revenueCents)
      .slice(0, 5);
  }, [validOrders]);

  const handleExportCsv = useCallback(() => {
    const headers = [
      'orderId',
      'tenantId',
      'date',
      'orderHour',
      'customerName',
      'neighborhood',
      'paymentMethod',
      'itemCount',
      'itemsSummary',
      'deliveryFee',
      'totalValue',
      'status',
      'courierName',
    ];

    const rows = orders.map((order) => {
      const itemCount = order.items.reduce((acc, i) => acc + i.quantity, 0);
      const itemsSummary = order.items
        .map((i) => {
          const flavorsText =
            i.flavors && i.flavors.length > 0 ? ` [${i.flavors.join('/')}]` : '';
          return `${i.quantity}x ${i.name}${flavorsText}`;
        })
        .join(' | ');
      const validDate =
        order.createdAt.getTime() > 0 ? order.createdAt : new Date();
      const dateIso = validDate.toISOString();
      const orderHour = `${validDate.getHours().toString().padStart(2, '0')}:00`;

      return [
        escapeCsvCell(order.id),
        escapeCsvCell(order.tenantId),
        escapeCsvCell(dateIso),
        escapeCsvCell(orderHour),
        escapeCsvCell(order.customerName),
        escapeCsvCell(order.neighborhood ?? 'Retirada no Balcão'),
        escapeCsvCell(order.paymentMethod),
        escapeCsvCell(itemCount),
        escapeCsvCell(itemsSummary),
        escapeCsvCell(((order.deliveryFee ?? 0) / 100).toFixed(2)),
        escapeCsvCell((order.total / 100).toFixed(2)),
        escapeCsvCell(order.status),
        escapeCsvCell(order.courierName ?? ''),
      ].join(',');
    });

    const csvContent = `\uFEFF${[headers.join(','), ...rows].join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.setAttribute('download', `dataset-powerbi-${tenantId}-${dateStamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [orders, tenantId]);

  if (status === 'loading') {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 rounded-3xl border border-gray-100 bg-white p-6 animate-pulse"
            />
          ))}
        </div>
        <div className="h-80 rounded-3xl border border-gray-100 bg-white p-6 animate-pulse" />
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div
        role="alert"
        className="rounded-3xl border border-red-100 bg-white p-12 text-center flex flex-col items-center justify-center gap-4 shadow-sm"
      >
        <AlertCircle size={28} className="text-[#ED1C24]" />
        <h3 className="text-lg font-black text-[#2D1B14]">Erro ao Carregar Analytics</h3>
        <p className="text-sm text-gray-500 max-w-md">{errorMessage}</p>
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#2D1B14] px-5 py-3 text-xs font-black uppercase tracking-widest text-white hover:bg-black"
        >
          <RefreshCw size={14} />
          Tentar novamente
        </button>
      </div>
    );
  }

  const topPaymentMethod = [...paymentStats].sort((a, b) => b.count - a.count)[0];

  return (
    <div className="space-y-8">
      {/* Top Action Bar with Power BI CSV Export */}
      <div className="rounded-[2rem] border border-gray-100 bg-white p-6 sm:p-8 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-[#ED1C24] flex items-center justify-center">
            <BarChart3 size={24} />
          </div>
          <div>
            <h3 className="text-xl font-black text-[#2D1B14]">
              Analytics &amp; Inteligência de Vendas
            </h3>
            <p className="text-xs font-medium text-gray-400">
              KPIs em tempo real e exportação relacional estruturada para Power BI (Unidade:{' '}
              <strong className="text-[#2D1B14] capitalize">{tenantId}</strong>)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2.5 rounded-2xl bg-[#2D1B14] px-6 py-4 text-xs font-black uppercase tracking-widest text-white shadow-xl hover:bg-black transition-all active:scale-95"
        >
          <Download size={16} className="text-[#F9A825]" />
          <span>Exportar Dataset (CSV para Power BI)</span>
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
        <article className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-widest text-gray-400">
              Faturamento Total
            </span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <DollarSign size={20} />
            </div>
          </div>
          <p className="text-2xl font-black text-[#2D1B14] tracking-tight">
            {formatBRL(totalRevenueCents)}
          </p>
          <p className="text-[11px] font-bold text-emerald-700">
            Pedidos válidos acumulados
          </p>
        </article>

        <article className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-widest text-gray-400">
              Total de Pedidos
            </span>
            <div className="w-10 h-10 rounded-xl bg-red-50 text-[#ED1C24] flex items-center justify-center">
              <ShoppingBag size={20} />
            </div>
          </div>
          <p className="text-2xl font-black text-[#2D1B14] tracking-tight">
            {totalOrdersCount}
          </p>
          <p className="text-[11px] font-bold text-gray-400">
            {orders.filter((o) => o.status === 'delivered').length} entregues •{' '}
            {orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled').length} em
            andamento
          </p>
        </article>

        <article className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-widest text-gray-400">
              Ticket Médio
            </span>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#F9A825] flex items-center justify-center">
              <TrendingUp size={20} />
            </div>
          </div>
          <p className="text-2xl font-black text-[#2D1B14] tracking-tight">
            {formatBRL(averageTicketCents)}
          </p>
          <p className="text-[11px] font-bold text-gray-400">
            Valor médio por pedido confirmado
          </p>
        </article>

        <article className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-widest text-gray-400">
              Meio Principal
            </span>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <CreditCard size={20} />
            </div>
          </div>
          <p className="text-2xl font-black text-[#2D1B14] tracking-tight truncate">
            {totalOrdersCount > 0 && topPaymentMethod ? topPaymentMethod.label : '—'}
          </p>
          <p className="text-[11px] font-bold text-gray-400">
            {totalOrdersCount > 0 && topPaymentMethod
              ? `${topPaymentMethod.sharePercent}% das transações (${topPaymentMethod.count})`
              : 'Aguardando pedidos'}
          </p>
        </article>
      </div>

      {/* Payment Breakdown + Curva ABC */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Payment Methods Share */}
        <section className="xl:col-span-5 rounded-[2rem] border border-gray-100 bg-white p-8 shadow-sm space-y-6">
          <div className="border-b border-gray-100 pb-4">
            <h4 className="text-lg font-black text-[#2D1B14]">
              Formas de Pagamento Utilizadas
            </h4>
            <p className="text-xs font-medium text-gray-400">
              Comparativo entre Pix, Cartão e Dinheiro
            </p>
          </div>

          <div className="space-y-4">
            {paymentStats.map((stat) => (
              <div key={stat.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-[#2D1B14]">{stat.label}</span>
                  <span className="text-gray-500">
                    {stat.count} ped. • <strong>{formatBRL(stat.revenueCents)}</strong> (
                    {stat.sharePercent}%)
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      stat.key === 'pix'
                        ? 'bg-emerald-500'
                        : stat.key === 'card'
                        ? 'bg-[#2D1B14]'
                        : stat.key === 'cash'
                        ? 'bg-amber-500'
                        : 'bg-gray-400'
                    }`}
                    style={{ width: `${Math.max(stat.count > 0 ? 6 : 0, stat.sharePercent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Peak Hours Section */}
          <div className="pt-4 border-t border-gray-100 space-y-3">
            <div className="flex items-center gap-2">
              <Clock size={15} className="text-[#ED1C24]" />
              <h5 className="text-xs font-black uppercase tracking-wider text-[#2D1B14]">
                Horários de Pico
              </h5>
            </div>
            {peakHours.length === 0 ? (
              <p className="text-xs text-gray-400 font-medium">
                Sem registros de horário suficientes.
              </p>
            ) : (
              <div className="space-y-2">
                {peakHours.map((slot) => (
                  <div
                    key={slot.hourLabel}
                    className="flex items-center justify-between rounded-xl bg-gray-50 px-3.5 py-2 text-xs font-bold"
                  >
                    <span className="text-[#2D1B14]">{slot.hourLabel}</span>
                    <span className="text-gray-500">
                      {slot.count} ped. • <strong className="text-[#2D1B14]">{formatBRL(slot.revenueCents)}</strong>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Curva ABC Table */}
        <section className="xl:col-span-7 rounded-[2rem] border border-gray-100 bg-white p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 text-[#F9A825] flex items-center justify-center">
                <Award size={20} />
              </div>
              <div>
                <h4 className="text-lg font-black text-[#2D1B14]">
                  Curva ABC de Produtos e Sabores
                </h4>
                <p className="text-xs font-medium text-gray-400">
                  Ranking de participação no faturamento (A: até 80% • B: 80–95% • C: 95–100%)
                </p>
              </div>
            </div>
          </div>

          {abcCurve.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-200 p-12 text-center text-xs font-medium text-gray-400">
              Ainda não há itens vendidos registrados em `orders` para calcular a Curva ABC.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-100 text-[10px] font-black uppercase tracking-wider text-gray-400">
                    <th className="py-3 pr-3">Classe</th>
                    <th className="py-3 px-3">Produto / Sabor</th>
                    <th className="py-3 px-3 text-right">Qtd.</th>
                    <th className="py-3 px-3 text-right">Receita</th>
                    <th className="py-3 pl-3 text-right">% Acum.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 text-xs">
                  {abcCurve.slice(0, 15).map((row) => (
                    <tr key={row.name} className="hover:bg-gray-50/70">
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-[11px] font-black ${
                            row.classification === 'A'
                              ? 'bg-emerald-100 text-emerald-800'
                              : row.classification === 'B'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {row.classification}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-bold text-[#2D1B14]">{row.name}</td>
                      <td className="py-3 px-3 text-right font-black text-gray-600">
                        {row.quantitySold}
                      </td>
                      <td className="py-3 px-3 text-right font-black text-[#2D1B14]">
                        {formatBRL(row.revenueCents)}
                      </td>
                      <td className="py-3 pl-3 text-right font-bold text-gray-400">
                        {row.cumulativePercent}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
