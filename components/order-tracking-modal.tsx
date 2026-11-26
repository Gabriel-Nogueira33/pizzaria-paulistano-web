'use client';

import { useState, useEffect, useRef } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  X,
  ClipboardCheck,
  ChefHat,
  Bike,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  Sparkles,
  MessageCircle,
  Star,
  Bell,
  BellRing,
} from 'lucide-react';
import { db, auth } from '@/lib/firebase';
import OrderFeedbackModal from './order-feedback-modal';
import { readLocalFeedbacks, type OrderFeedback } from '@/lib/feedbacks';
import {
  getPushPermissionState,
  requestPushNotificationPermission,
  sendOrderPushNotification,
  buildOrderStatusPushPayload,
  type PushPermissionState,
} from '@/lib/push';

export type TrackingOrderStatus =
  | 'pending'
  | 'preparing'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export interface TrackedOrderItem {
  name: string;
  quantity: number;
  price: number;
  description?: string;
}

export interface TrackedOrderSnapshot {
  orderId: string;
  tenantId: string;
  customerName: string;
  neighborhoodLabel: string;
  paymentMethodLabel: string;
  total: number;
  status: TrackingOrderStatus;
  createdAt: string;
  courierName?: string;
  courierVehicle?: string;
  items: TrackedOrderItem[];
}

interface OrderTrackingModalProps {
  initialOrder: TrackedOrderSnapshot;
  onClose: () => void;
  onOpenWhatsApp?: () => void;
}

interface TimelineStep {
  id: 'pending' | 'preparing' | 'out_for_delivery' | 'delivered';
  title: string;
  subtitle: string;
  icon: typeof ClipboardCheck;
}

const TIMELINE_STEPS: TimelineStep[] = [
  {
    id: 'pending',
    title: '1. Pedido Recebido',
    subtitle: 'Seu pedido foi registrado e enviado para a recepção da loja.',
    icon: ClipboardCheck,
  },
  {
    id: 'preparing',
    title: '2. Em Preparo na Cozinha',
    subtitle: 'Nossa equipe já está preparando seu pedido no forno e bancada.',
    icon: ChefHat,
  },
  {
    id: 'out_for_delivery',
    title: '3. Saiu para Entrega',
    subtitle: 'Seu pedido saiu da loja e está a caminho do destino.',
    icon: Bike,
  },
  {
    id: 'delivered',
    title: '4. Entregue',
    subtitle: 'Pedido finalizado e entregue. Bom apetite!',
    icon: CheckCircle2,
  },
];

const STEP_INDEX_MAP: Record<TrackingOrderStatus, number> = {
  pending: 0,
  preparing: 1,
  out_for_delivery: 2,
  delivered: 3,
  cancelled: -1,
};

export function normalizeTrackingStatus(raw: unknown): TrackingOrderStatus {
  if (typeof raw !== 'string') return 'pending';
  const v = raw.trim().toLowerCase();
  if (v === 'preparing' || v === 'em_preparo' || v === 'em preparo') return 'preparing';
  if (
    v === 'out_for_delivery' ||
    v === 'delivering' ||
    v === 'saiu_para_entrega' ||
    v === 'saiu para entrega'
  ) {
    return 'out_for_delivery';
  }
  if (v === 'delivered' || v === 'completed' || v === 'entregue' || v === 'concluido') {
    return 'delivered';
  }
  if (v === 'cancelled' || v === 'cancelado') return 'cancelled';
  return 'pending';
}

export function getPublicTrackingDocId(tenantId: string, orderId: string): string {
  const cleanTenant = (tenantId || 'paulistano').trim().toLowerCase();
  return `track_${cleanTenant}_${orderId}`;
}

const formatBRL = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

export default function OrderTrackingModal({
  initialOrder,
  onClose,
  onOpenWhatsApp,
}: OrderTrackingModalProps) {
  const [order, setOrder] = useState<TrackedOrderSnapshot>(initialOrder);
  const [showFeedbackModal, setShowFeedbackModal] = useState<boolean>(false);
  const [submittedFeedback, setSubmittedFeedback] = useState<OrderFeedback | null>(null);
  const [pushPermission, setPushPermission] = useState<PushPermissionState>('default');
  const [isRequestingPush, setIsRequestingPush] = useState<boolean>(false);
  const previousStatusRef = useRef<TrackingOrderStatus>(initialOrder.status);

  useEffect(() => {
    setOrder(initialOrder);
    previousStatusRef.current = initialOrder.status;
    setPushPermission(getPushPermissionState());
    const existing = readLocalFeedbacks(initialOrder.tenantId).find(
      (f) => f.orderId === initialOrder.orderId
    );
    setSubmittedFeedback(existing ?? null);
  }, [initialOrder]);

  // Dispatch Web Push notification via Service Worker whenever KDS changes order status
  useEffect(() => {
    if (order.status !== previousStatusRef.current) {
      previousStatusRef.current = order.status;
      if (getPushPermissionState() === 'granted') {
        const pushPayload = buildOrderStatusPushPayload(
          order.orderId,
          order.status,
          order.courierName
        );
        void sendOrderPushNotification(pushPayload);
      }
    }
  }, [order.orderId, order.status, order.courierName]);

  const handleEnablePush = async () => {
    if (isRequestingPush) return;
    setIsRequestingPush(true);
    try {
      const result = await requestPushNotificationPermission(order.orderId);
      setPushPermission(result);
    } finally {
      setIsRequestingPush(false);
    }
  };

  const handleTestPushAlert = () => {
    const payload = buildOrderStatusPushPayload(
      order.orderId,
      order.status,
      order.courierName
    );
    void sendOrderPushNotification(payload);
  };

  useEffect(() => {
    const { orderId, tenantId } = initialOrder;
    if (!orderId) return;

    // 1. Public real-time mirror in `settings/track_<tenant>_<orderId>` (100% accessible under firestore.rules)
    const publicTrackRef = doc(db, 'settings', getPublicTrackingDocId(tenantId, orderId));
    const unsubPublic = onSnapshot(
      publicTrackRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as Record<string, unknown>;
        setOrder((prev) => ({
          ...prev,
          status: data.status ? normalizeTrackingStatus(data.status) : prev.status,
          courierName:
            typeof data.courierName === 'string' && data.courierName.trim()
              ? data.courierName
              : prev.courierName,
          courierVehicle:
            typeof data.courierVehicle === 'string' && data.courierVehicle.trim()
              ? data.courierVehicle
              : prev.courierVehicle,
        }));
      },
      () => {
        // Ignore if mirror document has not been created yet
      }
    );

    // 2. Direct subscription on `orders/<orderId>` when authenticated
    let unsubOrder: (() => void) | null = null;
    if (auth.currentUser) {
      const directOrderRef = doc(db, 'orders', orderId);
      unsubOrder = onSnapshot(
        directOrderRef,
        (snap) => {
          if (!snap.exists()) return;
          const data = snap.data() as Record<string, unknown>;
          setOrder((prev) => ({
            ...prev,
            status: data.status ? normalizeTrackingStatus(data.status) : prev.status,
            courierName:
              typeof data.courierName === 'string' && data.courierName.trim()
                ? data.courierName
                : prev.courierName,
            courierVehicle:
              typeof data.courierVehicle === 'string' && data.courierVehicle.trim()
                ? data.courierVehicle
                : prev.courierVehicle,
          }));
        },
        () => {
          // Fallback handled by publicTrackRef
        }
      );
    }

    return () => {
      unsubPublic();
      if (unsubOrder) unsubOrder();
    };
  }, [initialOrder]);

  const currentStepIndex = STEP_INDEX_MAP[order.status] ?? 0;
  const progressPercent =
    order.status === 'delivered'
      ? 100
      : order.status === 'out_for_delivery'
      ? 75
      : order.status === 'preparing'
      ? 50
      : 25;

  return (
    <div className="fixed inset-0 z-[125] flex items-center justify-center p-4 sm:p-6">
      <button
        type="button"
        aria-label="Fechar acompanhamento do pedido"
        onClick={onClose}
        className="absolute inset-0 bg-black/65 backdrop-blur-md"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-tracking-title"
        className="relative z-10 w-full max-w-lg max-h-[92vh] rounded-[2rem] bg-[#FDFCFB] shadow-2xl border border-gray-100 flex flex-col overflow-hidden"
      >
        {/* Header */}
        <header className="shrink-0 bg-white border-b border-gray-100 px-6 py-5 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-[#ED1C24] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest text-white">
                Pedido #{order.orderId.slice(-5).toUpperCase()}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Tempo Real Ativo
              </span>
            </div>
            <h2
              id="order-tracking-title"
              className="mt-1 text-lg font-black text-[#2D1B14] leading-tight"
            >
              Acompanhamento do Pedido
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors"
          >
            <X size={20} />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Progress Bar */}
          <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between text-xs font-black">
              <span className="text-[#2D1B14] uppercase tracking-wider">
                Progresso da Entrega
              </span>
              <span className="text-[#ED1C24]">{progressPercent}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-gray-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#ED1C24] to-emerald-500 transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <p className="text-[11px] font-medium text-gray-400 flex items-center gap-1.5">
              <Clock size={12} className="text-amber-500" />
              Previsão média: 40–50 min • Atualizado automaticamente pela cozinha
            </p>
          </div>

          {/* 1-Click Web Push Notifications Activation Banner */}
          {pushPermission !== 'unsupported' && (
            <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    pushPermission === 'granted'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-red-50 text-[#ED1C24]'
                  }`}
                >
                  {pushPermission === 'granted' ? (
                    <BellRing size={17} />
                  ) : (
                    <Bell size={17} />
                  )}
                </div>
                <div>
                  <p className="text-xs font-black text-[#2D1B14]">
                    {pushPermission === 'granted'
                      ? 'Alertas Push Ativados neste Dispositivo'
                      : 'Receber Alertas do Pedido no Celular / Navegador'}
                  </p>
                  <p className="text-[11px] font-medium text-gray-500">
                    {pushPermission === 'granted'
                      ? 'Você será avisado assim que o pedido sair da cozinha ou chegar.'
                      : pushPermission === 'denied'
                      ? 'Permissão bloqueada no navegador. Desbloqueie no cadeado da URL.'
                      : 'Ative com 1 clique para ser avisado quando sair para entrega.'}
                  </p>
                </div>
              </div>

              {pushPermission === 'granted' ? (
                <button
                  type="button"
                  onClick={handleTestPushAlert}
                  className="shrink-0 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-emerald-800 hover:bg-emerald-100 transition-all"
                >
                  Testar Push
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleEnablePush}
                  disabled={isRequestingPush || pushPermission === 'denied'}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2D1B14] px-3.5 py-2 text-[11px] font-black uppercase tracking-wider text-white hover:bg-black transition-all disabled:opacity-40"
                >
                  <BellRing size={13} className="text-[#F9A825]" />
                  <span>{isRequestingPush ? 'Ativando...' : 'Ativar Alertas'}</span>
                </button>
              )}
            </div>
          )}

          {/* 4-Stage Visual Timeline (iFood / Keeta Pattern) */}
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <ol className="space-y-5">
              {TIMELINE_STEPS.map((step, index) => {
                const Icon = step.icon;
                const isCompleted = index < currentStepIndex || order.status === 'delivered';
                const isCurrent = index === currentStepIndex && order.status !== 'delivered';

                return (
                  <li key={step.id} className="relative flex items-start gap-4">
                    {/* Vertical connector line */}
                    {index < TIMELINE_STEPS.length - 1 && (
                      <span
                        aria-hidden="true"
                        className={`absolute left-5 top-10 -bottom-5 w-0.5 transition-colors ${
                          isCompleted ? 'bg-emerald-500' : 'bg-gray-200'
                        }`}
                      />
                    )}

                    {/* Step Circle Icon */}
                    <div
                      className={`relative z-10 w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 transition-all ${
                        isCompleted
                          ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                          : isCurrent
                          ? 'bg-[#ED1C24] text-white shadow-lg shadow-red-600/30 ring-4 ring-red-100'
                          : 'bg-gray-100 text-gray-400'
                      }`}
                    >
                      <Icon size={18} className={isCurrent ? 'animate-pulse' : ''} />
                    </div>

                    {/* Step Text */}
                    <div className="flex-1 min-w-0 pt-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3
                          className={`text-sm font-black ${
                            isCompleted || isCurrent ? 'text-[#2D1B14]' : 'text-gray-400'
                          }`}
                        >
                          {step.title}
                        </h3>
                        {isCurrent && (
                          <span className="rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-widest text-[#ED1C24] animate-pulse">
                            Em andamento
                          </span>
                        )}
                        {isCompleted && (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-emerald-700">
                            Concluído
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-xs font-medium mt-0.5 ${
                          isCompleted || isCurrent ? 'text-gray-600' : 'text-gray-400'
                        }`}
                      >
                        {step.subtitle}
                      </p>

                      {/* Courier Badge when in delivery or delivered */}
                      {step.id === 'out_for_delivery' && order.courierName && (
                        <div className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5 text-[11px] font-bold text-amber-900">
                          <Bike size={13} className="text-[#ED1C24]" />
                          <span>
                            Entregador: <strong>{order.courierName}</strong>
                            {order.courierVehicle ? ` (${order.courierVehicle})` : ''}
                          </span>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Post-Sale Feedback & Rating Card */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 shadow-sm space-y-3">
            {submittedFeedback ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-[#2D1B14]">
                    Sua Avaliação Enviada
                  </span>
                  <div className="flex items-center gap-0.5 text-[#F9A825]">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        size={14}
                        className={
                          star <= submittedFeedback.rating
                            ? 'fill-[#F9A825] text-[#F9A825]'
                            : 'text-gray-300'
                        }
                      />
                    ))}
                  </div>
                </div>
                {submittedFeedback.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {submittedFeedback.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-lg bg-white border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-900"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                {submittedFeedback.comment && (
                  <p className="text-xs font-medium text-gray-600 italic">
                    &ldquo;{submittedFeedback.comment}&rdquo;
                  </p>
                )}
              </div>
            ) : order.status === 'delivered' ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-black text-[#2D1B14] flex items-center gap-1.5">
                    <Star size={16} className="fill-[#F9A825] text-[#F9A825]" />
                    Pedido Entregue! Como foi sua experiência?
                  </h4>
                  <p className="text-xs font-medium text-amber-900 mt-0.5">
                    Deixe sua nota com estrelas e comentário para nossa equipe.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFeedbackModal(true)}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#ED1C24] px-4 py-2.5 text-xs font-black uppercase tracking-wider text-white hover:bg-red-600 transition-all shadow-md shadow-red-600/20"
                >
                  <Star size={14} className="fill-white" />
                  <span>Avaliar Pedido</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-[#2D1B14] flex items-center gap-1.5">
                    <Star size={14} className="fill-[#F9A825] text-[#F9A825]" />
                    Já recebeu seu pedido?
                  </h4>
                  <p className="text-[11px] font-medium text-amber-800 mt-0.5">
                    Confirme o recebimento ou avalie sua experiência a qualquer momento.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOrder((prev) => ({ ...prev, status: 'delivered' }));
                    setShowFeedbackModal(true);
                  }}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-[11px] font-black uppercase tracking-wider text-[#2D1B14] hover:bg-amber-100 transition-all"
                >
                  <Star size={13} className="fill-[#F9A825] text-[#F9A825]" />
                  <span>Confirmar & Avaliar</span>
                </button>
              </div>
            )}
          </div>

          {/* Order Items & Summary */}
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-gray-400">
              Detalhes do Seu Pedido
            </h4>
            <div className="divide-y divide-gray-50 space-y-2">
              {order.items.map((item, idx) => (
                <div key={idx} className="pt-2 first:pt-0 flex justify-between items-start gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-black text-[#2D1B14]">
                      {item.quantity}x {item.name}
                    </p>
                    {item.description && (
                      <p className="text-[11px] text-gray-400 font-medium line-clamp-1">
                        {item.description}
                      </p>
                    )}
                  </div>
                  <span className="font-bold text-gray-600 shrink-0">
                    {formatBRL(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-gray-100 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-gray-500 font-medium">
                <span className="inline-flex items-center gap-1">
                  <MapPin size={12} className="text-[#ED1C24]" />
                  {order.neighborhoodLabel}
                </span>
                <span className="inline-flex items-center gap-1">
                  <CreditCard size={12} />
                  {order.paymentMethodLabel}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm font-black text-[#2D1B14] pt-1">
                <span>Total</span>
                <span className="text-[#ED1C24]">{formatBRL(order.total)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="shrink-0 bg-white border-t border-gray-100 p-4 flex items-center justify-between gap-3">
          {onOpenWhatsApp && (
            <button
              type="button"
              onClick={onOpenWhatsApp}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 py-3 px-4 text-xs font-black uppercase tracking-wider text-emerald-800 hover:bg-emerald-100 transition-all"
            >
              <MessageCircle size={15} />
              <span>Falar no WhatsApp</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#2D1B14] py-3 px-4 text-xs font-black uppercase tracking-wider text-white hover:bg-black transition-all"
          >
            <Sparkles size={14} className="text-[#F9A825]" />
            <span>Continuar Navegando</span>
          </button>
        </footer>
      </section>

      {showFeedbackModal && (
        <OrderFeedbackModal
          orderId={order.orderId}
          tenantId={order.tenantId}
          defaultCustomerName={order.customerName}
          onClose={() => setShowFeedbackModal(false)}
          onSubmitted={(feedback) => {
            setSubmittedFeedback(feedback);
            setShowFeedbackModal(false);
          }}
        />
      )}
    </div>
  );
}
