'use client';

import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Search, Plus } from 'lucide-react';
import Image from 'next/image';

export interface FogazzaFlavor {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
}

interface FogazzaFamilyModalProps {
  open: boolean;
  familyLabel: string;
  familyImage: string;
  flavors: FogazzaFlavor[];
  onClose: () => void;
  onSelect: (flavor: FogazzaFlavor) => void;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function FogazzaFamilyModal({
  open,
  familyLabel,
  familyImage,
  flavors,
  onClose,
  onSelect,
}: FogazzaFamilyModalProps) {
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!open) setSearch('');
  }, [open]);

  const visibleFlavors = useMemo(() => {
    const query = normalizeText(search);
    if (!query) return flavors;
    return flavors.filter(
      (flavor) =>
        normalizeText(flavor.name).includes(query) ||
        normalizeText(flavor.description).includes(query)
    );
  }, [flavors, search]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[110] flex items-end md:items-center justify-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 260 }}
            className="relative w-full max-w-2xl bg-[#FDFCFB] rounded-t-3xl md:rounded-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="p-5 bg-white border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-gray-100 shrink-0">
                  <Image
                    src={familyImage || '/icon-512.svg'}
                    alt={familyLabel}
                    fill
                    unoptimized
                    className="object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div>
                  <h2 className="text-base font-black text-[#2D1B14]">{familyLabel}</h2>
                  <p className="text-xs text-gray-400 font-medium">
                    Fogazza de sabor único • escolha 1 sabor
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="p-2 rounded-full hover:bg-gray-100 text-gray-500"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-4 bg-white border-b border-gray-100">
              <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5">
                <Search size={16} className="text-gray-400 shrink-0" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar sabor..."
                  className="flex-1 bg-transparent outline-none text-sm placeholder:text-gray-400"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-[#FDFCFB]">
              {visibleFlavors.map((flavor) => (
                <button
                  key={flavor.id}
                  type="button"
                  onClick={() => onSelect(flavor)}
                  className="w-full flex items-center justify-between gap-3 p-3 bg-white border border-gray-100 rounded-2xl text-left hover:border-[#ED1C24]/40 transition-colors"
                >
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-bold text-[#2D1B14]">
                      {flavor.name}
                    </span>
                    {flavor.description ? (
                      <span className="block text-xs text-gray-500 line-clamp-2 mt-0.5">
                        {flavor.description}
                      </span>
                    ) : null}
                    <span className="block text-sm font-black text-[#ED1C24] mt-1">
                      R$ {(flavor.price / 100).toFixed(2).replace('.', ',')}
                    </span>
                  </span>
                  <span className="shrink-0 w-9 h-9 rounded-full bg-[#ED1C24] text-white flex items-center justify-center">
                    <Plus size={18} />
                  </span>
                </button>
              ))}
              {visibleFlavors.length === 0 && (
                <p className="text-center text-sm text-gray-500 py-8">
                  Nenhum sabor encontrado para “{search}”.
                </p>
              )}
            </div>

            <div className="p-4 bg-white border-t border-gray-100">
              <p className="text-center text-xs text-gray-500">
                Toque em um sabor para adicionar direto ao carrinho.
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
