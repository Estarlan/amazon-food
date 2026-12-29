// Created: 15:45 09-Dec-2026
// Updated: 16:12 09-Dec-2026
// Updated: 12:36 29-Dec-2026
import { useMemo, useState } from 'react';
import { ArrowLeft, Minus, Plus, Search, X } from 'lucide-react';
import { motion } from 'motion/react';
import { Drawer } from 'vaul';
import { assetUrl } from '../lib/assets';
import type { DailyMenu } from '../lib/dailyMenu';
import { DailyMenuCard } from './DailyMenuCard';
import {
  formatCOP,
  type MenuItem,
  type OrderRecord,
  type RestaurantConfig,
} from '../lib/api';
import { Sticker, type StickerName } from './Sticker';

interface MenuExperienceProps {
  config: RestaurantConfig;
  dailyMenu: DailyMenu;
  items: MenuItem[];
  loading: boolean;
  mesa: string;
  activeOrder: OrderRecord | null;
  onRefreshOrder: () => void;
  onAddToCart: (item: MenuItem, quantity: number, note: string) => void;
  onOpenCart: () => void;
  cartCount: number;
  cartTotal: number;
  onBackHome: () => void;
}

const CATEGORY_STICKER: Record<string, StickerName> = {
  Todos: 'menu-book',
  'Almuerzos del Día': 'dish-lunch',
  'Platos Amazónicos': 'dish-fish',
  'Parrilla & Burgers': 'dish-burger',
  Entradas: 'dish-patacon',
  'Bebidas de la Selva': 'drink-araza',
};

const STATUS_LABELS: Record<OrderRecord['status'], string> = {
  recibido: 'Recibido en cocina',
  en_cocina: 'Preparándose ahora',
  listo: '¡Listo para servir en tu mesa!',
  entregado: 'Entregado',
};

export function MenuExperience({
  config,
  dailyMenu,
  items,
  loading,
  mesa,
  activeOrder,
  onRefreshOrder,
  onAddToCart,
  onOpenCart,
  cartCount,
  cartTotal,
  onBackHome,
}: MenuExperienceProps) {
  const [category, setCategory] = useState('Todos');
  const [query, setQuery] = useState('');
  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  const [dishNote, setDishNote] = useState('');
  const [dishQty, setDishQty] = useState(1);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(items.map((i) => i.category)));
    return ['Todos', ...unique];
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const catMatch = category === 'Todos' || item.category === category;
      const textMatch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [items, category, query]);

  const buildWhatsAppLink = (order: OrderRecord) => {
    const cleanPhone = config.phone.replace(/\D/g, '');
    const waPhone = cleanPhone.startsWith('57') ? cleanPhone : `57${cleanPhone}`;
    const lines = [
      `Hola *${config.restaurantName}*, acabo de hacer el pedido *${order.orderCode}* desde la *Mesa ${order.mesa}*:`,
      ...order.items.map(
        (i) =>
          `- ${i.quantity}x ${i.name} (${formatCOP(i.subtotal)})${i.note ? ` [${i.note}]` : ''}`
      ),
      `Total: *${formatCOP(order.totalCop)}*`,
      `A nombre de: ${order.customerName}`,
    ];
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-32 text-[var(--ink)]">
      {/* Top Bar */}
      <header
        className="sticky top-0 border-b border-[var(--border-subtle)] bg-white/95 backdrop-blur-sm"
        style={{ zIndex: 'var(--z-sticky)' }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBackHome}
              className="btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Inicio</span>
            </button>
            <img
              src={assetUrl('images/amazon-food-logo.png')}
              alt={config.restaurantName}
              className="h-9 w-auto object-contain"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden text-xs font-bold text-[var(--muted)] sm:inline">
              {mesa ? `Mesa ${mesa} · ` : ''}
              {config.city}
            </span>
            <button
              type="button"
              onClick={onOpenCart}
              className="btn-black inline-flex items-center gap-2 px-3.5 py-2 text-xs"
            >
              <Sticker name="order-bag" size={20} />
              <span className="tabular-nums">
                {cartCount > 0 ? `${cartCount} · ${formatCOP(cartTotal)}` : 'Mi Pedido'}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
        {/* Title Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Sticker name="menu-book" size={48} />
            <div>
              <h1 className="font-display text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">
                La Carta · Amazon Food
              </h1>
              <p className="text-xs text-[var(--muted)] sm:text-sm">
                Toca cualquier plato para agregar notas a cocina o pedir directo a tu mesa
              </p>
            </div>
          </div>

          {/* Search */}
          <div className="relative w-full sm:w-68">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar almuerzo, pirarucú, burger..."
              className="brand-input pl-10 text-sm"
            />
          </div>
        </div>

        {/* Menú del Día en vivo */}
        <div className="mt-5">
          <DailyMenuCard menu={dailyMenu} mesa={mesa} />
        </div>

        {/* Active Order Banner */}
        {activeOrder && (
          <section className="card-ink mt-5 bg-[var(--brand-orange-soft)] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Sticker name="table-bell" size={44} />
                <div>
                  <p className="tabular-nums text-xs font-extrabold text-[var(--brand-orange-deep)]">
                    PEDIDO EN COCINA · {activeOrder.orderCode}
                  </p>
                  <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
                    {STATUS_LABELS[activeOrder.status]}
                  </h2>
                  <p className="text-xs text-[var(--muted)]">
                    Mesa {activeOrder.mesa} · {activeOrder.customerName} ·{' '}
                    <strong className="tabular-nums text-[var(--ink)]">
                      {formatCOP(activeOrder.totalCop)}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onRefreshOrder}
                  className="btn-outline px-3.5 py-2 text-xs"
                >
                  Actualizar estado
                </button>
                <a
                  href={buildWhatsAppLink(activeOrder)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-black inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                >
                  <Sticker name="whatsapp-bubble" size={18} />
                  <span>Enviar por WhatsApp</span>
                </a>
              </div>
            </div>
          </section>
        )}

        {/* Sticker Category Tabs with Framer Motion Pill */}
        <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-2">
          {categories.map((cat) => {
            const active = category === cat;
            const stickerName = CATEGORY_STICKER[cat] || 'fork-spoon-stamp';
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`relative flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'border-[var(--border-bold)] text-white'
                    : 'border-[var(--border-subtle)] bg-white text-[var(--ink)] hover:border-[var(--brand-orange)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="menuCatPill"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--brand-black)]"
                  />
                )}
                <Sticker name={stickerName} size={22} className="relative z-10" />
                <span className="relative z-10">{cat}</span>
              </button>
            );
          })}
        </div>

        {/* Dishes Grid (Mobile-First Clean Cards) */}
        {loading ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="card-soft h-72 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item) => {
              const badgeSticker: StickerName =
                item.badge === 'Más pedido' || item.badge === 'Favorita'
                  ? 'heart-fav'
                  : item.badge === 'De la casa' || item.badge === 'Apto premio'
                    ? 'crown-vip'
                    : 'spark-fire';

              return (
                <article
                  key={item.id}
                  className="card-white flex flex-col overflow-hidden transition hover:border-[var(--border-bold)]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDish(item);
                      setDishNote('');
                      setDishQty(1);
                    }}
                    className="relative h-48 w-full overflow-hidden text-left"
                  >
                    <img
                      src={item.image_url}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                    {item.badge && (
                      <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold text-[var(--ink)] border border-[var(--border-bold)]">
                        <Sticker name={badgeSticker} size={16} />
                        <span>{item.badge}</span>
                      </span>
                    )}
                  </button>

                  <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-lg font-extrabold leading-snug text-[var(--ink)]">
                          {item.name}
                        </h3>
                        <span className="tabular-nums shrink-0 font-display text-lg font-extrabold text-[var(--brand-orange-deep)]">
                          {formatCOP(item.price_cop)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-[var(--muted)] sm:text-sm line-clamp-3">
                        {item.description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 pt-1">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] tabular-nums">
                        <Sticker name="timer-clock" size={18} />
                        <span>{item.prep_minutes} min</span>
                      </span>

                      <button
                        type="button"
                        onClick={() => onAddToCart(item, 1, '')}
                        className="btn-orange inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Agregar</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Vaul Draggable Bottom Sheet for Dish Detail */}
      <Drawer.Root
        open={Boolean(selectedDish)}
        onOpenChange={(open) => {
          if (!open) setSelectedDish(null);
        }}
      >
        <Drawer.Portal>
          <Drawer.Overlay
            className="fixed inset-0 bg-black/50"
            style={{ zIndex: 'var(--z-drawer-backdrop)' }}
          />
          <Drawer.Content
            className="fixed inset-x-0 bottom-0 mx-auto max-h-[90vh] w-full max-w-lg overflow-hidden rounded-t-2xl border-t-2 border-[var(--border-bold)] bg-white outline-none"
            style={{ zIndex: 'var(--z-drawer)' }}
          >
            {selectedDish && (
              <div className="overflow-y-auto">
                <div className="relative h-56 w-full">
                  <img
                    src={selectedDish.image_url}
                    alt={selectedDish.name}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedDish(null)}
                    className="absolute right-3 top-3 rounded-full border border-[var(--border-bold)] bg-white p-2 text-[var(--ink)]"
                    aria-label="Cerrar detalle"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <Drawer.Title className="font-display text-2xl font-extrabold text-[var(--ink)]">
                      {selectedDish.name}
                    </Drawer.Title>
                    <span className="tabular-nums font-display text-xl font-extrabold text-[var(--brand-orange-deep)]">
                      {formatCOP(selectedDish.price_cop)}
                    </span>
                  </div>

                  <Drawer.Description className="mt-2 text-sm text-[var(--muted)]">
                    {selectedDish.description}
                  </Drawer.Description>

                  <div className="mt-4">
                    <label htmlFor="dish-note" className="mb-1 block text-xs font-bold">
                      Nota para cocina (opcional)
                    </label>
                    <input
                      id="dish-note"
                      type="text"
                      placeholder="Ej. Término 3/4, sin cebolla, poco hielo..."
                      value={dishNote}
                      onChange={(e) => setDishNote(e.target.value)}
                      className="brand-input text-sm"
                    />
                  </div>

                  <div className="mt-5 flex items-center gap-3">
                    <div className="flex items-center gap-2 rounded-full border border-[var(--border-bold)] px-3 py-2">
                      <button
                        type="button"
                        onClick={() => setDishQty((q) => Math.max(1, q - 1))}
                        aria-label="Menos"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="tabular-nums w-6 text-center text-sm font-extrabold">
                        {dishQty}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDishQty((q) => q + 1)}
                        aria-label="Más"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onAddToCart(selectedDish, dishQty, dishNote);
                        setSelectedDish(null);
                      }}
                      className="btn-orange flex-1 py-3.5 text-sm"
                    >
                      Agregar · {formatCOP(selectedDish.price_cop * dishQty)}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </div>
  );
}
