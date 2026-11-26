'use client';

import { useState, useMemo } from 'react';
import {
  Copy,
  Check,
  QrCode,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react';
import {
  generatePixCopiaECola,
  generateQrMatrix,
  type PixPaymentStatus,
} from '@/lib/pix';

interface PixPaymentBoxProps {
  amountInCents: number;
  status: PixPaymentStatus;
  onStatusChange: (nextStatus: PixPaymentStatus) => void;
}

const formatBRL = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

export default function PixPaymentBox({
  amountInCents,
  status,
  onStatusChange,
}: PixPaymentBoxProps) {
  const [copied, setCopied] = useState(false);

  const pixPayload = useMemo(
    () =>
      generatePixCopiaECola({
        amountInCents,
        merchantName: 'PIZZARIA PAULISTANO',
        merchantCity: 'SAO PAULO',
      }),
    [amountInCents]
  );

  const qrMatrix = useMemo(() => generateQrMatrix(pixPayload), [pixPayload]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(pixPayload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = pixPayload;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div className="rounded-3xl border border-emerald-200 bg-emerald-50/50 p-5 space-y-4">
      {/* Header & Payment Status */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <QrCode size={18} />
          </div>
          <div>
            <p className="text-sm font-black text-[#2D1B14]">Pagamento via Pix Automatizado</p>
            <p className="text-xs font-bold text-gray-500">
              Escaneie o QR Code ou copie o código •{' '}
              <strong className="text-emerald-700">{formatBRL(amountInCents)}</strong>
            </p>
          </div>
        </div>

        {status === 'approved' ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-black uppercase tracking-wider text-white shadow-sm">
            <CheckCircle2 size={14} />
            Pago via Pix
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-200 px-3 py-1 text-xs font-black uppercase tracking-wider text-amber-800">
            <Clock size={13} className="animate-spin" />
            Aguardando Pagamento
          </span>
        )}
      </div>

      {/* Large Unclipped QR Code + Copia e Cola */}
      <div className="flex flex-col sm:flex-row items-center gap-5 bg-white rounded-2xl p-5 border border-emerald-100 shadow-sm">
        <div className="p-3 rounded-2xl border-2 border-emerald-200 bg-white shrink-0 shadow-inner">
          <svg
            viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
            className="w-36 h-36 sm:w-40 sm:h-40"
            role="img"
            aria-label="QR Code Pix"
          >
            {qrMatrix.map((row, rIdx) =>
              row.map((cell, cIdx) =>
                cell ? (
                  <rect
                    key={`${rIdx}-${cIdx}`}
                    x={cIdx}
                    y={rIdx}
                    width={1}
                    height={1}
                    fill="#2D1B14"
                  />
                ) : null
              )
            )}
          </svg>
        </div>

        <div className="flex-1 w-full min-w-0 space-y-3">
          <div>
            <label
              htmlFor="pix-copia-e-cola-input"
              className="block text-[11px] font-black uppercase tracking-wider text-gray-500 mb-1.5"
            >
              Código Pix Copia e Cola
            </label>
            <input
              id="pix-copia-e-cola-input"
              type="text"
              readOnly
              value={pixPayload}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs font-mono text-gray-700 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleCopyCode}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2D1B14] px-4 py-3 text-xs font-black uppercase tracking-wider text-white hover:bg-black transition-all shadow-md"
          >
            {copied ? (
              <>
                <Check size={15} className="text-emerald-400" />
                <span>Código Pix Copiado!</span>
              </>
            ) : (
              <>
                <Copy size={15} />
                <span>Copiar código Pix</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Simulation / Confirmation Toggle */}
      <div className="flex items-center justify-between gap-2">
        {status === 'approved' ? (
          <div className="flex items-center justify-between w-full rounded-xl bg-emerald-100/70 border border-emerald-200 px-4 py-2.5 text-xs font-bold text-emerald-900">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
              Pagamento Pix confirmado e pronto para envio!
            </span>
            <button
              type="button"
              onClick={() => onStatusChange('awaiting')}
              className="text-[11px] underline text-gray-600 hover:text-gray-900 ml-3"
            >
              Resetar
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onStatusChange('approved')}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-100/90 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-emerald-900 hover:bg-emerald-200 transition-all"
          >
            <Sparkles size={14} className="text-emerald-700" />
            <span>Simular Pagamento Aprovado</span>
          </button>
        )}
      </div>
    </div>
  );
}
