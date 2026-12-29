// Created: 15:44 09-Dec-2026
// Updated: 16:10 09-Dec-2026
// Updated: 12:36 29-Dec-2026
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { assetUrl } from '../lib/assets';
import { Sticker, type StickerName } from './Sticker';

interface AmazonSplashProps {
  restaurantName: string;
  city: string;
  hold?: boolean;
  onComplete: () => void;
}

const STAGES: Array<{ sticker: StickerName; text: string }> = [
  { sticker: 'loading-bowl', text: 'Encendiendo fogones en Florencia...' },
  { sticker: 'caqueta-macaw', text: 'Preparando preguntas del Caquetá...' },
  { sticker: 'futbol-ball', text: 'Cargando retos de fútbol colombiano...' },
  { sticker: 'trophy-lunch', text: '¡Todo listo en tu mesa!' },
];

const ORBIT_STICKERS: Array<{
  name: StickerName;
  posClass: string;
  size: number;
  rotate: number;
}> = [
  { name: 'trophy-lunch', posClass: 'left-[6%] top-[9%] sm:left-[12%] sm:top-[12%]', size: 54, rotate: -10 },
  { name: 'dish-burger', posClass: 'right-[6%] top-[8%] sm:right-[13%] sm:top-[11%]', size: 56, rotate: 12 },
  { name: 'caqueta-macaw', posClass: 'left-[4%] top-[27%] sm:left-[8%] sm:top-[30%]', size: 52, rotate: -8 },
  { name: 'futbol-ball', posClass: 'right-[4%] top-[28%] sm:right-[9%] sm:top-[29%]', size: 52, rotate: 9 },
  { name: 'dish-fish', posClass: 'left-[4%] bottom-[17%] sm:left-[10%] sm:bottom-[26%]', size: 50, rotate: 8 },
  { name: 'drink-araza', posClass: 'right-[4%] bottom-[17%] sm:right-[10%] sm:bottom-[26%]', size: 48, rotate: -9 },
  { name: 'dish-patacon', posClass: 'left-[8%] bottom-[5%] sm:left-[15%] sm:bottom-[10%]', size: 50, rotate: -6 },
  { name: 'qr-scan', posClass: 'right-[8%] bottom-[5%] sm:right-[15%] sm:bottom-[10%]', size: 48, rotate: 10 },
  { name: 'chef-hat', posClass: 'left-[22%] top-[5%] hidden sm:block', size: 46, rotate: -6 },
  { name: 'gift-box', posClass: 'right-[22%] top-[5%] hidden sm:block', size: 46, rotate: 8 },
];

const RING_RADIUS = 134;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function AmazonSplash({
  restaurantName,
  city,
  hold = false,
  onComplete,
}: AmazonSplashProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const ringStickerRef = useRef<HTMLDivElement>(null);
  const logoWrapRef = useRef<HTMLDivElement>(null);
  const stickersWrapRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(hold ? 76 : 0);
  const [stageIdx, setStageIdx] = useState(hold ? 1 : 0);
  const finishedRef = useRef(false);

  const triggerExit = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || !rootRef.current) {
      onComplete();
      return;
    }

    const tl = gsap.timeline({ onComplete });
    tl.to(
      logoWrapRef.current,
      {
        scale: 0.92,
        y: -24,
        opacity: 0,
        duration: 0.42,
        ease: 'power3.in',
      },
      0
    ).to(
      rootRef.current,
      {
        opacity: 0,
        duration: 0.36,
        ease: 'power2.out',
      },
      0.16
    );
  };

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      if (!hold) {
        const timer = window.setTimeout(() => onComplete(), 450);
        return () => window.clearTimeout(timer);
      }
      return;
    }

    const ctx = gsap.context(() => {
      // Gentle continuous rotation of outer sticker ring
      gsap.to(ringStickerRef.current, {
        rotation: 360,
        duration: 24,
        repeat: -1,
        ease: 'none',
      });

      const stickerEls = stickersWrapRef.current?.querySelectorAll('.splash-sticker-item');
      if (stickerEls && stickerEls.length > 0) {
        if (!hold) {
          gsap.fromTo(
            stickerEls,
            { scale: 0.4, opacity: 0, y: 18 },
            {
              scale: 1,
              opacity: 1,
              y: 0,
              duration: 0.55,
              stagger: 0.055,
              ease: 'back.out(1.6)',
            }
          );
        }

        stickerEls.forEach((el, idx) => {
          gsap.to(el, {
            y: idx % 2 === 0 ? -8 : 8,
            duration: 2.1 + (idx % 3) * 0.4,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
            delay: idx * 0.12,
          });
        });
      }

      if (hold) return;

      gsap.fromTo(
        logoWrapRef.current,
        { scale: 0.82, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.65, ease: 'back.out(1.4)' }
      );

      const state = { pct: 0 };
      gsap.to(state, {
        pct: 100,
        duration: 2.55,
        ease: 'power2.inOut',
        onUpdate: () => {
          const val = Math.round(state.pct);
          setProgress(val);
          if (val < 30) setStageIdx(0);
          else if (val < 64) setStageIdx(1);
          else if (val < 92) setStageIdx(2);
          else setStageIdx(3);
        },
        onComplete: () => {
          window.setTimeout(triggerExit, 240);
        },
      });
    }, rootRef);

    return () => ctx.revert();
  }, [hold]);

  const strokeOffset = RING_CIRCUMFERENCE * (1 - progress / 100);
  const currentStage = STAGES[stageIdx];

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 flex flex-col items-center justify-center overflow-hidden bg-[var(--bg)] px-4 select-none"
      style={{
        zIndex: 'var(--z-splash)',
        backgroundImage:
          'radial-gradient(circle at 50% 45%, oklch(0.96 0.045 55) 0%, oklch(1 0 0) 62%)',
      }}
      aria-label={`Cargando ${restaurantName}`}
    >
      {/* Floating Stickers from the Page */}
      <div ref={stickersWrapRef} className="pointer-events-none absolute inset-0">
        {ORBIT_STICKERS.map((st) => (
          <div
            key={st.name}
            className={`splash-sticker-item absolute ${st.posClass}`}
            style={{ transform: `rotate(${st.rotate}deg)` }}
          >
            <Sticker name={st.name} size={st.size} />
          </div>
        ))}
      </div>

      {/* Central Circular Loader + Real Restaurant Logo */}
      <div className="relative z-10 flex flex-col items-center">
        <div className="relative flex h-[290px] w-[290px] items-center justify-center sm:h-[320px] sm:w-[320px]">
          {/* Outer Rotating Decorative Sticker Ring */}
          <div
            ref={ringStickerRef}
            className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-85"
          >
            <img
              src={assetUrl('images/stickers/loading-ring.png')}
              alt=""
              className="h-[286px] w-[286px] object-contain sm:h-[314px] sm:w-[314px]"
              draggable={false}
            />
          </div>

          {/* Inner Orange Progress Circle SVG */}
          <svg
            className="pointer-events-none absolute h-[242px] w-[242px] -rotate-90 sm:h-[266px] sm:w-[266px]"
            viewBox="0 0 296 296"
          >
            <circle
              cx="148"
              cy="148"
              r={RING_RADIUS}
              fill="oklch(1 0 0)"
              stroke="oklch(0.91 0.015 55)"
              strokeWidth="10"
            />
            <circle
              cx="148"
              cy="148"
              r={RING_RADIUS}
              fill="none"
              stroke="var(--brand-orange)"
              strokeWidth="11"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={strokeOffset}
              style={{ transition: 'stroke-dashoffset 80ms linear' }}
            />
          </svg>

          {/* Real Amazon Food Logo Centered */}
          <div
            ref={logoWrapRef}
            className="relative z-10 flex flex-col items-center justify-center p-4"
          >
            <img
              src={assetUrl('images/amazon-food-logo.png')}
              alt={`${restaurantName} — ${city}`}
              className="h-auto w-[178px] object-contain sm:w-[198px]"
              draggable={false}
            />
          </div>
        </div>

        {/* Stage Pill + Percentage */}
        <div className="mt-5 flex w-full max-w-xs flex-col items-center text-center">
          <div className="inline-flex items-center gap-2.5 rounded-full border-2 border-[var(--border-bold)] bg-white px-4 py-2">
            <Sticker name={currentStage.sticker} size={28} />
            <span className="text-xs font-bold text-[var(--ink)]">{currentStage.text}</span>
            <span className="tabular-nums rounded-full bg-[var(--brand-orange)] px-2.5 py-0.5 text-xs font-extrabold text-white">
              {progress}%
            </span>
          </div>

          <p className="mt-3 text-xs font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
            {city} · QR & NFC
          </p>

          {!hold && (
            <button
              type="button"
              onClick={triggerExit}
              className="btn-outline mt-4 px-5 py-2 text-xs"
            >
              Entrar ya
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
