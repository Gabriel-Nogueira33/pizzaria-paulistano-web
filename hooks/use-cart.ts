'use client';

import { useState } from 'react';

export interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
  description: string;
}

export function useCart() {
  const [items, setItems] = useState<CartItem[]>([]);

  const addItem = (product: { id: string; name: string; price: number; image: string; description: string }) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const updateQuantity = (id: string, delta: number) => {
    setItems((prev) =>
      prev.map((i) => {
        if (i.id === id) {
          const newQty = Math.max(0, i.quantity + delta);
          return { ...i, quantity: newQty };
        }
        return i;
      }).filter(i => i.quantity > 0)
    );
  };

  const addItems = (newItems: { id: string; name: string; price: number; quantity: number; image: string; description: string }[]) => {
    setItems((prev) => {
      let updated = [...prev];
      newItems.forEach((newItem) => {
        const existingIndex = updated.findIndex((i) => i.id === newItem.id);
        if (existingIndex > -1) {
          updated[existingIndex] = {
            ...updated[existingIndex],
            quantity: updated[existingIndex].quantity + newItem.quantity
          };
        } else {
          updated.push({ ...newItem });
        }
      });
      return updated;
    });
  };

  const clearCart = () => setItems([]);

  const total = items.reduce((acc, item) => acc + item.price * item.quantity, 0);

  return { items, addItem, addItems, removeItem, updateQuantity, clearCart, total };
}
