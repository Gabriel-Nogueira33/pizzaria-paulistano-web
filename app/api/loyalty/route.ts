/**
 * GET /api/loyalty?tenantId=<tenant>&customerKey=<chave>
 *
 * Devolve a carteira de fidelidade de um único cliente (saldo de
 * cashback, pontos e total de pedidos), lida com o Admin SDK. O cliente
 * usava `onSnapshot` público no documento de fidelidade; com as regras
 * endurecidas, essa leitura passa a ser feita aqui, sem expor as
 * carteiras dos outros clientes.
 *
 * Sem a conta de serviço configurada, responde 503 com
 * `code: 'SERVER_VALIDATION_NOT_CONFIGURED'` e o cliente usa o cache
 * local como fallback. Sem carteira para a chave, devolve `{ wallet: null }`.
 */
import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebase-admin';
import { DEFAULT_TENANT_ID, getLoyaltySettingsDocId } from '@/lib/tenant';
import { normalizeCustomerKey, parseLoyaltyWallets } from '@/lib/loyalty';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const db = getAdminDb();
  if (!db) {
    return NextResponse.json(
      {
        error: 'Validação no servidor não configurada.',
        code: 'SERVER_VALIDATION_NOT_CONFIGURED',
      },
      { status: 503 },
    );
  }

  const url = new URL(req.url);
  const tenantId = url.searchParams.get('tenantId')?.trim() || DEFAULT_TENANT_ID;
  const customerKey = normalizeCustomerKey(url.searchParams.get('customerKey') ?? '');
  if (!customerKey) {
    return NextResponse.json(
      { error: 'Informe o telefone ou CPF do cliente.' },
      { status: 400 },
    );
  }

  const snap = await db
    .collection('settings')
    .doc(getLoyaltySettingsDocId(tenantId))
    .get();
  const wallets = parseLoyaltyWallets(
    snap.exists ? (snap.data()?.wallets as unknown) : {},
    tenantId,
  );
  const wallet = wallets[customerKey] ?? null;
  return NextResponse.json({ wallet });
}
