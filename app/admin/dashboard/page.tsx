'use client';

import { useState, useEffect } from 'react';
import { db, auth } from '@/lib/firebase';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  deleteDoc, 
  doc, 
  updateDoc 
} from 'firebase/firestore';
import { LogOut, Plus, Trash2, Edit2, Database, CheckCircle2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { signOut } from 'firebase/auth';

const INITIAL_PRODUCTS = [
  // Pizzas Grandes
  { name: "Grande Salgada (Até 3 sabores)", price: 4000, category: "Pizzas Grandes Salgadas", description: "Massa artesanal, 8 fatias. Escolha seus sabores favoritos." },
  { name: "Grande Doce (Até 3 sabores)", price: 4400, category: "Pizzas Grandes Doces", description: "Massa leve e crocante, 8 fatias." },
  
  // Pizza Broto
  { name: "Pizza Broto Salgada (Até 2 sabores)", price: 3100, category: "Pizza Broto Salgada", description: "4 fatias ideais para matar sua fome." },
  { name: "Pizza Broto Doce (Até 2 sabores)", price: 3600, category: "Pizza Broto Doce", description: "4 fatias com o melhor chocolate." },

  // Fogazzas Salgadas (Preço Padrão R$ 30,00)
  { name: "FOGAZZA AEROMOÇA", price: 3000, category: "Fogazzas", description: "Bacon, frango, mussarela, requeijão" },
  { name: "FOGAZZA AMERICANA", price: 3000, category: "Fogazzas", description: "Bacon, ervilha, mussarela, ovos, presunto" },
  { name: "FOGAZZA À MODA DA CASA", price: 3000, category: "Fogazzas", description: "Bacon, calabresa, champignon, ovos, presunto" },
  { name: "FOGAZZA À MODA DO CHEF", price: 3000, category: "Fogazzas", description: "Bacon, champignon, mussarela, palmito, presunto" },
  { name: "FOGAZZA ALHO E ÓLEO", price: 3000, category: "Fogazzas", description: "Alho frito e parmesão" },
  { name: "FOGAZZA ATUM C/ CEBOLA", price: 3000, category: "Fogazzas", description: "Atum e cebola" },
  { name: "FOGAZZA CARNE SECA", price: 3000, category: "Fogazzas", description: "Carne seca, cebola e mussarela" },
  { name: "FOGAZZA FRANGO C/ CATUPIRY", price: 3000, category: "Fogazzas", description: "Catupiry e frango desfiado" },
  { name: "FOGAZZA QUATRO QUEIJOS", price: 3000, category: "Fogazzas", description: "Mussarela, parmesão, provolone, requeijão" },
  { name: "FOGAZZA COSTELA", price: 3000, category: "Fogazzas", description: "Costela desfiada, cebola e mussarela" },

  // Fogazzas Doces (Preço Padrão R$ 30,00)
  { name: "FOGAZZA BIS", price: 3000, category: "Fogazzas Doces", description: "Chocolate ao leite coberto com Bis preto" },
  { name: "FOGAZZA BRIGADEIRO", price: 3000, category: "Fogazzas Doces", description: "Brigadeiro tradicional com chocolate granulado" },
  { name: "FOGAZZA SONHO DE VALSA", price: 3000, category: "Fogazzas Doces", description: "Bombom Sonho de Valsa + chocolate ao leite" },
  { name: "FOGAZZA SENSAÇÃO", price: 3000, category: "Fogazzas Doces", description: "Chocolate, morango e leite condensado" },
  { name: "FOGAZZA KIT KAT", price: 3000, category: "Fogazzas Doces", description: "Chocolate ao leite e Kit Kat" },
  { name: "FOGAZZA ROMEU E JULIETA", price: 3000, category: "Fogazzas Doces", description: "Goiabada e mussarela" },

  // Esfihas Salgadas
  { name: "Esfiha Carne", price: 250, category: "Esfihas Salgadas", description: "Temperada com especiarias raras." },
  { name: "Esfiha Calabresa C/ Cebola", price: 350, category: "Esfihas Salgadas", description: "" },
  { name: "Esfiha Carne C/ Catupiry", price: 440, category: "Esfihas Salgadas", description: "" },
  { name: "Esfiha Atum C/ Cebola", price: 430, category: "Esfihas Salgadas", description: "" },
  { name: "Esfiha Frango C/ Cheddar", price: 440, category: "Esfihas Salgadas", description: "" },
  { name: "Esfiha Atum C/ Mussarela", price: 430, category: "Esfihas Salgadas", description: "" },
  { name: "Esfiha Palmito C/ Catupiry", price: 440, category: "Esfihas Salgadas", description: "" },
  { name: "Esfiha Mussarela", price: 400, category: "Esfihas Salgadas", description: "" },
  { name: "Esfiha Dois Queijos", price: 430, category: "Esfihas Salgadas", description: "" },
  { name: "Esfiha Bauru", price: 430, category: "Esfihas Salgadas", description: "" },

  // Esfihas Doces
  { name: "Esfiha Brigadeiro", price: 500, category: "Esfihas Doces", description: "" },
  { name: "Esfiha Romeu e Julieta", price: 500, category: "Esfihas Doces", description: "" },
  { name: "Esfiha Sensação", price: 590, category: "Esfihas Doces", description: "" },
  { name: "Esfiha Kit Kat", price: 590, category: "Esfihas Doces", description: "" },
  { name: "Esfiha Prestígio", price: 500, category: "Esfihas Doces", description: "" },

  // Açai
  { name: "Açai 300ml", price: 1500, category: "Açai", description: "" },
  { name: "Açai 400ml", price: 1800, category: "Açai", description: "" },
  { name: "Açai 500ml", price: 2000, category: "Açai", description: "" },
  { name: "Açai Trufado 500ml", price: 2300, category: "Açai", description: "" },
  { name: "Barca Açai", price: 3500, category: "Açai", description: "Açai completo com frutas e acompanhamentos" },
  { name: "Roleta de Açai", price: 4500, category: "Açai", description: "Mix de açai e diversos complementos" },

  // Bebidas
  { name: "Coca 2 L", price: 1500, category: "Bebidas", description: "" },
  { name: "Fanta 2 L", price: 1300, category: "Bebidas", description: "" },
  { name: "Dolly Guaraná 2L", price: 900, category: "Bebidas", description: "" },
  { name: "Guaraná Antárctica 2L", price: 1300, category: "Bebidas", description: "" },
  { name: "Coca 350ml", price: 600, category: "Bebidas", description: "" },
  { name: "Suco Del Valle Lata", price: 600, category: "Bebidas", description: "" },
  { name: "Água 500ml", price: 300, category: "Bebidas", description: "" },
];

export default function AdminDashboard() {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSeeding, setIsSeeding] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const unsubAuth = auth.onAuthStateChanged((user) => {
      if (!user) {
        router.push('/admin');
      }
    });

    const unsubscribe = onSnapshot(collection(db, 'products'), (snapshot) => {
      setProducts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    });
    
    return () => {
      unsubAuth();
      unsubscribe();
    };
  }, [router]);

  const handleLogout = async () => {
    await signOut(auth);
    router.push('/admin');
  };

  const seedDatabase = async () => {
    if (!confirm('Isso irá adicionar todos os itens das imagens ao seu cardápio. Continuar?')) return;
    setIsSeeding(true);
    try {
      for (const product of INITIAL_PRODUCTS) {
        await addDoc(collection(db, 'products'), product);
      }
      alert('Cardápio importado com sucesso!');
    } catch (error) {
      console.error(error);
      alert('Erro ao importar cardápio.');
    } finally {
      setIsSeeding(false);
    }
  };

  const deleteProduct = async (id: string) => {
    if (confirm('Deseja excluir este item?')) {
      await deleteDoc(doc(db, 'products', id));
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6 md:p-10 font-sans">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900">Gerenciar Cardápio</h1>
          <p className="text-zinc-500">Controle seus produtos em tempo real</p>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={seedDatabase}
            disabled={isSeeding}
            className="flex items-center gap-2 px-6 py-2.5 bg-zinc-900 text-white rounded-xl font-bold hover:bg-zinc-800 transition-colors disabled:opacity-50"
          >
            {isSeeding ? 'Importando...' : <><Database className="w-4 h-4" /> Importar Cardápio Real</>}
          </button>
          <button 
            onClick={handleLogout}
            className="p-2.5 text-zinc-400 hover:text-rose-600 transition-colors bg-white border border-zinc-200 rounded-xl"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Stats / Quick Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-12">
        <div className="bg-white p-6 rounded-3xl border border-zinc-100 shadow-sm">
          <p className="text-zinc-400 text-sm font-medium mb-1">Total de Itens</p>
          <p className="text-4xl font-black text-[#0091FF]">{products.length}</p>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-zinc-100 shadow-sm">
          <p className="text-zinc-400 text-sm font-medium mb-1">Categorias</p>
          <p className="text-4xl font-black text-zinc-900">{new Set(products.map(p => p.category)).size}</p>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-zinc-100 shadow-sm">
          <p className="text-zinc-400 text-sm font-medium mb-1">Status do Sync</p>
          <div className="flex items-center gap-2 text-green-600 font-bold text-lg">
            <CheckCircle2 className="w-5 h-5" /> Online
          </div>
        </div>
      </div>

      <div className="bg-white rounded-[32px] border border-zinc-100 shadow-xl overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-zinc-50/50 border-b border-zinc-100">
              <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Produto</th>
              <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Categoria</th>
              <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Preço</th>
              <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase tracking-wider text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-50">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-6 py-20 text-center text-zinc-400">Carregando itens...</td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-6 py-20 text-center">
                  <p className="text-zinc-400 mb-4">Seu cardápio está vazio.</p>
                  <button onClick={seedDatabase} className="text-[#0091FF] font-bold hover:underline">Clique para importar o cardápio das imagens</button>
                </td>
              </tr>
            ) : products.map((product) => (
              <tr key={product.id} className="hover:bg-zinc-50/50 transition-colors group">
                <td className="px-6 py-5">
                  <p className="font-bold text-zinc-900 group-hover:text-[#0091FF] transition-colors">{product.name}</p>
                  <p className="text-xs text-zinc-400 mt-0.5 mt-1 line-clamp-1">{product.description || 'Sem descrição'}</p>
                </td>
                <td className="px-6 py-5">
                  <span className="px-3 py-1 bg-zinc-100 text-zinc-600 rounded-full text-[10px] font-bold uppercase tracking-wide">
                    {product.category}
                  </span>
                </td>
                <td className="px-6 py-5 font-mono font-bold text-zinc-900">
                  R$ {(product.price / 100).toFixed(2).replace('.', ',')}
                </td>
                <td className="px-6 py-5 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button className="p-2 text-zinc-300 hover:text-zinc-600 transition-colors">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => deleteProduct(product.id)}
                      className="p-2 text-zinc-300 hover:text-rose-600 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
