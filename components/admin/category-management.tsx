'use client';

import { useState, useEffect } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import {
  Layers,
  Plus,
  Trash2,
  Pencil,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import {
  db,
  DEFAULT_TENANT_ID,
  resolveTenantId,
  getCategoriesSettingsDocId,
} from '@/lib/firebase';
import {
  createDefaultCategories,
  parseCategories,
  slugifyCategoryName,
  type StoreCategory,
  type CategoryDisplayType,
} from '@/lib/categories';

export default function CategoryManagement() {
  const [tenantId, setTenantId] = useState<string>(DEFAULT_TENANT_ID);
  const [categories, setCategories] = useState<StoreCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Form state
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('');
  const [description, setDescription] = useState('');
  const [orderInput, setOrderInput] = useState('1');
  const [displayType, setDisplayType] = useState<CategoryDisplayType>('list');

  useEffect(() => {
    const activeTenant = resolveTenantId();
    setTenantId(activeTenant);

    const catRef = doc(db, 'settings', getCategoriesSettingsDocId(activeTenant));
    const unsubscribe = onSnapshot(
      catRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Record<string, unknown>;
          const loaded = parseCategories(data.categories, activeTenant);
          setCategories(loaded);
          setOrderInput(String(loaded.length + 1));
        } else {
          const defaults = createDefaultCategories(activeTenant);
          setCategories(defaults);
          setOrderInput(String(defaults.length + 1));
        }
        setIsLoading(false);
      },
      (err) => {
        console.error('[CategoryManagement] Erro ao carregar categorias:', err);
        setFeedback({
          type: 'error',
          message: 'Não foi possível carregar as categorias do cardápio.',
        });
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const resetForm = (nextOrder?: number) => {
    setEditingId(null);
    setName('');
    setIcon('');
    setDescription('');
    setDisplayType('list');
    setOrderInput(String(nextOrder ?? categories.length + 1));
  };

  const persistCategories = async (nextCategories: StoreCategory[], successMsg: string) => {
    setIsSaving(true);
    setFeedback(null);
    const sorted = [...nextCategories].sort((a, b) => a.order - b.order);
    try {
      await setDoc(
        doc(db, 'settings', getCategoriesSettingsDocId(tenantId)),
        {
          tenantId,
          categories: sorted,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      setCategories(sorted);
      setFeedback({ type: 'success', message: successMsg });
    } catch (error) {
      console.error('[CategoryManagement] Erro ao salvar categorias:', error);
      setFeedback({
        type: 'error',
        message: 'Falha ao salvar categorias no Firestore. Verifique sua permissão de administrador.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || !name.trim()) return;

    const trimmedName = name.trim();
    const slug = editingId ?? slugifyCategoryName(trimmedName);
    if (!slug) {
      setFeedback({ type: 'error', message: 'Informe um nome válido para a categoria.' });
      return;
    }

    if (!editingId && categories.some((c) => c.id === slug)) {
      setFeedback({
        type: 'error',
        message: `Já existe uma categoria com o identificador "${slug}".`,
      });
      return;
    }

    const parsedOrder = Number.parseInt(orderInput, 10);
    const order = Number.isFinite(parsedOrder) && parsedOrder > 0 ? parsedOrder : categories.length + 1;

    if (editingId) {
      const nextCategories = categories.map((cat) =>
        cat.id === editingId
          ? {
              ...cat,
              name: trimmedName,
              icon: icon.trim() || undefined,
              description: description.trim() || undefined,
              order,
              type: displayType,
            }
          : cat
      );
      await persistCategories(nextCategories, `Categoria "${trimmedName}" atualizada com sucesso.`);
      resetForm(nextCategories.length + 1);
    } else {
      const newCategory: StoreCategory = {
        id: slug,
        tenantId,
        name: trimmedName,
        icon: icon.trim() || undefined,
        description: description.trim() || undefined,
        order,
        type: displayType,
        active: true,
      };
      const nextCategories = [...categories, newCategory];
      await persistCategories(nextCategories, `Categoria "${trimmedName}" criada com sucesso.`);
      resetForm(nextCategories.length + 1);
    }
  };

  const handleEdit = (category: StoreCategory) => {
    setEditingId(category.id);
    setName(category.name);
    setIcon(category.icon ?? '');
    setDescription(category.description ?? '');
    setOrderInput(String(category.order));
    setDisplayType(category.type);
    setFeedback(null);
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    if (isSaving) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= categories.length) return;

    const reordered = [...categories];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    const normalized = reordered.map((cat, idx) => ({
      ...cat,
      order: idx + 1,
    }));

    await persistCategories(normalized, `Ordem de "${moved.name}" atualizada.`);
  };

  const handleToggleActive = async (category: StoreCategory) => {
    if (isSaving) return;
    const nextActive = !category.active;
    const nextCategories = categories.map((cat) =>
      cat.id === category.id ? { ...cat, active: nextActive } : cat
    );
    await persistCategories(
      nextCategories,
      `Categoria "${category.name}" ${nextActive ? 'ativada' : 'ocultada'} na vitrine.`
    );
  };

  const handleDelete = async (category: StoreCategory) => {
    if (isSaving) return;
    const nextCategories = categories
      .filter((cat) => cat.id !== category.id)
      .map((cat, idx) => ({ ...cat, order: idx + 1 }));
    if (editingId === category.id) resetForm(nextCategories.length + 1);
    await persistCategories(nextCategories, `Categoria "${category.name}" removida.`);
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

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Form Card */}
        <section className="xl:col-span-5 rounded-[2rem] border border-gray-100 bg-white p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-red-50 text-[#ED1C24] flex items-center justify-center">
                <Layers size={22} />
              </div>
              <div>
                <h3 className="text-lg font-black text-[#2D1B14]">
                  {editingId ? 'Editar Categoria' : 'Nova Categoria'}
                </h3>
                <p className="text-xs text-gray-400 font-medium">
                  Defina nome, ícone e ordem de exibição na vitrine
                </p>
              </div>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={() => resetForm()}
                className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                title="Cancelar edição"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-4 gap-3">
              <div className="col-span-1 space-y-1.5">
                <label
                  htmlFor="cat-icon"
                  className="block text-[11px] font-black uppercase tracking-wider text-gray-500"
                >
                  Ícone
                </label>
                <input
                  id="cat-icon"
                  type="text"
                  disabled={isSaving}
                  placeholder="🍕"
                  value={icon}
                  onChange={(e) => setIcon(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-3 text-center text-sm font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="col-span-3 space-y-1.5">
                <label
                  htmlFor="cat-name"
                  className="block text-[11px] font-black uppercase tracking-wider text-gray-500"
                >
                  Nome da Categoria
                </label>
                <input
                  id="cat-name"
                  type="text"
                  required
                  disabled={isSaving}
                  placeholder="Ex: Combos Especiais"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="cat-description"
                className="block text-[11px] font-black uppercase tracking-wider text-gray-500"
              >
                Descrição Opcional
              </label>
              <input
                id="cat-description"
                type="text"
                disabled={isSaving}
                placeholder="Ex: Pizzas artesanais assadas em forno a lenha"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs font-medium text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="cat-order"
                  className="block text-[11px] font-black uppercase tracking-wider text-gray-500"
                >
                  Ordem de Exibição
                </label>
                <input
                  id="cat-order"
                  type="number"
                  min="1"
                  required
                  disabled={isSaving}
                  value={orderInput}
                  onChange={(e) => setOrderInput(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-xs font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cat-type"
                  className="block text-[11px] font-black uppercase tracking-wider text-gray-500"
                >
                  Layout na Vitrine
                </label>
                <select
                  id="cat-type"
                  disabled={isSaving}
                  value={displayType}
                  onChange={(e) =>
                    setDisplayType(e.target.value === 'scroll' ? 'scroll' : 'list')
                  }
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-xs font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none"
                >
                  <option value="list">Grade Vertical (Padrão)</option>
                  <option value="scroll">Carrossel Horizontal</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#ED1C24] px-5 py-3.5 text-xs font-black uppercase tracking-widest text-white shadow-lg shadow-red-600/20 hover:bg-[#C1121F] transition-all disabled:opacity-50"
            >
              <Plus size={15} />
              <span>{editingId ? 'Salvar Alterações' : 'Cadastrar Categoria'}</span>
            </button>
          </form>
        </section>

        {/* Categories List */}
        <section className="xl:col-span-7 rounded-[2rem] border border-gray-100 bg-white p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <div>
              <h3 className="text-lg font-black text-[#2D1B14]">
                Ordem das Categorias no Cardápio ({categories.length})
              </h3>
              <p className="text-xs text-gray-400 font-medium">
                As abas e seções da vitrine pública seguem exatamente esta sequência
              </p>
            </div>
          </div>

          {isLoading ? (
            <p className="py-12 text-center text-xs text-gray-400 font-medium">
              Carregando categorias...
            </p>
          ) : categories.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-200 p-12 text-center text-xs text-gray-400 font-medium">
              Nenhuma categoria cadastrada.
            </div>
          ) : (
            <div className="space-y-3">
              {categories.map((cat, idx) => (
                <div
                  key={cat.id}
                  className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-4 transition-all ${
                    cat.active
                      ? 'border-gray-100 bg-gray-50/60'
                      : 'border-gray-200 bg-gray-100/50 opacity-60'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-[#2D1B14] text-white text-xs font-black flex items-center justify-center shrink-0">
                      {cat.order}º
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-black text-[#2D1B14]">
                          {cat.icon ? `${cat.icon} ` : ''}
                          {cat.name}
                        </h4>
                        <span className="rounded-md bg-white border border-gray-200 px-2 py-0.5 text-[10px] font-bold text-gray-500">
                          slug: {cat.id}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wider ${
                            cat.active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-gray-200 text-gray-600'
                          }`}
                        >
                          {cat.active ? 'Visível' : 'Oculta'}
                        </span>
                      </div>
                      {cat.description && (
                        <p className="text-[11px] text-gray-500 font-medium truncate mt-0.5">
                          {cat.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isSaving || idx === 0}
                      onClick={() => handleMove(idx, -1)}
                      title="Mover para cima"
                      aria-label={`Subir categoria ${cat.name}`}
                      className="rounded-lg border border-gray-200 bg-white p-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-30"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={isSaving || idx === categories.length - 1}
                      onClick={() => handleMove(idx, 1)}
                      title="Mover para baixo"
                      aria-label={`Descer categoria ${cat.name}`}
                      className="rounded-lg border border-gray-200 bg-white p-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-30"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleToggleActive(cat)}
                      className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-gray-600 hover:bg-gray-50"
                    >
                      {cat.active ? 'Ocultar' : 'Exibir'}
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleEdit(cat)}
                      aria-label={`Editar categoria ${cat.name}`}
                      className="rounded-lg border border-gray-200 bg-white p-1.5 text-gray-600 hover:bg-gray-50"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleDelete(cat)}
                      aria-label={`Remover categoria ${cat.name}`}
                      className="rounded-lg bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
