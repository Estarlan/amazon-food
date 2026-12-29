// Created: 12:35 29-Dec-2026
/** Always-on cloud/static fallback when hosted on GitHub Pages without an Express backend. */
import seedData from '../data/seed-data.json';
import { assetUrl } from './assets';
import {
  DEFAULT_DAILY_MENU,
  getBogotaDateStr,
  GITHUB_MENU_BRANCH,
  GITHUB_MENU_PATH,
  GITHUB_MENU_REPO,
  GITHUB_RAW_MENU_URL,
  type DailyMenu,
} from './dailyMenu';
import type {
  AdminDashboard,
  AdminQuestion,
  ContestStatusResponse,
  MenuItem,
  OrderRecord,
  PublicQuestion,
  QuizCategory,
  RestaurantConfig,
} from './api';

const KEY_ATTEMPTS = 'amz_static_attempts_v1';
const KEY_ORDERS = 'amz_static_orders_v1';
const KEY_SETTINGS = 'amz_static_settings_v1';
const KEY_LOCAL_MENU = 'amz_static_daily_menu_v1';
const KEY_GH_TOKEN = 'amz_gh_token';

interface StaticAttempt {
  id: string;
  jornada: string;
  participantName: string;
  participantDoc: string;
  deviceToken: string;
  mesa: string;
  origen: string;
  category: QuizCategory;
  questionIds: number[];
  permutations: number[][];
  currentIndex: number;
  questionStartedAt: number;
  totalElapsedMs: number;
  status: 'in_progress' | 'won' | 'lost' | 'expired';
  cheatReason: string | null;
  voucherCode: string | null;
  createdAt: string;
  completedAt: string | null;
  redeemedAt: string | null;
  redeemedBy: string | null;
}

const DEFAULT_CFG = {
  restaurantName: 'Amazon Food',
  city: 'Florencia, Caquetá',
  address: 'Carrera 14 # 11 H - 57, Barrio La Bocana',
  phone: '3112882935',
  secondsPerQuestion: 12,
  questionsPerAttempt: 4,
  strictAnticheat: true,
  maxDailyWinners: 10,
  contestEnabled: true,
  adminPin: '2026',
  jornadaOverride: '',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

function getSettings() {
  return { ...DEFAULT_CFG, ...readJson<Partial<typeof DEFAULT_CFG>>(KEY_SETTINGS, {}) };
}

function getJornada() {
  const s = getSettings();
  const base = getBogotaDateStr();
  return s.jornadaOverride ? `${base}-${s.jornadaOverride}` : base;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeVoucher(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part = '';
  for (let i = 0; i < 4; i += 1) part += chars[Math.floor(Math.random() * chars.length)];
  return `AMZ-${part}-CAQ`;
}

function toPublicQuestion(
  q: (typeof seedData.questions)[number],
  perm: number[],
  stepIndex: number,
  totalSteps: number,
  secondsLimit: number
): PublicQuestion {
  return {
    id: q.id,
    step: stepIndex + 1,
    totalSteps,
    category: q.category as QuizCategory,
    categoryLabel:
      q.category === 'caqueta' ? 'Cultura General del Caquetá' : 'Deporte y Fútbol Colombiano',
    prompt: q.prompt,
    options: perm.map((idx) => q.options[idx]),
    difficulty: q.difficulty,
    secondsLimit,
  };
}

export function getStoredGhToken(): string {
  try {
    return localStorage.getItem(KEY_GH_TOKEN) || '';
  } catch {
    return '';
  }
}

export function setStoredGhToken(token: string): void {
  try {
    if (token.trim()) {
      localStorage.setItem(KEY_GH_TOKEN, token.trim());
    } else {
      localStorage.removeItem(KEY_GH_TOKEN);
    }
  } catch {
    // ignore
  }
}

export async function fetchStaticDailyMenu(): Promise<DailyMenu> {
  // 1) Try live GitHub raw JSON first (updates within seconds without rebuilding Pages!)
  try {
    const res = await fetch(`${GITHUB_RAW_MENU_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as DailyMenu;
      if (data && typeof data.sopa === 'string') return { ...DEFAULT_DAILY_MENU, ...data };
    }
  } catch {
    // fallback below
  }
  // 2) Try local draft on this phone if edited without token
  const localDraft = readJson<DailyMenu | null>(KEY_LOCAL_MENU, null);
  if (localDraft && typeof localDraft.sopa === 'string') return { ...DEFAULT_DAILY_MENU, ...localDraft };
  // 3) Bundled copy inside dist/
  try {
    const res = await fetch(`${assetUrl('menu-hoy.json')}?t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as DailyMenu;
      return { ...DEFAULT_DAILY_MENU, ...data };
    }
  } catch {
    // fallback default
  }
  return DEFAULT_DAILY_MENU;
}

export async function publishDailyMenuToGitHub(
  menu: DailyMenu,
  token: string
): Promise<'github' | 'local-only'> {
  writeJson(KEY_LOCAL_MENU, menu);
  const cleanToken = token.trim();
  if (!cleanToken) return 'local-only';

  const apiUrl = `https://api.github.com/repos/${GITHUB_MENU_REPO}/contents/${GITHUB_MENU_PATH}`;
  let sha: string | undefined;
  const getRes = await fetch(`${apiUrl}?ref=${GITHUB_MENU_BRANCH}`, {
    headers: {
      Authorization: `Bearer ${cleanToken}`,
      Accept: 'application/vnd.github+json',
    },
  });
  if (getRes.ok) {
    const meta = (await getRes.json()) as { sha?: string };
    sha = meta.sha;
  } else if (getRes.status !== 404) {
    throw new Error(`No se pudo leer GitHub (HTTP ${getRes.status}). Revisa la llave.`);
  }

  const jsonBytes = new TextEncoder().encode(JSON.stringify(menu, null, 2) + '\n');
  let binary = '';
  for (const b of jsonBytes) binary += String.fromCharCode(b);
  const contentB64 = btoa(binary);

  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${cleanToken}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: `chore: actualizar menu del dia ${menu.updatedAt}`,
      content: contentB64,
      branch: GITHUB_MENU_BRANCH,
      ...(sha ? { sha } : {}),
    }),
  });

  if (!putRes.ok) {
    const err = await putRes.json().catch(() => ({}));
    throw new Error(
      (err as { message?: string }).message || `Error publicando en GitHub (HTTP ${putRes.status}).`
    );
  }
  return 'github';
}

export const staticApi = {
  getConfig(): RestaurantConfig {
    const s = getSettings();
    const jornada = getJornada();
    const attempts = readJson<StaticAttempt[]>(KEY_ATTEMPTS, []).filter((a) => a.jornada === jornada);
    const winnersToday = attempts.filter((a) => a.status === 'won').length;
    return {
      restaurantName: s.restaurantName,
      city: s.city,
      address: s.address,
      phone: s.phone,
      secondsPerQuestion: s.secondsPerQuestion,
      questionsPerAttempt: s.questionsPerAttempt,
      strictAnticheat: s.strictAnticheat,
      maxDailyWinners: s.maxDailyWinners,
      winnersToday,
      remainingSpots: Math.max(0, s.maxDailyWinners - winnersToday),
      attemptsToday: attempts.length,
      contestEnabled: s.contestEnabled,
      jornada,
      questionCounts: {
        caqueta: seedData.questions.filter((q) => q.category === 'caqueta').length,
        futbol: seedData.questions.filter((q) => q.category === 'futbol').length,
      },
    };
  },

  getMenu(): { items: MenuItem[] } {
    return {
      items: (seedData.menuItems as MenuItem[]).map((item) => ({
        ...item,
        image_url: assetUrl(item.image_url),
      })),
    };
  },

  getContestStatus(deviceToken: string, doc?: string): ContestStatusResponse {
    const jornada = getJornada();
    const normDoc = (doc || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const attempts = readJson<StaticAttempt[]>(KEY_ATTEMPTS, []).filter((a) => a.jornada === jornada);
    const found =
      (normDoc && attempts.find((a) => a.participantDoc === normDoc)) ||
      attempts.find((a) => a.deviceToken === deviceToken);
    if (!found) return { participated: false, jornada };

    const s = getSettings();
    let activeQuestion: PublicQuestion | null = null;
    if (found.status === 'in_progress' && found.questionStartedAt > 0) {
      const q = seedData.questions.find((x) => x.id === found.questionIds[found.currentIndex]);
      if (q) {
        const rem = Math.max(1, Math.ceil(s.secondsPerQuestion - (Date.now() - found.questionStartedAt) / 1000));
        activeQuestion = toPublicQuestion(q, found.permutations[found.currentIndex], found.currentIndex, found.questionIds.length, rem);
      }
    }
    return {
      participated: true,
      jornada,
      attemptId: found.id,
      status: found.status,
      category: found.category,
      disqualified: Boolean(found.cheatReason),
      cheatReason: found.cheatReason,
      totalElapsedMs: found.totalElapsedMs,
      completedSteps: found.currentIndex,
      totalSteps: found.questionIds.length,
      awaitingNext: found.status === 'in_progress' && found.questionStartedAt === 0,
      participantName: found.participantName,
      mesa: found.mesa,
      voucherCode: found.voucherCode,
      redeemedAt: found.redeemedAt,
      completedAt: found.completedAt,
      activeQuestion,
    };
  },

  startContest(payload: {
    participantName: string;
    participantDoc: string;
    deviceToken: string;
    category: QuizCategory;
    mesa: string;
    origen: string;
  }) {
    const s = getSettings();
    if (!s.contestEnabled) throw new Error('El reto de almuerzo gratis está pausado en este momento.');
    const doc = payload.participantDoc.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (payload.participantName.trim().length < 2) throw new Error('Ingresa tu nombre completo.');
    if (doc.length < 5) throw new Error('Ingresa tu cédula o celular (mínimo 5 caracteres).');

    const jornada = getJornada();
    const attempts = readJson<StaticAttempt[]>(KEY_ATTEMPTS, []);
    const dup = attempts.find((a) => a.jornada === jornada && (a.participantDoc === doc || a.deviceToken === payload.deviceToken));
    if (dup) throw new Error('Ya participaste hoy en este celular. Solo se permite un intento por jornada.');

    const pool = shuffle(seedData.questions.filter((q) => q.category === payload.category)).slice(0, s.questionsPerAttempt);
    const perms = pool.map((q) => shuffle([0, 1, 2, 3].slice(0, q.options.length)));
    const attempt: StaticAttempt = {
      id: `loc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      jornada,
      participantName: payload.participantName.trim(),
      participantDoc: doc,
      deviceToken: payload.deviceToken,
      mesa: payload.mesa || 'Sin mesa',
      origen: payload.origen || 'qr',
      category: payload.category,
      questionIds: pool.map((q) => q.id),
      permutations: perms,
      currentIndex: 0,
      questionStartedAt: Date.now(),
      totalElapsedMs: 0,
      status: 'in_progress',
      cheatReason: null,
      voucherCode: null,
      createdAt: new Date().toISOString(),
      completedAt: null,
      redeemedAt: null,
      redeemedBy: null,
    };
    attempts.unshift(attempt);
    writeJson(KEY_ATTEMPTS, attempts.slice(0, 100));
    return {
      attemptId: attempt.id,
      jornada,
      category: payload.category,
      question: toPublicQuestion(pool[0], perms[0], 0, pool.length, s.secondsPerQuestion),
    };
  },

  nextQuestion(attemptId: string) {
    const s = getSettings();
    const attempts = readJson<StaticAttempt[]>(KEY_ATTEMPTS, []);
    const a = attempts.find((x) => x.id === attemptId);
    if (!a || a.status !== 'in_progress') throw new Error('Este intento ya finalizó.');
    if (!a.questionStartedAt) {
      a.questionStartedAt = Date.now();
      writeJson(KEY_ATTEMPTS, attempts);
    }
    const q = seedData.questions.find((x) => x.id === a.questionIds[a.currentIndex]);
    if (!q) throw new Error('Pregunta no encontrada.');
    const rem = Math.max(1, Math.ceil(s.secondsPerQuestion - (Date.now() - a.questionStartedAt) / 1000));
    return { question: toPublicQuestion(q, a.permutations[a.currentIndex], a.currentIndex, a.questionIds.length, rem) };
  },

  reportViolation(attemptId: string, reason: string) {
    const s = getSettings();
    if (!s.strictAnticheat) return { disqualified: false };
    const attempts = readJson<StaticAttempt[]>(KEY_ATTEMPTS, []);
    const a = attempts.find((x) => x.id === attemptId);
    if (!a || a.status !== 'in_progress' || !a.questionStartedAt) return { disqualified: false };
    a.status = 'lost';
    a.cheatReason = reason;
    a.totalElapsedMs += Math.max(0, Date.now() - a.questionStartedAt);
    a.completedAt = new Date().toISOString();
    writeJson(KEY_ATTEMPTS, attempts);
    return { disqualified: true, reason, status: 'lost' };
  },

  answerQuestion(payload: { attemptId: string; selectedIndex: number }): {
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
  } {
    const s = getSettings();
    const attempts = readJson<StaticAttempt[]>(KEY_ATTEMPTS, []);
    const a = attempts.find((x) => x.id === payload.attemptId);
    if (!a || a.status !== 'in_progress' || !a.questionStartedAt) throw new Error('Este intento ya finalizó.');
    const q = seedData.questions.find((x) => x.id === a.questionIds[a.currentIndex]);
    if (!q) throw new Error('Pregunta no encontrada.');
    const elapsedMs = Math.max(0, Date.now() - a.questionStartedAt);
    a.totalElapsedMs += elapsedMs;
    const perm = a.permutations[a.currentIndex];
    const correctIdx = perm.indexOf(q.correctIndex);
    const timedOut = payload.selectedIndex < 0 || elapsedMs / 1000 > s.secondsPerQuestion + 2;
    const isCorrect = !timedOut && payload.selectedIndex === correctIdx;

    if (!isCorrect) {
      a.status = timedOut ? 'expired' : 'lost';
      a.completedAt = new Date().toISOString();
      writeJson(KEY_ATTEMPTS, attempts);
      return { correct: false, timedOut, status: a.status, correctOptionIndex: correctIdx, fact: q.fact };
    }
    if (a.currentIndex < a.questionIds.length - 1) {
      a.currentIndex += 1;
      a.questionStartedAt = 0;
      writeJson(KEY_ATTEMPTS, attempts);
      return {
        correct: true,
        status: 'in_progress' as const,
        fact: q.fact,
        completedSteps: a.currentIndex,
        totalSteps: a.questionIds.length,
      };
    }
    a.status = 'won';
    a.voucherCode = makeVoucher();
    a.completedAt = new Date().toISOString();
    writeJson(KEY_ATTEMPTS, attempts);
    return {
      correct: true,
      status: 'won' as const,
      fact: q.fact,
      voucherCode: a.voucherCode,
      participantName: a.participantName,
      mesa: a.mesa,
      category: a.category,
      totalElapsedMs: a.totalElapsedMs,
      completedAt: a.completedAt,
    };
  },

  createOrder(payload: {
    mesa: string;
    customerName: string;
    customerPhone?: string;
    notes?: string;
    items: Array<{ id: number; quantity: number; note?: string }>;
  }): OrderRecord {
    const items = payload.items.map((req) => {
      const dish = (seedData.menuItems as MenuItem[]).find((m) => m.id === req.id);
      if (!dish) throw new Error('Plato no encontrado.');
      return { id: dish.id, name: dish.name, price_cop: dish.price_cop, quantity: req.quantity, subtotal: dish.price_cop * req.quantity, note: req.note };
    });
    const order: OrderRecord = {
      id: Date.now(),
      orderCode: `PED-${Math.floor(1000 + Math.random() * 9000)}`,
      mesa: payload.mesa,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      notes: payload.notes,
      items,
      totalCop: items.reduce((s, i) => s + i.subtotal, 0),
      status: 'recibido',
      createdAt: new Date().toISOString(),
    };
    const all = readJson<OrderRecord[]>(KEY_ORDERS, []);
    all.unshift(order);
    writeJson(KEY_ORDERS, all.slice(0, 50));
    return order;
  },

  getOrder(orderCode: string): OrderRecord {
    const found = readJson<OrderRecord[]>(KEY_ORDERS, []).find((o) => o.orderCode === orderCode);
    if (!found) throw new Error('Pedido no encontrado.');
    return found;
  },

  adminAuth(pin: string) {
    if (pin !== getSettings().adminPin) throw new Error('PIN incorrecto.');
    return { ok: true };
  },

  adminDashboard(): AdminDashboard {
    const s = getSettings();
    const jornada = getJornada();
    const attempts = readJson<StaticAttempt[]>(KEY_ATTEMPTS, []).filter((a) => a.jornada === jornada);
    const winners = attempts.filter((a) => a.status === 'won');
    const orders = readJson<OrderRecord[]>(KEY_ORDERS, []);
    return {
      jornada,
      settings: {
        restaurantName: s.restaurantName,
        city: s.city,
        address: s.address,
        phone: s.phone,
        secondsPerQuestion: s.secondsPerQuestion,
        maxDailyWinners: s.maxDailyWinners,
        contestEnabled: s.contestEnabled,
        strictAnticheat: s.strictAnticheat,
      },
      kpis: {
        attemptsToday: attempts.length,
        winnersToday: winners.length,
        redeemedToday: winners.filter((w) => w.redeemedAt).length,
        pendingRedemption: winners.filter((w) => !w.redeemedAt).length,
        activeOrders: orders.filter((o) => o.status !== 'entregado').length,
      },
      categoryStats: (['caqueta', 'futbol'] as const).map((cat) => ({
        category: cat,
        total_questions: seedData.questions.filter((q) => q.category === cat).length,
        active_questions: seedData.questions.filter((q) => q.category === cat).length,
        total_shown: 0,
        total_correct: 0,
      })),
      attempts: attempts.map((a) => ({
        id: a.id,
        participantName: a.participantName,
        participantDoc: a.participantDoc,
        mesa: a.mesa,
        origen: a.origen,
        category: a.category,
        cheatReason: a.cheatReason,
        totalElapsedMs: a.totalElapsedMs,
        status: a.status,
        voucherCode: a.voucherCode,
        createdAt: a.createdAt,
        completedAt: a.completedAt,
        redeemedAt: a.redeemedAt,
      })),
    };
  },

  adminQuestions(): { questions: AdminQuestion[] } {
    return {
      questions: seedData.questions.map((q) => ({
        ...q,
        category: q.category as 'caqueta' | 'futbol',
        difficulty: q.difficulty as 'facil' | 'media' | 'dificil',
        active: true,
        timesShown: 0,
        timesCorrect: 0,
        createdAt: getBogotaDateStr(),
      })),
    };
  },

  adminOrders(): { orders: OrderRecord[] } {
    return { orders: readJson<OrderRecord[]>(KEY_ORDERS, []) };
  },

  adminUpdateSettings(patch: Partial<typeof DEFAULT_CFG>) {
    writeJson(KEY_SETTINGS, { ...getSettings(), ...patch });
    return { ok: true };
  },

  adminResetJornada() {
    const suffix = `R${Date.now().toString(36).slice(-4).toUpperCase()}`;
    writeJson(KEY_SETTINGS, { ...getSettings(), jornadaOverride: suffix });
    return { ok: true, jornada: getJornada() };
  },
};
