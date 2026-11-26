import { DEFAULT_TENANT_ID } from './tenant';

export type CategoryDisplayType = 'scroll' | 'list';

export interface StoreCategory {
  id: string;
  tenantId: string;
  name: string;
  icon?: string;
  description?: string;
  order: number;
  type: CategoryDisplayType;
  active: boolean;
}

export const LEGACY_CATEGORY_MAP: Record<string, string> = {
  'Açai':                    'acai-sorvetes',
  'Açaí':                    'acai-sorvetes',
  'Açai e Sorvetes':         'acai-sorvetes',
  'Açaí e Sorvetes':         'acai-sorvetes',
  'Bebidas':                 'bebidas',
  'Esfihas Doces':           'esfihas-doces',
  'Esfihas Salgadas':        'esfihas-salgadas',
  'Fogazzas':                'fogazzas-salgadas',
  'Fogazzas Salgadas':       'fogazzas-salgadas',
  'Fogazzas Doces':          'fogazzas-doces',
  'Mais Pedidos':            'mais-pedidos',
  'Destaques':               'mais-pedidos',
  'Destaques da Casa':       'mais-pedidos',
  'Pizza Broto Doce':        'pizzas',
  'Pizza Broto Salgada':     'pizzas',
  'Pizzas':                  'pizzas',
  'Pizzas Grandes':          'pizzas',
  'Pizzas Grandes Doces':    'pizzas',
  'Pizzas Grandes Salgadas': 'pizzas',
  'Promo':                   'promo',
  'promo':                   'promo',
  'Promoções':               'promo',
};

export function slugifyCategoryName(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function formatCategoryTabLabel(category: StoreCategory): string {
  return category.icon && category.icon.trim()
    ? `${category.icon.trim()} ${category.name}`
    : category.name;
}

export function createDefaultCategories(
  tenantId: string = DEFAULT_TENANT_ID
): StoreCategory[] {
  return [
    {
      id: 'mais-pedidos',
      tenantId,
      name: 'Destaques',
      icon: '🏆',
      description: 'Os favoritos da casa escolhidos pelos clientes',
      order: 1,
      type: 'scroll',
      active: true,
    },
    {
      id: 'promo',
      tenantId,
      name: 'Promoções',
      icon: '💥',
      description: 'Ofertas e combos especiais',
      order: 2,
      type: 'list',
      active: true,
    },
    {
      id: 'pizzas',
      tenantId,
      name: 'Pizzas',
      icon: '🍕',
      description: 'Pizzas artesanais grandes e broto, salgadas e doces',
      order: 3,
      type: 'list',
      active: true,
    },
    {
      id: 'fogazzas-salgadas',
      tenantId,
      name: 'Fogazzas Salgadas',
      icon: '🥟',
      description: 'Massa fresca recheada e frita na hora',
      order: 4,
      type: 'list',
      active: true,
    },
    {
      id: 'fogazzas-doces',
      tenantId,
      name: 'Fogazzas Doces',
      icon: '🍬',
      description: 'Recheios doces irresistíveis',
      order: 5,
      type: 'list',
      active: true,
    },
    {
      id: 'esfihas-salgadas',
      tenantId,
      name: 'Esfihas Salgadas',
      icon: '🥙',
      description: 'Esfihas abertas assadas no forno',
      order: 6,
      type: 'list',
      active: true,
    },
    {
      id: 'esfihas-doces',
      tenantId,
      name: 'Esfihas Doces',
      icon: '🍭',
      description: 'Esfihas doces com chocolate e frutas',
      order: 7,
      type: 'list',
      active: true,
    },
    {
      id: 'acai-sorvetes',
      tenantId,
      name: 'Açaí e Sorvetes',
      icon: '🍧',
      description: 'Barcas, roletas, copos de açaí e sorvetes',
      order: 8,
      type: 'list',
      active: true,
    },
    {
      id: 'bebidas',
      tenantId,
      name: 'Bebidas',
      icon: '🥤',
      description: 'Refrigerantes, sucos e cervejas geladas',
      order: 9,
      type: 'list',
      active: true,
    },
  ];
}

export function parseCategories(
  raw: unknown,
  tenantId: string = DEFAULT_TENANT_ID
): StoreCategory[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return createDefaultCategories(tenantId);
  }

  const parsed: StoreCategory[] = [];
  for (let idx = 0; idx < raw.length; idx++) {
    const item = raw[idx];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.name !== 'string' || !obj.name.trim()) continue;

    const id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : slugifyCategoryName(obj.name);
    if (!id) continue;

    parsed.push({
      id,
      tenantId: typeof obj.tenantId === 'string' && obj.tenantId.trim() ? obj.tenantId : tenantId,
      name: obj.name.trim(),
      icon: typeof obj.icon === 'string' && obj.icon.trim() ? obj.icon.trim() : undefined,
      description:
        typeof obj.description === 'string' && obj.description.trim()
          ? obj.description.trim()
          : undefined,
      order:
        typeof obj.order === 'number' && Number.isFinite(obj.order)
          ? Math.round(obj.order)
          : idx + 1,
      type: obj.type === 'scroll' ? 'scroll' : 'list',
      active: obj.active !== false,
    });
  }

  if (parsed.length === 0) {
    return createDefaultCategories(tenantId);
  }

  return parsed.sort((a, b) => a.order - b.order);
}

/**
 * Maps a product's raw `category` field from Firestore to a storefront category slug (`id`).
 * Supports both dynamic categories created in the admin panel and the explicit legacy map.
 */
export function resolveProductCategorySlug(
  rawCategory: string,
  configuredCategories: StoreCategory[]
): string | null {
  const trimmed = rawCategory.trim();
  if (!trimmed) return null;

  // 1. Direct match by category slug (id) or normalized name in configured categories
  const normalizedTarget = slugifyCategoryName(trimmed);
  for (const cat of configuredCategories) {
    if (
      cat.id === trimmed ||
      cat.id === normalizedTarget ||
      slugifyCategoryName(cat.name) === normalizedTarget
    ) {
      return cat.id;
    }
  }

  // 2. Fallback to explicit legacy category map (Sprint 06)
  if (LEGACY_CATEGORY_MAP[trimmed]) {
    return LEGACY_CATEGORY_MAP[trimmed];
  }

  return null;
}
