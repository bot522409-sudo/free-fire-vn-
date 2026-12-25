import {
  Backpack,
  Cpu,
  Crosshair,
  Eye,
  HeartPulse,
  Music,
  Settings,
  Sliders,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  AimPrecisionMode,
  CrosshairStyleChoice,
  DifficultyLevel,
  EmoteStyleId,
  GameSettings,
  GraphicsPreset,
  HealEffectId,
  HudStyleChoice,
  KillEffectId,
  LeftFireButtonMode,
  SniperFireMode,
  VisualDamageStyle,
} from '../game/types';
import { SensitivityPanel } from './SensitivityPanel';

export type SettingsCategory =
  | 'basic'
  | 'sensitivity'
  | 'controls'
  | 'pickup'
  | 'display'
  | 'graphics'
  | 'audio'
  | 'effects';

interface SettingsModalProps {
  open: boolean;
  initialTab?: SettingsCategory;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onApplyPreset: (preset: GraphicsPreset) => void;
  onPreviewEmote?: (emote: EmoteStyleId) => void;
  onClose: () => void;
}

export const KILL_EFFECT_OPTIONS: Array<{
  id: KillEffectId;
  label: string;
  desc: string;
  swatch: string;
}> = [
  { id: 'classic', label: 'Đỏ Cổ Điển', desc: 'Cột lửa đỏ chuẩn Free Fire', swatch: '#ef4444' },
  { id: 'dragon_burst', label: 'Hỏa Long Bùng Nổ', desc: 'Sóng xung kích rồng cam rực cháy', swatch: '#f97316' },
  { id: 'lightning_strike', label: 'Thiên Lôi Xanh', desc: 'Tia sét xanh điện giật từ trời', swatch: '#38bdf8' },
  { id: 'sakura_storm', label: 'Hoa Anh Đào', desc: 'Vòng ánh sáng hồng sakura bay lên', swatch: '#f472b6' },
  { id: 'void_blackhole', label: 'Hắc Đế Hư Không', desc: 'Hào quang tím đen nuốt chửng', swatch: '#8b5cf6' },
];

export const HEAL_EFFECT_OPTIONS: Array<{
  id: HealEffectId;
  label: string;
  desc: string;
  swatch: string;
}> = [
  { id: 'green_pulse', label: 'Xanh Sinh Lực', desc: 'Sóng hồi máu xanh lá kinh điển', swatch: '#10b981' },
  { id: 'alok_dj', label: 'DJ Alok Beat', desc: 'Vòng âm thanh cyan–vàng cực chất', swatch: '#22d3ee' },
  { id: 'golden_lotus', label: 'Liên Hoa Vàng', desc: 'Hào quang vàng kim rực sáng', swatch: '#fbbf24' },
  { id: 'violet_aura', label: 'Tử Quang Ma Pháp', desc: 'Luồng năng lượng tím huyền ảo', swatch: '#a855f7' },
];

export const EMOTE_STYLE_OPTIONS: Array<{
  id: EmoteStyleId;
  label: string;
  desc: string;
  swatch: string;
}> = [
  { id: 'dj_drop', label: 'DJ Drop the Beat', desc: 'Điệu nhảy đánh nhạc của DJ Alok', swatch: '#22d3ee' },
  { id: 'victory_fist', label: 'Đấm Chiến Thắng', desc: 'Nhảy đấm trời ăn mừng Booyah', swatch: '#f59e0b' },
  { id: 'salute_king', label: 'Chào Hoàng Đế', desc: 'Kiểu chào nghiêm trang đỉnh cao', swatch: '#38bdf8' },
  { id: 'dark_throne', label: 'Ngai Vàng Hắc Ám', desc: 'Bay lơ lửng khoanh tay bá khí', swatch: '#a855f7' },
];

const SIDEBAR_TABS: Array<{ id: SettingsCategory; label: string; icon: typeof Settings }> = [
  { id: 'basic', label: 'Cơ bản', icon: Settings },
  { id: 'sensitivity', label: 'Độ nhạy', icon: Sliders },
  { id: 'controls', label: 'Điều khiển', icon: Crosshair },
  { id: 'pickup', label: 'Tự động nhặt', icon: Backpack },
  { id: 'display', label: 'Hiển thị HUD', icon: Eye },
  { id: 'graphics', label: 'Đồ họa & FPS', icon: Cpu },
  { id: 'audio', label: 'Âm thanh', icon: Volume2 },
  { id: 'effects', label: 'Hiệu ứng & Nhảy', icon: Sparkles },
];

export function resolveSniperFireMode(settings: GameSettings): SniperFireMode {
  if (settings.sniperFireMode) return settings.sniperFireMode;
  return settings.sniperAutoScope === false ? 'normal' : 'hold_to_scope';
}

function ToggleRow({
  label,
  hint,
  checked,
  onToggle,
  accent = 'emerald',
}: {
  label: string;
  hint: string;
  checked: boolean;
  onToggle: () => void;
  accent?: 'emerald' | 'amber' | 'sky';
}) {
  const onBg =
    accent === 'amber'
      ? 'bg-amber-500 text-zinc-950'
      : accent === 'sky'
      ? 'bg-sky-500 text-zinc-950'
      : 'bg-emerald-500 text-zinc-950';
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-zinc-950/80 px-4 py-3">
      <div>
        <div className="text-xs font-bold text-white">{label}</div>
        <div className="mt-0.5 text-[11px] text-zinc-400">{hint}</div>
      </div>
      <button
        type="button"
        onClick={onToggle}
        className={`shrink-0 rounded-lg px-3.5 py-1.5 text-[11px] font-black transition-colors ${
          checked ? onBg : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
        }`}
      >
        {checked ? 'BẬT' : 'TẮT'}
      </button>
    </div>
  );
}

function ChoiceRow<T extends string>({
  label,
  hint,
  value,
  options,
  onChange,
  accent = 'amber',
}: {
  label: string;
  hint?: string;
  value: T;
  options: Array<{ id: T; label: string; desc?: string }>;
  onChange: (next: T) => void;
  accent?: 'amber' | 'sky' | 'emerald';
}) {
  const activeCls =
    accent === 'sky'
      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
      : accent === 'emerald'
      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
      : 'border-amber-400 bg-amber-500/20 text-amber-200';
  return (
    <div className="rounded-xl border border-white/10 bg-zinc-950/80 p-3.5">
      <div className="text-xs font-bold text-white">{label}</div>
      {hint && <div className="mt-0.5 text-[11px] text-zinc-400">{hint}</div>}
      <div
        className={`mt-2.5 grid gap-2 ${
          options.length === 2 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'
        }`}
      >
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
              value === opt.id
                ? activeCls
                : 'border-white/10 bg-zinc-900 text-zinc-300 hover:border-white/25'
            }`}
          >
            <div className="text-[11px] font-bold leading-tight">{opt.label}</div>
            {opt.desc && <div className="mt-0.5 text-[10px] text-zinc-400">{opt.desc}</div>}
          </button>
        ))}
      </div>
    </div>
  );
}

function SliderRow({
  label,
  hint,
  value,
  min = 0,
  max = 100,
  suffix = '%',
  accent = '#f59e0b',
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min?: number;
  max?: number;
  suffix?: string;
  accent?: string;
  onChange: (next: number) => void;
}) {
  const pct = Math.round(((value - min) / (max - min)) * 100);
  return (
    <div className="rounded-xl border border-white/10 bg-zinc-950/80 px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-white">{label}</div>
          {hint && <div className="text-[11px] text-zinc-400">{hint}</div>}
        </div>
        <span className="rounded bg-zinc-900 px-2 py-0.5 font-mono-nums text-xs font-bold text-white">
          {value}
          {suffix}
        </span>
      </div>
      <div className="relative mt-2.5 flex items-center">
        <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full transition-all duration-75"
            style={{ width: `${pct}%`, backgroundColor: accent }}
          />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          aria-label={label}
          onChange={(e) => onChange(parseInt(e.target.value, 10))}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
        <div
          className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-zinc-950 bg-white shadow"
          style={{ left: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function SettingsModal({
  open,
  initialTab = 'basic',
  settings,
  onUpdateSettings,
  onApplyPreset,
  onPreviewEmote,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsCategory>(initialTab);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const killEffect = settings.killEffect ?? 'dragon_burst';
  const healEffect = settings.healEffect ?? 'alok_dj';
  const emoteStyle = settings.emoteStyle ?? 'dj_drop';
  const sniperFireMode = resolveSniperFireMode(settings);
  const aimPrecision: AimPrecisionMode = settings.aimPrecision ?? 'default';
  const leftFireButton: LeftFireButtonMode = settings.leftFireButton ?? 'always';
  const crosshairStyle: CrosshairStyleChoice = settings.crosshairStyle ?? 'classic';
  const damageIndicator: HudStyleChoice = settings.damageIndicator ?? 'new';
  const hitmarkerStyle: HudStyleChoice = settings.hitmarkerStyle ?? 'new';
  const visualEffect: VisualDamageStyle = settings.visualEffect ?? 'classic';
  const volumeMaster = settings.volumeMaster ?? 85;
  const volumeSfx = settings.volumeSfx ?? 90;
  const aimAssistStrength = settings.aimAssistStrength ?? 75;

  const setSniperMode = (mode: SniperFireMode) => {
    onUpdateSettings({
      ...settings,
      sniperFireMode: mode,
      sniperAutoScope: mode !== 'normal',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex h-[min(88vh,650px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-500/35 bg-zinc-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-zinc-900/95 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Settings className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold leading-tight text-white">
                CÀI ĐẶT CHUẨN FREE FIRE
              </h2>
              <p className="text-[11px] text-zinc-400">
                Bấm từng mục bên trái để chỉnh ngay — áp dụng tức thì trong trận
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-zinc-900 text-zinc-300 hover:border-amber-400/50 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Free Fire Two-Column Body */}
        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          {/* Left Category Sidebar */}
          <aside className="flex shrink-0 gap-1 overflow-x-auto border-b border-white/10 bg-zinc-900/60 p-2 sm:w-52 sm:flex-col sm:border-b-0 sm:border-r sm:p-2.5">
            {SIDEBAR_TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-bold transition-colors ${
                    active
                      ? 'border border-amber-400/50 bg-gradient-to-r from-amber-500/25 to-amber-500/5 text-amber-300'
                      : 'border border-transparent text-zinc-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </aside>

          {/* Right Instant-Switch Content Pane */}
          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
            {tab === 'basic' && (
              <div className="space-y-4">
                <ChoiceRow<SniperFireMode>
                  label="Súng ngắm AWM (Chế độ bắn nhanh)"
                  hint="Chọn tắt để bấm bắn AWM không tự mở ống ngắm, hoặc kiểu Giữ bắn chuẩn FF"
                  value={sniperFireMode}
                  accent="sky"
                  onChange={setSniperMode}
                  options={[
                    { id: 'normal', label: 'Tắt (Bắn thường)', desc: 'Không tự bật ống ngắm' },
                    { id: 'hold_to_scope', label: 'Giữ bắn để ngắm', desc: 'Giữ ngắm, thả bắn (FF)' },
                    { id: 'auto_scope', label: 'Tự mở ngắm', desc: 'Bấm bắn tự zoom 8x' },
                  ]}
                />

                <div className="rounded-xl border border-white/10 bg-zinc-900/70 p-4">
                  <div className="mb-2.5 text-xs font-bold text-white">Độ khó Bot</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'easy', label: 'Dễ', desc: 'Tập ngắm cơ bản' },
                        { id: 'normal', label: 'Thường', desc: 'Chuẩn Free Fire' },
                        { id: 'hard', label: 'Cao thủ', desc: 'Bot bắn cực gắt' },
                      ] as Array<{ id: DifficultyLevel; label: string; desc: string }>
                    ).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => onUpdateSettings({ ...settings, difficulty: d.id })}
                        className={`rounded-xl border p-3 text-left transition-colors ${
                          settings.difficulty === d.id
                            ? 'border-amber-400 bg-amber-500/15 text-white'
                            : 'border-white/10 bg-zinc-950/70 text-zinc-400 hover:border-white/25'
                        }`}
                      >
                        <div className="font-display text-sm font-bold">{d.label}</div>
                        <div className="mt-0.5 text-[10px] text-zinc-400">{d.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-zinc-900/70 p-4 text-xs">
                  <div className="font-bold text-white">Phím tắt nhanh trong trận</div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px] text-zinc-300 sm:grid-cols-3">
                    <div className="rounded-lg bg-zinc-950 px-2.5 py-1.5">
                      <span className="font-mono-nums font-bold text-amber-400">WASD</span> Di chuyển
                    </div>
                    <div className="rounded-lg bg-zinc-950 px-2.5 py-1.5">
                      <span className="font-mono-nums font-bold text-amber-400">G</span> Bom keo
                    </div>
                    <div className="rounded-lg bg-zinc-950 px-2.5 py-1.5">
                      <span className="font-mono-nums font-bold text-amber-400">X</span> Kỹ năng
                    </div>
                    <div className="rounded-lg bg-zinc-950 px-2.5 py-1.5">
                      <span className="font-mono-nums font-bold text-amber-400">4 / H</span> Hồi máu
                    </div>
                    <div className="rounded-lg bg-zinc-950 px-2.5 py-1.5">
                      <span className="font-mono-nums font-bold text-amber-400">Q / R-Click</span> Ống ngắm
                    </div>
                    <div className="rounded-lg bg-zinc-950 px-2.5 py-1.5">
                      <span className="font-mono-nums font-bold text-amber-400">V</span> Nhảy ăn mừng
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'sensitivity' && (
              <div className="space-y-3.5">
                <SensitivityPanel
                  settings={settings}
                  onUpdateSettings={onUpdateSettings}
                />

                <SliderRow
                  label="Lực bám tâm (Aim Assist)"
                  hint="Tăng để kéo tâm dính đầu dễ hơn; giảm nếu muốn tự kéo tay"
                  value={aimAssistStrength}
                  min={0}
                  max={100}
                  accent="#ef4444"
                  onChange={(v) => onUpdateSettings({ ...settings, aimAssistStrength: v })}
                />

                <ChoiceRow<SniperFireMode>
                  label="Chế độ bắn súng tỉa AWM"
                  hint="Chỉnh cách hoạt động ống ngắm khi bấm nút Bắn lúc cầm AWM"
                  value={sniperFireMode}
                  accent="sky"
                  onChange={setSniperMode}
                  options={[
                    { id: 'normal', label: 'Không tự ngắm', desc: 'Bấm bắn là bắn ngay' },
                    { id: 'hold_to_scope', label: 'Giữ bắn để ngắm', desc: 'Giữ mở scope, thả bắn' },
                    { id: 'auto_scope', label: 'Tự mở ngắm', desc: 'Bấm bắn tự bật 8x' },
                  ]}
                />

                <ToggleRow
                  label="Tự động ngắm súng tỉa (AWM Auto-Aim)"
                  hint="Tự khóa bám nhẹ mục tiêu trong ống ngắm khi cầm AWM"
                  checked={settings.sniperAutoAim !== false}
                  accent="amber"
                  onToggle={() =>
                    onUpdateSettings({
                      ...settings,
                      sniperAutoAim: !(settings.sniperAutoAim !== false),
                    })
                  }
                />
              </div>
            )}

            {tab === 'controls' && (
              <div className="space-y-2.5">
                <ChoiceRow<AimPrecisionMode>
                  label="Độ chính xác ngắm (Aim Precision)"
                  hint="Cấu hình hỗ trợ bám tâm giống hệt trong Free Fire"
                  value={aimPrecision}
                  onChange={(v) => onUpdateSettings({ ...settings, aimPrecision: v })}
                  options={[
                    { id: 'default', label: 'Mặc định', desc: 'Hỗ trợ bám mục tiêu' },
                    { id: 'precise_scope', label: 'Chính xác ngắm', desc: 'Tự kéo chính xác khi ADS' },
                    { id: 'full_control', label: 'Kiểm soát hoàn toàn', desc: 'Tắt hoàn toàn hỗ trợ ngắm' },
                  ]}
                />

                <ChoiceRow<SniperFireMode>
                  label="Điều khiển bắn súng tỉa AWM"
                  hint="Chọn 'Không tự ngắm' nếu bạn muốn bấm bắn không tự mở ống ngắm"
                  value={sniperFireMode}
                  accent="sky"
                  onChange={setSniperMode}
                  options={[
                    { id: 'normal', label: 'Bình thường', desc: 'Không tự mở ngắm' },
                    { id: 'hold_to_scope', label: 'Giữ bắn để ngắm', desc: 'Chuẩn Pro Free Fire' },
                    { id: 'auto_scope', label: 'Tự mở ngắm', desc: 'Bấm bắn tự zoom 8x' },
                  ]}
                />

                <ChoiceRow<LeftFireButtonMode>
                  label="Nút bắn bên trái"
                  hint="Hiển thị nút bắn phụ ở màn hình cảm ứng"
                  value={leftFireButton}
                  accent="emerald"
                  onChange={(v) => onUpdateSettings({ ...settings, leftFireButton: v })}
                  options={[
                    { id: 'always', label: 'Luôn hiển thị' },
                    { id: 'scope_only', label: 'Chỉ khi mở ngắm' },
                    { id: 'off', label: 'Tắt' },
                  ]}
                />

                <ToggleRow
                  label="Tự động ngắm súng tỉa (AWM Auto-Aim)"
                  hint="Hỗ trợ bám dính mục tiêu khi bắn súng ngắm AWM"
                  checked={settings.sniperAutoAim !== false}
                  accent="amber"
                  onToggle={() =>
                    onUpdateSettings({
                      ...settings,
                      sniperAutoAim: !(settings.sniperAutoAim !== false),
                    })
                  }
                />
                <ToggleRow
                  label="Hỗ trợ bám tâm (Aim Assist)"
                  hint="Kéo tâm mượt mà khi sấy AR, SMG và Shotgun"
                  checked={settings.aimAssist}
                  onToggle={() =>
                    onUpdateSettings({ ...settings, aimAssist: !settings.aimAssist })
                  }
                />
                <ToggleRow
                  label="Đổi súng nhanh (Quick Weapon Switch)"
                  hint="Thêm nút chuyển nhanh giữa súng 1 và súng 2"
                  checked={settings.quickWeaponSwitch !== false}
                  accent="sky"
                  onToggle={() =>
                    onUpdateSettings({
                      ...settings,
                      quickWeaponSwitch: !(settings.quickWeaponSwitch !== false),
                    })
                  }
                />
                <ToggleRow
                  label="Thay đạn nhanh (Quick Reload)"
                  hint="Giảm 12% thời gian thay đạn chuẩn Pro"
                  checked={settings.quickReload !== false}
                  onToggle={() =>
                    onUpdateSettings({
                      ...settings,
                      quickReload: !(settings.quickReload !== false),
                    })
                  }
                />
                <ToggleRow
                  label="Tự động thay đạn khi hết băng"
                  hint="Hết đạn trong băng sẽ tự động nạp tiếp"
                  checked={settings.autoReload !== false}
                  onToggle={() =>
                    onUpdateSettings({
                      ...settings,
                      autoReload: !(settings.autoReload !== false),
                    })
                  }
                />
                <ToggleRow
                  label="Đặt Bom Keo thông minh (Ngồi keo)"
                  hint="Tự động ngồi thấp khi đặt bom keo giống pro Free Fire"
                  checked={settings.glooSmartCast !== false}
                  accent="sky"
                  onToggle={() =>
                    onUpdateSettings({
                      ...settings,
                      glooSmartCast: !(settings.glooSmartCast !== false),
                    })
                  }
                />
                <ToggleRow
                  label="Tự hủy hồi máu khi bắn"
                  hint="Đang quấn máu mà gặp địch bấm bắn sẽ dừng hồi máu ngay"
                  checked={settings.autoMedkitCancel !== false}
                  onToggle={() =>
                    onUpdateSettings({
                      ...settings,
                      autoMedkitCancel: !(settings.autoMedkitCancel !== false),
                    })
                  }
                />
                <ToggleRow
                  label="Tự động chạy nhanh (Auto Sprint)"
                  hint="Đẩy tiến sẽ tự chạy nước rút không cần giữ Shift"
                  checked={settings.autoSprint !== false}
                  onToggle={() =>
                    onUpdateSettings({
                      ...settings,
                      autoSprint: !(settings.autoSprint !== false),
                    })
                  }
                />
                <ToggleRow
                  label="Nút điều khiển cảm ứng (Mobile)"
                  hint="Hiện cần di chuyển & các nút bắn kiểu Free Fire trên màn hình"
                  checked={settings.touchControls}
                  onToggle={() =>
                    onUpdateSettings({ ...settings, touchControls: !settings.touchControls })
                  }
                />
              </div>
            )}

            {tab === 'pickup' && (
              <div className="space-y-2.5">
                <ToggleRow
                  label="Tự động nhặt đồ (Master Auto-Pickup)"
                  hint="Bật/tắt toàn bộ tính năng tự động nhặt khi đi ngang qua"
                  checked={settings.autoPickup}
                  onToggle={() =>
                    onUpdateSettings({ ...settings, autoPickup: !settings.autoPickup })
                  }
                />
                <ChoiceRow<'default' | 'fast'>
                  label="Tốc độ tự động nhặt"
                  hint="Nhanh tăng tầm hút đồ lên 3.1m xung quanh nhân vật"
                  value={settings.autoPickupSpeed ?? 'fast'}
                  accent="emerald"
                  onChange={(v) => onUpdateSettings({ ...settings, autoPickupSpeed: v })}
                  options={[
                    { id: 'default', label: 'Mặc định (1.9m)' },
                    { id: 'fast', label: 'Nhanh (3.1m)' },
                  ]}
                />
                <ToggleRow
                  label="Tự nhặt Giáp & Mũ"
                  hint="Ưu tiên nhặt giáp hồi phục khi chạy qua hòm đồ"
                  checked={settings.autoPickupArmor !== false}
                  onToggle={() =>
                    onUpdateSettings({
                      ...settings,
                      autoPickupArmor: !(settings.autoPickupArmor !== false),
                    })
                  }
                />
                <ToggleRow
                  label="Tự nhặt Túi cứu thương (Medkit)"
                  hint="Tự động bổ sung bình máu dự trữ"
                  checked={settings.autoPickupMedkits !== false}
                  onToggle={() =>
                    onUpdateSettings({
                      ...settings,
                      autoPickupMedkits: !(settings.autoPickupMedkits !== false),
                    })
                  }
                />
                <ToggleRow
                  label="Tự nhặt Bom Keo (Gloo Wall)"
                  hint="Luôn gom bom keo để phòng thủ nhanh"
                  checked={settings.autoPickupGloo !== false}
                  accent="sky"
                  onToggle={() =>
                    onUpdateSettings({
                      ...settings,
                      autoPickupGloo: !(settings.autoPickupGloo !== false),
                    })
                  }
                />
                <ToggleRow
                  label="Tự nhặt Đạn dược"
                  hint="Tự nạp đạn dự trữ cho cả 2 súng đang cầm"
                  checked={settings.autoPickupAmmo !== false}
                  accent="amber"
                  onToggle={() =>
                    onUpdateSettings({
                      ...settings,
                      autoPickupAmmo: !(settings.autoPickupAmmo !== false),
                    })
                  }
                />
              </div>
            )}

            {tab === 'display' && (
              <div className="space-y-2.5">
                <ChoiceRow<CrosshairStyleChoice>
                  label="Kiểu tâm ngắm (Crosshair)"
                  hint="Tùy chỉnh hình dáng tâm bắn ở giữa màn hình"
                  value={crosshairStyle}
                  onChange={(v) => onUpdateSettings({ ...settings, crosshairStyle: v })}
                  options={[
                    { id: 'classic', label: 'Cổ điển', desc: '4 vạch chữ thập' },
                    { id: 'dot', label: 'Chấm tròn', desc: 'Gọn nhẹ dễ headshot' },
                    { id: 'new', label: 'Tâm Pro Mới', desc: 'Chấm tâm + 4 góc nét' },
                  ]}
                />
                <ChoiceRow<HudStyleChoice>
                  label="Hiển thị số sát thương"
                  hint="Cổ điển màu nhỏ gọn, Mới số lớn nổi bật khi bắn trúng"
                  value={damageIndicator}
                  accent="amber"
                  onChange={(v) => onUpdateSettings({ ...settings, damageIndicator: v })}
                  options={[
                    { id: 'classic', label: 'Cổ điển' },
                    { id: 'new', label: 'Mới (Nổi bật)' },
                  ]}
                />
                <ChoiceRow<HudStyleChoice>
                  label="Kiểu dấu trúng đạn (Hitmarker)"
                  hint="Dấu chéo xác nhận trúng địch & headshot"
                  value={hitmarkerStyle}
                  accent="sky"
                  onChange={(v) => onUpdateSettings({ ...settings, hitmarkerStyle: v })}
                  options={[
                    { id: 'classic', label: 'Cổ điển' },
                    { id: 'new', label: 'Đậm & Sắc nét' },
                  ]}
                />
                <ChoiceRow<VisualDamageStyle>
                  label="Hiệu ứng va chạm"
                  hint="Chuẩn tùy chọn Cổ điển / Đen / Không máu của Free Fire"
                  value={visualEffect}
                  accent="emerald"
                  onChange={(v) => onUpdateSettings({ ...settings, visualEffect: v })}
                  options={[
                    { id: 'classic', label: 'Cổ điển' },
                    { id: 'dark', label: 'Hắc ám' },
                    { id: 'no_blood', label: 'Không máu' },
                  ]}
                />
              </div>
            )}

            {tab === 'graphics' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {[
                    { id: 'fps_max' as const, title: 'Mượt (Max FPS)', desc: 'Ưu tiên tốc độ khung hình cao nhất.' },
                    { id: 'high' as const, title: 'Cao (120 FPS)', desc: 'Bóng đổ cân bằng, cực kỳ mượt.' },
                    { id: 'ultra' as const, title: 'Siêu Nét (Ultra)', desc: 'Bóng 2048px, ánh sáng chớp nòng & 2x.' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onApplyPreset(item.id)}
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        settings.graphics.preset === item.id
                          ? 'border-emerald-400 bg-emerald-500/15 text-white'
                          : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:border-white/25'
                      }`}
                    >
                      <div className="font-display text-sm font-bold">{item.title}</div>
                      <div className="mt-0.5 text-[11px] text-zinc-400">{item.desc}</div>
                    </button>
                  ))}
                </div>

                <div className="space-y-3 rounded-xl border border-white/10 bg-zinc-900/70 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-zinc-300">Giới hạn FPS</span>
                    <div className="flex gap-1.5">
                      {([60, 120, 0] as const).map((fps) => (
                        <button
                          key={fps}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              ...settings,
                              graphics: { ...settings.graphics, targetFps: fps },
                            })
                          }
                          className={`rounded-md px-3 py-1.5 font-mono-nums font-bold ${
                            settings.graphics.targetFps === fps
                              ? 'bg-amber-500 text-zinc-950'
                              : 'bg-zinc-950 text-zinc-400 hover:text-white'
                          }`}
                        >
                          {fps === 0 ? 'Max' : `${fps} FPS`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-zinc-300">Độ phân giải Render</span>
                    <div className="flex gap-1.5">
                      {([1, 1.5, 2] as const).map((scale) => (
                        <button
                          key={scale}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              ...settings,
                              graphics: { ...settings.graphics, renderScale: scale },
                            })
                          }
                          className={`rounded-md px-3 py-1.5 font-mono-nums font-bold ${
                            settings.graphics.renderScale === scale
                              ? 'bg-amber-500 text-zinc-950'
                              : 'bg-zinc-950 text-zinc-400 hover:text-white'
                          }`}
                        >
                          {scale}x
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-zinc-300">Bóng đổ 3D</span>
                    <div className="flex gap-1.5">
                      {(
                        [
                          { id: 'off', label: 'Tắt' },
                          { id: 'medium', label: 'Trung bình' },
                          { id: 'ultra', label: 'Siêu nét' },
                        ] as const
                      ).map((sh) => (
                        <button
                          key={sh.id}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              ...settings,
                              graphics: { ...settings.graphics, shadows: sh.id },
                            })
                          }
                          className={`rounded-md px-3 py-1.5 font-bold ${
                            settings.graphics.shadows === sh.id
                              ? 'bg-amber-500 text-zinc-950'
                              : 'bg-zinc-950 text-zinc-400 hover:text-white'
                          }`}
                        >
                          {sh.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <ToggleRow
                    label="Hiển thị FPS khi đấu"
                    hint="Theo dõi tốc độ khung hình ở góc trên"
                    checked={settings.graphics.showFps}
                    onToggle={() =>
                      onUpdateSettings({
                        ...settings,
                        graphics: { ...settings.graphics, showFps: !settings.graphics.showFps },
                      })
                    }
                  />
                  <ToggleRow
                    label="Ánh sáng chớp nòng súng"
                    hint="Đèn động phản chiếu khi bắn súng (Dynamic Light)"
                    checked={settings.graphics.dynamicMuzzleLight}
                    onToggle={() =>
                      onUpdateSettings({
                        ...settings,
                        graphics: {
                          ...settings.graphics,
                          dynamicMuzzleLight: !settings.graphics.dynamicMuzzleLight,
                        },
                      })
                    }
                  />
                </div>
              </div>
            )}

            {tab === 'audio' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-900/70 px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    {settings.soundEnabled ? (
                      <Volume2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <VolumeX className="h-5 w-5 text-zinc-500" />
                    )}
                    <div>
                      <div className="text-xs font-bold text-white">Âm thanh chiến đấu</div>
                      <div className="text-[11px] text-zinc-400">
                        Bật/tắt toàn bộ tiếng súng, bước chân, bom keo & kill
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })
                    }
                    className={`rounded-lg px-3.5 py-1.5 text-[11px] font-black ${
                      settings.soundEnabled
                        ? 'bg-emerald-500 text-zinc-950'
                        : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {settings.soundEnabled ? 'BẬT' : 'TẮT'}
                  </button>
                </div>

                <SliderRow
                  label="Âm lượng tổng (Master)"
                  hint="Điều chỉnh độ lớn âm thanh toàn trò chơi"
                  value={volumeMaster}
                  accent="#10b981"
                  onChange={(v) => onUpdateSettings({ ...settings, volumeMaster: v })}
                />
                <SliderRow
                  label="Hiệu ứng tiếng súng (SFX)"
                  hint="Âm lượng tiếng bắn AWM, AR, SMG và Shotgun"
                  value={volumeSfx}
                  accent="#f59e0b"
                  onChange={(v) => onUpdateSettings({ ...settings, volumeSfx: v })}
                />
              </div>
            )}

            {tab === 'effects' && (
              <div className="space-y-5">
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-amber-300">
                    <Sparkles className="h-4 w-4" />
                    <span>Hiệu ứng hạ gục (Kill Effect)</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {KILL_EFFECT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ ...settings, killEffect: opt.id })}
                        className={`rounded-xl border p-2.5 text-left transition-colors ${
                          killEffect === opt.id
                            ? 'border-amber-400 bg-amber-500/15 text-white'
                            : 'border-white/10 bg-zinc-900/75 text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full"
                            style={{ backgroundColor: opt.swatch, boxShadow: `0 0 8px ${opt.swatch}` }}
                          />
                          <span className="text-xs font-bold">{opt.label}</span>
                        </div>
                        <div className="mt-1 text-[10px] text-zinc-400">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                    <HeartPulse className="h-4 w-4" />
                    <span>Hiệu ứng hồi máu (Heal Aura)</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {HEAL_EFFECT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ ...settings, healEffect: opt.id })}
                        className={`rounded-xl border p-2.5 text-left transition-colors ${
                          healEffect === opt.id
                            ? 'border-emerald-400 bg-emerald-500/15 text-white'
                            : 'border-white/10 bg-zinc-900/75 text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full"
                            style={{ backgroundColor: opt.swatch, boxShadow: `0 0 8px ${opt.swatch}` }}
                          />
                          <span className="text-xs font-bold">{opt.label}</span>
                        </div>
                        <div className="mt-1 text-[10px] text-zinc-400">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-sky-300">
                    <Music className="h-4 w-4" />
                    <span>Điệu nhảy ăn mừng (Nhấn phím V trong trận)</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {EMOTE_STYLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ ...settings, emoteStyle: opt.id });
                          onPreviewEmote?.(opt.id);
                        }}
                        className={`rounded-xl border p-2.5 text-left transition-colors ${
                          emoteStyle === opt.id
                            ? 'border-sky-400 bg-sky-500/15 text-white'
                            : 'border-white/10 bg-zinc-900/75 text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-3 w-3 shrink-0 rounded-full"
                              style={{ backgroundColor: opt.swatch, boxShadow: `0 0 8px ${opt.swatch}` }}
                            />
                            <span className="text-xs font-bold">{opt.label}</span>
                          </div>
                          {onPreviewEmote && (
                            <span className="text-[10px] font-bold text-sky-300">Xem thử</span>
                          )}
                        </div>
                        <div className="mt-1 text-[10px] text-zinc-400">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
