// Created: 15:46 09-Dec-2026
// Updated: 21:58 09-Dec-2026
// Updated: 12:36 29-Dec-2026
import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowLeft, Download, Plus, Printer, RefreshCw, Search, Trash2 } from 'lucide-react';
import { assetUrl } from '../lib/assets';
import { DailyMenuEditor } from './DailyMenuEditor';
import {
  api,
  formatCOP,
  type AdminDashboard,
  type AdminQuestion,
  type OrderRecord,
} from '../lib/api';
import { Sticker, type StickerName } from './Sticker';

interface AdminPanelProps {
  onBackClient: () => void;
  onConfigUpdated: () => Promise<void>;
}

type AdminTab = 'menu_hoy' | 'jornada' | 'preguntas' | 'pedidos' | 'qr_nfc' | 'reglas';

export function AdminPanel({ onBackClient, onConfigUpdated }: AdminPanelProps) {
  const [pin, setPin] = useState(() => sessionStorage.getItem('amz_admin_pin') || '');
  const [pinInput, setPinInput] = useState('');
  const [authenticated, setAuthenticated] = useState(false);
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<AdminTab>('menu_hoy');
  const [dashboard, setDashboard] = useState<AdminDashboard | null>(null);
  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [statusMessage, setStatusMessage] = useState('');

  const [voucherQuery, setVoucherQuery] = useState('');
  const [voucherResult, setVoucherResult] = useState<{
    voucherCode: string;
    participantName: string;
    participantDoc: string;
    mesa: string;
    jornada: string;
    completedAt: string;
    redeemedAt: string | null;
    redeemedBy: string | null;
  } | null>(null);
  const [voucherError, setVoucherError] = useState('');

  const [qFilter, setQFilter] = useState<'all' | 'caqueta' | 'futbol'>('all');
  const [qSearch, setQSearch] = useState('');
  const [editingQ, setEditingQ] = useState<{
    id?: number;
    category: 'caqueta' | 'futbol';
    prompt: string;
    options: [string, string, string, string];
    correctIndex: number;
    difficulty: 'facil' | 'media' | 'dificil';
    fact: string;
  } | null>(null);

  const [tableNumber, setTableNumber] = useState('04');
  const [baseUrl, setBaseUrl] = useState(() =>
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3456'
  );
  const [qrSource, setQrSource] = useState<'qr' | 'nfc'>('qr');
  const [tableQrDataUrl, setTableQrDataUrl] = useState('');
  const [nfcFeedback, setNfcFeedback] = useState('');

  const [settingsForm, setSettingsForm] = useState({
    restaurantName: '',
    city: '',
    address: '',
    phone: '',
    secondsPerQuestion: 12,
    maxDailyWinners: 10,
    contestEnabled: true,
    strictAnticheat: true,
  });

  const loadAll = async (activePin: string) => {
    const [dash, qRes, oRes] = await Promise.all([
      api.adminDashboard(activePin),
      api.adminQuestions(activePin),
      api.adminOrders(activePin),
    ]);
    setDashboard(dash);
    setQuestions(qRes.questions);
    setOrders(oRes.orders);
    setSettingsForm(dash.settings);
  };

  useEffect(() => {
    if (!pin) return;
    api
      .adminAuth(pin)
      .then(async () => {
        setAuthenticated(true);
        await loadAll(pin);
      })
      .catch(() => {
        sessionStorage.removeItem('amz_admin_pin');
        setPin('');
        setAuthenticated(false);
      });
  }, [pin]);

  const targetTableUrl = useMemo(() => {
    const cleanBase = baseUrl.replace(/\/+$/, '');
    return `${cleanBase}/?mesa=${encodeURIComponent(tableNumber.trim() || '01')}&origen=${qrSource}`;
  }, [baseUrl, tableNumber, qrSource]);

  useEffect(() => {
    if (!authenticated) return;
    QRCode.toDataURL(targetTableUrl, {
      width: 340,
      margin: 2,
      color: {
        dark: '#141414',
        light: '#ffffff',
      },
    })
      .then(setTableQrDataUrl)
      .catch(() => {});
  }, [targetTableUrl, authenticated]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      await api.adminAuth(pinInput);
      sessionStorage.setItem('amz_admin_pin', pinInput);
      setPin(pinInput);
      setAuthenticated(true);
      await loadAll(pinInput);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'PIN incorrecto.');
    }
  };

  const handleLookupVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setVoucherError('');
    setVoucherResult(null);
    if (!voucherQuery.trim()) return;
    try {
      const data = await api.adminLookupVoucher(pin, voucherQuery.trim().toUpperCase());
      setVoucherResult(data);
    } catch (err) {
      setVoucherError(err instanceof Error ? err.message : 'Pase no encontrado.');
    }
  };

  const handleRedeemVoucher = async (code: string) => {
    try {
      await api.adminRedeemVoucher(pin, code, 'Caja Amazon Food');
      setStatusMessage(`Pase ${code} marcado como entregado.`);
      const updated = await api.adminLookupVoucher(pin, code);
      setVoucherResult(updated);
      await loadAll(pin);
    } catch (err) {
      setVoucherError(err instanceof Error ? err.message : 'No se pudo canjear.');
    }
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQ) return;
    try {
      if (editingQ.id) {
        await api.adminUpdateQuestion(pin, editingQ.id, editingQ);
        setStatusMessage('Pregunta actualizada.');
      } else {
        await api.adminCreateQuestion(pin, editingQ);
        setStatusMessage('Nueva pregunta agregada al banco.');
      }
      setEditingQ(null);
      await loadAll(pin);
      await onConfigUpdated();
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Error guardando pregunta.');
    }
  };

  const handleToggleQuestion = async (q: AdminQuestion) => {
    await api.adminUpdateQuestion(pin, q.id, { active: !q.active });
    await loadAll(pin);
    await onConfigUpdated();
  };

  const handleDeleteQuestion = async (id: number) => {
    await api.adminDeleteQuestion(pin, id);
    setStatusMessage('Pregunta eliminada.');
    await loadAll(pin);
    await onConfigUpdated();
  };

  const handleOrderStatus = async (id: number, status: OrderRecord['status']) => {
    await api.adminUpdateOrderStatus(pin, id, status);
    await loadAll(pin);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.adminUpdateSettings(pin, settingsForm);
    setStatusMessage('Configuración del restaurante guardada.');
    await loadAll(pin);
    await onConfigUpdated();
  };

  const handleResetJornada = async () => {
    const res = await api.adminResetJornada(pin);
    setStatusMessage(`Nueva jornada iniciada (${res.jornada}). Ya se puede volver a jugar.`);
    await loadAll(pin);
    await onConfigUpdated();
  };

  const handleWriteNfc = async () => {
    setNfcFeedback('');
    const NDEFReaderCtor = (
      window as unknown as {
        NDEFReader?: new () => { write: (msg: unknown) => Promise<void> };
      }
    ).NDEFReader;
    if (!NDEFReaderCtor) {
      setNfcFeedback(
        'Este navegador no soporta Web NFC (funciona en Android Chrome sobre HTTPS). Copia la URL generada y escríbela con la app gratuita NFC Tools en iPhone o Android.'
      );
      return;
    }
    try {
      const ndef = new NDEFReaderCtor();
      await ndef.write({
        records: [{ recordType: 'url', data: targetTableUrl }],
      });
      setNfcFeedback(`¡Ficha NFC de Mesa ${tableNumber} grabada con éxito!`);
    } catch (err) {
      setNfcFeedback(err instanceof Error ? err.message : 'No se pudo escribir la etiqueta NFC.');
    }
  };

  const filteredQuestions = useMemo(() => {
    const q = qSearch.trim().toLowerCase();
    return questions.filter((item) => {
      const catOk = qFilter === 'all' || item.category === qFilter;
      const textOk =
        !q ||
        item.prompt.toLowerCase().includes(q) ||
        item.fact.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [questions, qFilter, qSearch]);

  if (!authenticated) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center bg-[var(--bg)] px-4 py-10">
        <button
          type="button"
          onClick={onBackClient}
          className="btn-outline mb-6 inline-flex w-fit items-center gap-2 px-4 py-2 text-xs"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Volver a la vista cliente</span>
        </button>

        <section className="card-ink p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <img
              src={assetUrl('images/amazon-food-logo.png')}
              alt="Amazon Food"
              className="h-14 w-auto object-contain"
            />
            <Sticker name="admin-gear" size={44} />
          </div>

          <h1 className="mt-4 font-display text-2xl font-extrabold text-[var(--ink)]">
            Administración Amazon Food
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Ingresa el PIN de caja/administración para gestionar preguntas, validar almuerzos
            ganadores y generar QR/NFC de mesas. (PIN inicial:{' '}
            <strong className="text-[var(--ink)]">2026</strong>)
          </p>

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <input
              type="password"
              inputMode="numeric"
              required
              placeholder="PIN de acceso"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              className="brand-input tabular-nums text-center text-lg tracking-widest"
            />
            {authError && <p className="text-xs font-bold text-[var(--danger)]">{authError}</p>}
            <button type="submit" className="btn-orange w-full py-3 text-sm">
              Entrar al panel
            </button>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-12 text-[var(--ink)]">
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackClient}
              className="btn-outline inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Vista Cliente</span>
            </button>
            <img
              src={assetUrl('images/amazon-food-logo.png')}
              alt="Amazon Food"
              className="h-10 w-auto object-contain"
            />
            <div>
              <h1 className="font-display text-lg font-extrabold text-[var(--ink)] sm:text-xl">
                Panel Amazon Food · Florencia
              </h1>
              <p className="text-xs text-[var(--muted)]">
                Jornada activa: <span className="tabular-nums font-bold">{dashboard?.jornada}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadAll(pin)}
            className="btn-outline inline-flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Actualizar datos</span>
          </button>
        </div>

        {statusMessage && (
          <div className="no-print mt-4 flex items-center justify-between rounded-xl border-2 border-[var(--border-bold)] bg-[var(--brand-orange-soft)] px-4 py-3 text-xs font-bold text-[var(--ink)]">
            <span>{statusMessage}</span>
            <button type="button" onClick={() => setStatusMessage('')} className="underline">
              Cerrar
            </button>
          </div>
        )}

        {/* Tabs with Stickers */}
        <div className="no-print no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-1">
          {(
            [
              { id: 'menu_hoy', label: 'Menú del Día', sticker: 'dish-lunch' },
              { id: 'jornada', label: 'Jornada & Canje', sticker: 'trophy-lunch' },
              { id: 'preguntas', label: `Banco (${questions.length})`, sticker: 'medal-star' },
              { id: 'pedidos', label: `Pedidos (${orders.length})`, sticker: 'order-bag' },
              { id: 'qr_nfc', label: 'QR y NFC Mesas', sticker: 'qr-scan' },
              { id: 'reglas', label: 'Reglas & Local', sticker: 'admin-gear' },
            ] as Array<{ id: AdminTab; label: string; sticker: StickerName }>
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition ${
                  active
                    ? 'border-[var(--border-bold)] bg-[var(--brand-black)] text-white'
                    : 'border-[var(--border-subtle)] bg-white text-[var(--ink)] hover:border-[var(--brand-orange)]'
                }`}
              >
                <Sticker name={item.sticker} size={20} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 0: MENÚ DEL DÍA */}
        {tab === 'menu_hoy' && (
          <DailyMenuEditor
            pin={pin}
            onSaved={async () => {
              await onConfigUpdated();
            }}
            onMessage={(msg) => setStatusMessage(msg)}
          />
        )}

        {/* TAB 1: JORNADA & CANJE */}
        {tab === 'jornada' && dashboard && (
          <div className="mt-6 space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="card-white p-4">
                <p className="text-xs font-semibold text-[var(--muted)]">Participantes hoy</p>
                <p className="tabular-nums mt-1 font-display text-3xl font-extrabold">
                  {dashboard.kpis.attemptsToday}
                </p>
              </div>
              <div className="card-white p-4">
                <p className="text-xs font-semibold text-[var(--muted)]">Almuerzos ganados</p>
                <p className="tabular-nums mt-1 font-display text-3xl font-extrabold text-[var(--brand-orange-deep)]">
                  {dashboard.kpis.winnersToday} / {dashboard.settings.maxDailyWinners}
                </p>
              </div>
              <div className="card-white p-4">
                <p className="text-xs font-semibold text-[var(--muted)]">Premios canjeados</p>
                <p className="tabular-nums mt-1 font-display text-3xl font-extrabold text-[var(--ink)]">
                  {dashboard.kpis.redeemedToday}
                </p>
              </div>
              <div className="card-white p-4">
                <p className="text-xs font-semibold text-[var(--muted)]">
                  Pedidos activos en cocina
                </p>
                <p className="tabular-nums mt-1 font-display text-3xl font-extrabold text-[var(--brand-orange-deep)]">
                  {dashboard.kpis.activeOrders}
                </p>
              </div>
            </div>

            {/* Voucher Validator */}
            <section className="card-ink p-5 sm:p-6">
              <div className="flex items-center gap-2.5">
                <Sticker name="voucher-ticket" size={32} />
                <h2 className="font-display text-lg font-extrabold">
                  Validar y canjear pase de Almuerzo Gratis
                </h2>
              </div>
              <form onSubmit={handleLookupVoucher} className="mt-3 flex flex-wrap gap-3">
                <input
                  type="text"
                  placeholder="Ej. AMZ-7K2P-CAQ"
                  value={voucherQuery}
                  onChange={(e) => setVoucherQuery(e.target.value.toUpperCase())}
                  className="brand-input tabular-nums max-w-xs uppercase"
                />
                <button type="submit" className="btn-orange px-5 py-2.5 text-sm">
                  Buscar código
                </button>
              </form>

              {voucherError && (
                <p className="mt-3 text-sm font-bold text-[var(--danger)]">{voucherError}</p>
              )}

              {voucherResult && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--brand-orange-soft)] p-4">
                  <div>
                    <p className="tabular-nums font-display text-lg font-extrabold text-[var(--brand-orange-deep)]">
                      {voucherResult.voucherCode}
                    </p>
                    <p className="text-sm font-semibold text-[var(--ink)]">
                      {voucherResult.participantName} · Doc: {voucherResult.participantDoc} · Mesa{' '}
                      {voucherResult.mesa}
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      {voucherResult.redeemedAt
                        ? `Ya canjeado el ${new Date(voucherResult.redeemedAt).toLocaleString('es-CO')}`
                        : 'Disponible para entregar almuerzo'}
                    </p>
                  </div>

                  {!voucherResult.redeemedAt ? (
                    <button
                      type="button"
                      onClick={() => handleRedeemVoucher(voucherResult.voucherCode)}
                      className="btn-black inline-flex items-center gap-2 px-5 py-2.5 text-xs"
                    >
                      <Sticker name="shield-check" size={18} />
                      <span>Confirmar entrega de almuerzo</span>
                    </button>
                  ) : (
                    <span className="rounded-full bg-[var(--brand-black)] px-3.5 py-1.5 text-xs font-extrabold text-white">
                      CANJEADO
                    </span>
                  )}
                </div>
              )}
            </section>

            {/* Attempts Table */}
            <section className="card-white overflow-hidden">
              <div className="border-b border-[var(--border-subtle)] px-5 py-4">
                <h2 className="font-display text-lg font-extrabold">
                  Participaciones de la jornada
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[var(--surface)] text-xs text-[var(--muted)]">
                    <tr>
                      <th className="px-4 py-3">Comensal</th>
                      <th className="px-4 py-3">Categoría</th>
                      <th className="px-4 py-3">Mesa / Vía</th>
                      <th className="px-4 py-3">Resultado</th>
                      <th className="px-4 py-3">Código Pase</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {dashboard.attempts.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-[var(--muted)]">
                          Aún no hay participaciones en esta jornada.
                        </td>
                      </tr>
                    ) : (
                      dashboard.attempts.map((a) => (
                        <tr key={a.id}>
                          <td className="px-4 py-3">
                            <p className="font-bold">{a.participantName}</p>
                            <p className="tabular-nums text-xs text-[var(--muted)]">
                              {a.participantDoc}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs font-bold">
                            {a.category === 'futbol' ? 'Fútbol Colombia' : 'Cultura Caquetá'}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            Mesa {a.mesa} ({a.origen?.toUpperCase()})
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                                a.status === 'won'
                                  ? 'bg-[var(--brand-orange)] text-white'
                                  : a.cheatReason
                                    ? 'bg-[oklch(0.95_0.04_25)] text-[var(--danger)]'
                                    : 'bg-[var(--surface)] text-[var(--muted)]'
                              }`}
                            >
                              {a.status === 'won'
                                ? `Ganó · ${(a.totalElapsedMs / 1000).toFixed(1)}s`
                                : a.cheatReason
                                  ? `Anulado (${a.cheatReason})`
                                  : a.status === 'in_progress'
                                    ? 'En curso'
                                    : a.status === 'expired'
                                      ? 'Tiempo agotado'
                                      : 'No acertó'}
                            </span>
                          </td>
                          <td className="tabular-nums px-4 py-3 font-extrabold text-[var(--brand-orange-deep)]">
                            {a.voucherCode || '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: BANCO DE PREGUNTAS */}
        {tab === 'preguntas' && (
          <div className="mt-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'all', label: 'Todas' },
                  { id: 'caqueta', label: 'Cultura Caquetá' },
                  { id: 'futbol', label: 'Fútbol Colombiano' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setQFilter(f.id as 'all' | 'caqueta' | 'futbol')}
                    className={`rounded-full border px-4 py-2 text-xs font-bold ${
                      qFilter === f.id
                        ? 'border-[var(--border-bold)] bg-[var(--brand-black)] text-white'
                        : 'border-[var(--border-subtle)] bg-white text-[var(--muted)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
                  <input
                    type="search"
                    value={qSearch}
                    onChange={(e) => setQSearch(e.target.value)}
                    placeholder="Filtrar pregunta..."
                    className="brand-input py-1.5 pl-9 text-xs"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setEditingQ({
                    category: 'caqueta',
                    prompt: '',
                    options: ['', '', '', ''],
                    correctIndex: 0,
                    difficulty: 'media',
                    fact: '',
                  })
                }
                className="btn-orange inline-flex items-center gap-1.5 px-4 py-2 text-xs"
              >
                <Plus className="h-4 w-4" />
                <span>Nueva pregunta</span>
              </button>
            </div>

            <div className="grid gap-3">
              {filteredQuestions.map((q) => (
                <article key={q.id} className="card-white p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold ${
                            q.category === 'caqueta'
                              ? 'bg-[var(--brand-green-soft)] text-[var(--ink)]'
                              : 'bg-[var(--brand-orange-soft)] text-[var(--brand-orange-deep)]'
                          }`}
                        >
                          <Sticker
                            name={q.category === 'caqueta' ? 'caqueta-leaf' : 'futbol-ball'}
                            size={16}
                          />
                          <span>{q.category === 'caqueta' ? 'Caquetá' : 'Fútbol Colombia'}</span>
                        </span>
                        <span className="tabular-nums text-[var(--muted)]">
                          Mostrada {q.timesShown} · Aciertos {q.timesCorrect}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-extrabold text-[var(--ink)]">
                        {q.prompt}
                      </h3>
                      <p className="text-xs font-semibold text-[var(--brand-orange-deep)]">
                        Correcta: {q.options[q.correctIndex]}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleQuestion(q)}
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          q.active
                            ? 'bg-[var(--brand-black)] text-white'
                            : 'bg-[var(--surface)] text-[var(--muted)]'
                        }`}
                      >
                        {q.active ? 'Activa' : 'Inactiva'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingQ({
                            id: q.id,
                            category: q.category,
                            prompt: q.prompt,
                            options: [
                              q.options[0] || '',
                              q.options[1] || '',
                              q.options[2] || '',
                              q.options[3] || '',
                            ],
                            correctIndex: q.correctIndex,
                            difficulty: q.difficulty,
                            fact: q.fact,
                          })
                        }
                        className="btn-outline px-3 py-1 text-xs"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuestion(q.id)}
                        className="btn-outline p-1.5 text-[var(--danger)]"
                        aria-label="Eliminar pregunta"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: PEDIDOS DE MESA */}
        {tab === 'pedidos' && (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {orders.length === 0 ? (
              <div className="card-soft p-8 text-center text-sm text-[var(--muted)] md:col-span-2">
                Aún no han ingresado pedidos desde las mesas.
              </div>
            ) : (
              orders.map((order) => (
                <article key={order.id} className="card-white p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="tabular-nums font-display text-lg font-extrabold text-[var(--brand-orange-deep)]">
                        {order.orderCode} · Mesa {order.mesa}
                      </p>
                      <p className="text-sm font-bold">{order.customerName}</p>
                      {order.notes && (
                        <p className="mt-1 text-xs font-semibold text-[var(--danger)]">
                          Nota: {order.notes}
                        </p>
                      )}
                    </div>
                    <span className="tabular-nums font-display text-lg font-extrabold">
                      {formatCOP(order.totalCop)}
                    </span>
                  </div>

                  <ul className="mt-3 space-y-1 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--muted)]">
                    {order.items.map((it, idx) => (
                      <li key={idx} className="flex justify-between">
                        <span>
                          {it.quantity}x {it.name}
                          {it.note ? ` (${it.note})` : ''}
                        </span>
                        <span className="tabular-nums">{formatCOP(it.subtotal)}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {(['recibido', 'en_cocina', 'listo', 'entregado'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleOrderStatus(order.id, st)}
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          order.status === st
                            ? 'bg-[var(--brand-orange)] text-white'
                            : 'bg-[var(--surface)] text-[var(--muted)]'
                        }`}
                      >
                        {st.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </article>
              ))
            )}
          </div>
        )}

        {/* TAB 4: GENERADOR QR Y NFC DE MESAS */}
        {tab === 'qr_nfc' && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <section className="no-print card-white space-y-4 p-6 lg:col-span-6">
              <div className="flex items-center gap-2.5">
                <Sticker name="table-tent" size={38} />
                <h2 className="font-display text-xl font-extrabold">
                  Generar código QR y ficha NFC por mesa
                </h2>
              </div>
              <p className="text-sm text-[var(--muted)]">
                Cada mesa recibe su enlace único para reconocer el número de mesa y si el cliente
                ingresó por código QR o ficha NFC.
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">Número de mesa</label>
                  <input
                    type="text"
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    className="brand-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Tipo de etiqueta</label>
                  <div className="flex gap-2">
                    {(['qr', 'nfc'] as const).map((src) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => setQrSource(src)}
                        className={`flex-1 rounded-xl border py-2.5 text-xs font-bold ${
                          qrSource === src
                            ? 'border-[var(--border-bold)] bg-[var(--brand-black)] text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--muted)]'
                        }`}
                      >
                        {src.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">
                  Dominio / IP pública del restaurante
                </label>
                <input
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  className="brand-input text-xs"
                />
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-3 text-xs">
                <p className="font-bold text-[var(--muted)]">Enlace generado:</p>
                <p className="mt-1 break-all font-mono font-bold text-[var(--brand-orange-deep)]">
                  {targetTableUrl}
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                {tableQrDataUrl && (
                  <a
                    href={tableQrDataUrl}
                    download={`amazon-food-mesa-${tableNumber}.png`}
                    className="btn-orange inline-flex items-center gap-2 px-4 py-2.5 text-xs"
                  >
                    <Download className="h-4 w-4" />
                    <span>Descargar QR PNG</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-outline inline-flex items-center gap-2 px-4 py-2.5 text-xs"
                >
                  <Printer className="h-4 w-4" />
                  <span>Imprimir tarjeta</span>
                </button>
                <button
                  type="button"
                  onClick={handleWriteNfc}
                  className="btn-black inline-flex items-center gap-2 px-4 py-2.5 text-xs"
                >
                  <Sticker name="nfc-chip" size={18} />
                  <span>Grabar en chip NFC</span>
                </button>
              </div>

              {nfcFeedback && (
                <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--brand-orange-soft)] p-3 text-xs font-semibold text-[var(--ink)]">
                  {nfcFeedback}
                </p>
              )}
            </section>

            {/* Printable Table Tent Preview with Real Logo + Stickers */}
            <section className="print-only-card card-ink flex flex-col items-center justify-center bg-white p-7 text-center lg:col-span-6">
              <img
                src={assetUrl('images/amazon-food-logo.png')}
                alt="Amazon Food Restaurant"
                className="h-20 w-auto object-contain"
              />

              <h3 className="mt-3 font-display text-2xl font-extrabold text-[var(--ink)]">
                ¿Almuerzo Gratis o Pedir Menú?
              </h3>

              <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-[var(--brand-orange)] px-4 py-1 text-xs font-extrabold text-white">
                <Sticker name={qrSource === 'nfc' ? 'nfc-chip' : 'qr-scan'} size={18} />
                <span>Mesa {tableNumber || '01'} · Florencia, Caquetá</span>
              </div>

              {tableQrDataUrl && (
                <div className="my-5 rounded-2xl border-2 border-[var(--border-bold)] bg-white p-3">
                  <img
                    src={tableQrDataUrl}
                    alt={`QR Mesa ${tableNumber}`}
                    className="h-52 w-52"
                  />
                </div>
              )}

              <div className="flex items-center justify-center gap-4 text-xs font-bold text-[var(--ink)]">
                <span className="inline-flex items-center gap-1.5">
                  <Sticker name="trophy-lunch" size={22} />
                  <span>Almuerzo Gratis</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Sticker name="menu-book" size={22} />
                  <span>Ver La Carta</span>
                </span>
              </div>
            </section>
          </div>
        )}

        {/* TAB 5: REGLAS & RESTAURANTE */}
        {tab === 'reglas' && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <form onSubmit={handleSaveSettings} className="card-white space-y-4 p-6 lg:col-span-7">
              <h2 className="font-display text-xl font-extrabold">
                Reglas del reto e información del local
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">Nombre comercial</label>
                  <input
                    type="text"
                    value={settingsForm.restaurantName}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, restaurantName: e.target.value })
                    }
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Ciudad / Departamento</label>
                  <input
                    type="text"
                    value={settingsForm.city}
                    onChange={(e) => setSettingsForm({ ...settingsForm, city: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Dirección</label>
                  <input
                    type="text"
                    value={settingsForm.address}
                    onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">WhatsApp / Teléfono</label>
                  <input
                    type="text"
                    value={settingsForm.phone}
                    onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                    className="brand-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Segundos por pregunta</label>
                  <input
                    type="number"
                    min={10}
                    max={90}
                    value={settingsForm.secondsPerQuestion}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        secondsPerQuestion: Number(e.target.value) || 25,
                      })
                    }
                    className="brand-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">
                    Máximo de almuerzos gratis diarios
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={settingsForm.maxDailyWinners}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        maxDailyWinners: Number(e.target.value) || 10,
                      })
                    }
                    className="brand-input tabular-nums"
                  />
                </div>
              </div>

              <label className="flex items-center gap-3 pt-1 text-sm font-bold">
                <input
                  type="checkbox"
                  checked={settingsForm.contestEnabled}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, contestEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-[var(--brand-orange)]"
                />
                <span>Concurso de Almuerzo Gratis habilitado para clientes</span>
              </label>

              <label className="flex items-center gap-3 text-sm font-bold">
                <input
                  type="checkbox"
                  checked={settingsForm.strictAnticheat}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, strictAnticheat: e.target.checked })
                  }
                  className="h-4 w-4 accent-[var(--brand-orange)]"
                />
                <span>Modo Anti-Trampas estricto (anula si cambia de pestaña/app o copia)</span>
              </label>

              <button type="submit" className="btn-black px-6 py-3 text-sm">
                Guardar cambios
              </button>
            </form>

            <section className="card-ink flex flex-col justify-between p-6 lg:col-span-5">
              <div>
                <h3 className="font-display text-lg font-extrabold">Modo demostración / pruebas</h3>
                <p className="mt-2 text-sm text-[var(--muted)]">
                  Como cada persona y celular solo puede participar una vez por jornada, usa este
                  botón cuando quieras reiniciar la ronda para hacer pruebas en el restaurante sin
                  perder el historial anterior.
                </p>
              </div>

              <button
                type="button"
                onClick={handleResetJornada}
                className="btn-orange mt-6 w-full py-3 text-sm"
              >
                Iniciar nueva jornada de pruebas
              </button>
            </section>
          </div>
        )}

        {/* Question Editor Modal */}
        {editingQ && (
          <div
            className="fixed inset-0 flex items-center justify-center bg-black/60 p-4"
            style={{ zIndex: 'var(--z-modal)' }}
            onClick={() => setEditingQ(null)}
          >
            <form
              onSubmit={handleSaveQuestion}
              onClick={(e) => e.stopPropagation()}
              className="card-ink max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto bg-white p-6"
            >
              <h2 className="font-display text-xl font-extrabold">
                {editingQ.id ? 'Editar pregunta' : 'Agregar nueva pregunta'}
              </h2>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">Categoría</label>
                  <select
                    value={editingQ.category}
                    onChange={(e) =>
                      setEditingQ({
                        ...editingQ,
                        category: e.target.value as 'caqueta' | 'futbol',
                      })
                    }
                    className="brand-input text-sm"
                  >
                    <option value="caqueta">Cultura General del Caquetá</option>
                    <option value="futbol">Deporte y Fútbol Colombiano</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Dificultad</label>
                  <select
                    value={editingQ.difficulty}
                    onChange={(e) =>
                      setEditingQ({
                        ...editingQ,
                        difficulty: e.target.value as 'facil' | 'media' | 'dificil',
                      })
                    }
                    className="brand-input text-sm"
                  >
                    <option value="facil">Fácil</option>
                    <option value="media">Media</option>
                    <option value="dificil">Difícil</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">Pregunta</label>
                <textarea
                  required
                  rows={2}
                  value={editingQ.prompt}
                  onChange={(e) => setEditingQ({ ...editingQ, prompt: e.target.value })}
                  className="brand-input text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold">
                  Opciones (marca la respuesta correcta)
                </label>
                {editingQ.options.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="correctIdx"
                      checked={editingQ.correctIndex === idx}
                      onChange={() => setEditingQ({ ...editingQ, correctIndex: idx })}
                      className="h-4 w-4 accent-[var(--brand-orange)]"
                    />
                    <input
                      type="text"
                      required
                      placeholder={`Opción ${idx + 1}`}
                      value={opt}
                      onChange={(e) => {
                        const next = [...editingQ.options] as [string, string, string, string];
                        next[idx] = e.target.value;
                        setEditingQ({ ...editingQ, options: next });
                      }}
                      className="brand-input py-2 text-sm"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">
                  Dato educativo mostrado tras responder
                </label>
                <textarea
                  required
                  rows={2}
                  value={editingQ.fact}
                  onChange={(e) => setEditingQ({ ...editingQ, fact: e.target.value })}
                  className="brand-input text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingQ(null)}
                  className="btn-outline px-4 py-2 text-xs"
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-orange px-5 py-2 text-xs">
                  Guardar pregunta
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
