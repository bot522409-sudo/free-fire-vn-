/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminModal } from './components/AdminModal';
import { AuthModal } from './components/AuthModal';
import { BattleHUD } from './components/BattleHUD';
import { BootIntroSplash } from './components/BootIntroSplash';
import { LobbyScreen } from './components/LobbyScreen';
import { TopUpModal } from './components/TopUpModal';
import { SoundEngine } from './game/audio';
import { BattleRoyaleEngine } from './game/engine';
import {
  AuthUser,
  CareerStats,
  DEFAULT_CAREER_STATS,
  DEFAULT_FF_SENSITIVITY,
  DEFAULT_GRAPHICS,
  DEFAULT_INVENTORY,
  DEFAULT_SETTINGS,
  DEFAULT_TACTICAL_LOADOUT,
  FloatingDamage,
  GameMode,
  GameSettings,
  HudSnapshot,
  PlayerInventory,
} from './game/types';
import { signOutFirebase } from './lib/firebase';

const STORAGE_STATS_KEY = 'firezone_career_stats_v1';
const STORAGE_SETTINGS_KEY = 'firezone_settings_v2';
const STORAGE_SETTINGS_USER_PREFIX = 'firezone_settings_user_';
const STORAGE_GUEST_NAME_KEY = 'firezone_guest_name_v1';
const STORAGE_ADMIN_NORMAL_KEY = 'firezone_admin_normal_mode_v1';

// Guest / Trial mode ALWAYS starts with 0 diamonds and 0 gold and default skins only
const GUEST_TRIAL_INVENTORY: PlayerInventory = {
  ...DEFAULT_INVENTORY,
  diamonds: 0,
  gold: 0,
  firstTopUpClaimed: false,
  unlockedWeaponSkins: { ...DEFAULT_INVENTORY.unlockedWeaponSkins },
  equippedWeaponSkins: { ...DEFAULT_INVENTORY.equippedWeaponSkins },
  unlockedCharacters: ['street_panda', 'storm_trooper', 'urban_runner', 'desert_rebel'],
  equippedCharacter: 'street_panda',
  unlockedGlooSkins: ['ice_blue'],
  equippedGloo: 'ice_blue',
  transactions: [],
};

function loadStats(): CareerStats {
  try {
    const raw = localStorage.getItem(STORAGE_STATS_KEY);
    if (!raw) return DEFAULT_CAREER_STATS;
    return { ...DEFAULT_CAREER_STATS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_CAREER_STATS;
  }
}

function mergeSettings(raw: Partial<GameSettings> | null | undefined, base: GameSettings = DEFAULT_SETTINGS): GameSettings {
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    graphics: { ...base.graphics, ...DEFAULT_GRAPHICS, ...(raw.graphics ?? {}) },
    ffSensitivity: { ...DEFAULT_FF_SENSITIVITY, ...(base.ffSensitivity ?? {}), ...(raw.ffSensitivity ?? {}) },
    tactical: {
      active: raw.tactical?.active ?? base.tactical?.active ?? DEFAULT_TACTICAL_LOADOUT.active,
      passives: raw.tactical?.passives ?? base.tactical?.passives ?? DEFAULT_TACTICAL_LOADOUT.passives,
    },
  };
}

function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) {
      const isTouch =
        typeof window !== 'undefined' &&
        ('ontouchstart' in window || navigator.maxTouchPoints > 0) &&
        window.innerWidth < 1024;
      return { ...DEFAULT_SETTINGS, touchControls: isTouch };
    }
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return mergeSettings(parsed, DEFAULT_SETTINGS);
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadGuestName(): string {
  try {
    return localStorage.getItem(STORAGE_GUEST_NAME_KEY)?.trim() || 'Chiến Binh';
  } catch {
    return 'Chiến Binh';
  }
}

function loadAdminNormalMode(): boolean {
  try {
    return localStorage.getItem(STORAGE_ADMIN_NORMAL_KEY) === '1';
  } catch {
    return false;
  }
}

export default function App() {
  const [screen, setScreen] = useState<'lobby' | 'playing'>('lobby');
  const [matchKey, setMatchKey] = useState(0);
  const [showIntro, setShowIntro] = useState(true);

  // Tokens held strictly in React memory (never persisted in localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const [guestStats, setGuestStats] = useState<CareerStats>(loadStats);
  const [guestInventory, setGuestInventory] = useState<PlayerInventory>(GUEST_TRIAL_INVENTORY);
  const [guestDisplayName, setGuestDisplayName] = useState<string>(loadGuestName);
  const [adminPlayAsNormal, setAdminPlayAsNormal] = useState<boolean>(loadAdminNormalMode);
  const [settings, setSettings] = useState<GameSettings>(loadSettings);

  const [showTopUp, setShowTopUp] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [authGateMode, setAuthGateMode] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [damages, setDamages] = useState<FloatingDamage[]>([]);
  const [contextLost, setContextLost] = useState(false);
  const [lastRankDelta, setLastRankDelta] = useState<number | undefined>(undefined);
  const [onlineCount, setOnlineCount] = useState<number>(0);
  const [lwHumans, setLwHumans] = useState<number>(0);
  const [roomCode, setRoomCode] = useState<string>('');
  const [roomNoBots, setRoomNoBots] = useState<boolean>(false);

  const activeStats = authUser ? authUser.stats : guestStats;
  const activeInventory = authUser ? authUser.inventory : guestInventory;

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BattleRoyaleEngine | null>(null);
  const lobbySoundRef = useRef<SoundEngine | null>(null);
  if (!lobbySoundRef.current) {
    lobbySoundRef.current = new SoundEngine();
  }
  lobbySoundRef.current.enabled = settings.soundEnabled;

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const inventoryRef = useRef(activeInventory);
  inventoryRef.current = activeInventory;
  const authTokenRef = useRef(authToken);
  authTokenRef.current = authToken;
  const authUserRef = useRef(authUser);
  authUserRef.current = authUser;
  const guestDisplayNameRef = useRef(guestDisplayName);
  guestDisplayNameRef.current = guestDisplayName;
  const adminPlayAsNormalRef = useRef(adminPlayAsNormal);
  adminPlayAsNormalRef.current = adminPlayAsNormal;
  const roomCodeRef = useRef(roomCode);
  roomCodeRef.current = roomCode;
  const roomNoBotsRef = useRef(roomNoBots);
  roomNoBotsRef.current = roomNoBots;
  const settingsSyncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (screen !== 'lobby') return;
    let active = true;
    const poll = async () => {
      try {
        const res = await fetch('/api/presence');
        if (!res.ok || !active) return;
        const data = await res.json();
        setOnlineCount(Number(data.onlineCount ?? 0));
        setLwHumans(Number(data.lwHumans ?? 0));
      } catch {
        // ignore
      }
    };
    poll();
    const t = window.setInterval(poll, 10000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [screen]);

  const pushSettingsToServer = useCallback((next: GameSettings, tokenOverride?: string | null) => {
    const token = tokenOverride ?? authTokenRef.current;
    if (!token) return;
    if (settingsSyncTimerRef.current) {
      window.clearTimeout(settingsSyncTimerRef.current);
    }
    settingsSyncTimerRef.current = window.setTimeout(() => {
      void fetch('/api/user/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ settings: next }),
      }).catch(() => {});
    }, 350);
  }, []);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    if (lobbySoundRef.current) {
      lobbySoundRef.current.enabled = next.soundEnabled;
    }
    try {
      const serialized = JSON.stringify(next);
      localStorage.setItem(STORAGE_SETTINGS_KEY, serialized);
      if (authUserRef.current?.id) {
        localStorage.setItem(`${STORAGE_SETTINGS_USER_PREFIX}${authUserRef.current.id}`, serialized);
      }
    } catch {
      // ignore storage quota errors
    }
    pushSettingsToServer(next);
    engineRef.current?.updateSettings(next);
  }, [pushSettingsToServer]);

  const handleUpdateDisplayName = useCallback(async (rawName: string): Promise<string | null> => {
    const trimmed = rawName.trim().replace(/\s+/g, ' ');
    if (trimmed.length < 2 || trimmed.length > 22) {
      return 'Tên nhân vật phải từ 2 đến 22 ký tự.';
    }
    if (!authTokenRef.current || !authUserRef.current) {
      setGuestDisplayName(trimmed);
      guestDisplayNameRef.current = trimmed;
      try {
        localStorage.setItem(STORAGE_GUEST_NAME_KEY, trimmed);
      } catch {
        // ignore
      }
      return null;
    }
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authTokenRef.current}`,
        },
        body: JSON.stringify({ displayName: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.user) {
        return data?.error || 'Không thể đổi tên nhân vật.';
      }
      setAuthUser(data.user);
      return null;
    } catch {
      return 'Lỗi kết nối máy chủ khi đổi tên.';
    }
  }, []);

  const handleToggleAdminNormalMode = useCallback(() => {
    setAdminPlayAsNormal((prev) => {
      const next = !prev;
      adminPlayAsNormalRef.current = next;
      try {
        localStorage.setItem(STORAGE_ADMIN_NORMAL_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleUpdateGuestInventory = useCallback((next: PlayerInventory) => {
    // Trial/guest mode can never hold diamonds, gold, or unlocked paid skins,
    // but can freely equip any of the 4 starter unlocked outfits & owned weapon skins.
    const nextChar = GUEST_TRIAL_INVENTORY.unlockedCharacters.includes(next.equippedCharacter)
      ? next.equippedCharacter
      : GUEST_TRIAL_INVENTORY.equippedCharacter;
    setGuestInventory({
      ...GUEST_TRIAL_INVENTORY,
      equippedWeaponSkins: next.equippedWeaponSkins,
      equippedCharacter: nextChar,
    });
  }, []);

  const handleSyncUser = useCallback((user: AuthUser) => {
    setAuthUser(user);
  }, []);

  const handleSyncSession = useCallback((nextToken: string, nextUser: AuthUser) => {
    setAuthToken(nextToken);
    setAuthUser(nextUser);
  }, []);

  const handleAuthSuccess = useCallback(
    (token: string, user: AuthUser, nextAdminToken?: string | null) => {
      setAuthToken(token);
      setAuthUser(user);
      setAdminToken(user.isAdmin ? (nextAdminToken ?? null) : null);
      setShowAuth(false);
      setAuthGateMode(false);

      // Restore remembered settings: prefer server account settings, fallback to per-user localStorage, else push current local settings up
      let restored: GameSettings | null = null;
      if (user.settings && typeof user.settings === 'object') {
        restored = mergeSettings(user.settings, settingsRef.current);
      } else {
        try {
          const userRaw = localStorage.getItem(`${STORAGE_SETTINGS_USER_PREFIX}${user.id}`);
          if (userRaw) {
            restored = mergeSettings(JSON.parse(userRaw) as Partial<GameSettings>, settingsRef.current);
          }
        } catch {
          // ignore
        }
      }

      if (restored) {
        setSettings(restored);
        settingsRef.current = restored;
        if (lobbySoundRef.current) {
          lobbySoundRef.current.enabled = restored.soundEnabled;
        }
        try {
          const serialized = JSON.stringify(restored);
          localStorage.setItem(STORAGE_SETTINGS_KEY, serialized);
          localStorage.setItem(`${STORAGE_SETTINGS_USER_PREFIX}${user.id}`, serialized);
        } catch {
          // ignore
        }
      } else {
        pushSettingsToServer(settingsRef.current, token);
      }
    },
    [pushSettingsToServer]
  );

  const handleLogout = useCallback(() => {
    setAuthToken(null);
    setAuthUser(null);
    setAdminToken(null);
    setShowAdmin(false);
    void signOutFirebase();
  }, []);

  const recordMatchResult = useCallback(
    async (res: {
      mode: GameMode;
      booyah: boolean;
      placement: number;
      kills: number;
      headshots: number;
    }) => {
      if (authTokenRef.current) {
        try {
          const response = await fetch('/api/match/finish', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authTokenRef.current}`,
            },
            body: JSON.stringify(res),
          });
          if (response.ok) {
            const data = await response.json();
            if (data.user) setAuthUser(data.user);
            if (typeof data.rankPointsDelta === 'number') setLastRankDelta(data.rankPointsDelta);
            return;
          }
        } catch {
          // fallback below
        }
      }

      const rpDelta =
        res.mode === 'lw'
          ? res.booyah
            ? 32 + Math.min(20, res.kills * 2)
            : Math.max(-20, -14 + Math.min(14, res.kills * 2))
          : res.mode === 'cs'
          ? res.booyah
            ? 38 + Math.min(28, res.kills * 3)
            : Math.max(-24, -18 + Math.min(18, res.kills * 3))
          : res.booyah
          ? 60 + Math.min(40, res.kills * 4)
          : res.placement <= 5
          ? 34 + Math.min(25, res.kills * 4)
          : res.placement <= 10
          ? 18 + Math.min(20, res.kills * 3)
          : res.placement <= 18
          ? 4 + Math.min(15, res.kills * 3)
          : -14 + Math.min(12, res.kills * 3);
      setLastRankDelta(rpDelta);

      setGuestStats((prev) => {
        const updated: CareerStats =
          res.mode === 'lw'
            ? {
                ...prev,
                lwMatches: (prev.lwMatches ?? 0) + 1,
                lwWins: (prev.lwWins ?? 0) + (res.booyah ? 1 : 0),
                lwKills: (prev.lwKills ?? 0) + res.kills,
                totalKills: prev.totalKills + res.kills,
                totalHeadshots: prev.totalHeadshots + res.headshots,
                rankPoints: Math.max(0, prev.rankPoints + rpDelta),
              }
            : res.mode === 'cs'
            ? {
                ...prev,
                csMatches: prev.csMatches + 1,
                csWins: prev.csWins + (res.booyah ? 1 : 0),
                csKills: prev.csKills + res.kills,
                totalKills: prev.totalKills + res.kills,
                totalHeadshots: prev.totalHeadshots + res.headshots,
                rankPoints: Math.max(0, prev.rankPoints + rpDelta),
              }
            : {
                ...prev,
                matchesPlayed: prev.matchesPlayed + 1,
                booyahs: prev.booyahs + (res.booyah ? 1 : 0),
                totalKills: prev.totalKills + res.kills,
                totalHeadshots: prev.totalHeadshots + res.headshots,
                bestPlacement: Math.min(prev.bestPlacement, res.placement),
                rankPoints: Math.max(0, prev.rankPoints + rpDelta),
              };
        try {
          localStorage.setItem(STORAGE_STATS_KEY, JSON.stringify(updated));
        } catch {
          // ignore
        }
        return updated;
      });

      // Guest/trial matches do not award diamonds or gold (login required to earn & save currency)
    },
    []
  );

  useEffect(() => {
    if (screen !== 'playing') return;
    const mount = canvasMountRef.current;
    if (!mount) return;

    setPaused(false);
    setContextLost(false);
    setDamages([]);
    setLastRankDelta(undefined);

    const engine = new BattleRoyaleEngine(
      mount,
      settingsRef.current,
      inventoryRef.current,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onDamagePopup: (popup) => {
          setDamages((prev) => [...prev.slice(-10), popup]);
          window.setTimeout(() => {
            setDamages((prev) => prev.filter((item) => item.id !== popup.id));
          }, 760);
        },
        onMatchEnd: (result) => {
          recordMatchResult(result);
        },
      },
      {
        userId: authUserRef.current?.id,
        displayName: authUserRef.current?.displayName || guestDisplayNameRef.current || 'Chiến Binh',
        isAdmin: Boolean(authUserRef.current?.isAdmin && !adminPlayAsNormalRef.current),
        roomCode: roomCodeRef.current,
        noBots: Boolean(roomCodeRef.current && roomNoBotsRef.current),
        authToken: authToken ?? undefined,
      }
    );
    engineRef.current = engine;

    const canvas = mount.querySelector('canvas');
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    canvas?.addEventListener('webglcontextlost', onLost);
    canvas?.addEventListener('webglcontextrestored', onRestored);

    return () => {
      canvas?.removeEventListener('webglcontextlost', onLost);
      canvas?.removeEventListener('webglcontextrestored', onRestored);
      engine.dispose();
      engineRef.current = null;
      setHud(null);
    };
  }, [screen, matchKey, recordMatchResult]);

  useEffect(() => {
    if (screen !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyP') {
        setPaused((prev) => {
          const next = !prev;
          engineRef.current?.setPaused(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen]);

  const handleTogglePause = useCallback(() => {
    setPaused((prev) => {
      const next = !prev;
      engineRef.current?.setPaused(next);
      return next;
    });
  }, []);

  const handleStartMatch = useCallback(() => {
    setRoomCode('');
    roomCodeRef.current = '';
    setRoomNoBots(false);
    roomNoBotsRef.current = false;
    setMatchKey((k) => k + 1);
    setScreen('playing');
  }, []);

  const handleJoinRoom = useCallback(
    (mode: GameMode, nextRoomCode: string, noBots = true) => {
      const clean = nextRoomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      setRoomCode(clean);
      roomCodeRef.current = clean;
      setRoomNoBots(Boolean(clean && noBots));
      roomNoBotsRef.current = Boolean(clean && noBots);
      const nextSettings: GameSettings = { ...settingsRef.current, mode };
      handleUpdateSettings(nextSettings);
      settingsRef.current = nextSettings;
      setMatchKey((k) => k + 1);
      setScreen('playing');
    },
    [handleUpdateSettings]
  );

  const handlePlayAgain = useCallback(() => {
    setMatchKey((k) => k + 1);
  }, []);

  const handleExitToLobby = useCallback(() => {
    setScreen('lobby');
  }, []);

  if (screen === 'lobby') {
    return (
      <>
        <LobbyScreen
          authToken={authToken}
          authUser={authUser}
          guestDisplayName={guestDisplayName}
          onRenameDisplayName={handleUpdateDisplayName}
          adminPlayAsNormal={adminPlayAsNormal}
          onToggleAdminNormalMode={handleToggleAdminNormalMode}
          stats={activeStats}
          settings={settings}
          inventory={activeInventory}
          onlineCount={onlineCount}
          lwHumans={lwHumans}
          roomCode={roomCode}
          onChangeRoomCode={setRoomCode}
          onJoinRoom={handleJoinRoom}
          sound={lobbySoundRef.current}
          onUpdateSettings={handleUpdateSettings}
          onUpdateInventory={handleUpdateGuestInventory}
          onSyncUser={handleSyncUser}
          onSyncSession={handleSyncSession}
          onOpenAuth={() => {
            setAuthGateMode(false);
            setShowAuth(true);
          }}
          onLogout={handleLogout}
          onOpenAdmin={() => setShowAdmin(true)}
          onOpenTopUp={() => setShowTopUp(true)}
          onReplayIntro={() => setShowIntro(true)}
          onStartMatch={handleStartMatch}
        />
        {showIntro && (
          <BootIntroSplash
            soundEnabled={settings.soundEnabled}
            onToggleSound={() =>
              handleUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })
            }
            onFinish={() => {
              setShowIntro(false);
              if (!authUserRef.current) {
                setAuthGateMode(true);
                setShowAuth(true);
              }
            }}
          />
        )}
        {showTopUp && (
          <TopUpModal
            authToken={authToken}
            authUser={authUser}
            inventory={activeInventory}
            sound={lobbySoundRef.current}
            onSyncUser={handleSyncUser}
            onOpenAuth={() => {
              setShowTopUp(false);
              setAuthGateMode(false);
              setShowAuth(true);
            }}
            onOpenAdmin={() => setShowAdmin(true)}
            onClose={() => setShowTopUp(false)}
          />
        )}
        {showAuth && (
          <AuthModal
            variant={authGateMode ? 'gate' : 'modal'}
            onSuccess={handleAuthSuccess}
            onClose={() => {
              setShowAuth(false);
              setAuthGateMode(false);
            }}
          />
        )}
        {showAdmin && authUser?.isAdmin && adminToken && (
          <AdminModal
            authUser={authUser}
            adminToken={adminToken}
            onSetAdminToken={setAdminToken}
            onSyncUser={handleSyncUser}
            onClose={() => setShowAdmin(false)}
          />
        )}
      </>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-zinc-950">
      <div ref={canvasMountRef} className="h-full w-full" />

      {contextLost && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/95 p-6 text-center">
          <div className="max-w-sm rounded-xl border border-white/10 bg-zinc-900 p-6">
            <h2 className="font-display text-lg font-bold text-white">Đang khôi phục đồ họa 3D</h2>
            <p className="mt-2 text-xs text-zinc-400">
              Ngữ cảnh WebGL tạm gián đoạn. Nhấn nút dưới đây để khởi động lại ván đấu.
            </p>
            <button
              type="button"
              onClick={handlePlayAgain}
              className="mt-4 rounded-lg bg-amber-500 px-5 py-2.5 text-xs font-bold text-zinc-950"
            >
              Tải lại trận đấu
            </button>
          </div>
        </div>
      )}

      {hud && (
        <BattleHUD
          hud={lastRankDelta !== undefined ? { ...hud, rankPointsDelta: lastRankDelta } : hud}
          damages={damages}
          engineRef={engineRef}
          settings={settings}
          inventory={activeInventory}
          paused={paused}
          onTogglePause={handleTogglePause}
          onUpdateSettings={handleUpdateSettings}
          onPlayAgain={handlePlayAgain}
          onExitToLobby={handleExitToLobby}
          onSelectLwWeapons={(w1, w2) => engineRef.current?.selectLwWeapons(w1, w2)}
        />
      )}
    </div>
  );
}
