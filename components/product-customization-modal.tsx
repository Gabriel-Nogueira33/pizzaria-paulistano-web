'use client';

import { useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import type { CartCustomization } from '../hooks/use-cart';

interface ProductOption {
  id: string;
  name: string;
  unitPrice: number;
}

interface OptionGroup {
  id: string;
  name: string;
  min: number;
  max: number;
  mode: 'quantity' | 'single';
  basePrice?: boolean;
  options: ProductOption[];
}

interface ProductForCustomization {
  id: string;
  name: string;
  price: number;
  image: string;
  description: string;
}

interface ProductCustomizationModalProps {
  product: ProductForCustomization;
  initialSelection?: {
    notes?: string;
    customizations?: CartCustomization[];
    quantity: number;
  };
  onClose: () => void;
  onConfirm: (item: ProductForCustomization & { notes: string; customizations: CartCustomization[] }, quantity: number) => void;
}

const BARCA_OPTIONS: OptionGroup[] = [
  {
    id: 'tamanho', name: 'Tamanho da barca', min: 1, max: 5, mode: 'quantity', basePrice: true,
    options: [
      { id: 'media', name: 'Média', unitPrice: 3500 },
      { id: 'grande', name: 'Grande', unitPrice: 6500 },
    ],
  },
  {
    id: 'adicionais', name: 'Adicionais', min: 1, max: 3, mode: 'quantity',
    options: [
      'Paçoca', 'Granola', 'Jujuba', 'Chocobool', 'Mms', 'Leite condensado',
      'Leite em pó', 'Granulado', 'Morango', 'Amendoim', 'Sucrilhos', 'Banana',
    ].map((name) => ({ id: name.toLowerCase().replaceAll(' ', '-'), name, unitPrice: 0 })),
  },
  {
    id: 'turbinar', name: 'Quer turbinar seu açaí?', min: 1, max: 1, mode: 'single',
    options: [
      { id: 'sem-adicionais', name: 'Sem adicionais', unitPrice: 0 },
        { id: 'trufa-chocolate', name: 'Trufa de Chocolate', unitPrice: 300 },
      { id: 'banana', name: '+ Banana', unitPrice: 100 },
      { id: 'morango', name: '+ Morango', unitPrice: 100 },
      { id: 'extra-chocolate', name: 'Extra Chocolate', unitPrice: 300 },
      { id: 'extra-chocolate-branco', name: 'Extra Chocolate Branco', unitPrice: 300 },
    ],
  },
];

const ROLETTE_OPTIONS: OptionGroup[] = BARCA_OPTIONS.map((group) =>
  group.id === 'tamanho'
    ? {
        ...group,
        name: 'Tamanho da roleta',
        max: 4,
        options: [
          { id: 'medio', name: 'Médio', unitPrice: 3500 },
          { id: 'grande', name: 'Grande', unitPrice: 5000 },
        ],
      }
    : group
);

const ICE_CREAM_OPTIONS: OptionGroup[] = [
  {
    id: 'tamanho', name: 'Tamanho do copo', min: 1, max: 6, mode: 'quantity', basePrice: true,
    options: [
      { id: 'copinho', name: 'Copinho', unitPrice: 600 },
      { id: 'copao', name: 'Copão', unitPrice: 800 },
    ],
  },
  {
    id: 'sabor', name: 'Sabor', min: 1, max: 1, mode: 'single',
    options: [
      'Flocos', 'Morango', 'Sensação', 'Chocolate', 'Napolitano', 'Abacaxi ao Vinho',
      'Paulistano Rocher', 'Milho Verde', 'Maracujá', 'Leite Condensado',
    ].map((name) => ({ id: name.toLowerCase().replaceAll(' ', '-'), name, unitPrice: 0 })),
  },
];

// Açaí em copo/pote: mesmos adicionais da barca, sem o grupo de tamanho (o preço e o tamanho já são os do produto).
const ACAI_CUP_OPTIONS: OptionGroup[] = BARCA_OPTIONS.filter((group) => group.id !== 'tamanho');

const getOptionGroups = (product: ProductForCustomization) => {
  if (product.id === 'as2' || /barca/i.test(product.name)) return BARCA_OPTIONS;
  if (product.id === 'as3' || /roleta/i.test(product.name)) return ROLETTE_OPTIONS;
  if (/açaí/i.test(product.name) || /acai/i.test(product.name)) return ACAI_CUP_OPTIONS;
  if (product.id === 'as4' || /sorvete\s+no\s+copo/i.test(product.name)) return ICE_CREAM_OPTIONS;
  return [];
};

const getGroupCount = (group: OptionGroup, selected: CartCustomization[]) =>
  selected.filter((item) => item.group === group.id).reduce((total, item) => total + item.quantity, 0);

export function ProductCustomizationModal({ product, initialSelection, onClose, onConfirm }: ProductCustomizationModalProps) {
  const groups = getOptionGroups(product);
  const [customizations, setCustomizations] = useState<CartCustomization[]>(() =>
    initialSelection?.customizations?.filter((item) => groups.some((group) => group.id === item.group)) ?? []
  );
  const [notes, setNotes] = useState(initialSelection?.notes ?? '');
  const [quantity, setQuantity] = useState(initialSelection?.quantity ?? 1);

  const isValid = groups.every((group) => {
    const count = getGroupCount(group, customizations);
    return count >= group.min && count <= group.max;
  });
  const basePriceGroup = groups.find((group) => group.basePrice);
  const basePrice = basePriceGroup
    ? customizations
        .filter((item) => item.group === basePriceGroup.id)
        .reduce((total, item) => total + item.unitPrice * item.quantity, 0)
    : product.price;
  const addOnPrice = customizations
    .filter((item) => item.group !== basePriceGroup?.id)
    .reduce((total, item) => total + item.unitPrice * item.quantity, 0);
  const unitPrice = basePrice + addOnPrice;

  const setOptionQuantity = (group: OptionGroup, option: ProductOption, nextQuantity: number) => {
    setCustomizations((current) => {
      const currentItem = current.find((item) => item.group === group.id && item.id === option.id);
      const otherCount = getGroupCount(group, current) - (currentItem?.quantity ?? 0);
      const quantity = Math.max(0, Math.min(nextQuantity, group.max - otherCount));
      const next = current.filter((item) => !(item.group === group.id && item.id === option.id));
      if (quantity > 0) next.push({ group: group.id, id: option.id, name: option.name, unitPrice: option.unitPrice, quantity });
      return next;
    });
  };

  const selectSingleOption = (group: OptionGroup, option: ProductOption) => {
    setCustomizations((current) => {
      const alreadySelected = current.some((item) => item.group === group.id && item.id === option.id);
      return [
        ...current.filter((item) => item.group !== group.id),
        ...(!alreadySelected ? [{ group: group.id, id: option.id, name: option.name, unitPrice: option.unitPrice, quantity: 1 }] : []),
      ];
    });
  };

  const handleSave = () => {
    if (!isValid) return;
    const selectedSummary = customizations.map((item) =>
      `${item.name}${item.quantity > 1 ? ` x${item.quantity}` : ''}`
    );
    const description = [
      product.description,
      ...selectedSummary,
      notes.trim() ? `Obs: ${notes.trim()}` : '',
    ].filter(Boolean).join(' • ');
    onConfirm({ ...product, price: unitPrice, description, notes: notes.trim(), customizations }, quantity);
  };

  const isEditing = Boolean(initialSelection);

  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center md:items-center">
      <button type="button" aria-label="Fechar personalização" onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <section role="dialog" aria-modal="true" aria-labelledby="product-customization-title" className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-[#FDFCFB] shadow-2xl md:rounded-3xl">
        <header className="flex items-center justify-between border-b border-gray-100 bg-white p-5">
          <div>
            <h2 id="product-customization-title" className="text-base font-black text-[#2D1B14]">{product.name}</h2>
            <p className="text-xs font-medium text-gray-500">{isEditing ? 'Edite este item do pedido' : 'Personalize seu pedido'}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-full p-2 text-gray-500 hover:bg-gray-100"><X size={20} /></button>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {groups.map((group) => {
            const count = getGroupCount(group, customizations);
            return (
              <section key={group.id}>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#2D1B14]">{group.name}</h3>
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase ${count >= group.min ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                    {group.min > 0 ? `Escolha ${group.min}–${group.max}` : `Até ${group.max}`}
                  </span>
                </div>
                <div className="space-y-2">
                  {group.options.map((option) => {
                    const selected = customizations.find((item) => item.group === group.id && item.id === option.id);
                    return (
                      <div key={option.id} className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-white p-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[#2D1B14]">{option.name}</p>
                          {option.unitPrice > 0 && <p className="text-xs font-bold text-[#ED1C24]">+ R$ {(option.unitPrice / 100).toFixed(2).replace('.', ',')}</p>}
                        </div>
                        {group.mode === 'single' ? (
                          <button type="button" aria-label={`Selecionar ${option.name}`} aria-pressed={Boolean(selected)} onClick={() => selectSingleOption(group, option)} className={`h-8 w-8 rounded-full border-2 font-black ${selected ? 'border-[#ED1C24] bg-[#ED1C24] text-white' : 'border-gray-200 text-gray-300'}`}>
                            {selected ? '✓' : ''}
                          </button>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button type="button" aria-label={`Diminuir ${option.name}`} disabled={!selected} onClick={() => setOptionQuantity(group, option, (selected?.quantity ?? 0) - 1)} className="rounded-full border border-gray-200 p-1.5 disabled:opacity-40"><Minus size={14} /></button>
                            <span className="w-5 text-center text-sm font-black">{selected?.quantity ?? 0}</span>
                            <button type="button" aria-label={`Aumentar ${option.name}`} disabled={count >= group.max} onClick={() => setOptionQuantity(group, option, (selected?.quantity ?? 0) + 1)} className="rounded-full border border-gray-200 p-1.5 disabled:opacity-40"><Plus size={14} /></button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          <section>
            <label htmlFor="product-notes" className="mb-2 block text-xs font-black uppercase tracking-wider text-[#2D1B14]">Observações</label>
            <textarea id="product-notes" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Ex.: retirar algum ingrediente..." className="w-full resize-none rounded-xl border border-gray-200 bg-white p-3 text-sm focus:border-[#ED1C24] focus:outline-none" />
          </section>
        </div>

        <footer className="flex items-center gap-3 border-t border-gray-100 bg-white p-5">
          <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-2 py-2">
            <button type="button" aria-label="Diminuir quantidade do item" disabled={quantity <= 1} onClick={() => setQuantity((current) => Math.max(1, current - 1))} className="p-1 text-[#2D1B14] disabled:opacity-40"><Minus size={16} /></button>
            <span className="w-5 text-center text-sm font-black">{quantity}</span>
            <button type="button" aria-label="Aumentar quantidade do item" onClick={() => setQuantity((current) => current + 1)} className="p-1 text-[#ED1C24]"><Plus size={16} /></button>
          </div>
          <button type="button" disabled={!isValid} onClick={handleSave} className="flex-1 rounded-xl bg-[#ED1C24] px-4 py-3.5 text-sm font-black text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-40">
            {isEditing ? 'Salvar alterações' : 'Adicionar'} · R$ {(unitPrice * quantity / 100).toFixed(2).replace('.', ',')}
          </button>
        </footer>
      </section>
    </div>
  );
}
