'use client';

import { useState, useEffect } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import {
  Bike,
  MapPin,
  Plus,
  Trash2,
  Phone,
  Car,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  db,
  DEFAULT_TENANT_ID,
  resolveTenantId,
  getDeliverySettingsDocId,
} from '@/lib/firebase';

export const DELIVERY_SETTINGS_DOC_ID = 'delivery';

export interface Courier {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
  active: boolean;
}

export interface NeighborhoodFee {
  id: string;
  neighborhood: string;
  /** Fee in cents (e.g. 700 = R$ 7,00) */
  fee: number;
}

export function parseCouriers(raw: unknown): Courier[] {
  if (!Array.isArray(raw)) return [];
  const result: Courier[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.id !== 'string' || typeof obj.name !== 'string' || !obj.name.trim()) continue;
    result.push({
      id: obj.id,
      name: obj.name.trim(),
      phone: typeof obj.phone === 'string' ? obj.phone.trim() : '',
      vehicle: typeof obj.vehicle === 'string' ? obj.vehicle.trim() : '',
      active: obj.active !== false,
    });
  }
  return result;
}

export function parseNeighborhoodFees(raw: unknown): NeighborhoodFee[] {
  if (!Array.isArray(raw)) return [];
  const result: NeighborhoodFee[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (
      typeof obj.id !== 'string' ||
      typeof obj.neighborhood !== 'string' ||
      !obj.neighborhood.trim() ||
      typeof obj.fee !== 'number' ||
      !Number.isFinite(obj.fee)
    ) {
      continue;
    }
    result.push({
      id: obj.id,
      neighborhood: obj.neighborhood.trim(),
      fee: Math.max(0, Math.round(obj.fee)),
    });
  }
  return result;
}

const formatBRL = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

export default function DeliveryManagement() {
  const [tenantId, setTenantId] = useState<string>(DEFAULT_TENANT_ID);
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [neighborhoodFees, setNeighborhoodFees] = useState<NeighborhoodFee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Courier form state
  const [courierName, setCourierName] = useState('');
  const [courierPhone, setCourierPhone] = useState('');
  const [courierVehicle, setCourierVehicle] = useState('');

  // Neighborhood fee form state
  const [neighborhoodName, setNeighborhoodName] = useState('');
  const [neighborhoodFeeInput, setNeighborhoodFeeInput] = useState('');

  useEffect(() => {
    const activeTenant = resolveTenantId();
    setTenantId(activeTenant);

    const settingsRef = doc(db, 'settings', getDeliverySettingsDocId(activeTenant));
    const unsubscribe = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Record<string, unknown>;
          setCouriers(parseCouriers(data.couriers));
          setNeighborhoodFees(parseNeighborhoodFees(data.neighborhoodFees));
        } else {
          setCouriers([]);
          setNeighborhoodFees([]);
        }
        setIsLoading(false);
      },
      (err) => {
        console.error('[DeliveryManagement] Erro ao carregar configurações de entrega:', err);
        setFeedback({
          type: 'error',
          message: 'Não foi possível carregar os dados de entregadores e taxas.',
        });
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const persistDeliverySettings = async (
    nextCouriers: Courier[],
    nextFees: NeighborhoodFee[],
    successMsg: string
  ) => {
    setIsSaving(true);
    setFeedback(null);
    try {
      await setDoc(
        doc(db, 'settings', getDeliverySettingsDocId(tenantId)),
        {
          tenantId,
          couriers: nextCouriers,
          neighborhoodFees: nextFees,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      setFeedback({ type: 'success', message: successMsg });
    } catch (error) {
      console.error('[DeliveryManagement] Erro ao salvar:', error);
      setFeedback({
        type: 'error',
        message: 'Falha ao salvar alterações no Firestore. Verifique sua permissão de administrador.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddCourier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courierName.trim() || isSaving) return;

    const newCourier: Courier = {
      id: `courier-${Date.now()}`,
      name: courierName.trim(),
      phone: courierPhone.trim(),
      vehicle: courierVehicle.trim(),
      active: true,
    };

    const nextCouriers = [...couriers, newCourier];
    await persistDeliverySettings(
      nextCouriers,
      neighborhoodFees,
      `Entregador "${newCourier.name}" cadastrado com sucesso.`
    );
    setCourierName('');
    setCourierPhone('');
    setCourierVehicle('');
  };

  const handleToggleCourier = async (id: string) => {
    if (isSaving) return;
    const nextCouriers = couriers.map((c) => (c.id === id ? { ...c, active: !c.active } : c));
    await persistDeliverySettings(nextCouriers, neighborhoodFees, 'Status do entregador atualizado.');
  };

  const handleRemoveCourier = async (id: string) => {
    if (isSaving) return;
    const target = couriers.find((c) => c.id === id);
    const nextCouriers = couriers.filter((c) => c.id !== id);
    await persistDeliverySettings(
      nextCouriers,
      neighborhoodFees,
      `Entregador "${target?.name ?? ''}" removido.`
    );
  };

  const handleAddNeighborhoodFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!neighborhoodName.trim() || !neighborhoodFeeInput.trim() || isSaving) return;

    const parsedValue = Number.parseFloat(neighborhoodFeeInput.replace(',', '.'));
    if (!Number.isFinite(parsedValue) || parsedValue < 0) {
      setFeedback({ type: 'error', message: 'Informe um valor de taxa válido.' });
      return;
    }

    const feeInCents = Math.round(parsedValue * 100);
    const newEntry: NeighborhoodFee = {
      id: `bairro-${Date.now()}`,
      neighborhood: neighborhoodName.trim(),
      fee: feeInCents,
    };

    const nextFees = [...neighborhoodFees, newEntry].sort((a, b) =>
      a.neighborhood.localeCompare(b.neighborhood, 'pt-BR')
    );

    await persistDeliverySettings(
      couriers,
      nextFees,
      `Taxa para "${newEntry.neighborhood}" (${formatBRL(feeInCents)}) salva.`
    );
    setNeighborhoodName('');
    setNeighborhoodFeeInput('');
  };

  const handleRemoveNeighborhoodFee = async (id: string) => {
    if (isSaving) return;
    const target = neighborhoodFees.find((n) => n.id === id);
    const nextFees = neighborhoodFees.filter((n) => n.id !== id);
    await persistDeliverySettings(
      couriers,
      nextFees,
      `Bairro "${target?.neighborhood ?? ''}" removido da tabela.`
    );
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

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 items-start">
        {/* Section 1: Motoboys / Couriers */}
        <section className="rounded-[2rem] border border-gray-100 bg-white p-8 shadow-sm space-y-6">
          <div className="flex items-center gap-3 border-b border-gray-100 pb-4">
            <div className="w-11 h-11 rounded-2xl bg-red-50 text-[#ED1C24] flex items-center justify-center">
              <Bike size={22} />
            </div>
            <div>
              <h3 className="text-lg font-black text-[#2D1B14]">Entregadores &amp; Motoboys</h3>
              <p className="text-xs text-gray-400 font-medium">
                Cadastre a equipe para atribuição rápida nos pedidos do KDS
              </p>
            </div>
          </div>

          <form onSubmit={handleAddCourier} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              disabled={isSaving}
              placeholder="Nome do entregador"
              value={courierName}
              onChange={(e) => setCourierName(e.target.value)}
              className="rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs font-medium focus:border-[#ED1C24] focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              disabled={isSaving}
              placeholder="Telefone / WhatsApp"
              value={courierPhone}
              onChange={(e) => setCourierPhone(e.target.value)}
              className="rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs font-medium focus:border-[#ED1C24] focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              disabled={isSaving}
              placeholder="Veículo / Placa (ex: Moto ABC-1234)"
              value={courierVehicle}
              onChange={(e) => setCourierVehicle(e.target.value)}
              className="rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs font-medium focus:border-[#ED1C24] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={isSaving}
              className="sm:col-span-3 inline-flex items-center justify-center gap-2 rounded-xl bg-[#ED1C24] px-4 py-3 text-xs font-black uppercase tracking-widest text-white hover:bg-[#C1121F] transition-all disabled:opacity-50"
            >
              <Plus size={15} />
              Cadastrar Entregador
            </button>
          </form>

          <div className="space-y-3">
            {isLoading ? (
              <p className="text-xs text-gray-400 py-6 text-center">Carregando entregadores...</p>
            ) : couriers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-200 p-8 text-center text-xs text-gray-400 font-medium">
                Nenhum entregador cadastrado até o momento.
              </div>
            ) : (
              couriers.map((courier) => (
                <div
                  key={courier.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border p-4 transition-all ${
                    courier.active
                      ? 'border-gray-100 bg-gray-50/60'
                      : 'border-gray-200 bg-gray-100/60 opacity-65'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-[#2D1B14]">{courier.name}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wider ${
                          courier.active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-gray-200 text-gray-600'
                        }`}
                      >
                        {courier.active ? 'Ativo' : 'Inativo'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-500 font-medium">
                      {courier.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone size={11} />
                          {courier.phone}
                        </span>
                      )}
                      {courier.vehicle && (
                        <span className="inline-flex items-center gap-1">
                          <Car size={11} />
                          {courier.vehicle}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleToggleCourier(courier.id)}
                      className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[10px] font-bold text-gray-600 hover:bg-gray-50"
                    >
                      {courier.active ? 'Pausar' : 'Ativar'}
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleRemoveCourier(courier.id)}
                      aria-label={`Remover entregador ${courier.name}`}
                      className="rounded-lg bg-rose-50 p-2 text-rose-600 hover:bg-rose-100"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Section 2: Delivery Fees by Neighborhood */}
        <section className="rounded-[2rem] border border-gray-100 bg-white p-8 shadow-sm space-y-6">
          <div className="flex items-center gap-3 border-b border-gray-100 pb-4">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 text-[#F9A825] flex items-center justify-center">
              <MapPin size={22} />
            </div>
            <div>
              <h3 className="text-lg font-black text-[#2D1B14]">Taxas por Bairro / Região</h3>
              <p className="text-xs text-gray-400 font-medium">
                Valores exibidos dinamicamente no checkout do cliente
              </p>
            </div>
          </div>

          <form onSubmit={handleAddNeighborhoodFee} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              disabled={isSaving}
              placeholder="Bairro ou Região (ex: Centro)"
              value={neighborhoodName}
              onChange={(e) => setNeighborhoodName(e.target.value)}
              className="sm:col-span-2 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs font-medium focus:border-[#ED1C24] focus:bg-white focus:outline-none"
            />
            <input
              type="number"
              step="0.01"
              min="0"
              required
              disabled={isSaving}
              placeholder="Taxa R$ (ex: 6.00)"
              value={neighborhoodFeeInput}
              onChange={(e) => setNeighborhoodFeeInput(e.target.value)}
              className="rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs font-medium focus:border-[#ED1C24] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={isSaving}
              className="sm:col-span-3 inline-flex items-center justify-center gap-2 rounded-xl bg-[#2D1B14] px-4 py-3 text-xs font-black uppercase tracking-widest text-white hover:bg-black transition-all disabled:opacity-50"
            >
              <Plus size={15} />
              Adicionar Bairro / Taxa
            </button>
          </form>

          <div className="space-y-2.5">
            {isLoading ? (
              <p className="text-xs text-gray-400 py-6 text-center">Carregando tabela de taxas...</p>
            ) : neighborhoodFees.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-200 p-8 text-center text-xs text-gray-400 font-medium">
                Nenhuma taxa por bairro cadastrada. Adicione os bairros atendidos acima.
              </div>
            ) : (
              neighborhoodFees.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between rounded-2xl border border-gray-100 bg-gray-50/60 px-4 py-3"
                >
                  <div className="flex items-center gap-2.5">
                    <MapPin size={14} className="text-[#ED1C24]" />
                    <span className="text-xs font-bold text-[#2D1B14]">{entry.neighborhood}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-lg bg-white border border-gray-200 px-2.5 py-1 text-xs font-black text-[#2D1B14]">
                      {entry.fee === 0 ? 'Grátis' : formatBRL(entry.fee)}
                    </span>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleRemoveNeighborhoodFee(entry.id)}
                      aria-label={`Remover bairro ${entry.neighborhood}`}
                      className="rounded-lg bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
