import { Check, Crown, Lock, Play, Shield, Sparkles, Zap } from 'lucide-react';
import { useState } from 'react';
import {
  ACTIVE_CHARACTER_LIST,
  ACTIVE_CHARACTERS,
  ADMIN_COMBO_LOADOUT,
  PASSIVE_CHARACTER_LIST,
  PASSIVE_CHARACTERS,
  normalizeTacticalLoadout,
  type ActiveCharacterId,
  type PassiveCharacterId,
  type TacticalLoadout,
} from '../game/characters';

interface TacticsPanelProps {
  loadout?: TacticalLoadout;
  isAdmin?: boolean;
  onChangeLoadout: (next: TacticalLoadout) => void;
  onStartMatch: () => void;
}

export function TacticsPanel({
  loadout,
  isAdmin = false,
  onChangeLoadout,
  onStartMatch,
}: TacticsPanelProps) {
  const current = normalizeTacticalLoadout(loadout, isAdmin);
  const [selectedSlot, setSelectedSlot] = useState<'active' | 0 | 1 | 2>('active');
  const activeHero = ACTIVE_CHARACTERS[current.active];

  const isAdminComboEquipped =
    current.active === ADMIN_COMBO_LOADOUT.active &&
    ADMIN_COMBO_LOADOUT.passives.every((p) => current.passives.includes(p));

  const equipAdminCombo = () => {
    if (!isAdmin) return;
    onChangeLoadout({
      active: ADMIN_COMBO_LOADOUT.active,
      passives: [...ADMIN_COMBO_LOADOUT.passives] as [
        PassiveCharacterId,
        PassiveCharacterId,
        PassiveCharacterId,
      ],
    });
  };

  const equipActive = (id: ActiveCharacterId) => {
    if (ACTIVE_CHARACTERS[id].adminOnly && !isAdmin) return;
    onChangeLoadout({ ...current, active: id });
  };

  const equipPassive = (id: PassiveCharacterId) => {
    if (PASSIVE_CHARACTERS[id].adminOnly && !isAdmin) return;
    const slotIdx: 0 | 1 | 2 = selectedSlot === 'active' ? 0 : selectedSlot;
    const nextPassives: [PassiveCharacterId, PassiveCharacterId, PassiveCharacterId] = [
      ...current.passives,
    ] as [PassiveCharacterId, PassiveCharacterId, PassiveCharacterId];
    const existingIdx = nextPassives.indexOf(id);
    if (existingIdx !== -1 && existingIdx !== slotIdx) {
      // Swap so all 3 passive slots remain distinct
      const prev = nextPassives[slotIdx];
      nextPassives[existingIdx] = prev;
    }
    nextPassives[slotIdx] = id;
    onChangeLoadout({ ...current, passives: nextPassives });
  };

  return (
    <div className="flex h-full flex-col gap-4 rounded-2xl border border-white/10 bg-zinc-900/92 p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            Khu Chiến Thuật · Trang Bị Nhân Vật
          </h2>
          <p className="text-xs text-zinc-400">
            Mỗi bộ gồm <strong className="text-amber-300">1 Nhân Vật Chính</strong> (kỹ năng chủ động ấn{' '}
            <strong className="text-white">[X]</strong>) và{' '}
            <strong className="text-sky-300">3 Nhân Vật Phụ</strong> (tự động hỗ trợ, không cần bấm).
          </p>
        </div>
        <button
          type="button"
          onClick={onStartMatch}
          className="font-display flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-zinc-950 hover:bg-amber-400 whitespace-nowrap"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          <span>VÀO TRẬN VỚI BỘ NÀY</span>
        </button>
      </div>

      {/* Admin Exclusive Combo Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
          isAdmin
            ? 'border-purple-400/60 bg-gradient-to-r from-purple-950/90 via-fuchsia-950/70 to-zinc-950/90 shadow-lg shadow-purple-900/20'
            : 'border-white/10 bg-zinc-950/70 opacity-85'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
              isAdmin
                ? 'border-purple-300/60 bg-purple-600/30 text-purple-200'
                : 'border-white/10 bg-zinc-800 text-zinc-500'
            }`}
          >
            {isAdmin ? <Crown className="h-5 w-5" /> : <Lock className="h-4 w-4" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-sm font-black tracking-wide text-white">
                COMBO ADMIN · KẺ HỦY DIỆT TRÒ CHƠI
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                  isAdmin
                    ? 'bg-purple-500/30 text-purple-200'
                    : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {isAdmin ? 'Độc quyền Admin' : 'Chỉ Admin'}
              </span>
            </div>
            <p className="text-[11px] text-zinc-300">
              <strong className="text-purple-300">Kẻ Hủy Diệt [X]</strong> (diệt sạch kẻ địch) ·{' '}
              <strong className="text-cyan-300">∞ Keo</strong> ·{' '}
              <strong className="text-yellow-300">Bất Tử 100%</strong> ·{' '}
              <strong className="text-fuchsia-300">100% Auto Headshot</strong>
            </p>
          </div>
        </div>
        {isAdmin ? (
          <button
            type="button"
            onClick={equipAdminCombo}
            className={`font-display flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
              isAdminComboEquipped
                ? 'border border-purple-300/50 bg-purple-500/30 text-purple-100'
                : 'bg-purple-500 text-white hover:bg-purple-400'
            }`}
          >
            {isAdminComboEquipped ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>ĐANG TRANG BỊ</span>
              </>
            ) : (
              <>
                <Crown className="h-3.5 w-3.5" />
                <span>TRANG BỊ COMBO ADMIN</span>
              </>
            )}
          </button>
        ) : (
          <span className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-[11px] font-semibold text-zinc-400">
            <Lock className="h-3.5 w-3.5" />
            <span>Đã khóa</span>
          </span>
        )}
      </div>

      {/* Equipped Loadout Bar: 1 Active + 3 Passives */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        {/* Active Character Slot */}
        <button
          type="button"
          onClick={() => setSelectedSlot('active')}
          className={`sm:col-span-5 flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
            selectedSlot === 'active'
              ? 'border-amber-400 bg-amber-500/15 shadow-lg shadow-amber-500/10'
              : 'border-white/15 bg-zinc-950/90 hover:border-amber-400/60'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
              <Zap className="h-3 w-3" /> Nhân vật chính · [X]
            </span>
            <span className="font-mono-nums text-[10px] font-semibold text-zinc-400">
              Hồi {activeHero.cooldownSec}s
            </span>
          </div>
          <div className="mt-2.5 flex items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/25 font-display text-sm font-black text-zinc-950"
              style={{ backgroundColor: activeHero.colorHex }}
            >
              <Zap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold text-white">
                {activeHero.name}
              </div>
              <div className="truncate text-[11px] font-semibold" style={{ color: activeHero.colorHex }}>
                {activeHero.skillName}
              </div>
            </div>
          </div>
          <p className="mt-2 text-[11px] leading-snug text-zinc-300">{activeHero.description}</p>
        </button>

        {/* 3 Passive Slots */}
        <div className="sm:col-span-7 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {([0, 1, 2] as const).map((slotIdx) => {
            const pId = current.passives[slotIdx];
            const pDef = PASSIVE_CHARACTERS[pId];
            const isSel = selectedSlot === slotIdx;
            return (
              <button
                key={slotIdx}
                type="button"
                onClick={() => setSelectedSlot(slotIdx)}
                className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-all ${
                  isSel
                    ? 'border-sky-400 bg-sky-500/15 shadow-lg shadow-sky-500/10'
                    : 'border-white/10 bg-zinc-950/90 hover:border-sky-400/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-bold uppercase text-sky-300">
                    Phụ #{slotIdx + 1}
                  </span>
                  <Shield className="h-3 w-3 text-zinc-500" />
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-white/25"
                    style={{ backgroundColor: pDef.colorHex }}
                  />
                  <span className="truncate font-display text-xs font-bold text-white">
                    {pDef.name}
                  </span>
                </div>
                <div
                  className="mt-1 text-[11px] font-bold"
                  style={{ color: pDef.colorHex }}
                >
                  {pDef.statLabel}
                </div>
                <div className="mt-1 text-[10px] text-zinc-500">Tự động (không bấm)</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Roster Selector */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 max-h-[440px] overflow-y-auto pr-1">
        {/* Active Characters List */}
        <div className="lg:col-span-6 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Nhân Vật Chính — Kỹ năng chủ động ấn [X] ({ACTIVE_CHARACTER_LIST.length})</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ACTIVE_CHARACTER_LIST.map((id) => {
              const def = ACTIVE_CHARACTERS[id];
              const equipped = current.active === id;
              const locked = Boolean(def.adminOnly && !isAdmin);
              return (
                <button
                  key={id}
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    if (locked) return;
                    setSelectedSlot('active');
                    equipActive(id);
                  }}
                  className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-colors ${
                    locked
                      ? 'cursor-not-allowed border-purple-500/20 bg-zinc-950/50 opacity-60'
                      : equipped
                      ? def.adminOnly
                        ? 'border-purple-400 bg-purple-500/18'
                        : 'border-amber-400 bg-amber-500/12'
                      : def.adminOnly
                      ? 'border-purple-500/45 bg-purple-950/25 hover:border-purple-400'
                      : 'border-white/10 bg-zinc-950/75 hover:border-amber-400/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/25"
                        style={{ backgroundColor: def.colorHex }}
                      />
                      <span className="truncate font-display text-xs font-bold text-white">
                        {def.name}
                      </span>
                    </div>
                    {locked ? (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-purple-400" />
                    ) : equipped ? (
                      <Check
                        className={`h-4 w-4 shrink-0 ${
                          def.adminOnly ? 'text-purple-300' : 'text-amber-400'
                        }`}
                      />
                    ) : def.adminOnly ? (
                      <Crown className="h-3.5 w-3.5 shrink-0 text-purple-300" />
                    ) : null}
                  </div>
                  <div
                    className="mt-1 flex items-center gap-1.5 text-[11px] font-bold"
                    style={{ color: def.colorHex }}
                  >
                    <span>{def.skillName}</span>
                    {def.adminOnly && (
                      <span className="rounded bg-purple-500/25 px-1 py-0.5 text-[9px] uppercase text-purple-200">
                        Admin
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[10px] leading-snug text-zinc-400">{def.description}</p>
                  <div className="mt-2 flex items-center justify-between text-[10px] font-mono-nums text-zinc-500">
                    <span>Hiệu lực {def.durationSec}s</span>
                    <span>Hồi {def.cooldownSec}s</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Passive Characters List */}
        <div className="lg:col-span-6 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-sky-300">
            <span className="flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5" />
              <span>Nhân Vật Phụ — Chỉ số tự động ({PASSIVE_CHARACTER_LIST.length})</span>
            </span>
            <span className="text-[10px] font-normal text-zinc-400">
              {selectedSlot === 'active'
                ? 'Đang lắp vào: Phụ #1'
                : `Đang lắp vào: Phụ #${selectedSlot + 1}`}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {PASSIVE_CHARACTER_LIST.map((id) => {
              const def = PASSIVE_CHARACTERS[id];
              const slotPos = current.passives.indexOf(id);
              const equipped = slotPos !== -1;
              const locked = Boolean(def.adminOnly && !isAdmin);
              return (
                <button
                  key={id}
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    if (locked) return;
                    equipPassive(id);
                  }}
                  className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-colors ${
                    locked
                      ? 'cursor-not-allowed border-purple-500/20 bg-zinc-950/50 opacity-60'
                      : equipped
                      ? def.adminOnly
                        ? 'border-purple-400 bg-purple-500/18'
                        : 'border-sky-400 bg-sky-500/12'
                      : def.adminOnly
                      ? 'border-purple-500/45 bg-purple-950/25 hover:border-purple-400'
                      : 'border-white/10 bg-zinc-950/75 hover:border-sky-400/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full border border-white/25"
                        style={{ backgroundColor: def.colorHex }}
                      />
                      <span className="truncate font-display text-xs font-bold text-white">
                        {def.name}
                      </span>
                    </div>
                    {locked ? (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-purple-400" />
                    ) : equipped ? (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                          def.adminOnly
                            ? 'bg-purple-500/30 text-purple-200'
                            : 'bg-sky-500/25 text-sky-300'
                        }`}
                      >
                        #{slotPos + 1}
                      </span>
                    ) : def.adminOnly ? (
                      <Crown className="h-3.5 w-3.5 shrink-0 text-purple-300" />
                    ) : null}
                  </div>
                  <div
                    className="mt-1 flex items-center gap-1.5 text-[11px] font-bold"
                    style={{ color: def.colorHex }}
                  >
                    <span>{def.statLabel}</span>
                    {def.adminOnly && (
                      <span className="rounded bg-purple-500/25 px-1 py-0.5 text-[9px] uppercase text-purple-200">
                        Admin
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[10px] leading-snug text-zinc-400">{def.description}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
