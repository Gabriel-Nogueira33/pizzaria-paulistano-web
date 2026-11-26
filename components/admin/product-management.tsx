'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  db,
  DEFAULT_TENANT_ID,
  resolveTenantId,
  matchesTenant,
  getCategoriesSettingsDocId,
} from '@/lib/firebase';
import {
  createDefaultCategories,
  parseCategories,
  type StoreCategory,
} from '@/lib/categories';
import { collection, addDoc, getDocs, deleteDoc, doc, updateDoc, onSnapshot } from 'firebase/firestore';
import { Plus, Trash2, Pencil, X, Save } from 'lucide-react';

interface Product {
  id: string;
  tenantId?: string;
  name: string;
  price: number;
  category: string;
  description: string;
  image?: string;
  imageUrl?: string;
  available?: boolean;
  inStock?: boolean;
}

const isProductAvailable = (product: Product): boolean =>
  product.available !== false && product.inStock !== false;

interface ProductManagementProps {
  createRequest?: number;
}

export default function ProductManagement({ createRequest = 0 }: ProductManagementProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<StoreCategory[]>(() =>
    createDefaultCategories(DEFAULT_TENANT_ID)
  );
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    price: '',
    category: 'Pizzas',
    description: '',
    image: '',
  });

  const fetchProducts = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const activeTenant = resolveTenantId();
      const snapshot = await getDocs(collection(db, 'products'));
      const filtered = snapshot.docs
        .filter((docSnap) => matchesTenant(docSnap.data().tenantId, activeTenant))
        .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })) as Product[];
      setProducts(filtered);
    } catch (error) {
      console.error('Erro ao carregar produtos:', error);
      setLoadError('Não foi possível carregar os produtos. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    const activeTenant = resolveTenantId();
    const catRef = doc(db, 'settings', getCategoriesSettingsDocId(activeTenant));
    const unsub = onSnapshot(
      catRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Record<string, unknown>;
          setCategories(parseCategories(data.categories, activeTenant));
        } else {
          setCategories(createDefaultCategories(activeTenant));
        }
      },
      (err) => {
        console.error('Erro ao carregar categorias:', err);
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (createRequest === 0) return;
    setEditingId(null);
    setFormData({ name: '', price: '', category: 'Pizzas', description: '', image: '' });
    setFormError('');
    setIsOpen(true);
  }, [createRequest]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const activeTenant = resolveTenantId();
    const trimmedImage = formData.image.trim();
    const data = {
      name: formData.name.trim(),
      category: formData.category,
      description: formData.description.trim(),
      tenantId: activeTenant,
      price: Math.round(parseFloat(formData.price) * 100),
      ...(trimmedImage ? { image: trimmedImage, imageUrl: trimmedImage } : {}),
    };

    setIsSubmitting(true);
    setFormError('');
    setFeedback(null);
    try {
      if (editingId) {
        await updateDoc(doc(db, 'products', editingId), data);
      } else {
        await addDoc(collection(db, 'products'), {
          ...data,
          available: true,
          inStock: true,
        });
      }

      setFormData({ name: '', price: '', category: 'Pizzas', description: '', image: '' });
      setIsOpen(false);
      setEditingId(null);
      setFeedback({ type: 'success', message: editingId ? 'Produto atualizado com sucesso.' : 'Produto cadastrado com sucesso.' });
      await fetchProducts();
    } catch (error) {
      console.error('Erro ao salvar produto:', error);
      setFormError('Não foi possível salvar o produto. Confira sua conexão e tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (p: Product) => {
    setFormData({
      name: p.name,
      price: (p.price / 100).toString(),
      category: p.category,
      description: p.description,
      image: p.image || p.imageUrl || '',
    });
    setEditingId(p.id);
    setFormError('');
    setFeedback(null);
    setIsOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (deletingId || !confirm('Remover este produto do cardápio?')) return;

    setDeletingId(id);
    setFeedback(null);
    try {
      await deleteDoc(doc(db, 'products', id));
      setProducts((currentProducts) => currentProducts.filter((product) => product.id !== id));
      setFeedback({ type: 'success', message: 'Produto removido com sucesso.' });
    } catch (error) {
      console.error('Erro ao remover produto:', error);
      setFeedback({ type: 'error', message: 'Não foi possível remover o produto. Tente novamente.' });
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleAvailability = async (product: Product) => {
    if (togglingId || deletingId) return;

    const currentAvailable = isProductAvailable(product);
    const nextAvailable = !currentAvailable;

    setTogglingId(product.id);
    setFeedback(null);
    try {
      const activeTenant = resolveTenantId();
      await updateDoc(doc(db, 'products', product.id), {
        tenantId: activeTenant,
        available: nextAvailable,
        inStock: nextAvailable,
      });
      setProducts((currentProducts) =>
        currentProducts.map((item) =>
          item.id === product.id
            ? { ...item, available: nextAvailable, inStock: nextAvailable }
            : item
        )
      );
      setFeedback({
        type: 'success',
        message: nextAvailable
          ? `"${product.name}" marcado como Disponível no cardápio.`
          : `"${product.name}" marcado como Esgotado no cardápio.`,
      });
    } catch (error) {
      console.error('Erro ao atualizar disponibilidade do produto:', error);
      setFeedback({
        type: 'error',
        message: `Não foi possível alterar o estoque de "${product.name}". Tente novamente.`,
      });
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl font-bold">Gestão do Cardápio</h2>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => {
            setIsOpen(true);
            setEditingId(null);
            setFormError('');
            setFeedback(null);
            setFormData({ name: '', price: '', category: 'Pizzas', description: '', image: '' });
          }}
          className="bg-rose-600 text-white px-4 py-2 rounded-xl font-bold flex items-center gap-2 disabled:opacity-50"
        >
          <Plus className="w-5 h-5" /> Novo Produto
        </button>
      </div>

      {feedback && (
        <p
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`mb-4 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          {feedback.message}
        </p>
      )}

      {isOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-6 z-50">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold">{editingId ? 'Editar Produto' : 'Novo Produto'}</h3>
              <button type="button" disabled={isSubmitting} onClick={() => setIsOpen(false)} aria-label="Fechar formulário" className="disabled:opacity-50">
                <X className="w-6 h-6" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              {formError && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                  {formError}
                </p>
              )}
              <input 
                disabled={isSubmitting}
                placeholder="Nome da Pizza"
                className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-xl"
                value={formData.name}
                onChange={e => setFormData({...formData, name: e.target.value})}
                required
              />
              <input 
                type="number" step="0.01"
                disabled={isSubmitting}
                placeholder="Preço (Ex: 45.00)"
                className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-xl"
                value={formData.price}
                onChange={e => setFormData({...formData, price: e.target.value})}
                required
              />
              <select 
                disabled={isSubmitting}
                className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-xl"
                value={formData.category}
                onChange={e => setFormData({...formData, category: e.target.value})}
              >
                <optgroup label="Categorias da Vitrine">
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.icon ? `${cat.icon} ` : ''}{cat.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Subtipos de Pizza (Modal de Sabores)">
                  <option value="Pizzas Grandes Salgadas">Pizzas Grandes Salgadas</option>
                  <option value="Pizzas Grandes Doces">Pizzas Grandes Doces</option>
                  <option value="Pizza Broto Salgada">Pizza Broto Salgada</option>
                  <option value="Pizza Broto Doce">Pizza Broto Doce</option>
                </optgroup>
              </select>
              <textarea 
                disabled={isSubmitting}
                placeholder="Descrição/Ingredientes"
                className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-xl h-24"
                value={formData.description}
                onChange={e => setFormData({...formData, description: e.target.value})}
              />
              <input
                type="url"
                disabled={isSubmitting}
                placeholder="URL da Imagem (Opcional — preenchida automaticamente se vazio)"
                className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-xl text-sm"
                value={formData.image}
                onChange={e => setFormData({...formData, image: e.target.value})}
              />
              <button disabled={isSubmitting} className="w-full py-4 bg-rose-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2 disabled:opacity-50">
                <Save className="w-5 h-5" /> {isSubmitting ? 'Salvando...' : 'Salvar no Cardápio'}
              </button>
            </form>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4">
        {isLoading ? (
          <p role="status" className="text-center text-zinc-400 py-20">Carregando produtos...</p>
        ) : loadError ? (
          <div role="alert" className="flex flex-col items-center gap-3 py-20 text-center">
            <p className="text-sm text-red-600">{loadError}</p>
            <button type="button" onClick={fetchProducts} className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-bold text-zinc-700 hover:bg-zinc-50">
              Tentar novamente
            </button>
          </div>
        ) : products.length > 0 ? (
          products.map((p) => {
            const available = isProductAvailable(p);
            const isToggling = togglingId === p.id;

            return (
              <div
                key={p.id}
                className={`p-6 border rounded-2xl flex flex-wrap items-center justify-between gap-4 transition-all ${
                  available
                    ? 'bg-white border-zinc-200'
                    : 'bg-zinc-50/80 border-rose-200/70 opacity-80'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-zinc-400 uppercase font-bold tracking-widest">{p.category}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider border ${
                        available
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          available ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                      />
                      {available ? 'Disponível' : 'Esgotado'}
                    </span>
                  </div>
                  <h4 className={`text-lg font-bold ${available ? 'text-zinc-900' : 'text-zinc-500 line-through'}`}>
                    {p.name}
                  </h4>
                  <p className="text-zinc-500 text-sm">R$ {(p.price / 100).toFixed(2).replace('.', ',')}</p>
                </div>

                <div className="flex items-center gap-4">
                  {/* Stock / Rupture Toggle Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={available}
                    aria-label={`Alternar disponibilidade de ${p.name}`}
                    disabled={isToggling || Boolean(deletingId)}
                    onClick={() => handleToggleAvailability(p)}
                    className={`inline-flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all disabled:opacity-50 ${
                      available
                        ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100/80'
                        : 'border-zinc-200 bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70'
                    }`}
                  >
                    <span
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                        available ? 'bg-emerald-500' : 'bg-zinc-400'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                          available ? 'translate-x-4' : 'translate-x-1'
                        }`}
                      />
                    </span>
                    <span>{isToggling ? 'Atualizando...' : available ? 'Disponível' : 'Esgotado'}</span>
                  </button>

                  <div className="flex gap-2">
                    <button type="button" disabled={Boolean(deletingId) || isToggling} onClick={() => handleEdit(p)} aria-label={`Editar ${p.name}`} className="p-2 bg-zinc-50 rounded-lg hover:bg-zinc-100 disabled:opacity-50">
                      <Pencil className="w-5 h-5 text-zinc-600" />
                    </button>
                    <button type="button" disabled={Boolean(deletingId) || isToggling} onClick={() => handleDelete(p.id)} aria-label={deletingId === p.id ? `Removendo ${p.name}` : `Remover ${p.name}`} className="p-2 bg-rose-50 rounded-lg hover:bg-rose-100 text-rose-600 disabled:opacity-50">
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <p role="status" className="text-center text-zinc-400 py-20">Nenhum produto cadastrado.</p>
        )}
      </div>
    </div>
  );
}
