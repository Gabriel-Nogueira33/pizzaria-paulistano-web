export const DEFAULT_TENANT_ID = 'paulistano';

/**
 * Resolves the active tenantId dynamically from:
 * 1. URL search parameter `?tenant=<slug>` (client-side)
 * 2. Subdomain when hosted on a multi-tenant domain (client-side)
 * 3. `NEXT_PUBLIC_TENANT_ID` environment variable
 * 4. Fallback to `DEFAULT_TENANT_ID` ('paulistano')
 */
export function resolveTenantId(): string {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('tenant')?.trim().toLowerCase();
    if (fromQuery && /^[a-z0-9-]+$/.test(fromQuery)) {
      return fromQuery;
    }

    if (window.location.pathname.startsWith('/admin')) {
      try {
        const rawSession = window.localStorage.getItem('paulistano_admin_session_v1');
        if (rawSession) {
          const parsed = JSON.parse(rawSession) as Record<string, unknown>;
          const sessionTenant =
            typeof parsed.tenantId === 'string' ? parsed.tenantId.trim().toLowerCase() : '';
          if (sessionTenant && /^[a-z0-9-]+$/.test(sessionTenant)) {
            return sessionTenant;
          }
        }
      } catch {
        // Ignore storage read error
      }
    }

    const host = window.location.hostname.toLowerCase();
    if (
      host &&
      host !== 'localhost' &&
      !host.startsWith('127.') &&
      !host.endsWith('.vercel.app') &&
      !host.endsWith('.run.app') && !host.endsWith('.netlify.app')
    ) {
      const parts = host.split('.');
      if (parts.length >= 3 && parts[0] !== 'www' && /^[a-z0-9-]+$/.test(parts[0])) {
        return parts[0];
      }
    }
  }

  const envTenant = process.env.NEXT_PUBLIC_TENANT_ID?.trim().toLowerCase();
  if (envTenant && /^[a-z0-9-]+$/.test(envTenant)) {
    return envTenant;
  }

  return DEFAULT_TENANT_ID;
}

/**
 * Checks whether a Firestore document belongs to the active tenant.
 * Legacy documents without a `tenantId` field are seamlessly mapped to
 * `DEFAULT_TENANT_ID` ('paulistano') for 100% backward compatibility,
 * while strictly isolating any other tenant.
 */
export function matchesTenant(
  docTenantId: unknown,
  activeTenantId: string = DEFAULT_TENANT_ID
): boolean {
  const normalizedActive = (activeTenantId || DEFAULT_TENANT_ID).trim().toLowerCase();

  if (typeof docTenantId === 'string' && docTenantId.trim() !== '') {
    return docTenantId.trim().toLowerCase() === normalizedActive;
  }

  return normalizedActive === DEFAULT_TENANT_ID;
}

/**
 * Returns the tenant-scoped document ID in the `settings` collection
 * while preserving the `'delivery'` document ID for the default `'paulistano'` tenant.
 */
export function getDeliverySettingsDocId(tenantId: string = DEFAULT_TENANT_ID): string {
  const normalized = (tenantId || DEFAULT_TENANT_ID).trim().toLowerCase();
  return normalized === DEFAULT_TENANT_ID ? 'delivery' : `delivery_${normalized}`;
}

/**
 * Returns the tenant-scoped document ID for operating hours in the `settings` collection.
 */
export function getHoursSettingsDocId(tenantId: string = DEFAULT_TENANT_ID): string {
  const normalized = (tenantId || DEFAULT_TENANT_ID).trim().toLowerCase();
  return normalized === DEFAULT_TENANT_ID ? 'hours' : `hours_${normalized}`;
}

/**
 * Returns the tenant-scoped document ID for discount coupons in the `settings` collection.
 */
export function getCouponsSettingsDocId(tenantId: string = DEFAULT_TENANT_ID): string {
  const normalized = (tenantId || DEFAULT_TENANT_ID).trim().toLowerCase();
  return normalized === DEFAULT_TENANT_ID ? 'coupons' : `coupons_${normalized}`;
}

/**
 * Returns the tenant-scoped document ID for menu categories in the `settings` collection.
 */
export function getCategoriesSettingsDocId(tenantId: string = DEFAULT_TENANT_ID): string {
  const normalized = (tenantId || DEFAULT_TENANT_ID).trim().toLowerCase();
  return normalized === DEFAULT_TENANT_ID ? 'categories' : `categories_${normalized}`;
}

/**
 * Returns the tenant-scoped document ID for loyalty/cashback wallets in the `settings` collection.
 */
export function getLoyaltySettingsDocId(tenantId: string = DEFAULT_TENANT_ID): string {
  const normalized = (tenantId || DEFAULT_TENANT_ID).trim().toLowerCase();
  return normalized === DEFAULT_TENANT_ID ? 'loyalty' : `loyalty_${normalized}`;
}

/**
 * Returns the tenant-scoped document ID for customer post-sale feedbacks in the `settings` collection.
 */
export function getFeedbacksSettingsDocId(tenantId: string = DEFAULT_TENANT_ID): string {
  const normalized = (tenantId || DEFAULT_TENANT_ID).trim().toLowerCase();
  return normalized === DEFAULT_TENANT_ID ? 'feedbacks' : `feedbacks_${normalized}`;
}

/**
 * Returns the master document ID for Super Admin franchise registry and status in the `settings` collection.
 */
export function getFranchisesSettingsDocId(): string {
  return 'franchises_master';
}

export interface TenantSeoProfile {
  tenantId: string;
  storeName: string;
  tagline: string;
  description: string;
  phone: string;
  streetAddress: string;
  neighborhood: string;
  addressLocality: string;
  addressRegion: string;
  postalCode: string;
  country: string;
  latitude: number;
  longitude: number;
  primaryColor: string;
  coverImage: string;
  logoImage: string;
  priceRange: string;
  servesCuisine: string[];
  keywords: string[];
}

const TENANT_SEO_PROFILES: Record<string, TenantSeoProfile> = {
  [DEFAULT_TENANT_ID]: {
    tenantId: DEFAULT_TENANT_ID,
    storeName: 'Pizzaria e Sorveteria Paulistano',
    tagline: 'Pizzas Artesanais, Fogazzas, Esfihas e Açaí Premium',
    description:
      'Peça online na Pizzaria e Sorveteria Paulistano! Pizzas salgadas e doces com borda recheada, barca e roleta de açaí, sorvetes, fogazzas e esfihas com entrega rápida no Jardim Paulistano e região.',
    phone: '+55-11-3972-0000',
    streetAddress: 'Av. Ângelo Cristianini, 967',
    neighborhood: 'Jardim Paulistano',
    addressLocality: 'São Paulo',
    addressRegion: 'SP',
    postalCode: '02814-000',
    country: 'BR',
    latitude: -23.4628,
    longitude: -46.7052,
    primaryColor: '#ED1C24',
    coverImage: 'https://images.unsplash.com/photo-1595854341625-f33ee10dbf94?q=80&w=1200',
    logoImage: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?q=80&w=400',
    priceRange: '$$',
    servesCuisine: ['Pizza', 'Italiana', 'Esfihas', 'Fogazzas', 'Açaí', 'Sorveteria'],
    keywords: [
      'pizzaria paulistano',
      'sorveteria paulistano',
      'pizza jardim paulistano',
      'delivery pizza zona norte sp',
      'barca de açaí',
      'roleta de açaí',
      'cardápio digital pizzaria',
    ],
  },
};

function formatTenantDisplayName(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/**
 * Returns the SEO, Open Graph, and Local Business profile for the given tenantId,
 * with a white-label fallback for any custom tenant slug.
 */
export function getTenantSeoProfile(tenantId: string = DEFAULT_TENANT_ID): TenantSeoProfile {
  const normalized = (tenantId || DEFAULT_TENANT_ID).trim().toLowerCase();
  const existing = TENANT_SEO_PROFILES[normalized];
  if (existing) {
    return existing;
  }

  const displayName = `Pizzaria ${formatTenantDisplayName(normalized)}`;
  return {
    ...TENANT_SEO_PROFILES[DEFAULT_TENANT_ID],
    tenantId: normalized,
    storeName: displayName,
    tagline: `Cardápio Digital & Delivery Online — ${displayName}`,
    description: `Faça seu pedido online em ${displayName}. Pizzas artesanais, esfihas, açaí e bebidas com entrega rápida e pagamento via Pix.`,
    keywords: [
      displayName.toLowerCase(),
      'cardápio online',
      'delivery de pizza',
      'pedido online',
    ],
  };
}
