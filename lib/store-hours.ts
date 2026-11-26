import { DEFAULT_TENANT_ID } from './tenant';

export type StoreOperatingMode = 'auto' | 'open' | 'closed';

export type DayOfWeekKey =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export interface DaySchedule {
  day: DayOfWeekKey;
  label: string;
  enabled: boolean;
  openTime: string;
  closeTime: string;
}

export interface StoreHoursConfig {
  tenantId: string;
  mode: StoreOperatingMode;
  schedule: Record<DayOfWeekKey, DaySchedule>;
  updatedAt?: string;
}

export interface StoreStatusEvaluation {
  isOpen: boolean;
  mode: StoreOperatingMode;
  statusLabel: string;
  bannerMessage: string;
  todaySchedule: DaySchedule;
}

export const ORDERED_DAYS: { key: DayOfWeekKey; label: string; jsDay: number }[] = [
  { key: 'monday', label: 'Segunda-feira', jsDay: 1 },
  { key: 'tuesday', label: 'Terça-feira', jsDay: 2 },
  { key: 'wednesday', label: 'Quarta-feira', jsDay: 3 },
  { key: 'thursday', label: 'Quinta-feira', jsDay: 4 },
  { key: 'friday', label: 'Sexta-feira', jsDay: 5 },
  { key: 'saturday', label: 'Sábado', jsDay: 6 },
  { key: 'sunday', label: 'Domingo', jsDay: 0 },
];

const JS_DAY_TO_KEY: Record<number, DayOfWeekKey> = {
  0: 'sunday',
  1: 'monday',
  2: 'tuesday',
  3: 'wednesday',
  4: 'thursday',
  5: 'friday',
  6: 'saturday',
};

export function createDefaultStoreHours(tenantId: string = DEFAULT_TENANT_ID): StoreHoursConfig {
  const schedule = {} as Record<DayOfWeekKey, DaySchedule>;

  for (const item of ORDERED_DAYS) {
    schedule[item.key] = {
      day: item.key,
      label: item.label,
      enabled: item.key !== 'monday', // Terça a Domingo por padrão
      openTime: '18:00',
      closeTime: '23:30',
    };
  }

  return {
    tenantId,
    mode: 'auto',
    schedule,
  };
}

function isValidTimeFormat(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):([0-5]\d)$/.test(value.trim());
}

export function parseStoreHoursConfig(
  raw: unknown,
  tenantId: string = DEFAULT_TENANT_ID
): StoreHoursConfig {
  const fallback = createDefaultStoreHours(tenantId);
  if (!raw || typeof raw !== 'object') return fallback;

  const data = raw as Record<string, unknown>;
  const mode: StoreOperatingMode =
    data.mode === 'open' || data.mode === 'closed' || data.mode === 'auto'
      ? data.mode
      : 'auto';

  const rawSchedule =
    data.schedule && typeof data.schedule === 'object'
      ? (data.schedule as Record<string, unknown>)
      : {};

  const schedule = { ...fallback.schedule };

  for (const item of ORDERED_DAYS) {
    const dayRaw = rawSchedule[item.key];
    if (dayRaw && typeof dayRaw === 'object') {
      const d = dayRaw as Record<string, unknown>;
      schedule[item.key] = {
        day: item.key,
        label: item.label,
        enabled: typeof d.enabled === 'boolean' ? d.enabled : fallback.schedule[item.key].enabled,
        openTime: isValidTimeFormat(d.openTime)
          ? d.openTime.trim()
          : fallback.schedule[item.key].openTime,
        closeTime: isValidTimeFormat(d.closeTime)
          ? d.closeTime.trim()
          : fallback.schedule[item.key].closeTime,
      };
    }
  }

  return {
    tenantId: typeof data.tenantId === 'string' && data.tenantId.trim() ? data.tenantId : tenantId,
    mode,
    schedule,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
  };
}

function timeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number.parseInt(hStr ?? '0', 10);
  const m = Number.parseInt(mStr ?? '0', 10);
  return h * 60 + m;
}

export function evaluateStoreStatus(
  config: StoreHoursConfig,
  now: Date = new Date()
): StoreStatusEvaluation {
  const todayKey = JS_DAY_TO_KEY[now.getDay()] ?? 'tuesday';
  const todaySchedule = config.schedule[todayKey];

  if (config.mode === 'open') {
    return {
      isOpen: true,
      mode: 'open',
      statusLabel: 'Aberto agora',
      bannerMessage: 'Loja aberta para pedidos (Modo Manual).',
      todaySchedule,
    };
  }

  if (config.mode === 'closed') {
    return {
      isOpen: false,
      mode: 'closed',
      statusLabel: 'Loja Fechada',
      bannerMessage: todaySchedule.enabled
        ? `Loja Fechada no momento. Horário habitual hoje: ${todaySchedule.openTime} às ${todaySchedule.closeTime}.`
        : 'Loja Fechada no momento.',
      todaySchedule,
    };
  }

  // Automatic mode based on day & time window
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  if (todaySchedule.enabled) {
    const openMins = timeToMinutes(todaySchedule.openTime);
    const closeMins = timeToMinutes(todaySchedule.closeTime);

    const isWithinWindow =
      closeMins >= openMins
        ? currentMinutes >= openMins && currentMinutes <= closeMins
        : currentMinutes >= openMins || currentMinutes <= closeMins;

    if (isWithinWindow) {
      return {
        isOpen: true,
        mode: 'auto',
        statusLabel: `Aberto até ${todaySchedule.closeTime}`,
        bannerMessage: `Loja aberta • Fazendo entregas até ${todaySchedule.closeTime}`,
        todaySchedule,
      };
    }

    if (currentMinutes < openMins) {
      return {
        isOpen: false,
        mode: 'auto',
        statusLabel: `Fechado • Abrimos às ${todaySchedule.openTime}`,
        bannerMessage: `Loja Fechada no momento. Abrimos às ${todaySchedule.openTime}`,
        todaySchedule,
      };
    }
  }

  // Find next enabled day in the week
  const currentJsDay = now.getDay();
  for (let offset = 1; offset <= 7; offset++) {
    const nextJsDay = (currentJsDay + offset) % 7;
    const nextKey = JS_DAY_TO_KEY[nextJsDay];
    const nextSched = nextKey ? config.schedule[nextKey] : undefined;
    if (nextSched && nextSched.enabled) {
      const dayText = offset === 1 ? 'amanhã' : nextSched.label;
      return {
        isOpen: false,
        mode: 'auto',
        statusLabel: `Fechado • Abre ${dayText} às ${nextSched.openTime}`,
        bannerMessage: `Loja Fechada no momento. Abrimos ${dayText} às ${nextSched.openTime}`,
        todaySchedule,
      };
    }
  }

  return {
    isOpen: false,
    mode: 'auto',
    statusLabel: 'Loja Fechada',
    bannerMessage: 'Loja Fechada no momento.',
    todaySchedule,
  };
}
