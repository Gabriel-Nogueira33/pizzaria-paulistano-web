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
 * Envia o pedido para validação no servidor (POST /api/orders) e retorna o
 * id do pedido gravado.
 *
 * O servidor recalcula subtotal, cupom (incluindo primeira compra e 1 uso
 * por mês por cliente), frete e cashback a partir do Firestore e só então
 * grava o pedido — o total calculado no cliente nunca é aceito sem
 * revalidação.
 *
 * Enquanto a validação no servidor não estiver configurada (a conta de
 * serviço do Firebase ainda não foi cadastrada no Netlify — variável
 * FIREBASE_SERVICE_ACCOUNT_JSON; veja docs/ADMIN_SETUP.md), a rota responde
 * 503 e o pedido é gravado direto no Firestore, como antes (modo legado).
 * Erros de validação do servidor (400) abortam o pedido e chegam ao
 * cliente; falha de rede na chamada à rota também usa o modo legado.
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
  }
  try {
    const docRef = await addDoc(collection(db, 'orders'), orderData);
    return docRef.id;
  } catch (error) {
    console.error('[checkout] Erro na gravação direta legada do pedido:', error);
    throw new Error(
      'Não foi possível registrar seu pedido. Seu carrinho foi mantido — tente novamente.'
    );
  }
}
