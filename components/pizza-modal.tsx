'use client';

import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Check, Search, Plus, Minus, ShoppingBag, ArrowRight, CheckCircle2 } from 'lucide-react';
import Image from 'next/image';
import type { CartCustomization } from '../hooks/use-cart';

export interface PizzaProduct {
  id: string;
  name: string;
  category: string;
  price: number;
  image: string;
  description: string;
}

export interface FlavorOption {
  id: string;
  name: string;
  ingredients: string;
  priceGrande: number;
  priceBroto: number;
  type: 'salgada' | 'doce';
}

const FLAVORS: FlavorOption[] = [
  { id: 'mussarela', name: 'Mussarela', ingredients: 'Molho de tomate artesanal, mussarela farta, rodelas de tomate e orégano', priceGrande: 3699, priceBroto: 3100, type: 'salgada' },
  { id: 'calabresa', name: 'Calabresa Acebolada', ingredients: 'Molho de tomate, calabresa fatiada defumada, cebola fresca e orégano', priceGrande: 3899, priceBroto: 3200, type: 'salgada' },
  { id: 'portuguesa', name: 'Portuguesa Tradicional', ingredients: 'Presunto, mussarela, ovos, ervilha, cebola, azeitonas e orégano', priceGrande: 4490, priceBroto: 3600, type: 'salgada' },
  { id: 'frango-catupiry', name: 'Frango com Catupiry', ingredients: 'Peito de frango desfiado temperado coberto com autêntico Catupiry', priceGrande: 4590, priceBroto: 3700, type: 'salgada' },
  { id: 'marguerita', name: 'Marguerita Especial', ingredients: 'Mussarela, parmesão ralado, rodelas de tomate e manjericão fresco', priceGrande: 4190, priceBroto: 3400, type: 'salgada' },
  { id: 'quatro-queijos', name: 'Quatro Queijos', ingredients: 'Mussarela, provolone, parmesão e gorgonzola cremoso', priceGrande: 4790, priceBroto: 3800, type: 'salgada' },
  { id: 'paulistano', name: 'Moda Paulistano', ingredients: 'Calabresa moída, bacon crocante, mussarela, champignon e catupiry', priceGrande: 4990, priceBroto: 3990, type: 'salgada' },
  { id: 'carne-seca', name: 'Carne Seca com Catupiry', ingredients: 'Carne seca desfiada na manteiga de garrafa, cebola e catupiry', priceGrande: 5290, priceBroto: 4190, type: 'salgada' },
  { id: 'brigadeiro', name: 'Brigadeiro Gourmet', ingredients: 'Chocolate ao leite cremoso coberto com granulado belga', priceGrande: 4400, priceBroto: 3600, type: 'doce' },
  { id: 'prestigio', name: 'Prestígio', ingredients: 'Chocolate ao leite derretido com coco ralado fresco', priceGrande: 4500, priceBroto: 3700, type: 'doce' },
  { id: 'sensacao', name: 'Sensação', ingredients: 'Chocolate ao leite com morangos frescos selecionados', priceGrande: 4800, priceBroto: 3900, type: 'doce' },
  { id: 'romeu-julieta', name: 'Romeu e Julieta', ingredients: 'Mussarela cremosa com goiabada cascão derretida', priceGrande: 4400, priceBroto: 3600, type: 'doce' },
];

const DEFAULT_CRUST = { id: 'sem-borda', name: 'Sem borda', price: 0 };

const SAVORY_CRUST_OPTIONS = [
  DEFAULT_CRUST,
  { id: 'catupiry-original', name: 'Borda Catupiry Original', price: 1000 },
  { id: 'mussarela', name: 'Borda Mussarela', price: 1000 },
  { id: 'vulcao-calabresa-mussarela', name: 'Borda Vulcão de Calabresa com Mussarela', price: 1800 },
  { id: 'vulcao-frango-catupiry', name: 'Borda Vulcão de Frango com Catupiry', price: 1800 },
  { id: 'chocolate-mms', name: "Borda Chocolate com M&M's", price: 1800 },
  { id: 'chocolate-morango', name: 'Borda Chocolate com Morango', price: 1800 },
  { id: 'cheddar', name: 'Borda Cheddar', price: 1000 },
  { id: 'chocolate', name: 'Borda Chocolate', price: 1000 },
];

const SWEET_CRUST_OPTIONS = [
  DEFAULT_CRUST,
  { id: 'catupiry', name: 'Borda Catupiry', price: 800 },
  { id: 'cheddar', name: 'Borda Cheddar', price: 800 },
];

const LEGACY_CRUST_IDS: Record<string, string> = {
  'Borda Tradicional (Sem recheio)': DEFAULT_CRUST.id,
  'Borda Recheada de Catupiry': 'catupiry-original',
  'Borda Recheada de Cheddar': 'cheddar',
  'Borda Doce de Chocolate': 'chocolate',
};

const LARGE_ADDITIONS = [
  ['atum', 'Atum', 800], ['bacon', 'Bacon', 800], ['catupiry', 'Catupiry', 800],
  ['cebola', 'Cebola', 200], ['cheddar', 'Cheddar', 800], ['milho', 'Milho', 400],
  ['molho-tomate', 'Molho de Tomate', 200], ['mussarela', 'Mussarela', 800],
  ['tomate', 'Tomate', 300], ['calabresa', 'Calabresa', 800], ['champignon', 'Champignon', 800],
  ['ervilha', 'Ervilha', 400], ['frango', 'Frango', 800], ['lombo', 'Lombo', 800],
  ['palmito', 'Palmito', 800], ['parmesao', 'Parmesão', 800], ['provolone', 'Provolone', 800],
] as const;

const BROTO_ADDITIONS = [
  ['atum', 'Atum', 600], ['bacon', 'Bacon', 600], ['catupiry', 'Catupiry', 600],
  ['cebola', 'Cebola', 200], ['cheddar', 'Cheddar', 600], ['milho', 'Milho', 400],
  ['molho-tomate', 'Molho de Tomate', 200], ['mussarela', 'Mussarela', 600], ['tomate', 'Tomate', 300],
] as const;

interface PizzaModalProps {
  product: PizzaProduct | null;
  /** Sabores reais vindos do catálogo (Firestore). Quando vazio, usa a lista fixa FLAVORS. */
  flavors?: FlavorOption[];
  /** Quando informados, determinam broto/doce pela categoria do produto (não pelo nome). */
  isBroto?: boolean;
  isDoce?: boolean;
  initialSelection?: {
    flavors: string[];
    crust?: string;
    notes?: string;
    customizations?: CartCustomization[];
    quantity: number;
  };
  onClose: () => void;
  onConfirm: (
    customizedItem: {
      id: string;
      name: string;
      price: number;
      image: string;
      description: string;
      flavors: string[];
      crust: string;
      notes: string;
      customizations: CartCustomization[];
    },
    quantity: number,
    goToPayment: boolean
  ) => void;
}

export function PizzaModal({ product, flavors, isBroto: isBrotoProp, isDoce: isDoceProp, initialSelection, onClose, onConfirm }: PizzaModalProps) {
  const flavorOptions = flavors && flavors.length > 0 ? flavors : FLAVORS;
  const isEditing = Boolean(initialSelection);
  const isBroto = isBrotoProp ?? (product ? product.name.toLowerCase().includes('broto') : false);
  const isDoce = isDoceProp ?? (product ? product.name.toLowerCase().includes('doce') : false);
  const maxFlavors = isBroto ? 2 : 3;
  const crustOptions = product ? (isBroto ? [] : isDoce ? SWEET_CRUST_OPTIONS : SAVORY_CRUST_OPTIONS) : [];
  const additionOptions = isDoce
    ? []
    : (isBroto ? BROTO_ADDITIONS : LARGE_ADDITIONS).map(([id, name, unitPrice]) => ({ id, name, unitPrice }));
  const maxAdditions = isDoce ? 0 : isBroto ? 1 : 5;

  const [selectedFlavors, setSelectedFlavors] = useState<string[]>(() =>
    initialSelection?.flavors.flatMap((name) => {
      const flavor = flavorOptions.find((option) => option.name === name);
      return flavor ? [flavor.id] : [];
    }) ?? []
  );
  const [selectedCrust, setSelectedCrust] = useState(() =>
    crustOptions.find((option) =>
      option.name === initialSelection?.crust || option.id === LEGACY_CRUST_IDS[initialSelection?.crust ?? '']
    )?.id ?? DEFAULT_CRUST.id
  );
  const [notes, setNotes] = useState(initialSelection?.notes ?? '');
  const [selectedAdditions, setSelectedAdditions] = useState<CartCustomization[]>(() =>
    initialSelection?.customizations?.filter((item) => item.group === 'adicionais' && additionOptions.some((option) => option.id === item.id)) ?? []
  );
  const [flavorSearch, setFlavorSearch] = useState('');
  const [quantity, setQuantity] = useState(initialSelection?.quantity ?? 1);
  const [step, setStep] = useState<'customize' | 'next-action'>('customize');

  const crustObj = crustOptions.find((crust) => crust.id === selectedCrust) || DEFAULT_CRUST;
  const additionCount = selectedAdditions.reduce((total, item) => total + item.quantity, 0);

  const unitPrice = useMemo(() => {
    if (!product) return 0;
    if (selectedFlavors.length === 0) return product.price + crustObj.price;
    const chosen = flavorOptions.filter((f) => selectedFlavors.includes(f.id));
    const maxFlavorPrice = Math.max(
      ...chosen.map((f) => (isBroto ? f.priceBroto : f.priceGrande))
    );
    return maxFlavorPrice + crustObj.price + selectedAdditions.reduce((total, item) => total + item.unitPrice * item.quantity, 0);
  }, [selectedFlavors, crustObj, isBroto, product, selectedAdditions]);

  if (!product) return null;

  const hasSelectedFlavors = selectedFlavors.length > 0;
  const canProceed = selectedFlavors.length >= 1 && selectedFlavors.length <= maxFlavors;
  const totalPrice = unitPrice * quantity;

  const availableFlavors = flavorOptions.filter((f) => {
    const matchesType = isDoce ? f.type === 'doce' : f.type === 'salgada';
    const matchesQuery =
      f.name.toLowerCase().includes(flavorSearch.toLowerCase()) ||
      f.ingredients.toLowerCase().includes(flavorSearch.toLowerCase());
    return matchesType && matchesQuery;
  });

  const toggleFlavor = (flavorId: string) => {
    setSelectedFlavors((prev) => {
      if (prev.includes(flavorId)) {
        const next = prev.filter((id) => id !== flavorId);
        if (next.length === 0) setQuantity(1);
        return next;
      }
      if (prev.length >= maxFlavors) return prev;
      return [...prev, flavorId];
    });
  };

  const resetAndClose = () => {
    setSelectedFlavors([]);
    setSelectedCrust(DEFAULT_CRUST.id);
    setNotes('');
    setSelectedAdditions([]);
    setFlavorSearch('');
    setQuantity(1);
    setStep('customize');
    onClose();
  };

  const handleFinalizeChoice = (goToPayment: boolean) => {
    if (!canProceed || additionCount > maxAdditions) return;
    const chosenNames = flavorOptions.filter((f) => selectedFlavors.includes(f.id)).map((f) => f.name);
    const fraction = chosenNames.length === 1 ? '' : `1/${chosenNames.length} `;
    const summaryText = chosenNames.map((n) => `${fraction}${n}`).join(' + ');
    const additionsText = selectedAdditions
      .map((item) => `${item.name}${item.quantity > 1 ? ` x${item.quantity}` : ''}`)
      .join(', ');

    onConfirm(
      {
        id: product.id,
        name: product.name,
        price: unitPrice,
        image: product.image,
        description: `${summaryText}${crustOptions.length > 0 && selectedCrust !== DEFAULT_CRUST.id ? ` • ${crustObj.name}` : ''}${additionsText ? ` • Adicionais: ${additionsText}` : ''}${notes.trim() ? ` • Obs: ${notes.trim()}` : ''}`,
        flavors: chosenNames,
        crust: crustOptions.length > 0 ? crustObj.name : '',
        notes: notes.trim(),
        customizations: selectedAdditions,
      },
      quantity,
      goToPayment
    );

    resetAndClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[110] flex items-end md:items-center justify-center">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={resetAndClose}
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        />

        <motion.div
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 28, stiffness: 260 }}
          className="relative w-full max-w-2xl bg-[#FDFCFB] rounded-t-3xl md:rounded-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
        >
          {step === 'next-action' ? (
            <div className="p-8 text-center flex flex-col items-center justify-center space-y-6 bg-white">
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-500 flex items-center justify-center">
                <CheckCircle2 size={36} />
              </div>
              <div>
                <h3 className="text-xl font-black text-[#2D1B14] mb-1">{isEditing ? 'Pizza atualizada!' : 'Pizza configurada!'}</h3>
                <p className="text-xs text-gray-500 font-medium">
                  {quantity}x {product.name} • R$ {(totalPrice / 100).toFixed(2).replace('.', ',')}
                </p>
              </div>
              <p className="text-sm font-bold text-gray-700 max-w-sm">
                {isEditing
                  ? 'Deseja salvar as alterações e voltar ao pedido ou seguir para o pagamento?'
                  : 'Deseja continuar escolhendo outros itens ou seguir direto para o pagamento?'}
              </p>
              <div className="w-full max-w-md grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleFinalizeChoice(false)}
                  className="py-3.5 px-4 rounded-2xl border-2 border-gray-200 text-[#2D1B14] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-gray-50 transition-all"
                >
                  <ShoppingBag size={16} />
                  <span>{isEditing ? 'Salvar alterações' : 'Continuar pedindo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleFinalizeChoice(true)}
                  className="py-3.5 px-4 rounded-2xl bg-[#ED1C24] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-red-600 transition-all shadow-lg shadow-red-100"
                >
                  <span>Ir para pagamento</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="p-5 bg-white border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-gray-100 shrink-0">
                    <Image src={product.image || '/icon-512.svg'} alt={product.name} fill unoptimized className="object-cover" referrerPolicy="no-referrer" />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-[#2D1B14]">{product.name}</h2>
                    <p className="text-xs text-gray-400 font-medium">
                      Escolha de 1 até {maxFlavors} {maxFlavors > 1 ? 'sabores' : 'sabor'} antes de definir a quantidade
                    </p>
                  </div>
                </div>
                <button onClick={resetAndClose} className="p-2 hover:bg-gray-100 rounded-full text-gray-500">
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-black uppercase tracking-wider text-[#2D1B14]">
                      1. Escolha os Sabores ({selectedFlavors.length}/{maxFlavors})
                    </span>
                    <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full ${hasSelectedFlavors ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-[#ED1C24]'}`}>
                      {hasSelectedFlavors ? 'Sabores OK' : 'Obrigatório'}
                    </span>
                  </div>

                  <div className="relative mb-3">
                    <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={flavorSearch}
                      onChange={(e) => setFlavorSearch(e.target.value)}
                      placeholder="Filtrar sabor ou ingrediente..."
                      className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:border-[#ED1C24]"
                    />
                  </div>

                  <div className="space-y-2.5">
                    {availableFlavors.map((flavor) => {
                      const isSelected = selectedFlavors.includes(flavor.id);
                      const disabled = !isSelected && selectedFlavors.length >= maxFlavors;
                      const flavorPrice = isBroto ? flavor.priceBroto : flavor.priceGrande;

                      return (
                        <div
                          key={flavor.id}
                          onClick={() => !disabled && toggleFlavor(flavor.id)}
                          className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                            isSelected
                              ? 'bg-red-50/40 border-[#ED1C24] shadow-sm cursor-pointer'
                              : disabled
                              ? 'bg-gray-50 border-gray-100 opacity-50 cursor-not-allowed'
                              : 'bg-white border-gray-100 hover:border-gray-200 cursor-pointer'
                          }`}
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-black text-[#2D1B14]">{flavor.name}</h4>
                              <span className="text-xs font-bold text-gray-500">
                                R$ {(flavorPrice / 100).toFixed(2).replace('.', ',')}
                              </span>
                            </div>
                            <p className="text-[11px] text-gray-400 mt-0.5 line-clamp-2">{flavor.ingredients}</p>
                          </div>

                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border-2 transition-colors ${
                              isSelected
                                ? 'bg-[#ED1C24] border-[#ED1C24] text-white'
                                : 'border-gray-200 text-transparent'
                            }`}
                          >
                            <Check size={14} strokeWidth={3} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {additionOptions.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-black uppercase tracking-wider text-[#2D1B14]">
                        Adicionais {isBroto ? 'Broto' : 'Grande'} ({additionCount}/{maxAdditions})
                      </span>
                      <span className="text-[10px] font-bold text-gray-400">Até {maxAdditions}</span>
                    </div>
                    <div className="space-y-2">
                      {additionOptions.map((option) => {
                        const selected = selectedAdditions.find((item) => item.id === option.id);
                        return (
                          <div key={option.id} className="flex items-center justify-between gap-3 p-3 bg-white border border-gray-100 rounded-xl">
                            <div>
                              <p className="text-sm font-bold text-[#2D1B14]">{option.name}</p>
                              <p className="text-xs font-bold text-[#ED1C24]">+ R$ {(option.unitPrice / 100).toFixed(2).replace('.', ',')}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button type="button" aria-label={`Diminuir ${option.name}`} disabled={!selected} onClick={() => setSelectedAdditions((current) => current.flatMap((item) => item.id !== option.id ? [item] : item.quantity > 1 ? [{ ...item, quantity: item.quantity - 1 }] : []))} className="p-1.5 border border-gray-200 rounded-full disabled:opacity-40"><Minus size={14} /></button>
                              <span className="w-4 text-center text-sm font-black">{selected?.quantity ?? 0}</span>
                              <button type="button" aria-label={`Aumentar ${option.name}`} disabled={additionCount >= maxAdditions} onClick={() => setSelectedAdditions((current) => selected ? current.map((item) => item.id === option.id ? { ...item, quantity: item.quantity + 1 } : item) : [...current, { group: 'adicionais', id: option.id, name: option.name, unitPrice: option.unitPrice, quantity: 1 }])} className="p-1.5 border border-gray-200 rounded-full disabled:opacity-40"><Plus size={14} /></button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {crustOptions.length > 0 && (
                <div>
                  <span className="block text-xs font-black uppercase tracking-wider text-[#2D1B14] mb-3">
                    2. Escolha a Borda
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {crustOptions.map((crust) => {
                      const active = selectedCrust === crust.id;
                      return (
                        <button
                          key={crust.id}
                          type="button"
                          onClick={() => setSelectedCrust(crust.id)}
                          className={`p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                            active
                              ? 'bg-red-50/40 border-[#ED1C24] text-[#2D1B14]'
                              : 'bg-white border-gray-100 text-gray-600 hover:border-gray-200'
                          }`}
                        >
                          <span className="text-xs font-bold">{crust.name}</span>
                          <span className="text-xs font-black text-[#ED1C24]">
                            {crust.price === 0 ? 'Grátis' : `+ R$ ${(crust.price / 100).toFixed(2).replace('.', ',')}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                )}

                <div>
                  <span className="block text-xs font-black uppercase tracking-wider text-[#2D1B14] mb-2">
                    3. Alguma observação?
                  </span>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ex: Tirar cebola, massa bem assada, mandar sachês..."
                    className="w-full p-3 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:border-[#ED1C24] resize-none"
                  />
                </div>
              </div>

              <div className="p-5 bg-white border-t border-gray-100 flex items-center justify-between gap-3">
                <div
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-2xl border transition-opacity ${
                    canProceed
                      ? 'bg-gray-50 border-gray-200 opacity-100'
                      : 'bg-gray-100 border-gray-200 opacity-40 pointer-events-none'
                  }`}
                  title={!canProceed ? `Escolha de 1 até ${maxFlavors} sabores primeiro` : 'Quantidade'}
                >
                  <button
                    type="button"
                    disabled={!canProceed || quantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="p-1 text-[#2D1B14] disabled:opacity-30"
                  >
                    <Minus size={16} />
                  </button>
                  <span className="text-sm font-black w-5 text-center">{quantity}</span>
                  <button
                    type="button"
                    disabled={!canProceed}
                    onClick={() => setQuantity((q) => q + 1)}
                    className="p-1 text-[#ED1C24]"
                  >
                    <Plus size={16} />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!canProceed}
                  onClick={() => setStep('next-action')}
                  className="flex-1 bg-[#ED1C24] text-white py-3.5 px-5 rounded-2xl font-bold text-sm flex items-center justify-between hover:bg-red-600 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-red-100"
                >
                  <span>
                    {!hasSelectedFlavors ? 'Escolha os sabores' : 'Avançar'}
                  </span>
                  {hasSelectedFlavors && (
                    <span className="font-black">
                      R$ {(totalPrice / 100).toFixed(2).replace('.', ',')}
                    </span>
                  )}
                </button>
              </div>
            </>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
