'use client';

import { motion } from 'motion/react';
import { ShoppingBag, ChevronRight, CheckCircle, Smartphone, Search, Share2, Clock, Info, User, Home, ReceiptText, ShoppingCart, Database, LogIn, Mail, Lock, Plus, Minus, Trash2 } from 'lucide-react';
import Image from 'next/image';
import { useState, useEffect, useCallback } from 'react';
import { db, auth } from '@/lib/firebase';
import { collection, query, onSnapshot, addDoc, serverTimestamp, where, orderBy } from 'firebase/firestore';
import { signInWithPopup, GoogleAuthProvider, signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged } from 'firebase/auth';
import { useCart } from '@/hooks/use-cart';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const CATEGORIES = [
  'Destaques', 
  'Pizzas Grandes Salgadas', 
  'Pizzas Grandes Doces', 
  'Pizza Broto Salgada', 
  'Pizza Broto Doce', 
  'Fogazzas',
  'Fogazzas Doces', 
  'Esfihas Salgadas', 
  'Esfihas Doces',
  'Açai',
  'Bebidas'
];

export default function HomePage() {
  const { items, addItem, addItems, updateQuantity, total, clearCart } = useCart();
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [activeCategory, setActiveCategory] = useState('Destaques');
  const [isOrdering, setIsOrdering] = useState(false);
  const [loading, setLoading] = useState(true);
  const [orderStatus, setOrderStatus] = useState<'idle' | 'success' | 'error' | 'checkout'>('idle');
  const [showOrders, setShowOrders] = useState(false);
  const [showCart, setShowCart] = useState(false);
  
  // Auth state for checkout
  const [user, setUser] = useState<any>(null);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [address, setAddress] = useState('');
  const [number, setNumber] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [complement, setComplement] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [isGuest, setIsGuest] = useState(false);

  // Helper to format phone as (00) 00000-0000
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = e.target.value.replace(/[^\d]/g, '');
    if (formatted.length <= 11) {
      setGuestPhone(formatted.replace(/^(\d{2})(\d{5})(\d{4}).*/, '($1) $2-$3'));
    }
  };

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => setUser(u));
    
    const q = query(collection(db, 'products'));
    const unsub = onSnapshot(q, (snapshot) => {
      setProducts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    });
    return () => {
      unsubAuth();
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOrders([]);
      return;
    }

    const q = query(
      collection(db, 'orders'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsub = onSnapshot(q, (snapshot) => {
      setOrders(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => unsub();
  }, [user]);

  const handleOrderInitiation = () => {
    if (items.length === 0) return;
    setShowCart(true);
  };

  const handleCheckoutClick = () => {
    setShowCart(false);
    if (!user) {
      setOrderStatus('checkout');
    } else {
      setIsGuest(true); // Treat authenticated users as guests for the address form for now if they don't have it saved
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError('');
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      // After login, it will stay in checkout but with user context
    } catch (err: any) {
      setAuthError('Falha no login com Google. Tente novamente.');
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      if (isRegistering) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err: any) {
      console.error('Auth error:', err.code, err.message);
      if (err.code === 'auth/operation-not-allowed') {
        setAuthError('O login por E-mail/Senha não está ativado no Firebase Console. Por favor, ative-o em Authentication > Sign-in method.');
      } else if (err.code === 'auth/wrong-password') {
        setAuthError('Senha incorreta. Tente novamente.');
      } else if (err.code === 'auth/user-not-found') {
        setAuthError('Usuário não encontrado. Verifique o e-mail ou cadastre-se.');
      } else if (err.code === 'auth/email-already-in-use') {
        setAuthError('Este e-mail já está sendo usado por outra conta.');
      } else if (err.code === 'auth/weak-password') {
        setAuthError('A senha deve ter pelo menos 6 caracteres.');
      } else {
        setAuthError('Erro ao processar: ' + (err.message || 'Verifique seus dados.'));
      }
    }
  };

  const processFinalOrder = useCallback(async (orderDataExtra: { name: string, phone: string, address: string, number: string, neighborhood: string, complement?: string }) => {
    setIsOrdering(true);
    try {
      const fullAddress = `${orderDataExtra.address}, ${orderDataExtra.number} - ${orderDataExtra.neighborhood}${orderDataExtra.complement ? ` (${orderDataExtra.complement})` : ''}`;
      
      const orderData = {
        items: items.map(i => ({ id: i.id, name: i.name, price: i.price, quantity: i.quantity })),
        total,
        userId: user?.uid || 'guest',
        status: 'pending',
        createdAt: serverTimestamp(),
        customerName: orderDataExtra.name,
        phone: orderDataExtra.phone,
        address: fullAddress,
      };
      await addDoc(collection(db, 'orders'), orderData);
      
      const msg = `Olá! Meu nome é ${orderData.customerName}.\nGostaria de confirmar meu pedido:\n${items.map(i => `- ${i.quantity}x ${i.name}`).join('\n')}\n\n📍 Endereço: ${fullAddress}\n📞 Contato: ${orderData.phone}\n💰 Total: R$ ${(total/100).toFixed(2)}`;
      const whatsappUrl = `https://wa.me/5511999999999?text=${encodeURIComponent(msg)}`;
      
      setOrderStatus('success');
      clearCart();
      
      setTimeout(() => {
        window.open(whatsappUrl, '_blank');
      }, 1000);
    } catch (error: any) {
      console.error('Order process error:', error?.message || String(error));
      setOrderStatus('error');
    } finally {
      setIsOrdering(false);
    }
  }, [items, total, user, clearCart]);

  const handleReorder = (order: any) => {
    addItems(order.items);
    setShowOrders(false);
    setActiveCategory('Destaques');
  };

  // Automatically transition to guest form if user logged in during checkout modal
  useEffect(() => {
    if (user && orderStatus === 'checkout' && !isGuest) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsGuest(true);
    }
  }, [user, orderStatus, isGuest]);

  return (
    <main className="relative min-h-screen bg-white pb-24 font-sans">
      <header className="bg-[#0091FF] text-white px-6 py-4 flex items-center justify-between shadow-md sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center p-1 overflow-hidden shadow-inner">
             <Image src="https://picsum.photos/seed/pizza-logo/100/100" alt="Logo" width={40} height={40} className="rounded-full" referrerPolicy="no-referrer" />
          </div>
          <h1 className="font-display font-bold text-lg tracking-tight uppercase">Pizzaria Paulistano</h1>
        </div>
        <div className="flex items-center gap-4">
          <button className="p-2 hover:bg-white/10 rounded-full transition-colors">
            <Search className="w-5 h-5" />
          </button>
          <button className="p-2 hover:bg-white/10 rounded-full transition-colors">
            <Share2 className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div className="px-6 py-3 border-b border-zinc-100 flex items-center justify-between text-xs font-medium text-zinc-500 bg-zinc-50/50">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-green-500" /> Aberto até 23h30</span>
          <span>• Sem pedido mínimo</span>
        </div>
        <button className="text-[#0091FF] font-bold">Perfil da loja</button>
      </div>

      <section className="px-6 py-8 overflow-hidden">
        <h2 className="text-lg font-bold mb-4 px-2">Mais Pedidos</h2>
        <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar">
          {products.slice(0, 4).map((p) => (
            <div key={p.id} className="min-w-[280px] bg-white border border-zinc-100 rounded-2xl p-4 shadow-sm flex gap-4 items-center">
              <div className="w-20 h-20 relative flex-shrink-0">
                <Image 
                  src={`https://picsum.photos/seed/${p.id}/200/200`} 
                  alt={p.name} 
                  fill 
                  className="rounded-xl object-cover" 
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="flex-1 overflow-hidden">
                <h3 className="font-bold text-sm truncate">{p.name}</h3>
                <p className="text-zinc-500 text-xs mt-1">A partir de</p>
                <p className="text-sm font-bold text-[#0091FF]">R$ {(p.price/100).toFixed(2).replace('.', ',')}</p>
                <button 
                  onClick={() => addItem(p)}
                  className="mt-2 text-[#0091FF] text-xs font-bold hover:underline"
                >
                  Adicionar ao carrinho
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <nav className="sticky top-[68px] z-40 bg-white border-b border-zinc-100 px-6 overflow-x-auto no-scrollbar flex items-center gap-8 shadow-sm">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => {
              setActiveCategory(cat);
              document.getElementById(`category-${cat}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className={`py-4 text-sm font-bold whitespace-nowrap border-b-2 transition-all ${
              activeCategory === cat ? 'border-[#0091FF] text-[#0091FF]' : 'border-transparent text-zinc-400 font-medium'
            }`}
          >
            {cat}
          </button>
        ))}
      </nav>

      {/* Product List - One long vertical list with headers */}
      <section className="px-6 py-6 space-y-12">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-4">
            <div className="w-8 h-8 border-3 border-[#0091FF] border-t-transparent rounded-full animate-spin"></div>
            <p className="text-zinc-400 text-sm">Carregando cardápio...</p>
          </div>
        ) : CATEGORIES.map((category) => {
          const categoryProducts = products.filter(p => p.category === category);
          if (categoryProducts.length === 0 && category !== 'Destaques') return null;
          
          return (
            <div key={category} id={`category-${category}`} className="scroll-mt-32">
              <h2 className="text-xl font-black text-zinc-900 mb-6 flex items-center gap-2">
                {category}
                <div className="h-px bg-zinc-100 flex-1 ml-2" />
              </h2>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {(category === 'Destaques' ? products.slice(0, 4) : categoryProducts).map((product) => (
                  <motion.div
                    layout
                    key={product.id + category}
                    className="bg-white p-4 rounded-2xl border border-zinc-100 shadow-sm flex gap-4 hover:shadow-md transition-shadow group cursor-pointer"
                    onClick={() => addItem(product)}
                  >
                    <div className="flex-1 flex flex-col justify-between overflow-hidden">
                      <div>
                        <h3 className="font-bold text-zinc-900 leading-tight group-hover:text-[#0091FF] transition-colors">{product.name}</h3>
                        <p className="text-zinc-500 text-xs mt-1 leading-relaxed line-clamp-2">
                          {product.description || 'Produto artesanal com ingredientes selecionados.'}
                        </p>
                      </div>
                      <div className="mt-4">
                        <p className="text-zinc-400 text-[10px] font-bold uppercase tracking-wider">A partir de</p>
                        <p className="text-lg font-black text-zinc-900">R$ {(product.price / 100).toFixed(2).replace('.', ',')}</p>
                      </div>
                    </div>
                    <div className="w-24 h-24 sm:w-28 sm:h-28 bg-zinc-50 rounded-xl relative overflow-hidden flex-shrink-0">
                      <Image 
                        src={`https://picsum.photos/seed/${product.id}/300/300`}
                        alt={product.name} 
                        fill 
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          );
        })}
      </section>

      <footer className="fixed bottom-0 left-0 right-0 h-16 bg-white border-t border-zinc-100 flex items-center justify-around z-50 px-4 md:max-w-2xl md:mx-auto md:rounded-t-[32px] md:shadow-2xl">
        <button className="flex flex-col items-center gap-1 text-[#0091FF]">
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-bold">Início</span>
        </button>
        <button 
          onClick={() => setShowOrders(!showOrders)}
          className={`flex flex-col items-center gap-1 transition-colors ${showOrders ? 'text-[#0091FF]' : 'text-zinc-400'}`}
        >
          <ReceiptText className="w-5 h-5" />
          <span className="text-[10px] font-medium">Pedidos</span>
        </button>
        <button 
          onClick={() => total > 0 && handleOrderInitiation()}
          className="flex flex-col items-center gap-1 text-zinc-400 relative"
        >
          {items.length > 0 && (
            <div className="absolute -top-1 -right-2 bg-rose-600 text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
              {items.reduce((acc, i) => acc + i.quantity, 0)}
            </div>
          )}
          <ShoppingCart className="w-5 h-5" />
          <span className="text-[10px] font-medium">Carrinho</span>
        </button>
      </footer>

      {/* Empty State / Help Helper */}
      {!loading && products.length === 0 && (
        <div className="fixed inset-0 z-[60] bg-white flex flex-col items-center justify-center p-10 text-center">
          <div className="w-20 h-20 bg-blue-50 text-[#0091FF] rounded-full flex items-center justify-center mb-6">
            <Database className="w-10 h-10" />
          </div>
          <h2 className="text-2xl font-bold mb-2">Cardápio Vazio</h2>
          <p className="text-zinc-500 mb-8 max-w-xs">
            Acesse o painel administrativo para importar os produtos das imagens automaticamente.
          </p>
          <button 
            onClick={() => window.location.href = '/admin'}
            className="px-8 py-4 bg-[#0091FF] text-white rounded-2xl font-bold shadow-lg shadow-blue-200"
          >
            Acessar Painel Admin
          </button>
        </div>
      )}

      {/* Cart Review Drawer */}
      {showCart && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[80] flex items-end sm:items-center justify-center p-0 sm:p-6">
          <motion.div 
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            className="bg-white rounded-t-[40px] sm:rounded-[40px] p-8 w-full max-w-md shadow-2xl overflow-y-auto max-h-[90vh]"
          >
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-black text-zinc-900 font-display">Meu Carrinho</h2>
              <button onClick={() => setShowCart(false)} className="text-zinc-400 hover:text-zinc-900 p-2">✕</button>
            </div>

            <div className="space-y-4 max-h-[50vh] overflow-y-auto mb-8 pr-2">
              {items.map((item) => (
                <div key={item.id} className="flex gap-4 items-center py-4 border-b border-zinc-50 last:border-0">
                  <div className="w-16 h-16 bg-zinc-50 rounded-xl relative overflow-hidden flex-shrink-0">
                    <Image 
                      src={`https://picsum.photos/seed/${item.id}/200/200`} 
                      alt={item.name} 
                      fill 
                      className="object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-sm text-zinc-900 truncate">{item.name}</h3>
                    <p className="text-[#0091FF] font-bold text-xs">R$ {(item.price/100).toFixed(2).replace('.', ',')}</p>
                  </div>
                  <div className="flex items-center gap-3 bg-zinc-50 p-1 rounded-xl">
                    <button 
                      onClick={() => updateQuantity(item.id, -1)}
                      className="p-1 hover:bg-white rounded-md transition-colors"
                    >
                      <Minus className="w-4 h-4 text-zinc-400" />
                    </button>
                    <span className="font-bold text-sm min-w-[20px] text-center">{item.quantity}</span>
                    <button 
                      onClick={() => updateQuantity(item.id, 1)}
                      className="p-1 hover:bg-white rounded-md transition-colors"
                    >
                      <Plus className="w-4 h-4 text-[#0091FF]" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-4 border-t border-zinc-100 pt-6">
              <div className="flex justify-between items-center text-lg">
                <span className="font-medium text-zinc-500">Subtotal</span>
                <span className="font-display font-black text-zinc-900">R$ {(total/100).toFixed(2).replace('.', ',')}</span>
              </div>
              
              <button 
                onClick={handleCheckoutClick}
                className="w-full py-5 bg-[#0091FF] text-white font-bold rounded-2xl shadow-xl shadow-blue-100 hover:bg-blue-600 transition-all flex items-center justify-center gap-3 hover:scale-[1.02] active:scale-[0.98]"
              >
                Finalizar Pedido <ChevronRight className="w-5 h-5" />
              </button>
              
              <button 
                onClick={() => setShowCart(false)}
                className="w-full text-zinc-400 font-medium text-sm py-2"
              >
                Continuar comprando
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Orders List View */}
      {showOrders && (
        <div className="fixed inset-0 bg-white z-[60] pb-24 overflow-y-auto">
          <header className="bg-[#0091FF] text-white px-6 py-4 flex items-center justify-between sticky top-0 z-10">
            <h2 className="font-bold text-lg">Meus Pedidos</h2>
            <button onClick={() => setShowOrders(false)} className="p-2">✕</button>
          </header>

          <div className="p-6 space-y-6">
            {!user ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <User className="w-12 h-12 text-zinc-100 mb-4" />
                <h3 className="font-bold text-zinc-900">Faça login para ver pedidos</h3>
                <p className="text-zinc-500 text-sm mt-2 mb-6">Acesse sua conta para ver seu histórico.</p>
                <button 
                  onClick={() => setShowOrders(false)}
                  className="px-6 py-3 bg-[#0091FF] text-white rounded-xl font-bold"
                >
                  Continuar navegando
                </button>
              </div>
            ) : orders.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <ReceiptText className="w-12 h-12 text-zinc-100 mb-4" />
                <h3 className="font-bold text-zinc-900">Nenhum pedido ainda</h3>
                <p className="text-zinc-500 text-sm mt-2">Seus pedidos aparecerão aqui quando você finalizar sua primeira compra.</p>
              </div>
            ) : orders.map((order) => (
              <div key={order.id} className="bg-white border border-zinc-100 rounded-3xl p-6 shadow-sm">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">
                      {order.createdAt?.toDate ? format(order.createdAt.toDate(), "dd 'de' MMMM 'às' HH:mm", { locale: ptBR }) : 'Recentemente'}
                    </p>
                    <h4 className="font-bold text-zinc-900">Pedido #{order.id.slice(-4).toUpperCase()}</h4>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-wide
                    ${order.status === 'pending' ? 'bg-amber-50 text-amber-600' : 'bg-green-50 text-green-600'}
                  `}>
                    {order.status === 'pending' ? 'Pendente' : 'Concluído'}
                  </span>
                </div>

                <div className="space-y-2 mb-4 border-t border-zinc-50 pt-4">
                  {order.items.map((item: any, idx: number) => (
                    <div key={idx} className="flex justify-between text-xs">
                      <span className="text-zinc-500">{item.quantity}x {item.name}</span>
                      <span className="font-mono text-zinc-900">R$ {((item.price * item.quantity)/100).toFixed(2).replace('.', ',')}</span>
                    </div>
                  ))}
                  <div className="flex justify-between font-bold text-sm pt-2 border-t border-zinc-50">
                    <span>Total</span>
                    <span className="text-[#0091FF]">R$ {(order.total/100).toFixed(2).replace('.', ',')}</span>
                  </div>
                </div>

                <button 
                  onClick={() => handleReorder(order)}
                  className="w-full py-3 bg-zinc-50 text-zinc-900 font-bold rounded-xl text-sm flex items-center justify-center gap-2 hover:bg-zinc-100 transition-colors"
                >
                  <ShoppingBag className="w-4 h-4" /> Pedir novamente
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Checkout Modal (Authentication Step) */}
      {orderStatus === 'checkout' && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-end sm:items-center justify-center p-0 sm:p-6">
          <motion.div 
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            className="bg-white rounded-t-[40px] sm:rounded-[40px] p-8 w-full max-w-md shadow-2xl overflow-y-auto max-h-[90vh]"
          >
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-black text-zinc-900">Finalizar Pedido</h2>
              <button 
                onClick={() => {
                  setOrderStatus('idle');
                  setIsGuest(false);
                }} 
                className="text-zinc-400 hover:text-zinc-900"
              >✕</button>
            </div>
            
            {isGuest ? (
              <div className="space-y-6">
                <p className="text-zinc-500 text-sm">
                  Informe onde devemos entregar o seu pedido.
                </p>
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">Dados Pessoais</label>
                    <input
                      type="text"
                      placeholder="Nome Completo"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-100 py-4 px-6 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0091FF] transition-all text-sm"
                    />
                    <input
                      type="tel"
                      placeholder="WhatsApp (11) 99999-9999"
                      value={guestPhone}
                      onChange={handlePhoneChange}
                      className="w-full bg-zinc-50 border border-zinc-100 py-4 px-6 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0091FF] transition-all text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">Endereço de Entrega</label>
                    <input
                      type="text"
                      placeholder="Rua / Logradouro"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-100 py-4 px-6 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0091FF] transition-all text-sm"
                    />
                    <div className="grid grid-cols-3 gap-3">
                      <input
                        type="text"
                        placeholder="Nº"
                        value={number}
                        onChange={(e) => setNumber(e.target.value)}
                        className="w-full bg-zinc-50 border border-zinc-100 py-4 px-4 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0091FF] transition-all text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Bairro"
                        value={neighborhood}
                        onChange={(e) => setNeighborhood(e.target.value)}
                        className="col-span-2 w-full bg-zinc-50 border border-zinc-100 py-4 px-4 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0091FF] transition-all text-sm"
                      />
                    </div>
                    <input
                      type="text"
                      placeholder="Complemento (Apto, Bloco, etc)"
                      value={complement}
                      onChange={(e) => setComplement(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-100 py-4 px-6 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0091FF] transition-all text-sm"
                    />
                  </div>

                  <button 
                    onClick={() => {
                      if (!guestName || !guestPhone || !address || !number || !neighborhood) {
                        setAuthError('Por favor, preencha todos os campos obrigatórios.');
                        return;
                      }
                      processFinalOrder({ 
                        name: guestName, 
                        phone: guestPhone,
                        address,
                        number,
                        neighborhood,
                        complement
                      });
                    }}
                    disabled={isOrdering}
                    className="w-full py-4 bg-[#0091FF] text-white font-bold rounded-2xl shadow-xl shadow-blue-100 hover:bg-blue-600 transition-all flex items-center justify-center gap-2"
                  >
                    {isOrdering ? 'Enviando...' : 'Finalizar e enviar WhatsApp'}
                  </button>
                  
                  {!user && (
                    <button 
                      onClick={() => setIsGuest(false)}
                      className="w-full text-zinc-400 text-[10px] font-bold uppercase tracking-widest hover:text-[#0091FF] transition-colors"
                    >
                      Voltar para Opções de Login
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <p className="text-zinc-500 mb-8 text-sm">
                  Escolha como deseja se identificar para concluir seu pedido.
                </p>

                {authError && <div className="mb-4 p-3 bg-rose-50 text-rose-500 text-xs rounded-xl text-center font-medium">{authError}</div>}

                <div className="space-y-3">
                  <button 
                    onClick={handleGoogleLogin}
                    className="w-full py-4 border-2 border-zinc-100 text-zinc-900 font-bold rounded-2xl flex items-center justify-center gap-3 hover:bg-zinc-50 transition-colors"
                  >
                    <LogIn className="w-5 h-5 text-zinc-400" /> Continuar com Google
                  </button>

                  <button 
                    onClick={() => setIsGuest(true)}
                    className="w-full py-4 bg-[#0091FF] text-white font-bold rounded-2xl shadow-lg shadow-blue-100 hover:bg-blue-600 transition-colors"
                  >
                    Continuar como Convidado
                  </button>
                </div>

                <div className="flex items-center gap-4 my-6">
                  <div className="h-px bg-zinc-100 flex-1" />
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest text-center min-w-[120px]">Acesso por E-mail</span>
                  <div className="h-px bg-zinc-100 flex-1" />
                </div>

                <form onSubmit={handleEmailAuth} className="space-y-3">
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                    <input
                      type="email"
                      placeholder="E-mail"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-100 py-4 pl-12 pr-4 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0091FF] transition-all text-sm"
                    />
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                    <input
                      type="password"
                      placeholder="Senha"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-100 py-4 pl-12 pr-4 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0091FF] transition-all text-sm"
                    />
                  </div>
                  <button 
                    type="submit"
                    className="w-full py-4 bg-zinc-900 text-white font-bold rounded-2xl transition-colors hover:bg-black"
                  >
                    {isRegistering ? 'Criar Conta' : 'Entrar'}
                  </button>
                  <button 
                    type="button"
                    onClick={() => setIsRegistering(!isRegistering)}
                    className="w-full text-zinc-400 font-medium text-[10px] hover:text-[#0091FF] transition-colors uppercase tracking-wider"
                  >
                    {isRegistering ? 'Já tenho uma conta' : 'Não tenho conta. Criar uma.'}
                  </button>
                </form>
              </>
            )}
          </motion.div>
        </div>
      )}

      {orderStatus === 'success' && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-[40px] p-10 text-center max-w-sm"
          >
            <div className="w-20 h-20 bg-green-50 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="w-10 h-10" />
            </div>
            <h2 className="text-2xl font-bold mb-4">Pedido Enviado!</h2>
            <p className="text-zinc-600 mb-8">
              Já recebemos seu pedido. Você será redirecionado para o WhatsApp para confirmar os detalhes finais.
            </p>
            <button 
              onClick={() => setOrderStatus('idle')}
              className="w-full py-4 bg-zinc-900 text-white rounded-2xl font-bold"
            >
              Fechar
            </button>
          </motion.div>
        </div>
      )}
    </main>
  );
}
