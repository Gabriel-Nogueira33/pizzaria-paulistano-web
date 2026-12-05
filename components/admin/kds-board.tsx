'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Clock,
  ChefHat,
  Truck,
  CheckCircle2,
  CreditCard,
  User,
  Phone,
  MapPin,
  MessageCircle,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  Flame,
  ClipboardList,
  Printer,
  Bike,
} from 'lucide-react';
import {
  db,
  DEFAULT_TENANT_ID,
  resolveTenantId,
  matchesTenant,
  getDeliverySettingsDocId,
} from '@/lib/firebase';
import { KdsBoardSkeleton } from '@/components/ui/skeleton';
import {
  parseCouriers,
  type Courier,
} from '@/components/admin/delivery-management';
import { getPublicTrackingDocId } from '@/components/order-tracking-modal';

export type OrderStatus = 'pending' | 'preparing' | 'out_for_delivery' | 'delivered' | 'cancelled';

export interface KdsOrderItemCustomization {
  groupId?: string;
  groupTitle?: string;
  optionId?: string;
  optionName: string;
  price?: number;
  quantity?: number;
}

export interface KdsOrderItem {
  id?: string;
  name: string;
  quantity: number;
  price: number;
  description?: string;
  flavors?: string[];
  crust?: string;
  notes?: string;
  customizations?: KdsOrderItemCustomization[];
}

export interface KdsOrder {
  id: string;
  tenantId: string;
  customerName: string;
  phone?: string;
  address?: string;
  neighborhood?: string;
  deliveryFee?: number;
  paymentMethod: string;
  items: KdsOrderItem[];
  total: number;
  status: OrderStatus;
  createdAt: Date;
  courierId?: string;
  courierName?: string;
  courierPhone?: string;
  courierVehicle?: string;
  deliveredAt?: Date;
}

interface ColumnConfig {
  id: 'pending' | 'preparing' | 'out_for_delivery';
  title: string;
  subtitle: string;
  badgeBg: string;
  badgeText: string;
  borderAccent: string;
  headerBg: string;
  actionLabel: string;
  nextStatus: OrderStatus;
  actionBtnClass: string;
}

const KDS_COLUMNS: ColumnConfig[] = [
  {
    id: 'pending',
    title: 'Pendentes',
    subtitle: 'Aguardando início do preparo',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-800',
    borderAccent: 'border-l-4 border-l-amber-400',
    headerBg: 'bg-amber-50/70 border-amber-100',
    actionLabel: 'Iniciar Preparo',
    nextStatus: 'preparing',
    actionBtnClass: 'bg-amber-500 hover:bg-amber-600 text-white shadow-amber-500/20',
  },
  {
    id: 'preparing',
    title: 'Em Preparo',
    subtitle: 'No forno ou bancada de montagem',
    badgeBg: 'bg-red-100',
    badgeText: 'text-red-700',
    borderAccent: 'border-l-4 border-l-[#ED1C24]',
    headerBg: 'bg-red-50/70 border-red-100',
    actionLabel: 'Despachar Entrega',
    nextStatus: 'out_for_delivery',
    actionBtnClass: 'bg-[#ED1C24] hover:bg-[#C1121F] text-white shadow-red-600/20',
  },
  {
    id: 'out_for_delivery',
    title: 'Saiu para Entrega',
    subtitle: 'Em rota com o entregador',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-800',
    borderAccent: 'border-l-4 border-l-emerald-500',
    headerBg: 'bg-emerald-50/70 border-emerald-100',
    actionLabel: 'Concluir Pedido',
    nextStatus: 'delivered',
    actionBtnClass: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20',
  },
];

function normalizeOrderStatus(raw: unknown): OrderStatus {
  if (typeof raw !== 'string') return 'pending';
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'pending' || normalized === 'pendente' || normalized === 'novo') {
    return 'pending';
  }
  if (normalized === 'preparing' || normalized === 'em_preparo' || normalized === 'em preparo' || normalized === 'preparo') {
    return 'preparing';
  }
  if (
    normalized === 'out_for_delivery' ||
    normalized === 'delivering' ||
    normalized === 'saiu_para_entrega' ||
    normalized === 'saiu para entrega' ||
    normalized === 'em_entrega'
  ) {
    return 'out_for_delivery';
  }
  if (normalized === 'delivered' || normalized === 'completed' || normalized === 'entregue' || normalized === 'concluido') {
    return 'delivered';
  }
  if (normalized === 'cancelled' || normalized === 'cancelado') {
    return 'cancelled';
  }
  return 'pending';
}

function parseTimestamp(raw: unknown): Date {
  if (!raw) return new Date(0);
  if (raw instanceof Date) return raw;
  if (typeof raw === 'object' && raw !== null && 'toDate' in raw && typeof (raw as { toDate: () => Date }).toDate === 'function') {
    return (raw as { toDate: () => Date }).toDate();
  }
  if (typeof raw === 'object' && raw !== null && 'seconds' in raw && typeof (raw as { seconds: number }).seconds === 'number') {
    return new Date((raw as { seconds: number }).seconds * 1000);
  }
  if (typeof raw === 'string' || typeof raw === 'number') {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date(0);
}

function parseOrderItems(rawItems: unknown): KdsOrderItem[] {
  if (!Array.isArray(rawItems)) return [];
  const parsed: KdsOrderItem[] = [];

  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const name =
      typeof item.name === 'string'
        ? item.name
        : typeof item.product_name === 'string'
        ? item.product_name
        : 'Item do Pedido';
    const quantity = typeof item.quantity === 'number' && item.quantity > 0 ? item.quantity : 1;
    const price =
      typeof item.price === 'number'
        ? item.price
        : typeof item.price_at_time === 'number'
        ? item.price_at_time
        : 0;
    const description = typeof item.description === 'string' ? item.description : undefined;
    const crust = typeof item.crust === 'string' ? item.crust : undefined;
    const notes = typeof item.notes === 'string' ? item.notes : undefined;
    const flavors = Array.isArray(item.flavors)
      ? item.flavors.filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
      : undefined;

    const customizations: KdsOrderItemCustomization[] = [];
    if (Array.isArray(item.customizations)) {
      for (const c of item.customizations) {
        if (!c || typeof c !== 'object') continue;
        const customObj = c as Record<string, unknown>;
        const optionName =
          typeof customObj.optionName === 'string'
            ? customObj.optionName
            : typeof customObj.name === 'string'
            ? customObj.name
            : '';
        if (!optionName) continue;
        customizations.push({
          groupId: typeof customObj.groupId === 'string' ? customObj.groupId : undefined,
          groupTitle: typeof customObj.groupTitle === 'string' ? customObj.groupTitle : undefined,
          optionId: typeof customObj.optionId === 'string' ? customObj.optionId : undefined,
          optionName,
          price: typeof customObj.price === 'number' ? customObj.price : undefined,
          quantity: typeof customObj.quantity === 'number' ? customObj.quantity : undefined,
        });
      }
    }

    parsed.push({
      id: typeof item.id === 'string' ? item.id : undefined,
      name,
      quantity,
      price,
      description,
      flavors,
      crust,
      notes,
      customizations: customizations.length > 0 ? customizations : undefined,
    });
  }

  return parsed;
}

function formatBRL(amountInCents: number): string {
  const value = amountInCents / 100;
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

function formatOrderTime(date: Date): string {
  if (date.getTime() === 0) return '--:--';
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function formatOrderDateTime(date: Date): string {
  if (date.getTime() === 0) return '--/--/---- --:--';
  return `${date.toLocaleDateString('pt-BR')} às ${date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

function KdsColumnSkeleton() {
  return <KdsBoardSkeleton />;
}

function buildWhatsAppConfirmationUrl(order: KdsOrder): string | null {
  if (!order.phone) return null;
  const digits = order.phone.replace(/\D/g, "");
  if (!digits) return null;
  const whatsappNumber = digits.startsWith("55") ? digits : `55${digits}`;
  const items = order.items.map((item) => `• ${item.quantity}x ${item.name}`).join("\n");
  const address = order.address
    ? `${order.address}${order.neighborhood ? ` - ${order.neighborhood}` : ""}`
    : "Não informado";
  const message = [
    `Olá, ${order.customerName}! Aqui é da Pizzaria Paulistano.`,
    `Seu pedido #${order.id.slice(-5).toUpperCase()} foi confirmado!`,
    "",
    "Itens:",
    items,
    "",
    `Endereço de entrega: ${address}`,
    `Pagamento: ${order.paymentMethod}`,
    `Total: ${formatBRL(order.total)}`,
  ].join("\n");
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export default function KdsBoard() {
  const [tenantId, setTenantId] = useState<string>(DEFAULT_TENANT_ID);
  const [orders, setOrders] = useState<KdsOrder[]>([]);
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [printingOrder, setPrintingOrder] = useState<KdsOrder | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [subscriptionKey, setSubscriptionKey] = useState(0);

  const handlePrintOrder = useCallback((order: KdsOrder) => {
    setPrintingOrder(order);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.print();
      });
    });
  }, []);

  useEffect(() => {
    const activeTenant = resolveTenantId();
    setTenantId(activeTenant);

    const settingsRef = doc(db, 'settings', getDeliverySettingsDocId(activeTenant));
    const unsubSettings = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Record<string, unknown>;
          setCouriers(parseCouriers(data.couriers).filter((c) => c.active));
        } else {
          setCouriers([]);
        }
      },
      (err) => {
        console.error('[KDS] Erro ao carregar entregadores:', err);
      }
    );

    return () => unsubSettings();
  }, []);

  useEffect(() => {
    const activeTenant = resolveTenantId();
    setTenantId(activeTenant);
    setStatus('loading');
    setErrorMessage('');

    const ordersRef = collection(db, 'orders');
    const unsubscribe = onSnapshot(
      ordersRef,
      (snapshot) => {
        const loaded: KdsOrder[] = snapshot.docs
          .filter((docSnap) => matchesTenant((docSnap.data() as Record<string, unknown>).tenantId, activeTenant))
          .map((docSnap) => {
            const data = docSnap.data() as Record<string, unknown>;
            const items = parseOrderItems(data.items);
            const computedSubtotal = items.reduce((acc, item) => acc + item.price * item.quantity, 0);
            const rawTotal = typeof data.total === 'number' && Number.isFinite(data.total) ? data.total : computedSubtotal;

            return {
              id: docSnap.id,
              tenantId: typeof data.tenantId === 'string' && data.tenantId.trim() ? data.tenantId : activeTenant,
              customerName:
                typeof data.customerName === 'string' && data.customerName.trim()
                  ? data.customerName
                  : typeof data.customer_name === 'string' && data.customer_name.trim()
                  ? data.customer_name
                  : 'Cliente Balcão/Delivery',
              phone: typeof data.phone === 'string' && data.phone.trim() ? data.phone : undefined,
              address: typeof data.address === 'string' && data.address.trim() ? data.address : undefined,
              neighborhood: typeof data.neighborhood === 'string' && data.neighborhood.trim() ? data.neighborhood : undefined,
              deliveryFee: typeof data.deliveryFee === 'number' && Number.isFinite(data.deliveryFee) ? data.deliveryFee : undefined,
              paymentMethod:
                typeof data.paymentMethod === 'string' && data.paymentMethod.trim()
                  ? data.paymentMethod
                  : typeof data.payment_method === 'string' && data.payment_method.trim()
                  ? data.payment_method
                  : 'A confirmar',
              items,
              total: rawTotal,
              status: normalizeOrderStatus(data.status),
              createdAt: parseTimestamp(data.createdAt ?? data.created_at),
              courierId: typeof data.courierId === 'string' && data.courierId.trim() ? data.courierId : undefined,
              courierName:
                typeof data.courierName === 'string' && data.courierName.trim()
                  ? data.courierName
                  : typeof data.deliveredByCourierName === 'string' && data.deliveredByCourierName.trim()
                  ? data.deliveredByCourierName
                  : undefined,
              courierPhone: typeof data.courierPhone === 'string' && data.courierPhone.trim() ? data.courierPhone : undefined,
              courierVehicle: typeof data.courierVehicle === 'string' && data.courierVehicle.trim() ? data.courierVehicle : undefined,
              deliveredAt: data.deliveredAt ? parseTimestamp(data.deliveredAt) : undefined,
            };
          });

        loaded.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
        setOrders(loaded);
        setStatus('ready');
      },
      (error) => {
        console.error('[KDS] Erro na assinatura em tempo real de orders:', error);
        setErrorMessage('Não foi possível sincronizar os pedidos em tempo real. Verifique a autenticação de administrador ou sua conexão.');
        setStatus('error');
      }
    );

    return () => unsubscribe();
  }, [subscriptionKey]);

  const handleAssignCourier = useCallback(
    async (order: KdsOrder, selectedCourierId: string) => {
      if (updatingOrderId) return;
      setUpdatingOrderId(order.id);
      setActionFeedback(null);

      const courier = couriers.find((c) => c.id === selectedCourierId) ?? null;

      try {
        const nowIso = new Date().toISOString();
        await updateDoc(doc(db, 'orders', order.id), {
          tenantId,
          courierId: courier ? courier.id : null,
          courierName: courier ? courier.name : null,
          courierPhone: courier ? courier.phone : null,
          courierVehicle: courier ? courier.vehicle : null,
          updatedAt: nowIso,
        });

        await setDoc(
          doc(db, 'settings', getPublicTrackingDocId(tenantId, order.id)),
          {
            orderId: order.id,
            tenantId,
            status: order.status,
            courierName: courier ? courier.name : null,
            courierVehicle: courier ? courier.vehicle : null,
            updatedAt: nowIso,
          },
          { merge: true }
        );

        setActionFeedback({
          type: 'success',
          message: courier
            ? `Entregador "${courier.name}" atribuído ao pedido de ${order.customerName}.`
            : `Atribuição de entregador removida do pedido de ${order.customerName}.`,
        });
      } catch (error) {
        console.error('[KDS] Falha ao atribuir entregador:', error);
        setActionFeedback({
          type: 'error',
          message: `Não foi possível atribuir o entregador ao pedido de ${order.customerName}.`,
        });
      } finally {
        setUpdatingOrderId(null);
      }
    },
    [couriers, tenantId, updatingOrderId]
  );

  const handleAdvanceStatus = useCallback(async (order: KdsOrder, nextStatus: OrderStatus) => {
    if (updatingOrderId) return;
    setUpdatingOrderId(order.id);
    setActionFeedback(null);

    try {
      const nowIso = new Date().toISOString();
      const payload: Record<string, unknown> = {
        tenantId,
        status: nextStatus,
        updatedAt: nowIso,
      };

      if (nextStatus === 'out_for_delivery') {
        payload.dispatchedAt = nowIso;
      }

      if (nextStatus === 'delivered') {
        payload.deliveredAt = nowIso;
        payload.deliveredByCourierId = order.courierId ?? null;
        payload.deliveredByCourierName = order.courierName ?? 'Balcão / Próprio';
      }

      await updateDoc(doc(db, 'orders', order.id), payload);

      await setDoc(
        doc(db, 'settings', getPublicTrackingDocId(tenantId, order.id)),
        {
          orderId: order.id,
          tenantId,
          status: nextStatus,
          courierName: order.courierName ?? null,
          courierVehicle: order.courierVehicle ?? null,
          updatedAt: nowIso,
        },
        { merge: true }
      );

      const statusLabels: Record<OrderStatus, string> = {
        pending: 'Pendente',
        preparing: 'Em Preparo',
        out_for_delivery: 'Saiu para Entrega',
        delivered: 'Entregue',
        cancelled: 'Cancelado',
      };

      const courierSuffix =
        nextStatus === 'delivered' && order.courierName
          ? ` (entregue por ${order.courierName})`
          : '';

      setActionFeedback({
        type: 'success',
        message: `Pedido de ${order.customerName} atualizado para "${statusLabels[nextStatus]}"${courierSuffix}.`,
      });
    } catch (error) {
      console.error('[KDS] Falha ao atualizar status do pedido:', error);
      setActionFeedback({
        type: 'error',
        message: `Não foi possível atualizar o pedido de ${order.customerName}. Tente novamente.`,
      });
    } finally {
      setUpdatingOrderId(null);
    }
  }, [tenantId, updatingOrderId]);

  const activeOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === 'pending' ||
          o.status === 'preparing' ||
          o.status === 'out_for_delivery'
      ),
    [orders]
  );

  const deliveredOrders = useMemo(
    () => orders.filter((o) => o.status === 'delivered'),
    [orders]
  );

  const deliveredCount = deliveredOrders.length;

  if (status === 'loading') {
    return <KdsColumnSkeleton />;
  }

  if (status === 'error') {
    return (
      <div
        role="alert"
        className="rounded-3xl border border-red-100 bg-white p-12 text-center flex flex-col items-center justify-center gap-4 shadow-sm"
      >
        <div className="w-14 h-14 rounded-2xl bg-red-50 text-[#ED1C24] flex items-center justify-center">
          <AlertCircle size={28} />
        </div>
        <h3 className="text-lg font-black text-[#2D1B14]">Falha na Conexão com o KDS</h3>
        <p className="max-w-md text-sm text-gray-500 font-medium">{errorMessage}</p>
        <button
          type="button"
          onClick={() => setSubscriptionKey((prev) => prev + 1)}
          className="mt-2 inline-flex items-center gap-2 rounded-xl bg-[#2D1B14] px-5 py-3 text-xs font-black uppercase tracking-widest text-white hover:bg-black transition-all"
        >
          <RefreshCw size={14} />
          Reconectar Tempo Real
        </button>
      </div>
    );
  }

  return (
    <>
      <style>{`
        @media print {
          @page {
            size: 80mm auto;
            margin: 0mm;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .kds-screen-only {
            display: none !important;
          }
          .kds-thermal-receipt {
            display: block !important;
            width: 72mm !important;
            max-width: 80mm !important;
            margin: 0 auto !important;
            padding: 3mm 2mm !important;
            font-family: 'Courier New', Courier, monospace !important;
            font-size: 11px !important;
            line-height: 1.35 !important;
            color: #000000 !important;
            background: #ffffff !important;
          }
        }
      `}</style>

      {/* Thermal Receipt Container - Hidden on screen, strictly visible on @media print */}
      <div
        id="thermal-receipt-print"
        aria-hidden="true"
        className="hidden print:block kds-thermal-receipt font-mono text-black bg-white"
      >
        {printingOrder && (
          <div>
            {/* Store Header */}
            <div className="text-center border-b border-dashed border-black pb-2 mb-2">
              <p className="text-xs font-extrabold uppercase tracking-tight">
                Pizzaria e Sorveteria Paulistano
              </p>
              <p className="text-[10px]">Av. Ângelo Cristianini, 967</p>
              <p className="text-[10px] mt-1 font-bold uppercase">
                Comanda de Produção / Entrega
              </p>
            </div>

            {/* Order ID & Timestamp */}
            <div className="border-b border-dashed border-black pb-2 mb-2 text-[11px]">
              <div className="flex justify-between font-bold">
                <span>PEDIDO: #{printingOrder.id.slice(-5).toUpperCase()}</span>
                <span>{formatOrderTime(printingOrder.createdAt)}</span>
              </div>
              <p className="text-[10px]">Data: {formatOrderDateTime(printingOrder.createdAt)}</p>
            </div>

            {/* Customer Info */}
            <div className="border-b border-dashed border-black pb-2 mb-2 text-[11px] space-y-0.5">
              <p className="font-bold uppercase">CLIENTE: {printingOrder.customerName}</p>
              <p>TEL: {printingOrder.phone ?? 'Não informado'}</p>
              {printingOrder.address ? (
                <p className="font-bold">ENTREGA: {printingOrder.address}</p>
              ) : (
                <p className="font-bold uppercase">MODALIDADE: RETIRADA NO BALCÃO</p>
              )}
              {printingOrder.neighborhood && (
                <p>BAIRRO: {printingOrder.neighborhood}</p>
              )}
              {printingOrder.courierName && (
                <p className="font-bold">
                  ENTREGADOR: {printingOrder.courierName}
                  {printingOrder.courierVehicle ? ` (${printingOrder.courierVehicle})` : ''}
                </p>
              )}
            </div>

            {/* Order Items */}
            <div className="border-b border-dashed border-black pb-2 mb-2">
              <p className="text-[10px] font-bold uppercase mb-1">ITENS DO PEDIDO:</p>
              {printingOrder.items.length === 0 ? (
                <p className="text-[10px] italic">Sem itens detalhados</p>
              ) : (
                <div className="space-y-2">
                  {printingOrder.items.map((item, idx) => (
                    <div key={`${printingOrder.id}-print-item-${idx}`} className="text-[11px]">
                      <div className="flex justify-between font-bold">
                        <span>
                          {item.quantity}x {item.name}
                        </span>
                        {item.price > 0 && (
                          <span>{formatBRL(item.price * item.quantity)}</span>
                        )}
                      </div>

                      {item.flavors && item.flavors.length > 0 && (
                        <p className="text-[10px] pl-2">
                          • Sabores: {item.flavors.join(' / ')}
                        </p>
                      )}

                      {item.crust && (
                        <p className="text-[10px] pl-2">
                          • Borda: {item.crust}
                        </p>
                      )}

                      {item.customizations && item.customizations.length > 0 && (
                        <div className="text-[10px] pl-2">
                          {item.customizations.map((custom, cIdx) => (
                            <p key={cIdx}>
                              + {custom.quantity && custom.quantity > 1 ? `${custom.quantity}x ` : ''}
                              {custom.groupTitle ? `${custom.groupTitle}: ` : ''}
                              {custom.optionName}
                            </p>
                          ))}
                        </div>
                      )}

                      {item.description && (!item.flavors || item.flavors.length === 0) && (
                        <p className="text-[10px] pl-2">{item.description}</p>
                      )}

                      {item.notes && (
                        <p className="text-[10px] font-bold uppercase pl-2">
                          * OBS: {item.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Payment & Total */}
            <div className="border-b border-dashed border-black pb-2 mb-2 text-[11px] space-y-1">
              <div className="flex justify-between">
                <span className="font-bold">PAGAMENTO:</span>
                <span className=" uppercase font-bold">{printingOrder.paymentMethod}</span>
              </div>
              <div className="flex justify-between text-xs font-extrabold pt-1">
                <span>TOTAL:</span>
                <span>{formatBRL(printingOrder.total)}</span>
              </div>
            </div>

            {/* Footer */}
            <div className="text-center text-[10px] pt-1">
              <p>*** Pizzaria Paulistano ***</p>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-6 kds-screen-only print:hidden">
      {/* Status Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white rounded-2xl border border-gray-100 px-6 py-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
          </span>
          <span className="text-xs font-black uppercase tracking-widest text-[#2D1B14]">
            Monitoramento em Tempo Real Ativo
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs font-bold text-gray-500">
          <span>
            Fila Ativa: <strong className="text-[#2D1B14]">{activeOrders.length}</strong>
          </span>
          <span>
            Finalizados: <strong className="text-emerald-600">{deliveredCount}</strong>
          </span>
        </div>
      </div>

      {/* Feedback Banner */}
      {actionFeedback && (
        <div
          role="status"
          className={`flex items-center justify-between rounded-2xl border px-5 py-3.5 text-xs font-bold transition-all ${
            actionFeedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <span>{actionFeedback.message}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="ml-4 underline hover:opacity-80"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Global Empty State when no active orders exist */}
      {activeOrders.length === 0 ? (
        <div className="rounded-[2rem] border border-gray-100 bg-white p-16 text-center flex flex-col items-center justify-center shadow-sm">
          <div className="w-16 h-16 rounded-3xl bg-amber-50 text-[#F9A825] flex items-center justify-center mb-4">
            <ClipboardList size={32} />
          </div>
          <h3 className="text-xl font-black text-[#2D1B14]">Nenhum pedido ativo na fila</h3>
          <p className="mt-2 max-w-md text-sm text-gray-400 font-medium">
            Assim que novos pedidos forem recebidos no Firestore (`orders`), eles aparecerão automaticamente nas colunas de preparo.
          </p>
        </div>
      ) : null}

      {/* 3-Column KDS Kanban */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {KDS_COLUMNS.map((column) => {
          const columnOrders = activeOrders.filter((order) => order.status === column.id);

          return (
            <section
              key={column.id}
              aria-label={column.title}
              className="rounded-3xl border border-gray-100 bg-white shadow-sm flex flex-col min-h-[520px]"
            >
              {/* Column Header */}
              <header className={`p-5 rounded-t-3xl border-b flex items-center justify-between ${column.headerBg}`}>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white shadow-sm flex items-center justify-center text-[#2D1B14]">
                    {column.id === 'pending' && <Clock size={18} className="text-amber-500" />}
                    {column.id === 'preparing' && <ChefHat size={18} className="text-[#ED1C24]" />}
                    {column.id === 'out_for_delivery' && <Truck size={18} className="text-emerald-600" />}
                  </div>
                  <div>
                    <h3 className="text-base font-black text-[#2D1B14] leading-tight">{column.title}</h3>
                    <p className="text-[11px] text-gray-500 font-medium">{column.subtitle}</p>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-black ${column.badgeBg} ${column.badgeText}`}>
                  {columnOrders.length}
                </span>
              </header>

              {/* Column Body */}
              <div className="p-4 flex-1 space-y-4">
                {columnOrders.length === 0 ? (
                  <div className="h-60 rounded-2xl border border-dashed border-gray-200 flex flex-col items-center justify-center p-6 text-center text-gray-400">
                    <CheckCircle2 size={24} className="mb-2 opacity-40" />
                    <p className="text-xs font-bold">Sem pedidos em &ldquo;{column.title}&rdquo;</p>
                  </div>
                ) : (
                  columnOrders.map((order) => {
                    const isUpdating = updatingOrderId === order.id;

                    return (
                      <article
                        key={order.id}
                        className={`rounded-2xl border border-gray-100 bg-white p-5 shadow-sm hover:shadow-md transition-all flex flex-col gap-4 ${column.borderAccent}`}
                      >
                        {/* Order Header: ID/Time + Customer + Print Action */}
                        <div className="flex items-start justify-between gap-2 border-b border-gray-50 pb-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded-md bg-gray-100 text-[10px] font-black uppercase tracking-wider text-gray-600">
                                  #{order.id.slice(-5).toUpperCase()}
                                </span>
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-gray-400">
                                  <Clock size={12} />
                                  {formatOrderTime(order.createdAt)}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handlePrintOrder(order)}
                                title="Imprimir comanda térmica"
                                aria-label={`Imprimir comanda do pedido de ${order.customerName}`}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[11px] font-black uppercase tracking-wider text-[#2D1B14] hover:border-[#2D1B14] hover:bg-gray-50 transition-all shrink-0"
                              >
                                <Printer size={13} />
                                <span>Imprimir</span>
      </button>
      {order.phone ? (
        <button
          type="button"
          onClick={() => {
            const url = buildWhatsAppConfirmationUrl(order);
            if (url) window.open(url, "_blank", "noopener,noreferrer");
          }}
          title="Enviar confirmação no WhatsApp"
          aria-label={`Enviar confirmação do pedido de ${order.customerName} no WhatsApp`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[11px] font-black uppercase tracking-wider text-[#2D1B14] hover:border-[#25D366] hover:bg-gray-50 transition-all shrink-0"
        >
          <MessageCircle size={13} />
          <span>Enviar confirmação no WhatsApp</span>
        </button>
      ) : null}
                            </div>
                            <h4 className="mt-1.5 text-sm font-black text-[#2D1B14] flex items-center gap-1.5">
                              <User size={14} className="text-gray-400 shrink-0" />
                              <span className="truncate">{order.customerName}</span>
                            </h4>
                            {order.phone && (
                              <p className="text-[11px] text-gray-400 font-medium flex items-center gap-1 mt-0.5">
                                <Phone size={11} />
                                {order.phone}
                              </p>
                            )}
                            {order.address && (
                              <p className="text-[11px] text-gray-500 font-medium flex items-start gap-1 mt-1 line-clamp-2">
                                <MapPin size={11} className="shrink-0 mt-0.5 text-gray-400" />
                                {order.address}
                              </p>
                            )}
                            {order.neighborhood && (
                              <p className="text-[10px] font-bold text-amber-700 mt-1">
                                Bairro: {order.neighborhood}
                                {typeof order.deliveryFee === 'number' ? ` (${formatBRL(order.deliveryFee)})` : ''}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Courier Assignment Selector (Motoboy) */}
                        <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3 space-y-1.5">
                          <label
                            htmlFor={`courier-select-${order.id}`}
                            className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-gray-500"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Bike size={13} className="text-[#ED1C24]" />
                              Entregador / Motoboy
                            </span>
                            {order.courierName && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-black text-emerald-800">
                                Atribuído
                              </span>
                            )}
                          </label>
                          <select
                            id={`courier-select-${order.id}`}
                            disabled={isUpdating}
                            value={order.courierId ?? ''}
                            onChange={(e) => handleAssignCourier(order, e.target.value)}
                            className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-xs font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:outline-none disabled:opacity-50"
                          >
                            <option value="">
                              {couriers.length === 0
                                ? 'Nenhum entregador ativo cadastrado'
                                : 'Selecionar entregador...'}
                            </option>
                            {couriers.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} {c.vehicle ? `• ${c.vehicle}` : ''}
                              </option>
                            ))}
                          </select>
                          {order.courierName && (
                            <p className="text-[11px] font-bold text-gray-600">
                              Em rota/atribuído: <span className="text-[#2D1B14]">{order.courierName}</span>
                              {order.courierVehicle ? ` (${order.courierVehicle})` : ''}
                            </p>
                          )}
                        </div>

                        {/* Items List */}
                        <div className="space-y-2.5">
                          {order.items.length === 0 ? (
                            <p className="text-xs italic text-gray-400">Sem itens detalhados no documento</p>
                          ) : (
                            order.items.map((item, idx) => (
                              <div key={`${order.id}-item-${idx}`} className="rounded-xl bg-gray-50/80 p-3 text-xs space-y-1">
                                <div className="flex items-start justify-between gap-2 font-black text-[#2D1B14]">
                                  <span>
                                    {item.quantity}x {item.name}
                                  </span>
                                  {item.price > 0 && (
                                    <span className="text-gray-500 font-bold shrink-0">
                                      {formatBRL(item.price * item.quantity)}
                                    </span>
                                  )}
                                </div>

                                {/* Flavors */}
                                {item.flavors && item.flavors.length > 0 && (
                                  <p className="text-[11px] text-gray-600 font-semibold flex items-center gap-1">
                                    <Flame size={11} className="text-[#ED1C24] shrink-0" />
                                    <span>Sabores: {item.flavors.join(' / ')}</span>
                                  </p>
                                )}

                                {/* Crust */}
                                {item.crust && (
                                  <p className="text-[11px] text-amber-700 font-semibold">
                                    Borda: {item.crust}
                                  </p>
                                )}

                                {/* Structured Customizations / Add-ons */}
                                {item.customizations && item.customizations.length > 0 && (
                                  <ul className="text-[11px] text-gray-600 space-y-0.5 pl-2 border-l-2 border-gray-200">
                                    {item.customizations.map((custom, cIdx) => (
                                      <li key={cIdx}>
                                        + {custom.quantity && custom.quantity > 1 ? `${custom.quantity}x ` : ''}
                                        {custom.groupTitle ? `${custom.groupTitle}: ` : ''}
                                        <span className="font-semibold">{custom.optionName}</span>
                                      </li>
                                    ))}
                                  </ul>
                                )}

                                {/* Description fallback if present and no structured fields */}
                                {item.description && (!item.flavors || item.flavors.length === 0) && (
                                  <p className="text-[11px] text-gray-500 font-medium leading-snug">
                                    {item.description}
                                  </p>
                                )}

                                {/* Customer Notes */}
                                {item.notes && (
                                  <p className="text-[11px] font-bold text-red-600 bg-red-50 rounded-lg px-2 py-1">
                                    Obs: {item.notes}
                                  </p>
                                )}
                              </div>
                            ))
                          )}
                        </div>

                        {/* Payment & Total Footer */}
                        <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-bold text-gray-500 bg-gray-100 px-2.5 py-1 rounded-lg">
                            <CreditCard size={13} className="text-gray-500" />
                            {order.paymentMethod}
                          </span>
                          <span className="text-base font-black text-[#2D1B14]">
                            {formatBRL(order.total)}
                          </span>
                        </div>

                        {/* Quick Status Advance Action */}
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleAdvanceStatus(order, column.nextStatus)}
                          className={`w-full py-3 px-4 rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.98] disabled:opacity-50 ${column.actionBtnClass}`}
                        >
                          <span>{isUpdating ? 'Atualizando...' : column.actionLabel}</span>
                          {!isUpdating && <ArrowRight size={15} />}
                        </button>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Recently Delivered Orders Log with Courier Attribution */}
      {deliveredOrders.length > 0 && (
        <section className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 size={18} className="text-emerald-600" />
              <h3 className="text-sm font-black uppercase tracking-wider text-[#2D1B14]">
                Entregas Concluídas ({deliveredOrders.length})
              </h3>
            </div>
            <span className="text-[11px] font-medium text-gray-400">
              Registro de corridas finalizadas
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {deliveredOrders.slice(-6).reverse().map((order) => (
              <div
                key={`delivered-${order.id}`}
                className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase text-emerald-800">
                      #{order.id.slice(-5).toUpperCase()}
                    </span>
                    <span className="text-xs font-black text-[#2D1B14] truncate">
                      {order.customerName}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-600 font-semibold flex items-center gap-1 mt-1">
                    <Bike size={12} className="text-emerald-700 shrink-0" />
                    <span>
                      Entregador: <strong>{order.courierName ?? 'Balcão / Próprio'}</strong>
                    </span>
                  </p>
                </div>
                <span className="text-xs font-black text-emerald-800 shrink-0">
                  {formatBRL(order.total)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
      </div>
    </>
  );
}
