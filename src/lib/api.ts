// Created: 15:43 09-Dec-2026
// Updated: 12:35 29-Dec-2026
import { assetUrl } from './assets';
import { DEFAULT_DAILY_MENU, type DailyMenu } from './dailyMenu';
import {
  fetchStaticDailyMenu,
  getStoredGhToken,
  publishDailyMenuToGitHub,
  staticApi,
} from './staticBackend';

export type QuizCategory = 'caqueta' | 'futbol';

export interface RestaurantConfig {
  restaurantName: string;
  city: string;
  address: string;
  phone: string;
  secondsPerQuestion: number;
  questionsPerAttempt: number;
  strictAnticheat: boolean;
  maxDailyWinners: number;
  winnersToday: number;
  remainingSpots: number;
  attemptsToday: number;
  contestEnabled: boolean;
  jornada: string;
  questionCounts: {
    caqueta?: number;
    futbol?: number;
  };
}

export interface PublicQuestion {
  id: number;
  step: number;
  totalSteps: number;
  category: 'caqueta' | 'futbol';
  categoryLabel: string;
  prompt: string;
  options: string[];
  difficulty: string;
  secondsLimit: number;
}

export interface ContestStatusResponse {
  participated: boolean;
  jornada: string;
  attemptId?: string;
  status?: 'in_progress' | 'won' | 'lost' | 'expired';
  category?: QuizCategory;
  disqualified?: boolean;
  cheatReason?: string | null;
  totalElapsedMs?: number;
  completedSteps?: number;
  totalSteps?: number;
  awaitingNext?: boolean;
  participantName?: string;
  mesa?: string;
  voucherCode?: string | null;
  redeemedAt?: string | null;
  completedAt?: string | null;
  activeQuestion?: PublicQuestion | null;
}

export interface MenuItem {
  id: number;
  category: string;
  name: string;
  description: string;
  price_cop: number;
  prep_minutes: number;
  badge: string | null;
  image_url: string;
  available: number;
  sort_order: number;
}

export interface OrderRecord {
  id: number;
  orderCode: string;
  mesa: string;
  customerName: string;
  customerPhone?: string;
  notes?: string;
  items: Array<{
    id: number;
    name: string;
    price_cop: number;
    quantity: number;
    subtotal: number;
    note?: string;
  }>;
  totalCop: number;
  status: 'recibido' | 'en_cocina' | 'listo' | 'entregado';
  createdAt: string;
}

export interface AdminQuestion {
  id: number;
  category: 'caqueta' | 'futbol';
  prompt: string;
  options: string[];
  correctIndex: number;
  difficulty: 'facil' | 'media' | 'dificil';
  fact: string;
  active: boolean;
  timesShown: number;
  timesCorrect: number;
  createdAt: string;
}

export interface AdminDashboard {
  jornada: string;
  settings: {
    restaurantName: string;
    city: string;
    address: string;
    phone: string;
    secondsPerQuestion: number;
    maxDailyWinners: number;
    contestEnabled: boolean;
    strictAnticheat: boolean;
  };
  kpis: {
    attemptsToday: number;
    winnersToday: number;
    redeemedToday: number;
    pendingRedemption: number;
    activeOrders: number;
  };
  categoryStats: Array<{
    category: 'caqueta' | 'futbol';
    total_questions: number;
    active_questions: number;
    total_shown: number;
    total_correct: number;
  }>;
  attempts: Array<{
    id: string;
    participantName: string;
    participantDoc: string;
    mesa: string;
    origen: string;
    category: QuizCategory;
    cheatReason: string | null;
    totalElapsedMs: number;
    status: string;
    voucherCode: string | null;
    createdAt: string;
    completedAt: string | null;
    redeemedAt: string | null;
  }>;
}

export function formatCOP(value: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value);
}

export function getOrCreateDeviceToken(): string {
  const key = 'amazon_food_device_token';
  try {
    const existing = localStorage.getItem(key);
    if (existing && existing.length >= 8) return existing;
    const generated =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `amz-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(key, generated);
    return generated;
  } catch {
    return `amz-mem-${Math.random().toString(36).slice(2, 12)}`;
  }
}

export function getSavedLastAttempt(): { doc?: string; orderCode?: string } {
  try {
    const raw = localStorage.getItem('amazon_food_guest');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveGuestMeta(patch: { doc?: string; name?: string; orderCode?: string }) {
  try {
    const current = getSavedLastAttempt();
    localStorage.setItem('amazon_food_guest', JSON.stringify({ ...current, ...patch }));
  } catch {
    // ignore storage quota errors
  }
}

export function readTableParams() {
  const params = new URLSearchParams(window.location.search);
  const mesa = params.get('mesa')?.trim() || '';
  const origenRaw = (params.get('origen') || 'qr').toLowerCase();
  const origen: 'qr' | 'nfc' = origenRaw === 'nfc' ? 'nfc' : 'qr';
  const introMode = (params.get('intro') || '').toLowerCase();
  return { mesa, origen, introMode };
}

// Auto-detect static hosting (e.g. GitHub Pages) vs Node/Express backend
let staticModeFlag =
  typeof window !== 'undefined' && window.location.hostname.endsWith('github.io');

export function isStaticMode(): boolean {
  return staticModeFlag;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Error ${res.status}`);
  }
  return data as T;
}

export const api = {
  getConfig: async (): Promise<RestaurantConfig> => {
    if (staticModeFlag) return staticApi.getConfig();
    try {
      const cfg = await request<RestaurantConfig>('/api/config');
      return cfg;
    } catch {
      staticModeFlag = true;
      return staticApi.getConfig();
    }
  },
  getDailyMenu: async (): Promise<DailyMenu> => {
    if (staticModeFlag) return fetchStaticDailyMenu();
    try {
      const data = await request<DailyMenu>('/api/menu-hoy');
      return { ...DEFAULT_DAILY_MENU, ...data };
    } catch {
      return fetchStaticDailyMenu();
    }
  },
  adminSaveDailyMenu: async (
    pin: string,
    menu: DailyMenu
  ): Promise<{ ok: boolean; mode: 'server' | 'github' | 'local-only' }> => {
    if (staticModeFlag) {
      const mode = await publishDailyMenuToGitHub(menu, getStoredGhToken());
      return { ok: true, mode };
    }
    await request<{ ok: boolean }>('/api/admin/menu-hoy', {
      method: 'PUT',
      headers: { 'x-admin-pin': pin },
      body: JSON.stringify(menu),
    });
    return { ok: true, mode: 'server' };
  },
  getContestStatus: async (deviceToken: string, doc?: string) => {
    if (staticModeFlag) return staticApi.getContestStatus(deviceToken, doc);
    const qs = new URLSearchParams({ deviceToken });
    if (doc) qs.set('doc', doc);
    return request<ContestStatusResponse>(`/api/contest/status?${qs.toString()}`);
  },
  startContest: async (payload: {
    participantName: string;
    participantDoc: string;
    deviceToken: string;
    category: QuizCategory;
    mesa: string;
    origen: string;
  }) => {
    if (staticModeFlag) return staticApi.startContest(payload);
    return request<{
      attemptId: string;
      jornada: string;
      category: QuizCategory;
      question: PublicQuestion;
    }>('/api/contest/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  nextQuestion: async (attemptId: string) => {
    if (staticModeFlag) return staticApi.nextQuestion(attemptId);
    return request<{ question: PublicQuestion }>('/api/contest/next', {
      method: 'POST',
      body: JSON.stringify({ attemptId }),
    });
  },
  reportViolation: async (attemptId: string, reason: string) => {
    if (staticModeFlag) return staticApi.reportViolation(attemptId, reason);
    return request<{ disqualified: boolean; reason?: string; status?: string }>('/api/contest/violation', {
      method: 'POST',
      body: JSON.stringify({ attemptId, reason }),
    });
  },
  answerQuestion: async (payload: { attemptId: string; selectedIndex: number }) => {
    if (staticModeFlag) return staticApi.answerQuestion(payload);
    return request<{
      correct: boolean;
      timedOut?: boolean;
      quotaExhausted?: boolean;
      status: 'in_progress' | 'won' | 'lost' | 'expired';
      correctOptionIndex?: number;
      fact: string;
      completedSteps?: number;
      totalSteps?: number;
      voucherCode?: string;
      participantName?: string;
      mesa?: string;
      category?: QuizCategory;
      totalElapsedMs?: number;
      completedAt?: string;
    }>('/api/contest/answer', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getMenu: async () => {
    if (staticModeFlag) return staticApi.getMenu();
    const res = await request<{ items: MenuItem[] }>('/api/menu');
    return {
      items: res.items.map((item) => ({ ...item, image_url: assetUrl(item.image_url) })),
    };
  },
  createOrder: async (payload: {
    mesa: string;
    customerName: string;
    customerPhone?: string;
    notes?: string;
    items: Array<{ id: number; quantity: number; note?: string }>;
  }) => {
    if (staticModeFlag) return staticApi.createOrder(payload);
    return request<OrderRecord>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getOrder: async (orderCode: string) => {
    if (staticModeFlag) return staticApi.getOrder(orderCode);
    return request<OrderRecord>(`/api/orders/${encodeURIComponent(orderCode)}`);
  },

  // Admin
  adminAuth: async (pin: string) => {
    if (staticModeFlag) return staticApi.adminAuth(pin);
    return request<{ ok: boolean }>('/api/admin/auth', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    });
  },
  adminDashboard: async (pin: string) => {
    if (staticModeFlag) return staticApi.adminDashboard();
    return request<AdminDashboard>('/api/admin/dashboard', {
      headers: { 'x-admin-pin': pin },
    });
  },
  adminLookupVoucher: async (pin: string, code: string) => {
    if (staticModeFlag) throw new Error('El canje centralizado requiere servidor conectado.');
    return request<{
      voucherCode: string;
      participantName: string;
      participantDoc: string;
      mesa: string;
      jornada: string;
      completedAt: string;
      redeemedAt: string | null;
      redeemedBy: string | null;
    }>(`/api/admin/vouchers/${encodeURIComponent(code)}`, {
      headers: { 'x-admin-pin': pin },
    });
  },
  adminRedeemVoucher: async (pin: string, code: string, redeemedBy: string) => {
    if (staticModeFlag) throw new Error('El canje centralizado requiere servidor conectado.');
    return request<{ ok: boolean; redeemedAt: string }>(`/api/admin/vouchers/${encodeURIComponent(code)}/redeem`, {
      method: 'POST',
      headers: { 'x-admin-pin': pin },
      body: JSON.stringify({ redeemedBy }),
    });
  },
  adminQuestions: async (pin: string, category?: string) => {
    if (staticModeFlag) return staticApi.adminQuestions();
    const qs = category ? `?category=${encodeURIComponent(category)}` : '';
    return request<{ questions: AdminQuestion[] }>(`/api/admin/questions${qs}`, {
      headers: { 'x-admin-pin': pin },
    });
  },
  adminCreateQuestion: async (
    pin: string,
    payload: {
      category: 'caqueta' | 'futbol';
      prompt: string;
      options: string[];
      correctIndex: number;
      difficulty: 'facil' | 'media' | 'dificil';
      fact: string;
    }
  ) => {
    if (staticModeFlag) throw new Error('Editar el banco de preguntas requiere servidor activo.');
    return request<{ id: number }>('/api/admin/questions', {
      method: 'POST',
      headers: { 'x-admin-pin': pin },
      body: JSON.stringify(payload),
    });
  },
  adminUpdateQuestion: async (
    pin: string,
    id: number,
    payload: Partial<{
      category: 'caqueta' | 'futbol';
      prompt: string;
      options: string[];
      correctIndex: number;
      difficulty: 'facil' | 'media' | 'dificil';
      fact: string;
      active: boolean;
    }>
  ) => {
    if (staticModeFlag) throw new Error('Editar el banco de preguntas requiere servidor activo.');
    return request<{ ok: boolean }>(`/api/admin/questions/${id}`, {
      method: 'PUT',
      headers: { 'x-admin-pin': pin },
      body: JSON.stringify(payload),
    });
  },
  adminDeleteQuestion: async (pin: string, id: number) => {
    if (staticModeFlag) throw new Error('Editar el banco de preguntas requiere servidor activo.');
    return request<{ ok: boolean }>(`/api/admin/questions/${id}`, {
      method: 'DELETE',
      headers: { 'x-admin-pin': pin },
    });
  },
  adminOrders: async (pin: string) => {
    if (staticModeFlag) return staticApi.adminOrders();
    return request<{ orders: OrderRecord[] }>('/api/admin/orders', {
      headers: { 'x-admin-pin': pin },
    });
  },
  adminUpdateOrderStatus: async (pin: string, id: number, status: OrderRecord['status']) => {
    if (staticModeFlag) throw new Error('En modo nube los pedidos se gestionan directo en WhatsApp.');
    return request<{ ok: boolean }>(`/api/admin/orders/${id}/status`, {
      method: 'PATCH',
      headers: { 'x-admin-pin': pin },
      body: JSON.stringify({ status }),
    });
  },
  adminUpdateSettings: async (
    pin: string,
    payload: Partial<{
      restaurantName: string;
      city: string;
      address: string;
      phone: string;
      secondsPerQuestion: number;
      maxDailyWinners: number;
      contestEnabled: boolean;
      strictAnticheat: boolean;
    }>
  ) => {
    if (staticModeFlag) return staticApi.adminUpdateSettings(payload);
    return request<{ ok: boolean }>('/api/admin/settings', {
      method: 'PUT',
      headers: { 'x-admin-pin': pin },
      body: JSON.stringify(payload),
    });
  },
  adminResetJornada: async (pin: string) => {
    if (staticModeFlag) return staticApi.adminResetJornada();
    return request<{ ok: boolean; jornada: string }>('/api/admin/reset-jornada', {
      method: 'POST',
      headers: { 'x-admin-pin': pin },
    });
  },
};
