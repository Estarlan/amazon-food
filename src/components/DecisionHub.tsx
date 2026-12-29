// Created: 15:44 09-Dec-2026
// Updated: 21:57 09-Dec-2026
// Updated: 12:36 29-Dec-2026
import { ArrowRight, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { assetUrl } from '../lib/assets';
import type { DailyMenu } from '../lib/dailyMenu';
import { DailyMenuCard } from './DailyMenuCard';
import {
  formatCOP,
  type ContestStatusResponse,
  type MenuItem,
  type QuizCategory,
  type RestaurantConfig,
} from '../lib/api';
import { Sticker } from './Sticker';

interface DecisionHubProps {
  config: RestaurantConfig;
  dailyMenu: DailyMenu;
  contestStatus: ContestStatusResponse | null;
  featuredDishes: MenuItem[];
  mesa: string;
  origen: 'qr' | 'nfc';
  muted: boolean;
  onToggleMute: () => void;
  onReplayIntro: () => void;
  onSelectTrivia: (category?: QuizCategory) => void;
  onSelectMenu: () => void;
  onQuickAddDish: (item: MenuItem) => void;
  onOpenAdmin: () => void;
}

export function DecisionHub({
  config,
  dailyMenu,
  contestStatus,
  featuredDishes,
  mesa,
  origen,
  muted,
  onToggleMute,
  onReplayIntro,
  onSelectTrivia,
  onSelectMenu,
  onQuickAddDish,
  onOpenAdmin,
}: DecisionHubProps) {
  const alreadyWon = contestStatus?.participated && contestStatus.status === 'won';
  const alreadyPlayed = contestStatus?.participated && contestStatus.status !== 'in_progress';

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-24 text-[var(--ink)] sm:pb-12">
      {/* Sticky Clean White Header with Real Restaurant Logo */}
      <header
        className="sticky top-0 border-b border-[var(--border-subtle)] bg-white/95 backdrop-blur-sm"
        style={{ zIndex: 'var(--z-sticky)' }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src={assetUrl('images/amazon-food-logo.png')}
              alt={config.restaurantName}
              className="h-11 w-auto object-contain sm:h-12"
            />
            <div className="hidden xs:block sm:block">
              <p className="font-display text-sm font-extrabold leading-tight text-[var(--ink)]">
                {config.restaurantName}
              </p>
              <p className="text-[11px] font-medium text-[var(--muted)]">{config.city}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-black)] px-3 py-1.5 text-xs font-bold text-white">
              <Sticker name={origen === 'nfc' ? 'nfc-chip' : 'qr-scan'} size={18} />
              <span>{mesa ? `Mesa ${mesa}` : 'Mesa QR'}</span>
            </span>

            <button
              type="button"
              onClick={onReplayIntro}
              className="btn-outline inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs"
              title="Repetir animación de inicio"
            >
              <Sticker name="loading-ring" size={18} />
              <span className="hidden sm:inline">Intro</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className={`btn-outline inline-flex items-center gap-1 px-2.5 py-1.5 text-xs ${
                muted ? 'opacity-50' : ''
              }`}
              aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            >
              <Sticker name="speaker-music" size={18} />
            </button>

            <button
              type="button"
              onClick={onOpenAdmin}
              className="btn-outline inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs"
              title="Administración"
            >
              <Sticker name="admin-gear" size={18} />
              <span className="hidden sm:inline">Admin</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-5 sm:px-6 lg:pt-8">
        {/* Welcome Hero Strip (Mobile-First Crisp Black on Pure White) */}
        <section className="grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--brand-orange-soft)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--ink)]">
              <Sticker name="ribbon-deal" size={20} />
              <span className="tabular-nums">
                {config.contestEnabled
                  ? `${config.remainingSpots} de ${config.maxDailyWinners} almuerzos gratis disponibles hoy`
                  : 'Carta digital disponible ahora'}
              </span>
            </div>

            <h1 className="mt-3 font-display text-3xl font-extrabold leading-[1.07] text-[var(--ink)] sm:text-5xl">
              Elige tu experiencia hoy en Amazon Food.
            </h1>

            <p className="mt-2.5 max-w-xl text-sm text-[var(--muted)] sm:text-base">
              Participa por un <strong className="text-[var(--ink)]">almuerzo gratis</strong>{' '}
              eligiendo 1 categoría ({config.questionsPerAttempt || 4} preguntas seguidas con{' '}
              escudo anti-trampas), o pide directo de nuestra carta.
            </p>
          </div>

          {/* Real Restaurant Atmosphere Photo (Mobile friendly compact height) */}
          <div className="overflow-hidden rounded-2xl border-2 border-[var(--border-bold)] lg:col-span-5">
            <img
              src={assetUrl('images/hero-amazonia.png')}
              alt="Ambiente de Amazon Food Restaurant en Florencia, Caquetá"
              className="h-44 w-full object-cover sm:h-52"
            />
          </div>
        </section>

        {/* MENÚ DEL DÍA EN VIVO */}
        <div className="mt-6">
          <DailyMenuCard menu={dailyMenu} mesa={mesa} compact onSeeFullMenu={onSelectMenu} />
        </div>

        {/* TWO MAIN ACTION CARDS (Orange Star Card + White/Black Menu Card) */}
        <section className="mt-6 grid gap-5 lg:grid-cols-12">
          {/* OPTION 1: ALMUERZO GRATIS (Vibrant Orange Card) */}
          <motion.article
            whileTap={{ scale: 0.99 }}
            className="card-orange flex flex-col justify-between p-5 sm:p-7 lg:col-span-7"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-2 rounded-full bg-black px-3.5 py-1.5 text-xs font-extrabold text-white">
                    <Sticker name="crown-vip" size={18} />
                    <span>RETO DEL DÍA · {config.questionsPerAttempt || 4} PREGUNTAS</span>
                  </div>
                  {config.strictAnticheat && (
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-[var(--ink)]">
                      <Sticker name="shield-check" size={16} />
                      <span>Anti-Trampas</span>
                    </div>
                  )}
                </div>
                <Sticker name="trophy-lunch" size={62} className="-mt-1 shrink-0" />
              </div>

              <h2 className="mt-2 font-display text-2xl font-extrabold leading-tight text-white sm:text-3xl">
                {alreadyWon
                  ? '¡Ya ganaste tu almuerzo gratis hoy!'
                  : 'Gana tu Almuerzo Gratis hoy'}
              </h2>

              <p className="mt-2 text-sm font-medium text-white/95 sm:text-base">
                {alreadyWon
                  ? `Tu pase ${contestStatus?.voucherCode} está listo para canjear en caja.`
                  : `Elige UNA categoría (${config.questionsPerAttempt || 4} preguntas) y respóndelas sin salir de la pantalla.`}
              </p>

              {/* Two Clickable Category Shortcuts */}
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => onSelectTrivia('caqueta')}
                  className="flex items-center gap-3 rounded-xl bg-white p-3 text-left text-[var(--ink)] transition hover:scale-[1.01]"
                >
                  <Sticker name="caqueta-macaw" size={38} />
                  <div>
                    <p className="text-[11px] font-bold text-[var(--brand-orange-deep)]">
                      Opción A · {config.questionsPerAttempt || 4} preguntas
                    </p>
                    <p className="text-xs font-extrabold sm:text-sm">Cultura del Caquetá</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectTrivia('futbol')}
                  className="flex items-center gap-3 rounded-xl bg-white p-3 text-left text-[var(--ink)] transition hover:scale-[1.01]"
                >
                  <Sticker name="futbol-ball" size={38} />
                  <div>
                    <p className="text-[11px] font-bold text-[var(--brand-orange-deep)]">
                      Opción B · {config.questionsPerAttempt || 4} preguntas
                    </p>
                    <p className="text-xs font-extrabold sm:text-sm">Fútbol Colombiano</p>
                  </div>
                </button>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => onSelectTrivia()}
                disabled={!config.contestEnabled && !alreadyPlayed}
                className="btn-black inline-flex w-full items-center justify-center gap-2.5 px-6 py-3.5 text-sm sm:w-auto sm:text-base disabled:opacity-50"
              >
                <Sticker name="gift-box" size={24} />
                <span>
                  {alreadyWon
                    ? 'Ver mi pase ganador'
                    : alreadyPlayed
                      ? 'Ver mi intento de hoy'
                      : 'Participar por mi almuerzo'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/15 px-3 py-1 text-xs font-bold text-white">
                <Sticker name="timer-clock" size={20} />
                <span className="tabular-nums">{config.secondsPerQuestion} s por pregunta</span>
              </span>
            </div>
          </motion.article>

          {/* OPTION 2: PEDIR MI MENU / LA CARTA (Crisp White Card with Black Border) */}
          <motion.article
            whileTap={{ scale: 0.99 }}
            className="card-ink flex flex-col justify-between p-5 sm:p-7 lg:col-span-5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 rounded-full bg-[var(--brand-orange-soft)] px-3 py-1 text-xs font-extrabold text-[var(--brand-orange-deep)]">
                  <Sticker name="chef-hat" size={18} />
                  <span>LA CARTA DEL DÍA</span>
                </div>
                <Sticker name="menu-book" size={50} />
              </div>

              <h2 className="mt-2 font-display text-2xl font-extrabold text-[var(--ink)]">
                Pedir mi Menú ahora
              </h2>

              <p className="mt-1.5 text-sm text-[var(--muted)]">
                Almuerzos ejecutivos, pirarucú amazónico, costillas en copoazú, burgers con queso
                caqueteño y bebidas naturales.
              </p>

              {/* Dish Strip Preview */}
              <div className="mt-4 grid grid-cols-3 gap-2">
                <img
                  src={assetUrl('images/dish-almuerzo-caqueteno.png')}
                  alt="Almuerzo caqueteño"
                  className="h-20 w-full rounded-xl object-cover"
                />
                <img
                  src={assetUrl('images/dish-hamburguesa-selva.png')}
                  alt="Burger artesanal"
                  className="h-20 w-full rounded-xl object-cover"
                />
                <img
                  src={assetUrl('images/dish-bebidas-selva.png')}
                  alt="Bebidas de frutas amazónicas"
                  className="h-20 w-full rounded-xl object-cover"
                />
              </div>
            </div>

            <div className="mt-5">
              <button
                type="button"
                onClick={onSelectMenu}
                className="btn-orange inline-flex w-full items-center justify-center gap-2.5 px-6 py-3.5 text-sm sm:text-base"
              >
                <Sticker name="fork-spoon-circle" size={24} />
                <span>Abrir La Carta y Pedir</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </motion.article>
        </section>

        {/* MOBILE-FIRST CAROUSEL: LO MÁS PEDIDO DE LA CARTA */}
        {featuredDishes.length > 0 && (
          <section className="mt-9">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Sticker name="heart-fav" size={32} />
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[var(--ink)] sm:text-2xl">
                    Ejemplo de La Carta · Favoritos
                  </h2>
                  <p className="text-xs text-[var(--muted)]">
                    Toca cualquier plato para agregarlo directo a tu mesa
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onSelectMenu}
                className="btn-outline shrink-0 px-3.5 py-1.5 text-xs"
              >
                Ver todo
              </button>
            </div>

            <div className="no-scrollbar mt-4 flex gap-3.5 overflow-x-auto pb-2">
              {featuredDishes.map((dish) => (
                <article
                  key={dish.id}
                  className="card-white flex w-[235px] shrink-0 flex-col overflow-hidden"
                >
                  <div className="relative h-36 w-full">
                    <img
                      src={dish.image_url}
                      alt={dish.name}
                      className="h-full w-full object-cover"
                    />
                    {dish.badge && (
                      <span className="absolute left-2.5 top-2.5 rounded-full bg-black px-2.5 py-1 text-[11px] font-bold text-white">
                        {dish.badge}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-3.5">
                    <div>
                      <h3 className="font-display text-sm font-extrabold text-[var(--ink)] line-clamp-1">
                        {dish.name}
                      </h3>
                      <p className="mt-1 text-xs text-[var(--muted)] line-clamp-2">
                        {dish.description}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="tabular-nums font-display text-base font-extrabold text-[var(--brand-orange-deep)]">
                        {formatCOP(dish.price_cop)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onQuickAddDish(dish)}
                        className="btn-black inline-flex items-center gap-1 px-3 py-1.5 text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Pedir</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* TRUST & LOCAL INFO STRIP WITH STICKERS */}
        <section className="mt-8 grid gap-4 md:grid-cols-3">
          <div className="card-soft flex items-start gap-3.5 p-4">
            <Sticker name="shield-check" size={44} />
            <div>
              <h3 className="font-display text-sm font-extrabold text-[var(--ink)]">
                Un intento por jornada
              </h3>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Control justo por documento y dispositivo para dar oportunidad real a cada mesa.
              </p>
            </div>
          </div>

          <div className="card-soft flex items-start gap-3.5 p-4">
            <Sticker name="caqueta-tepuy" size={44} />
            <div>
              <h3 className="font-display text-sm font-extrabold text-[var(--ink)]">
                {(config.questionCounts.caqueta || 20) + (config.questionCounts.futbol || 20)}{' '}
                preguntas aleatorias
              </h3>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Banco dinámico sobre cultura del Caquetá y el fútbol colombiano nacional.
              </p>
            </div>
          </div>

          <div className="card-soft flex items-start gap-3.5 p-4">
            <Sticker name="map-pin" size={44} />
            <div>
              <h3 className="font-display text-sm font-extrabold text-[var(--ink)]">
                {config.address}
              </h3>
              <p className="mt-1 text-xs text-[var(--muted)]">{config.city}</p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-orange-deep)] tabular-nums">
                <Sticker name="whatsapp-bubble" size={18} />
                <span>{config.phone}</span>
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
