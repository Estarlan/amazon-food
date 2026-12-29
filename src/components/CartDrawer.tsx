// Created: 16:10 09-Dec-2026
import { useState } from 'react';
import { Drawer } from 'vaul';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  api,
  formatCOP,
  type MenuItem,
  type OrderRecord,
  type RestaurantConfig,
  saveGuestMeta,
} from '../lib/api';
import { soundFX } from '../lib/sound';
import { Sticker } from './Sticker';

export interface CartEntry {
  item: MenuItem;
  quantity: number;
  note: string;
}

interface CartDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cart: CartEntry[];
  onUpdateQty: (index: number, delta: number) => void;
  onClearCart: () => void;
  config: RestaurantConfig;
  mesa: string;
  onOrderCreated: (order: OrderRecord) => void;
}

export function CartDrawer({
  open,
  onOpenChange,
  cart,
  onUpdateQty,
  onClearCart,
  config,
  mesa,
  onOrderCreated,
}: CartDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [tableInput, setTableInput] = useState(mesa || '04');
  const [orderNotes, setOrderNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const cartTotal = cart.reduce((acc, e) => acc + e.item.price_cop * e.quantity, 0);

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setError('');
    setSubmitting(true);
    try {
      const order = await api.createOrder({
        mesa: tableInput || 'Mesa',
        customerName,
        notes: orderNotes,
        items: cart.map((entry) => ({
          id: entry.item.id,
          quantity: entry.quantity,
          note: entry.note,
        })),
      });
      soundFX.correct();
      saveGuestMeta({ orderCode: order.orderCode, name: customerName });
      onClearCart();
      onOrderCreated(order);
      onOpenChange(false);
      toast.success(`¡Pedido ${order.orderCode} enviado a cocina!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos enviar el pedido.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay
          className="fixed inset-0 bg-black/50"
          style={{ zIndex: 'var(--z-drawer-backdrop)' }}
        />
        <Drawer.Content
          className="fixed inset-x-0 bottom-0 mx-auto flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-2xl border-t-2 border-[var(--border-bold)] bg-white p-5 outline-none"
          style={{ zIndex: 'var(--z-drawer)' }}
        >
          <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[var(--border-subtle)]" />

          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2.5">
              <Sticker name="order-bag" size={34} />
              <div>
                <Drawer.Title className="font-display text-lg font-extrabold text-[var(--ink)]">
                  Tu Pedido en Mesa
                </Drawer.Title>
                <Drawer.Description className="text-xs text-[var(--muted)]">
                  Revisa tus platos y confirma para enviar a cocina
                </Drawer.Description>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="btn-outline p-2"
              aria-label="Cerrar carrito"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Sticker name="loading-bowl" size={76} />
              <p className="mt-3 font-display text-lg font-bold text-[var(--ink)]">
                Tu pedido está vacío
              </p>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Agrega platos de La Carta para enviarlos directo a tu mesa.
              </p>
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-2.5 overflow-y-auto py-4">
                {cart.map((entry, idx) => (
                  <div
                    key={`${entry.item.id}-${idx}`}
                    className="card-soft flex items-center justify-between gap-3 p-3"
                  >
                    <img
                      src={entry.item.image_url}
                      alt={entry.item.name}
                      className="h-14 w-14 shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[var(--ink)]">
                        {entry.item.name}
                      </p>
                      {entry.note && (
                        <p className="text-xs font-medium text-[var(--brand-orange-deep)]">
                          Nota: {entry.note}
                        </p>
                      )}
                      <p className="tabular-nums mt-0.5 text-xs font-extrabold text-[var(--brand-orange-deep)]">
                        {formatCOP(entry.item.price_cop * entry.quantity)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(idx, -1)}
                        className="btn-outline p-1.5"
                        aria-label="Quitar uno"
                      >
                        {entry.quantity === 1 ? (
                          <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                        ) : (
                          <Minus className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <span className="tabular-nums w-6 text-center text-sm font-extrabold">
                        {entry.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(idx, 1)}
                        className="btn-outline p-1.5"
                        aria-label="Sumar uno"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleSubmitOrder}
                className="space-y-3 border-t border-[var(--border-subtle)] pt-3"
              >
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-1">
                    <label htmlFor="cart-mesa" className="mb-1 block text-xs font-bold">
                      Mesa
                    </label>
                    <input
                      id="cart-mesa"
                      type="text"
                      required
                      value={tableInput}
                      onChange={(e) => setTableInput(e.target.value)}
                      className="brand-input tabular-nums text-sm"
                    />
                  </div>
                  <div className="col-span-2">
                    <label htmlFor="cart-name" className="mb-1 block text-xs font-bold">
                      Tu nombre
                    </label>
                    <input
                      id="cart-name"
                      type="text"
                      required
                      placeholder="Ej. Andrés"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="brand-input text-sm"
                    />
                  </div>
                </div>

                <input
                  type="text"
                  placeholder="Observaciones para cocina (opcional)"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  className="brand-input text-sm"
                />

                {error && <p className="text-xs font-bold text-[var(--danger)]">{error}</p>}

                <div className="flex items-center justify-between pt-1">
                  <span className="text-sm font-medium text-[var(--muted)]">
                    Total en {config.restaurantName}
                  </span>
                  <span className="tabular-nums font-display text-2xl font-extrabold text-[var(--brand-orange-deep)]">
                    {formatCOP(cartTotal)}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-orange flex w-full items-center justify-center gap-2 py-3.5 text-sm disabled:opacity-50"
                >
                  <Sticker name="rocket-fast" size={24} />
                  <span>{submitting ? 'Enviando a cocina...' : 'Confirmar Pedido Ahora'}</span>
                </button>
              </form>
            </>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
