import {
  Coins,
  Crosshair,
  HeartPulse,
  Music,
  Pause,
  RotateCcw,
  Shield,
  ShoppingBag,
  Skull,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { ACTIVE_CHARACTERS, PASSIVE_CHARACTERS } from '../game/characters';
import { BattleRoyaleEngine } from '../game/engine';
import { WEAPON_SKINS } from '../game/skins';
import {
  FloatingDamage,
  GameSettings,
  GraphicsPreset,
  HudSnapshot,
  LONE_WOLF_WEAPONS,
  PlayerInventory,
  WEAPONS,
  WeaponId,
} from '../game/types';
import { Minimap } from './Minimap';
import { SensitivityPanel } from './SensitivityPanel';
import { SettingsModal, resolveSniperFireMode } from './SettingsModal';

const SHOP_WEAPONS: WeaponId[] = ['mp40', 'ump', 'vector', 'm1887', 'm1014', 'scar', 'ak47', 'm4a1', 'groza', 'awm'];
const SHOP_CATEGORIES = [
  { id: 'all', label: 'Tất cả' },
  { id: 'AR', label: 'Súng Trường' },
  { id: 'SMG', label: 'Tiểu Liên' },
  { id: 'SG', label: 'Shotgun' },
  { id: 'SR', label: 'Súng Ngắm' },
] as const;

interface BattleHUDProps {
  hud: HudSnapshot;
  damages: FloatingDamage[];
  engineRef: React.MutableRefObject<BattleRoyaleEngine | null>;
  settings: GameSettings;
  inventory: PlayerInventory;
  paused: boolean;
  onTogglePause: () => void;
  onUpdateSettings: (next: GameSettings) => void;
  onPlayAgain: () => void;
  onExitToLobby: () => void;
  onSelectLwWeapons?: (w1: WeaponId, w2: WeaponId) => void;
}

export function BattleHUD({
  hud,
  damages,
  engineRef,
  settings,
  inventory,
  paused,
  onTogglePause,
  onUpdateSettings,
  onPlayAgain,
  onExitToLobby,
  onSelectLwWeapons,
}: BattleHUDProps) {
  const activeSlot = hud.slots[hud.activeSlot];
  const activeWeaponDef = activeSlot ? WEAPONS[activeSlot.weaponId] : WEAPONS.scar;
  const activeWeaponSkin =
    activeSlot ? WEAPON_SKINS[inventory.equippedWeaponSkins[activeSlot.weaponId] ?? 'default'] : WEAPON_SKINS.default;
  const isSniperScoped = hud.isAds && activeSlot?.weaponId === 'awm';
  const showHitmarker = performance.now() - hud.hitmarkerTime < 180;
  const gapPx = Math.min(26, Math.max(6, Math.round(hud.crosshairSpread * 420)));

  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const [joyOffset, setJoyOffset] = useState({ x: 0, y: 0 });
  const lookTouch = useRef<{ id: number; x: number; y: number } | null>(null);

  const formatSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const applyQuickGraphics = (preset: GraphicsPreset) => {
    const map = {
      fps_max: { preset: 'fps_max' as const, targetFps: 0 as const, renderScale: 1 as const, shadows: 'off' as const, showFps: true, dynamicMuzzleLight: false },
      high: { preset: 'high' as const, targetFps: 120 as const, renderScale: 1.5 as const, shadows: 'medium' as const, showFps: true, dynamicMuzzleLight: true },
      ultra: { preset: 'ultra' as const, targetFps: 0 as const, renderScale: 2 as const, shadows: 'ultra' as const, showFps: true, dynamicMuzzleLight: true },
    };
    onUpdateSettings({ ...settings, graphics: map[preset] });
  };

  const [lwPick, setLwPick] = useState<[WeaponId, WeaponId]>(['ak47', 'm1887']);
  const [shopCat, setShopCat] = useState<'all' | 'AR' | 'SMG' | 'SG' | 'SR'>('all');
  const [fullSettingsOpen, setFullSettingsOpen] = useState(false);

  const crosshairStyle = settings.crosshairStyle ?? 'classic';
  const hitmarkerStyle = settings.hitmarkerStyle ?? 'new';
  const damageIndicator = settings.damageIndicator ?? 'new';
  const visualEffect = settings.visualEffect ?? 'classic';
  const leftFireMode = settings.leftFireButton ?? 'always';
  const sniperFireMode = resolveSniperFireMode(settings);
  const showLeftFireBtn =
    leftFireMode === 'always' || (leftFireMode === 'scope_only' && hud.isAds);

  const goldEarned =
    hud.mode === 'lw'
      ? (hud.matchStatus === 'booyah' ? 420 : 150) + hud.kills * 60
      : hud.mode === 'cs'
      ? (hud.matchStatus === 'booyah' ? 520 : 180) + hud.kills * 70
      : hud.kills * 85 + (hud.matchStatus === 'booyah' ? 600 : Math.max(45, (33 - hud.placement) * 18));
  const isCsBuy = hud.mode === 'cs' && hud.csPhase === 'buy' && hud.matchStatus === 'playing';
  const isBrShop = hud.mode === 'br' && Boolean(hud.brShopOpen) && hud.matchStatus === 'playing';
  const isShopVisible = isCsBuy || isBrShop;
  const shopCash = hud.mode === 'br' ? (hud.brCoins ?? 0) : hud.csCash;
  const isCsRoundEnd = hud.mode === 'cs' && hud.csPhase === 'round_end' && hud.matchStatus === 'playing';
  const isLwBuy = hud.mode === 'lw' && hud.lwPhase === 'buy' && hud.matchStatus === 'playing';
  const isLwRoundEnd = hud.mode === 'lw' && hud.lwPhase === 'round_end' && hud.matchStatus === 'playing';
  const isInfinite = Boolean(hud.isAdminInfinite);

  const activeKillBanner =
    hud.lastKillBanner && performance.now() - hud.lastKillBanner.timestamp < 2800
      ? hud.lastKillBanner
      : null;
  const showKillFlash =
    activeKillBanner && performance.now() - activeKillBanner.timestamp < 380;

  const filteredShopWeapons = SHOP_WEAPONS.filter((wId) => {
    if (shopCat === 'all') return true;
    const cat = WEAPONS[wId].category;
    if (shopCat === 'AR') return cat === 'Súng Trường';
    if (shopCat === 'SMG') return cat === 'Tiểu Liên';
    if (shopCat === 'SG') return cat === 'Shotgun';
    if (shopCat === 'SR') return cat === 'Súng Ngắm';
    return true;
  });

  const handleShopBuy = (kind: 'weapon' | 'armor' | 'gloo' | 'medkit', weaponId?: WeaponId) => {
    if (hud.mode === 'br') engineRef.current?.buyBrItem(kind, weaponId);
    else engineRef.current?.buyCsItem(kind, weaponId);
  };

  const toggleLwWeapon = (wId: WeaponId) => {
    setLwPick((prev) => {
      if (prev[0] === wId || prev[1] === wId) return prev;
      return [prev[1], wId];
    });
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Stealth Cloak Active Banner */}
      {hud.activeSkillStealth && hud.matchStatus === 'playing' && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-20 -translate-x-1/2 rounded-xl border border-violet-400/60 bg-violet-950/85 px-4 py-1.5 text-xs font-bold text-violet-200 shadow-lg">
          ĐANG TÀNG HÌNH ({hud.activeSkillRemainSec ?? 0}s) · Bắn để lộ diện
        </div>
      )}

      {/* Outside Safe Zone Vignette */}
      {hud.isOutsideZone && hud.matchStatus === 'playing' && (
        <div
          className="pointer-events-none absolute inset-0 border-[6px] border-sky-500/45"
          style={{ boxShadow: 'inset 0 0 80px rgba(14, 165, 233, 0.28)' }}
        />
      )}

      {/* Subtle Screen-Edge Flash on Elimination / Headshot Finisher */}
      {showKillFlash && activeKillBanner && (
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            boxShadow: activeKillBanner.headshot
              ? 'inset 0 0 95px rgba(245, 158, 11, 0.42)'
              : 'inset 0 0 75px rgba(239, 68, 68, 0.34)',
          }}
        />
      )}

      {/* Animated Kill / Headshot / Streak Finisher Banner */}
      {activeKillBanner && hud.matchStatus === 'playing' && (
        <div
          key={activeKillBanner.id}
          className="pointer-events-none fixed left-1/2 top-24 z-20 -translate-x-1/2 animate-bounce"
          style={{ animationIterationCount: 1, animationDuration: '0.45s' }}
        >
          <div
            className={`flex flex-col items-center rounded-xl border px-7 py-2.5 shadow-2xl ${
              activeKillBanner.headshot
                ? 'border-amber-400/80 bg-gradient-to-r from-red-950/90 via-amber-950/92 to-red-950/90'
                : 'border-red-500/70 bg-zinc-950/90'
            }`}
          >
            <div className="flex items-center gap-2">
              <Skull
                className={`h-5 w-5 ${
                  activeKillBanner.headshot ? 'text-amber-300' : 'text-red-400'
                }`}
              />
              <span
                className={`font-display text-2xl font-black tracking-wider ${
                  activeKillBanner.headshot ? 'text-amber-300' : 'text-white'
                }`}
              >
                {activeKillBanner.finisherLabel}
              </span>
              {activeKillBanner.streak >= 2 && (
                <span className="rounded bg-amber-500 px-1.5 py-0.5 font-mono-nums text-xs font-black text-zinc-950">
                  x{activeKillBanner.streak}
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[11px] font-semibold text-zinc-300">
              {activeKillBanner.victim} • {activeKillBanner.weaponName}
            </div>
          </div>
        </div>
      )}

      {/* 4x AWM Sniper Scope Overlay */}
      {isSniperScoped && hud.matchStatus === 'playing' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/75">
          <div className="relative h-[min(78vw,78vh)] w-[min(78vw,78vh)] rounded-full border-4 border-zinc-800 bg-transparent shadow-[0_0_0_9999px_rgba(0,0,0,0.88)]">
            <div className="absolute inset-x-0 top-1/2 h-px bg-zinc-900/90" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-zinc-900/90" />
            <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-500" />
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 font-mono-nums text-xs font-bold text-emerald-400">
              AWM 4X
            </div>
          </div>
        </div>
      )}

      {/* Free Fire-style Directional Gunshot / Damage Indicator Ring (with Gun Icon) */}
      {hud.matchStatus === 'playing' &&
        !paused &&
        hud.damageIndicators &&
        hud.damageIndicators.length > 0 && (
          <div className="pointer-events-none fixed left-1/2 top-1/2 z-20 h-[250px] w-[250px] -translate-x-1/2 -translate-y-1/2">
            {hud.damageIndicators.map((ind) => (
              <div
                key={ind.id}
                className="absolute inset-0 flex items-start justify-center transition-opacity duration-150"
                style={{
                  transform: `rotate(${ind.angleDeg}deg)`,
                  opacity: ind.isHit ? 1 : 0.85,
                }}
              >
                <div className="flex flex-col items-center -mt-1">
                  {/* Sharp directional arc/chevron pointing straight toward the shooter */}
                  <div
                    className={`h-0 w-0 border-x-[12px] border-b-[14px] border-x-transparent ${
                      ind.isHead
                        ? 'border-b-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.95)]'
                        : ind.isHit
                        ? 'border-b-red-500 drop-shadow-[0_0_10px_rgba(239,68,68,0.95)]'
                        : 'border-b-orange-400 drop-shadow-[0_0_8px_rgba(251,146,60,0.85)]'
                    }`}
                  />
                  {/* Gun icon badge showing exact direction enemy shot came from */}
                  <div
                    className={`mt-1 flex items-center justify-center rounded-md border px-1.5 py-0.5 shadow-lg ${
                      ind.isHit
                        ? 'border-red-400/90 bg-red-950/90 text-red-200'
                        : 'border-orange-300/80 bg-zinc-950/85 text-orange-300'
                    }`}
                    style={{ transform: `rotate(${-ind.angleDeg}deg)` }}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="h-3.5 w-3.5"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M2 8.5h15.5l1.2-1.5H22v3h-2.5l-1 1.2H14l-.8 1.8h-2.6l-.8-1.8H8.2l-1.5 5.3H3.8l1.2-5.3H2V8.5zm12.8 1.8h1.8v-.8h-1.8v.8z" />
                    </svg>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      {/* Dynamic Crosshair (respects classic / dot / new Free Fire styles) */}
      {hud.matchStatus === 'playing' &&
        !paused &&
        !isSniperScoped &&
        !isShopVisible &&
        !(isLwBuy && hud.lwPicker === 'player') && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div
            className={`rounded-full ${
              crosshairStyle === 'dot' ? 'h-2.5 w-2.5 ring-2 ring-black/60' : 'h-1.5 w-1.5'
            } ${hud.isTargetLocked ? 'bg-red-500 scale-125' : 'bg-white'}`}
          />
          {crosshairStyle !== 'dot' && (
            <>
              <div
                className={`absolute left-1/2 w-0.5 ${
                  crosshairStyle === 'new' ? 'h-3' : 'h-2.5'
                } -translate-x-1/2 ${hud.isTargetLocked ? 'bg-red-500' : 'bg-white/90'}`}
                style={{ bottom: `${gapPx}px` }}
              />
              <div
                className={`absolute left-1/2 w-0.5 ${
                  crosshairStyle === 'new' ? 'h-3' : 'h-2.5'
                } -translate-x-1/2 ${hud.isTargetLocked ? 'bg-red-500' : 'bg-white/90'}`}
                style={{ top: `${gapPx}px` }}
              />
              <div
                className={`absolute top-1/2 h-0.5 ${
                  crosshairStyle === 'new' ? 'w-3' : 'w-2.5'
                } -translate-y-1/2 ${hud.isTargetLocked ? 'bg-red-500' : 'bg-white/90'}`}
                style={{ right: `${gapPx}px` }}
              />
              <div
                className={`absolute top-1/2 h-0.5 ${
                  crosshairStyle === 'new' ? 'w-3' : 'w-2.5'
                } -translate-y-1/2 ${hud.isTargetLocked ? 'bg-red-500' : 'bg-white/90'}`}
                style={{ left: `${gapPx}px` }}
              />
              {crosshairStyle === 'new' && (
                <div
                  className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border ${
                    hud.isTargetLocked ? 'border-red-500/75' : 'border-white/35'
                  }`}
                  style={{ width: `${gapPx * 2 + 12}px`, height: `${gapPx * 2 + 12}px` }}
                />
              )}
            </>
          )}
        </div>
      )}

      {/* Hitmarker X (respects classic / bold new style & visualEffect) */}
      {showHitmarker && hud.matchStatus === 'playing' && (
        <div className="animate-hitmarker pointer-events-none absolute left-1/2 top-1/2">
          <svg
            width={hitmarkerStyle === 'new' ? '34' : '28'}
            height={hitmarkerStyle === 'new' ? '34' : '28'}
            viewBox="0 0 28 28"
            className={
              hud.hitmarkerHeadshot
                ? visualEffect === 'no_blood'
                  ? 'text-amber-400'
                  : visualEffect === 'dark'
                  ? 'text-purple-400'
                  : 'text-red-500'
                : 'text-amber-300'
            }
          >
            <path
              d="M5 5L11 11M23 5L17 11M5 23L11 17M23 23L17 17"
              stroke="currentColor"
              strokeWidth={hitmarkerStyle === 'new' ? '3.4' : '2.4'}
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}

      {/* Floating 3D-Projected Damage Numbers */}
      {damages.map((d) => (
        <div
          key={d.id}
          className={`animate-damage-float pointer-events-none absolute font-display font-mono-nums font-bold drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] ${
            d.headshot
              ? `${damageIndicator === 'new' ? 'text-3xl tracking-wide' : 'text-2xl'} ${
                  visualEffect === 'no_blood'
                    ? 'text-amber-400'
                    : visualEffect === 'dark'
                    ? 'text-fuchsia-400'
                    : 'text-red-500'
                }`
              : d.armorHit
              ? `${damageIndicator === 'new' ? 'text-xl' : 'text-lg'} text-amber-300`
              : `${damageIndicator === 'new' ? 'text-xl' : 'text-lg'} text-white`
          }`}
          style={{ left: `${d.x}px`, top: `${d.y}px` }}
        >
          {d.headshot ? `HEADSHOT -${d.amount}` : `-${d.amount}`}
        </div>
      ))}

      {/* Top-Left: Radar Minimap & Bo Timer */}
      <div className="pointer-events-auto absolute top-4 left-4 flex items-start gap-3">
        <Minimap
          mode={hud.mode}
          playerPos={hud.playerPos}
          zoneCenter={hud.zoneCenter}
          zoneRadius={hud.zoneRadius}
          nextZoneCenter={hud.nextZoneCenter}
          nextZoneRadius={hud.nextZoneRadius}
          blips={hud.minimapBlips}
          isOutsideZone={hud.isOutsideZone}
        />
        <div className="hidden sm:flex flex-col gap-1 rounded-lg border border-white/10 bg-zinc-950/85 px-3 py-2 text-xs">
          <div className="font-semibold text-white">{hud.locationName}</div>
          {hud.mode === 'cs' ? (
            <div className="font-mono-nums text-zinc-300">
              Vòng {hud.csRound} ·{' '}
              <span className="text-sky-400">
                {hud.csPhase === 'buy' ? `Mua đồ ${hud.csTimerSec}s` : `${formatSec(hud.csTimerSec)}`}
              </span>
            </div>
          ) : hud.mode === 'lw' ? (
            <div className="font-mono-nums text-zinc-300">
              Lang Chiến · Vòng {hud.lwRound ?? 1} ·{' '}
              <span className="text-orange-400">
                {hud.lwPhase === 'buy' ? `Chọn súng ${hud.lwTimerSec ?? 0}s` : formatSec(hud.lwTimerSec ?? 0)}
              </span>
            </div>
          ) : (
            <div className="font-mono-nums text-zinc-300">
              Vòng Bo {hud.zonePhase} · <span className="text-sky-400">{formatSec(hud.zoneTimerSec)}</span>
            </div>
          )}
          {(hud.playerElevation ?? 0) >= 2 && (
            <div className="font-mono-nums font-bold text-amber-400">
              CAO ĐỘ +{hud.playerElevation}m
            </div>
          )}
          {hud.isOutsideZone && (
            <div className="font-semibold text-sky-400">Ngoài Vòng Bo! Chạy vào vùng an toàn</div>
          )}
        </div>
      </div>

      {/* Top-Center: Clash Squad 4v4 Scoreboard */}
      {hud.mode === 'cs' && hud.matchStatus === 'playing' && (
        <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2">
          <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-zinc-950/90 px-4 py-2 text-xs shadow-xl">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-sky-400">XANH</span>
              <span className="font-display font-mono-nums text-xl font-bold text-sky-300">
                {hud.csBlueScore}
              </span>
              <span className="font-mono-nums text-[10px] text-zinc-400">({hud.csBlueAlive})</span>
            </div>
            <div className="flex flex-col items-center px-2">
              <span className="text-[10px] font-bold uppercase text-amber-400">
                Vòng {hud.csRound}
              </span>
              <span className="font-mono-nums text-[11px] font-bold text-zinc-200">
                {hud.csPhase === 'buy' ? `MUA ${hud.csTimerSec}s` : formatSec(hud.csTimerSec)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono-nums text-[10px] text-zinc-400">({hud.csRedAlive})</span>
              <span className="font-display font-mono-nums text-xl font-bold text-red-400">
                {hud.csRedScore}
              </span>
              <span className="text-[10px] font-bold text-red-400">ĐỎ</span>
            </div>
          </div>
        </div>
      )}

      {/* Clash Squad Round End Banner */}
      {isCsRoundEnd && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center bg-zinc-950/35">
          <div className="rounded-2xl border border-white/15 bg-zinc-950/92 px-10 py-6 text-center shadow-2xl">
            <div
              className={`font-display text-4xl font-bold tracking-wider ${
                hud.csLastRoundWinner === hud.csMyTeam ? 'text-amber-400' : 'text-red-400'
              }`}
            >
              {hud.csLastRoundWinner === hud.csMyTeam ? 'THẮNG VÒNG!' : 'THUA VÒNG'}
            </div>
            <div className="mt-1 font-mono-nums text-sm text-zinc-300">
              Tỷ số: Xanh {hud.csBlueScore} — {hud.csRedScore} Đỏ
            </div>
          </div>
        </div>
      )}

      {/* Lone Wolf 1v1 Scoreboard */}
      {hud.mode === 'lw' && hud.matchStatus === 'playing' && (
        <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2">
          <div className="flex items-center gap-4 rounded-xl border border-orange-500/35 bg-zinc-950/90 px-5 py-2 text-xs shadow-xl">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-sky-400">BẠN</span>
              <span className="font-display font-mono-nums text-xl font-bold text-sky-300">
                {hud.lwMyScore ?? 0}
              </span>
            </div>
            <div className="flex flex-col items-center px-2">
              <span className="text-[10px] font-bold uppercase text-orange-400">
                Vòng {hud.lwRound ?? 1} · BO9
              </span>
              <span className="font-mono-nums text-[11px] font-bold text-zinc-200">
                {hud.lwPhase === 'buy'
                  ? `CHỌN ${hud.lwTimerSec ?? 0}s`
                  : formatSec(hud.lwTimerSec ?? 0)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-display font-mono-nums text-xl font-bold text-orange-400">
                {hud.lwEnemyScore ?? 0}
              </span>
              <span className="text-[10px] font-bold text-orange-400">ĐỐI THỦ</span>
            </div>
          </div>
        </div>
      )}

      {/* Lone Wolf Round End Banner */}
      {isLwRoundEnd && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center bg-zinc-950/35">
          <div className="rounded-2xl border border-orange-500/30 bg-zinc-950/92 px-10 py-6 text-center shadow-2xl">
            <div
              className={`font-display text-4xl font-bold tracking-wider ${
                hud.lwLastRoundWinner === hud.csMyTeam ? 'text-amber-400' : 'text-orange-400'
              }`}
            >
              {hud.lwLastRoundWinner === hud.csMyTeam ? 'THẮNG HIỆP 1v1!' : 'THUA HIỆP'}
            </div>
            <div className="mt-1 font-mono-nums text-sm text-zinc-300">
              Tỷ số Lang Chiến: BẠN {hud.lwMyScore ?? 0} — {hud.lwEnemyScore ?? 0} ĐỐI THỦ
            </div>
          </div>
        </div>
      )}

      {/* Lone Wolf Weapon Selection Phase */}
      {isLwBuy && !paused && hud.lwPicker === 'player' && (
        <div className="pointer-events-auto fixed inset-x-0 top-20 z-20 mx-auto w-[min(640px,95vw)] cursor-default rounded-2xl border border-orange-500/55 bg-zinc-950/95 p-4 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
            <div>
              <div className="flex flex-wrap items-center gap-2 font-display text-sm font-bold text-white">
                <span>Chọn 2 Vũ Khí Đấu 1v1 · Vòng {hud.lwRound ?? 1}</span>
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-sans text-[10px] font-semibold text-emerald-300">
                  Chuột đã mở · 2/2
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-400">
                Đang chọn: <strong className="text-orange-300">{WEAPONS[lwPick[0]].name}</strong> &{' '}
                <strong className="text-orange-300">{WEAPONS[lwPick[1]].name}</strong>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectLwWeapons?.(lwPick[0], lwPick[1])}
              className="rounded-lg bg-orange-500 px-4 py-1.5 text-xs font-bold text-zinc-950 hover:bg-orange-400 cursor-pointer"
            >
              Xác nhận đấu ({hud.lwTimerSec ?? 0}s)
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {LONE_WOLF_WEAPONS.map((wId) => {
              const w = WEAPONS[wId];
              const picked = lwPick[0] === wId || lwPick[1] === wId;
              return (
                <button
                  key={wId}
                  type="button"
                  onClick={() => toggleLwWeapon(wId)}
                  className={`flex flex-col items-start rounded-lg border p-2.5 text-left transition-colors ${
                    picked
                      ? 'border-orange-400 bg-orange-500/20 text-white'
                      : 'border-white/10 bg-zinc-900 text-zinc-300 hover:border-orange-400/50'
                  }`}
                >
                  <span className="font-display text-xs font-bold">{w.name}</span>
                  <span className="text-[10px] text-zinc-400">{w.category}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {isLwBuy && !paused && hud.lwPicker === 'enemy' && (
        <div className="pointer-events-none fixed inset-x-0 top-24 z-20 mx-auto w-fit rounded-xl border border-orange-500/35 bg-zinc-950/90 px-5 py-2.5 text-center text-xs font-semibold text-orange-300 shadow-xl">
          Đối thủ đang chọn súng đấu 1v1... ({hud.lwTimerSec ?? 0}s)
        </div>
      )}

      {/* Free Fire-Style Weapon Shop (CS Buy Phase & BR In-Match Vending Shop [B]) */}
      {isShopVisible && !paused && (
        <div className="pointer-events-auto fixed inset-x-0 top-16 z-20 mx-auto w-[min(780px,95vw)] rounded-2xl border border-amber-500/45 bg-zinc-950/95 p-4 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-amber-400" />
              <span className="font-display text-sm font-bold text-white">
                {hud.mode === 'br'
                  ? 'Cửa Hàng Sinh Tồn [B]'
                  : `Cửa Hàng Tử Chiến · Vòng ${hud.csRound}`}
              </span>
              <span className="flex items-center gap-1 rounded bg-emerald-500/20 px-2.5 py-0.5 font-mono-nums text-xs font-bold text-emerald-300">
                <Coins className="h-3.5 w-3.5 text-amber-300" />
                {isInfinite ? '$∞' : `$${shopCash.toLocaleString()}`}
              </span>
            </div>
            {hud.mode === 'br' ? (
              <button
                type="button"
                onClick={() => engineRef.current?.toggleBrShop()}
                className="flex items-center gap-1 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-bold text-zinc-200 hover:bg-zinc-700"
              >
                <X className="h-3.5 w-3.5" /> Đóng [B]
              </button>
            ) : (
              <button
                type="button"
                onClick={() => engineRef.current?.skipCsBuyPhase()}
                className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-zinc-950 hover:bg-amber-400"
              >
                Sẵn sàng chiến đấu ({hud.csTimerSec}s) [B]
              </button>
            )}
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {SHOP_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setShopCat(cat.id)}
                className={`rounded-lg px-3 py-1 text-[11px] font-bold transition-colors ${
                  shopCat === cat.id
                    ? 'bg-amber-500 text-zinc-950'
                    : 'border border-white/10 bg-zinc-900 text-zinc-300 hover:border-amber-400/50'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="mt-2.5 grid max-h-[270px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-5">
            {filteredShopWeapons.map((wId) => {
              const w = WEAPONS[wId];
              const canAfford = isInfinite || shopCash >= w.csPrice;
              const eqSkinId = inventory.equippedWeaponSkins[wId] ?? 'default';
              const eqSkin = WEAPON_SKINS[eqSkinId] ?? WEAPON_SKINS.default;
              const dmgPct = Math.min(100, Math.round((w.damage / 115) * 100));
              const rofPct = Math.min(100, Math.round((1 - Math.min(w.fireRateMs, 1200) / 1300) * 100));
              const rngPct = Math.min(100, Math.round((w.range / 180) * 100));
              const isEquipped = activeSlot?.weaponId === wId;
              return (
                <button
                  key={wId}
                  type="button"
                  disabled={!canAfford}
                  onClick={() => handleShopBuy('weapon', wId)}
                  className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition-colors disabled:opacity-40 ${
                    isEquipped
                      ? 'border-amber-400 bg-amber-500/15'
                      : 'border-white/10 bg-zinc-900 hover:border-amber-400/60'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="truncate font-display text-xs font-bold text-white">{w.name}</span>
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/25"
                      title={eqSkin.name}
                      style={{ backgroundColor: eqSkin.previewHex }}
                    />
                  </div>
                  <div className="mt-1.5 w-full space-y-1 text-[9px] text-zinc-400">
                    <div className="flex items-center gap-1.5">
                      <span className="w-6">ST</span>
                      <div className="h-1 flex-1 overflow-hidden rounded bg-zinc-800">
                        <div className="h-full bg-red-400" style={{ width: `${dmgPct}%` }} />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-6">Tốc</span>
                      <div className="h-1 flex-1 overflow-hidden rounded bg-zinc-800">
                        <div className="h-full bg-amber-400" style={{ width: `${rofPct}%` }} />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-6">Tầm</span>
                      <div className="h-1 flex-1 overflow-hidden rounded bg-zinc-800">
                        <div className="h-full bg-sky-400" style={{ width: `${rngPct}%` }} />
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 flex w-full items-center justify-between">
                    <span className="font-mono-nums text-[10px] text-zinc-400">
                      {w.magSize} viên
                    </span>
                    <span className="font-mono-nums text-[11px] font-bold text-emerald-400">
                      {isInfinite ? 'MIỄN PHÍ' : `$${w.csPrice}`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={(!isInfinite && shopCash < 400) || hud.armor >= hud.maxArmor}
              onClick={() => handleShopBuy('armor')}
              className="flex items-center justify-between rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:border-sky-400/60 disabled:opacity-40"
            >
              <span>Giáp Cấp 3</span>
              <span className="font-mono-nums text-emerald-400">{isInfinite ? 'FREE' : '$400'}</span>
            </button>
            <button
              type="button"
              disabled={!isInfinite && shopCash < 300}
              onClick={() => handleShopBuy('gloo')}
              className="flex items-center justify-between rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:border-sky-400/60 disabled:opacity-40"
            >
              <span>+2 Bom Keo</span>
              <span className="font-mono-nums text-emerald-400">{isInfinite ? 'FREE' : '$300'}</span>
            </button>
            <button
              type="button"
              disabled={!isInfinite && shopCash < 250}
              onClick={() => handleShopBuy('medkit')}
              className="flex items-center justify-between rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:border-emerald-400/60 disabled:opacity-40"
            >
              <span>+1 Hồi máu</span>
              <span className="font-mono-nums text-emerald-400">{isInfinite ? 'FREE' : '$250'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Top-Right: Live FPS, Alive, Kills, Sound, Pause & Kill Feed */}
      <div className="pointer-events-auto absolute top-4 right-4 flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          <div
            className="hidden sm:flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-950/85 px-2.5 py-2 text-[11px] font-semibold text-sky-300"
            title="Số người chơi thật trực tuyến trong phòng"
          >
            <Users className="h-3.5 w-3.5 text-emerald-400" />
            <span className="font-mono-nums">{hud.humanCountInRoom} người</span>
            {hud.roomCode && (
              <span className="ml-1 rounded bg-amber-500/20 px-1.5 py-0.5 font-mono-nums text-[10px] font-bold text-amber-300">
                #{hud.roomCode}{hud.noBots ? ' · 0 BOT' : ''}
              </span>
            )}
          </div>
          {hud.mode === 'lw' && hud.roomCode && hud.noBots && hud.humanCountInRoom < 2 && (
            <div className="pointer-events-none fixed left-1/2 top-24 z-30 -translate-x-1/2 rounded-xl border border-amber-400/50 bg-zinc-950/90 px-5 py-2.5 text-center shadow-2xl">
              <div className="font-display text-sm font-bold text-amber-300">
                Đang chờ đối thủ nhập mã #{hud.roomCode}
              </div>
              <div className="text-[11px] text-zinc-300">
                Chế độ Độc Lang 1v1 · 100% Online · Không có Bot
              </div>
            </div>
          )}

          {settings.graphics.showFps && (
            <div className="rounded-lg border border-white/10 bg-zinc-950/85 px-3 py-2 font-mono-nums text-xs font-bold text-emerald-400">
              {hud.fps} FPS
            </div>
          )}

          <div className="flex items-center gap-4 rounded-lg border border-white/10 bg-zinc-950/85 px-4 py-2 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-zinc-400">CÒN SỐNG</span>
              <span className="font-display font-mono-nums text-lg font-bold text-white">
                {hud.aliveCount}
              </span>
            </div>
            <span className="text-zinc-700" aria-hidden="true">|</span>
            <div className="flex items-center gap-1.5">
              <span className="text-zinc-400">HẠ GỤC</span>
              <span className="font-display font-mono-nums text-lg font-bold text-amber-400">
                {hud.kills}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })}
            aria-label="Bật tắt âm thanh"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-zinc-950/85 text-zinc-200 hover:bg-zinc-900"
          >
            {settings.soundEnabled ? (
              <Volume2 className="h-4 w-4 text-amber-400" />
            ) : (
              <VolumeX className="h-4 w-4 text-zinc-500" />
            )}
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            aria-label="Tạm dừng"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-zinc-950/85 text-zinc-200 hover:bg-zinc-900"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col items-end gap-1">
          {hud.killFeed.map((kf) => (
            <div
              key={kf.id}
              className="flex items-center gap-1.5 rounded bg-zinc-950/80 px-2.5 py-1 text-[11px] text-zinc-200"
            >
              <span className={kf.isPlayerKiller ? 'font-bold text-amber-400' : 'text-zinc-200'}>
                {kf.killer}
              </span>
              <span className="text-zinc-500">[{kf.weaponName}]</span>
              {kf.headshot && <Skull className="h-3 w-3 text-red-500" />}
              <span className={kf.isPlayerVictim ? 'font-bold text-red-400' : 'text-zinc-300'}>
                {kf.victim}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Pointer Lock Prompt */}
      {!hud.pointerLocked &&
        !settings.touchControls &&
        !paused &&
        !isShopVisible &&
        !(isLwBuy && hud.lwPicker === 'player') &&
        hud.matchStatus === 'playing' && (
          <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2">
            <div className="rounded-lg border border-amber-500/40 bg-zinc-950/90 px-4 py-1.5 text-xs font-medium text-amber-300">
              Nhấp chuột vào màn hình để khóa tâm ngắm 3D (nhấn ESC để mở chuột)
            </div>
          </div>
        )}

      {/* Contextual Loot Pickup Prompt */}
      {hud.nearbyLootLabel && hud.matchStatus === 'playing' && (
        <div className="pointer-events-auto absolute bottom-36 left-1/2 -translate-x-1/2">
          <button
            type="button"
            onClick={() => engineRef.current?.pickupNearestLoot()}
            className="flex items-center gap-2 rounded-lg border border-amber-400/50 bg-zinc-950/90 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-900"
          >
            <span className="rounded bg-amber-500 px-1.5 py-0.5 font-mono-nums text-[11px] font-bold text-zinc-950">
              E
            </span>
            <span>Nhặt {hud.nearbyLootLabel}</span>
          </button>
        </div>
      )}

      {/* Reload / Heal Progress Bar */}
      {(hud.isReloading || hud.isHealing) && hud.matchStatus === 'playing' && (
        <div className="pointer-events-none absolute bottom-28 left-1/2 w-52 -translate-x-1/2 rounded-lg border border-white/10 bg-zinc-950/90 px-3 py-2">
          <div className="mb-1 flex justify-between text-[11px] font-semibold text-zinc-200">
            <span>{hud.isHealing ? 'Đang hồi máu...' : 'Đang thay đạn...'}</span>
            <span className="font-mono-nums">
              {Math.round((hud.isHealing ? hud.healProgress : hud.reloadProgress) * 100)}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className={`h-full ${hud.isHealing ? 'bg-emerald-400' : 'bg-amber-400'}`}
              style={{
                width: `${Math.round((hud.isHealing ? hud.healProgress : hud.reloadProgress) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Bottom Tactical HUD Bar */}
      <div className="pointer-events-auto absolute bottom-4 left-1/2 flex w-[min(760px,95vw)] -translate-x-1/2 flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-zinc-950/88 px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => engineRef.current?.startHeal()}
              className="flex items-center gap-2 rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-100 hover:border-emerald-400/50"
            >
              <HeartPulse className="h-4 w-4 text-emerald-400" />
              <span className="font-mono-nums">{isInfinite ? '∞' : hud.medkits}</span>
              <span className="text-[10px] text-zinc-400">[4]</span>
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.deployPlayerGloo()}
              className="flex items-center gap-2 rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-100 hover:border-sky-400/50"
            >
              <Shield className="h-4 w-4 text-sky-400" />
              <span className="font-mono-nums">{isInfinite ? '∞' : hud.glooWalls}</span>
              <span className="text-[10px] text-zinc-400">[G]</span>
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.triggerEmote()}
              title="Nhảy ăn mừng [V]"
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-2 text-xs font-semibold text-sky-300 hover:border-sky-400/60"
            >
              <Music className="h-3.5 w-3.5" />
              <span className="text-[10px] text-zinc-400">[V]</span>
            </button>

            {hud.activeSkillId && (() => {
              const sk = ACTIVE_CHARACTERS[hud.activeSkillId];
              const cd = hud.activeSkillCdSec ?? 0;
              const active = Boolean(hud.activeSkillActive);
              return (
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerActiveSkill()}
                  disabled={!active && cd > 0}
                  title={`${sk.name}: ${sk.skillName}`}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-all ${
                    active
                      ? 'border-amber-300 bg-amber-500/25 text-amber-200 shadow-lg shadow-amber-500/25'
                      : cd > 0
                      ? 'border-white/10 bg-zinc-900/70 text-zinc-400 opacity-75'
                      : 'border-white/25 bg-zinc-900 text-white hover:border-amber-400'
                  }`}
                >
                  <Zap
                    className="h-4 w-4"
                    style={{ color: cd > 0 && !active ? '#94a3b8' : sk.colorHex }}
                  />
                  <span className="font-mono-nums">
                    {active
                      ? `${hud.activeSkillRemainSec ?? 0}s`
                      : cd > 0
                      ? `${cd}s`
                      : sk.skillShort}
                  </span>
                  <span className="text-[10px] text-zinc-400">[X]</span>
                </button>
              );
            })()}

            {hud.mode === 'br' && hud.matchStatus === 'playing' && (
              <button
                type="button"
                onClick={() => engineRef.current?.toggleBrShop()}
                className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/25"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span className="font-mono-nums">
                  {isInfinite ? '$∞' : `$${(hud.brCoins ?? 0).toLocaleString()}`}
                </span>
                <span className="text-[10px] text-amber-200/80">[B]</span>
              </button>
            )}
          </div>

          <div className="flex min-w-[190px] flex-1 flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-sky-400 transition-all duration-150"
                  style={{ width: `${Math.round((hud.armor / hud.maxArmor) * 100)}%` }}
                />
              </div>
              <span className="w-12 text-right font-mono-nums text-[11px] text-sky-300">
                Giáp {hud.armor}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.hp < 60 ? 'bg-red-500' : 'bg-zinc-100'
                  }`}
                  style={{ width: `${Math.round((hud.hp / hud.maxHp) * 100)}%` }}
                />
              </div>
              <span className="w-12 text-right font-mono-nums text-xs font-bold text-white">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {([0, 1] as const).map((slotIdx) => {
              const slot = hud.slots[slotIdx];
              const isSelected = hud.activeSlot === slotIdx;
              const def = slot ? WEAPONS[slot.weaponId] : null;
              const skinId = slot ? inventory.equippedWeaponSkins[slot.weaponId] ?? 'default' : 'default';
              return (
                <button
                  key={slotIdx}
                  type="button"
                  onClick={() => engineRef.current?.switchWeapon(slotIdx)}
                  className={`flex min-w-[122px] items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-left transition-colors ${
                    isSelected
                      ? 'border-amber-500 bg-amber-500/15 text-white'
                      : 'border-white/10 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-1.5 font-display text-xs font-bold">
                      <span>{def ? def.name : 'Trống'}</span>
                      {slot && skinId !== 'default' && (
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: WEAPON_SKINS[skinId].previewHex }}
                        />
                      )}
                    </div>
                    <div className="font-mono-nums flex items-center gap-1.5 text-[11px] text-zinc-300">
                      <span>
                        {slot ? (isInfinite ? '∞ / ∞' : `${slot.mag} / ${slot.reserve}`) : '--'}
                      </span>
                      {slot && isInfinite && (
                        <span className="rounded bg-purple-600/30 px-1 py-0.2 text-[9px] font-bold text-purple-200">
                          HẮC ĐẾ
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold text-zinc-500">[{slotIdx + 1}]</span>
                </button>
              );
            })}
          </div>
        </div>

        {hud.equippedPassives && hud.matchStatus === 'playing' && (
          <div className="hidden sm:flex items-center justify-center gap-2 text-[10px] text-zinc-300">
            {hud.equippedPassives.map((pId) => {
              const p = PASSIVE_CHARACTERS[pId];
              return (
                <span
                  key={pId}
                  className="flex items-center gap-1 rounded border border-white/10 bg-zinc-950/75 px-2 py-0.5 font-semibold"
                  title={p.description}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: p.colorHex }}
                  />
                  <span>{p.statLabel}</span>
                </span>
              );
            })}
          </div>
        )}

        {!settings.touchControls && (
          <div className="hidden sm:flex items-center justify-center gap-3 text-[11px] text-zinc-400">
            <span>
              {activeWeaponDef.name} ({activeWeaponSkin.name})
            </span>
            <span>·</span>
            <span>R thay đạn</span>
            <span>·</span>
            <span>X kỹ năng</span>
            <span>·</span>
            <span>C ngồi</span>
            <span>·</span>
            <span>Shift chạy nhanh</span>
            <span>·</span>
            <span>Chuột phải / Q ngắm {activeSlot?.weaponId === 'awm' ? '4x' : ''}</span>
          </div>
        )}
      </div>

      {/* Free Fire–Style Ergonomic On-Screen Controls */}
      {settings.touchControls && hud.matchStatus === 'playing' && !paused && (
        <>
          {/* Left Side: Auto-Sprint Lock + Secondary Fire + Virtual Analog Joystick */}
          <div className="pointer-events-auto absolute bottom-52 left-7 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => engineRef.current?.toggleAutoSprint()}
              className={`flex h-11 w-11 flex-col items-center justify-center rounded-full border text-[9px] font-bold backdrop-blur-sm transition-all ${
                hud.autoSprintOn
                  ? 'border-amber-400 bg-amber-500/80 text-zinc-950 shadow-lg shadow-amber-500/30'
                  : 'border-white/25 bg-zinc-950/65 text-zinc-200'
              }`}
            >
              <span>CHẠY</span>
            </button>
            {showLeftFireBtn && (
              <button
                type="button"
                onPointerDown={() => engineRef.current?.setTouchFire(true)}
                onPointerUp={() => engineRef.current?.setTouchFire(false)}
                onPointerLeave={() => engineRef.current?.setTouchFire(false)}
                onPointerCancel={() => engineRef.current?.setTouchFire(false)}
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/35 bg-zinc-950/65 font-display text-[10px] font-black text-white shadow-lg backdrop-blur-sm active:scale-95 active:border-amber-400 active:bg-red-600/80"
              >
                BẮN
              </button>
            )}
            {settings.quickWeaponSwitch !== false && (
              <button
                type="button"
                onClick={() => engineRef.current?.quickSwitchWeapon()}
                aria-label="Đổi súng nhanh"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-sky-400/50 bg-zinc-950/75 text-xs font-black text-sky-300 backdrop-blur-sm active:scale-95"
              >
                ⇄
              </button>
            )}
          </div>

          <div
            className="pointer-events-auto absolute bottom-20 left-6 flex h-32 w-32 items-center justify-center rounded-full border-2 border-white/25 bg-zinc-950/55 backdrop-blur-sm touch-none"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const rect = e.currentTarget.getBoundingClientRect();
              joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
            }}
            onPointerMove={(e) => {
              if (!joyOrigin.current) return;
              const dx = e.clientX - joyOrigin.current.x;
              const dy = e.clientY - joyOrigin.current.y;
              const maxR = 44;
              const dist = Math.hypot(dx, dy);
              const clamped = dist > maxR ? maxR / dist : 1;
              const ox = dx * clamped;
              const oy = dy * clamped;
              setJoyOffset({ x: ox, y: oy });
              engineRef.current?.setTouchMove(ox / maxR, oy / maxR);
            }}
            onPointerUp={() => {
              joyOrigin.current = null;
              setJoyOffset({ x: 0, y: 0 });
              engineRef.current?.setTouchMove(0, 0);
            }}
            onPointerCancel={() => {
              joyOrigin.current = null;
              setJoyOffset({ x: 0, y: 0 });
              engineRef.current?.setTouchMove(0, 0);
            }}
          >
            <div className="pointer-events-none h-14 w-14 rounded-full border border-white/15 bg-white/5" />
            <div
              className="absolute h-12 w-12 rounded-full border-2 border-amber-300 bg-amber-500/85 shadow-lg"
              style={{ transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)` }}
            />
          </div>

          {/* Right Look-Drag Surface (smooth camera swipe anywhere on right half) */}
          <div
            className="pointer-events-auto absolute right-0 top-20 bottom-20 w-1/2 touch-none"
            onTouchStart={(e) => {
              const t = e.changedTouches[0];
              lookTouch.current = { id: t.identifier, x: t.clientX, y: t.clientY };
            }}
            onTouchMove={(e) => {
              if (!lookTouch.current) return;
              for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                if (t.identifier === lookTouch.current.id) {
                  engineRef.current?.addTouchLook(
                    t.clientX - lookTouch.current.x,
                    t.clientY - lookTouch.current.y
                  );
                  lookTouch.current.x = t.clientX;
                  lookTouch.current.y = t.clientY;
                }
              }
            }}
            onTouchEnd={() => {
              lookTouch.current = null;
            }}
          />

          {/* Right Side Free Fire Classic Thumb Arc */}
          <div className="pointer-events-auto absolute bottom-20 right-5 h-56 w-60">
            {/* Giant Concentric Fire Button */}
            <button
              type="button"
              onPointerDown={() => engineRef.current?.setTouchFire(true)}
              onPointerUp={() => engineRef.current?.setTouchFire(false)}
              onPointerLeave={() => engineRef.current?.setTouchFire(false)}
              onPointerCancel={() => engineRef.current?.setTouchFire(false)}
              className="absolute bottom-11 right-11 flex h-24 w-24 items-center justify-center rounded-full border-[3px] border-amber-300/90 bg-red-600/80 font-display text-sm font-black tracking-wider text-white shadow-[0_0_24px_rgba(239,68,68,0.45)] backdrop-blur-sm active:scale-95 active:bg-red-500"
            >
              <span className="flex h-18 w-18 items-center justify-center rounded-full border border-white/40">
                BẮN
              </span>
            </button>

            {/* Scope / ADS (Top-Right of Fire) */}
            <button
              type="button"
              onClick={() => engineRef.current?.toggleAds()}
              className={`absolute right-1 top-2 flex h-13 w-13 items-center justify-center rounded-full border-2 backdrop-blur-sm transition-all active:scale-95 ${
                hud.isAds
                  ? 'border-amber-300 bg-amber-500 text-zinc-950 shadow-lg shadow-amber-500/35'
                  : 'border-white/30 bg-zinc-950/65 text-white'
              }`}
            >
              <Crosshair className="h-5 w-5" />
            </button>

            {/* Jump (Right of Fire) */}
            <button
              type="button"
              onClick={() => engineRef.current?.triggerJump()}
              className="absolute bottom-20 right-0 flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/30 bg-zinc-950/65 text-[10px] font-bold text-white backdrop-blur-sm active:scale-95"
            >
              NHẢY
            </button>

            {/* Crouch (Bottom-Right of Fire) */}
            <button
              type="button"
              onClick={() => engineRef.current?.toggleCrouch()}
              className="absolute bottom-2 right-12 flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/30 bg-zinc-950/65 text-[10px] font-bold text-white backdrop-blur-sm active:scale-95"
            >
              NGỒI
            </button>

            {/* Active Skill [X] (Top-Left of Fire) */}
            {hud.activeSkillId && (() => {
              const sk = ACTIVE_CHARACTERS[hud.activeSkillId];
              const cd = hud.activeSkillCdSec ?? 0;
              const active = Boolean(hud.activeSkillActive);
              return (
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerActiveSkill()}
                  disabled={!active && cd > 0}
                  className={`absolute left-11 top-2 flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 text-[9px] font-bold backdrop-blur-sm transition-all active:scale-95 ${
                    active
                      ? 'border-amber-300 bg-amber-500/40 text-amber-100 shadow-lg shadow-amber-500/30'
                      : cd > 0
                      ? 'border-white/15 bg-zinc-950/75 text-zinc-400'
                      : 'border-white/35 bg-zinc-950/70 text-white'
                  }`}
                >
                  <Zap
                    className="h-4 w-4"
                    style={{ color: cd > 0 && !active ? '#94a3b8' : sk.colorHex }}
                  />
                  <span className="font-mono-nums leading-none">
                    {active ? `${hud.activeSkillRemainSec ?? 0}s` : cd > 0 ? `${cd}` : 'X'}
                  </span>
                </button>
              );
            })()}

            {/* Reload (Left of Fire) */}
            <button
              type="button"
              onClick={() => engineRef.current?.startReload()}
              className="absolute bottom-20 left-2 flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-400/50 bg-zinc-950/70 text-[10px] font-bold text-amber-300 backdrop-blur-sm active:scale-95"
            >
              ĐẠN
            </button>

            {/* Gloo Wall (Bottom-Left) */}
            <button
              type="button"
              onClick={() => engineRef.current?.deployPlayerGloo()}
              className="absolute bottom-2 left-2 flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 border-sky-400/70 bg-sky-950/75 text-[10px] font-bold text-sky-200 backdrop-blur-sm active:scale-95"
            >
              <Shield className="h-4 w-4 text-sky-300" />
              <span className="font-mono-nums leading-none">{isInfinite ? '∞' : hud.glooWalls}</span>
            </button>

            {/* Medkit (Bottom Center-Left) */}
            <button
              type="button"
              onClick={() => engineRef.current?.startHeal()}
              className="absolute bottom-2 left-16 flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 border-emerald-400/70 bg-emerald-950/75 text-[10px] font-bold text-emerald-200 backdrop-blur-sm active:scale-95"
            >
              <HeartPulse className="h-4 w-4 text-emerald-300" />
              <span className="font-mono-nums leading-none">{isInfinite ? '∞' : hud.medkits}</span>
            </button>

            {/* Emote Dance (Bottom Center) */}
            <button
              type="button"
              onClick={() => engineRef.current?.triggerEmote()}
              aria-label="Nhảy ăn mừng"
              className="absolute bottom-2 left-32 flex h-10 w-10 items-center justify-center rounded-full border-2 border-sky-400/60 bg-zinc-950/70 text-sky-300 backdrop-blur-sm active:scale-95"
            >
              <Music className="h-4 w-4" />
            </button>
          </div>
        </>
      )}

      {/* Pause Modal with Free Fire Sensitivity Panel & Quick Settings */}
      {paused && hud.matchStatus === 'playing' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/85 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/10 bg-zinc-900 p-5 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-white">Cài đặt & Tạm dừng</h2>
            <p className="mt-1 text-xs text-zinc-400">Chỉnh độ nhạy kiểu Free Fire, đồ họa & nút bấm.</p>

            <div className="mt-4 space-y-3.5 text-xs">
              <SensitivityPanel
                settings={settings}
                onUpdateSettings={onUpdateSettings}
                compact
              />

              <div>
                <div className="mb-1.5 text-zinc-300">Cấu hình đồ họa 3D</div>
                <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-zinc-950 p-1">
                  {(
                    [
                      { id: 'fps_max', label: 'Max FPS' },
                      { id: 'high', label: 'Cao' },
                      { id: 'ultra', label: 'Ultra 3D' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyQuickGraphics(p.id)}
                      className={`rounded-md py-1.5 font-bold ${
                        settings.graphics.preset === p.id
                          ? 'bg-emerald-500 text-zinc-950'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-sky-400/30 bg-zinc-950/80 p-3">
                <div className="mb-1.5 text-[11px] font-bold text-sky-300">
                  Súng ngắm AWM (Khi bấm Bắn)
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'normal', label: 'Không tự ngắm' },
                      { id: 'hold_to_scope', label: 'Giữ ngắm FF' },
                      { id: 'auto_scope', label: 'Tự mở 8x' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          sniperFireMode: opt.id,
                          sniperAutoScope: opt.id !== 'normal',
                        })
                      }
                      className={`rounded-md py-1.5 text-[10px] font-bold transition-colors ${
                        sniperFireMode === opt.id
                          ? 'bg-sky-500 text-zinc-950'
                          : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      sniperAutoAim: !(settings.sniperAutoAim !== false),
                    })
                  }
                  className={`rounded-lg px-2.5 py-2 font-semibold ${
                    settings.sniperAutoAim !== false
                      ? 'bg-amber-500 text-zinc-950'
                      : 'bg-zinc-800 text-zinc-300'
                  }`}
                >
                  Tự ngắm AWM: {settings.sniperAutoAim !== false ? 'Bật' : 'Tắt'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ ...settings, aimAssist: !settings.aimAssist })
                  }
                  className={`rounded-lg px-2.5 py-2 font-semibold ${
                    settings.aimAssist ? 'bg-emerald-500 text-zinc-950' : 'bg-zinc-800 text-zinc-300'
                  }`}
                >
                  Hỗ trợ ngắm: {settings.aimAssist ? 'Bật' : 'Tắt'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ ...settings, autoSprint: !settings.autoSprint })
                  }
                  className={`rounded-lg px-2.5 py-2 font-semibold ${
                    settings.autoSprint ? 'bg-emerald-500 text-zinc-950' : 'bg-zinc-800 text-zinc-300'
                  }`}
                >
                  Tự chạy nhanh: {settings.autoSprint ? 'Bật' : 'Tắt'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ ...settings, touchControls: !settings.touchControls })
                  }
                  className={`rounded-lg px-2.5 py-2 font-semibold ${
                    settings.touchControls
                      ? 'bg-amber-500 text-zinc-950'
                      : 'border border-white/15 bg-zinc-800 text-white'
                  }`}
                >
                  Nút Free Fire: {settings.touchControls ? 'Bật' : 'Tắt'}
                </button>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setFullSettingsOpen(true)}
                className="w-full rounded-xl border border-amber-400/50 bg-amber-500/15 py-2.5 text-xs font-bold text-amber-300 hover:bg-amber-500/25"
              >
                Mở toàn bộ Cài đặt Free Fire (8 mục)
              </button>
              <button
                type="button"
                onClick={onTogglePause}
                className="w-full rounded-xl bg-amber-500 py-3 font-display text-sm font-bold text-zinc-950 hover:bg-amber-400"
              >
                Tiếp tục chiến đấu
              </button>
              <button
                type="button"
                onClick={onPlayAgain}
                className="w-full rounded-xl border border-white/15 bg-zinc-800 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-700"
              >
                Chơi ván mới
              </button>
              <button
                type="button"
                onClick={onExitToLobby}
                className="w-full rounded-xl py-2.5 text-xs font-semibold text-zinc-400 hover:text-white"
              >
                Thoát về sảnh chính
              </button>
            </div>
          </div>
        </div>
      )}

      {paused && fullSettingsOpen && (
        <SettingsModal
          open={fullSettingsOpen}
          initialTab="sensitivity"
          settings={settings}
          onUpdateSettings={onUpdateSettings}
          onApplyPreset={applyQuickGraphics}
          onClose={() => setFullSettingsOpen(false)}
        />
      )}

      {/* Match End Summary */}
      {hud.matchStatus !== 'playing' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/88 p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-zinc-900 p-7 text-center shadow-2xl">
            {hud.matchStatus === 'booyah' ? (
              <>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
                  <Trophy className="h-8 w-8" />
                </div>
                <h2 className="font-display mt-4 text-4xl font-bold tracking-wider text-amber-400">
                  {hud.mode === 'cs' || hud.mode === 'lw' ? 'CHIẾN THẮNG!' : 'BOOYAH!'}
                </h2>
                <p className="mt-1 text-sm text-zinc-300">
                  {hud.mode === 'lw'
                    ? `Lang Chiến 1v1 · BẠN ${hud.lwMyScore ?? 0} — ${hud.lwEnemyScore ?? 0} ĐỐI THỦ`
                    : hud.mode === 'cs'
                    ? `Tử Chiến 4v4 · Xanh ${hud.csBlueScore} — ${hud.csRedScore} Đỏ`
                    : `Hạng #1/${hud.totalSurvivors} · Bạn là người sống sót cuối cùng!`}
                </p>
              </>
            ) : (
              <>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/15 text-red-400">
                  <Skull className="h-8 w-8" />
                </div>
                <h2 className="font-display mt-4 text-3xl font-bold text-white">
                  {hud.mode === 'lw'
                    ? 'THẤT BẠI LANG CHIẾN'
                    : hud.mode === 'cs'
                    ? 'THẤT BẠI TỬ CHIẾN'
                    : `BỊ HẠ GỤC · TOP #${hud.placement}`}
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  {hud.mode === 'lw'
                    ? `Tỷ số: BẠN ${hud.lwMyScore ?? 0} — ${hud.lwEnemyScore ?? 0} ĐỐI THỦ`
                    : hud.mode === 'cs'
                    ? `Tỷ số: Xanh ${hud.csBlueScore} — ${hud.csRedScore} Đỏ`
                    : (
                      <>
                        Bị loại bởi{' '}
                        <span className="font-semibold text-red-400">
                          {hud.eliminatedBy ?? 'Đối thủ'}
                        </span>
                      </>
                    )}
                </p>
              </>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs font-bold">
              <span className="flex items-center gap-1.5 text-amber-300">
                <Coins className="h-4 w-4 text-amber-400" />
                <span>+{goldEarned} Vàng</span>
              </span>
              {typeof hud.rankPointsDelta === 'number' && (
                <span
                  className={hud.rankPointsDelta >= 0 ? 'text-emerald-400' : 'text-red-400'}
                >
                  {hud.rankPointsDelta >= 0 ? `+${hud.rankPointsDelta}` : hud.rankPointsDelta} Điểm Xếp Hạng (RP)
                </span>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-zinc-950/80 p-4 text-left sm:grid-cols-4">
              <div>
                <div className="text-[11px] text-zinc-400">Hạ gục</div>
                <div className="font-display font-mono-nums text-xl font-bold text-white">
                  {hud.kills}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">Headshot</div>
                <div className="font-display font-mono-nums text-xl font-bold text-red-400">
                  {hud.headshots}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">Sát thương</div>
                <div className="font-display font-mono-nums text-xl font-bold text-amber-400">
                  {hud.damageDealt}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">Thời gian</div>
                <div className="font-display font-mono-nums text-xl font-bold text-zinc-200">
                  {formatSec(hud.survivalTimeSec)}
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={onPlayAgain}
                className="font-display flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 py-3.5 text-sm font-bold text-zinc-950 hover:bg-amber-400"
              >
                <RotateCcw className="h-4 w-4" />
                <span>CHƠI LẠI</span>
              </button>
              <button
                type="button"
                onClick={onExitToLobby}
                className="flex-1 rounded-xl border border-white/15 bg-zinc-800 py-3.5 text-sm font-semibold text-white hover:bg-zinc-700"
              >
                Về sảnh chính
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
