'use client';

import { useState } from 'react';
import { addDoc, collection, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import {
  X,
  Star,
  Sparkles,
  CheckCircle2,
  MessageSquareHeart,
  Send,
} from 'lucide-react';
import {
  db,
  auth,
  getFeedbacksSettingsDocId,
} from '@/lib/firebase';
import {
  FEEDBACK_QUICK_TAGS,
  RATING_LABELS,
  readLocalFeedbacks,
  writeLocalFeedbacks,
  parseOrderFeedbacks,
  type OrderFeedback,
} from '@/lib/feedbacks';

interface OrderFeedbackModalProps {
  orderId: string;
  tenantId: string;
  defaultCustomerName?: string;
  onClose: () => void;
  onSubmitted: (feedback: OrderFeedback) => void;
}

export default function OrderFeedbackModal({
  orderId,
  tenantId,
  defaultCustomerName = '',
  onClose,
  onSubmitted,
}: OrderFeedbackModalProps) {
  const [rating, setRating] = useState<number>(5);
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([
    'Entrega rápida',
    'Sabor excelente',
  ]);
  const [customerName, setCustomerName] = useState<string>(
    defaultCustomerName && defaultCustomerName !== 'Cliente Online'
      ? defaultCustomerName
      : ''
  );
  const [comment, setComment] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitted, setSubmitted] = useState<boolean>(false);

  const displayedRating = hoveredRating ?? rating;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    const nowIso = new Date().toISOString();
    const cleanTenant = (tenantId || 'paulistano').trim().toLowerCase();
    const finalName = customerName.trim() || defaultCustomerName.trim() || 'Cliente Verificado';

    const newFeedback: OrderFeedback = {
      id: `fb-${Date.now()}`,
      orderId,
      tenantId: cleanTenant,
      customerName: finalName,
      rating,
      tags: selectedTags,
      comment: comment.trim(),
      createdAt: nowIso,
    };

    // 1. Save to local tenant feedback store for instant cross-tab visibility
    const currentLocal = readLocalFeedbacks(cleanTenant);
    const updatedLocal = [
      newFeedback,
      ...currentLocal.filter((f) => f.orderId !== orderId),
    ];
    writeLocalFeedbacks(cleanTenant, updatedLocal);

    // 2. Persist in Firestore `feedbacks` collection
    try {
      const docRef = await addDoc(collection(db, 'feedbacks'), {
        orderId: newFeedback.orderId,
        tenantId: newFeedback.tenantId,
        customerName: newFeedback.customerName,
        rating: newFeedback.rating,
        tags: newFeedback.tags,
        comment: newFeedback.comment,
        createdAt: newFeedback.createdAt,
      });
      newFeedback.id = docRef.id;
    } catch {
      // Continues with mirror/local persistence if collection rule restricts unauthenticated write
    }

    // 3. When authenticated (or admin testing), also sync `orders/<orderId>` & `settings/feedbacks`
    if (auth.currentUser) {
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          feedbackRating: newFeedback.rating,
          feedbackTags: newFeedback.tags,
          feedbackComment: newFeedback.comment,
          feedbackCustomerName: newFeedback.customerName,
          feedbackCreatedAt: newFeedback.createdAt,
        });
      } catch {
        // Ignore if orderId is local
      }

      try {
        const settingsRef = doc(db, 'settings', getFeedbacksSettingsDocId(cleanTenant));
        const snap = await getDoc(settingsRef);
        const existingRemote = snap.exists()
          ? parseOrderFeedbacks((snap.data() as Record<string, unknown>).feedbacks, cleanTenant)
          : [];
        const merged = [
          newFeedback,
          ...existingRemote.filter((f) => f.orderId !== orderId),
        ];
        await setDoc(
          settingsRef,
          {
            tenantId: cleanTenant,
            feedbacks: merged,
            updatedAt: nowIso,
          },
          { merge: true }
        );
      } catch {
        // Ignore settings write error
      }
    }

    setIsSubmitting(false);
    setSubmitted(true);
    window.setTimeout(() => {
      onSubmitted(newFeedback);
    }, 900);
  };

  return (
    <div className="fixed inset-0 z-[135] flex items-center justify-center p-4 sm:p-6">
      <button
        type="button"
        aria-label="Fechar avaliação"
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-md"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-feedback-title"
        className="relative z-10 w-full max-w-md rounded-[2rem] bg-[#FDFCFB] shadow-2xl border border-gray-100 overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <header className="bg-white border-b border-gray-100 px-6 py-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-[#F9A825] flex items-center justify-center shrink-0">
              <MessageSquareHeart size={20} className="text-[#ED1C24]" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-[#ED1C24]">
                Pedido #{orderId.slice(-5).toUpperCase()}
              </span>
              <h2
                id="order-feedback-title"
                className="text-base sm:text-lg font-black text-[#2D1B14] leading-tight"
              >
                Avalie sua Experiência
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de avaliação"
            className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors"
          >
            <X size={20} />
          </button>
        </header>

        {submitted ? (
          <div className="p-8 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 size={34} />
            </div>
            <h3 className="text-xl font-black text-[#2D1B14]">
              Obrigado pela sua avaliação!
            </h3>
            <p className="text-xs font-medium text-gray-500 max-w-xs mx-auto">
              Seu feedback ajuda nossa equipe a manter a qualidade das pizzas, açaís e entregas sempre nota 10.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* Star Rating Selector */}
            <div className="rounded-2xl border border-amber-100 bg-amber-50/50 p-4 text-center space-y-2.5">
              <p className="text-xs font-black uppercase tracking-wider text-[#2D1B14]">
                Quantas estrelas nosso pedido merece?
              </p>

              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((starValue) => {
                  const isActive = starValue <= displayedRating;
                  return (
                    <button
                      key={starValue}
                      type="button"
                      onClick={() => setRating(starValue)}
                      onMouseEnter={() => setHoveredRating(starValue)}
                      onMouseLeave={() => setHoveredRating(null)}
                      aria-label={`Avaliar com ${starValue} ${
                        starValue === 1 ? 'estrela' : 'estrelas'
                      }`}
                      className="p-1.5 rounded-xl transition-transform hover:scale-110 active:scale-95 focus:outline-none"
                    >
                      <Star
                        size={32}
                        className={`transition-colors ${
                          isActive
                            ? 'fill-[#F9A825] text-[#F9A825] drop-shadow-sm'
                            : 'text-gray-300'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <p className="text-xs font-black text-amber-900">
                {RATING_LABELS[displayedRating] ?? 'Excelente!'}
              </p>
            </div>

            {/* Quick Compliment / Criticism Tags */}
            <div className="space-y-2">
              <span className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-gray-500">
                <Sparkles size={13} className="text-[#F9A825]" />
                O que mais se destacou? (Opcional)
              </span>
              <div className="flex flex-wrap gap-2">
                {FEEDBACK_QUICK_TAGS.map((tag) => {
                  const selected = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      aria-pressed={selected}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all border ${
                        selected
                          ? 'border-[#2D1B14] bg-[#2D1B14] text-white shadow-sm'
                          : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Customer Name */}
            <div className="space-y-1.5">
              <label
                htmlFor="feedback-customer-name"
                className="block text-[11px] font-black uppercase tracking-wider text-gray-500"
              >
                Seu Nome (Opcional)
              </label>
              <input
                id="feedback-customer-name"
                type="text"
                placeholder="Ex: Gabriel S."
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-xs font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:outline-none"
              />
            </div>

            {/* Free Comment Textarea */}
            <div className="space-y-1.5">
              <label
                htmlFor="feedback-comment-input"
                className="block text-[11px] font-black uppercase tracking-wider text-gray-500"
              >
                Comentário ou Sugestão (Opcional)
              </label>
              <textarea
                id="feedback-comment-input"
                rows={3}
                placeholder="Conte como estava a pizza, temperatura, entrega..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-white p-3.5 text-xs font-medium text-[#2D1B14] focus:border-[#ED1C24] focus:outline-none resize-none"
              />
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-2xl bg-[#ED1C24] py-4 px-6 text-xs font-black uppercase tracking-widest text-white hover:bg-red-600 transition-all shadow-lg shadow-red-600/20 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Send size={15} />
              <span>{isSubmitting ? 'Enviando Avaliação...' : 'Enviar Avaliação'}</span>
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
