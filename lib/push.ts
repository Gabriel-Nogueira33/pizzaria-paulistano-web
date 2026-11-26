export type PushPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

export interface OrderPushPayload {
  orderId: string;
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

const PUSH_OPT_IN_STORAGE_KEY = 'paulistano_push_opt_in_v1';

export function getPushPermissionState(): PushPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function isPushOptedIn(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(PUSH_OPT_IN_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setPushOptedIn(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PUSH_OPT_IN_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage write error
  }
}

/**
 * Dispatches a native notification through the active Service Worker (`self.registration.showNotification`)
 * with a fallback to the standard `Notification` constructor.
 */
export async function sendOrderPushNotification(
  payload: OrderPushPayload
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }

  if (Notification.permission !== 'granted') {
    return false;
  }

  const notificationOptions: NotificationOptions = {
    body: payload.body,
    icon: '/icon-192.svg',
    badge: '/icon-192.svg',
    tag: payload.tag || `order-${payload.orderId}`,
    data: {
      url: payload.url || '/?source=push-tracking',
      orderId: payload.orderId,
    },
  };

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration('/');
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(payload.title, notificationOptions);
        return true;
      }
      if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({
          type: 'SHOW_ORDER_NOTIFICATION',
          payload: {
            title: payload.title,
            ...notificationOptions,
          },
        });
        return true;
      }
    }
  } catch {
    // Fallback to direct Notification API below
  }

  try {
    new Notification(payload.title, notificationOptions);
    return true;
  } catch {
    return false;
  }
}

/**
 * Requests browser Notification permission (`Notification.requestPermission`),
 * ensures the Service Worker is registered, and sends an initial confirmation push.
 */
export async function requestPushNotificationPermission(
  orderId?: string
): Promise<PushPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }

  try {
    if ('serviceWorker' in navigator) {
      await navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      setPushOptedIn(true);
      const shortId = orderId ? orderId.slice(-5).toUpperCase() : 'ATIVO';
      await sendOrderPushNotification({
        orderId: orderId || 'welcome',
        title: `🔔 Alertas Ativados • Pedido #${shortId}`,
        body: 'Você será notificado assim que seu pedido entrar em preparo ou sair para entrega!',
        tag: `push-welcome-${shortId}`,
      });
    }
    return permission;
  } catch {
    return getPushPermissionState();
  }
}

/**
 * Builds the localized push notification title and message when a KDS status transition occurs.
 */
export function buildOrderStatusPushPayload(
  orderId: string,
  status: 'pending' | 'preparing' | 'out_for_delivery' | 'delivered' | 'cancelled',
  courierName?: string
): OrderPushPayload {
  const shortId = orderId.slice(-5).toUpperCase();

  switch (status) {
    case 'preparing':
      return {
        orderId,
        title: `🍕 Pedido #${shortId} em Preparo!`,
        body: 'Nossa cozinha já está preparando seu pedido no forno e bancada.',
        tag: `order-${orderId}-preparing`,
      };
    case 'out_for_delivery':
      return {
        orderId,
        title: `🛵 Pedido #${shortId} Saiu para Entrega!`,
        body: courierName
          ? `Seu pedido saiu da loja com o entregador ${courierName} e está a caminho!`
          : 'Seu pedido acabou de sair da loja e está a caminho do seu endereço!',
        tag: `order-${orderId}-delivering`,
      };
    case 'delivered':
      return {
        orderId,
        title: `✅ Pedido #${shortId} Entregue! Bom apetite!`,
        body: 'Seu pedido foi concluído! Toque para avaliar sua experiência com estrelas.',
        tag: `order-${orderId}-delivered`,
      };
    case 'cancelled':
      return {
        orderId,
        title: `⚠️ Atualização no Pedido #${shortId}`,
        body: 'O status do seu pedido foi atualizado pela loja. Toque para conferir.',
        tag: `order-${orderId}-cancelled`,
      };
    default:
      return {
        orderId,
        title: `📋 Pedido #${shortId} Recebido!`,
        body: 'Acompanhe o progresso do seu pedido em tempo real.',
        tag: `order-${orderId}-pending`,
      };
  }
}
