import { RotateCcw, Sliders } from 'lucide-react';
import {
  DEFAULT_FF_SENSITIVITY,
  FreeFireSensitivity,
  GameSettings,
} from '../game/types';

interface SensitivityPanelProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  compact?: boolean;
}

const SLIDER_META: Array<{
  key: keyof FreeFireSensitivity;
  label: string;
  hint: string;
  accent: string;
}> = [
  { key: 'general', label: 'Nhìn xung quanh', hint: 'Xoay camera & bắn hông', accent: '#f59e0b' },
  { key: 'redDot', label: 'Red Dot', hint: 'Ngắm MP40 / UMP / Vector / Shotgun', accent: '#ef4444' },
  { key: 'scope2x', label: '2x Scope', hint: 'Ngắm M4A1 / SCAR', accent: '#38bdf8' },
  { key: 'scope4x', label: '4x Scope', hint: 'Ngắm AK47 / Groza', accent: '#a78bfa' },
  { key: 'awmScope', label: 'AWM Scope', hint: 'Ống ngắm bắn tỉa AWM', accent: '#34d399' },
  { key: 'freeLook', label: 'Nhìn tự do', hint: 'Độ nhạy kéo dọc (kéo headshot)', accent: '#fb923c' },
];

const PRESETS: Array<{ label: string; values: FreeFireSensitivity }> = [
  {
    label: 'Chuẩn FF',
    values: DEFAULT_FF_SENSITIVITY,
  },
  {
    label: 'Kéo Tâm Pro',
    values: { general: 165, redDot: 138, scope2x: 118, scope4x: 96, awmScope: 68, freeLook: 135 },
  },
  {
    label: 'Sniper Êm',
    values: { general: 78, redDot: 62, scope2x: 54, scope4x: 44, awmScope: 28, freeLook: 68 },
  },
];

export function SensitivityPanel({
  settings,
  onUpdateSettings,
  compact = false,
}: SensitivityPanelProps) {
  const ff: FreeFireSensitivity = {
    ...DEFAULT_FF_SENSITIVITY,
    ...(settings.ffSensitivity ?? {}),
  };

  const applyAll = (nextFf: FreeFireSensitivity) => {
    onUpdateSettings({
      ...settings,
      ffSensitivity: nextFf,
      sensitivity: Math.max(0.2, Math.min(3.0, Number((nextFf.general / 100).toFixed(2)))),
      adsSensitivity: Math.max(0.2, Math.min(2.5, Number((nextFf.redDot / 100).toFixed(2)))),
    });
  };

  const setKey = (key: keyof FreeFireSensitivity, val: number) => {
    applyAll({ ...ff, [key]: val });
  };

  return (
    <div
      className={`rounded-xl border border-amber-500/25 bg-zinc-950/90 ${
        compact ? 'p-3' : 'p-4'
      }`}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-amber-400" />
          <span className="font-display text-sm font-bold tracking-wide text-amber-300">
            ĐỘ NHẠY (0 – 200)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyAll(preset.values)}
              className="rounded-md border border-white/15 bg-zinc-900 px-2 py-1 text-[10px] font-bold text-zinc-200 transition-colors hover:border-amber-400/70 hover:text-amber-300"
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => applyAll(DEFAULT_FF_SENSITIVITY)}
            title="Đặt lại mặc định"
            className="flex items-center gap-1 rounded-md border border-white/10 bg-zinc-900 px-2 py-1 text-[10px] font-semibold text-zinc-400 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
        {SLIDER_META.map((row) => {
          const val = ff[row.key];
          const pct = Math.round((val / 200) * 100);
          return (
            <div key={row.key} className="flex items-center gap-3">
              <div className={compact ? 'w-28 shrink-0' : 'w-36 shrink-0'}>
                <div className="text-[11px] font-bold leading-tight text-zinc-100">
                  {row.label}
                </div>
                {!compact && (
                  <div className="text-[10px] text-zinc-500">{row.hint}</div>
                )}
              </div>

              <div className="relative flex flex-1 items-center">
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full rounded-full transition-all duration-75"
                    style={{ width: `${pct}%`, backgroundColor: row.accent }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={200}
                  step={1}
                  value={val}
                  aria-label={row.label}
                  onChange={(e) => setKey(row.key, parseInt(e.target.value, 10))}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
                <div
                  className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-zinc-950 bg-white shadow"
                  style={{ left: `${pct}%` }}
                />
              </div>

              <span className="w-9 shrink-0 rounded bg-zinc-900 py-0.5 text-center font-mono-nums text-[11px] font-bold text-white">
                {val}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
