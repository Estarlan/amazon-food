// Created: 12:35 29-Dec-2026
import { useEffect, useState } from 'react';
import { Check, Copy, Plus, Save, Trash2 } from 'lucide-react';
import { api, isStaticMode } from '../lib/api';
import {
  DEFAULT_DAILY_MENU,
  formatDailyMenuBroadcastText,
  getBogotaDateStr,
  GITHUB_MENU_REPO,
  type DailyMenu,
} from '../lib/dailyMenu';
import { getStoredGhToken, setStoredGhToken } from '../lib/staticBackend';
import { Sticker } from './Sticker';

interface DailyMenuEditorProps {
  pin: string;
  onSaved: (menu: DailyMenu) => Promise<void> | void;
  onMessage: (msg: string) => void;
}

export function DailyMenuEditor({ pin, onSaved, onMessage }: DailyMenuEditorProps) {
  const [form, setForm] = useState<DailyMenu>(DEFAULT_DAILY_MENU);
  const [principiosTxt, setPrincipiosTxt] = useState(DEFAULT_DAILY_MENU.principios.join(', '));
  const [proteinasTxt, setProteinasTxt] = useState(DEFAULT_DAILY_MENU.proteinas.join(', '));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedWa, setCopiedWa] = useState(false);
  const [ghToken, setGhToken] = useState(() => getStoredGhToken());
  const [showCloudSetup, setShowCloudSetup] = useState(false);

  useEffect(() => {
    api
      .getDailyMenu()
      .then((m) => {
        setForm(m);
        setPrincipiosTxt(m.principios.join(', '));
        setProteinasTxt(m.proteinas.join(', '));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const buildPayload = (): DailyMenu => ({
    ...form,
    updatedAt: getBogotaDateStr(),
    principios: principiosTxt
      .split(/[,/\n]+/)
      .map((s) => s.trim())
      .filter(Boolean),
    proteinas: proteinasTxt
      .split(/[,/\n]+/)
      .map((s) => s.trim())
      .filter(Boolean),
    especiales: form.especiales.filter((e) => e.name.trim().length > 0),
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = buildPayload();
    try {
      const result = await api.adminSaveDailyMenu(pin, payload);
      setForm(payload);
      await onSaved(payload);
      onMessage(
        result.mode === 'github'
          ? '¡Menú del día publicado en vivo para todos los celulares!'
          : result.mode === 'local-only'
            ? 'Guardado en este dispositivo. Conecta el token de GitHub abajo para publicarlo a todos los clientes.'
            : 'Menú del día guardado y actualizado en vivo.'
      );
    } catch (err) {
      onMessage(err instanceof Error ? err.message : 'No se pudo publicar el menú.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyBroadcast = async () => {
    const text = formatDailyMenuBroadcastText(buildPayload());
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWa(true);
      onMessage('Texto del menú copiado para pegar en tu grupo de WhatsApp.');
      setTimeout(() => setCopiedWa(false), 2500);
    } catch {
      onMessage('No se pudo copiar automáticamente; selecciona el texto de vista previa.');
    }
  };

  const handleSaveToken = () => {
    setStoredGhToken(ghToken);
    onMessage(
      ghToken.trim()
        ? 'Llave de publicación guardada solo en este celular. Ya puedes publicar directo en vivo.'
        : 'Llave borrada de este celular.'
    );
  };

  const waDigits = (form.whatsapp || '3112882935').replace(/\D/g, '').replace(/^57/, '');
  const previewText = formatDailyMenuBroadcastText(buildPayload());
  const staticMode = isStaticMode();

  if (loading) {
    return <div className="card-soft mt-6 h-48 animate-pulse" />;
  }

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-12">
      <form onSubmit={handleSave} className="card-white space-y-4 p-5 sm:p-6 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Sticker name="chef-hat" size={38} />
            <div>
              <h2 className="font-display text-xl font-extrabold">Menú del Día (En Vivo)</h2>
              <p className="text-xs text-[var(--muted)]">
                Última actualización: <strong className="tabular-nums">{form.updatedAt}</strong>
              </p>
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border-bold)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-extrabold">
            <input
              type="checkbox"
              checked={form.isOpen}
              onChange={(e) => setForm({ ...form, isOpen: e.target.checked })}
              className="h-4 w-4 accent-[var(--brand-orange)]"
            />
            <span>{form.isOpen ? 'Abierto hoy' : 'Cerrado hoy'}</span>
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold">Horario de hoy</label>
            <input
              type="text"
              value={form.hours}
              onChange={(e) => setForm({ ...form, hours: e.target.value })}
              className="brand-input text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">WhatsApp pedidos</label>
            <input
              type="text"
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              className="brand-input tabular-nums text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold">Aviso / nota del día</label>
          <input
            type="text"
            value={form.notice}
            onChange={(e) => setForm({ ...form, notice: e.target.value })}
            placeholder="Ej. Pide antes de las 11:30 a. m. para entrega rápida."
            className="brand-input text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold">Sopa del día</label>
          <input
            type="text"
            required
            value={form.sopa}
            onChange={(e) => setForm({ ...form, sopa: e.target.value })}
            placeholder="Ej. Sancocho de gallina"
            className="brand-input text-sm"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold">Principios (separados por coma)</label>
            <input
              type="text"
              required
              value={principiosTxt}
              onChange={(e) => setPrincipiosTxt(e.target.value)}
              placeholder="Frijol, Lenteja, Arveja"
              className="brand-input text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Proteínas (separadas por coma)</label>
            <input
              type="text"
              required
              value={proteinasTxt}
              onChange={(e) => setProteinasTxt(e.target.value)}
              placeholder="Pechuga, Carne asada, Cerdo, Pescado"
              className="brand-input text-sm"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold">Acompañamientos</label>
            <input
              type="text"
              value={form.acompanamientos}
              onChange={(e) => setForm({ ...form, acompanamientos: e.target.value })}
              className="brand-input text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Bebida incluida</label>
            <input
              type="text"
              value={form.bebida}
              onChange={(e) => setForm({ ...form, bebida: e.target.value })}
              className="brand-input text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-bold">Ejecutivo ($)</label>
            <input
              type="number"
              value={form.precios.ejecutivo}
              onChange={(e) =>
                setForm({
                  ...form,
                  precios: { ...form.precios, ejecutivo: Number(e.target.value) || 0 },
                })
              }
              className="brand-input tabular-nums text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Bandeja ($)</label>
            <input
              type="number"
              value={form.precios.bandeja}
              onChange={(e) =>
                setForm({
                  ...form,
                  precios: { ...form.precios, bandeja: Number(e.target.value) || 0 },
                })
              }
              className="brand-input tabular-nums text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Extra prot. ($)</label>
            <input
              type="number"
              value={form.precios.extraProteina}
              onChange={(e) =>
                setForm({
                  ...form,
                  precios: { ...form.precios, extraProteina: Number(e.target.value) || 0 },
                })
              }
              className="brand-input tabular-nums text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Tamal ($)</label>
            <input
              type="number"
              value={form.precios.tamal}
              onChange={(e) =>
                setForm({
                  ...form,
                  precios: { ...form.precios, tamal: Number(e.target.value) || 0 },
                })
              }
              className="brand-input tabular-nums text-sm"
            />
          </div>
        </div>

        {/* Tamales toggle */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-3">
          <label className="flex items-center gap-2 text-xs font-extrabold">
            <input
              type="checkbox"
              checked={form.tamales.available}
              onChange={(e) =>
                setForm({ ...form, tamales: { ...form.tamales, available: e.target.checked } })
              }
              className="h-4 w-4 accent-[var(--brand-orange)]"
            />
            <span>Tamales disponibles</span>
          </label>
          <input
            type="text"
            value={form.tamales.note}
            onChange={(e) =>
              setForm({ ...form, tamales: { ...form.tamales, note: e.target.value } })
            }
            placeholder="Nota de tamales..."
            className="brand-input mt-2 text-xs"
          />
        </div>

        {/* Especiales */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold">Platos especiales de hoy</label>
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  especiales: [
                    ...form.especiales,
                    { name: '', price: 25000, available: true },
                  ],
                })
              }
              className="btn-outline inline-flex items-center gap-1 px-2.5 py-1 text-[11px]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Agregar especial</span>
            </button>
          </div>
          {form.especiales.map((esp, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={esp.available}
                onChange={(e) => {
                  const next = [...form.especiales];
                  next[idx] = { ...esp, available: e.target.checked };
                  setForm({ ...form, especiales: next });
                }}
                className="h-4 w-4 accent-[var(--brand-orange)]"
              />
              <input
                type="text"
                value={esp.name}
                placeholder="Ej. Mojarra frita especial"
                onChange={(e) => {
                  const next = [...form.especiales];
                  next[idx] = { ...esp, name: e.target.value };
                  setForm({ ...form, especiales: next });
                }}
                className="brand-input flex-1 py-2 text-xs"
              />
              <input
                type="number"
                value={esp.price}
                onChange={(e) => {
                  const next = [...form.especiales];
                  next[idx] = { ...esp, price: Number(e.target.value) || 0 };
                  setForm({ ...form, especiales: next });
                }}
                className="brand-input tabular-nums w-24 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    especiales: form.especiales.filter((_, i) => i !== idx),
                  })
                }
                className="btn-outline p-2 text-[var(--danger)]"
                aria-label="Eliminar especial"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="btn-orange flex w-full items-center justify-center gap-2 py-3.5 text-sm disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? 'Publicando...' : 'Publicar Menú de Hoy'}</span>
        </button>

        {staticMode && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold text-[var(--ink)]">
                Publicación en la nube (24/7 sin tu Mac)
              </p>
              <button
                type="button"
                onClick={() => setShowCloudSetup((s) => !s)}
                className="font-extrabold text-[var(--brand-orange-deep)] underline"
              >
                {ghToken ? 'Configurado ✓' : 'Conectar (1 sola vez)'}
              </button>
            </div>
            {showCloudSetup && (
              <div className="mt-2.5 space-y-2">
                <p className="text-[11px] leading-relaxed text-[var(--muted)]">
                  Pega una llave <em>Fine-grained token</em> de GitHub con permiso solo de{' '}
                  <strong>Contents: Read and write</strong> sobre <code>{GITHUB_MENU_REPO}</code>. Se
                  guarda únicamente en este celular para publicar directo en vivo.
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={ghToken}
                    onChange={(e) => setGhToken(e.target.value)}
                    placeholder="github_pat_..."
                    className="brand-input flex-1 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleSaveToken}
                    className="btn-black px-3.5 py-2 text-xs"
                  >
                    Guardar
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </form>

      {/* Right Column: Instant WhatsApp Daily Group Message */}
      <aside className="space-y-4 lg:col-span-5">
        <div className="card-ink bg-[var(--brand-orange-soft)] p-5">
          <div className="flex items-center gap-2.5">
            <Sticker name="whatsapp-bubble" size={34} />
            <div>
              <h3 className="font-display text-base font-extrabold">
                Mensaje listo para el grupo de WhatsApp
              </h3>
              <p className="text-xs text-[var(--muted)]">
                Actualizas una vez y te queda listo para copiar y mandar a tus clientes.
              </p>
            </div>
          </div>

          <pre className="mt-3 whitespace-pre-wrap rounded-xl border border-[var(--border-subtle)] bg-white p-3.5 font-sans text-xs leading-relaxed text-[var(--ink)]">
            {previewText}
          </pre>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyBroadcast}
              className="btn-black inline-flex flex-1 items-center justify-center gap-1.5 px-4 py-2.5 text-xs"
            >
              {copiedWa ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedWa ? '¡Copiado!' : 'Copiar mensaje'}</span>
            </button>
            <a
              href={`https://wa.me/57${waDigits}?text=${encodeURIComponent(previewText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-outline inline-flex items-center justify-center px-4 py-2.5 text-xs"
            >
              Abrir WhatsApp
            </a>
          </div>
        </div>
      </aside>
    </div>
  );
}
