import { addDoc, collection } from 'firebase/firestore';

import { db } from '@/lib/firebase';

/**
 * Erro devolvido pela validação do pedido no servidor (/api/orders).
 * A mensagem já é adequada para exibição ao cliente (ex.: cupom inválido
 * para este pedido, total divergente), por isso o checkout a exibe
 * diretamente em vez de uma mensagem genérica.
 */
export class OrderValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OrderValidationError';
  }
}

const SERVER_VALIDATION_NOT_CONFIGURED = 'SERVER_VALIDATION_NOT_CONFIGURED';

/**
 * Remove campos `undefined` (inclusive aninhados) antes de gravar direto
 * no Firestore. O SDK do Firestore rejeita valores `undefined` — e o
 * pedido montado no checkout tem campos opcionais (phone,
 * deliveryAddress, deliveryRule, notes etc.) que ficam `undefined` quando
 * não informados. Sem esta limpeza, a gravação direta legada falhava
 * sempre, mesmo com as regras permitindo a criação do pedido.
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => stripUndefined(item)) as T;
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, fieldValue]) => fieldValue !== undefined)
        .map(([key, fieldValue]) => [key, stripUndefined(fieldValue)]),
    ) as T;
  }
  return value;
}

/**
 * Envia o pedido para validação no servidor (POST /api/orders) e retorna o
 * id do pedido gravado.
 *
 * O servidor recalcula subtotal, cupom (incluindo primeira compra e 1 uso
 * por mês por cliente), frete e cashback a partir do Firestore e só então
 * grava o pedido — o total calculado no cliente nunca é aceito sem
 * revalidação.
 *
 * Enquanto a validação no servidor não estiver configurada (a conta de
 * serviço do Firebase ainda não foi cadastrada na Vercel — variável
 * FIREBASE_SERVICE_ACCOUNT_JSON; veja docs/ADMIN_SETUP.md), a rota responde
 * 503 e o pedido é gravado direto no Firestore, como antes (modo legado).
 * Erros de validação do servidor (400) abortam o pedido e chegam ao
 * cliente; falha de rede na chamada à rota, resposta 503 e erro do servidor
 * (5xx — por exemplo, quota do Firestore esgotada) também usam o modo
 * legado, para que o pedido não seja perdido quando a validação não
 * consegue nem ser executada.
 */
export async function submitOrder(orderData: Record<string, unknown>): Promise<string> {
  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderData),
    });
    const data = (await res.json().catch(() => ({}))) as {
      orderId?: unknown;
      error?: unknown;
      code?: unknown;
    };

    if (res.ok && typeof data.orderId === 'string' && data.orderId) {
      return data.orderId;
    }

    if (res.status === 503 && data.code === SERVER_VALIDATION_NOT_CONFIGURED) {
      console.warn(
        '[checkout] Validação de pedidos no servidor não configurada; usando gravação direta legada. Veja docs/ADMIN_SETUP.md.'
      );
      // O catch abaixo grava o pedido direto no Firestore (modo legado).
      // Sem este throw, a função retornava undefined e o pedido era perdido.
      throw new Error(SERVER_VALIDATION_NOT_CONFIGURED);
    } else if (res.status >= 500) {
      // Erro do servidor sem validação (ex.: 500 sem JSON quando a quota
      // do Firestore estoura): a validação nem chegou a rejeitar o pedido,
      // então o catch abaixo usa o modo legado em vez de exibir o erro
      // genérico de validação.
      console.warn(
        '[checkout] /api/orders respondeu com erro do servidor; usando gravação direta legada.',
        res.status
      );
      throw new Error(`SERVER_ERROR_${res.status}`);
    } else {
      throw new OrderValidationError(
        typeof data.error === 'string' && data.error
          ? data.error
          : 'Não foi possível validar o pedido no servidor. Tente novamente.'
      );
    }
  } catch (err) {
    if (err instanceof OrderValidationError) throw err;

    console.warn('[checkout] API /api/orders indisponível; usando gravação direta legada.', err);
    try {
      const docRef = await addDoc(collection(db, 'orders'), stripUndefined(orderData));
      return docRef.id;
    } catch (error) {
      console.error('[checkout] Erro na gravação direta legada do pedido:', error);
      throw new Error(
        'Não foi possível registrar seu pedido. Seu carrinho foi mantido — tente novamente.'
      );
    }
  }
}
