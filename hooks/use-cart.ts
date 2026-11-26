'use client';

import { useState, useEffect } from 'react';

export interface CartItem {
  cartItemId: string;
  id: string;
  name: string;
  price: number;
  image: string;
  description: string;
  quantity: number;
  flavors?: string[];
  crust?: string;
  notes?: string;
  customizations?: CartCustomization[];
}

export interface CartCustomization {
  group: string;
  id: string;
  name: string;
  unitPrice: number;
  quantity: number;
}

const STORAGE_KEY = 'paulistano_cart_v2';

type CartIdentity = Pick<CartItem, 'id' | 'flavors' | 'crust' | 'notes' | 'customizations'>;

const createCartItemId = ({ id, flavors, crust, notes, customizations }: CartIdentity) =>
  JSON.stringify([
    id,
    [...(flavors ?? [])].sort(),
    crust ?? '',
    notes?.trim().toLowerCase() ?? '',
    [...(customizations ?? [])]
      .map(({ group, id: optionId, unitPrice, quantity }) => [group, optionId, unitPrice, quantity])
      .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right))),
  ]);

const normalizeCartItems = (storedItems: unknown): CartItem[] => {
  if (!Array.isArray(storedItems)) return [];

  const itemsById = new Map<string, CartItem>();

  for (const value of storedItems) {
    if (typeof value !== 'object' || value === null) continue;

    const storedItem = value as Partial<CartItem>;
    if (
      typeof storedItem.id !== 'string' ||
      typeof storedItem.name !== 'string' ||
      typeof storedItem.price !== 'number' ||
      !Number.isFinite(storedItem.price) ||
      typeof storedItem.image !== 'string' ||
      typeof storedItem.description !== 'string' ||
      typeof storedItem.quantity !== 'number' ||
      !Number.isFinite(storedItem.quantity) ||
      storedItem.quantity <= 0
    ) {
      continue;
    }

    const flavors = Array.isArray(storedItem.flavors)
      ? storedItem.flavors.filter((flavor): flavor is string => typeof flavor === 'string')
      : undefined;
    const crust = typeof storedItem.crust === 'string' ? storedItem.crust : undefined;
    const notes = typeof storedItem.notes === 'string' ? storedItem.notes : undefined;
    const customizations = Array.isArray(storedItem.customizations)
      ? storedItem.customizations.flatMap((option, index): CartCustomization[] => {
          if (typeof option === 'string') {
            return [{ group: 'legacy', id: `legacy-${index}-${option}`, name: option, unitPrice: 0, quantity: 1 }];
          }
          if (
            typeof option === 'object' && option !== null &&
            typeof option.group === 'string' &&
            typeof option.id === 'string' &&
            typeof option.name === 'string' &&
            typeof option.unitPrice === 'number' &&
            Number.isFinite(option.unitPrice) &&
            typeof option.quantity === 'number' &&
            Number.isFinite(option.quantity) &&
            option.quantity > 0
          ) {
            return [{ ...option, quantity: Math.floor(option.quantity) }];
          }
          return [];
        })
      : undefined;
    const cartItemId = createCartItemId({ id: storedItem.id, flavors, crust, notes, customizations });
    const quantity = Math.floor(storedItem.quantity);
    if (quantity < 1) continue;

    const existing = itemsById.get(cartItemId);
    itemsById.set(cartItemId, {
      cartItemId,
      id: storedItem.id,
      name: storedItem.name,
      price: storedItem.price,
      image: storedItem.image,
      description: storedItem.description,
      quantity: quantity + (existing?.quantity ?? 0),
      ...(flavors ? { flavors } : {}),
      ...(crust ? { crust } : {}),
      ...(notes ? { notes } : {}),
      ...(customizations ? { customizations } : {}),
    });
  }

  return [...itemsById.values()];
};

export function useCart() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setItems(normalizeCartItems(JSON.parse(saved)));
      }
    } catch (error) {
      console.error('Erro ao ler carrinho:', error);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (error) {
      console.error('Erro ao salvar carrinho:', error);
    }
  }, [items, isLoaded]);

  const addItem = (product: Omit<CartItem, 'quantity' | 'cartItemId'>) => {
    const cartItemId = createCartItemId(product);

    setItems((prev) => {
      const existingIndex = prev.findIndex((i) => i.cartItemId === cartItemId);
      if (existingIndex > -1) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + 1,
        };
        return updated;
      }
      return [...prev, { ...product, cartItemId, quantity: 1 }];
    });
  };

  const updateQuantity = (cartItemId: string, delta: number) => {
    setItems((prev) =>
      prev.flatMap((item) => {
        const matchesId =
          item.cartItemId === cartItemId || createCartItemId(item) === cartItemId;
        if (!matchesId) return [item];
        const quantity = item.quantity + delta;
        return quantity > 0 ? [{ ...item, cartItemId: item.cartItemId || createCartItemId(item), quantity }] : [];
      })
    );
  };

  const removeFromCart = (cartItemId: string) => {
    setItems((prev) =>
      prev.filter(
        (item) =>
          item.cartItemId !== cartItemId && createCartItemId(item) !== cartItemId
      )
    );
  };

  const clearCart = () => {
    setItems([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  };

  return { items, addItem, updateQuantity, removeFromCart, clearCart };
}
