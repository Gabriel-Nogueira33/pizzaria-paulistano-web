'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search, Share2, ShoppingCart,
  Plus, Minus, X, Pencil, Home as HomeIcon,
  ClipboardList, Info, Clock, ExternalLink, Trash2,
  RefreshCw, MapPin, Ticket, ArrowRight, Navigation
} from 'lucide-react';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { collection, doc, getDocs, limit, onSnapshot, query, setDoc, where, type QuerySnapshot, type DocumentData } from 'firebase/firestore';

import {
  db,
  auth,
  DEFAULT_TENANT_ID,
  resolveTenantId,
  matchesTenant,
  getDeliverySettingsDocId,
  getHoursSettingsDocId,
  getCouponsSettingsDocId,
  getCategoriesSettingsDocId,
  getLoyaltySettingsDocId,
} from '../lib/firebase';
import {
  createDefaultStoreHours,
  parseStoreHoursConfig,
  evaluateStoreStatus,
  type StoreHoursConfig,
} from '../lib/store-hours';
import {
  parseCoupons,
  validateAndCalculateCoupon,
  type DiscountCoupon,
} from '../lib/coupons';
import {
  createDefaultCategories,
  parseCategories,
  formatCategoryTabLabel,
  resolveProductCategorySlug,
  type StoreCategory,
} from '../lib/categories';
import {
  readCachedCatalogDocs,
  writeCachedCatalogDocs,
  type CachedCatalogDoc,
} from '../lib/catalog-cache';
import { useCart } from '../hooks/use-cart';
import { PizzaModal, type FlavorOption, type PizzaProduct } from '../components/pizza-modal';
import { FogazzaFamilyModal } from '../components/fogazza-family-modal';
import { ProductCustomizationModal } from '../components/product-customization-modal';
import { type TrackedOrderSnapshot } from '../components/order-tracking-modal';
import LoyaltyCashbackBox from '../components/loyalty-cashback-box';
import { CatalogSectionSkeleton } from '../components/ui/skeleton';

const CheckoutPaymentModal = dynamic(() => import('../components/checkout-payment-modal'));
const OrderTrackingModal = dynamic(() => import('../components/order-tracking-modal'));
import {
  readLocalLoyaltyWallets,
  writeLocalLoyaltyWallets,
  calculateCashbackEarned,
  calculatePointsEarned,
  type CustomerLoyaltyWallet,
} from '../lib/loyalty';
import { type CheckoutPaymentMethod, type PixPaymentStatus } from '../lib/pix';
import {
  calculateGeoShippingQuote,
  type GeoShippingQuote,
} from '../lib/maps';
import { submitOrder } from '../lib/order-submit';
import {
  parseNeighborhoodFees,
  type NeighborhoodFee,
} from '../components/admin/delivery-management';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface StoreProduct {
  id: string;
  tenantId: string;
  name: string;
  /** Slug used by the storefront (derived from Firestore category via CATEGORY_MAP) */
  category: string;
  /** Raw category string stored in Firestore, preserved for pizza sub-type detection */
  originalCategory: string;
  price: number;
  image: string;
  description: string;
  available: boolean;
  meta?: string;
  promo?: string;
}

// ---------------------------------------------------------------------------
// Category mapping – Firestore category value → storefront slug
// ---------------------------------------------------------------------------

const CATEGORY_MAP: Record<string, string> = {
  'Açai':                     'acai-sorvetes',
  'Bebidas':                  'bebidas',
  'Esfihas Doces':            'esfihas-doces',
  'Esfihas Salgadas':         'esfihas-salgadas',
  'Fogazzas':                 'fogazzas-salgadas',
  'Fogazzas Doces':           'fogazzas-doces',
  'Mais Pedidos':             'mais-pedidos',
  'Pizza Broto Doce':         'pizzas',
  'Pizza Broto Salgada':      'pizzas',
  'Pizzas Grandes':           'pizzas',
  'Pizzas Grandes Doces':     'pizzas',
  'Pizzas Grandes Salgadas':  'pizzas',
  'Promo':                    'promo',
  'promo':                    'promo',
};

// Firestore categories that contain pizza products requiring PizzaModal
const PIZZA_ORIGINAL_CATEGORIES = new Set([
  'Pizza Broto Doce',
  'Pizza Broto Salgada',
  'Pizzas Grandes',
  'Pizzas Grandes Doces',
  'Pizzas Grandes Salgadas',
]);

// Product IDs that require ProductCustomizationModal (Barca, Roleta, Sorvete, Açaí)
// When loading from Firestore these are detected by name pattern instead of hard-coded ids.
const CUSTOM_MODAL_NAME_PATTERNS = [
  /barca/i,
  /roleta/i,
  /sorvete\s+no\s+copo/i,
  /açaí/i,
  /acai/i,
];

// ---------------------------------------------------------------------------
// Category display metadata
// ---------------------------------------------------------------------------

const CATEGORIES = [
  { id: 'mais-pedidos',    name: '🏆 Destaques',         type: 'scroll' },
  { id: 'promo',           name: '💥 Promoções',          type: 'list' },
  { id: 'pizzas',          name: '🍕 Pizzas',             type: 'list' },
  { id: 'fogazzas-salgadas', name: '🥟 Fogazzas Salgadas', type: 'list' },
  { id: 'fogazzas-doces',  name: '🍬 Fogazzas Doces',     type: 'list' },
  { id: 'esfihas-salgadas', name: '🥙 Esfihas Salgadas',  type: 'list' },
  { id: 'esfihas-doces',   name: '🍭 Esfihas Doces',      type: 'list' },
  { id: 'acai-sorvetes',   name: '🍧 Açaí e Sorvetes',    type: 'list' },
  { id: 'bebidas',         name: '🥤 Bebidas',             type: 'list' },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const getWhatsAppPhone = () => {
  const configuredPhone = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim() ?? '';
  const normalizedPhone = configuredPhone.replace(/[()\s-]/g, '');
  if (!/^\+?[1-9]\d{9,14}$/.test(normalizedPhone)) return null;
  return normalizedPhone.replace(/^\+/, '');
};

const formatCurrency = (amountInCents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(amountInCents / 100);

/** Normalize a string: lowercase + remove diacritics for accent-insensitive search */
const normalizeText = (str: string) =>
  str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Returns true if the product should open PizzaModal */
const isCustomizablePizza = (product: StoreProduct) =>
  PIZZA_ORIGINAL_CATEGORIES.has(product.originalCategory);

/** Returns true if the product should open ProductCustomizationModal */
const hasRequiredCustomizations = (product: StoreProduct) =>
  CUSTOM_MODAL_NAME_PATTERNS.some((re) => re.test(product.name));

/** Returns "A partir de" label for products whose price depends on customization */
const shouldShowMetaLabel = (product: StoreProduct) =>
  isCustomizablePizza(product) || hasRequiredCustomizations(product);

/** Deriva as opções de sabor do modal a partir dos produtos reais do catálogo. */
function buildPizzaFlavorOptions(product: StoreProduct, allProducts: StoreProduct[]): FlavorOption[] {
  const categoryKey = normalizeText(product.originalCategory);
  return allProducts
    .filter((p) => p.available && normalizeText(p.originalCategory) === categoryKey)
    .map((p) => ({
      id: p.id,
      name: p.name.replace(/^Pizza +(Grande|Broto) +(Doce +)?[—-] */i, '').trim() || p.name,
      ingredients: p.description,
      priceGrande: p.price,
      priceBroto: p.price,
      type: (normalizeText(p.originalCategory).includes('doce') ? 'doce' : 'salgada') as 'doce' | 'salgada',
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

// ---------------------------------------------------------------------------
// Normalization & Image Resolution Helpers
// ---------------------------------------------------------------------------

const PIZZA_GROUP_LABELS: Record<string, string> = {
  'Pizzas Grandes Salgadas': 'Pizza Grande Salgada',
  'Pizzas Grandes Doces': 'Pizza Grande Doce',
  'Pizzas Grandes': 'Pizza Grande',
  'Pizza Broto Salgada': 'Pizza Broto Salgada',
  'Pizza Broto Doce': 'Pizza Broto Doce',
};

const PIZZA_GROUP_ORDER = [
  'Pizzas Grandes Salgadas',
  'Pizzas Grandes Doces',
  'Pizzas Grandes',
  'Pizza Broto Salgada',
  'Pizza Broto Doce',
];

function isPizzaFlavorProduct(product: StoreProduct): boolean {
  return (
    PIZZA_ORIGINAL_CATEGORIES.has(product.originalCategory) ||
    /^Pizza +(Grande|Broto) /i.test(product.name)
  );
}

function buildPizzaGroupCards(allProducts: StoreProduct[]): StoreProduct[] {
  const groups: StoreProduct[] = [];
  for (const originalCategory of PIZZA_GROUP_ORDER) {
    const flavors = allProducts.filter(
      (product) => product.originalCategory === originalCategory && product.available,
    );
    if (flavors.length === 0) continue;
    const minPrice = Math.min(...flavors.map((product) => product.price));
    const label = PIZZA_GROUP_LABELS[originalCategory] ?? originalCategory;
    const isBroto = normalizeText(originalCategory).includes('broto');
    groups.push({
      id: 'pizza-group:' + originalCategory,
      tenantId: flavors[0].tenantId,
      name: label,
      category: 'pizzas',
      originalCategory,
      price: minPrice,
      image: resolveDefaultProductImage(label, 'pizzas'),
      description: isBroto ? 'Escolha até 2 sabores' : 'Escolha até 3 sabores',
      available: true,
      meta: 'A partir de',
    });
  }
  return groups;
}

type FogazzaFamilyId = 'queijo' | 'frango' | 'carne' | 'peixe' | 'vegetais' | 'especiais';

// Famílias de fogazzas salgadas. O nome do produto começa pela base.
// Peito de Peru fica em Frango por ser ave.
const FOGAZZA_FAMILY_LABELS: Record<FogazzaFamilyId, string> = {
  queijo: 'Fogazzas de Queijo',
  frango: 'Fogazzas de Frango',
  carne: 'Fogazzas de Carne',
  peixe: 'Fogazzas de Peixe',
  vegetais: 'Fogazzas de Vegetais',
  especiais: 'Fogazzas Especiais',
};

const FOGAZZA_FAMILY_ORDER: FogazzaFamilyId[] = ['queijo', 'frango', 'carne', 'peixe', 'vegetais', 'especiais'];

const FOGAZZA_FAMILY_PREFIXES: Array<{ family: FogazzaFamilyId; prefixes: string[] }> = [
  { family: 'queijo', prefixes: ['4 queijos', 'quatro queijos', 'mussarela', 'marguerita', 'margherita', 'bauru', 'queijo'] },
  { family: 'frango', prefixes: ['frango', 'peito de peru', 'peru'] },
  { family: 'carne', prefixes: ['calabresa', 'carne seca', 'carne moida', 'costela', 'lombo', 'toscana', 'bacon', 'carne'] },
  { family: 'peixe', prefixes: ['camarao', 'atum'] },
  { family: 'vegetais', prefixes: ['escarola', 'brocolis', 'milho', 'palmito', 'batata'] },
  { family: 'especiais', prefixes: ['portuguesa', 'baiana', 'americana', 'hot dog', 'fogazza pizza', 'pizza', 'do chef', 'chef', 'caipira'] },
];

function getFogazzaFamily(productName: string): FogazzaFamilyId {
  const base = normalizeText(productName).replace(/^fogazzas? (de |do |da |dos |das )?/, '');
  for (const { family, prefixes } of FOGAZZA_FAMILY_PREFIXES) {
    if (prefixes.some((prefix) => base === prefix || base.startsWith(prefix + ' '))) return family;
  }
  return 'especiais';
}

function isFogazzaSalgadaProduct(product: StoreProduct): boolean {
  return product.category === 'fogazzas-salgadas';
}

function getFogazzaFamilyFlavors(allProducts: StoreProduct[], familyCardId: string): StoreProduct[] {
  const familyId = familyCardId.replace('fogazza-family:', '') as FogazzaFamilyId;
  return allProducts
    .filter((product) => isFogazzaSalgadaProduct(product) && product.available && getFogazzaFamily(product.name) === familyId)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

function buildFogazzaFamilyCards(allProducts: StoreProduct[]): StoreProduct[] {
  return FOGAZZA_FAMILY_ORDER.map((familyId) => {
    const flavors = getFogazzaFamilyFlavors(allProducts, 'fogazza-family:' + familyId);
    if (!flavors.length) return null;
    const label = FOGAZZA_FAMILY_LABELS[familyId];
    return {
      id: 'fogazza-family:' + familyId,
      tenantId: flavors[0].tenantId,
      name: label,
      category: 'fogazzas-salgadas',
      originalCategory: 'Fogazzas',
      price: Math.min(...flavors.map((flavor) => flavor.price)),
      image: resolveDefaultProductImage(label, 'fogazzas-salgadas'),
      description: 'Escolha 1 sabor • ' + flavors.length + ' ' + (flavors.length === 1 ? 'opção' : 'opções'),
      available: true,
    };
  }).filter((card): card is StoreProduct => card !== null);
}

function normalizeCatalogText(raw: string): string {
  return raw
    .trim()
    .replace(/\bAçai\b/g, 'Açaí')
    .replace(/\baçai\b/g, 'açaí')
    .replace(/\bACAI\b/g, 'AÇAÍ')
    .replace(/\bAntárctica\b/gi, 'Antarctica')
    .replace(/^Barca\s+Açaí$/i, 'Barca de Açaí')
    .replace(/^Roleta\s+de\s+Açaí$/i, 'Roleta de Açaí')
    .replace(/^Coca\s+2\s*L$/i, 'Coca-Cola 2L')
    .replace(/^Coca\s+350\s*ml$/i, 'Coca-Cola 350ml')
    .replace(/^Fanta\s+2\s*L$/i, 'Fanta 2L');
}

function normalizeCatalogPrice(name: string, rawPrice: number): number {
  const norm = normalizeText(name);
  // Roleta de Açaí starts at Médio (R$ 35,00 = 3500) in ProductCustomizationModal
  if (norm.includes('roleta') && rawPrice === 4500) {
    return 3500;
  }
  // Esfiha Carne legacy seed 250 -> align with entry savory esfiha tier (R$ 3,50 = 350)
  if (norm === 'esfiha carne' && rawPrice === 250) {
    return 350;
  }
  return rawPrice;
}

function resolveDefaultProductImage(name: string, categorySlug: string): string {
  const norm = normalizeText(name);

  // Bebidas
  if (norm.includes('coca')) {
    return 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?q=80&w=400';
  }
  if (norm.includes('dolly') || norm.includes('guarana') || norm.includes('fanta')) {
    return 'https://images.unsplash.com/photo-1624552184280-9e9631bbeee9?q=80&w=400';
  }
  if (norm.includes('agua')) {
    return 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?q=80&w=400';
  }
  if (norm.includes('suco') || categorySlug === 'bebidas') {
    return 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?q=80&w=400';
  }

  // Açaí e Sorvetes
  if (norm.includes('barca') || norm.includes('roleta')) {
    return 'https://images.unsplash.com/photo-1627308594190-a057cd4bfac8?q=80&w=400';
  }
  if (categorySlug === 'acai-sorvetes' || norm.includes('acai')) {
    return 'https://images.unsplash.com/photo-1627308594190-a057cd4bfac8?q=80&w=400';
  }

  // Pizzas Doces / Fogazzas Doces / Esfihas Doces
  if (
    categorySlug === 'fogazzas-doces' ||
    categorySlug === 'esfihas-doces' ||
    norm.includes('doce') ||
    norm.includes('brigadeiro') ||
    norm.includes('kit kat') ||
    norm.includes('sensacao') ||
    norm.includes('romeu') ||
    norm.includes('prestigio') ||
    norm.includes('bis') ||
    norm.includes('sonho de valsa')
  ) {
    return 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?q=80&w=400';
  }

  // Fogazzas Salgadas (variedade visual por recheio)
  if (categorySlug === 'fogazzas-salgadas' || norm.includes('fogazza')) {
    if (norm.includes('queijo') || norm.includes('alho') || norm.includes('frango')) {
      return 'https://images.unsplash.com/photo-1769254870299-338bfd99aabd?q=80&w=400';
    }
    return 'https://images.unsplash.com/photo-1769254870299-338bfd99aabd?q=80&w=400';
  }

  // Esfihas Salgadas (variedade visual por recheio)
  if (categorySlug === 'esfihas-salgadas' || norm.includes('esfiha')) {
    if (norm.includes('queijo') || norm.includes('mussarela') || norm.includes('catupiry') || norm.includes('cheddar')) {
      return 'https://images.unsplash.com/photo-1748955309347-a54c340e38b6?q=80&w=400';
    }
    return 'https://images.unsplash.com/photo-1748955309347-a54c340e38b6?q=80&w=400';
  }

  // Pizzas Salgadas (Grande vs Broto)
  if (norm.includes('broto')) {
    return 'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?q=80&w=400';
  }

  return 'https://images.unsplash.com/photo-1513104890138-7c749659a591?q=80&w=400';
}

// ---------------------------------------------------------------------------
// Firestore loader with deduplication & normalization
// ---------------------------------------------------------------------------

function parseCatalogSnapshot(
  snapshot: QuerySnapshot<DocumentData>,
  activeTenantId: string = DEFAULT_TENANT_ID,
  configuredCategories: StoreCategory[] = createDefaultCategories(activeTenantId)
): StoreProduct[] {
  const result: StoreProduct[] = [];
  const seenByCategoryAndName = new Map<string, number>();

  for (const docSnap of snapshot.docs) {
    const data = docSnap.data();

    // Multi-tenant isolation filter (with backward compatibility for default tenant 'paulistano')
    if (!matchesTenant(data.tenantId, activeTenantId)) {
      continue;
    }

    // Strict field validation – zero `any` guess work
    if (
      typeof data.name !== 'string' ||
      typeof data.category !== 'string' ||
      typeof data.price !== 'number' ||
      !Number.isFinite(data.price)
    ) {
      console.warn('[catalog] Documento ignorado por campos obrigatórios ausentes:', docSnap.id);
      continue;
    }

    const slug = resolveProductCategorySlug(data.category, configuredCategories);
    if (!slug) {
      console.warn('[catalog] Categoria desconhecida ignorada:', data.category, '— produto:', data.name);
      continue;
    }

    const normalizedName = normalizeCatalogText(data.name);
    const normalizedDescription =
      typeof data.description === 'string' ? normalizeCatalogText(data.description) : '';
    const normalizedPrice = normalizeCatalogPrice(normalizedName, data.price);
    const isAvailable = data.available !== false && data.inStock !== false;

    const rawImage =
      typeof data.image === 'string' && data.image.trim()
        ? data.image.trim()
        : typeof data.imageUrl === 'string' && data.imageUrl.trim()
        ? data.imageUrl.trim()
        : typeof data.image_url === 'string' && data.image_url.trim()
        ? data.image_url.trim()
        : typeof data.photo === 'string' && data.photo.trim()
        ? data.photo.trim()
        : '';

    const hasCustomImage = rawImage.startsWith('http') || rawImage.startsWith('/');
    const resolvedImage = hasCustomImage
      ? rawImage
      : resolveDefaultProductImage(normalizedName, slug);

    // Deduplicate identical products within the same category slug
    const dedupeKey = `${slug}::${normalizeText(normalizedName)}`;
    const existingIdx = seenByCategoryAndName.get(dedupeKey);
    if (existingIdx !== undefined) {
      const existing = result[existingIdx];
      if (hasCustomImage) {
        existing.image = resolvedImage;
      }
      if (!existing.description && normalizedDescription) {
        existing.description = normalizedDescription;
      }
      if (!existing.meta && typeof data.meta === 'string') {
        existing.meta = data.meta;
      }
      if (!existing.promo && typeof data.promo === 'string') {
        existing.promo = data.promo;
      }
      continue;
    }

    seenByCategoryAndName.set(dedupeKey, result.length);

    result.push({
      id: docSnap.id,
      tenantId: typeof data.tenantId === 'string' && data.tenantId.trim() ? data.tenantId : activeTenantId,
      name: normalizedName,
      category: slug,
      originalCategory: data.category as string,
      price: normalizedPrice,
      image: resolvedImage,
      description: normalizedDescription,
      available: isAvailable,
      meta: typeof data.meta === 'string' ? data.meta : undefined,
      promo: typeof data.promo === 'string' ? data.promo : undefined,
    });
  }

  return result;
}

async function loadCatalog(
  activeTenantId: string = DEFAULT_TENANT_ID,
  configuredCategories: StoreCategory[] = createDefaultCategories(activeTenantId)
): Promise<StoreProduct[]> {
  const snapshot = await getDocs(query(collection(db, 'products'), where('tenantId', '==', activeTenantId), limit(500)));
  return parseCatalogSnapshot(snapshot, activeTenantId, configuredCategories);
}

// ---------------------------------------------------------------------------
// Product card image with multi-stage fallback (Next Image -> Direct -> Local SVG)
// ---------------------------------------------------------------------------

const LOCAL_FALLBACK_IMAGE = '/icon-512.svg';
const BLUR_DATA_URL =
  'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiBmaWxsPSIjZjNmNGY2Ii8+PC9zdmc+';

function ProductCardImage({
  src,
  alt,
  className = '',
  priority = false,
  sizes = '(max-width: 768px) 128px, 160px',
}: {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  const initialSrc = src && src.trim() ? src.trim() : LOCAL_FALLBACK_IMAGE;
  const [imgSrc, setImgSrc] = useState(initialSrc);

  useEffect(() => {
    setImgSrc(src && src.trim() ? src.trim() : LOCAL_FALLBACK_IMAGE);
  }, [src]);

  return (
    <Image
      src={imgSrc}
      alt={alt}
      fill
      priority={priority}
      loading={priority ? undefined : 'lazy'}
      sizes={sizes}
      unoptimized
      placeholder="blur"
      blurDataURL={BLUR_DATA_URL}
      className={`object-cover ${className}`}
      referrerPolicy="no-referrer"
      onError={() => {
        if (imgSrc !== LOCAL_FALLBACK_IMAGE) {
          setImgSrc(LOCAL_FALLBACK_IMAGE);
        }
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const { items: cart, addItem, removeFromCart, updateQuantity, clearCart } = useCart();
  const [activeCategory, setActiveCategory] = useState(CATEGORIES[0].id);
  const [showCart, setShowCart] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPizza, setSelectedPizza] = useState<PizzaProduct | null>(null);
  const [selectedFogazzaFamily, setSelectedFogazzaFamily] = useState<StoreProduct | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(null);
  const [editingCartItemId, setEditingCartItemId] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState('');
  const [isOpeningWhatsApp, setIsOpeningWhatsApp] = useState(false);
  const openingWhatsAppRef = useRef(false);

  // Firestore catalog state
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [catalogStatus, setCatalogStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const [storeCategories, setStoreCategories] = useState<StoreCategory[]>(() =>
    createDefaultCategories(DEFAULT_TENANT_ID)
  );

  // Delivery neighborhood fees state
  const [neighborhoodFees, setNeighborhoodFees] = useState<NeighborhoodFee[]>([]);
  const [selectedNeighborhoodId, setSelectedNeighborhoodId] = useState<string>('pickup');

  // Store operating hours state
  const [storeHoursConfig, setStoreHoursConfig] = useState<StoreHoursConfig>(() =>
    createDefaultStoreHours(DEFAULT_TENANT_ID)
  );
  const [currentClock, setCurrentClock] = useState<Date>(() => new Date());

  // Discount coupons state
  const [coupons, setCoupons] = useState<DiscountCoupon[]>([]);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [couponError, setCouponError] = useState('');

  // Payment method & automated Pix state
  const [paymentMethod, setPaymentMethod] = useState<CheckoutPaymentMethod>('pix');
  const [pixPaymentStatus, setPixPaymentStatus] = useState<PixPaymentStatus>('awaiting');
  const [cashChangeFor, setCashChangeFor] = useState('');

  // Real-time order tracking state
  const [trackedOrder, setTrackedOrder] = useState<TrackedOrderSnapshot | null>(null);
  const [showTrackingModal, setShowTrackingModal] = useState(false);

  // Loyalty / Cashback state
  const [loyaltyWallets, setLoyaltyWallets] = useState<Record<string, CustomerLoyaltyWallet>>({});
  const [customerIdentifier, setCustomerIdentifier] = useState('');
  const [activeCustomerKey, setActiveCustomerKey] = useState('');
  const [isRedeemingCashback, setIsRedeemingCashback] = useState(false);

  // Geolocation shipping calculator state
  const [shippingAddressInput, setShippingAddressInput] = useState('');
  const [geoShippingQuote, setGeoShippingQuote] = useState<GeoShippingQuote | null>(null);
  const [isCalculatingShipping, setIsCalculatingShipping] = useState(false);
  const [shippingError, setShippingError] = useState('');

  // Ref to the sticky nav for height offset calculation
  const navRef = useRef<HTMLElement>(null);
  // Ref to the category tab strip for auto-centering active tab
  const tabStripRef = useRef<HTMLDivElement>(null);
  // Lock to prevent ScrollSpy from overriding activeCategory during smooth click scroll
  const isProgrammaticScrollRef = useRef(false);
  const programmaticScrollTimerRef = useRef<number | null>(null);

  // Computed values declared upfront before any callbacks or effects
  const normalizedQuery = useMemo(() => normalizeText(searchQuery), [searchQuery]);

  const fogazzaFamilyCards = useMemo(() => buildFogazzaFamilyCards(products), [products]);

  const filteredProducts = useMemo(
    () =>
      normalizedQuery
        ? [...products.filter(
            (p) =>
              !isPizzaFlavorProduct(p) && !isFogazzaSalgadaProduct(p) && (normalizeText(p.name).includes(normalizedQuery) ||
              normalizeText(p.description).includes(normalizedQuery))
          ),
          ...fogazzaFamilyCards.filter(
            (familyCard) =>
              normalizeText(familyCard.name).includes(normalizedQuery) ||
              getFogazzaFamilyFlavors(products, familyCard.id).some(
                (flavor) =>
                  normalizeText(flavor.name).includes(normalizedQuery) ||
                  normalizeText(flavor.description).includes(normalizedQuery)
              )
          ),
        ]
        : products,
    [products, normalizedQuery, fogazzaFamilyCards]
  );

  // Categories that are active in admin settings, sorted by merchant-configured order
  const visibleStoreCategories = useMemo(
    () => storeCategories.filter((c) => c.active),
    [storeCategories]
  );

  // Categories that actually have at least one product (hides promo when empty)
  const activeCategoryIds = useMemo(() => new Set(products.map((p) => p.category)), [products]);

  const total = useMemo(() => cart.reduce((acc, c) => acc + c.price * c.quantity, 0), [cart]);

  // Cards agrupados de pizza (um por categoria) e produtos sem os sabores de pizza.
  const pizzaGroupCards = useMemo(() => buildPizzaGroupCards(products), [products]);
  const nonPizzaProducts = useMemo(
    () => products.filter((product) => !isPizzaFlavorProduct(product) && !isFogazzaSalgadaProduct(product)),
    [products],
  );
  const getSectionProducts = (categoryId: string): StoreProduct[] =>
    categoryId === 'pizzas'
      ? pizzaGroupCards
      : categoryId === 'fogazzas-salgadas'
      ? fogazzaFamilyCards
      : nonPizzaProducts.filter((product) => product.category === categoryId);
  const selectedPizzaCatalogProduct = useMemo(
    () => (selectedPizza ? (selectedPizza.id.startsWith('pizza-group:') ? pizzaGroupCards.find((card) => card.id === selectedPizza.id) ?? null : products.find((p) => p.id === selectedPizza.id) ?? null) : null),
    [selectedPizza, products, pizzaGroupCards]
  );
  const pizzaFlavorOptions = useMemo(
    () =>
      selectedPizzaCatalogProduct
        ? buildPizzaFlavorOptions(selectedPizzaCatalogProduct, products)
        : [],
    [selectedPizzaCatalogProduct, products]
  );
  const pizzaIsBroto = selectedPizzaCatalogProduct
    ? normalizeText(selectedPizzaCatalogProduct.originalCategory).includes('broto')
    : undefined;
  const pizzaIsDoce = selectedPizzaCatalogProduct
    ? normalizeText(selectedPizzaCatalogProduct.originalCategory).includes('doce')
    : undefined;

  const selectedNeighborhood = useMemo(
    () => neighborhoodFees.find((n) => n.id === selectedNeighborhoodId) ?? null,
    [neighborhoodFees, selectedNeighborhoodId]
  );

  const deliveryFee = useMemo(
    () =>
      geoShippingQuote
        ? geoShippingQuote.feeCents
        : selectedNeighborhood
        ? selectedNeighborhood.fee
        : 0,
    [geoShippingQuote, selectedNeighborhood]
  );

  const appliedCouponResult = useMemo(
    () =>
      appliedCouponCode
        ? validateAndCalculateCoupon(appliedCouponCode, coupons, total, currentClock)
        : null,
    [appliedCouponCode, coupons, total, currentClock]
  );

  const discountAmount = useMemo(
    () => (appliedCouponResult && appliedCouponResult.valid ? appliedCouponResult.discountAmount : 0),
    [appliedCouponResult]
  );

  const subtotalAfterCoupon = useMemo(
    () => Math.max(0, total - discountAmount),
    [total, discountAmount]
  );

  const activeLoyaltyWallet = useMemo(
    () => (activeCustomerKey ? loyaltyWallets[activeCustomerKey] ?? null : null),
    [loyaltyWallets, activeCustomerKey]
  );

  const redeemableCashbackCents = useMemo(
    () =>
      activeLoyaltyWallet
        ? Math.min(activeLoyaltyWallet.balanceCents, subtotalAfterCoupon)
        : 0,
    [activeLoyaltyWallet, subtotalAfterCoupon]
  );

  const cashbackDiscountAmount = useMemo(
    () => (isRedeemingCashback ? redeemableCashbackCents : 0),
    [isRedeemingCashback, redeemableCashbackCents]
  );

  const eligibleCashbackBase = useMemo(
    () => Math.max(0, subtotalAfterCoupon - cashbackDiscountAmount),
    [subtotalAfterCoupon, cashbackDiscountAmount]
  );

  const cashbackEarnedCents = useMemo(
    () => calculateCashbackEarned(eligibleCashbackBase),
    [eligibleCashbackBase]
  );

  const finalTotal = useMemo(
    () => Math.max(0, subtotalAfterCoupon - cashbackDiscountAmount + deliveryFee),
    [subtotalAfterCoupon, cashbackDiscountAmount, deliveryFee]
  );

  const storeStatus = useMemo(
    () => evaluateStoreStatus(storeHoursConfig, currentClock),
    [storeHoursConfig, currentClock]
  );

  const fetchCatalog = useCallback(async () => {
    setCatalogStatus('loading');
    try {
      const activeTenant = resolveTenantId();
      const loaded = await loadCatalog(activeTenant, storeCategories);
      setProducts(loaded);
      setCatalogStatus('ready');
    } catch (err) {
      console.error('[catalog] Erro ao carregar:', err);
      setCatalogStatus('error');
    }
  }, [storeCategories]);

  // Auto-center the active category tab in the horizontal strip using bounding client rects
  const centerActiveTab = useCallback((categoryId: string) => {
    const strip = tabStripRef.current;
    if (!strip) return;
    const btn = strip.querySelector<HTMLButtonElement>(`[data-category="${categoryId}"]`);
    if (!btn) return;
    const stripRect = strip.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const offsetWithinStrip = btnRect.left - stripRect.left + strip.scrollLeft;
    const targetLeft = offsetWithinStrip - (stripRect.width - btnRect.width) / 2;
    strip.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
  }, []);

  useEffect(() => {
    setMounted(true);
    try {
      const savedTracking = window.localStorage.getItem('paulistano_tracked_order_v1');
      if (savedTracking) {
        const parsed = JSON.parse(savedTracking) as TrackedOrderSnapshot;
        if (parsed && typeof parsed.orderId === 'string' && parsed.orderId.trim()) {
          setTrackedOrder(parsed);
        }
      }
    } catch {
      // Ignore storage parse error
    }
  }, []);

  // ScrollSpy – synchronizes active tab on manual scroll while respecting click lock
  useEffect(() => {
    if (!mounted || catalogStatus !== 'ready' || searchQuery.trim() !== '') return;

    const getNavHeight = () => navRef.current?.offsetHeight ?? 116;

    const updateActiveFromScroll = () => {
      if (isProgrammaticScrollRef.current) return;

      const visibleCategories = visibleStoreCategories.filter((cat) => activeCategoryIds.has(cat.id));
      if (visibleCategories.length === 0) return;

      if (window.scrollY < 160) {
        const firstId = visibleCategories[0].id;
        setActiveCategory((prev) => {
          if (prev !== firstId) {
            tabStripRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
            return firstId;
          }
          return prev;
        });
        return;
      }

      const threshold = getNavHeight() + 24;
      let currentId = visibleCategories[0].id;

      for (const cat of visibleCategories) {
        const section = document.getElementById(cat.id);
        if (!section) continue;
        const rect = section.getBoundingClientRect();
        if (rect.top <= threshold) {
          currentId = cat.id;
        } else {
          break;
        }
      }

      setActiveCategory((prev) => {
        if (prev !== currentId) {
          centerActiveTab(currentId);
          return currentId;
        }
        return prev;
      });
    };

    const observers: IntersectionObserver[] = [];

    visibleStoreCategories.forEach((cat) => {
      const section = document.getElementById(cat.id);
      if (!section) return;

      const observer = new IntersectionObserver(
        () => {
          updateActiveFromScroll();
        },
        {
          rootMargin: `-${getNavHeight() + 8}px 0px -55% 0px`,
          threshold: [0, 0.1],
        }
      );
      observer.observe(section);
      observers.push(observer);
    });

    window.addEventListener('scroll', updateActiveFromScroll, { passive: true });

    return () => {
      observers.forEach((obs) => obs.disconnect());
      window.removeEventListener('scroll', updateActiveFromScroll);
    };
  }, [mounted, catalogStatus, visibleStoreCategories, activeCategoryIds, searchQuery, centerActiveTab]);

  useEffect(() => {
    return () => {
      if (programmaticScrollTimerRef.current !== null) {
        window.clearTimeout(programmaticScrollTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const activeTenant = resolveTenantId();
    const catRef = doc(db, 'settings', getCategoriesSettingsDocId(activeTenant));
    const unsubCategories = onSnapshot(
      catRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Record<string, unknown>;
          setStoreCategories(parseCategories(data.categories, activeTenant));
        } else {
          setStoreCategories(createDefaultCategories(activeTenant));
        }
      },
      (err) => {
        console.error('[categories] Erro ao carregar categorias:', err);
      }
    );

    return () => unsubCategories();
  }, [mounted]);

  // Catálogo com cache no navegador (lib/catalog-cache, TTL de 30 min):
  // mostra primeiro o conteúdo em cache e só lê a coleção `products` do
  // Firestore quando não há cache válido. Os documentos brutos ficam em
  // memória (catalogDocsRef) e são reinterpretados quando as categorias
  // mudam, sem nova leitura — antes, cada mudança de categoria relia a
  // coleção inteira (~294 documentos) e o listener ficava aberto.
  const catalogDocsRef = useRef<CachedCatalogDoc[] | null>(null);
  const catalogLoadStartedRef = useRef(false);
  const storeCategoriesRef = useRef(storeCategories);
  useEffect(() => {
    storeCategoriesRef.current = storeCategories;
  });
  useEffect(() => {
    if (!mounted) return;
    const activeTenant = resolveTenantId();
    const applyCatalogDocs = (docs: CachedCatalogDoc[]) => {
      const snapshot = {
        docs: docs.map((cachedDoc) => ({
          id: cachedDoc.id,
          data: () => cachedDoc.data as DocumentData,
        })),
      } as unknown as QuerySnapshot<DocumentData>;
      setProducts(parseCatalogSnapshot(snapshot, activeTenant, storeCategoriesRef.current));
      setCatalogStatus('ready');
    };
    if (catalogDocsRef.current) {
      applyCatalogDocs(catalogDocsRef.current);
      return;
    }
    const cachedDocs = readCachedCatalogDocs(activeTenant);
    if (cachedDocs) {
      catalogDocsRef.current = cachedDocs;
      applyCatalogDocs(cachedDocs);
      return;
    }
    if (catalogLoadStartedRef.current) return;
    catalogLoadStartedRef.current = true;
    setCatalogStatus('loading');
    getDocs(query(collection(db, 'products'), where('tenantId', '==', activeTenant), limit(500)))
      .then((snapshot) => {
        const docs: CachedCatalogDoc[] = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          data: docSnap.data() as Record<string, unknown>,
        }));
        catalogDocsRef.current = docs;
        writeCachedCatalogDocs(activeTenant, docs);
        applyCatalogDocs(docs);
      })
      .catch((err) => {
        console.error('[catalog] Erro ao carregar catálogo:', err);
        fetchCatalog();
      });
  }, [mounted, storeCategories, fetchCatalog]);


  useEffect(() => {
    if (!mounted) return;
    const activeTenant = resolveTenantId();
    const settingsRef = doc(db, 'settings', getDeliverySettingsDocId(activeTenant));
    const unsubDelivery = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Record<string, unknown>;
          setNeighborhoodFees(parseNeighborhoodFees(data.neighborhoodFees));
        } else {
          setNeighborhoodFees([]);
        }
      },
      (err) => {
        console.error('[delivery] Erro ao carregar taxas de entrega:', err);
      }
    );

    return () => unsubDelivery();
  }, [mounted]);

  useEffect(() => {
    if (!mounted) return;
    const activeTenant = resolveTenantId();
    const hoursRef = doc(db, 'settings', getHoursSettingsDocId(activeTenant));
    const unsubHours = onSnapshot(
      hoursRef,
      (snap) => {
        if (snap.exists()) {
          setStoreHoursConfig(parseStoreHoursConfig(snap.data(), activeTenant));
        } else {
          setStoreHoursConfig(createDefaultStoreHours(activeTenant));
        }
      },
      (err) => {
        console.error('[hours] Erro ao carregar horário de funcionamento:', err);
      }
    );

    const intervalId = window.setInterval(() => {
      setCurrentClock(new Date());
    }, 60000);

    return () => {
      unsubHours();
      window.clearInterval(intervalId);
    };
  }, [mounted]);

  useEffect(() => {
    if (!mounted) return;
    const activeTenant = resolveTenantId();
    const couponsRef = doc(db, 'settings', getCouponsSettingsDocId(activeTenant));
    const unsubCoupons = onSnapshot(
      couponsRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Record<string, unknown>;
          setCoupons(parseCoupons(data.coupons, activeTenant));
        } else {
          setCoupons([]);
        }
      },
      (err) => {
        console.error('[coupons] Erro ao carregar cupons:', err);
      }
    );

    return () => unsubCoupons();
  }, [mounted]);

  useEffect(() => {
    if (!mounted) return;
    const activeTenant = resolveTenantId();
    const localWallets = readLocalLoyaltyWallets(activeTenant);
    setLoyaltyWallets(localWallets);

    }, [mounted]);

  const handleLookupCustomer = useCallback(
    (normalizedKey: string, rawInput: string) => {
      if (!normalizedKey) {
        setActiveCustomerKey('');
        setIsRedeemingCashback(false);
        return;
      }

      const activeTenant = resolveTenantId();
      setActiveCustomerKey(normalizedKey);
      setLoyaltyWallets((prev) => {
        if (prev[normalizedKey]) return prev;
        const created: CustomerLoyaltyWallet = {
          customerKey: normalizedKey,
          displayIdentifier: rawInput || normalizedKey,
          tenantId: activeTenant,
          balanceCents: 0,
          points: 0,
          totalOrders: 0,
          updatedAt: new Date().toISOString(),
        };
        const next = { ...prev, [normalizedKey]: created };
        writeLocalLoyaltyWallets(activeTenant, next);
        return next;
      });

      // Busca a carteira no servidor (GET /api/loyalty); sem o servidor
      // configurado, mantém apenas o cache local.
      fetch('/api/loyalty?tenantId=' + encodeURIComponent(activeTenant) + '&customerKey=' + encodeURIComponent(normalizedKey))
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          const wallet = (data as { wallet?: CustomerLoyaltyWallet } | null)?.wallet;
          if (!wallet) return;
          setLoyaltyWallets((prev) => {
            const next = { ...prev, [normalizedKey]: wallet };
            writeLocalLoyaltyWallets(activeTenant, next);
            return next;
          });
        })
        .catch(() => {
          /* sem servidor de fidelidade: usa só o cache local */
        });
    },
    []
  );

  const handleApplyCoupon = () => {
    setCouponError('');
    const result = validateAndCalculateCoupon(couponInput, coupons, total, currentClock);
    if (!result.valid || !result.coupon) {
      setAppliedCouponCode('');
      setCouponError(result.message);
      return;
    }
    setAppliedCouponCode(result.coupon.code);
    setCouponInput(result.coupon.code);
  };

  const handleRemoveCoupon = () => {
    setAppliedCouponCode('');
    setCouponInput('');
    setCouponError('');
  };

  const handleCalculateGeoShipping = async () => {
    const trimmed = shippingAddressInput.trim();
    setShippingError('');
    if (trimmed.length < 5) {
      setShippingError('Informe um CEP válido (8 dígitos) ou endereço completo com número.');
      return;
    }

    setIsCalculatingShipping(true);
    try {
      const activeTenant = resolveTenantId();
      const quote = await calculateGeoShippingQuote(trimmed, activeTenant);
      setGeoShippingQuote(quote);
    } catch {
      setShippingError('Não foi possível calcular a distância. Utilizando taxa por bairro como fallback.');
    } finally {
      setIsCalculatingShipping(false);
    }
  };

  const handleClearGeoShipping = () => {
    setGeoShippingQuote(null);
    setShippingError('');
  };

  const scrollToCategory = (id: string) => {
    setActiveCategory(id);
    centerActiveTab(id);

    isProgrammaticScrollRef.current = true;
    if (programmaticScrollTimerRef.current !== null) {
      window.clearTimeout(programmaticScrollTimerRef.current);
    }
    programmaticScrollTimerRef.current = window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
      programmaticScrollTimerRef.current = null;
    }, 800);

    const performScroll = () => {
      const element = document.getElementById(id);
      if (!element) return;
      const navHeight = navRef.current?.offsetHeight ?? 116;
      const elementTop = element.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: Math.max(0, elementTop - navHeight - 12),
        behavior: 'smooth',
      });
    };

    if (searchQuery.trim() !== '') {
      setSearchQuery('');
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(performScroll);
      });
    } else {
      performScroll();
    }
  };

  const openWhatsApp = (message?: string) => {
    if (openingWhatsAppRef.current) return;
    setCheckoutError('');

    const phone = getWhatsAppPhone();
    if (!phone) {
      setCheckoutError('O WhatsApp da loja não está configurado. Defina NEXT_PUBLIC_WHATSAPP_NUMBER para continuar.');
      return;
    }

    const whatsappUrl = new URL(`https://wa.me/${phone}`);
    if (message) whatsappUrl.searchParams.set('text', message);

    openingWhatsAppRef.current = true;
    try {
      const whatsappWindow = window.open(whatsappUrl.toString(), '_blank');
      if (!whatsappWindow) throw new Error('A nova aba foi bloqueada pelo navegador.');
      whatsappWindow.opener = null;
      setIsOpeningWhatsApp(true);
      window.setTimeout(() => {
        openingWhatsAppRef.current = false;
        setIsOpeningWhatsApp(false);
      }, 1000);
    } catch {
      openingWhatsAppRef.current = false;
      setIsOpeningWhatsApp(false);
      setCheckoutError('Não foi possível abrir o WhatsApp. Verifique se o navegador bloqueou a nova aba.');
    }
  };

  const handleConfirmOrder = async () => {
    if (cart.length === 0 || openingWhatsAppRef.current) return;

    if (!storeStatus.isOpen) {
      setCheckoutError(
        `${storeStatus.bannerMessage}. Não é possível enviar pedidos fora do horário de funcionamento.`
      );
      return;
    }

    const activeTenant = resolveTenantId();
    const nowIso = new Date().toISOString();

    const paymentLabel =
      paymentMethod === 'pix'
        ? `Pix (${
            pixPaymentStatus === 'approved'
              ? 'Pago via Pix - Confirmado'
              : 'Aguardando comprovante'
          })`
        : paymentMethod === 'card'
        ? 'Cartão na Entrega'
        : `Dinheiro${
            cashChangeFor.trim() ? ` (Troco para R$ ${cashChangeFor.trim()})` : ' (Sem troco)'
          }`;

    const neighborhoodLabel = geoShippingQuote
      ? `${geoShippingQuote.formattedAddress} (${geoShippingQuote.distanceKm.toFixed(1).replace('.', ',')} km)`
      : selectedNeighborhood
      ? selectedNeighborhood.neighborhood
      : 'Retirada no Balcão';

    const customerDisplay =
      activeLoyaltyWallet?.displayIdentifier ||
      customerIdentifier.trim() ||
      'Cliente Online';

    let createdOrderId: string | null = null;
    try {
      const orderData = {
        tenantId: activeTenant,
        customerName: customerDisplay,
        phone: activeCustomerKey || undefined,
        neighborhood: neighborhoodLabel,
        deliveryFee,
        deliveryDistanceKm: geoShippingQuote?.distanceKm,
        deliveryAddress: geoShippingQuote?.formattedAddress,
        deliveryRule: geoShippingQuote?.ruleSummary,
        paymentMethod: paymentLabel,
        cashbackRedeemed: cashbackDiscountAmount,
        cashbackEarned: cashbackEarnedCents,
        couponCode: appliedCouponResult?.coupon?.code ?? null,
        discountAmount: discountAmount,
        items: cart.map((item) => ({
          id: item.id,
          name: item.name,
          quantity: item.quantity,
          price: item.price,
          description: item.description,
          flavors: item.flavors ?? [],
          crust: item.crust ?? '',
          notes: item.notes ?? '',
          customizations: (item.customizations ?? []).map((c) => ({
            groupTitle: c.group,
            optionId: c.id,
            optionName: c.name,
            price: c.unitPrice,
            quantity: c.quantity,
          })),
        })),
        total: finalTotal,
        status: 'pending',
        createdAt: nowIso,
      };
      createdOrderId = await submitOrder(orderData);
    } catch (err) {
      console.error('[checkout] Erro ao gravar pedido no Firestore:', err);
          setCheckoutError(
            err instanceof Error && err.message
              ? err.message
              : 'Não foi possível registrar seu pedido. Seu carrinho foi mantido — tente novamente.'
          );
          return;
    }
      if (!createdOrderId) return;

    // Update customer loyalty wallet balance (deduct redeemed + credit 5% earned)
    if (activeCustomerKey) {
      const currentWallet = loyaltyWallets[activeCustomerKey];
      const previousBalance = currentWallet?.balanceCents ?? 0;
      const previousPoints = currentWallet?.points ?? 0;
      const previousOrders = currentWallet?.totalOrders ?? 0;

      const updatedWallet: CustomerLoyaltyWallet = {
        customerKey: activeCustomerKey,
        displayIdentifier: customerDisplay,
        tenantId: activeTenant,
        balanceCents: Math.max(
          0,
          previousBalance - cashbackDiscountAmount + cashbackEarnedCents
        ),
        points: previousPoints + calculatePointsEarned(eligibleCashbackBase),
        totalOrders: previousOrders + 1,
        updatedAt: nowIso,
      };

      const nextWallets = {
        ...loyaltyWallets,
        [activeCustomerKey]: updatedWallet,
      };
      setLoyaltyWallets(nextWallets);
      setIsRedeemingCashback(false);
      writeLocalLoyaltyWallets(activeTenant, nextWallets);

      if (auth.currentUser) {
        try {
          await setDoc(
            doc(db, 'settings', getLoyaltySettingsDocId(activeTenant)),
            {
              tenantId: activeTenant,
              wallets: nextWallets,
              updatedAt: nowIso,
            },
            { merge: true }
          );
        } catch {
          // Persisted in orders collection & local wallet cache
        }
      }
    }

    const trackingSnapshot: TrackedOrderSnapshot = {
      orderId: createdOrderId,
      tenantId: activeTenant,
      customerName: customerDisplay,
      neighborhoodLabel,
      paymentMethodLabel: paymentLabel,
      total: finalTotal,
      status: 'pending',
      createdAt: nowIso,
      items: cart.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        price: item.price,
        description: item.description,
      })),
    };

    setTrackedOrder(trackingSnapshot);
    try {
      window.localStorage.setItem(
        'paulistano_tracked_order_v1',
        JSON.stringify(trackingSnapshot)
      );
    } catch {
      // Ignore storage error
    }

    setShowCheckoutModal(false);
    setShowTrackingModal(true);

    const orderLines = cart.map((item) => {
      const description = item.description.trim();
      const details = description ? `\n  ${description}` : '';
      return `${item.quantity}x ${item.name}${details} - ${formatCurrency(item.price * item.quantity)}`;
    });

    const deliveryLine = geoShippingQuote
      ? `Entrega por Geolocalização (${geoShippingQuote.distanceKm
          .toFixed(1)
          .replace('.', ',')} km - ${geoShippingQuote.formattedAddress}): ${formatCurrency(
          geoShippingQuote.feeCents
        )} [${geoShippingQuote.ruleSummary}]`
      : selectedNeighborhood
      ? `Entrega (${selectedNeighborhood.neighborhood}): ${
          selectedNeighborhood.fee === 0 ? 'Grátis' : formatCurrency(selectedNeighborhood.fee)
        }`
      : 'Modalidade: Retirada no Balcão (Grátis)';

    const summaryLines = [
      `Pedido: #${createdOrderId.slice(-5).toUpperCase()}`,
      `Subtotal: ${formatCurrency(total)}`,
    ];
    if (appliedCouponResult?.valid && appliedCouponResult.coupon && discountAmount > 0) {
      summaryLines.push(
        `Cupom (${appliedCouponResult.coupon.code}): -${formatCurrency(discountAmount)}`
      );
    }
    if (cashbackDiscountAmount > 0) {
      summaryLines.push(`Cashback Resgatado: -${formatCurrency(cashbackDiscountAmount)}`);
    }
    summaryLines.push(deliveryLine);
    summaryLines.push(`Forma de Pagamento: ${paymentLabel}`);
    summaryLines.push(`Total: ${formatCurrency(finalTotal)}`);
    if (activeCustomerKey && cashbackEarnedCents > 0) {
      summaryLines.push(
        `Cashback Acumulado (5%): +${formatCurrency(cashbackEarnedCents)}`
      );
    }

    const message = [
      'Olá! Gostaria de fazer este pedido:',
      '',
      ...orderLines,
      '',
      ...summaryLines,
    ].join('\n');

    if (getWhatsAppPhone()) {
      openWhatsApp(message);
    }
  };

  const handleProductClick = (product: StoreProduct) => {
    if (!product.available) return;
    if (product.id.startsWith('fogazza-family:')) {
      setSelectedFogazzaFamily(product);
      return;
    }
    if (isCustomizablePizza(product)) {
      setEditingCartItemId(null);
      setSelectedPizza(product);
      return;
    }
    if (hasRequiredCustomizations(product)) {
      setEditingCartItemId(null);
      setSelectedProduct(product);
      return;
    }
    addItem(product);
  };

  const handleEditItem = (item: (typeof cart)[number]) => {
    if (item.id.startsWith('pizza-group:')) {
      const groupCard = pizzaGroupCards.find((card) => card.id === item.id);
      if (!groupCard) return;
      setEditingCartItemId(item.cartItemId);
      setSelectedProduct(null);
      setSelectedPizza(groupCard);
      return;
    }
    const product = products.find(
      (candidate) =>
        candidate.id === item.id ||
        normalizeText(candidate.name) === normalizeText(item.name)
    );
    if (!product) return;
    setEditingCartItemId(item.cartItemId);

    if (isCustomizablePizza(product)) {
      setSelectedProduct(null);
      setSelectedPizza(product);
    } else {
      setSelectedPizza(null);
      setSelectedProduct(product);
    }
  };

  if (!mounted) return null;

  // ---------------------------------------------------------------------------
  // Catalog loading / error states
  // ---------------------------------------------------------------------------

  const renderCatalogState = () => {
    if (catalogStatus === 'loading') {
      return <CatalogSectionSkeleton />;
    }
    if (catalogStatus === 'error') {
      return (
        <div role="alert" className="flex flex-col items-center gap-4 py-20 text-center">
          <p className="text-sm font-medium text-red-600">Não foi possível carregar o cardápio. Verifique sua conexão e tente novamente.</p>
          <button
            type="button"
            onClick={fetchCatalog}
            className="flex items-center gap-2 rounded-xl border border-zinc-200 px-5 py-2.5 text-sm font-bold text-zinc-700 hover:bg-zinc-50"
          >
            <RefreshCw size={14} />
            Tentar novamente
          </button>
        </div>
      );
    }
    return null;
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <main className="min-h-screen bg-[#FDFCFB] pb-44 selection:bg-red-500 selection:text-white font-sans text-[#2D1B14]">
      {/* Hero */}
      <section className="relative h-[60vh] flex items-center justify-center overflow-hidden">
        <ProductCardImage
          src="https://images.unsplash.com/photo-1595854341625-f33ee10dbf94?q=80&w=1200"
          alt="Forno de Pizza Profissional"
          priority
          sizes="100vw"
          className="scale-110 brightness-[0.8] saturate-[1.2]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/40 to-[#FDFCFB]" />
        <div className="relative z-10 text-center px-6">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center">
            <div className="w-24 h-24 bg-white rounded-full p-2 shadow-2xl mb-6 flex items-center justify-center">
              <div className="relative w-full h-full rounded-full overflow-hidden">
                <ProductCardImage
                  src="/icon-512.svg"
                  alt="Logo Pizzaria Paulistano"
                  priority
                  sizes="96px"
                />
              </div>
            </div>
            <h1 className="text-4xl md:text-6xl font-black text-white tracking-tighter mb-2">PAULISTANO</h1>
            <p className="text-white/80 font-medium tracking-widest text-xs uppercase mb-8">Pizzaria &amp; Gelateria Premium</p>
            <div className="flex flex-wrap justify-center items-center gap-4 text-white text-sm font-bold">
              <span className="flex items-center gap-2 bg-black/30 backdrop-blur-md px-4 py-2 rounded-full border border-white/10">
                <span
                  className={`w-2 h-2 rounded-full ${
                    storeStatus.isOpen ? 'bg-emerald-400 animate-pulse' : 'bg-red-500'
                  }`}
                />
                <Clock size={16} className="text-amber-400" /> {storeStatus.statusLabel}
              </span>
              <span className="flex items-center gap-2 bg-black/30 backdrop-blur-md px-4 py-2 rounded-full border border-white/10">
                Entrega 40-55 min
              </span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Sticky nav */}
      <nav ref={navRef} className="sticky top-0 z-30 bg-white/95 backdrop-blur-md shadow-[0_1px_3px_rgba(0,0,0,0.04)] border-b border-gray-100">
        <div className="max-w-4xl mx-auto px-4 pt-3 pb-2">
          <div className="relative mb-2">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar pizza, fogazza, esfiha ou ingrediente..."
              className="w-full pl-11 pr-10 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium focus:outline-none focus:border-[#ED1C24] focus:bg-white transition-all"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                <X size={16} />
              </button>
            )}
          </div>
          <div ref={tabStripRef} className="relative flex overflow-x-auto no-scrollbar py-1 gap-2 lg:flex-wrap lg:justify-center lg:overflow-x-visible">
            {visibleStoreCategories
              .filter((cat) => catalogStatus !== 'ready' || activeCategoryIds.has(cat.id))
              .map((cat) => {
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    data-category={cat.id}
                    aria-pressed={isActive}
                    onClick={() => scrollToCategory(cat.id)}
                    className={`flex-shrink-0 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-[0.15em] transition-colors duration-200 border-2 ${
                      isActive
                        ? 'bg-red-600 text-white border-red-600 shadow-md shadow-red-100'
                        : 'bg-white text-gray-500 border-transparent hover:border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {formatCategoryTabLabel(cat)}
                  </button>
                );
              })}
          </div>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-6 py-10">
        {/* Active Order Tracking Banner */}
        {trackedOrder && (
          <div className="mb-8 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-6 py-4 flex flex-wrap items-center justify-between gap-4 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="relative flex h-3 w-3 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-600" />
              </span>
              <div>
                <p className="text-xs sm:text-sm font-black text-[#2D1B14]">
                  Pedido #{trackedOrder.orderId.slice(-5).toUpperCase()} em acompanhamento
                </p>
                <p className="text-[11px] font-medium text-emerald-800">
                  Acompanhe o preparo e a saída para entrega em tempo real
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowTrackingModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2D1B14] px-4 py-2.5 text-xs font-black uppercase tracking-wider text-white hover:bg-black transition-all shadow-sm"
            >
              <ClipboardList size={14} className="text-[#F9A825]" />
              <span>Acompanhar Pedido</span>
            </button>
          </div>
        )}

        {/* Closed Store Banner */}
        {!storeStatus.isOpen && (
          <div
            role="status"
            className="mb-8 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <span className="w-3 h-3 rounded-full bg-[#ED1C24] shrink-0" />
              <p className="text-xs sm:text-sm font-black text-red-800 break-words">
                {storeStatus.bannerMessage}
              </p>
            </div>
            <span className="self-start sm:self-center shrink-0 rounded-full bg-white border border-red-200 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-[#ED1C24]">
              Pedidos Pausados
            </span>
          </div>
        )}

        {/* Loading / error splash */}
        {catalogStatus !== 'ready' && renderCatalogState()}

        {catalogStatus === 'ready' && (
          <>
            {searchQuery.trim() ? (
              /* Search results */
              <section className="mb-16">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-black tracking-tight text-[#2D1B14]">
                    Resultados para &ldquo;{searchQuery}&rdquo; ({filteredProducts.length})
                  </h2>
                  <button onClick={() => setSearchQuery('')} className="text-xs font-bold text-[#ED1C24] hover:underline">
                    Limpar busca
                  </button>
                </div>
                {filteredProducts.length === 0 ? (
                  <div className="flex flex-col items-center gap-4 py-20 text-center">
                    <p className="text-sm font-medium text-gray-500">
                      Nenhum item encontrado para &ldquo;<span className="font-black text-[#2D1B14]">{searchQuery}</span>&rdquo;.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="rounded-xl border border-gray-200 px-5 py-2.5 text-xs font-bold text-gray-600 hover:bg-gray-50"
                    >
                      Limpar filtro
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {filteredProducts.map((product) => (
                      <motion.div
                        key={product.id}
                        whileTap={product.available ? { scale: 0.98 } : undefined}
                        onClick={() => handleProductClick(product)}
                        aria-disabled={!product.available}
                        className={`bg-white border rounded-3xl p-6 flex flex-col transition-all group ${
                          product.available
                            ? 'border-gray-100 cursor-pointer hover:shadow-md'
                            : 'border-gray-200 opacity-60 grayscale-[35%] cursor-not-allowed'
                        }`}
                      >
                        <div className="flex gap-4 mb-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2 flex-wrap">
                              <h3 className="text-base font-black text-[#2D1B14]">{product.name}</h3>
                              {!product.available && (
                                <span className="rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-widest text-red-600">
                                  Esgotado
                                </span>
                              )}
                            </div>
                            <p className="text-[12px] text-gray-400 font-medium leading-relaxed line-clamp-2">{product.description}</p>
                          </div>
                          <div className="relative w-24 h-24 rounded-2xl overflow-hidden bg-gray-50 flex-shrink-0 shadow-sm">
                            <ProductCardImage src={product.image} alt={product.name} />
                            {!product.available && (
                              <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                                <span className="rounded-md bg-white/95 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#2D1B14]">
                                  Esgotado
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="mt-auto pt-4 flex items-center justify-between border-t border-gray-50">
                          <div className="flex flex-col">
                            {(product.meta || shouldShowMetaLabel(product)) && (
                              <span className="text-[9px] font-black uppercase text-amber-500 tracking-widest">
                                {product.meta ?? 'A partir de'}
                              </span>
                            )}
                            <span className="text-lg font-black text-[#2D1B14] tracking-tighter">
                              R$ {(product.price / 100).toFixed(2).replace('.', ',')}
                            </span>
                          </div>
                          {product.available ? (
                            <div className="w-10 h-10 bg-[#ED1C24] rounded-full flex items-center justify-center text-white shadow-md">
                              <Plus size={20} />
                            </div>
                          ) : (
                            <span className="rounded-xl bg-gray-100 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-gray-500">
                              Indisponível
                            </span>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </section>
            ) : (
              <>
                {/* Dynamic Categories sorted by merchant-configured `order` */}
                {visibleStoreCategories
                  .filter((category) => activeCategoryIds.has(category.id))
                  .map((category) =>
                    category.type === 'scroll' ? (
                      <section key={category.id} id={category.id} className="mb-16 scroll-mt-36">
                        <div className="flex items-center justify-between mb-8">
                          <div>
                            <h2 className="text-2xl font-black tracking-tight text-[#2D1B14]">
                              {category.id === 'mais-pedidos'
                                ? 'Destaques da Casa'
                                : formatCategoryTabLabel(category)}
                            </h2>
                            {category.description && (
                              <p className="text-xs font-medium text-gray-400 mt-1">
                                {category.description}
                              </p>
                            )}
                          </div>
                          <div className="w-12 h-0.5 bg-amber-400" />
                        </div>
                        <div className="flex overflow-x-auto no-scrollbar gap-6 pb-4">
                          {getSectionProducts(category.id)
                            .map((product) => (
                              <motion.div
                                key={product.id}
                                whileTap={product.available ? { scale: 0.98 } : undefined}
                                onClick={() => handleProductClick(product)}
                                aria-disabled={!product.available}
                                className={`flex-shrink-0 w-[240px] bg-white rounded-[2rem] p-5 shadow-sm border relative group transition-all ${
                                  product.available
                                    ? 'border-gray-100 cursor-pointer hover:shadow-xl'
                                    : 'border-gray-200 opacity-60 grayscale-[35%] cursor-not-allowed'
                                }`}
                              >
                                <div className="relative aspect-square rounded-2xl overflow-hidden mb-4 shadow-inner">
                                  <ProductCardImage
                                    src={product.image}
                                    alt={product.name}
                                    className={
                                      product.available
                                        ? 'group-hover:scale-110 transition-transform duration-700'
                                        : ''
                                    }
                                  />
                                  {!product.available && (
                                    <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                                      <span className="rounded-lg bg-white/95 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-[#2D1B14] shadow">
                                        Esgotado
                                      </span>
                                    </div>
                                  )}
                                </div>
                                <h3 className="text-sm font-black text-[#2D1B14] mb-1">
                                  {product.name}
                                </h3>
                                <p className="text-[11px] text-gray-400 font-medium line-clamp-1 mb-4">
                                  {product.description}
                                </p>
                                <div className="flex items-center justify-between">
                                  <div className="flex flex-col">
                                    {(product.meta || shouldShowMetaLabel(product)) && (
                                      <span className="text-[9px] font-black uppercase text-amber-500 tracking-widest">
                                        {product.meta ?? 'A partir de'}
                                      </span>
                                    )}
                                    <span className="text-lg font-black tracking-tighter">
                                      R$ {(product.price / 100).toFixed(2).replace('.', ',')}
                                    </span>
                                  </div>
                                  {product.available ? (
                                    <div className="w-10 h-10 bg-[#ED1C24] rounded-full flex items-center justify-center text-white shadow-lg">
                                      <Plus size={20} />
                                    </div>
                                  ) : (
                                    <span className="rounded-xl bg-gray-100 px-2.5 py-1.5 text-[9px] font-black uppercase tracking-wider text-gray-500">
                                      Esgotado
                                    </span>
                                  )}
                                </div>
                              </motion.div>
                            ))}
                        </div>
                      </section>
                    ) : (
                      <section key={category.id} id={category.id} className="mb-16 scroll-mt-36">
                        <div className="mb-8">
                          <div className="flex items-center gap-4">
                            <h2 className="text-2xl font-black tracking-tight text-[#2D1B14] shrink-0">
                              {formatCategoryTabLabel(category)}
                            </h2>
                            <div className="h-px bg-gray-100 w-full" />
                          </div>
                          {category.description && (
                            <p className="text-xs font-medium text-gray-400 mt-1">
                              {category.description}
                            </p>
                          )}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {getSectionProducts(category.id)
                            .map((product) => (
                              <motion.div
                                key={product.id}
                                whileTap={product.available ? { scale: 0.98 } : undefined}
                                onClick={() => handleProductClick(product)}
                                aria-disabled={!product.available}
                                className={`bg-white border rounded-3xl p-6 flex flex-col transition-all h-full group ${
                                  product.available
                                    ? 'border-gray-100 cursor-pointer hover:shadow-md'
                                    : 'border-gray-200 opacity-60 grayscale-[35%] cursor-not-allowed'
                                }`}
                              >
                                <div className="flex gap-4 mb-4">
                                  <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                                      <h3 className="text-base font-black text-[#2D1B14]">
                                        {product.name}
                                      </h3>
                                      {!product.available && (
                                        <span className="rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-widest text-red-600">
                                          Esgotado
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[12px] text-gray-400 font-medium leading-relaxed line-clamp-2">
                                      {product.description}
                                    </p>
                                  </div>
                                  <div className="relative w-24 h-24 rounded-2xl overflow-hidden bg-gray-50 flex-shrink-0 shadow-sm">
                                    <ProductCardImage src={product.image} alt={product.name} />
                                    {!product.available && (
                                      <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                                        <span className="rounded-md bg-white/95 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#2D1B14]">
                                          Esgotado
                                        </span>
                                      </div>
                                    )}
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
                                    {(product.meta || shouldShowMetaLabel(product)) && (
                                      <span className="text-[9px] font-black uppercase text-amber-500 tracking-widest">
                                        {product.meta ?? 'A partir de'}
                                      </span>
                                    )}
                                    <span className="text-lg font-black text-[#2D1B14] tracking-tighter">
                                      R$ {(product.price / 100).toFixed(2).replace('.', ',')}
                                    </span>
                                  </div>
                                  {product.available ? (
                                    <div className="w-10 h-10 border-2 border-gray-100 rounded-full flex items-center justify-center text-[#2D1B14] group-hover:bg-[#ED1C24] group-hover:border-[#ED1C24] group-hover:text-white transition-colors">
                                      <Plus size={20} />
                                    </div>
                                  ) : (
                                    <span className="rounded-xl bg-gray-100 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-gray-500">
                                      Esgotado
                                    </span>
                                  )}
                                </div>
                              </motion.div>
                            ))}
                        </div>
                      </section>
                    )
                  )}
              </>
            )}
          </>
        )}

        {/* Footer */}
        <footer className="mt-20 pt-20 border-t border-gray-100 pb-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            <div>
              <h2 className="text-xl font-black text-[#2D1B14] mb-4 uppercase tracking-tighter">PAULISTANO</h2>
              <p className="text-sm text-gray-400 font-medium leading-relaxed mb-6 max-w-sm">
                Tradição paulista no coração da cidade. Pizzas artesanais, fogazzas recheadas e o melhor açaí da região. Desde 1995 servindo com amor.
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
                  <p className="text-xs text-gray-400 font-medium">Av. Ângelo Cristianini, 967 - Jardim Paulistano, São Paulo - SP</p>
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
          <div className="mt-20 text-center space-y-2">
            <p className="text-[10px] font-black uppercase text-gray-300 tracking-[0.3em]">Feito com ❤️ pela Paulistano</p>
            <p>
              <a
                href="/landing"
                className="text-[10px] font-bold uppercase tracking-widest text-gray-400 hover:text-[#2D1B14] transition-colors"
              >
                Tecnologia Multi-Tenant SaaS • Conheça a Plataforma B2B
              </a>
            </p>
          </div>
        </footer>
      </div>

      {/* Floating cart button */}
      <AnimatePresence>
        {cart.length > 0 && !showCart && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="pointer-events-none fixed bottom-20 left-0 right-0 z-40 px-4 sm:px-6"
          >
            <div className="pointer-events-auto max-w-2xl mx-auto">
              <button
                type="button"
                onClick={() => setShowCart(true)}
                className="w-full bg-[#ED1C24] text-white px-5 py-3.5 rounded-2xl flex items-center justify-between shadow-2xl hover:bg-red-600 transition-all font-bold"
              >
                <div className="flex items-center gap-3">
                  <div className="bg-white/20 px-3 py-1 rounded-lg text-xs">
                    {cart.reduce((a, b) => a + b.quantity, 0)}
                  </div>
                  <span>Ver carrinho</span>
                </div>
                <span>R$ {(total / 100).toFixed(2).replace('.', ',')}</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 py-4 z-50 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        <div className="max-w-2xl mx-auto px-8 flex items-center justify-between">
          <button onClick={() => scrollToCategory('mais-pedidos')} className="flex flex-col items-center gap-1 text-red-500">
            <HomeIcon size={24} />
            <span className="text-[10px] font-bold">Início</span>
          </button>
          <button
            onClick={() => {
              if (trackedOrder) {
                setShowTrackingModal(true);
              } else {
                openWhatsApp();
              }
            }}
            disabled={isOpeningWhatsApp}
            className="flex flex-col items-center gap-1 text-gray-400 hover:text-red-500 transition-colors disabled:opacity-50 relative"
          >
            <ClipboardList size={24} />
            <span className="text-[10px] font-bold">Pedidos</span>
            {trackedOrder && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse" />
            )}
          </button>
          <button onClick={() => setShowCart(true)} className="flex flex-col items-center gap-1 text-gray-400 hover:text-red-500 transition-colors relative">
            <ShoppingCart size={24} />
            <span className="text-[10px] font-bold">Carrinho</span>
            {cart.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[8px] font-black rounded-full flex items-center justify-center">
                {cart.reduce((a, b) => a + b.quantity, 0)}
              </span>
            )}
          </button>
        </div>
      </nav>

      {/* Checkout error toast */}
      {checkoutError && (
        <div role="alert" className="fixed top-4 left-4 right-4 z-[120] mx-auto flex max-w-lg items-start gap-3 rounded-xl border border-red-200 bg-white p-4 text-sm font-medium text-red-700 shadow-xl">
          <p className="flex-1">{checkoutError}</p>
          <button type="button" onClick={() => setCheckoutError('')} aria-label="Fechar aviso" className="shrink-0 rounded p-1 hover:bg-red-50">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Pizza modal */}
      <AnimatePresence>
        {selectedPizza && (
          <PizzaModal
            key={`${selectedPizza.id}-${editingCartItemId ?? 'new'}`}
            product={selectedPizza}
            flavors={pizzaFlavorOptions}
            isBroto={pizzaIsBroto}
            isDoce={pizzaIsDoce}
            initialSelection={
              editingCartItemId
                ? {
                    flavors: cart.find((item) => item.cartItemId === editingCartItemId)?.flavors ?? [],
                    crust: cart.find((item) => item.cartItemId === editingCartItemId)?.crust,
                    notes: cart.find((item) => item.cartItemId === editingCartItemId)?.notes,
                    customizations: cart.find((item) => item.cartItemId === editingCartItemId)?.customizations,
                    quantity: cart.find((item) => item.cartItemId === editingCartItemId)?.quantity ?? 1,
                  }
                : undefined
            }
            onClose={() => {
              setSelectedPizza(null);
              setEditingCartItemId(null);
            }}
            onConfirm={(customizedItem, quantity, goToPayment) => {
              if (editingCartItemId) {
                removeFromCart(editingCartItemId);
                for (let count = 0; count < quantity; count++) addItem(customizedItem);
                if (goToPayment) setShowCart(true);
                return;
              }
              for (let count = 0; count < quantity; count++) addItem(customizedItem);
              if (goToPayment) setShowCart(true);
            }}
          />
        )}
      </AnimatePresence>

      {/* Fogazza family modal */}
<FogazzaFamilyModal
  open={!!selectedFogazzaFamily}
  familyLabel={selectedFogazzaFamily?.name ?? ''}
  familyImage={selectedFogazzaFamily?.image ?? ''}
  flavors={selectedFogazzaFamily ? getFogazzaFamilyFlavors(products, selectedFogazzaFamily.id) : []}
  onClose={() => setSelectedFogazzaFamily(null)}
  onSelect={(flavor) => {
    addItem(flavor);
    setSelectedFogazzaFamily(null);
  }}
/>

{/* Product customization modal */}
      <AnimatePresence>
        {selectedProduct && (
          <ProductCustomizationModal
            key={`${selectedProduct.id}-${editingCartItemId ?? 'new'}`}
            product={selectedProduct}
            initialSelection={
              editingCartItemId
                ? {
                    notes: cart.find((item) => item.cartItemId === editingCartItemId)?.notes,
                    customizations: cart.find((item) => item.cartItemId === editingCartItemId)?.customizations,
                    quantity: cart.find((item) => item.cartItemId === editingCartItemId)?.quantity ?? 1,
                  }
                : undefined
            }
            onClose={() => {
              setSelectedProduct(null);
              setEditingCartItemId(null);
            }}
            onConfirm={(customizedItem, quantity) => {
              if (editingCartItemId) removeFromCart(editingCartItemId);
              for (let count = 0; count < quantity; count++) addItem(customizedItem);
              setSelectedProduct(null);
              setEditingCartItemId(null);
            }}
          />
        )}
      </AnimatePresence>

      {/* Cart drawer */}
      <AnimatePresence>
        {showCart && (
          <div className="fixed inset-0 z-[100] flex justify-end">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowCart(false)} className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }} className="relative w-full max-w-lg bg-gray-50 h-full shadow-2xl flex flex-col">
              <div className="p-6 bg-white border-b flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <button onClick={() => setShowCart(false)} className="p-2 hover:bg-gray-100 rounded-full">
                    <X size={20} />
                  </button>
                  <h2 className="text-lg font-bold text-gray-800">Seu Carrinho</h2>
                </div>
                {cart.length > 0 && (
                  <button onClick={() => clearCart()} className="text-red-500 text-xs font-bold uppercase tracking-widest hover:underline">
                    Limpar
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                {cart.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-gray-400">
                    <ShoppingCart size={60} strokeWidth={1} className="mb-4 opacity-20" />
                    <p className="text-sm font-bold">Seu carrinho está vazio</p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-3">
                      {cart.map((item) => (
                        <div key={item.cartItemId} className="bg-white p-4 rounded-xl border border-gray-100 flex gap-4">
                          <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-gray-50 flex-shrink-0">
                            <ProductCardImage src={item.image} alt={item.name} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-start gap-2 mb-1">
                              <h4 className="text-sm font-bold text-gray-800 truncate">{item.name}</h4>
                              <span className="text-sm font-black shrink-0">R$ {((item.price * item.quantity) / 100).toFixed(2).replace('.', ',')}</span>
                            </div>
                            <p className="text-[11px] text-gray-400 mb-3 line-clamp-1 font-medium">{item.description}</p>
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-4 bg-gray-50 rounded-lg px-2 border border-gray-100">
                                <button onClick={() => updateQuantity(item.cartItemId, -1)} className="p-1 px-2 text-blue-500 hover:text-blue-700" title="Diminuir">
                                  <Minus size={14} />
                                </button>
                                <span className="text-xs font-black w-4 text-center">{item.quantity}</span>
                                <button onClick={() => updateQuantity(item.cartItemId, 1)} className="p-1 px-2 text-blue-500 hover:text-blue-700" title="Aumentar">
                                  <Plus size={14} />
                                </button>
                              </div>
                              <div className="flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => handleEditItem(item)}
                                  className="flex items-center gap-1 text-gray-500 text-[10px] font-bold uppercase tracking-widest hover:text-[#ED1C24] p-1"
                                  aria-label={`Editar ${item.name}`}
                                >
                                  <Pencil size={14} />
                                  <span>Editar</span>
                                </button>
                                <button onClick={() => removeFromCart(item.cartItemId)} className="flex items-center gap-1 text-red-500 text-[10px] font-bold uppercase tracking-widest hover:underline p-1" title="Remover item">
                                  <Trash2 size={14} />
                                  <span>Remover</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Checkout Configuration inside scrollable body */}
                    <div className="rounded-2xl border border-gray-100 bg-white p-4 space-y-4 shadow-sm">
                      {/* Discount Coupon Input */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="checkout-coupon-input"
                          className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-gray-500"
                        >
                          <Ticket size={13} className="text-[#ED1C24]" />
                          Possui cupom de desconto?
                        </label>
                        <div className="flex gap-2">
                          <input
                            id="checkout-coupon-input"
                            type="text"
                            placeholder="Ex: BEMVINDO10"
                            value={couponInput}
                            onChange={(e) => {
                              setCouponInput(e.target.value.toUpperCase());
                              if (couponError) setCouponError('');
                            }}
                            className="flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2 text-xs font-black uppercase tracking-wider text-[#2D1B14] focus:border-[#ED1C24] focus:bg-white focus:outline-none"
                          />
                          {appliedCouponCode ? (
                            <button
                              type="button"
                              onClick={handleRemoveCoupon}
                              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-black uppercase tracking-wider text-[#ED1C24] hover:bg-red-100 transition-all"
                            >
                              Remover
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={handleApplyCoupon}
                              disabled={!couponInput.trim() || cart.length === 0}
                              className="rounded-xl bg-[#2D1B14] px-4 py-2 text-xs font-black uppercase tracking-wider text-white hover:bg-black transition-all disabled:opacity-40"
                            >
                              Aplicar
                            </button>
                          )}
                        </div>
                        {couponError && (
                          <p role="alert" className="text-[11px] font-bold text-red-600">
                            {couponError}
                          </p>
                        )}
                        {appliedCouponResult && !appliedCouponResult.valid && !couponError && (
                          <p role="alert" className="text-[11px] font-bold text-amber-700">
                            {appliedCouponResult.message}
                          </p>
                        )}
                        {appliedCouponResult?.valid && (
                          <p role="status" className="text-[11px] font-bold text-emerald-700">
                            {appliedCouponResult.message}
                          </p>
                        )}
                      </div>

                      {/* Loyalty & Cashback Box */}
                      <LoyaltyCashbackBox
                        customerIdentifier={customerIdentifier}
                        onCustomerIdentifierChange={setCustomerIdentifier}
                        activeWallet={activeLoyaltyWallet}
                        isRedeeming={isRedeemingCashback}
                        onToggleRedeem={setIsRedeemingCashback}
                        redeemableAmountCents={redeemableCashbackCents}
                        eligibleOrderAmountCents={eligibleCashbackBase}
                        onLookupCustomer={handleLookupCustomer}
                      />

                      {/* Geolocation Shipping Calculator + Neighborhood Fallback */}
                      <div className="space-y-3 rounded-2xl border border-gray-200 bg-gray-50/70 p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="cart-geo-shipping-input"
                            className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#2D1B14]"
                          >
                            <Navigation size={13} className="text-[#ED1C24]" />
                            Frete por CEP / Endereço (Km)
                          </label>
                          {geoShippingQuote && (
                            <button
                              type="button"
                              onClick={handleClearGeoShipping}
                              className="text-[10px] font-black uppercase tracking-wider text-gray-400 hover:text-red-600 transition-colors"
                            >
                              Limpar Km
                            </button>
                          )}
                        </div>

                        <div className="flex gap-2">
                          <input
                            id="cart-geo-shipping-input"
                            type="text"
                            placeholder="CEP (ex: 02814-000) ou Endereço com nº"
                            value={shippingAddressInput}
                            onChange={(e) => {
                              setShippingAddressInput(e.target.value);
                              if (shippingError) setShippingError('');
                            }}
                            className="flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleCalculateGeoShipping}
                            disabled={isCalculatingShipping || !shippingAddressInput.trim()}
                            className="rounded-xl bg-[#2D1B14] px-3.5 py-2 text-xs font-black uppercase tracking-wider text-white hover:bg-black transition-all disabled:opacity-40"
                          >
                            {isCalculatingShipping ? '...' : 'Calcular'}
                          </button>
                        </div>

                        {shippingError && (
                          <p role="alert" className="text-[11px] font-bold text-red-600">
                            {shippingError}
                          </p>
                        )}

                        {geoShippingQuote && (
                          <div className="rounded-xl bg-white border border-emerald-200 p-2.5 flex items-center justify-between gap-2 text-xs shadow-sm">
                            <div className="min-w-0">
                              <p className="font-black text-[#2D1B14] truncate">
                                {geoShippingQuote.formattedAddress}
                              </p>
                              <p className="text-[10px] font-bold text-emerald-700">
                                {geoShippingQuote.distanceKm.toFixed(1).replace('.', ',')} km •{' '}
                                {geoShippingQuote.ruleSummary}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-black text-white">
                              R$ {(geoShippingQuote.feeCents / 100).toFixed(2).replace('.', ',')}
                            </span>
                          </div>
                        )}

                        {/* Neighborhood / Delivery Region Fallback Selector */}
                        <div className="space-y-1.5 pt-1 border-t border-gray-200/70">
                          <label
                            htmlFor="checkout-neighborhood-select"
                            className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-gray-500"
                          >
                            <MapPin size={12} className="text-[#ED1C24]" />
                            {geoShippingQuote
                              ? 'Ou trocar para Retirada / Taxa Fixa por Bairro'
                              : 'Modalidade ou Taxa por Bairro (Fallback)'}
                          </label>
                          <select
                            id="checkout-neighborhood-select"
                            value={selectedNeighborhoodId}
                            onChange={(e) => {
                              setSelectedNeighborhoodId(e.target.value);
                              if (geoShippingQuote) {
                                setGeoShippingQuote(null);
                              }
                            }}
                            className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-xs font-bold text-[#2D1B14] focus:border-[#ED1C24] focus:outline-none"
                          >
                            <option value="pickup">Retirada no Balcão — Grátis</option>
                            {neighborhoodFees.map((entry) => (
                              <option key={entry.id} value={entry.id}>
                                {entry.neighborhood} —{' '}
                                {entry.fee === 0
                                  ? 'Grátis'
                                  : `R$ ${(entry.fee / 100).toFixed(2).replace('.', ',')}`}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Sticky Footer: Totals + Advance to Payment CTA */}
              <div className="shrink-0 p-5 bg-white border-t border-gray-100 space-y-2.5 shadow-[0_-10px_25px_rgba(0,0,0,0.05)]">
                <div className="space-y-1">
                  <div className="flex justify-between items-center text-gray-400 text-xs">
                    <span>Subtotal</span>
                    <span>R$ {(total / 100).toFixed(2).replace('.', ',')}</span>
                  </div>
                  {appliedCouponResult?.valid && appliedCouponResult.coupon && discountAmount > 0 && (
                    <div className="flex justify-between items-center text-emerald-600 text-xs font-bold">
                      <span>Cupom ({appliedCouponResult.coupon.code})</span>
                      <span>- R$ {(discountAmount / 100).toFixed(2).replace('.', ',')}</span>
                    </div>
                  )}
                  {cashbackDiscountAmount > 0 && (
                    <div className="flex justify-between items-center text-amber-700 text-xs font-bold">
                      <span>Cashback Fidelidade</span>
                      <span>- R$ {(cashbackDiscountAmount / 100).toFixed(2).replace('.', ',')}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center text-gray-500 text-xs font-medium">
                    <span className="truncate max-w-[230px]">
                      {geoShippingQuote
                        ? `Frete (${geoShippingQuote.distanceKm.toFixed(1).replace('.', ',')} km)`
                        : selectedNeighborhood
                        ? `Taxa de Entrega (${selectedNeighborhood.neighborhood})`
                        : 'Retirada no Balcão'}
                    </span>
                    <span>
                      {deliveryFee === 0
                        ? 'Grátis'
                        : `R$ ${(deliveryFee / 100).toFixed(2).replace('.', ',')}`}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-gray-800 font-black text-lg pt-1 border-t border-gray-100">
                    <span>Total</span>
                    <span className="text-blue-500">R$ {(finalTotal / 100).toFixed(2).replace('.', ',')}</span>
                  </div>
                </div>
                {!storeStatus.isOpen && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-center text-[11px] font-bold text-red-700"
                  >
                    {storeStatus.bannerMessage}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowCart(false);
                    setShowCheckoutModal(true);
                  }}
                  disabled={cart.length === 0 || !storeStatus.isOpen}
                  className="w-full bg-[#ED1C24] text-white py-4 rounded-2xl font-bold text-sm hover:bg-red-600 transition-all disabled:opacity-40 disabled:bg-gray-300 disabled:text-gray-600 disabled:cursor-not-allowed shadow-lg shadow-red-600/20 flex items-center justify-center gap-2"
                >
                  <span>
                    {!storeStatus.isOpen ? 'Loja Fechada no Momento' : 'Avançar para Pagamento'}
                  </span>
                  {storeStatus.isOpen && <ArrowRight size={16} />}
                </button>
                <div className="flex items-center justify-center gap-2 text-[10px] text-gray-400 uppercase font-black tracking-widest">
                  <Clock size={12} /> Entrega em 40-50 min
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Dedicated Checkout & Payment Modal */}
      <AnimatePresence>
        {showCheckoutModal && (
          <CheckoutPaymentModal
            itemCount={cart.reduce((acc, item) => acc + item.quantity, 0)}
            subtotal={total}
            discountAmount={discountAmount}
            appliedCouponCode={
              appliedCouponResult?.valid && appliedCouponResult.coupon
                ? appliedCouponResult.coupon.code
                : undefined
            }
            cashbackRedeemed={cashbackDiscountAmount}
            cashbackEarned={cashbackEarnedCents}
            customerIdentifier={customerIdentifier}
            onCustomerIdentifierChange={setCustomerIdentifier}
            activeLoyaltyWallet={activeLoyaltyWallet}
            isRedeemingCashback={isRedeemingCashback}
            onToggleRedeemCashback={setIsRedeemingCashback}
            redeemableCashbackCents={redeemableCashbackCents}
            eligibleCashbackBase={eligibleCashbackBase}
            onLookupCustomer={handleLookupCustomer}
            shippingAddressInput={shippingAddressInput}
            onShippingAddressChange={(val) => {
              setShippingAddressInput(val);
              if (shippingError) setShippingError('');
            }}
            geoShippingQuote={geoShippingQuote}
            isCalculatingShipping={isCalculatingShipping}
            shippingError={shippingError}
            onCalculateGeoShipping={handleCalculateGeoShipping}
            onClearGeoShipping={handleClearGeoShipping}
            neighborhoodLabel={
              geoShippingQuote
                ? `Entrega (${geoShippingQuote.formattedAddress})`
                : selectedNeighborhood
                ? `Entrega (${selectedNeighborhood.neighborhood})`
                : 'Retirada no Balcão'
            }
            deliveryFee={deliveryFee}
            finalTotal={finalTotal}
            paymentMethod={paymentMethod}
            onPaymentMethodChange={setPaymentMethod}
            pixPaymentStatus={pixPaymentStatus}
            onPixStatusChange={setPixPaymentStatus}
            cashChangeFor={cashChangeFor}
            onCashChangeFor={setCashChangeFor}
            isStoreOpen={storeStatus.isOpen}
            storeBannerMessage={storeStatus.bannerMessage}
            isOpeningWhatsApp={isOpeningWhatsApp}
            onBackToCart={() => {
              setShowCheckoutModal(false);
              setShowCart(true);
            }}
            onClose={() => setShowCheckoutModal(false)}
            onConfirmOrder={handleConfirmOrder}
          />
        )}
      </AnimatePresence>

      {/* Real-Time Order Tracking Modal (iFood / Keeta Pattern) */}
      <AnimatePresence>
        {showTrackingModal && trackedOrder && (
          <OrderTrackingModal
            initialOrder={trackedOrder}
            onClose={() => setShowTrackingModal(false)}
            onOpenWhatsApp={getWhatsAppPhone() ? () => openWhatsApp() : undefined}
          />
        )}
      </AnimatePresence>
    </main>
  );
}
