import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Play, FastForward } from 'lucide-react';
import bootHeroUrl from '../assets/images/boot_splash_hero_1797988967588.jpg';

interface BootIntroSplashProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onFinish: () => void;
}

const LOAD_STAGES = [
  { pct: 18, label: 'Đang giải nén dữ liệu bản đồ đảo 420m...', mb: 64 },
  { pct: 42, label: 'Đang tải gói vật liệu PBR & bầu trời động...', mb: 148 },
  { pct: 66, label: 'Đang đồng bộ 22+ trang phục & 26 nhân vật...', mb: 232 },
  { pct: 86, label: 'Đang khởi tạo AI đối thủ & Bom Keo...', mb: 304 },
  { pct: 100, label: 'Dữ liệu sẵn sàng! Chào mừng chiến binh.', mb: 356 },
];

export function BootIntroSplash({
  soundEnabled,
  onToggleSound,
  onFinish,
}: BootIntroSplashProps) {
  const [progress, setProgress] = useState(0);
  const [stageIdx, setStageIdx] = useState(0);
  const [ready, setReady] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const finishedRef = useRef(false);

  const playBootSting = () => {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = audioCtxRef.current ?? new AC();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') void ctx.resume();

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(55, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.6);
      osc.frequency.exponentialRampToValueAtTime(48, now + 1.8);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(180, now);
      filter.frequency.exponentialRampToValueAtTime(900, now + 0.65);
      filter.frequency.exponentialRampToValueAtTime(220, now + 1.8);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.95);
    } catch {
      // autoplay blocked or unavailable
    }
  };

  const triggerClose = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setFadingOut(true);
    window.setTimeout(() => {
      onFinish();
    }, 420);
  };

  useEffect(() => {
    if (soundEnabled) {
      playBootSting();
    }
    return () => {
      try {
        void audioCtxRef.current?.close();
      } catch {
        // ignore
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Animated progress & data unpack simulation (smooth ~4.8s cinematic intro)
  useEffect(() => {
    const start = performance.now();
    const duration = 4600;
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // Ease with slight realistic stalls
      const eased =
        t < 0.25
          ? (t / 0.25) * 24
          : t < 0.55
            ? 24 + ((t - 0.25) / 0.3) * 34
            : t < 0.85
              ? 58 + ((t - 0.55) / 0.3) * 30
              : 88 + ((t - 0.85) / 0.15) * 12;

      const pct = Math.min(100, eased);
      setProgress(pct);

      const idx = LOAD_STAGES.findIndex((s) => pct <= s.pct);
      setStageIdx(idx === -1 ? LOAD_STAGES.length - 1 : idx);

      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setReady(true);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Wait for player click/tap or Enter/Space once loading finishes (no auto-enter)
  useEffect(() => {
    if (!ready) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Ambient ember & dust spark canvas overlay for video-like motion feel
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const embers = Array.from({ length: 42 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 1.2 + Math.random() * 2.6,
      vx: 0.4 + Math.random() * 1.1,
      vy: -(0.8 + Math.random() * 2.1),
      a: 0.35 + Math.random() * 0.6,
      hue: Math.random() < 0.7 ? '#f59e0b' : '#fde68a',
    }));

    let raf = 0;
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const e of embers) {
        e.x += e.vx;
        e.y += e.vy;
        if (e.y < -12 || e.x > canvas.width + 12) {
          e.x = Math.random() * canvas.width * 0.85;
          e.y = canvas.height + 10;
        }
        ctx.save();
        ctx.globalAlpha = e.a;
        ctx.fillStyle = e.hue;
        ctx.shadowColor = e.hue;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const stage = LOAD_STAGES[stageIdx] ?? LOAD_STAGES[LOAD_STAGES.length - 1];
  const totalMb = 356;
  const loadedMb = Math.round((progress / 100) * totalMb);

  return (
    <div
      onClick={() => {
        if (ready) triggerClose();
      }}
      className={`fixed inset-0 z-[100] flex flex-col justify-between overflow-hidden bg-zinc-950 transition-opacity duration-500 ${
        ready ? 'cursor-pointer' : ''
      } ${fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
    >
      {/* Ken Burns animated cinematic backdrop */}
      <div className="absolute inset-0 overflow-hidden">
        <img
          src={bootHeroUrl}
          alt="FIREZONE Battle Royale 3D Intro"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center"
          style={{
            animation: 'firezoneKenBurns 7.5s ease-out forwards',
            willChange: 'transform',
          }}
        />
        {/* Cinematic scrims for sharp contrast */}
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/35 to-zinc-950/70" />
        <div className="absolute inset-0 bg-gradient-to-r from-zinc-950/65 via-transparent to-zinc-950/45" />
        {/* Film letterbox sweep bars */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-black/80"
          style={{ animation: 'firezoneLetterbox 1s ease-out both' }}
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-black/80"
          style={{ animation: 'firezoneLetterbox 1s ease-out both' }}
        />
      </div>

      {/* Live ember particles canvas */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-10" />

      {/* Top Controls */}
      <div className="relative z-20 flex items-center justify-between px-6 pt-5 sm:px-10">
        <div className="flex items-center gap-3 text-xs text-zinc-200">
          <span className="font-display text-sm font-black tracking-[0.22em] text-amber-400">
            FIREZONE
          </span>
          <span className="text-zinc-500" aria-hidden="true">·</span>
          <span className="text-zinc-300">Đảo Sinh Tồn 420m</span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              onToggleSound();
              if (!soundEnabled) playBootSting();
            }}
            aria-label={soundEnabled ? 'Tắt âm' : 'Bật âm'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-zinc-950/75 text-zinc-200 hover:bg-zinc-900"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-amber-400" />
            ) : (
              <VolumeX className="h-4 w-4 text-zinc-400" />
            )}
          </button>
          <button
            type="button"
            onClick={triggerClose}
            className="flex items-center gap-1.5 rounded-lg border border-white/25 bg-zinc-950/80 px-4 py-2 text-xs font-bold text-white hover:bg-white/15 whitespace-nowrap"
          >
            <FastForward className="h-3.5 w-3.5 text-amber-400" />
            <span>Bỏ qua</span>
          </button>
        </div>
      </div>

      {/* Center Hero Title Reveal */}
      <div className="relative z-20 flex flex-1 flex-col items-center justify-center px-6 text-center">
        <div
          className="text-xs font-bold tracking-[0.35em] text-amber-300 uppercase"
          style={{ animation: 'firezoneFadeUp 0.9s cubic-bezier(0.16, 1, 0.3, 1) both' }}
        >
          Battle Royale · Sinh Tồn · Tử Chiến · Lang Chiến
        </div>
        <h1
          className="font-display mt-3 text-5xl font-black tracking-[0.12em] text-white drop-shadow-[0_12px_35px_rgba(0,0,0,0.85)] sm:text-7xl"
          style={{ animation: 'firezoneTitleZoom 1.15s cubic-bezier(0.16, 1, 0.3, 1) 0.12s both' }}
        >
          FIRE<span className="text-amber-400">ZONE</span>
        </h1>
        <p
          className="mt-3 max-w-xl text-sm font-medium text-zinc-200/95 sm:text-base"
          style={{ animation: 'firezoneFadeUp 0.95s cubic-bezier(0.16, 1, 0.3, 1) 0.32s both' }}
        >
          Nhảy dù, đặt Bom Keo, kéo tâm Headshot và kích hoạt kỹ năng chiến thuật trên hòn đảo siêu thực.
        </p>

        {ready && (
          <div className="mt-7 flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerClose();
              }}
              className="font-display flex items-center gap-2.5 rounded-xl bg-amber-500 px-9 py-4 text-sm font-black tracking-wider text-zinc-950 shadow-2xl shadow-amber-500/45 ring-2 ring-amber-200/70 transition-transform hover:scale-[1.03] hover:bg-amber-400 active:scale-[0.98] animate-pulse"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>CHẠM ĐỂ VÀO SẢNH</span>
            </button>
            <span className="text-[11px] font-semibold tracking-wider text-amber-200/90 uppercase">
              Đã tải xong 100% · Nhấn chuột, chạm màn hình hoặc Enter để bắt đầu
            </span>
          </div>
        )}
      </div>

      {/* Bottom Data-Loading Bar (Free Fire style startup data pack bar) */}
      <div className="relative z-20 mx-auto w-full max-w-4xl px-6 pb-8 sm:px-10">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
          <span className="text-zinc-100">{stage.label}</span>
          <span className="font-mono-nums text-amber-300">
            {loadedMb} / {totalMb} MB · {Math.round(progress)}%
          </span>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full border border-white/20 bg-zinc-950/90 p-0.5 shadow-xl">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-200 transition-[width] duration-150 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[11px] text-zinc-400">
          <span>
            {ready
              ? 'Sẵn sàng! Chạm bất kỳ đâu hoặc nhấn nút để vào sảnh'
              : 'Gói tài nguyên HD · Bầu trời PBR · 20 Khu vực bản đồ'}
          </span>
          <span className="font-mono-nums text-zinc-300">Chế độ khách: 0 KC · Đăng nhập để lưu đồ</span>
        </div>
      </div>

      <style>{`
        @keyframes firezoneKenBurns {
          0% { transform: scale(1.0) translate3d(0, 0, 0); }
          50% { transform: scale(1.08) translate3d(-1.4%, -1%, 0); }
          100% { transform: scale(1.13) translate3d(1%, -0.5%, 0); }
        }
        @keyframes firezoneTitleZoom {
          0% { opacity: 0; transform: scale(1.26) translateY(12px); filter: blur(6px); }
          100% { opacity: 1; transform: scale(1) translateY(0); filter: blur(0); }
        }
        @keyframes firezoneFadeUp {
          0% { opacity: 0; transform: translateY(14px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes firezoneLetterbox {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          @keyframes firezoneKenBurns { from { transform: none; } to { transform: none; } }
          @keyframes firezoneTitleZoom { from { opacity: 1; transform: none; } to { opacity: 1; transform: none; } }
          @keyframes firezoneFadeUp { from { opacity: 1; transform: none; } to { opacity: 1; transform: none; } }
        }
      `}</style>
    </div>
  );
}
