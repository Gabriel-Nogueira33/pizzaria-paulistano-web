'use client';

import { useState, useEffect, useCallback } from 'react';
import { db } from '@/lib/firebase';
import { collection, addDoc, getDocs, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { Plus, Trash2, Pencil, X, Save } from 'lucide-react';

interface Product {
  id: string;
  name: string;
  price: number;
  category: string;
  description: string;
}

export default function ProductManagement() {
  const [products, setProducts] = useState<Product[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    price: '',
    category: 'Pizzas',
    description: ''
  });

  const fetchProducts = useCallback(async () => {
    const snapshot = await getDocs(collection(db, 'products'));
    setProducts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Product[]);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchProducts();
  }, [fetchProducts]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      ...formData,
      price: Math.round(parseFloat(formData.price) * 100)
    };

    if (editingId) {
      await updateDoc(doc(db, 'products', editingId), data);
    } else {
      await addDoc(collection(db, 'products'), data);
    }

    setFormData({ name: '', price: '', category: 'Pizzas', description: '' });
    setIsOpen(false);
    setEditingId(null);
    fetchProducts();
  };

  const handleEdit = (p: Product) => {
    setFormData({
      name: p.name,
      price: (p.price / 100).toString(),
      category: p.category,
      description: p.description
    });
    setEditingId(p.id);
    setIsOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm('Remover este produto do cardápio?')) {
      await deleteDoc(doc(db, 'products', id));
      fetchProducts();
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl font-bold">Gestão do Cardápio</h2>
        <button 
          onClick={() => { setIsOpen(true); setEditingId(null); setFormData({ name: '', price: '', category: 'Pizzas', description: '' }); }}
          className="bg-rose-600 text-white px-4 py-2 rounded-xl font-bold flex items-center gap-2"
        >
          <Plus className="w-5 h-5" /> Novo Produto
        </button>
      </div>

      {isOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-6 z-50">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold">{editingId ? 'Editar Produto' : 'Novo Produto'}</h3>
              <button onClick={() => setIsOpen(false)}><X className="w-6 h-6" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <input 
                placeholder="Nome da Pizza"
                className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-xl"
                value={formData.name}
                onChange={e => setFormData({...formData, name: e.target.value})}
                required
              />
              <input 
                type="number" step="0.01"
                placeholder="Preço (Ex: 45.00)"
                className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-xl"
                value={formData.price}
                onChange={e => setFormData({...formData, price: e.target.value})}
                required
              />
              <select 
                className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-xl"
                value={formData.category}
                onChange={e => setFormData({...formData, category: e.target.value})}
              >
                <option>Pizzas</option>
                <option>Bebidas</option>
                <option>Sobremesas</option>
              </select>
              <textarea 
                placeholder="Descrição/Ingredientes"
                className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-xl h-24"
                value={formData.description}
                onChange={e => setFormData({...formData, description: e.target.value})}
              />
              <button className="w-full py-4 bg-rose-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2">
                <Save className="w-5 h-5" /> Salvar no Cardápio
              </button>
            </form>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4">
        {products.map(p => (
          <div key={p.id} className="bg-white p-6 border border-zinc-200 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-400 uppercase font-bold tracking-widest">{p.category}</span>
              <h4 className="text-lg font-bold">{p.name}</h4>
              <p className="text-zinc-500 text-sm">R$ {(p.price / 100).toFixed(2)}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => handleEdit(p)} className="p-2 bg-zinc-50 rounded-lg hover:bg-zinc-100"><Pencil className="w-5 h-5 text-zinc-600" /></button>
              <button onClick={() => handleDelete(p.id)} className="p-2 bg-rose-50 rounded-lg hover:bg-rose-100 text-rose-600"><Trash2 className="w-5 h-5" /></button>
            </div>
          </div>
        ))}
        {products.length === 0 && <p className="text-center text-zinc-400 py-20">Nenhum produto cadastrado.</p>}
      </div>
    </div>
  );
}
