'use client';

import { useState, useEffect } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import {
  Ticket,
  Plus,
  Trash2,
  Pencil,
  CheckCircle2,
  AlertCircle,
  Calendar,
  X,
} from 'lucide-react';
import {
  db,
  DEFAULT_TENANT_ID,
  resolveTenantId,
  getCouponsSettingsDocId,
} from '@/lib/firebase';
import {
  parseCoupons,
  type DiscountCoupon,
  type CouponDiscountType,
} from '@/lib/coupons';

const formatBRL = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

export default function CouponManagement() {
  const [tenantId, setTenantId] = useState<string>(DEFAULT_TENANT_ID);
  const [coupons, setCoupons] = useState<DiscountCoupon[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Form fields
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<CouponDiscountType>('percentage');
  const [discountValueInput, setDiscountValueInput] = useState('');
  const [minOrderValueInput, setMinOrderValueInput] = useState('');
  const [expiresAt, setExpiresAt] = useState('');

  useEffect(() => {
    const activeTenant = resolveTenantId();
    setTenantId(activeTenant);

    const couponsRef = doc(db, 'settings', getCouponsSettingsDocId(activeTenant));
    const unsubscribe = onSnapshot(
      couponsRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Record<string, unknown>;
          setCoupons(parseCoupons(data.coupons, activeTenant));
        } else {
          setCoupons([]);
        }
        setIsLoading(false);
      },
      (err) => {
        console.error('[CouponManagement] Erro ao carregar cupons:', err);
        setFeedback({
          type: 'error',
          message: 'Não foi possível carregar os cupons de desconto.',
        });
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setCode('');
    setDiscountType('percentage');
    setDiscountValueInput('');
    setMinOrderValueInput('');
    setExpiresAt('');
  };

  const persistCoupons = async (nextCoupons: DiscountCoupon[], successMsg: string) => {
    setIsSaving(true);
    setFeedback(null);
    try {
      await setDoc(
        doc(db, 'settings', getCouponsSettingsDocId(tenantId)),
        {
          tenantId,
          coupons: nextCoupons,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      setFeedback({ type: 'success', message: successMsg });
    } catch (error) {
      console.error('[CouponManagement] Erro ao salvar cupons:', error);
      setFeedback({
        type: 'error',
        message: 'Falha ao salvar cupom no Firestore. Verifique sua permissão de administrador.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const normalizedCode = code.trim().toUpperCase().replace(/\s+/g, '');
    if (!normalizedCode) {
      setFeedback({ type: 'error', message: 'Informe um código válido para o cupom.' });
      return;
    }

    const duplicate = coupons.find(
      (c) => c.code === normalizedCode && c.id !== editingId
    );
    if (duplicate) {
      setFeedback({
        type: 'error',
        message: `Já existe um cupom cadastrado com o código "${normalizedCode}".`,
      });
      return;
    }

    const rawDiscount = Number.parseFloat(discountValueInput.replace(',', '.'));
    if (!Number.isFinite(rawDiscount) || rawDiscount <= 0) {
      setFeedback({ type: 'error', message: 'Informe um valor de desconto maior que zero.' });
      return;
    }

    if (discountType === 'percentage' && rawDiscount > 100) {
      setFeedback({ type: 'error', message: 'O desconto percentual não pode ultrapassar 100%.' });
      return;
    }

    const discountValue =
      discountType === 'percentage' ? Math.round(rawDiscount) : Math.round(rawDiscount * 100);

    const rawMinOrder = minOrderValueInput.trim()
      ? Number.parseFloat(minOrderValueInput.replace(',', '.'))
      : 0;
    const minOrderValue =
      Number.isFinite(rawMinOrder) && rawMinOrder > 0 ? Math.round(rawMinOrder * 100) : 0;

    if (editingId) {
      const nextCoupons = coupons.map((item) =>
        item.id === editingId
          ? {
              ...item,
              code: normalizedCode,
              discountType,
              discountValue,
              minOrderValue,
              expiresAt: expiresAt.trim() || undefined,
            }
          : item
      );
      await persistCoupons(nextCoupons, `Cupom "${normalizedCode}" atualizado com sucesso.`);
    } else {
      const newCoupon: DiscountCoupon = {
        id: `coupon-${Date.now()}`,
        tenantId,
        code: normalizedCode,
        discountType,
        discountValue,
        minOrderValue,
        expiresAt: expiresAt.trim() || undefined,
        active: true,
      };
      const nextCoupons = [newCoupon, ...coupons];
      await persistCoupons(nextCoupons, `Cupom "${normalizedCode}" criado com sucesso.`);
    }

    resetForm();
  };

  const handleEdit = (coupon: DiscountCoupon) => {
    setEditingId(coupon.id);
    setCode(coupon.code);
    setDiscountType(coupon.discountType);
    setDiscountValueInput(
      coupon.discountType === 'percentage'
        ? coupon.discountValue.toString()
        : (coupon.discountValue / 100).toFixed(2)
    );
    setMinOrderValueInput(
      coupon.minOrderValue > 0 ? (coupon.minOrderValue / 100).toFixed(2) : ''
    );
    setExpiresAt(coupon.expiresAt ?? '');
    setFeedback(null);
  };

  const handleToggleActive = async (coupon: DiscountCoupon) => {
    if (isSaving) return;
    const nextActive = !coupon.active;
    const nextCoupons = coupons.map((c) =>
      c.id === coupon.id ? { ...c, active: nextActive } : c
    );
    await persistCoupons(
      nextCoupons,
      `Cupom "${coupon.code}" ${nextActive ? 'ativado' : 'desativado'}.`
    );
  };

  const handleDelete = async (coupon: DiscountCoupon) => {
    if (isSaving) return;
    const nextCoupons = coupons.filter((c) => c.id !== coupon.id);
    if (editingId === coupon.id) resetForm();
    await persistCoupons(nextCoupons, `Cupom "${coupon.code}" removido.`);
  };

  return (
    <div className="space-y-8">
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between rounded-2xl border px-5 py-4 text-xs font-bold ${
            feedback.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
            <span>{feedback.message}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="underline ml-4">
            Fechar
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Form Card */}
        <section className="xl:col-span-5 rounded-[2rem] border border-gray-100 bg-white p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-red-50 text-[#ED1C24] flex items-center justify-center">
                <Ticket size={22} />
              </div>
              <div>
                <h3 className="text-lg font-black text-[#2D1B14]">
                  {editingId ? 'Editar Cupom' : 'Novo Cupom de Desconto'}
                </h3>
                <p className="text-xs text-gray-400 font-medium">
                  Configure códigos promocionais para o checkout
                </p>
              </div>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                title="Cancelar edição"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="coupon-code"
                className="block text-[11px] font-black uppercase tracking-wider text-gray-500"
              >
                Código do Cupom
              </label>
              <input
                id="coupon-code"
                type="text"
                required
                disabled={isSaving}
                placeholder="Ex: BEMVINDO10"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs font-black uppercase tracking-wider text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="coupon-type"
                  className="block text-[11px] font-black uppercase tracking-wider text-gray-500"
                >
                  Tipo de Desconto
                </label>
                <select
                  id="coupon-type"
                  disabled={isSaving}
                  value={discountType}
                  onChange={(e) =>
                    setDiscountType(e.target.value === 'fixed' ? 'fixed' : 'percentage')
                  }
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-xs font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none"
                >
                  <option value="percentage">Percentual (%)</option>
                  <option value="fixed">Valor Fixo (R$)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="coupon-value"
                  className="block text-[11px] font-black uppercase tracking-wider text-gray-500"
                >
                  {discountType === 'percentage' ? 'Desconto (%)' : 'Valor (R$)'}
                </label>
                <input
                  id="coupon-value"
                  type="number"
                  step={discountType === 'percentage' ? '1' : '0.01'}
                  min="1"
                  max={discountType === 'percentage' ? '100' : undefined}
                  required
                  disabled={isSaving}
                  placeholder={discountType === 'percentage' ? 'Ex: 10' : 'Ex: 15.00'}
                  value={discountValueInput}
                  onChange={(e) => setDiscountValueInput(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-xs font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="coupon-min-order"
                  className="block text-[11px] font-black uppercase tracking-wider text-gray-500"
                >
                  Pedido Mínimo (R$)
                </label>
                <input
                  id="coupon-min-order"
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={isSaving}
                  placeholder="Ex: 50.00 (Opcional)"
                  value={minOrderValueInput}
                  onChange={(e) => setMinOrderValueInput(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-xs font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="coupon-expires"
                  className="block text-[11px] font-black uppercase tracking-wider text-gray-500"
                >
                  Validade (Opcional)
                </label>
                <input
                  id="coupon-expires"
                  type="date"
                  disabled={isSaving}
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-xs font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#ED1C24] px-5 py-3.5 text-xs font-black uppercase tracking-widest text-white shadow-lg shadow-red-600/20 hover:bg-[#C1121F] transition-all disabled:opacity-50"
            >
              <Plus size={15} />
              <span>{editingId ? 'Salvar Alterações' : 'Cadastrar Cupom'}</span>
            </button>
          </form>
        </section>

        {/* Coupons List */}
        <section className="xl:col-span-7 rounded-[2rem] border border-gray-100 bg-white p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <div>
              <h3 className="text-lg font-black text-[#2D1B14]">
                Cupons Cadastrados ({coupons.length})
              </h3>
              <p className="text-xs text-gray-400 font-medium">
                Gerencie a disponibilidade e regras de cada promoção ativa
              </p>
            </div>
          </div>

          {isLoading ? (
            <p className="py-12 text-center text-xs text-gray-400 font-medium">
              Carregando cupons...
            </p>
          ) : coupons.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-200 p-12 text-center text-xs text-gray-400 font-medium">
              Nenhum cupom cadastrado para esta loja. Crie o primeiro ao lado (ex: BEMVINDO10).
            </div>
          ) : (
            <div className="space-y-3">
              {coupons.map((coupon) => (
                <div
                  key={coupon.id}
                  className={`rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4 transition-all ${
                    coupon.active
                      ? 'border-gray-100 bg-gray-50/60'
                      : 'border-gray-200 bg-gray-100/50 opacity-65'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-[#2D1B14] px-3 py-1 text-xs font-black tracking-widest text-white">
                        {coupon.code}
                      </span>
                      <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-black text-amber-900">
                        {coupon.discountType === 'percentage'
                          ? `${coupon.discountValue}% OFF`
                          : `${formatBRL(coupon.discountValue)} OFF`}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                          coupon.active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-gray-200 text-gray-600'
                        }`}
                      >
                        {coupon.active ? 'Ativo' : 'Inativo'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-[11px] font-bold text-gray-500">
                      <span>
                        Pedido mínimo:{' '}
                        <strong className="text-[#2D1B14]">
                          {coupon.minOrderValue > 0 ? formatBRL(coupon.minOrderValue) : 'Sem mínimo'}
                        </strong>
                      </span>
                      {coupon.expiresAt && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={11} />
                          Válido até{' '}
                          {new Date(`${coupon.expiresAt}T12:00:00`).toLocaleDateString('pt-BR')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleToggleActive(coupon)}
                      className={`rounded-xl border px-3 py-1.5 text-[11px] font-black uppercase tracking-wider transition-all ${
                        coupon.active
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      {coupon.active ? 'Pausar' : 'Ativar'}
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleEdit(coupon)}
                      aria-label={`Editar cupom ${coupon.code}`}
                      className="rounded-xl border border-gray-200 bg-white p-2 text-gray-600 hover:bg-gray-50"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleDelete(coupon)}
                      aria-label={`Remover cupom ${coupon.code}`}
                      className="rounded-xl bg-rose-50 p-2 text-rose-600 hover:bg-rose-100"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
