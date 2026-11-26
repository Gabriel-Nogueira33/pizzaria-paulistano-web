'use client';

import {
  ArrowLeft,
  X,
  CreditCard,
  Banknote,
  QrCode,
  MapPin,
  Ticket,
  Clock,
  CheckCircle2,
  Gift,
  Navigation,
} from 'lucide-react';
import PixPaymentBox from './pix-payment-box';
import LoyaltyCashbackBox from './loyalty-cashback-box';
import { type CheckoutPaymentMethod, type PixPaymentStatus } from '@/lib/pix';
import { type CustomerLoyaltyWallet } from '@/lib/loyalty';
import { type GeoShippingQuote } from '@/lib/maps';

interface CheckoutPaymentModalProps {
  itemCount: number;
  subtotal: number;
  discountAmount: number;
  appliedCouponCode?: string;
  cashbackRedeemed?: number;
  cashbackEarned?: number;
  customerIdentifier?: string;
  onCustomerIdentifierChange?: (value: string) => void;
  activeLoyaltyWallet?: CustomerLoyaltyWallet | null;
  isRedeemingCashback?: boolean;
  onToggleRedeemCashback?: (redeem: boolean) => void;
  redeemableCashbackCents?: number;
  eligibleCashbackBase?: number;
  onLookupCustomer?: (normalizedKey: string, rawInput: string) => void;
  shippingAddressInput?: string;
  onShippingAddressChange?: (value: string) => void;
  geoShippingQuote?: GeoShippingQuote | null;
  isCalculatingShipping?: boolean;
  shippingError?: string;
  onCalculateGeoShipping?: () => void;
  onClearGeoShipping?: () => void;
  neighborhoodLabel: string;
  deliveryFee: number;
  finalTotal: number;
  paymentMethod: CheckoutPaymentMethod;
  onPaymentMethodChange: (method: CheckoutPaymentMethod) => void;
  pixPaymentStatus: PixPaymentStatus;
  onPixStatusChange: (status: PixPaymentStatus) => void;
  cashChangeFor: string;
  onCashChangeFor: (value: string) => void;
  isStoreOpen: boolean;
  storeBannerMessage: string;
  isOpeningWhatsApp: boolean;
  onBackToCart: () => void;
  onClose: () => void;
  onConfirmOrder: () => void;
}

const formatBRL = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

export default function CheckoutPaymentModal({
  itemCount,
  subtotal,
  discountAmount,
  appliedCouponCode,
  cashbackRedeemed = 0,
  cashbackEarned = 0,
  customerIdentifier = '',
  onCustomerIdentifierChange,
  activeLoyaltyWallet = null,
  isRedeemingCashback = false,
  onToggleRedeemCashback,
  redeemableCashbackCents = 0,
  eligibleCashbackBase = 0,
  onLookupCustomer,
  shippingAddressInput = '',
  onShippingAddressChange,
  geoShippingQuote = null,
  isCalculatingShipping = false,
  shippingError = '',
  onCalculateGeoShipping,
  onClearGeoShipping,
  neighborhoodLabel,
  deliveryFee,
  finalTotal,
  paymentMethod,
  onPaymentMethodChange,
  pixPaymentStatus,
  onPixStatusChange,
  cashChangeFor,
  onCashChangeFor,
  isStoreOpen,
  storeBannerMessage,
  isOpeningWhatsApp,
  onBackToCart,
  onClose,
  onConfirmOrder,
}: CheckoutPaymentModalProps) {
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6">
      <button
        type="button"
        aria-label="Fechar tela de pagamento"
        onClick={onClose}
        className="absolute inset-0 bg-black/65 backdrop-blur-md"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-payment-title"
        className="relative z-10 w-full max-w-xl max-h-[92vh] rounded-[2rem] bg-[#FDFCFB] shadow-2xl flex flex-col overflow-hidden border border-gray-100"
      >
        {/* Modal Header */}
        <header className="shrink-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToCart}
              aria-label="Voltar ao carrinho"
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-black uppercase tracking-wider text-[#2D1B14] hover:bg-gray-100 transition-colors"
            >
              <ArrowLeft size={14} />
              <span>Carrinho</span>
            </button>
            <div>
              <h2
                id="checkout-payment-title"
                className="text-base sm:text-lg font-black text-[#2D1B14] leading-tight"
              >
                Pagamento e Confirmação
              </h2>
              <p className="text-[11px] font-medium text-gray-400">
                Escolha como deseja pagar para enviar seu pedido
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors"
          >
            <X size={20} />
          </button>
        </header>

        {/* Scrollable Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Financial Summary Card */}
          <div className="rounded-2xl border border-gray-100 bg-white p-4 space-y-2.5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-gray-500">
              <span>Resumo ({itemCount} {itemCount === 1 ? 'item' : 'itens'})</span>
              <span>{formatBRL(subtotal)}</span>
            </div>

            {appliedCouponCode && discountAmount > 0 && (
              <div className="flex items-center justify-between text-xs font-bold text-emerald-600">
                <span className="inline-flex items-center gap-1">
                  <Ticket size={12} />
                  Cupom ({appliedCouponCode})
                </span>
                <span>- {formatBRL(discountAmount)}</span>
              </div>
            )}

            {cashbackRedeemed > 0 && (
              <div className="flex items-center justify-between text-xs font-bold text-amber-700">
                <span className="inline-flex items-center gap-1">
                  <Gift size={12} />
                  Resgate de Cashback
                </span>
                <span>- {formatBRL(cashbackRedeemed)}</span>
              </div>
            )}

            <div className="flex items-center justify-between text-xs font-bold text-gray-500">
              <span className="inline-flex items-center gap-1">
                <MapPin size={12} className="text-[#ED1C24]" />
                {neighborhoodLabel}
              </span>
              <span>{deliveryFee === 0 ? 'Grátis' : formatBRL(deliveryFee)}</span>
            </div>

            {geoShippingQuote && (
              <div className="rounded-xl bg-blue-50/70 border border-blue-100 px-3 py-1.5 flex items-center justify-between text-[11px] font-bold text-blue-900">
                <span className="inline-flex items-center gap-1">
                  <Navigation size={11} className="text-blue-600" />
                  Distância calculada: {geoShippingQuote.distanceKm.toFixed(1).replace('.', ',')} km
                </span>
                <span className="text-[10px] text-blue-700">{geoShippingQuote.ruleSummary}</span>
              </div>
            )}

            <div className="pt-2.5 border-t border-gray-100 flex items-center justify-between">
              <span className="text-sm font-black uppercase tracking-wider text-[#2D1B14]">
                Total a Pagar
              </span>
              <span className="text-xl font-black text-[#ED1C24]">
                {formatBRL(finalTotal)}
              </span>
            </div>

            {cashbackEarned > 0 && (
              <div className="rounded-xl bg-amber-50 border border-amber-200/70 px-3 py-1.5 flex items-center justify-between text-[11px] font-bold text-amber-900">
                <span className="inline-flex items-center gap-1">
                  <Gift size={12} className="text-[#F9A825]" />
                  Cashback gerado neste pedido (5%):
                </span>
                <strong>+ {formatBRL(cashbackEarned)}</strong>
              </div>
            )}
          </div>

          {/* Interactive Geolocation Shipping Calculator inside Checkout Modal */}
          {onShippingAddressChange && onCalculateGeoShipping && (
            <div className="rounded-2xl border border-gray-200 bg-white p-4 space-y-2.5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="checkout-modal-geo-shipping"
                  className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#2D1B14]"
                >
                  <Navigation size={13} className="text-[#ED1C24]" />
                  Frete Dinâmico por CEP / Endereço
                </label>
                {geoShippingQuote && onClearGeoShipping && (
                  <button
                    type="button"
                    onClick={onClearGeoShipping}
                    className="text-[10px] font-black uppercase tracking-wider text-gray-400 hover:text-red-600 transition-colors"
                  >
                    Usar taxa por bairro
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                <input
                  id="checkout-modal-geo-shipping"
                  type="text"
                  placeholder="Digite seu CEP (ex: 02814-000) ou Endereço com nº"
                  value={shippingAddressInput}
                  onChange={(e) => onShippingAddressChange(e.target.value)}
                  className="flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2 text-xs font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={onCalculateGeoShipping}
                  disabled={isCalculatingShipping || !shippingAddressInput.trim()}
                  className="rounded-xl bg-[#2D1B14] px-3.5 py-2 text-xs font-black uppercase tracking-wider text-white hover:bg-black transition-all disabled:opacity-40"
                >
                  {isCalculatingShipping ? 'Calculando...' : 'Calcular Km'}
                </button>
              </div>

              {shippingError && (
                <p role="alert" className="text-[11px] font-bold text-red-600">
                  {shippingError}
                </p>
              )}

              {geoShippingQuote && (
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-black text-[#2D1B14] truncate">
                      {geoShippingQuote.formattedAddress}
                    </p>
                    <p className="text-[10px] font-bold text-emerald-800">
                      {geoShippingQuote.distanceKm.toFixed(1).replace('.', ',')} km da loja •{' '}
                      {geoShippingQuote.ruleSummary}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-black text-white">
                    {formatBRL(geoShippingQuote.feeCents)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Interactive Loyalty & Cashback Lookup / Redemption inside Checkout Modal */}
          {onCustomerIdentifierChange && onToggleRedeemCashback && onLookupCustomer && (
            <LoyaltyCashbackBox
              customerIdentifier={customerIdentifier}
              onCustomerIdentifierChange={onCustomerIdentifierChange}
              activeWallet={activeLoyaltyWallet}
              isRedeeming={isRedeemingCashback}
              onToggleRedeem={onToggleRedeemCashback}
              redeemableAmountCents={redeemableCashbackCents}
              eligibleOrderAmountCents={eligibleCashbackBase}
              onLookupCustomer={onLookupCustomer}
            />
          )}

          {/* Payment Method Selector */}
          <div className="space-y-3">
            <span className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-gray-500">
              <CreditCard size={14} className="text-[#ED1C24]" />
              Selecione a Forma de Pagamento
            </span>

            <div className="grid grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => onPaymentMethodChange('pix')}
                aria-pressed={paymentMethod === 'pix'}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 p-3.5 text-xs font-black transition-all ${
                  paymentMethod === 'pix'
                    ? 'border-emerald-600 bg-emerald-600 text-white shadow-lg shadow-emerald-600/20'
                    : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                }`}
              >
                <QrCode size={20} />
                <span>Pix</span>
              </button>

              <button
                type="button"
                onClick={() => onPaymentMethodChange('card')}
                aria-pressed={paymentMethod === 'card'}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 p-3.5 text-xs font-black transition-all ${
                  paymentMethod === 'card'
                    ? 'border-[#2D1B14] bg-[#2D1B14] text-white shadow-lg'
                    : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                }`}
              >
                <CreditCard size={20} />
                <span>Cartão</span>
              </button>

              <button
                type="button"
                onClick={() => onPaymentMethodChange('cash')}
                aria-pressed={paymentMethod === 'cash'}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 p-3.5 text-xs font-black transition-all ${
                  paymentMethod === 'cash'
                    ? 'border-[#2D1B14] bg-[#2D1B14] text-white shadow-lg'
                    : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                }`}
              >
                <Banknote size={20} />
                <span>Dinheiro</span>
              </button>
            </div>
          </div>

          {/* Payment Method Specific Content */}
          {paymentMethod === 'pix' && (
            <PixPaymentBox
              amountInCents={finalTotal}
              status={pixPaymentStatus}
              onStatusChange={onPixStatusChange}
            />
          )}

          {paymentMethod === 'card' && (
            <div className="rounded-2xl border border-gray-200 bg-white p-5 flex items-center gap-3.5 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-gray-100 text-[#2D1B14] flex items-center justify-center shrink-0">
                <CreditCard size={20} />
              </div>
              <div>
                <p className="text-sm font-black text-[#2D1B14]">
                  Pagamento com Cartão na Entrega / Retirada
                </p>
                <p className="text-xs font-medium text-gray-500">
                  O entregador levará a maquininha (aceitamos crédito e débito).
                </p>
              </div>
            </div>
          )}

          {paymentMethod === 'cash' && (
            <div className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <Banknote size={20} />
                </div>
                <div>
                  <p className="text-sm font-black text-[#2D1B14]">Pagamento em Dinheiro</p>
                  <p className="text-xs font-medium text-gray-500">
                    Informe abaixo caso precise de troco para facilitar a entrega
                  </p>
                </div>
              </div>
              <div>
                <label
                  htmlFor="checkout-modal-cash-change"
                  className="block text-[11px] font-black uppercase tracking-wider text-gray-500 mb-1.5"
                >
                  Troco para quanto? (Opcional)
                </label>
                <input
                  id="checkout-modal-cash-change"
                  type="text"
                  placeholder="Ex: 100,00 (Deixe em branco se não precisar de troco)"
                  value={cashChangeFor}
                  onChange={(e) => onCashChangeFor(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Sticky Modal Footer */}
        <footer className="shrink-0 bg-white border-t border-gray-100 p-5 space-y-3">
          {!isStoreOpen && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-center text-xs font-bold text-red-700"
            >
              {storeBannerMessage}
            </div>
          )}

          <button
            type="button"
            onClick={onConfirmOrder}
            disabled={itemCount === 0 || isOpeningWhatsApp || !isStoreOpen}
            className="w-full rounded-2xl bg-[#ED1C24] py-4 px-6 text-sm font-black uppercase tracking-widest text-white hover:bg-red-600 transition-all shadow-xl shadow-red-600/20 flex items-center justify-center gap-2 disabled:opacity-40 disabled:bg-gray-300 disabled:text-gray-600 disabled:cursor-not-allowed"
          >
            <CheckCircle2 size={18} />
            <span>
              {!isStoreOpen
                ? 'Loja Fechada no Momento'
                : isOpeningWhatsApp
                ? 'Abrindo WhatsApp...'
                : `Confirmar e Enviar Pedido • ${formatBRL(finalTotal)}`}
            </span>
          </button>

          <div className="flex items-center justify-center gap-2 text-[10px] text-gray-400 uppercase font-black tracking-widest">
            <Clock size={12} /> Entrega estimada em 40-50 min
          </div>
        </footer>
      </section>
    </div>
  );
}
