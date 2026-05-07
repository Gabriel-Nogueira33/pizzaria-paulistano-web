'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, Share2, ShoppingCart, 
  Plus, Minus, X, Home as HomeIcon,
  ClipboardList, User, Info, Clock, ExternalLink
} from 'lucide-react';
import Image from 'next/image';

import { useCart } from '../hooks/use-cart';

// Custom data reflecting the screenshots
const CATEGORIES = [
  { id: 'mais-pedidos', name: '🏆 Mais Pedidos', type: 'scroll' },
  { id: 'promo', name: '💥 Promoções', type: 'list' },
  { id: 'pizzas', name: '🍕 Pizzas Grandes', type: 'list' },
  { id: 'fogazzas-salgadas', name: '🥟 Fogazzas Salgadas', type: 'list' },
  { id: 'fogazzas-doces', name: '🍬 Fogazzas Doces', type: 'list' },
  { id: 'esfihas-salgadas', name: '🥙 Esfihas Salgadas', type: 'list' },
  { id: 'esfihas-doces', name: '🍭 Esfihas Doces', type: 'list' },
  { id: 'acai-sorvetes', name: '🍧 Açai e Sorvetes', type: 'list' },
  { id: 'bebidas', name: '🥤 Bebidas', type: 'list' }
];

const PRODUCTS = [
  // Mais Pedidos
  { id: 'mp1', name: 'Pizza Grande (Até 3 Sabores)', category: 'mais-pedidos', price: 3699, image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?q=80&w=400', description: '8 fatias generosas com massa artesanal', meta: 'A partir de' },
  { id: 'mp2', name: 'Coca-Cola 2L', category: 'mais-pedidos', price: 1500, image: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?q=80&w=400', description: 'Original 2 Litros bem gelada' },
  { id: 'mp3', name: 'Dolly Guaraná 2L', category: 'mais-pedidos', price: 900, image: 'https://images.unsplash.com/photo-1624552184280-9e9631bbeee9?q=80&w=400', description: 'O sabor brasileiro, garrafa 2L' },
  { id: 'mp4', name: 'Esfiha Calabresa c/ Cebola', category: 'mais-pedidos', price: 350, image: 'https://images.unsplash.com/photo-1541745537411-b8046dc6d66c?q=80&w=400', description: 'Calabresa moída com cebola picadinha' },
  { id: 'mp5', name: 'Fogazza Aeromoça', category: 'mais-pedidos', price: 3000, image: 'https://images.unsplash.com/photo-1526016017255-333e695d8719?q=80&w=400', description: 'Bacon, frango, mussarela e requeijão' },

  // Promoções
  { id: 'pr1', name: 'Combo Paulistano', category: 'promo', price: 4000, image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?q=80&w=400', description: 'Na compra de 2 pizzas grandes leve um Dolly 2L', promo: 'NA COMPRA DE 2 PIZZAS GRANDES LEVE UM DOLY 2 LITROS 💥 PROMO' },

  // Pizzas
  { id: 'pg1', name: 'Pizza Grande Salgada', category: 'pizzas', price: 3699, image: 'https://images.unsplash.com/photo-1574071318508-1cdbad80ad38?q=80&w=400', description: 'Até 3 sabores e 8 fatias', meta: 'A partir de' },
  { id: 'pg2', name: 'Pizza Grande Doce', category: 'pizzas', price: 4400, image: 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?q=80&w=400', description: 'Até 3 sabores e 8 fatias', meta: 'A partir de' },
  { id: 'pg3', name: 'Pizza Broto Salgada', category: 'pizzas', price: 3100, image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?q=80&w=400', description: 'Até 2 sabores e 4 fatias', meta: 'A partir de' },
  { id: 'pg4', name: 'Pizza Broto Doce', category: 'pizzas', price: 3600, image: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?q=80&w=400', description: 'Até 2 sabores e 4 fatias', meta: 'A partir de' },

  // Fogazzas Salgadas
  { id: 'fs1', name: 'Fogazza Aeromoça', category: 'fogazzas-salgadas', price: 3000, image: 'https://images.unsplash.com/photo-1526016017255-333e695d8719?q=80&w=400', description: 'Bacon, frango, mussarela e requeijão' },
  { id: 'fs2', name: 'Fogazza Americana', category: 'fogazzas-salgadas', price: 3000, image: 'https://images.unsplash.com/photo-1517433670267-08bbd4be890f?q=80&w=400', description: 'Bacon, ervilha, mussarela, ovos e presunto' },
  { id: 'fs3', name: 'Fogazza À Moda da Casa', category: 'fogazzas-salgadas', price: 3000, image: 'https://images.unsplash.com/photo-1541745537411-b8046dc6d66c?q=80&w=400', description: 'Bacon, calabresa, champignon, ovos e presunto' },
  { id: 'fs4', name: 'Fogazza Carne Seca', category: 'fogazzas-salgadas', price: 3000, image: 'https://images.unsplash.com/photo-1541745537411-b8046dc6d66c?q=80&w=400', description: 'Carne seca, cebola e mussarela' },
  { id: 'fs5', name: 'Fogazza Cinco Queijos', category: 'fogazzas-salgadas', price: 3000, image: 'https://images.unsplash.com/photo-1634422298391-e4f8c170db06?q=80&w=400', description: 'Mussarela, provolone, parmesão, gorgonzola e requeijão' },
  { id: 'fs6', name: 'Fogazza Baiana c/ Mussarela', category: 'fogazzas-salgadas', price: 3000, image: 'https://images.unsplash.com/photo-1541745537411-b8046dc6d66c?q=80&w=400', description: 'Calabresa moída, mussarela, ovos e pimenta' },

  // Fogazzas Doces
  { id: 'fd1', name: 'Fogazza Bis', category: 'fogazzas-doces', price: 3000, image: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?q=80&w=400', description: 'Chocolate ao leite coberto com Bis preto' },
  { id: 'fd2', name: 'Fogazza Brigadeiro', category: 'fogazzas-doces', price: 3000, image: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?q=80&w=400', description: 'Brigadeiro tradicional com granulado' },
  { id: 'fd3', name: 'Fogazza Choconana', category: 'fogazzas-doces', price: 3000, image: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?q=80&w=400', description: 'Chocolate com banana fatiada' },
  { id: 'fd4', name: 'Fogazza Kit Kat', category: 'fogazzas-doces', price: 3000, image: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?q=80&w=400', description: 'Chocolate ao leite e pedaços de Kit Kat' },
  { id: 'fd5', name: 'Fogazza Sensação', category: 'fogazzas-doces', price: 3000, image: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?q=80&w=400', description: 'Chocolate ao leite com morangos frescos' },

  // Esfihas Salgadas
  { id: 'es1', name: 'Esfiha Calabresa c/ Cebola', category: 'esfihas-salgadas', price: 350, image: 'https://images.unsplash.com/photo-1506354666786-959d6d497f1a?q=80&w=400', description: 'Calabresa moída with cebola' },
  { id: 'es2', name: 'Esfiha Carne c/ Catupiry', category: 'esfihas-salgadas', price: 440, image: 'https://images.unsplash.com/photo-1506354666786-959d6d497f1a?q=80&w=400', description: 'Carne temperada com requeijão Catupiry' },
  { id: 'es3', name: 'Esfiha Frango c/ Cheddar', category: 'esfihas-salgadas', price: 440, image: 'https://images.unsplash.com/photo-1506354666786-959d6d497f1a?q=80&w=400', description: 'Frango desfiado com queijo cheddar' },
  { id: 'es4', name: 'Esfiha Atum c/ Cebola', category: 'esfihas-salgadas', price: 430, image: 'https://images.unsplash.com/photo-1506354666786-959d6d497f1a?q=80&w=400', description: 'Atum selecionado with cebola fresca' },
  { id: 'es5', name: 'Esfiha Carne', category: 'esfihas-salgadas', price: 250, image: 'https://images.unsplash.com/photo-1506354666786-959d6d497f1a?q=80&w=400', description: 'Carne temperada tradicional' },

  // Esfihas Doces
  { id: 'ed1', name: 'Esfiha Romeu e Julieta', category: 'esfihas-doces', price: 500, image: 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?q=80&w=400', description: 'Queijo com goiabada' },
  { id: 'ed2', name: 'Esfiha Brigadeiro', category: 'esfihas-doces', price: 500, image: 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?q=80&w=400', description: 'Chocolate cremoso com granulado' },
  { id: 'ed3', name: 'Esfiha Kit Kat', category: 'esfihas-doces', price: 590, image: 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?q=80&w=400', description: 'Chocolate com pedaços de Kit Kat' },

  // Açai e Sorvetes
  { id: 'as1', name: 'Açai 500ml', category: 'acai-sorvetes', price: 2000, image: 'https://images.unsplash.com/photo-1590301157890-4810ed352733?q=80&w=400', description: 'Copo de 500ml de açai cremoso' },
  { id: 'as2', name: 'Barca de Açai', category: 'acai-sorvetes', price: 3500, image: 'https://images.unsplash.com/photo-1590301157890-4810ed352733?q=80&w=400', description: 'Barca completa com frutas e caldas' },
  { id: 'as3', name: 'Roleta de Açai', category: 'acai-sorvetes', price: 4500, image: 'https://images.unsplash.com/photo-1590301157890-4810ed352733?q=80&w=400', description: 'Roleta variada com diversos toppings' },
  { id: 'as4', name: 'Sorvete no Copo', category: 'acai-sorvetes', price: 1200, image: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?q=80&w=400', description: 'Diversos sabores artesanais' },

  // Bebidas
  { id: 'b1', name: 'Coca-Cola 350ml', category: 'bebidas', price: 600, image: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?q=80&w=400', description: 'Lata gelada' },
  { id: 'b2', name: 'Fanta Laranja 350ml', category: 'bebidas', price: 600, image: 'https://images.unsplash.com/photo-1624552184280-9e9631bbeee9?q=80&w=400', description: 'Lata gelada' },
  { id: 'b3', name: 'Dolly Guaraná 2L', category: 'bebidas', price: 900, image: 'https://images.unsplash.com/photo-1624552184280-9e9631bbeee9?q=80&w=400', description: 'Garrafa 2 litros' },
  { id: 'b4', name: 'Dolly Limão 2L', category: 'bebidas', price: 900, image: 'https://images.unsplash.com/photo-1624552184280-9e9631bbeee9?q=80&w=400', description: 'Garrafa 2 litros' },
  { id: 'b5', name: 'Guaraná Antarctica 2L', category: 'bebidas', price: 1300, image: 'https://images.unsplash.com/photo-1624552184280-9e9631bbeee9?q=80&w=400', description: 'Garrafa 2 litros' },
  { id: 'b6', name: 'Água Mineral 500ml', category: 'bebidas', price: 300, image: 'https://images.unsplash.com/photo-1523363345479-ca02175aeb90?q=80&w=400', description: 'Com ou sem gás' }
];

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const { items: cart, addItem, updateQuantity } = useCart();
  const [activeCategory, setActiveCategory] = useState(CATEGORIES[0].id);
  const [showCart, setShowCart] = useState(false);
  
  useEffect(() => {
    setMounted(true);
    const handleScroll = () => {
      const sections = CATEGORIES.map(c => document.getElementById(c.id));
      const scrollPos = window.scrollY + 150;
      
      for (let i = sections.length - 1; i >= 0; i--) {
        const section = sections[i];
        if (section && section.offsetTop <= scrollPos) {
          setActiveCategory(CATEGORIES[i].id);
          break;
        }
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToCategory = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      const offset = 120;
      const bodyRect = document.body.getBoundingClientRect().top;
      const elementRect = element.getBoundingClientRect().top;
      const elementPosition = elementRect - bodyRect;
      const offsetPosition = elementPosition - offset;

      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth'
      });
    }
  };

  const total = cart.reduce((acc, c) => acc + (c.price * c.quantity), 0);

  if (!mounted) return null;

  return (
    <main className="min-h-screen bg-[#FDFCFB] pb-32 selection:bg-red-500 selection:text-white font-sans text-[#2D1B14]">
      {/* Hero Section with Wood-fired Oven Background */}
      <section className="relative h-[70vh] flex items-center justify-center overflow-hidden">
        <Image 
          src="https://images.unsplash.com/photo-1595854341625-f33ee10dbf94?q=80&w=1200"
          alt="Forno de Pizza Profissional"
          fill
          className="object-cover scale-110 brightness-[0.8] saturate-[1.2]"
          priority
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/40 to-[#FDFCFB]" />
        
        <div className="relative z-10 text-center px-6">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center"
          >
            <div className="w-24 h-24 bg-white rounded-full p-2 shadow-2xl mb-6 flex items-center justify-center">
              <div className="relative w-full h-full rounded-full overflow-hidden">
                <Image src="https://images.unsplash.com/photo-1513104890138-7c749659a591?q=80&w=200" alt="Logo" fill className="object-cover" />
              </div>
            </div>
            <h1 className="text-4xl md:text-6xl font-black text-white tracking-tighter mb-2">PAULISTANO</h1>
            <p className="text-white/80 font-medium tracking-widest text-xs uppercase mb-8">Pizzaria & Gelateria Premium</p>
            
            <div className="flex items-center gap-6 text-white text-sm font-bold">
              <span className="flex items-center gap-2 bg-black/20 backdrop-blur-md px-4 py-2 rounded-full border border-white/10">
                <Clock size={16} className="text-amber-400" /> Aberto até 23:30
              </span>
              <span className="flex items-center gap-2 bg-black/20 backdrop-blur-md px-4 py-2 rounded-full border border-white/10">
                Entrega 40-55 min
              </span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Sticky Header with Categories */}
      <nav className="sticky top-0 z-40 bg-white/95 backdrop-blur-md shadow-[0_1px_3px_rgba(0,0,0,0.02)] border-b border-gray-100">
        <div className="max-w-4xl mx-auto flex overflow-x-auto no-scrollbar py-3 px-4 gap-3">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => scrollToCategory(cat.id)}
              className={`flex-shrink-0 px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-[0.15em] transition-all duration-300 border-2 ${
                activeCategory === cat.id 
                ? 'bg-[#ED1C24] text-white border-[#ED1C24] shadow-lg shadow-red-100 scale-105' 
                : 'text-gray-400 border-transparent hover:border-gray-100 hover:bg-gray-50'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-6 py-12">
        {/* Recently Ordered / Peça de novo */}
        <section className="mb-16">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-black tracking-tight text-[#2D1B14]">Peça de novo</h2>
            <div className="w-12 h-px bg-gray-200" />
          </div>
          <div className="flex overflow-x-auto no-scrollbar gap-4 pb-4">
            {PRODUCTS.slice(0, 3).map((product) => (
              <motion.div 
                key={`recent-${product.id}`}
                whileTap={{ scale: 0.98 }}
                onClick={() => addItem(product)}
                className="flex-shrink-0 w-[280px] bg-white border border-gray-100 rounded-2xl p-4 flex gap-4 shadow-sm cursor-pointer hover:shadow-md transition-shadow"
              >
                <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-gray-50 flex-shrink-0">
                  <Image src={product.image} alt={product.name} fill className="object-cover" referrerPolicy="no-referrer" />
                </div>
                <div className="flex flex-col justify-center">
                  <p className="text-[10px] font-black uppercase text-amber-600 mb-0.5">Último pedido</p>
                  <h3 className="text-xs font-black text-[#2D1B14] line-clamp-1">{product.name}</h3>
                  <button className="text-[11px] text-[#ED1C24] font-black mt-1">Repetir item</button>
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Special Offers / Featured */}
        <section id="mais-pedidos" className="mb-16 scroll-mt-32">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-black tracking-tight text-[#2D1B14]">Destaques da Casa</h2>
            <div className="w-12 h-0.5 bg-amber-400" />
          </div>
          <div className="flex overflow-x-auto no-scrollbar gap-6 pb-4">
            {PRODUCTS.filter(p => p.category === 'mais-pedidos').map((product) => (
              <motion.div 
                key={product.id}
                whileTap={{ scale: 0.98 }}
                onClick={() => addItem(product)}
                className="flex-shrink-0 w-[240px] bg-white rounded-[2rem] p-5 shadow-sm border border-gray-100 relative group cursor-pointer hover:shadow-xl transition-all"
              >
                <div className="relative aspect-square rounded-2xl overflow-hidden mb-4 shadow-inner">
                  <Image src={product.image} alt={product.name} fill className="object-cover group-hover:scale-110 transition-transform duration-700" referrerPolicy="no-referrer" />
                </div>
                <h3 className="text-sm font-black text-[#2D1B14] mb-1">{product.name}</h3>
                <p className="text-[11px] text-gray-400 font-medium line-clamp-1 mb-4">{product.description}</p>
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    {product.meta && <span className="text-[9px] font-black uppercase text-amber-500 tracking-widest">{product.meta}</span>}
                    <span className="text-lg font-black tracking-tighter">R$ {(product.price / 100).toFixed(2).replace('.', ',')}</span>
                  </div>
                  <div className="w-10 h-10 bg-[#ED1C24] rounded-full flex items-center justify-center text-white shadow-lg">
                    <Plus size={20} />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Regular Categories */}
        {CATEGORIES.filter(c => c.type === 'list').map((category) => (
          <section key={category.id} id={category.id} className="mb-16 scroll-mt-32">
            <div className="flex items-center gap-4 mb-8">
              <h2 className="text-2xl font-black tracking-tight text-[#2D1B14] shrink-0">{category.name}</h2>
              <div className="h-px bg-gray-100 w-full" />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {PRODUCTS.filter(p => p.category === category.id).map((product) => (
                <motion.div 
                  key={product.id}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => addItem(product)}
                  className="bg-white border border-gray-100 rounded-3xl p-6 flex flex-col cursor-pointer hover:shadow-md transition-all h-full"
                >
                  <div className="flex gap-4 mb-4">
                    <div className="flex-1">
                      <h3 className="text-base font-black text-[#2D1B14] mb-2">{product.name}</h3>
                      <p className="text-[12px] text-gray-400 font-medium leading-relaxed line-clamp-2">{product.description}</p>
                    </div>
                    <div className="relative w-24 h-24 rounded-2xl overflow-hidden bg-gray-50 flex-shrink-0 shadow-sm">
                      <Image src={product.image} alt={product.name} fill className="object-cover" referrerPolicy="no-referrer" />
                    </div>
                  </div>
                  
                  {product.promo && (
                    <div className="bg-amber-50 rounded-xl px-4 py-3 mb-4 border border-amber-100">
                      <p className="text-[10px] font-black text-amber-700 leading-tight flex items-center gap-2">
                        <span className="text-xs">🔥</span> {product.promo}
                      </p>
                    </div>
                  )}

                  <div className="mt-auto pt-4 flex items-center justify-between border-t border-gray-50">
                    <div className="flex flex-col">
                      {product.meta && <span className="text-[9px] font-black uppercase text-gray-400 tracking-widest">{product.meta}</span>}
                      <span className="text-lg font-black text-[#2D1B14] tracking-tighter">R$ {(product.price / 100).toFixed(2).replace('.', ',')}</span>
                    </div>
                    <div className="w-10 h-10 border-2 border-gray-100 rounded-full flex items-center justify-center text-[#2D1B14] group-hover:bg-[#2D1B14] group-hover:text-white transition-colors">
                      <Plus size={20} />
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </section>
        ))}

        {/* Store Info Footer */}
        <footer className="mt-20 pt-20 border-t border-gray-100 pb-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            <div>
              <h2 className="text-xl font-black text-[#2D1B14] mb-4 uppercase tracking-tighter">PAULISTANO</h2>
              <p className="text-sm text-gray-400 font-medium leading-relaxed mb-6 max-w-sm">
                Tradição paulista no coração da cidade. Pizzas artesanais, 
                fogazzas recheadas e o melhor açai da região. Desde 1995 
                servindo com amor.
              </p>
              <div className="flex gap-4">
                <div className="w-10 h-10 rounded-full border border-gray-100 flex items-center justify-center text-gray-400 hover:text-[#ED1C24] transition-colors cursor-pointer">
                  <Share2 size={18} />
                </div>
                <div className="w-10 h-10 rounded-full border border-gray-100 flex items-center justify-center text-gray-400 hover:text-[#ED1C24] transition-colors cursor-pointer">
                  <Info size={18} />
                </div>
              </div>
            </div>
            <div className="space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-[#2D1B14] shrink-0">
                  <HomeIcon size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#2D1B14] mb-1">Localização</h3>
                  <p className="text-xs text-gray-400 font-medium">Av. Paulista, 1000 - São Paulo, SP</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-[#2D1B14] shrink-0">
                  <Clock size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#2D1B14] mb-1">Horário de Funcionamento</h3>
                  <p className="text-xs text-gray-400 font-medium">Terça a Domingo: 18:00 - 23:30</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-[#2D1B14] shrink-0">
                  <ExternalLink size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#2D1B14] mb-1">Redes Sociais</h3>
                  <p className="text-xs text-gray-400 font-medium cursor-pointer hover:text-[#ED1C24]">@pizzariapaulistano</p>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-20 text-center">
            <p className="text-[10px] font-black uppercase text-gray-300 tracking-[0.3em]">Feito com ❤️ pela Paulistano</p>
          </div>
        </footer>
      </div>

      {/* Cart Button Bottom Overlay (Only if items in cart) */}
      <AnimatePresence>
        {cart.length > 0 && !showCart && (
          <motion.div 
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-24 left-6 right-6 z-40"
          >
            <button 
              onClick={() => setShowCart(true)}
              className="w-full bg-[#ED1C24] text-white p-4 rounded-2xl flex items-center justify-between shadow-2xl hover:bg-red-600 transition-all font-bold"
            >
              <div className="flex items-center gap-3">
                <div className="bg-white/20 px-3 py-1 rounded-lg text-xs">
                  {cart.reduce((a, b) => a + b.quantity, 0)}
                </div>
                <span>Ver carrinho</span>
              </div>
              <span>R$ {(total / 100).toFixed(2).replace('.', ',')}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fixed Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 px-8 py-4 flex items-center justify-between z-50 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        <button 
          onClick={() => scrollToCategory('mais-pedidos')}
          className="flex flex-col items-center gap-1 text-red-500"
        >
          <HomeIcon size={24} />
          <span className="text-[10px] font-bold">Início</span>
        </button>
        <button 
          onClick={() => window.open('https://api.whatsapp.com/send?phone=5511999999999', '_blank')}
          className="flex flex-col items-center gap-1 text-gray-400 hover:text-red-500 transition-colors"
        >
          <ClipboardList size={24} />
          <span className="text-[10px] font-bold">Pedidos</span>
        </button>
        <button 
          onClick={() => setShowCart(true)}
          className="flex flex-col items-center gap-1 text-gray-400 hover:text-red-500 transition-colors relative"
        >
          <ShoppingCart size={24} />
          <span className="text-[10px] font-bold">Carrinho</span>
          {cart.length > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[8px] font-black rounded-full flex items-center justify-center">
              {cart.reduce((a, b) => a + b.quantity, 0)}
            </span>
          )}
        </button>
      </nav>

      {/* Cart Sidebar Modal Drawer */}
      <AnimatePresence>
        {showCart && (
          <div className="fixed inset-0 z-[100] flex justify-end">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowCart(false)}
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative w-full max-w-lg bg-gray-50 h-full shadow-2xl flex flex-col"
            >
              <div className="p-6 bg-white border-b flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <button onClick={() => setShowCart(false)} className="p-2 hover:bg-gray-100 rounded-full">
                    <X size={20} />
                  </button>
                  <h2 className="text-lg font-bold text-gray-800">Seu Carrinho</h2>
                </div>
                <button className="text-blue-500 text-xs font-bold uppercase tracking-widest hover:underline">Limpar</button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {cart.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-gray-400">
                    <ShoppingCart size={60} strokeWidth={1} className="mb-4 opacity-20" />
                    <p className="text-sm font-bold">Seu carrinho está vazio</p>
                  </div>
                ) : (
                  cart.map((item) => (
                    <div key={item.id} className="bg-white p-4 rounded-xl border border-gray-100 flex gap-4">
                      <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-gray-50 flex-shrink-0">
                        <Image src={item.image} alt={item.name} fill className="object-cover" referrerPolicy="no-referrer" />
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-start mb-1">
                          <h4 className="text-sm font-bold text-gray-800">{item.name}</h4>
                          <span className="text-sm font-black">R$ {((item.price * item.quantity) / 100).toFixed(2).replace('.', ',')}</span>
                        </div>
                        <p className="text-[11px] text-gray-400 mb-3 line-clamp-1 font-medium">{item.description}</p>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4 bg-gray-50 rounded-lg px-2 border border-gray-100">
                            <button 
                              onClick={() => updateQuantity(item.id, -1)}
                              className="p-1 px-2 text-blue-500"
                            >
                              <Minus size={14} />
                            </button>
                            <span className="text-xs font-black w-4 text-center">{item.quantity}</span>
                            <button 
                              onClick={() => updateQuantity(item.id, 1)}
                              className="p-1 px-2 text-blue-500"
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                          <button className="text-red-500 text-[10px] font-bold uppercase tracking-widest hover:underline">Remover</button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="p-6 bg-white border-t space-y-4 shadow-[0_-10px_20px_rgba(0,0,0,0.02)]">
                <div className="flex justify-between items-center text-gray-400 text-sm">
                  <span>Subtotal</span>
                  <span>R$ {(total / 100).toFixed(2).replace('.', ',')}</span>
                </div>
                <div className="flex justify-between items-center text-gray-800 font-black text-xl">
                  <span>Total</span>
                  <span className="text-blue-500">R$ {(total / 100).toFixed(2).replace('.', ',')}</span>
                </div>
                <button 
                  disabled={cart.length === 0}
                  className="w-full bg-[#ED1C24] text-white py-5 rounded-2xl font-bold text-base hover:bg-red-600 transition-all disabled:opacity-30 disabled:bg-gray-200"
                >
                  Confirmar Pedido
                </button>
                <div className="flex items-center justify-center gap-2 text-[10px] text-gray-400 uppercase font-black tracking-widest">
                  <Clock size={12} /> Entrega em 40-50 min
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </main>
  );
}
