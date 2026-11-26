'use client';

import { useState } from 'react';
import {
  Gift,
  Sparkles,
  CheckCircle2,
  Search,
  X,
} from 'lucide-react';
import {
  normalizeCustomerKey,
  calculateCashbackEarned,
  type CustomerLoyaltyWallet,
} from '@/lib/loyalty';

interface LoyaltyCashbackBoxProps {
  customerIdentifier: string;
  onCustomerIdentifierChange: (value: string) => void;
  activeWallet: CustomerLoyaltyWallet | null;
  isRedeeming: boolean;
  onToggleRedeem: (redeem: boolean) => void;
  redeemableAmountCents: number;
  eligibleOrderAmountCents: number;
  onLookupCustomer: (normalizedKey: string, rawInput: string) => void;
}

const formatBRL = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

export default function LoyaltyCashbackBox({
  customerIdentifier,
  onCustomerIdentifierChange,
  activeWallet,
  isRedeeming,
  onToggleRedeem,
  redeemableAmountCents,
  eligibleOrderAmountCents,
  onLookupCustomer,
}: LoyaltyCashbackBoxProps) {
  const [inputError, setInputError] = useState('');

  const estimatedCashbackNextOrder = calculateCashbackEarned(eligibleOrderAmountCents);

  const handleConsult = () => {
    setInputError('');
    const key = normalizeCustomerKey(customerIdentifier);
    if (key.length < 10) {
      setInputError('Digite um WhatsApp (com DDD) ou CPF válido (mín. 10 dígitos).');
      return;
    }
    onLookupCustomer(key, customerIdentifier.trim());
  };

  const handleClear = () => {
    setInputError('');
    onToggleRedeem(false);
    onCustomerIdentifierChange('');
    onLookupCustomer('', '');
  };

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#F9A825] text-[#2D1B14] flex items-center justify-center shrink-0 shadow-sm">
            <Gift size={15} />
          </div>
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-[#2D1B14]">
              Programa de Fidelidade • 5% Cashback
            </p>
            <p className="text-[10px] font-bold text-amber-800">
              Ganhe{' '}
              <strong>{formatBRL(estimatedCashbackNextOrder)}</strong> de volta neste pedido
            </p>
          </div>
        </div>
      </div>

      {/* Customer Phone / CPF Lookup */}
      <div className="flex gap-2">
        <input
          type="text"
          placeholder="Seu WhatsApp ou CPF (ex: 11999999999)"
          value={customerIdentifier}
          onChange={(e) => {
            onCustomerIdentifierChange(e.target.value);
            if (inputError) setInputError('');
          }}
          className="flex-1 rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:outline-none"
        />
        {activeWallet ? (
          <button
            type="button"
            onClick={handleClear}
            title="Trocar cliente"
            aria-label="Trocar cliente fidelidade"
            className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-black text-gray-500 hover:bg-gray-100 transition-colors"
          >
            <X size={14} />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleConsult}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D1B14] px-3.5 py-2 text-xs font-black uppercase tracking-wider text-white hover:bg-black transition-all"
          >
            <Search size={13} />
            <span>Consultar</span>
          </button>
        )}
      </div>

      {inputError && (
        <p role="alert" className="text-[11px] font-bold text-red-600">
          {inputError}
        </p>
      )}

      {/* Wallet Balance & One-Click Redemption */}
      {activeWallet && (
        <div className="rounded-xl bg-white border border-amber-200/80 p-3 space-y-2.5 shadow-sm">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider text-gray-400">
                Saldo Disponível ({activeWallet.points} pts)
              </p>
              <p className="text-sm font-black text-emerald-700">
                {formatBRL(activeWallet.balanceCents)}
              </p>
            </div>

            {activeWallet.balanceCents > 0 ? (
              <button
                type="button"
                onClick={() => onToggleRedeem(!isRedeeming)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-black uppercase tracking-wider transition-all ${
                  isRedeeming
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                }`}
              >
                {isRedeeming ? (
                  <>
                    <CheckCircle2 size={13} />
                    <span>Aplicado (-{formatBRL(redeemableAmountCents)})</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={13} />
                    <span>Resgatar Saldo</span>
                  </>
                )}
              </button>
            ) : (
              <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-[10px] font-bold text-gray-500">
                Acumulando 5% neste pedido
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
