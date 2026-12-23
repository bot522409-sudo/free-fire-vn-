import {
  BookOpen,
  Check,
  Coins,
  Cpu,
  Crown,
  Dices,
  Film,
  Gem,
  Gift,
  Lock,
  LogIn,
  LogOut,
  Play,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Shirt,
  Sliders,
  Trophy,
  User,
  UserMinus,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { SoundEngine } from '../game/audio';
import { CHARACTER_SKINS, GLOO_SKINS, WEAPON_SKINS } from '../game/skins';
import {
  ADMIN_MIN_RANK_POINTS,
  ALL_WEAPON_IDS,
  AuthUser,
  CareerStats,
  CharacterSkinId,
  DifficultyLevel,
  FriendEntry,
  FriendRequestEntry,
  GameMode,
  GameSettings,
  getRankSubTier,
  getRankTier,
  GlooSkinId,
  GraphicsPreset,
  GraphicsSettings,
  LeaderboardEntry,
  MatchInvite,
  OnlinePlayerSummary,
  PlayerInventory,
  RANK_TIERS,
  WEAPONS,
  WeaponId,
  WeaponSkinId,
} from '../game/types';
import { BeginnerGuideModal } from './BeginnerGuideModal';
import { Lobby3DPreview } from './Lobby3DPreview';
import { MyAccountModal } from './MyAccountModal';
import { SensitivityPanel } from './SensitivityPanel';
import { TacticsPanel } from './TacticsPanel';

interface LobbyScreenProps {
  authToken: string | null;
  authUser: AuthUser | null;
  stats: CareerStats;
  settings: GameSettings;
  inventory: PlayerInventory;
  onlineCount: number;
  lwHumans?: number;
  roomCode: string;
  onChangeRoomCode: (code: string) => void;
  onJoinRoom: (mode: GameMode, roomCode: string) => void;
  sound: SoundEngine;
  onUpdateSettings: (next: GameSettings) => void;
  onUpdateInventory: (next: PlayerInventory) => void;
  onSyncUser: (user: AuthUser) => void;
  onSyncSession?: (nextToken: string, nextUser: AuthUser) => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onOpenAdmin: () => void;
  onOpenTopUp: () => void;
  onReplayIntro?: () => void;
  onStartMatch: () => void;
}

const WEAPON_LIST: WeaponId[] = ALL_WEAPON_IDS;
const WEAPON_SKIN_LIST = Object.keys(WEAPON_SKINS) as WeaponSkinId[];
const CHAR_SKIN_LIST = Object.keys(CHARACTER_SKINS) as CharacterSkinId[];
const GLOO_SKIN_LIST = Object.keys(GLOO_SKINS) as GlooSkinId[];

const PRESET_CONFIGS: Record<GraphicsPreset, GraphicsSettings> = {
  fps_max: {
    preset: 'fps_max',
    targetFps: 0,
    renderScale: 1,
    shadows: 'off',
    showFps: true,
    dynamicMuzzleLight: false,
  },
  high: {
    preset: 'high',
    targetFps: 120,
    renderScale: 1.5,
    shadows: 'medium',
    showFps: true,
    dynamicMuzzleLight: true,
  },
  ultra: {
    preset: 'ultra',
    targetFps: 0,
    renderScale: 2,
    shadows: 'ultra',
    showFps: true,
    dynamicMuzzleLight: true,
  },
};

export function LobbyScreen({
  authToken,
  authUser,
  stats,
  settings,
  inventory,
  onlineCount,
  lwHumans = 0,
  roomCode,
  onChangeRoomCode,
  onJoinRoom,
  sound,
  onUpdateSettings,
  onUpdateInventory,
  onSyncUser,
  onSyncSession,
  onOpenAuth,
  onLogout,
  onOpenAdmin,
  onOpenTopUp,
  onReplayIntro,
  onStartMatch,
}: LobbyScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showMyAccount, setShowMyAccount] = useState(false);
  const [lobbyTab, setLobbyTab] = useState<'play' | 'tactics' | 'armory' | 'friends' | 'rank' | 'graphics'>('play');
  const [rankFilter, setRankFilter] = useState<'all' | 'br' | 'cs' | 'lw'>('all');
  const isInfinite = Boolean(authUser?.isInfinite || authUser?.isAdmin);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loadingRank, setLoadingRank] = useState(false);
  const [armorySubTab, setArmorySubTab] = useState<'weapons' | 'characters' | 'gloo'>('weapons');
  const [inspectWeapon, setInspectWeapon] = useState<WeaponId>(settings.preferredStarter);
  const [previewChar, setPreviewChar] = useState<CharacterSkinId | null>(null);
  const [previewWeaponSkin, setPreviewWeaponSkin] = useState<WeaponSkinId | null>(null);
  const [shopError, setShopError] = useState<string | null>(null);
  const [claimingTierId, setClaimingTierId] = useState<string | null>(null);
  const [rankRewardNotice, setRankRewardNotice] = useState<string | null>(null);

  // Online Friends & Invites State
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequestEntry[]>([]);
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerSummary[]>([]);
  const [invites, setInvites] = useState<MatchInvite[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<OnlinePlayerSummary[]>([]);
  const [friendNotice, setFriendNotice] = useState<string | null>(null);

  const loadFriendsData = async () => {
    if (!authToken) {
      setFriends([]);
      setFriendRequests([]);
      setOnlinePlayers([]);
      setInvites([]);
      return;
    }
    try {
      const res = await fetch('/api/friends', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setFriends(Array.isArray(data.friends) ? data.friends : []);
      setFriendRequests(Array.isArray(data.requests) ? data.requests : []);
      setOnlinePlayers(Array.isArray(data.onlinePlayers) ? data.onlinePlayers : []);
      setInvites(Array.isArray(data.invites) ? data.invites : []);
    } catch {
      // ignore transient network errors
    }
  };

  useEffect(() => {
    if (!authToken) return;
    loadFriendsData();
    const timer = window.setInterval(loadFriendsData, 7000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authToken]);

  const handleSearchPlayers = async () => {
    if (!authToken) {
      onOpenAuth();
      return;
    }
    setFriendNotice(null);
    try {
      const res = await fetch(`/api/friends/search?q=${encodeURIComponent(searchQuery.trim())}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setSearchResults(Array.isArray(data.results) ? data.results : []);
    } catch {
      setFriendNotice('Không thể tìm kiếm người chơi.');
    }
  };

  const handleSendFriendRequest = async (targetUserId: string) => {
    if (!authToken) return;
    const res = await fetch('/api/friends/request', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ targetUserId }),
    });
    const data = await res.json();
    setFriendNotice(data?.message || data?.error || 'Đã gửi lời mời kết bạn!');
    await loadFriendsData();
    if (searchQuery.trim()) await handleSearchPlayers();
  };

  const handleRespondRequest = async (requestId: string, accept: boolean) => {
    if (!authToken) return;
    await fetch('/api/friends/respond', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ requestId, accept }),
    });
    setFriendNotice(accept ? 'Đã chấp nhận kết bạn!' : 'Đã từ chối lời mời.');
    await loadFriendsData();
  };

  const handleRemoveFriend = async (friendUserId: string) => {
    if (!authToken) return;
    await fetch('/api/friends/remove', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ friendUserId }),
    });
    await loadFriendsData();
  };

  const handleSendInvite = async (targetUserId: string, targetName: string) => {
    if (!authToken) return;
    const code = roomCode.trim() || `F${Math.floor(1000 + Math.random() * 9000)}`;
    if (!roomCode.trim()) onChangeRoomCode(code);
    const res = await fetch('/api/invite', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ targetUserId, mode: settings.mode, roomCode: code }),
    });
    if (res.ok) {
      setFriendNotice(`Đã mời ${targetName} vào phòng #${code}!`);
    }
  };

  const handleDismissInvite = async (inviteId: string) => {
    setInvites((prev) => prev.filter((i) => i.id !== inviteId));
    if (!authToken) return;
    await fetch('/api/invite/dismiss', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ inviteId }),
    }).catch(() => {});
  };

  const generateRandomRoomCode = () => {
    const code = `FZ${Math.floor(1000 + Math.random() * 8999)}`;
    onChangeRoomCode(code);
  };

  const modeLabel = (m?: GameMode | 'lobby') =>
    m === 'cs' ? 'Tử Chiến 4v4' : m === 'lw' ? 'Lang Chiến 1v1' : m === 'lobby' ? 'Sảnh' : 'Sinh Tồn';

  useEffect(() => {
    if (lobbyTab !== 'rank') return;
    let active = true;
    setLoadingRank(true);
    fetch(`/api/leaderboard?mode=${rankFilter}`)
      .then((r) => (r.ok ? r.json() : { entries: [] }))
      .then((data) => {
        if (active) setLeaderboard(Array.isArray(data.entries) ? data.entries : []);
      })
      .catch(() => {
        if (active) setLeaderboard([]);
      })
      .finally(() => {
        if (active) setLoadingRank(false);
      });
    return () => {
      active = false;
    };
  }, [lobbyTab, rankFilter]);

  const activeWeaponId = lobbyTab === 'armory' ? inspectWeapon : settings.preferredStarter;
  const activeWeaponSkin =
    (lobbyTab === 'armory' && previewWeaponSkin) ||
    inventory.equippedWeaponSkins[activeWeaponId] ||
    'default';
  const activeCharSkin = (lobbyTab === 'armory' && previewChar) || inventory.equippedCharacter;

  const selectedWeapon = WEAPONS[activeWeaponId];
  const activeSkinDef = WEAPON_SKINS[activeWeaponSkin];
  const headshotRate =
    stats.totalKills > 0 ? Math.round((stats.totalHeadshots / stats.totalKills) * 100) : 0;
  const effectiveRankPoints = isInfinite
    ? Math.max(ADMIN_MIN_RANK_POINTS, stats.rankPoints ?? 1000)
    : (stats.rankPoints ?? 1000);
  const myTier = getRankTier(effectiveRankPoints);
  const mySubTier = getRankSubTier(effectiveRankPoints);
  const claimedRankRewards = new Set(inventory.claimedRankRewards ?? []);
  const claimableRankCount = authUser
    ? RANK_TIERS.filter((t) => effectiveRankPoints >= t.minRp && !claimedRankRewards.has(t.id)).length
    : 0;
  const tierProgressPct =
    myTier.id === 'grandmaster'
      ? 100
      : Math.min(
          100,
          Math.max(
            0,
            ((effectiveRankPoints - myTier.minRp) / Math.max(1, myTier.nextRp - myTier.minRp)) * 100
          )
        );

  const handleClaimRankReward = async (tierId: string) => {
    setRankRewardNotice(null);
    if (!authToken) {
      onOpenAuth();
      return;
    }
    setClaimingTierId(tierId);
    try {
      const res = await fetch('/api/rank/claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ tierId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRankRewardNotice(data?.error || 'Không thể nhận thưởng.');
        return;
      }
      sound.playPurchase();
      if (data.user) onSyncUser(data.user);
      setRankRewardNotice(`Đã nhận thưởng: ${data.rewardLabel}`);
    } catch {
      setRankRewardNotice('Lỗi kết nối khi nhận thưởng Rank.');
    } finally {
      setClaimingTierId(null);
    }
  };

  const applyPreset = (preset: GraphicsPreset) => {
    onUpdateSettings({
      ...settings,
      graphics: { ...PRESET_CONFIGS[preset] },
    });
  };

  const handleBuyOrEquipWeaponSkin = async (
    wId: WeaponId,
    sId: WeaponSkinId,
    currency: 'diamonds' | 'gold'
  ) => {
    setShopError(null);
    const unlocked = inventory.unlockedWeaponSkins[wId] ?? ['default'];
    const skin = WEAPON_SKINS[sId];
    if (!unlocked.includes(sId) && currency === 'diamonds' && inventory.diamonds < skin.priceDiamonds) {
      onOpenTopUp();
      return;
    }

    if (authToken) {
      const res = await fetch('/api/shop/buy-weapon-skin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ weaponId: wId, skinId: sId, currency }),
      });
      const data = await res.json();
      if (!res.ok) {
        setShopError(data?.error || 'Không thể giao dịch.');
        return;
      }
      sound.playPurchase();
      onSyncUser(data.user);
      setPreviewWeaponSkin(null);
      return;
    }

    if (unlocked.includes(sId)) {
      sound.playPickup();
      onUpdateInventory({
        ...inventory,
        equippedWeaponSkins: { ...inventory.equippedWeaponSkins, [wId]: sId },
      });
      setPreviewWeaponSkin(null);
      return;
    }
    setShopError('Chế độ Chơi thử không thể mua skin. Vui lòng đăng nhập đúng tài khoản!');
    onOpenAuth();
  };

  const handleBuyOrEquipCharacter = async (cId: CharacterSkinId, currency: 'diamonds' | 'gold') => {
    setShopError(null);
    const cDef = CHARACTER_SKINS[cId];
    if (
      !inventory.unlockedCharacters.includes(cId) &&
      currency === 'diamonds' &&
      inventory.diamonds < cDef.priceDiamonds
    ) {
      onOpenTopUp();
      return;
    }

    if (authToken) {
      const res = await fetch('/api/shop/buy-character-skin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ skinId: cId, currency }),
      });
      const data = await res.json();
      if (!res.ok) {
        setShopError(data?.error || 'Không thể giao dịch.');
        return;
      }
      sound.playPurchase();
      onSyncUser(data.user);
      setPreviewChar(null);
      return;
    }

    if (inventory.unlockedCharacters.includes(cId)) {
      sound.playPickup();
      onUpdateInventory({ ...inventory, equippedCharacter: cId });
      setPreviewChar(null);
      return;
    }
    setShopError('Chế độ Chơi thử không thể mua trang phục. Vui lòng đăng nhập đúng tài khoản!');
    onOpenAuth();
  };

  const handleBuyOrEquipGloo = async (gId: GlooSkinId, currency: 'diamonds' | 'gold' = 'diamonds') => {
    setShopError(null);
    const gDef = GLOO_SKINS[gId];
    const unlocked = inventory.unlockedGlooSkins.includes(gId);
    if (!unlocked && currency === 'diamonds' && inventory.diamonds < gDef.priceDiamonds) {
      onOpenTopUp();
      return;
    }

    if (authToken) {
      const res = await fetch('/api/shop/buy-gloo-skin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ skinId: gId, currency }),
      });
      const data = await res.json();
      if (!res.ok) {
        setShopError(data?.error || 'Không thể giao dịch.');
        return;
      }
      sound.playPurchase();
      onSyncUser(data.user);
      return;
    }

    if (unlocked) {
      sound.playPickup();
      onUpdateInventory({ ...inventory, equippedGloo: gId });
      return;
    }
    setShopError('Chế độ Chơi thử không thể mua skin Bom Keo. Vui lòng đăng nhập đúng tài khoản!');
    onOpenAuth();
  };

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-y-auto bg-zinc-950 text-zinc-100">
      {/* Backdrop Image + Measured Scrim */}
      <div className="pointer-events-none fixed inset-0 z-0">
        {!imgFailed ? (
          <img
            src="/src/assets/images/battle_royale_lobby_bg_1797601926437.jpg"
            alt="Chiến trường đảo sinh tồn lúc hoàng hôn"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover object-center opacity-45"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-zinc-900 via-zinc-950 to-amber-950/40" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-zinc-950 via-zinc-950/75 to-zinc-950/80" />
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-transparent to-zinc-950/80" />
      </div>

      {/* Top Bar */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-6 py-3.5 lg:px-10">
        <span className="font-display text-2xl font-bold tracking-wider text-white whitespace-nowrap shrink-0">
          FIRE<span className="text-amber-500">ZONE</span>
        </span>

        <nav className="flex items-center gap-4 text-sm font-medium overflow-x-auto">
          {[
            { id: 'play', label: 'Sảnh Chính' },
            { id: 'tactics', label: 'Chiến Thuật' },
            { id: 'armory', label: `Kho Skin (${WEAPON_SKIN_LIST.length}×${CHAR_SKIN_LIST.length}×${GLOO_SKIN_LIST.length})` },
            { id: 'friends', label: `Bạn Bè${friendRequests.some((r) => r.direction === 'in') ? ` (${friendRequests.filter((r) => r.direction === 'in').length})` : ''}` },
            { id: 'rank', label: 'Xếp Hạng' },
            { id: 'graphics', label: 'Đồ Họa & FPS' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setLobbyTab(item.id as typeof lobbyTab);
                setPreviewChar(null);
                setPreviewWeaponSkin(null);
                setShopError(null);
              }}
              className={`border-b-2 pb-1 transition-colors whitespace-nowrap shrink-0 ${
                lobbyTab === item.id
                  ? 'border-amber-500 text-white'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Wallet */}
          <div className="hidden md:flex items-center gap-3 text-xs font-bold font-mono-nums mr-1">
            {!authUser && (
              <span className="rounded bg-amber-500/15 px-2 py-0.5 font-sans text-[10px] font-semibold text-amber-300">
                Chơi thử
              </span>
            )}
            <span className="flex items-center gap-1 text-sky-300">
              <Gem className="h-3.5 w-3.5 text-sky-400" />
              {!authUser ? '0' : isInfinite ? '∞' : inventory.diamonds.toLocaleString()}
            </span>
            <span className="text-zinc-600" aria-hidden="true">·</span>
            <span className="flex items-center gap-1 text-amber-300">
              <Coins className="h-3.5 w-3.5 text-amber-400" />
              {!authUser ? '0' : isInfinite ? '∞' : inventory.gold.toLocaleString()}
            </span>
          </div>

          {/* Account Login / "Tài khoản của tôi" Button */}
          {authUser ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowMyAccount(true)}
                title="Mở Tài khoản của tôi (xem tên đăng nhập & tạo mật khẩu dự phòng)"
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                  !authUser.hasPassword
                    ? 'border-amber-400/60 bg-amber-500/12 text-white hover:bg-amber-500/20'
                    : 'border-white/15 bg-zinc-900/90 text-white hover:border-amber-400/50 hover:bg-zinc-800'
                }`}
              >
                <User className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span className="font-semibold whitespace-nowrap">Tài khoản của tôi</span>
                {authUser.authProvider === 'google' && !authUser.hasPassword && (
                  <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-black text-zinc-950 whitespace-nowrap">
                    Tạo MK
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={onLogout}
                title="Đăng xuất"
                aria-label="Đăng xuất"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-zinc-900/90 text-zinc-400 hover:border-red-400/40 hover:text-red-400"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-zinc-900/90 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              <LogIn className="h-3.5 w-3.5 text-amber-400" />
              <span>Đăng nhập / Tạo TK</span>
            </button>
          )}

          {authUser?.isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              title="Khu Quản Trị (bot522409@gmail.com)"
              className="flex items-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/25 whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Khu Quản Trị</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowGuide(true)}
            title="Hướng dẫn người mới chơi"
            className="flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/12 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/22 whitespace-nowrap shrink-0"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Hướng dẫn</span>
          </button>

          {onReplayIntro && (
            <button
              type="button"
              onClick={onReplayIntro}
              title="Xem lại video khởi động"
              aria-label="Xem lại Intro"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-zinc-900/90 text-zinc-200 hover:bg-zinc-800"
            >
              <Film className="h-4 w-4 text-sky-400" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })}
            aria-label="Âm thanh"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-zinc-900/90 text-zinc-200 hover:bg-zinc-800"
          >
            {settings.soundEnabled ? (
              <Volume2 className="h-4 w-4 text-amber-400" />
            ) : (
              <VolumeX className="h-4 w-4 text-zinc-500" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenTopUp}
            title={authUser ? 'Nạp Kim Cương' : 'Cần đăng nhập đúng tài khoản để nạp tiền'}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              authUser
                ? 'bg-sky-500 text-zinc-950 hover:bg-sky-400'
                : 'border border-white/15 bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            <Gem className="h-3.5 w-3.5" />
            <span>{authUser ? 'Nạp Kim Cương' : 'Đăng nhập để nạp'}</span>
          </button>
        </div>
      </header>

      {/* Live Match Invite Toast */}
      {invites.length > 0 && (
        <div className="fixed right-5 top-20 z-40 flex flex-col gap-2 w-[min(320px,92vw)]">
          {invites.slice(0, 2).map((inv) => (
            <div
              key={inv.id}
              className="rounded-xl border border-amber-400/60 bg-zinc-950/95 p-3.5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-amber-400">
                    Lời mời đấu từ {inv.fromName}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-300">
                    {modeLabel(inv.mode)} · Phòng <strong className="font-mono-nums text-white">#{inv.roomCode}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDismissInvite(inv.id)}
                  className="text-zinc-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleDismissInvite(inv.id);
                    onJoinRoom(inv.mode, inv.roomCode);
                  }}
                  className="flex-1 rounded-lg bg-amber-500 py-1.5 text-xs font-bold text-zinc-950 hover:bg-amber-400"
                >
                  Vào ngay
                </button>
                <button
                  type="button"
                  onClick={() => handleDismissInvite(inv.id)}
                  className="rounded-lg border border-white/15 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800"
                >
                  Bỏ qua
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Main Content */}
      <main className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-stretch gap-8 px-6 py-6 lg:grid-cols-12 lg:px-10">
        {/* Left Column: Live 3D Character & Gun Turntable */}
        <section className="relative flex flex-col justify-between rounded-2xl border border-white/10 bg-zinc-950/65 p-5 lg:col-span-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-amber-400">
                {CHARACTER_SKINS[activeCharSkin].name}
              </div>
              <div className="mt-0.5 text-xs text-zinc-400">
                {selectedWeapon.name} · {activeSkinDef.name}
                {activeSkinDef.damageBonusPct > 0 && (
                  <span className="ml-1.5 text-emerald-400">
                    (+{activeSkinDef.damageBonusPct}% Sát thương)
                  </span>
                )}
              </div>
            </div>

            <div className="text-right font-mono-nums text-[11px] text-zinc-400">
              <div>
                {settings.graphics.preset === 'ultra'
                  ? 'Ultra 3D'
                  : settings.graphics.preset === 'high'
                  ? 'Đồ họa Cao'
                  : 'FPS Tối Đa'}
              </div>
              <div className="text-emerald-400">
                {settings.graphics.targetFps === 0 ? 'Max FPS' : `${settings.graphics.targetFps} FPS`}
              </div>
            </div>
          </div>

          <div className="my-2 flex-1 min-h-[340px]">
            <Lobby3DPreview
              characterSkin={activeCharSkin}
              weaponId={activeWeaponId}
              weaponSkin={activeWeaponSkin}
              graphics={settings.graphics}
            />
          </div>

          <div className="space-y-2.5 border-t border-white/10 pt-3">
            {/* Quick Outfit / Skin Selector */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1.5 font-semibold text-zinc-200">
                  <Shirt className="h-3.5 w-3.5 text-amber-400" />
                  <span>Chọn nhanh trang phục</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setLobbyTab('armory');
                    setArmorySubTab('characters');
                  }}
                  className="font-semibold text-amber-400 hover:underline"
                >
                  Tất cả ({CHAR_SKIN_LIST.length}) →
                </button>
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {CHAR_SKIN_LIST.map((cId) => {
                  const def = CHARACTER_SKINS[cId];
                  const unlocked = isInfinite || inventory.unlockedCharacters.includes(cId);
                  const equipped = activeCharSkin === cId;
                  return (
                    <button
                      key={cId}
                      type="button"
                      onClick={() => {
                        if (unlocked) {
                          void handleBuyOrEquipCharacter(cId, 'gold');
                        } else {
                          setPreviewChar(cId);
                          setLobbyTab('armory');
                          setArmorySubTab('characters');
                        }
                      }}
                      title={`${def.name}${unlocked ? '' : ' (Chưa mở khóa)'}`}
                      className={`group flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        equipped
                          ? 'border-amber-400 bg-amber-500/20 text-white'
                          : unlocked
                            ? 'border-white/15 bg-zinc-900/90 text-zinc-200 hover:border-amber-400/60'
                            : 'border-white/10 bg-zinc-950/80 text-zinc-500 hover:border-white/25 hover:text-zinc-300'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/30"
                        style={{ backgroundColor: def.previewHex }}
                      />
                      <span>{def.name}</span>
                      {!unlocked && <Lock className="h-2.5 w-2.5 shrink-0 text-zinc-500" />}
                      {equipped && <Check className="h-3 w-3 shrink-0 text-amber-400" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Bom Keo: {GLOO_SKINS[inventory.equippedGloo].name}</span>
              <span>Độ phân giải: {settings.graphics.renderScale}x</span>
            </div>
          </div>
        </section>

        {/* Right Column: Dynamic Tab Content */}
        <section className="flex flex-col justify-between lg:col-span-7">
          {lobbyTab === 'play' && (
            <div className="flex h-full flex-col justify-between gap-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
                    Sinh tồn 420m · Tử Chiến 4v4 · Lang Chiến 1v1
                  </p>
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                    <Users className="h-3.5 w-3.5" />
                    <span className="font-mono-nums">{onlineCount} trực tuyến</span>
                  </span>
                </div>
                <h1 className="font-display mt-1.5 max-w-xl text-3xl font-bold leading-tight text-white sm:text-4xl [text-wrap:balance]">
                  Trang bị skin đỉnh cao. Giành Booyah!
                </h1>

                {/* Mode Selector */}
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, mode: 'br' })}
                    className={`rounded-xl border p-3.5 text-left transition-colors ${
                      settings.mode === 'br'
                        ? 'border-amber-500 bg-amber-500/15'
                        : 'border-white/10 bg-zinc-900/80 hover:border-white/25'
                    }`}
                  >
                    <div className="font-display text-sm font-bold text-white">
                      Sinh Tồn (Đảo 420m)
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-400">
                      20 khu vực · Nhà 2 tầng & biển chân thực · 33+ người
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, mode: 'cs' })}
                    className={`rounded-xl border p-3.5 text-left transition-colors ${
                      settings.mode === 'cs'
                        ? 'border-sky-400 bg-sky-500/15'
                        : 'border-white/10 bg-zinc-900/80 hover:border-white/25'
                    }`}
                  >
                    <div className="font-display text-sm font-bold text-white">
                      Tử Chiến 4v4
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-400">
                      BO7 · Đài bắn tỉa trung tâm · Mua súng mỗi vòng
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, mode: 'lw' })}
                    className={`rounded-xl border p-3.5 text-left transition-colors ${
                      settings.mode === 'lw'
                        ? 'border-orange-400 bg-orange-500/15'
                        : 'border-white/10 bg-zinc-900/80 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display text-sm font-bold text-white">
                        Lang Chiến 1v1
                      </span>
                      {lwHumans > 0 && (
                        <span className="font-mono-nums text-[10px] font-bold text-emerald-400">
                          {lwHumans} ONLINE
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-400">
                      BO9 lồng sắt · Đổi lượt chọn súng mỗi 2 vòng
                    </div>
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4 border-y border-white/10 py-3 sm:grid-cols-6">
                  <button
                    type="button"
                    onClick={() => setLobbyTab('rank')}
                    className="group col-span-2 rounded-xl border border-white/15 bg-zinc-950/75 px-3 py-2 text-left transition-colors hover:border-amber-400/60 hover:bg-zinc-900 sm:col-span-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                      <span>Hạng (Xem Rank & Quà)</span>
                      {claimableRankCount > 0 && (
                        <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-black text-zinc-950">
                          +{claimableRankCount} QUÀ
                        </span>
                      )}
                    </div>
                    <div
                      className="font-display mt-0.5 flex items-center gap-1.5 text-sm font-bold leading-tight"
                      style={{ color: myTier.colorHex }}
                    >
                      <Crown className="h-4 w-4 shrink-0" />
                      <span className="truncate">{mySubTier}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] font-mono-nums text-zinc-400">
                      <span>{effectiveRankPoints.toLocaleString()} RP</span>
                      <span className="text-amber-300 group-hover:underline">Xem Rank →</span>
                    </div>
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-zinc-800">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${tierProgressPct}%`, backgroundColor: myTier.colorHex }}
                      />
                    </div>
                  </button>
                  <div>
                    <div className="text-xs text-zinc-400">Booyah!</div>
                    <div className="font-display font-mono-nums mt-0.5 flex items-center gap-1.5 text-xl font-bold text-amber-400">
                      <Trophy className="h-4 w-4 shrink-0" />
                      <span>{stats.booyahs}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-zinc-400">Thắng TC</div>
                    <div className="font-display font-mono-nums mt-0.5 text-xl font-bold text-sky-400">
                      {stats.csWins ?? 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-zinc-400">Thắng LC</div>
                    <div className="font-display font-mono-nums mt-0.5 text-xl font-bold text-orange-400">
                      {stats.lwWins ?? 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-zinc-400">Hạ gục</div>
                    <div className="font-display font-mono-nums mt-0.5 text-xl font-bold text-white">
                      {stats.totalKills}
                    </div>
                  </div>
                  <div className="hidden sm:block">
                    <div className="text-xs text-zinc-400">Headshot</div>
                    <div className="font-display font-mono-nums mt-0.5 text-xl font-bold text-emerald-400">
                      {headshotRate}%
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-zinc-900/90 p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-300">Súng chính khi nhảy dù</span>
                  <button
                    type="button"
                    onClick={() => setLobbyTab('armory')}
                    className="text-xs font-semibold text-amber-400 hover:underline"
                  >
                    Đổi Skin súng →
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {WEAPON_LIST.map((id) => {
                    const w = WEAPONS[id];
                    const active = settings.preferredStarter === id;
                    const skinId = inventory.equippedWeaponSkins[id] ?? 'default';
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ ...settings, preferredStarter: id });
                          setInspectWeapon(id);
                        }}
                        className={`flex flex-col items-start rounded-lg border p-2.5 text-left transition-colors ${
                          active
                            ? 'border-amber-500 bg-amber-500/15 text-white'
                            : 'border-white/10 bg-zinc-950/75 text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        <span className="font-display text-xs font-bold">{w.name}</span>
                        <span
                          className="mt-1 h-1 w-6 rounded-full"
                          style={{ backgroundColor: WEAPON_SKINS[skinId].previewHex }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-white/10 bg-zinc-900/90 p-3.5">
                  <div className="mb-2 text-xs font-medium text-zinc-400">Độ khó đối thủ</div>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-950 p-1">
                    {(['normal', 'pro'] as DifficultyLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => onUpdateSettings({ ...settings, difficulty: lvl })}
                        className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${
                          settings.difficulty === lvl
                            ? 'bg-amber-500 text-zinc-950'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {lvl === 'normal' ? 'Thường' : 'Cao Thủ'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-zinc-900/90 p-3.5">
                  <div className="mb-2 text-xs font-medium text-zinc-400">Điều khiển</div>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-950 p-1">
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, touchControls: false })}
                      className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${
                        !settings.touchControls
                          ? 'bg-amber-500 text-zinc-950'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      PC
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, touchControls: true })}
                      className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${
                        settings.touchControls
                          ? 'bg-amber-500 text-zinc-950'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Cảm ứng
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-zinc-900/90 p-3.5">
                  <div className="mb-2 text-xs font-medium text-zinc-400">Cấu hình 3D</div>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-zinc-950 p-1">
                    {(
                      [
                        { id: 'fps_max', label: 'FPS' },
                        { id: 'high', label: 'Cao' },
                        { id: 'ultra', label: 'Ultra' },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPreset(p.id)}
                        className={`rounded-md px-1.5 py-1.5 text-xs font-semibold transition-colors ${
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
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, aimAssist: !settings.aimAssist })}
                  className={`rounded-lg border px-3 py-1.5 font-semibold ${
                    settings.aimAssist
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/10 bg-zinc-900 text-zinc-400'
                  }`}
                >
                  Hỗ trợ ngắm: {settings.aimAssist ? 'Bật' : 'Tắt'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, autoSprint: !settings.autoSprint })}
                  className={`rounded-lg border px-3 py-1.5 font-semibold ${
                    settings.autoSprint
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/10 bg-zinc-900 text-zinc-400'
                  }`}
                >
                  Tự chạy nhanh: {settings.autoSprint ? 'Bật' : 'Tắt'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, autoPickup: !settings.autoPickup })}
                  className={`rounded-lg border px-3 py-1.5 font-semibold ${
                    settings.autoPickup
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/10 bg-zinc-900 text-zinc-400'
                  }`}
                >
                  Tự nhặt đồ: {settings.autoPickup ? 'Bật' : 'Tắt'}
                </button>
              </div>

              {/* Free Fire 6-Slider Sensitivity Panel */}
              <SensitivityPanel
                settings={settings}
                onUpdateSettings={onUpdateSettings}
                compact
              />

              {/* Custom Private Online Room Code */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-zinc-900/85 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-sky-400" />
                  <span className="font-semibold text-zinc-200">Mã phòng chơi cùng bạn bè:</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={roomCode}
                    maxLength={8}
                    onChange={(e) =>
                      onChangeRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))
                    }
                    placeholder="Để trống = Ghép chung"
                    className="w-40 rounded-lg border border-white/15 bg-zinc-950 px-2.5 py-1.5 font-mono-nums text-xs font-bold text-amber-300 placeholder:font-normal placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={generateRandomRoomCode}
                    title="Tạo mã phòng ngẫu nhiên"
                    className="flex items-center gap-1 rounded-lg border border-white/15 bg-zinc-800 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 hover:bg-zinc-700"
                  >
                    <Dices className="h-3.5 w-3.5 text-amber-400" />
                    <span>Tạo</span>
                  </button>
                  {roomCode && (
                    <button
                      type="button"
                      onClick={() => onChangeRoomCode('')}
                      className="text-zinc-400 hover:text-white"
                      title="Xóa mã phòng"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <button
                  type="button"
                  onClick={onStartMatch}
                  className={`font-display flex items-center justify-center gap-3 rounded-xl px-8 py-4 text-lg font-bold tracking-wide text-zinc-950 shadow-lg transition-transform duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 ${
                    settings.mode === 'lw'
                      ? 'bg-orange-400 shadow-orange-500/20 hover:bg-orange-300'
                      : settings.mode === 'cs'
                      ? 'bg-sky-400 shadow-sky-500/20 hover:bg-sky-300'
                      : 'bg-amber-500 shadow-amber-500/20 hover:bg-amber-400'
                  }`}
                >
                  <Play className="h-5 w-5 fill-current" />
                  <span>
                    {settings.mode === 'lw'
                      ? 'VÀO LANG CHIẾN 1v1'
                      : settings.mode === 'cs'
                      ? 'VÀO TỬ CHIẾN 4v4'
                      : 'BẮT ĐẦU SINH TỒN'}
                    {roomCode ? ` #${roomCode}` : ''}
                  </span>
                </button>

                <div className="text-xs leading-relaxed text-zinc-400">
                  <div>
                    <strong className="text-zinc-200">WASD</strong> di chuyển ·{' '}
                    <strong className="text-zinc-200">Chuột trái</strong> bắn ·{' '}
                    <strong className="text-zinc-200">Chuột phải / Q</strong> ngắm
                  </div>
                  <div>
                    <strong className="text-zinc-200">G</strong> Bom Keo ·{' '}
                    <strong className="text-zinc-200">B</strong> Cửa hàng súng ·{' '}
                    <strong className="text-zinc-200">4 / H</strong> hồi máu
                  </div>
                </div>
              </div>
              {!authUser && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
                  <span>
                    Bạn đang ở <strong>Chế độ Chơi thử</strong> (0 Kim Cương · 0 Vàng · không thể nạp tiền).
                  </span>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="font-bold text-amber-400 underline hover:text-amber-300"
                  >
                    Đăng nhập ngay
                  </button>
                </div>
              )}
            </div>
          )}

          {lobbyTab === 'tactics' && (
            <TacticsPanel
              loadout={settings.tactical}
              onChangeLoadout={(tactical) => onUpdateSettings({ ...settings, tactical })}
              onStartMatch={onStartMatch}
            />
          )}

          {lobbyTab === 'friends' && (
            <div className="flex h-full flex-col gap-4 rounded-2xl border border-white/10 bg-zinc-900/90 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Bạn Bè & Phòng Đấu Online
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Kết bạn, xem trạng thái trực tuyến và mời đấu chung phòng riêng.
                  </p>
                </div>
                <span className="flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                  <Users className="h-3.5 w-3.5" />
                  {onlineCount} online
                </span>
              </div>

              {!authUser ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-white/10 bg-zinc-950/60 p-8 text-center">
                  <Users className="h-9 w-9 text-amber-400" />
                  <p className="text-sm font-semibold text-white">
                    Đăng nhập tài khoản để kết bạn và mời bạn bè đấu Online
                  </p>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="rounded-lg bg-amber-500 px-5 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400"
                  >
                    Đăng nhập / Tạo tài khoản
                  </button>
                </div>
              ) : (
                <div className="flex flex-1 flex-col gap-4 overflow-y-auto max-h-[440px] pr-1">
                  {friendNotice && (
                    <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                      {friendNotice}
                    </div>
                  )}

                  {/* Search Players */}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSearchPlayers()}
                      placeholder="Tìm tên người chơi hoặc @username..."
                      className="flex-1 rounded-lg border border-white/15 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSearchPlayers}
                      className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400"
                    >
                      <Search className="h-3.5 w-3.5" />
                      <span>Tìm</span>
                    </button>
                  </div>

                  {searchResults.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                        Kết quả tìm kiếm
                      </div>
                      {searchResults.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-zinc-950/80 px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-white">{p.displayName}</div>
                            <div className="text-[11px] text-zinc-400">
                              @{p.username} · <span style={{ color: p.tierColor }}>{p.tierName}</span>
                            </div>
                          </div>
                          {p.isFriend ? (
                            <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                              <Check className="h-3.5 w-3.5" /> Bạn bè
                            </span>
                          ) : p.requestPending ? (
                            <span className="text-[11px] text-amber-300">Đang chờ</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSendFriendRequest(p.id)}
                              className="flex items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-zinc-950 hover:bg-sky-400"
                            >
                              <UserPlus className="h-3.5 w-3.5" /> Kết bạn
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Incoming / Outgoing Requests */}
                  {friendRequests.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                        Lời mời kết bạn ({friendRequests.length})
                      </div>
                      {friendRequests.map((rq) => (
                        <div
                          key={rq.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-white">{rq.displayName}</div>
                            <div className="text-[11px] text-zinc-300">
                              @{rq.username} · {rq.direction === 'in' ? 'Muốn kết bạn' : 'Đã gửi lời mời'}
                            </div>
                          </div>
                          {rq.direction === 'in' ? (
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleRespondRequest(rq.id, true)}
                                className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-zinc-950 hover:bg-emerald-400"
                              >
                                Đồng ý
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRespondRequest(rq.id, false)}
                                className="rounded-lg bg-zinc-800 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 hover:bg-zinc-700"
                              >
                                Từ chối
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-zinc-400">Chờ phản hồi</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Friends List */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      Danh sách bạn bè ({friends.length})
                    </div>
                    {friends.length === 0 ? (
                      <div className="rounded-xl border border-white/10 bg-zinc-950/60 p-4 text-center text-xs text-zinc-400">
                        Chưa có bạn bè. Tìm kiếm người chơi ở trên để kết bạn!
                      </div>
                    ) : (
                      friends.map((f) => (
                        <div
                          key={f.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-zinc-950/80 px-3 py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`h-2.5 w-2.5 rounded-full ${
                                f.isOnline ? 'bg-emerald-400' : 'bg-zinc-600'
                              }`}
                            />
                            <div>
                              <div className="font-semibold text-white">{f.displayName}</div>
                              <div className="text-[11px] text-zinc-400">
                                {f.isOnline ? (
                                  <span className="text-emerald-400">
                                    Đang đấu {modeLabel(f.mode)}
                                    {f.roomCode ? ` #${f.roomCode}` : ''}
                                  </span>
                                ) : (
                                  <span>Ngoại tuyến · {f.tierName}</span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {f.isOnline && (
                              <button
                                type="button"
                                onClick={() => onJoinRoom(f.mode === 'lobby' ? 'br' : f.mode, f.roomCode || '')}
                                className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-zinc-950 hover:bg-emerald-400"
                              >
                                Vào phòng
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleSendInvite(f.id, f.displayName)}
                              className="flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-zinc-950 hover:bg-amber-400"
                            >
                              <Send className="h-3 w-3" /> Mời đấu
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveFriend(f.id)}
                              title="Xóa bạn"
                              className="rounded-lg bg-zinc-800 p-1.5 text-zinc-400 hover:text-red-400"
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Live Online Players */}
                  {onlinePlayers.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                        Người chơi đang Online ({onlinePlayers.length})
                      </div>
                      {onlinePlayers.map((op) => (
                        <div
                          key={op.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/20 bg-emerald-950/20 px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-white">{op.displayName}</div>
                            <div className="text-[11px] text-emerald-300">
                              {modeLabel(op.mode)} {op.roomCode ? `#${op.roomCode}` : ''}
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            {!op.isFriend && !op.requestPending && (
                              <button
                                type="button"
                                onClick={() => handleSendFriendRequest(op.id)}
                                className="rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-zinc-950"
                              >
                                Kết bạn
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleSendInvite(op.id, op.displayName)}
                              className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-zinc-950"
                            >
                              Mời đấu
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {lobbyTab === 'rank' && (
            <div className="flex h-full flex-col gap-4 rounded-2xl border border-white/10 bg-zinc-900/90 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Bảng Xếp Hạng Người Chơi Thật
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Đang trực tuyến: <strong className="text-emerald-400">{onlineCount}</strong> · Thứ hạng cập nhật trực tiếp từ máy chủ
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-zinc-950 p-1">
                  {[
                    { id: 'all', label: 'Điểm RP' },
                    { id: 'br', label: 'Sinh Tồn' },
                    { id: 'cs', label: 'Tử Chiến' },
                    { id: 'lw', label: 'Lang Chiến' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setRankFilter(f.id as typeof rankFilter)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                        rankFilter === f.id
                          ? 'bg-amber-500 text-zinc-950'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Free Fire Rank Overview & Non-Diamond Rewards Ladder */}
              <div className="rounded-xl border border-white/10 bg-zinc-950/85 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-zinc-900"
                      style={{ color: myTier.colorHex }}
                    >
                      <Crown className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-black" style={{ color: myTier.colorHex }}>
                          {mySubTier}
                        </span>
                        {isInfinite && (
                          <span className="rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] font-bold text-red-300">
                            ADMIN TOP #1
                          </span>
                        )}
                      </div>
                      <div className="font-mono-nums text-[11px] text-zinc-400">
                        {effectiveRankPoints.toLocaleString()} RP
                        {myTier.id !== 'grandmaster' && ` / ${myTier.nextRp.toLocaleString()} RP để thăng hạng`}
                      </div>
                    </div>
                  </div>

                  <div className="text-[11px] font-semibold text-amber-300">
                    Quà bậc Rank: Vàng & Skin (0 Kim Cương)
                  </div>
                </div>

                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${tierProgressPct}%`, backgroundColor: myTier.colorHex }}
                  />
                </div>

                {rankRewardNotice && (
                  <div className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/12 px-3 py-1.5 text-[11px] font-semibold text-amber-200">
                    {rankRewardNotice}
                  </div>
                )}

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 max-h-[168px] overflow-y-auto pr-1">
                  {RANK_TIERS.map((tier) => {
                    const unlocked = effectiveRankPoints >= tier.minRp;
                    const claimed = claimedRankRewards.has(tier.id);
                    const isCurrent = myTier.id === tier.id;
                    return (
                      <div
                        key={tier.id}
                        className={`flex flex-col justify-between gap-2 rounded-lg border p-2.5 text-[11px] ${
                          isCurrent
                            ? 'border-amber-400/75 bg-amber-500/10'
                            : unlocked
                            ? 'border-emerald-500/35 bg-zinc-900/90'
                            : 'border-white/10 bg-zinc-900/50 opacity-75'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold leading-tight" style={{ color: tier.colorHex }}>
                              {tier.shortName}
                            </span>
                            <span className="font-mono-nums text-[10px] text-zinc-400">
                              {tier.minRp.toLocaleString()}+
                            </span>
                          </div>
                          <div className="mt-1 flex items-start gap-1 text-[10px] text-zinc-300 leading-snug">
                            <Gift className="h-3 w-3 shrink-0 mt-0.5 text-amber-400" />
                            <span>{tier.rewardLabel}</span>
                          </div>
                        </div>

                        {claimed ? (
                          <span className="flex items-center justify-center gap-1 rounded-md bg-emerald-500/15 py-1 text-[10px] font-bold text-emerald-300">
                            <Check className="h-3 w-3" /> Đã nhận
                          </span>
                        ) : unlocked ? (
                          <button
                            type="button"
                            disabled={claimingTierId === tier.id}
                            onClick={() => handleClaimRankReward(tier.id)}
                            className="rounded-md bg-amber-500 py-1 text-[10px] font-black text-zinc-950 hover:bg-amber-400 disabled:opacity-60"
                          >
                            {authUser
                              ? claimingTierId === tier.id
                                ? 'Đang nhận...'
                                : 'Nhận thưởng'
                              : 'Đăng nhập nhận'}
                          </button>
                        ) : (
                          <span className="flex items-center justify-center gap-1 rounded-md bg-zinc-800/80 py-1 text-[10px] font-semibold text-zinc-500">
                            <Lock className="h-2.5 w-2.5" /> Chưa đạt
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2 max-h-[260px]">
                {loadingRank ? (
                  <div className="py-12 text-center text-xs text-zinc-400">
                    Đang tải bảng xếp hạng...
                  </div>
                ) : leaderboard.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-zinc-950/60 p-8 text-center text-xs text-zinc-400">
                    Chưa có người chơi đăng ký trong bảng xếp hạng. Hãy tạo tài khoản và chơi trận đầu tiên để lên TOP 1!
                  </div>
                ) : (
                  leaderboard.map((row) => (
                    <div
                      key={row.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
                        row.id === authUser?.id
                          ? 'border-amber-500/60 bg-amber-500/10'
                          : 'border-white/10 bg-zinc-950/80'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 text-center font-display font-mono-nums text-base font-bold ${
                            row.rank === 1
                              ? 'text-amber-400'
                              : row.rank === 2
                              ? 'text-zinc-200'
                              : row.rank === 3
                              ? 'text-orange-400'
                              : 'text-zinc-500'
                          }`}
                        >
                          #{row.rank}
                        </span>
                        <span
                          className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                            row.isOnline ? 'bg-emerald-400' : 'bg-zinc-600'
                          }`}
                          title={row.isOnline ? 'Đang trực tuyến' : 'Ngoại tuyến'}
                        />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-white">
                            {row.displayName}
                          </div>
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="font-bold" style={{ color: row.tierColor }}>
                              {row.tierName}
                            </span>
                            <span className="text-zinc-500">@{row.username}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-right font-mono-nums shrink-0">
                        <div>
                          <div className="font-bold text-amber-400">{row.rankPoints.toLocaleString()}</div>
                          <div className="text-[10px] text-zinc-500">RP</div>
                        </div>
                        <div className="hidden sm:block">
                          <div className="font-semibold text-white">{row.booyahs}</div>
                          <div className="text-[10px] text-zinc-500">Booyah</div>
                        </div>
                        <div className="hidden sm:block">
                          <div className="font-semibold text-sky-400">{row.csWins}</div>
                          <div className="text-[10px] text-zinc-500">TC</div>
                        </div>
                        <div className="hidden sm:block">
                          <div className="font-semibold text-orange-400">{row.lwWins ?? 0}</div>
                          <div className="text-[10px] text-zinc-500">LC</div>
                        </div>
                        <div>
                          <div className="font-semibold text-emerald-400">{row.totalKills}</div>
                          <div className="text-[10px] text-zinc-500">Hạ</div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {lobbyTab === 'armory' && (
            <div className="flex h-full flex-col gap-4 rounded-2xl border border-white/10 bg-zinc-900/90 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div className="flex items-center gap-1.5 rounded-lg bg-zinc-950 p-1">
                  {[
                    { id: 'weapons', label: 'Skin Súng' },
                    { id: 'characters', label: 'Trang Phục' },
                    { id: 'gloo', label: 'Bom Keo' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setArmorySubTab(t.id as typeof armorySubTab)}
                      className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        armorySubTab === t.id
                          ? 'bg-amber-500 text-zinc-950'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onOpenTopUp}
                  className="text-xs font-semibold text-sky-400 hover:underline"
                >
                  + Nạp Kim Cương / Vòng Quay
                </button>
              </div>

              {shopError && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-2 text-xs text-red-300">
                  {shopError}
                </div>
              )}

              {armorySubTab === 'weapons' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {WEAPON_LIST.map((wId) => (
                      <button
                        key={wId}
                        type="button"
                        onClick={() => {
                          setInspectWeapon(wId);
                          setPreviewWeaponSkin(null);
                        }}
                        className={`rounded-lg border px-2 py-2 text-xs font-bold font-display transition-colors ${
                          inspectWeapon === wId
                            ? 'border-amber-500 bg-amber-500/15 text-white'
                            : 'border-white/10 bg-zinc-950 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {WEAPONS[wId].name}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {WEAPON_SKIN_LIST.map((sId) => {
                      const skin = WEAPON_SKINS[sId];
                      const unlocked = (inventory.unlockedWeaponSkins[inspectWeapon] ?? ['default']).includes(sId);
                      const equipped = inventory.equippedWeaponSkins[inspectWeapon] === sId;
                      const isPreviewing = activeWeaponSkin === sId;

                      return (
                        <div
                          key={sId}
                          onClick={() => setPreviewWeaponSkin(sId)}
                          className={`cursor-pointer rounded-xl border p-3.5 transition-colors ${
                            isPreviewing
                              ? 'border-amber-500 bg-zinc-950'
                              : 'border-white/10 bg-zinc-950/75 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className="h-4 w-4 rounded-full border border-white/20 shrink-0"
                              style={{ backgroundColor: skin.previewHex }}
                            />
                            <div>
                              <div className="font-display text-sm font-bold text-white">{skin.name}</div>
                              <div className="text-[11px] text-zinc-400">
                                {skin.rarity}
                                {skin.damageBonusPct > 0 && ` · +${skin.damageBonusPct}% Sát thương`}
                              </div>
                            </div>
                          </div>

                          <p className="mt-2 text-[11px] text-zinc-400">{skin.description}</p>

                          <div className="mt-3 flex items-center gap-2">
                            {unlocked ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleBuyOrEquipWeaponSkin(inspectWeapon, sId, 'diamonds');
                                }}
                                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold ${
                                  equipped
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                                }`}
                              >
                                {equipped ? (
                                  <>
                                    <Check className="h-3.5 w-3.5" />
                                    <span>Đang trang bị</span>
                                  </>
                                ) : (
                                  <span>Trang bị</span>
                                )}
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleBuyOrEquipWeaponSkin(inspectWeapon, sId, 'diamonds');
                                  }}
                                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-500 py-1.5 text-xs font-bold text-zinc-950 hover:bg-sky-400"
                                >
                                  <Gem className="h-3.5 w-3.5" />
                                  <span className="font-mono-nums">{skin.priceDiamonds}</span>
                                </button>
                                {skin.priceGold > 0 && (
                                  <button
                                    type="button"
                                    disabled={inventory.gold < skin.priceGold}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleBuyOrEquipWeaponSkin(inspectWeapon, sId, 'gold');
                                    }}
                                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/25 disabled:opacity-40"
                                  >
                                    <Coins className="h-3.5 w-3.5" />
                                    <span className="font-mono-nums">{skin.priceGold}</span>
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {armorySubTab === 'characters' && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {CHAR_SKIN_LIST.map((cId) => {
                    const c = CHARACTER_SKINS[cId];
                    const unlocked = inventory.unlockedCharacters.includes(cId);
                    const equipped = inventory.equippedCharacter === cId;

                    return (
                      <div
                        key={cId}
                        onClick={() => setPreviewChar(cId)}
                        className={`cursor-pointer rounded-xl border p-3.5 transition-colors ${
                          activeCharSkin === cId
                            ? 'border-amber-500 bg-zinc-950'
                            : 'border-white/10 bg-zinc-950/75 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-4 w-4 rounded-full border border-white/25 shrink-0"
                            style={{ backgroundColor: c.previewHex }}
                          />
                          <div>
                            <div className="font-display text-sm font-bold text-white">{c.name}</div>
                            <div className="text-[11px] text-zinc-400">{c.rarity}</div>
                          </div>
                        </div>
                        <p className="mt-2 text-[11px] text-zinc-400">{c.description}</p>

                        <div className="mt-3 flex items-center gap-2">
                          {unlocked ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleBuyOrEquipCharacter(cId, 'diamonds');
                              }}
                              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold ${
                                equipped
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                              }`}
                            >
                              {equipped ? 'Đang mặc' : 'Mặc ngay'}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleBuyOrEquipCharacter(cId, 'diamonds');
                                }}
                                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-500 py-1.5 text-xs font-bold text-zinc-950 hover:bg-sky-400"
                              >
                                <Gem className="h-3.5 w-3.5" />
                                <span className="font-mono-nums">{c.priceDiamonds}</span>
                              </button>
                              {c.priceGold > 0 && (
                                <button
                                  type="button"
                                  disabled={inventory.gold < c.priceGold}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleBuyOrEquipCharacter(cId, 'gold');
                                  }}
                                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 py-1.5 text-xs font-bold text-amber-300 disabled:opacity-40"
                                >
                                  <Coins className="h-3.5 w-3.5" />
                                  <span className="font-mono-nums">{c.priceGold}</span>
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {armorySubTab === 'gloo' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {GLOO_SKIN_LIST.map((gId) => {
                    const g = GLOO_SKINS[gId];
                    const unlocked = inventory.unlockedGlooSkins.includes(gId);
                    const equipped = inventory.equippedGloo === gId;

                    return (
                      <div
                        key={gId}
                        className="flex flex-col justify-between rounded-xl border border-white/10 bg-zinc-950/85 p-4"
                      >
                        <div>
                          <div
                            className="mb-3 flex h-14 w-full items-end justify-between rounded-lg border border-white/15 p-2"
                            style={{
                              background: `linear-gradient(135deg, ${g.previewHex}48, ${g.previewHex}14)`,
                            }}
                          >
                            <span className="rounded bg-zinc-950/75 px-2 py-0.5 font-mono-nums text-[10px] font-bold text-zinc-200">
                              {g.hp} HP
                            </span>
                          </div>
                          <div className="font-display text-sm font-bold text-white">{g.name}</div>
                          <p className="mt-1 text-[11px] text-zinc-400">{g.description}</p>
                        </div>

                        <div className="mt-4 flex items-center gap-2">
                          {unlocked ? (
                            <button
                              type="button"
                              onClick={() => handleBuyOrEquipGloo(gId, 'diamonds')}
                              className={`w-full rounded-lg py-2 text-xs font-bold ${
                                equipped
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                              }`}
                            >
                              {equipped ? 'Đang trang bị' : 'Trang bị'}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleBuyOrEquipGloo(gId, 'diamonds')}
                                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-500 py-2 text-xs font-bold text-zinc-950 hover:bg-sky-400"
                              >
                                <Gem className="h-3.5 w-3.5" />
                                <span className="font-mono-nums">{g.priceDiamonds}</span>
                              </button>
                              {g.priceGold > 0 && (
                                <button
                                  type="button"
                                  disabled={inventory.gold < g.priceGold}
                                  onClick={() => handleBuyOrEquipGloo(gId, 'gold')}
                                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/25 disabled:opacity-40"
                                >
                                  <Coins className="h-3.5 w-3.5" />
                                  <span className="font-mono-nums">{g.priceGold}</span>
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {lobbyTab === 'graphics' && (
            <div className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-zinc-900/90 p-6">
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">
                      Cấu Hình Đồ Họa 3D & FPS Cao
                    </h2>
                    <p className="text-xs text-zinc-400">
                      Tối ưu cho màn hình 60Hz–144Hz hoặc máy cấu hình mạnh
                    </p>
                  </div>
                  <Cpu className="h-5 w-5 text-emerald-400" />
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {[
                    {
                      id: 'fps_max' as const,
                      title: 'Mượt (Max FPS)',
                      desc: 'Tắt bóng đổ nặng, ưu tiên FPS tối đa.',
                    },
                    {
                      id: 'high' as const,
                      title: 'Cao (120 FPS)',
                      desc: 'Bóng đổ sắc nét 1024px, độ phân giải 1.5x.',
                    },
                    {
                      id: 'ultra' as const,
                      title: 'Siêu Nét (Ultra)',
                      desc: 'Bóng 2048px PCFSoft, ánh sáng nổ súng & 2x Retina.',
                    },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => applyPreset(item.id)}
                      className={`rounded-xl border p-3.5 text-left transition-colors ${
                        settings.graphics.preset === item.id
                          ? 'border-emerald-400 bg-emerald-500/15 text-white'
                          : 'border-white/10 bg-zinc-950/80 text-zinc-300 hover:border-white/25'
                      }`}
                    >
                      <div className="font-display text-sm font-bold">{item.title}</div>
                      <div className="mt-1 text-[11px] text-zinc-400">{item.desc}</div>
                    </button>
                  ))}
                </div>

                <div className="space-y-3.5 rounded-xl border border-white/10 bg-zinc-950/80 p-4 text-xs">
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
                              : 'bg-zinc-900 text-zinc-400 hover:text-white'
                          }`}
                        >
                          {fps === 0 ? 'Không giới hạn' : `${fps} FPS`}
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
                              : 'bg-zinc-900 text-zinc-400 hover:text-white'
                          }`}
                        >
                          {scale}x
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-zinc-300">Chất lượng bóng đổ 3D</span>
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
                              : 'bg-zinc-900 text-zinc-400 hover:text-white'
                          }`}
                        >
                          {sh.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="font-medium text-zinc-300">Hiển thị bộ đếm FPS khi đấu</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          graphics: {
                            ...settings.graphics,
                            showFps: !settings.graphics.showFps,
                          },
                        })
                      }
                      className={`rounded-md px-3 py-1.5 font-bold ${
                        settings.graphics.showFps
                          ? 'bg-emerald-500 text-zinc-950'
                          : 'bg-zinc-900 text-zinc-400'
                      }`}
                    >
                      {settings.graphics.showFps ? 'Đang bật' : 'Đang tắt'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="font-medium text-zinc-300">Ánh sáng chớp nòng súng (Dynamic Light)</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          graphics: {
                            ...settings.graphics,
                            dynamicMuzzleLight: !settings.graphics.dynamicMuzzleLight,
                          },
                        })
                      }
                      className={`rounded-md px-3 py-1.5 font-bold ${
                        settings.graphics.dynamicMuzzleLight
                          ? 'bg-emerald-500 text-zinc-950'
                          : 'bg-zinc-900 text-zinc-400'
                      }`}
                    >
                      {settings.graphics.dynamicMuzzleLight ? 'Đang bật' : 'Đang tắt'}
                    </button>
                  </div>

                  <div className="border-t border-white/10 pt-3">
                    <SensitivityPanel
                      settings={settings}
                      onUpdateSettings={onUpdateSettings}
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onStartMatch}
                  className="font-display flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-zinc-950 hover:bg-amber-400"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>VÀO TRẬN NGAY</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </main>

      <footer className="relative z-10 flex items-center justify-between border-t border-white/10 px-6 py-3 text-xs text-zinc-500 lg:px-10">
        <span>FIREZONE Battle Royale 3D</span>
        <span className="flex items-center gap-2">
          <Shield className="h-3.5 w-3.5 text-sky-400" />
          <span>Hạ gục đối thủ & Booyah nhận thêm Vàng mở khóa Skin</span>
        </span>
      </footer>

      {showGuide && (
        <BeginnerGuideModal
          onClose={() => setShowGuide(false)}
          onStartMatch={onStartMatch}
          onOpenTactics={() => setLobbyTab('tactics')}
          onOpenWardrobe={() => {
            setLobbyTab('armory');
            setArmorySubTab('characters');
          }}
        />
      )}

      {showMyAccount && authUser && authToken && (
        <MyAccountModal
          authToken={authToken}
          authUser={authUser}
          onSyncSession={(nextToken, nextUser) => {
            if (onSyncSession) onSyncSession(nextToken, nextUser);
            else onSyncUser(nextUser);
          }}
          onLogout={onLogout}
          onClose={() => setShowMyAccount(false)}
        />
      )}
    </div>
  );
}
