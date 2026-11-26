'use client';

import { useState, useEffect, useMemo } from 'react';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import {
  Star,
  MessageSquareHeart,
  ThumbsUp,
  Award,
  Sparkles,
  Filter,
} from 'lucide-react';
import {
  db,
  DEFAULT_TENANT_ID,
  resolveTenantId,
  matchesTenant,
  getFeedbacksSettingsDocId,
} from '@/lib/firebase';
import {
  parseOrderFeedbacks,
  readLocalFeedbacks,
  type OrderFeedback,
} from '@/lib/feedbacks';

export default function FeedbackManagement() {
  const [tenantId, setTenantId] = useState<string>(DEFAULT_TENANT_ID);
  const [collectionFeedbacks, setCollectionFeedbacks] = useState<OrderFeedback[]>([]);
  const [settingsFeedbacks, setSettingsFeedbacks] = useState<OrderFeedback[]>([]);
  const [orderEmbeddedFeedbacks, setOrderEmbeddedFeedbacks] = useState<OrderFeedback[]>([]);
  const [localFeedbacks, setLocalFeedbacks] = useState<OrderFeedback[]>([]);
  const [selectedStarFilter, setSelectedStarFilter] = useState<number | 'all'>('all');

  useEffect(() => {
    const activeTenant = resolveTenantId();
    setTenantId(activeTenant);
    setLocalFeedbacks(readLocalFeedbacks(activeTenant));

    // 1. Subscribe to `feedbacks` collection
    const unsubCollection = onSnapshot(
      collection(db, 'feedbacks'),
      (snap) => {
        const docs = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Record<string, unknown>),
        }));
        setCollectionFeedbacks(parseOrderFeedbacks(docs, activeTenant));
      },
      () => {
        // Fallback to settings & orders listeners if `feedbacks` collection rule is restricted
      }
    );

    // 2. Subscribe to `settings/feedbacks_<tenant>`
    const unsubSettings = onSnapshot(
      doc(db, 'settings', getFeedbacksSettingsDocId(activeTenant)),
      (snap) => {
        setLocalFeedbacks(readLocalFeedbacks(activeTenant));
        if (snap.exists()) {
          const data = snap.data() as Record<string, unknown>;
          setSettingsFeedbacks(parseOrderFeedbacks(data.feedbacks, activeTenant));
        }
      },
      () => {
        // Ignore error
      }
    );

    // 3. Subscribe to `orders` that contain embedded feedback fields
    const unsubOrders = onSnapshot(
      collection(db, 'orders'),
      (snap) => {
        const extracted: OrderFeedback[] = [];
        for (const d of snap.docs) {
          const data = d.data() as Record<string, unknown>;
          if (!matchesTenant(data.tenantId, activeTenant)) continue;
          if (typeof data.feedbackRating !== 'number') continue;

          extracted.push({
            id: `ord-fb-${d.id}`,
            orderId: d.id,
            tenantId: activeTenant,
            customerName:
              typeof data.feedbackCustomerName === 'string' && data.feedbackCustomerName.trim()
                ? data.feedbackCustomerName
                : typeof data.customerName === 'string' && data.customerName.trim()
                ? data.customerName
                : 'Cliente',
            rating: Math.min(5, Math.max(1, Math.round(data.feedbackRating))),
            tags: Array.isArray(data.feedbackTags)
              ? data.feedbackTags.filter((t): t is string => typeof t === 'string')
              : [],
            comment: typeof data.feedbackComment === 'string' ? data.feedbackComment : '',
            createdAt:
              typeof data.feedbackCreatedAt === 'string'
                ? data.feedbackCreatedAt
                : new Date().toISOString(),
          });
        }
        setOrderEmbeddedFeedbacks(extracted);
      },
      () => {
        // Ignore error
      }
    );

    return () => {
      unsubCollection();
      unsubSettings();
      unsubOrders();
    };
  }, []);

  // Deduplicate feedbacks by `orderId` across all sources
  const feedbacks = useMemo(() => {
    const byOrder = new Map<string, OrderFeedback>();
    const combined = [
      ...collectionFeedbacks,
      ...settingsFeedbacks,
      ...orderEmbeddedFeedbacks,
      ...localFeedbacks,
    ];

    for (const item of combined) {
      const key = item.orderId || item.id;
      const existing = byOrder.get(key);
      if (
        !existing ||
        new Date(item.createdAt).getTime() >= new Date(existing.createdAt).getTime()
      ) {
        byOrder.set(key, item);
      }
    }

    return [...byOrder.values()].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [collectionFeedbacks, settingsFeedbacks, orderEmbeddedFeedbacks, localFeedbacks]);

  const stats = useMemo(() => {
    const total = feedbacks.length;
    if (total === 0) {
      return {
        total: 0,
        averageRating: 0,
        approvalPercent: 0,
        topTag: 'Sem dados',
        countsByStar: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } as Record<number, number>,
      };
    }

    const sum = feedbacks.reduce((acc, f) => acc + f.rating, 0);
    const positiveCount = feedbacks.filter((f) => f.rating >= 4).length;
    const countsByStar: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    const tagFrequency = new Map<string, number>();

    for (const f of feedbacks) {
      countsByStar[f.rating] = (countsByStar[f.rating] ?? 0) + 1;
      for (const tag of f.tags) {
        tagFrequency.set(tag, (tagFrequency.get(tag) ?? 0) + 1);
      }
    }

    let topTag = 'Atendimento & Sabor';
    let topTagCount = 0;
    for (const [tag, count] of tagFrequency.entries()) {
      if (count > topTagCount) {
        topTag = tag;
        topTagCount = count;
      }
    }

    return {
      total,
      averageRating: sum / total,
      approvalPercent: (positiveCount / total) * 100,
      topTag,
      countsByStar,
    };
  }, [feedbacks]);

  const filteredFeedbacks = useMemo(
    () =>
      selectedStarFilter === 'all'
        ? feedbacks
        : feedbacks.filter((f) => f.rating === selectedStarFilter),
    [feedbacks, selectedStarFilter]
  );

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="rounded-[2rem] border border-gray-100 bg-white p-8 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3.5 py-1 text-[10px] font-black uppercase tracking-widest text-[#F9A825]">
            <MessageSquareHeart size={13} className="text-[#ED1C24]" />
            <span>Pós-Venda & Satisfação • Tenant: {tenantId}</span>
          </div>
          <h3 className="text-2xl sm:text-3xl font-serif font-black text-[#2D1B14]">
            Avaliações e Feedback dos Clientes
          </h3>
          <p className="text-xs sm:text-sm font-medium text-gray-500 max-w-2xl">
            Acompanhe em tempo real as notas de 1 a 5 estrelas, elogios recorrentes e comentários enviados após a conclusão dos pedidos.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-gray-400">
              Nota Média Geral
            </span>
            <div className="w-10 h-10 rounded-2xl bg-amber-50 text-[#F9A825] flex items-center justify-center">
              <Star size={20} className="fill-[#F9A825]" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-[#2D1B14]">
            {stats.total > 0 ? stats.averageRating.toFixed(1).replace('.', ',') : '5,0'} ★
          </p>
          <p className="text-[11px] font-bold text-amber-700">
            Escala de 1,0 a 5,0 estrelas
          </p>
        </div>

        <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-gray-400">
              Total de Avaliações
            </span>
            <div className="w-10 h-10 rounded-2xl bg-red-50 text-[#ED1C24] flex items-center justify-center">
              <MessageSquareHeart size={20} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-[#2D1B14]">
            {stats.total}
          </p>
          <p className="text-[11px] font-bold text-gray-500">
            Feedbacks registrados na loja
          </p>
        </div>

        <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-gray-400">
              Taxa de Aprovação (4★ e 5★)
            </span>
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ThumbsUp size={20} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-emerald-700">
            {stats.total > 0 ? `${stats.approvalPercent.toFixed(0)}%` : '100%'}
          </p>
          <p className="text-[11px] font-bold text-emerald-700">
            Clientes altamente satisfeitos
          </p>
        </div>

        <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-gray-400">
              Destaque Mais Citado
            </span>
            <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Award size={20} />
            </div>
          </div>
          <p className="text-lg sm:text-xl font-black text-[#2D1B14] truncate">
            {stats.topTag}
          </p>
          <p className="text-[11px] font-bold text-gray-500">
            Principal tag escolhida no pós-venda
          </p>
        </div>
      </div>

      {/* Star Breakdown & Filter + Comments List */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Star Distribution */}
        <section className="rounded-[2rem] border border-gray-100 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black uppercase tracking-wider text-[#2D1B14] flex items-center gap-2">
              <Filter size={15} className="text-[#ED1C24]" />
              Distribuição por Nota
            </h4>
            {selectedStarFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedStarFilter('all')}
                className="text-[11px] font-black uppercase tracking-wider text-[#ED1C24] hover:underline"
              >
                Ver Todas
              </button>
            )}
          </div>

          <div className="space-y-3">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = stats.countsByStar[star] ?? 0;
              const pct = stats.total > 0 ? (count / stats.total) * 100 : 0;
              const isSelected = selectedStarFilter === star;

              return (
                <button
                  key={star}
                  type="button"
                  onClick={() =>
                    setSelectedStarFilter(isSelected ? 'all' : star)
                  }
                  className={`w-full rounded-xl p-2.5 text-left transition-all border ${
                    isSelected
                      ? 'border-[#2D1B14] bg-amber-50/70'
                      : 'border-transparent hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                    <span className="inline-flex items-center gap-1 text-[#2D1B14] font-black">
                      {star} <Star size={12} className="fill-[#F9A825] text-[#F9A825]" />
                    </span>
                    <span className="text-gray-500">
                      {count} ({pct.toFixed(0)}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#F9A825] transition-all"
                      style={{ width: `${Math.max(pct, count > 0 ? 6 : 0)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Customer Comments Feed */}
        <section className="lg:col-span-2 rounded-[2rem] border border-gray-100 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black uppercase tracking-wider text-[#2D1B14] flex items-center gap-2">
              <Sparkles size={15} className="text-[#F9A825]" />
              Comentários e Avaliações Recebidas ({filteredFeedbacks.length})
            </h4>
          </div>

          {filteredFeedbacks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-200 p-10 text-center space-y-2">
              <Star size={28} className="mx-auto text-gray-300" />
              <p className="text-sm font-black text-[#2D1B14]">
                Nenhuma avaliação encontrada neste filtro
              </p>
              <p className="text-xs font-medium text-gray-400 max-w-sm mx-auto">
                Assim que os clientes avaliarem os pedidos concluídos na tela de acompanhamento, as notas e comentários aparecerão aqui em tempo real.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
              {filteredFeedbacks.map((fb) => (
                <article
                  key={fb.id}
                  className="rounded-2xl border border-gray-100 bg-[#FDFCFB] p-4 space-y-2.5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-[#2D1B14]">
                        {fb.customerName}
                      </span>
                      <span className="rounded-lg bg-gray-100 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-gray-500">
                        Pedido #{fb.orderId.slice(-5).toUpperCase()}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          size={13}
                          className={
                            s <= fb.rating
                              ? 'fill-[#F9A825] text-[#F9A825]'
                              : 'text-gray-300'
                          }
                        />
                      ))}
                    </div>
                  </div>

                  {fb.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {fb.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-lg bg-amber-50 border border-amber-200/70 px-2.5 py-0.5 text-[10px] font-bold text-amber-900"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {fb.comment && (
                    <p className="text-xs font-medium text-gray-600">
                      &ldquo;{fb.comment}&rdquo;
                    </p>
                  )}

                  <p className="text-[10px] font-bold text-gray-400">
                    {new Date(fb.createdAt).toLocaleString('pt-BR')}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
