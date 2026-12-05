// Cache do catálogo no navegador (localStorage).
//
// O cardápio lia a coleção inteira `products` (~294 documentos) a cada
// visita/recarregamento, e o listener em tempo real relia tudo de novo a
// cada mudança de categoria. Este módulo guarda os documentos brutos da
// coleção por 30 minutos: dentro do prazo, a página mostra o catálogo a
// partir do cache, sem nenhuma leitura no Firestore; só quando o cache
// vence (ou não existe) a coleção é lida novamente.
//
// O cache guarda os documentos brutos — e não os produtos já interpretados
// — para que a interpretação (slug da categoria, normalização e dedup)
// continue sendo feita com as categorias vigentes no momento, exatamente
// como antes. Nada aqui toca em pedidos, regras do Firestore ou
// configurações do Firebase.

export const CATALOG_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutos

const CATALOG_CACHE_VERSION = 3;

export interface CachedCatalogDoc {
  id: string;
  data: Record<string, unknown>;
}

function catalogCacheKey(tenantId: string): string {
  return `paulistano_catalog_cache_v${CATALOG_CACHE_VERSION}:${tenantId}`;
}

function isCachedCatalogDoc(value: unknown): value is CachedCatalogDoc {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const doc = value as Record<string, unknown>;
  if (typeof doc.id !== 'string' || !doc.id.trim()) return false;
  if (!doc.data || typeof doc.data !== 'object' || Array.isArray(doc.data)) return false;
  return true;
}

/**
 * Lê os documentos do catálogo guardados no navegador.
 * Retorna `null` quando não há cache, quando ele venceu ou está corrompido.
 */
export function readCachedCatalogDocs(tenantId: string): CachedCatalogDoc[] | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(catalogCacheKey(tenantId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      version?: unknown;
      tenantId?: unknown;
      savedAt?: unknown;
      docs?: unknown;
    };
    if (parsed.version !== CATALOG_CACHE_VERSION) return null;
    if (parsed.tenantId !== tenantId) return null;
    if (typeof parsed.savedAt !== 'number' || !Number.isFinite(parsed.savedAt)) return null;
    if (Date.now() - parsed.savedAt > CATALOG_CACHE_TTL_MS) return null;
    if (!Array.isArray(parsed.docs) || parsed.docs.length === 0) return null;
    if (!parsed.docs.every(isCachedCatalogDoc)) return null;
    return parsed.docs;
  } catch {
    return null;
  }
}

/**
 * Guarda os documentos brutos da coleção `products` no navegador.
 * Falhas de gravação são ignoradas (ex.: modo privado ou quota do
 * navegador): sem cache, o catálogo continua sendo lido do Firestore.
 */
export function writeCachedCatalogDocs(tenantId: string, docs: CachedCatalogDoc[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      catalogCacheKey(tenantId),
      JSON.stringify({ version: CATALOG_CACHE_VERSION, tenantId, savedAt: Date.now(), docs })
    );
  } catch {
    // Cache é opcional: a leitura do Firestore continua funcionando sem ele.
  }
}
