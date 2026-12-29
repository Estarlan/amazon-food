// Created: 15:46 09-Dec-2026
// Updated: 21:57 09-Dec-2026
// Updated: 12:36 29-Dec-2026
import { useCallback, useEffect, useMemo, useState } from 'react';
import Lenis from 'lenis';
import { Toaster, toast } from 'sonner';
import { AmazonSplash } from './components/AmazonSplash';
import { DecisionHub } from './components/DecisionHub';
import { TriviaExperience } from './components/TriviaExperience';
import { MenuExperience } from './components/MenuExperience';
import { AdminPanel } from './components/AdminPanel';
import { CartDrawer, type CartEntry } from './components/CartDrawer';
import { Sticker } from './components/Sticker';
import { DEFAULT_DAILY_MENU, type DailyMenu } from './lib/dailyMenu';
import {
  api,
  getOrCreateDeviceToken,
  getSavedLastAttempt,
  readTableParams,
  type ContestStatusResponse,
  type MenuItem,
  type OrderRecord,
  type QuizCategory,
  type RestaurantConfig,
} from './lib/api';
import { soundFX } from './lib/sound';

type ViewMode = 'hub' | 'trivia' | 'menu' | 'admin';

const FALLBACK_CONFIG: RestaurantConfig = {
  restaurantName: 'Amazon Food',
  city: 'Florencia, Caquetá',
  address: 'Carrera 14 # 11 H - 57, Barrio La Bocana',
  phone: '3112882935',
  secondsPerQuestion: 12,
  questionsPerAttempt: 4,
  strictAnticheat: true,
  maxDailyWinners: 10,
  winnersToday: 0,
  remainingSpots: 10,
  attemptsToday: 0,
  contestEnabled: true,
  jornada: '',
  questionCounts: { caqueta: 20, futbol: 20 },
};

export function App() {
  const { mesa, origen, introMode } = useMemo(() => readTableParams(), []);
  const deviceToken = useMemo(() => getOrCreateDeviceToken(), []);
  const isAdminRoute =
    typeof window !== 'undefined' &&
    (window.location.pathname.endsWith('/admin') ||
      window.location.search.includes('admin=1') ||
      window.location.hash === '#admin');

  const [showSplash, setShowSplash] = useState(
    () => !isAdminRoute && introMode !== 'skip'
  );
  const [view, setView] = useState<ViewMode>(isAdminRoute ? 'admin' : 'hub');
  const [config, setConfig] = useState<RestaurantConfig>(FALLBACK_CONFIG);
  const [dailyMenu, setDailyMenu] = useState<DailyMenu>(DEFAULT_DAILY_MENU);
  const [contestStatus, setContestStatus] = useState<ContestStatusResponse | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [menuLoading, setMenuLoading] = useState(true);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);
  const [selectedQuizCategory, setSelectedQuizCategory] = useState<QuizCategory>('caqueta');
  const [muted, setMuted] = useState(false);

  const refreshData = useCallback(async () => {
    try {
      const saved = getSavedLastAttempt();
      const [cfg, st, menuRes, todayMenu] = await Promise.all([
        api.getConfig(),
        api.getContestStatus(deviceToken, saved.doc),
        api.getMenu(),
        api.getDailyMenu(),
      ]);
      setConfig(cfg);
      setContestStatus(st);
      setMenuItems(menuRes.items);
      setDailyMenu(todayMenu);
    } catch {
      // keep fallback if offline/restarting
    } finally {
      setMenuLoading(false);
    }
  }, [deviceToken]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  // Smooth scrolling via Lenis (respects prefers-reduced-motion)
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const lenis = new Lenis({ duration: 1.05, smoothWheel: true });
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.style.overflow = showSplash ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [showSplash]);

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      soundFX.muted = next;
      return next;
    });
  };

  const navigateView = (next: ViewMode) => {
    soundFX.tap();
    setView(next);
    if (next === 'admin') {
      window.location.hash = 'admin';
    } else if (window.location.hash === '#admin') {
      window.history.pushState({}, '', `${window.location.pathname}${window.location.search}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const addToCart = (item: MenuItem, quantity = 1, note = '') => {
    soundFX.tap();
    setCart((prev) => {
      const existing = prev.find((e) => e.item.id === item.id && e.note === note);
      if (existing) {
        return prev.map((e) =>
          e.item.id === item.id && e.note === note
            ? { ...e, quantity: e.quantity + quantity }
            : e
        );
      }
      return [...prev, { item, quantity, note }];
    });
    toast.success(`${item.name} agregado al pedido`);
  };

  const updateCartQty = (index: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((entry, idx) =>
          idx === index ? { ...entry, quantity: entry.quantity + delta } : entry
        )
        .filter((entry) => entry.quantity > 0)
    );
  };

  const refreshOrderStatus = async () => {
    if (!activeOrder) return;
    try {
      const updated = await api.getOrder(activeOrder.orderCode);
      setActiveOrder(updated);
    } catch {
      // ignore transient error
    }
  };

  const cartCount = useMemo(
    () => cart.reduce((acc, entry) => acc + entry.quantity, 0),
    [cart]
  );
  const cartTotal = useMemo(
    () => cart.reduce((acc, entry) => acc + entry.item.price_cop * entry.quantity, 0),
    [cart]
  );

  const featuredDishes = useMemo(() => menuItems.slice(0, 6), [menuItems]);

  return (
    <>
      <Toaster position="top-center" richColors />

      {showSplash && (
        <AmazonSplash
          restaurantName={config.restaurantName}
          city={config.city}
          hold={introMode === 'hold'}
          onComplete={() => setShowSplash(false)}
        />
      )}

      {view === 'hub' && (
        <DecisionHub
          config={config}
          dailyMenu={dailyMenu}
          contestStatus={contestStatus}
          featuredDishes={featuredDishes}
          mesa={mesa}
          origen={origen}
          muted={muted}
          onToggleMute={toggleMute}
          onReplayIntro={() => setShowSplash(true)}
          onSelectTrivia={(cat) => {
            if (cat) setSelectedQuizCategory(cat);
            navigateView('trivia');
          }}
          onSelectMenu={() => navigateView('menu')}
          onQuickAddDish={(dish) => addToCart(dish, 1, '')}
          onOpenAdmin={() => navigateView('admin')}
        />
      )}

      {view === 'trivia' && (
        <TriviaExperience
          config={config}
          initialStatus={contestStatus}
          defaultCategory={selectedQuizCategory}
          deviceToken={deviceToken}
          mesa={mesa}
          origen={origen}
          onBackHome={() => navigateView('hub')}
          onGoMenu={() => navigateView('menu')}
          onStatusUpdated={refreshData}
        />
      )}

      {view === 'menu' && (
        <MenuExperience
          config={config}
          dailyMenu={dailyMenu}
          items={menuItems}
          loading={menuLoading}
          mesa={mesa}
          activeOrder={activeOrder}
          onRefreshOrder={refreshOrderStatus}
          onAddToCart={addToCart}
          onOpenCart={() => setCartOpen(true)}
          cartCount={cartCount}
          cartTotal={cartTotal}
          onBackHome={() => navigateView('hub')}
        />
      )}

      {view === 'admin' && (
        <AdminPanel
          onBackClient={() => navigateView('hub')}
          onConfigUpdated={refreshData}
        />
      )}

      {/* Global Draggable Cart Drawer (Vaul) */}
      <CartDrawer
        open={cartOpen}
        onOpenChange={setCartOpen}
        cart={cart}
        onUpdateQty={updateCartQty}
        onClearCart={() => setCart([])}
        config={config}
        mesa={mesa}
        onOrderCreated={(order) => {
          setActiveOrder(order);
          if (view !== 'menu') navigateView('menu');
        }}
      />

      {/* Mobile-First Fixed Bottom Navigation with Real Stickers */}
      {view !== 'admin' && !showSplash && (
        <nav
          aria-label="Navegación rápida de mesa"
          className="fixed inset-x-0 bottom-0 border-t-2 border-[var(--border-bold)] bg-white/98 px-2 py-1.5 backdrop-blur-sm sm:hidden"
          style={{ zIndex: 'var(--z-bottom-nav)' }}
        >
          <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
            <button
              type="button"
              onClick={() => navigateView('hub')}
              className={`flex flex-col items-center justify-center rounded-xl py-1 text-[11px] font-extrabold ${
                view === 'hub'
                  ? 'bg-[var(--brand-orange-soft)] text-[var(--brand-orange-deep)]'
                  : 'text-[var(--muted)]'
              }`}
            >
              <Sticker name="fork-spoon-circle" size={26} />
              <span>Inicio</span>
            </button>

            <button
              type="button"
              onClick={() => navigateView('trivia')}
              className={`flex flex-col items-center justify-center rounded-xl py-1 text-[11px] font-extrabold ${
                view === 'trivia'
                  ? 'bg-[var(--brand-orange-soft)] text-[var(--brand-orange-deep)]'
                  : 'text-[var(--muted)]'
              }`}
            >
              <Sticker name="trophy-lunch" size={26} />
              <span>Almuerzo</span>
            </button>

            <button
              type="button"
              onClick={() => navigateView('menu')}
              className={`flex flex-col items-center justify-center rounded-xl py-1 text-[11px] font-extrabold ${
                view === 'menu'
                  ? 'bg-[var(--brand-orange-soft)] text-[var(--brand-orange-deep)]'
                  : 'text-[var(--muted)]'
              }`}
            >
              <Sticker name="menu-book" size={26} />
              <span>La Carta</span>
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative flex flex-col items-center justify-center rounded-xl py-1 text-[11px] font-extrabold text-[var(--ink)]"
            >
              <Sticker name="order-bag" size={26} />
              <span>Pedido</span>
              {cartCount > 0 && (
                <span className="tabular-nums absolute right-3 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--brand-orange)] px-1 text-[10px] font-extrabold text-white">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </nav>
      )}
    </>
  );
}

export default App;
