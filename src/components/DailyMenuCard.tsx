// Created: 12:35 29-Dec-2026
import { Clock, UtensilsCrossed } from 'lucide-react';
import { formatCOP } from '../lib/api';
import { formatMenuWhatsAppUrl, type DailyMenu } from '../lib/dailyMenu';
import { Sticker } from './Sticker';

interface DailyMenuCardProps {
  menu: DailyMenu;
  mesa?: string;
  compact?: boolean;
  onSeeFullMenu?: () => void;
}

export function DailyMenuCard({
  menu,
  mesa,
  compact = false,
  onSeeFullMenu,
}: DailyMenuCardProps) {
  const activeEspeciales = menu.especiales.filter((e) => e.available && e.name.trim());

  return (
    <section className="card-ink overflow-hidden bg-white">
      {/* Top highlight bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--brand-black)] px-4 py-2.5 text-white sm:px-6">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2.5 w-2.5 rounded-full ${
              menu.isOpen ? 'bg-emerald-400' : 'bg-red-400'
            }`}
          />
          <span className="text-xs font-extrabold tracking-wide uppercase">
            {menu.isOpen ? 'Menú del día · Disponible hoy' : 'Cerrado hoy'}
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold text-white/80 tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {menu.hours}
          </span>
          <span>Act. {menu.updatedAt}</span>
        </div>
      </div>

      <div className="p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <Sticker name="dish-lunch" size={compact ? 42 : 52} />
            <div>
              <h2 className="font-display text-xl font-extrabold text-[var(--ink)] sm:text-2xl">
                {menu.isOpen ? 'Almuerzo Casero de Hoy' : 'Hoy no hay servicio'}
              </h2>
              {menu.notice && (
                <p className="mt-0.5 text-xs font-medium text-[var(--muted)] sm:text-sm">
                  {menu.notice}
                </p>
              )}
            </div>
          </div>

          {onSeeFullMenu && (
            <button
              type="button"
              onClick={onSeeFullMenu}
              className="btn-outline px-3.5 py-1.5 text-xs"
            >
              Ver toda la carta
            </button>
          )}
        </div>

        {menu.isOpen && (
          <>
            {/* Prices Strip */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border-2 border-[var(--border-bold)] bg-[var(--brand-orange-soft)] px-3 py-2.5">
                <p className="text-[11px] font-bold text-[var(--brand-orange-deep)]">
                  Ejecutivo (con sopa)
                </p>
                <p className="tabular-nums font-display text-lg font-extrabold text-[var(--ink)] sm:text-xl">
                  {formatCOP(menu.precios.ejecutivo)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2.5">
                <p className="text-[11px] font-bold text-[var(--muted)]">Bandeja (sin sopa)</p>
                <p className="tabular-nums font-display text-lg font-extrabold text-[var(--ink)] sm:text-xl">
                  {formatCOP(menu.precios.bandeja)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2.5">
                <p className="text-[11px] font-bold text-[var(--muted)]">Porción extra proteína</p>
                <p className="tabular-nums font-display text-lg font-extrabold text-[var(--ink)] sm:text-xl">
                  +{formatCOP(menu.precios.extraProteina)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2.5">
                <p className="text-[11px] font-bold text-[var(--muted)]">
                  {menu.tamales.available ? 'Tamal fresco' : 'Tamales'}
                </p>
                <p className="tabular-nums font-display text-lg font-extrabold text-[var(--ink)] sm:text-xl">
                  {menu.tamales.available ? formatCOP(menu.precios.tamal) : 'Agotado'}
                </p>
              </div>
            </div>

            {/* Daily Components */}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
                <p className="text-[11px] font-extrabold tracking-wide text-[var(--brand-orange-deep)] uppercase">
                  Sopa del día
                </p>
                <p className="mt-1 text-sm font-bold text-[var(--ink)]">{menu.sopa}</p>
                <p className="mt-2.5 text-[11px] font-extrabold tracking-wide text-[var(--brand-orange-deep)] uppercase">
                  Principios
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {menu.principios.map((p) => (
                    <span
                      key={p}
                      className="rounded-full bg-[var(--surface)] px-2.5 py-1 text-xs font-bold text-[var(--ink)]"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
                <p className="text-[11px] font-extrabold tracking-wide text-[var(--brand-orange-deep)] uppercase">
                  Proteínas disponibles
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {menu.proteinas.map((p) => (
                    <span
                      key={p}
                      className="rounded-full border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-xs font-bold text-[var(--ink)]"
                    >
                      {p}
                    </span>
                  ))}
                </div>
                <p className="mt-2.5 text-xs text-[var(--muted)]">
                  <strong className="text-[var(--ink)]">Incluye:</strong> {menu.acompanamientos} ·{' '}
                  {menu.bebida}
                </p>
              </div>
            </div>

            {/* Especiales & Tamales */}
            {(activeEspeciales.length > 0 || (menu.tamales.available && menu.tamales.note)) && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                {activeEspeciales.map((esp) => (
                  <span
                    key={esp.name}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-orange-soft)] px-3 py-1.5 font-bold text-[var(--ink)]"
                  >
                    <UtensilsCrossed className="h-3.5 w-3.5 text-[var(--brand-orange-deep)]" />
                    <span>{esp.name}</span>
                    <strong className="tabular-nums text-[var(--brand-orange-deep)]">
                      {formatCOP(esp.price)}
                    </strong>
                  </span>
                ))}
                {menu.tamales.available && menu.tamales.note && (
                  <span className="rounded-full bg-[var(--surface)] px-3 py-1.5 font-semibold text-[var(--muted)]">
                    {menu.tamales.note}
                  </span>
                )}
              </div>
            )}

            {/* Quick WhatsApp Order Buttons */}
            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={formatMenuWhatsAppUrl(menu, mesa, 'ejecutivo')}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-orange inline-flex flex-1 items-center justify-center gap-2 px-4 py-3 text-xs sm:flex-none sm:text-sm"
              >
                <Sticker name="whatsapp-bubble" size={20} />
                <span>Pedir Ejecutivo ({formatCOP(menu.precios.ejecutivo)})</span>
              </a>
              <a
                href={formatMenuWhatsAppUrl(menu, mesa, 'bandeja')}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-black inline-flex flex-1 items-center justify-center gap-2 px-4 py-3 text-xs sm:flex-none sm:text-sm"
              >
                <span>Bandeja ({formatCOP(menu.precios.bandeja)})</span>
              </a>
              {menu.tamales.available && (
                <a
                  href={formatMenuWhatsAppUrl(menu, mesa, 'tamal')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-outline inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs sm:text-sm"
                >
                  <span>Tamal ({formatCOP(menu.precios.tamal)})</span>
                </a>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
