// Created: 15:45 09-Dec-2026
// Updated: 21:58 09-Dec-2026
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { ArrowLeft, ArrowRight, RefreshCw } from 'lucide-react';
import { motion } from 'motion/react';
import QRCode from 'qrcode';
import { assetUrl } from '../lib/assets';
import {
  api,
  type ContestStatusResponse,
  type PublicQuestion,
  type QuizCategory,
  type RestaurantConfig,
  saveGuestMeta,
} from '../lib/api';
import { soundFX } from '../lib/sound';
import { Sticker } from './Sticker';

interface TriviaExperienceProps {
  config: RestaurantConfig;
  initialStatus: ContestStatusResponse | null;
  defaultCategory?: QuizCategory;
  deviceToken: string;
  mesa: string;
  origen: 'qr' | 'nfc';
  onBackHome: () => void;
  onGoMenu: () => void;
  onStatusUpdated: () => Promise<void>;
}

type TriviaPhase = 'register' | 'question' | 'between' | 'won' | 'lost' | 'disqualified';

const VIOLATION_MESSAGES: Record<string, string> = {
  tab_switch: 'Saliste de la pestaña o minimizaste el navegador mientras corría el reloj.',
  window_blur: 'Cambiaste de aplicación o abriste otra ventana durante la pregunta.',
  copy_attempt: 'Intentaste copiar o abrir el menú contextual sobre la pregunta.',
  screenshot_shortcut: 'Detectamos un atajo de captura de pantalla durante la pregunta.',
};

function categoryTitle(cat: QuizCategory) {
  return cat === 'caqueta' ? 'Cultura General del Caquetá' : 'Deporte y Fútbol Colombiano';
}

export function TriviaExperience({
  config,
  initialStatus,
  defaultCategory = 'caqueta',
  deviceToken,
  mesa,
  origen,
  onBackHome,
  onGoMenu,
  onStatusUpdated,
}: TriviaExperienceProps) {
  const [phase, setPhase] = useState<TriviaPhase>(() => {
    if (initialStatus?.participated) {
      if (initialStatus.status === 'won') return 'won';
      if (initialStatus.disqualified) return 'disqualified';
      if (initialStatus.status === 'in_progress') {
        if (initialStatus.awaitingNext) return 'between';
        if (initialStatus.activeQuestion) return 'question';
      }
      return 'lost';
    }
    return 'register';
  });

  const [selectedCategory, setSelectedCategory] = useState<QuizCategory>(
    initialStatus?.category || defaultCategory
  );
  const [name, setName] = useState(initialStatus?.participantName || '');
  const [doc, setDoc] = useState('');
  const [tableInput, setTableInput] = useState(mesa || initialStatus?.mesa || '04');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [attemptId, setAttemptId] = useState(initialStatus?.attemptId || '');
  const [question, setQuestion] = useState<PublicQuestion | null>(
    initialStatus?.activeQuestion || null
  );
  const [secondsLeft, setSecondsLeft] = useState(config.secondsPerQuestion);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [betweenState, setBetweenState] = useState<{
    fact: string;
    completedSteps: number;
    totalSteps: number;
  }>(() => ({
    fact: '¡Excelente respuesta! Pulsa continuar cuando estés listo para la siguiente pregunta.',
    completedSteps: initialStatus?.completedSteps || 1,
    totalSteps: initialStatus?.totalSteps || config.questionsPerAttempt || 4,
  }));

  const [cheatReason, setCheatReason] = useState<string>(
    initialStatus?.cheatReason || 'tab_switch'
  );
  const [shieldBlurred, setShieldBlurred] = useState(false);
  const [liveClock, setLiveClock] = useState(() =>
    new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  const [wonInfo, setWonInfo] = useState<{
    voucherCode: string;
    participantName: string;
    mesa: string;
    category: QuizCategory;
    totalElapsedMs: number;
    fact: string;
    redeemedAt?: string | null;
  } | null>(() =>
    initialStatus?.status === 'won' && initialStatus.voucherCode
      ? {
          voucherCode: initialStatus.voucherCode,
          participantName: initialStatus.participantName || 'Comensal Amazon Food',
          mesa: initialStatus.mesa || mesa || 'Mesa',
          category: initialStatus.category || 'caqueta',
          totalElapsedMs: initialStatus.totalElapsedMs || 0,
          fact: `¡Superaste las ${initialStatus.totalSteps || 4} preguntas seguidas sin trampas!`,
          redeemedAt: initialStatus.redeemedAt,
        }
      : null
  );

  const [lostInfo, setLostInfo] = useState<{
    timedOut: boolean;
    quotaExhausted: boolean;
    fact: string;
    correctOptionText?: string;
    alreadyParticipated?: boolean;
  } | null>(() => {
    if (
      initialStatus?.participated &&
      !initialStatus.disqualified &&
      (initialStatus.status === 'lost' || initialStatus.status === 'expired')
    ) {
      return {
        timedOut: initialStatus.status === 'expired',
        quotaExhausted: false,
        alreadyParticipated: true,
        fact: 'Ya registraste tu intento en la jornada de hoy. Recuerda que puedes participar una vez por jornada.',
      };
    }
    return null;
  });

  const [qrDataUrl, setQrDataUrl] = useState('');
  const timeoutSubmittedRef = useRef(false);
  const violationTriggeredRef = useRef(false);

  // Keep synced with category shortcut clicked in Hub while on register
  useEffect(() => {
    if (phase === 'register' && !initialStatus?.participated) {
      setSelectedCategory(defaultCategory);
    }
  }, [defaultCategory, phase, initialStatus?.participated]);

  // Live clock for anti-screenshot watermark & live winner pass verification
  useEffect(() => {
    if (phase !== 'question' && phase !== 'won') return;
    const id = window.setInterval(() => {
      setLiveClock(
        new Date().toLocaleTimeString('es-CO', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Generate QR for winner pass
  useEffect(() => {
    if (phase !== 'won' || !wonInfo?.voucherCode) return;
    QRCode.toDataURL(wonInfo.voucherCode, {
      width: 220,
      margin: 1,
      color: {
        dark: '#141414',
        light: '#ffffff',
      },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [phase, wonInfo?.voucherCode]);

  const triggerAnticheatViolation = useCallback(
    async (reason: string) => {
      if (!config.strictAnticheat || !attemptId || violationTriggeredRef.current) return;
      violationTriggeredRef.current = true;
      setShieldBlurred(true);
      try {
        const res = await api.reportViolation(attemptId, reason);
        if (res.disqualified) {
          soundFX.wrong();
          setCheatReason(reason);
          setPhase('disqualified');
          await onStatusUpdated();
        }
      } catch {
        setCheatReason(reason);
        setPhase('disqualified');
      } finally {
        setShieldBlurred(false);
      }
    },
    [attemptId, config.strictAnticheat, onStatusUpdated]
  );

  // Real-time Anti-Cheat Guard during active question
  useEffect(() => {
    if (phase !== 'question' || !question || !attemptId || !config.strictAnticheat) {
      setShieldBlurred(false);
      return;
    }

    violationTriggeredRef.current = false;
    let blurGraceTimer: number | undefined;

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        setShieldBlurred(true);
        void triggerAnticheatViolation('tab_switch');
      }
    };

    const onBlur = () => {
      setShieldBlurred(true);
      blurGraceTimer = window.setTimeout(() => {
        if (!document.hasFocus()) {
          void triggerAnticheatViolation('window_blur');
        } else {
          setShieldBlurred(false);
        }
      }, 900);
    };

    const onFocus = () => {
      if (blurGraceTimer) window.clearTimeout(blurGraceTimer);
      if (!violationTriggeredRef.current) {
        setShieldBlurred(false);
      }
    };

    const onCopyOrCut = (e: ClipboardEvent) => {
      e.preventDefault();
      void triggerAnticheatViolation('copy_attempt');
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const isMacScreenshot = e.metaKey && e.shiftKey && ['3', '4', '5'].includes(e.key);
      const isPrintScreen = e.key === 'PrintScreen';
      const isCopyShortcut = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c';
      if (isMacScreenshot || isPrintScreen) {
        e.preventDefault();
        void triggerAnticheatViolation('screenshot_shortcut');
      } else if (isCopyShortcut) {
        e.preventDefault();
        void triggerAnticheatViolation('copy_attempt');
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('copy', onCopyOrCut);
    document.addEventListener('cut', onCopyOrCut);
    document.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      if (blurGraceTimer) window.clearTimeout(blurGraceTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('copy', onCopyOrCut);
      document.removeEventListener('cut', onCopyOrCut);
      document.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [phase, question?.id, attemptId, config.strictAnticheat, triggerAnticheatViolation]);

  // Countdown timer during active question
  useEffect(() => {
    if (phase !== 'question' || !question) return;
    timeoutSubmittedRef.current = false;
    setSecondsLeft(question.secondsLimit);
    setSelectedIdx(null);

    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          if (!timeoutSubmittedRef.current) {
            timeoutSubmittedRef.current = true;
            void submitAnswer(-1);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [phase, question?.id]);

  const timerProgress = useMemo(() => {
    const limit = config.secondsPerQuestion || question?.secondsLimit || 12;
    return Math.max(0, Math.min(1, secondsLeft / limit));
  }, [secondsLeft, question?.secondsLimit, config.secondsPerQuestion]);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      soundFX.tap();
      const res = await api.startContest({
        participantName: name,
        participantDoc: doc,
        deviceToken,
        category: selectedCategory,
        mesa: tableInput || 'Mesa',
        origen,
      });
      saveGuestMeta({ doc, name });
      setAttemptId(res.attemptId);
      setQuestion(res.question);
      setPhase('question');
      await onStatusUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos iniciar el reto.');
      await onStatusUpdated();
    } finally {
      setLoading(false);
    }
  };

  const submitAnswer = async (idx: number) => {
    if (!attemptId || loading || violationTriggeredRef.current) return;
    setSelectedIdx(idx);
    setLoading(true);
    setError('');
    try {
      const res = await api.answerQuestion({
        attemptId,
        selectedIndex: idx,
      });

      if (!res.correct || res.quotaExhausted) {
        soundFX.wrong();
        const correctText =
          typeof res.correctOptionIndex === 'number' && question
            ? question.options[res.correctOptionIndex]
            : undefined;
        setLostInfo({
          timedOut: Boolean(res.timedOut),
          quotaExhausted: Boolean(res.quotaExhausted),
          fact: res.fact,
          correctOptionText: correctText,
        });
        setPhase('lost');
        await onStatusUpdated();
        return;
      }

      if (res.status === 'in_progress') {
        soundFX.correct();
        setBetweenState({
          fact: res.fact,
          completedSteps: res.completedSteps || (question?.step || 1),
          totalSteps: res.totalSteps || (question?.totalSteps || 4),
        });
        setQuestion(null);
        setPhase('between');
        return;
      }

      if (res.status === 'won' && res.voucherCode) {
        soundFX.win();
        confetti({
          particleCount: 100,
          spread: 78,
          origin: { y: 0.6 },
          colors: ['#F47B20', '#141414', '#8BC53F', '#ffffff'],
        });
        setWonInfo({
          voucherCode: res.voucherCode,
          participantName: res.participantName || name,
          mesa: res.mesa || tableInput,
          category: res.category || selectedCategory,
          totalElapsedMs: res.totalElapsedMs || 0,
          fact: res.fact,
        });
        setPhase('won');
        await onStatusUpdated();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error validando tu respuesta.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadNextQuestion = async () => {
    if (!attemptId || loading) return;
    setLoading(true);
    setError('');
    try {
      soundFX.tap();
      const res = await api.nextQuestion(attemptId);
      setQuestion(res.question);
      setPhase('question');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos cargar la siguiente pregunta.');
    } finally {
      setLoading(false);
    }
  };

  const totalStepsCount = question?.totalSteps || config.questionsPerAttempt || 4;

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-28 text-[var(--ink)]">
      {/* Header */}
      <header
        className="sticky top-0 border-b border-[var(--border-subtle)] bg-white/95 backdrop-blur-sm"
        style={{ zIndex: 'var(--z-sticky)' }}
      >
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={onBackHome}
            className="btn-outline inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Inicio</span>
          </button>

          <img
            src={assetUrl('images/amazon-food-logo.png')}
            alt={config.restaurantName}
            className="h-9 w-auto object-contain"
          />

          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-orange-soft)] px-3 py-1 text-xs font-extrabold text-[var(--brand-orange-deep)]">
            <Sticker name="trophy-lunch" size={18} />
            <span className="tabular-nums">{config.remainingSpots} hoy</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-6 sm:px-6">
        {/* REGISTER & CATEGORY SELECTION PHASE */}
        {phase === 'register' && (
          <section className="card-ink p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 rounded-full bg-[var(--brand-orange)] px-3.5 py-1.5 text-xs font-extrabold text-white">
                <Sticker name="trophy-lunch" size={20} />
                <span>{totalStepsCount} PREGUNTAS · 1 CATEGORÍA</span>
              </div>
              <span className="tabular-nums text-xs font-bold text-[var(--brand-orange-deep)]">
                {config.remainingSpots} cupos disponibles hoy
              </span>
            </div>

            <h1 className="mt-4 font-display text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">
              Elige tu categoría y acierta {totalStepsCount} preguntas seguidas
            </h1>

            <p className="mt-1.5 text-xs text-[var(--muted)] sm:text-sm">
              No combinamos ambas categorías: escoge en cuál quieres competir hoy.
            </p>

            {/* Single-Category Picker */}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {(
                [
                  {
                    id: 'caqueta',
                    title: 'Cultura del Caquetá',
                    sub: `${totalStepsCount} preguntas de nuestra tierra`,
                    sticker: 'caqueta-macaw',
                  },
                  {
                    id: 'futbol',
                    title: 'Fútbol Colombiano',
                    sub: `${totalStepsCount} preguntas de deporte nacional`,
                    sticker: 'futbol-ball',
                  },
                ] as const
              ).map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      soundFX.tap();
                      setSelectedCategory(cat.id);
                    }}
                    className={`flex items-center gap-3 rounded-2xl border-2 p-3.5 text-left transition ${
                      active
                        ? 'border-[var(--border-bold)] bg-[var(--brand-orange-soft)]'
                        : 'border-[var(--border-subtle)] bg-white hover:border-[var(--brand-orange)]'
                    }`}
                  >
                    <Sticker name={cat.sticker} size={44} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-extrabold text-[var(--brand-orange-deep)]">
                        {active ? 'Seleccionada' : 'Tocar para elegir'}
                      </p>
                      <p className="font-display text-sm font-extrabold text-[var(--ink)] sm:text-base">
                        {cat.title}
                      </p>
                      <p className="text-[11px] text-[var(--muted)]">{cat.sub}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Anti-Cheat Clear Rules */}
            {config.strictAnticheat && (
              <div className="mt-4 flex items-start gap-3 rounded-xl border border-[var(--border-bold)] bg-[var(--surface)] p-3.5">
                <Sticker name="shield-check" size={34} />
                <div className="text-xs">
                  <p className="font-extrabold text-[var(--ink)]">
                    Modo Anti-Trampas Activo ({config.secondsPerQuestion} s por pregunta)
                  </p>
                  <p className="mt-0.5 text-[var(--muted)]">
                    Para evitar búsquedas en ChatGPT o capturas: si sales de esta pantalla, cambias
                    de app o intentas copiar el texto mientras corre el reloj, el intento se anula
                    al instante.
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleStart} className="mt-5 space-y-4">
              <div>
                <label htmlFor="guest-name" className="mb-1.5 block text-sm font-bold">
                  Tu nombre completo
                </label>
                <input
                  id="guest-name"
                  type="text"
                  required
                  minLength={2}
                  placeholder="Ej. Camila Rojas"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="brand-input"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="guest-doc" className="mb-1.5 block text-sm font-bold">
                    Cédula o celular (1 intento por jornada)
                  </label>
                  <input
                    id="guest-doc"
                    type="text"
                    required
                    minLength={5}
                    placeholder="Ej. 1117542890 o 311..."
                    value={doc}
                    onChange={(e) => setDoc(e.target.value)}
                    className="brand-input tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="guest-table" className="mb-1.5 block text-sm font-bold">
                    Número de mesa
                  </label>
                  <input
                    id="guest-table"
                    type="text"
                    required
                    placeholder="Ej. 04"
                    value={tableInput}
                    onChange={(e) => setTableInput(e.target.value)}
                    className="brand-input tabular-nums"
                  />
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2.5 rounded-xl border-2 border-[var(--danger)] bg-[oklch(0.96_0.025_25)] p-3.5 text-sm font-semibold text-[var(--danger)]">
                  <Sticker name="shield-check" size={24} />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={loading || config.remainingSpots <= 0}
                  className="btn-orange inline-flex w-full items-center justify-center gap-2 px-6 py-3.5 text-base sm:w-auto disabled:opacity-50"
                >
                  <Sticker name="rocket-fast" size={24} />
                  <span>
                    {loading
                      ? 'Sorteando 4 preguntas...'
                      : `Iniciar ${totalStepsCount} preguntas ahora`}
                  </span>
                  <ArrowRight className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={onGoMenu}
                  className="btn-outline inline-flex w-full items-center justify-center gap-2 px-5 py-3.5 text-sm sm:w-auto"
                >
                  <Sticker name="menu-book" size={20} />
                  <span>Prefiero ver La Carta</span>
                </button>
              </div>
            </form>
          </section>
        )}

        {/* ACTIVE QUESTION PHASE (Anti-Copy + Blur Shield + 4-Step Progress + Live Watermark) */}
        {phase === 'question' && question && (
          <section
            className="card-ink relative overflow-hidden p-5 select-none sm:p-8"
            style={{
              WebkitUserSelect: 'none',
              userSelect: 'none',
              WebkitTouchCallout: 'none',
            }}
          >
            {/* Dynamic Anti-Screenshot Watermark */}
            <div className="pointer-events-none mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface)] px-3 py-1.5 text-[11px] font-bold text-[var(--muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Sticker name="shield-check" size={16} />
                <span>Escudo Anti-Trampas activo · No salgas de la pantalla</span>
              </span>
              <span className="tabular-nums font-mono">
                Mesa {tableInput} · {liveClock}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--brand-black)] px-3 text-xs font-extrabold text-white">
                    <Sticker
                      name={question.category === 'caqueta' ? 'caqueta-leaf' : 'futbol-ball'}
                      size={18}
                    />
                    <span>
                      Pregunta {question.step} de {question.totalSteps}
                    </span>
                  </span>
                  <span className="text-xs font-bold text-[var(--brand-orange-deep)]">
                    {question.categoryLabel}
                  </span>
                </div>

                {/* 4-Step Progress Segments */}
                <div className="flex items-center gap-1.5 pt-1">
                  {Array.from({ length: question.totalSteps }).map((_, idx) => (
                    <div
                      key={idx}
                      className={`h-2.5 w-10 rounded-full transition ${
                        idx + 1 < question.step
                          ? 'bg-[var(--brand-black)]'
                          : idx + 1 === question.step
                            ? 'bg-[var(--brand-orange)]'
                            : 'bg-[var(--border-subtle)]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Circular SVG Timer */}
              <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
                  <circle
                    cx="32"
                    cy="32"
                    r="27"
                    fill="none"
                    stroke="var(--border-subtle)"
                    strokeWidth="5"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r="27"
                    fill="none"
                    stroke={secondsLeft <= 4 ? 'var(--danger)' : 'var(--brand-orange)'}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 27}
                    strokeDashoffset={(1 - timerProgress) * (2 * Math.PI * 27)}
                    style={{ transition: 'stroke-dashoffset 0.35s linear' }}
                  />
                </svg>
                <span
                  className={`tabular-nums absolute font-display text-lg font-extrabold ${
                    secondsLeft <= 4 ? 'text-[var(--danger)]' : 'text-[var(--ink)]'
                  }`}
                >
                  {secondsLeft}s
                </span>
              </div>
            </div>

            <div className={`transition duration-150 ${shieldBlurred ? 'blur-md opacity-25' : ''}`}>
              <h2 className="mt-5 font-display text-xl font-extrabold leading-snug text-[var(--ink)] sm:text-2xl">
                {question.prompt}
              </h2>

              <div className="mt-5 grid gap-3">
                {question.options.map((opt, idx) => {
                  const letter = ['A', 'B', 'C', 'D'][idx] || String(idx + 1);
                  const isSelected = selectedIdx === idx;
                  return (
                    <motion.button
                      key={`${question.id}-${idx}`}
                      type="button"
                      whileTap={{ scale: 0.985 }}
                      disabled={loading || shieldBlurred}
                      onClick={() => submitAnswer(idx)}
                      className={`flex min-h-[56px] w-full items-center gap-3.5 rounded-xl border-2 p-3.5 text-left transition ${
                        isSelected
                          ? 'border-[var(--border-bold)] bg-[var(--brand-orange-soft)]'
                          : 'border-[var(--border-subtle)] bg-white hover:border-[var(--brand-orange)]'
                      }`}
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--brand-black)] text-xs font-extrabold text-white">
                        {letter}
                      </span>
                      <span className="text-sm font-semibold text-[var(--ink)] sm:text-base">
                        {opt}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {error && <p className="mt-4 text-sm font-bold text-[var(--danger)]">{error}</p>}
          </section>
        )}

        {/* BETWEEN STEPS (Clock Paused Until User Presses Continue) */}
        {phase === 'between' && (
          <section className="card-ink p-6 text-center sm:p-8">
            <div className="mx-auto flex justify-center">
              <Sticker name="thumbs-up" size={80} />
            </div>

            <h2 className="mt-3 font-display text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">
              ¡Correcto! Vas {betweenState.completedSteps} de {betweenState.totalSteps}
            </h2>

            <div className="card-soft mt-4 flex items-start gap-3 p-4 text-left">
              <Sticker name="medal-star" size={38} />
              <div>
                <p className="text-xs font-extrabold text-[var(--brand-orange-deep)]">
                  Dato verificado · {categoryTitle(selectedCategory)}
                </p>
                <p className="mt-0.5 text-sm text-[var(--ink)]">{betweenState.fact}</p>
              </div>
            </div>

            <p className="mt-4 text-sm text-[var(--muted)]">
              El reloj de {config.secondsPerQuestion} segundos está pausado. Cuando presiones el
              botón saldrá la{' '}
              <strong className="text-[var(--ink)]">
                Pregunta {betweenState.completedSteps + 1} de {betweenState.totalSteps}
              </strong>
              .
            </p>

            {error && <p className="mt-3 text-sm font-bold text-[var(--danger)]">{error}</p>}

            <button
              type="button"
              disabled={loading}
              onClick={handleLoadNextQuestion}
              className="btn-orange mt-5 inline-flex items-center justify-center gap-2.5 px-7 py-3.5 text-base disabled:opacity-50"
            >
              <Sticker
                name={selectedCategory === 'caqueta' ? 'caqueta-macaw' : 'futbol-whistle'}
                size={24}
              />
              <span>
                {loading
                  ? 'Cargando...'
                  : `Ir a la Pregunta ${betweenState.completedSteps + 1} de ${betweenState.totalSteps}`}
              </span>
              <ArrowRight className="h-5 w-5" />
            </button>
          </section>
        )}

        {/* DISQUALIFIED BY ANTI-CHEAT */}
        {phase === 'disqualified' && (
          <section className="card-ink p-6 text-center sm:p-8">
            <div className="mx-auto flex justify-center">
              <Sticker name="shield-check" size={84} />
            </div>

            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[oklch(0.95_0.04_25)] px-3.5 py-1 text-xs font-extrabold text-[var(--danger)]">
              INTENTO ANULADO POR SEGURIDAD
            </div>

            <h2 className="mt-3 font-display text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">
              Se bloqueó el reto en esta jornada
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm text-[var(--muted)]">
              {VIOLATION_MESSAGES[cheatReason] || VIOLATION_MESSAGES.tab_switch}
            </p>

            <div className="card-soft mx-auto mt-4 max-w-md p-4 text-left text-xs text-[var(--muted)]">
              Para mantener el juego justo contra consultas externas o capturas, cada comensal
              tiene un único intento continuo por jornada. ¡Te invitamos a pedir directo de La Carta!
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onGoMenu}
                className="btn-orange inline-flex items-center gap-2 px-6 py-3.5 text-base"
              >
                <Sticker name="menu-book" size={24} />
                <span>Abrir La Carta y Pedir</span>
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="btn-outline px-5 py-3.5 text-sm"
              >
                Volver al inicio
              </button>
            </div>
          </section>
        )}

        {/* WINNER PHASE */}
        {phase === 'won' && wonInfo && (
          <section className="card-ink overflow-hidden p-5 sm:p-8">
            <div className="text-center">
              <div className="inline-flex items-center gap-2 rounded-full bg-[var(--brand-orange)] px-4 py-1.5 text-xs font-extrabold text-white">
                <Sticker name="confetti" size={22} />
                <span>¡GANASTE TU ALMUERZO GRATIS!</span>
              </div>

              <div className="mt-4 flex items-center justify-center gap-3">
                <img
                  src={assetUrl('images/amazon-food-logo.png')}
                  alt={config.restaurantName}
                  className="h-14 w-auto object-contain"
                />
                <Sticker name="laurel-crest" size={54} />
              </div>

              <h2 className="mt-2 font-display text-3xl font-extrabold text-[var(--ink)]">
                Pase Oficial Amazon Food
              </h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                {categoryTitle(wonInfo.category)} ({config.questionsPerAttempt || 4}/
                {config.questionsPerAttempt || 4}) ·{' '}
                <strong className="tabular-nums text-[var(--ink)]">
                  {(wonInfo.totalElapsedMs / 1000).toFixed(1)} s totales
                </strong>
              </p>
            </div>

            <div className="mt-6 grid items-center gap-5 rounded-2xl border-2 border-[var(--border-bold)] bg-[var(--brand-orange-soft)] p-5 sm:grid-cols-12">
              <div className="flex justify-center sm:col-span-5">
                {qrDataUrl ? (
                  <div className="rounded-xl border-2 border-[var(--border-bold)] bg-white p-2.5">
                    <img
                      src={qrDataUrl}
                      alt={`QR del pase ${wonInfo.voucherCode}`}
                      className="h-44 w-44"
                    />
                  </div>
                ) : (
                  <div className="flex h-44 w-44 items-center justify-center rounded-xl bg-white text-xs">
                    Generando QR...
                  </div>
                )}
              </div>

              <div className="space-y-3 sm:col-span-7">
                <div className="flex items-center gap-2">
                  <Sticker name="voucher-ticket" size={36} />
                  <div>
                    <p className="text-xs font-bold text-[var(--muted)]">Código de canje</p>
                    <p className="tabular-nums font-display text-2xl font-extrabold tracking-wide text-[var(--brand-orange-deep)]">
                      {wonInfo.voucherCode}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-[var(--muted)]">Ganador(a)</p>
                    <p className="font-extrabold text-[var(--ink)]">{wonInfo.participantName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[var(--muted)]">Mesa</p>
                    <p className="font-extrabold text-[var(--ink)]">{wonInfo.mesa}</p>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-extrabold text-[var(--ink)]">
                      <Sticker name="shield-check" size={16} />
                      <span>
                        {wonInfo.redeemedAt
                          ? `Canjeado a las ${new Date(wonInfo.redeemedAt).toLocaleTimeString('es-CO')}`
                          : 'Válido hoy · Verificado sin trampas'}
                      </span>
                    </span>
                    <span className="tabular-nums rounded-full bg-[var(--brand-black)] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                      EN VIVO {liveClock}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[var(--muted)]">{wonInfo.fact}</p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onGoMenu}
                className="btn-orange inline-flex items-center gap-2 px-6 py-3 text-sm"
              >
                <Sticker name="drink-araza" size={22} />
                <span>Pedir bebidas o entradas en La Carta</span>
              </button>
              <button
                type="button"
                onClick={onStatusUpdated}
                className="btn-outline inline-flex items-center gap-2 px-5 py-3 text-sm"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Actualizar estado</span>
              </button>
            </div>
          </section>
        )}

        {/* LOST / EXPIRED PHASE */}
        {phase === 'lost' && lostInfo && (
          <section className="card-ink p-6 text-center sm:p-8">
            <div className="mx-auto flex justify-center">
              <Sticker name={lostInfo.timedOut ? 'timer-clock' : 'happy-plate'} size={82} />
            </div>

            <h2 className="mt-3 font-display text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">
              {lostInfo.quotaExhausted
                ? '¡Acertaste, pero hoy se agotaron los cupos gratis!'
                : lostInfo.timedOut
                  ? '¡Se terminó el tiempo!'
                  : lostInfo.alreadyParticipated
                    ? 'Ya usaste tu oportunidad de hoy'
                    : '¡Casi lo logras!'}
            </h2>

            {lostInfo.correctOptionText && (
              <p className="mt-2 text-sm font-extrabold text-[var(--brand-orange-deep)]">
                Respuesta correcta: {lostInfo.correctOptionText}
              </p>
            )}

            <div className="card-soft mx-auto mt-4 max-w-xl p-4 text-left">
              <p className="text-xs font-extrabold text-[var(--brand-orange-deep)]">
                Para recordar hoy
              </p>
              <p className="mt-1 text-sm text-[var(--ink)]">{lostInfo.fact}</p>
            </div>

            <p className="mt-4 text-sm text-[var(--muted)]">
              Te esperamos en la próxima jornada con preguntas nuevas. Mientras tanto, disfruta
              nuestra carta recién preparada.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onGoMenu}
                className="btn-orange inline-flex items-center gap-2 px-6 py-3.5 text-base"
              >
                <Sticker name="menu-book" size={24} />
                <span>Abrir La Carta y Pedir</span>
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="btn-outline px-5 py-3.5 text-sm"
              >
                Volver al inicio
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
