'use client';

import { useState, useEffect, useMemo } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import {
  Clock,
  Save,
  CheckCircle2,
  AlertCircle,
  Power,
  Calendar,
} from 'lucide-react';
import {
  db,
  DEFAULT_TENANT_ID,
  resolveTenantId,
  getHoursSettingsDocId,
} from '@/lib/firebase';
import {
  ORDERED_DAYS,
  createDefaultStoreHours,
  parseStoreHoursConfig,
  evaluateStoreStatus,
  type StoreHoursConfig,
  type StoreOperatingMode,
  type DayOfWeekKey,
} from '@/lib/store-hours';

export default function HoursManagement() {
  const [tenantId, setTenantId] = useState<string>(DEFAULT_TENANT_ID);
  const [config, setConfig] = useState<StoreHoursConfig>(() =>
    createDefaultStoreHours(DEFAULT_TENANT_ID)
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  useEffect(() => {
    const activeTenant = resolveTenantId();
    setTenantId(activeTenant);

    const hoursRef = doc(db, 'settings', getHoursSettingsDocId(activeTenant));
    const unsubscribe = onSnapshot(
      hoursRef,
      (snap) => {
        if (snap.exists()) {
          setConfig(parseStoreHoursConfig(snap.data(), activeTenant));
        } else {
          setConfig(createDefaultStoreHours(activeTenant));
        }
        setIsLoading(false);
      },
      (err) => {
        console.error('[HoursManagement] Erro ao carregar horários:', err);
        setFeedback({
          type: 'error',
          message: 'Não foi possível carregar os horários de funcionamento.',
        });
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const liveEvaluation = useMemo(() => evaluateStoreStatus(config), [config]);

  const persistConfig = async (nextConfig: StoreHoursConfig, successMsg: string) => {
    setIsSaving(true);
    setFeedback(null);
    try {
      await setDoc(
        doc(db, 'settings', getHoursSettingsDocId(tenantId)),
        {
          ...nextConfig,
          tenantId,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      setFeedback({ type: 'success', message: successMsg });
    } catch (error) {
      console.error('[HoursManagement] Erro ao salvar horários:', error);
      setFeedback({
        type: 'error',
        message: 'Falha ao salvar horários no Firestore. Verifique sua permissão de administrador.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleModeChange = async (newMode: StoreOperatingMode) => {
    if (isSaving) return;
    const nextConfig: StoreHoursConfig = {
      ...config,
      mode: newMode,
    };
    setConfig(nextConfig);

    const modeLabels: Record<StoreOperatingMode, string> = {
      auto: 'Modo Automático (por tabela de horários)',
      open: 'Forçar Loja Aberta (Manual)',
      closed: 'Forçar Loja Fechada (Manual)',
    };

    await persistConfig(nextConfig, `Status alterado para: ${modeLabels[newMode]}.`);
  };

  const handleDayChange = (
    dayKey: DayOfWeekKey,
    field: 'enabled' | 'openTime' | 'closeTime',
    value: boolean | string
  ) => {
    setConfig((prev) => ({
      ...prev,
      schedule: {
        ...prev.schedule,
        [dayKey]: {
          ...prev.schedule[dayKey],
          [field]: value,
        },
      },
    }));
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    await persistConfig(config, 'Tabela de horários da semana salva com sucesso.');
  };

  return (
    <div className="space-y-8">
      {/* Live Status Banner */}
      <div className="rounded-[2rem] border border-gray-100 bg-white p-6 sm:p-8 shadow-sm flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
              liveEvaluation.isOpen
                ? 'bg-emerald-50 text-emerald-600'
                : 'bg-red-50 text-[#ED1C24]'
            }`}
          >
            <Power size={26} />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-widest ${
                  liveEvaluation.isOpen
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-red-100 text-red-700'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    liveEvaluation.isOpen ? 'bg-emerald-500 animate-pulse' : 'bg-red-600'
                  }`}
                />
                {liveEvaluation.isOpen ? 'Loja Aberta na Vitrine' : 'Loja Fechada na Vitrine'}
              </span>
              <span className="text-xs font-bold text-gray-400">
                ({liveEvaluation.statusLabel})
              </span>
            </div>
            <p className="mt-1.5 text-sm font-bold text-[#2D1B14]">
              {liveEvaluation.bannerMessage}
            </p>
          </div>
        </div>

        {/* Master Override Controls */}
        <div className="flex flex-wrap items-center gap-2 bg-gray-50 p-1.5 rounded-2xl border border-gray-200">
          {(
            [
              { id: 'auto', label: 'Automático (Horário)' },
              { id: 'open', label: 'Forçar Aberto' },
              { id: 'closed', label: 'Forçar Fechado' },
            ] as { id: StoreOperatingMode; label: string }[]
          ).map((option) => {
            const active = config.mode === option.id;
            return (
              <button
                key={option.id}
                type="button"
                disabled={isSaving}
                onClick={() => handleModeChange(option.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all disabled:opacity-50 ${
                  active
                    ? option.id === 'open'
                      ? 'bg-emerald-600 text-white shadow-md'
                      : option.id === 'closed'
                      ? 'bg-[#ED1C24] text-white shadow-md'
                      : 'bg-[#2D1B14] text-white shadow-md'
                    : 'text-gray-500 hover:text-[#2D1B14] hover:bg-white'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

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

      {/* Weekly Schedule Editor */}
      <form
        onSubmit={handleSaveSchedule}
        className="rounded-[2rem] border border-gray-100 bg-white p-8 shadow-sm space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 text-[#F9A825] flex items-center justify-center">
              <Calendar size={22} />
            </div>
            <div>
              <h3 className="text-lg font-black text-[#2D1B14]">
                Grade Semanal de Expediente (Segunda a Domingo)
              </h3>
              <p className="text-xs text-gray-400 font-medium">
                Usada automaticamente quando o controle mestre está em &ldquo;Automático&rdquo;
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSaving || isLoading}
            className="inline-flex items-center gap-2 rounded-xl bg-[#ED1C24] px-6 py-3.5 text-xs font-black uppercase tracking-widest text-white shadow-lg shadow-red-600/20 hover:bg-[#C1121F] transition-all disabled:opacity-50"
          >
            <Save size={15} />
            <span>{isSaving ? 'Salvando...' : 'Salvar Horários'}</span>
          </button>
        </div>

        {isLoading ? (
          <p className="py-12 text-center text-xs text-gray-400 font-medium">
            Carregando grade de horários...
          </p>
        ) : (
          <div className="divide-y divide-gray-100">
            {ORDERED_DAYS.map(({ key, label }) => {
              const dayItem = config.schedule[key];
              return (
                <div
                  key={key}
                  className="py-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-[200px]">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={dayItem.enabled}
                      onClick={() => handleDayChange(key, 'enabled', !dayItem.enabled)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        dayItem.enabled ? 'bg-emerald-500' : 'bg-gray-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          dayItem.enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                    <div>
                      <p className="text-sm font-black text-[#2D1B14]">{label}</p>
                      <p className="text-[11px] font-bold text-gray-400">
                        {dayItem.enabled ? 'Expediente ativo' : 'Fechado / Folga'}
                      </p>
                    </div>
                  </div>

                  {dayItem.enabled ? (
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <Clock size={14} className="text-gray-400" />
                        <label htmlFor={`open-${key}`} className="text-xs font-bold text-gray-500">
                          Abre:
                        </label>
                        <input
                          id={`open-${key}`}
                          type="time"
                          value={dayItem.openTime}
                          onChange={(e) => handleDayChange(key, 'openTime', e.target.value)}
                          className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-black text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none"
                        />
                      </div>
                      <span className="text-gray-300 font-bold">—</span>
                      <div className="flex items-center gap-2">
                        <label htmlFor={`close-${key}`} className="text-xs font-bold text-gray-500">
                          Fecha:
                        </label>
                        <input
                          id={`close-${key}`}
                          type="time"
                          value={dayItem.closeTime}
                          onChange={(e) => handleDayChange(key, 'closeTime', e.target.value)}
                          className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-black text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                  ) : (
                    <span className="rounded-xl bg-gray-100 px-4 py-2 text-xs font-black uppercase tracking-wider text-gray-400">
                      Loja Fechada neste dia
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </form>
    </div>
  );
}
