import {
  DEFAULT_TACTICAL_LOADOUT,
  type ActiveCharacterId,
  type PassiveCharacterId,
  type TacticalLoadout,
} from './characters.ts';

export type { ActiveCharacterId, PassiveCharacterId, TacticalLoadout };
export { DEFAULT_TACTICAL_LOADOUT };

export type WeaponId =
  | 'scar'
  | 'ak47'
  | 'm4a1'
  | 'groza'
  | 'mp40'
  | 'ump'
  | 'vector'
  | 'awm'
  | 'm1887'
  | 'm1014';

export type WeaponSkinId =
  | 'default'
  | 'dragon_fire'
  | 'frost_viper'
  | 'royal_gold'
  | 'shadow_void'
  | 'cyber_neon'
  | 'crimson_sakura'
  | 'magma_core'
  | 'emerald_cobra'
  | 'angelic_wing'
  | 'gold_lightning'
  | 'blood_moon'
  | 'titanium_spec'
  | 'obsidian_dragon'
  | 'aurora_mythic'
  | 'celestial_ember'
  | 'admin_sovereign';

export type CharacterSkinId =
  | 'street_panda'
  | 'storm_trooper'
  | 'night_knight'
  | 'arctic_ops'
  | 'golden_emperor'
  | 'cyber_reaper'
  | 'crimson_samurai'
  | 'obsidian_phantom'
  | 'phoenix_lord'
  | 'shadow_ninja'
  | 'electric_titan'
  | 'inferno_demon'
  | 'ice_valkyrie'
  | 'delta_commander'
  | 'ghost_operator'
  | 'crimson_valkyrie'
  | 'titanium_mech'
  | 'solar_sovereign'
  | 'apex_assassin'
  | 'urban_runner'
  | 'desert_rebel'
  | 'cyber_panda'
  | 'shadow_ronin'
  | 'frost_emperor'
  | 'alok_admin';

export type GlooSkinId =
  | 'ice_blue'
  | 'crimson_dragon'
  | 'golden_wall'
  | 'cyber_neon'
  | 'emerald_jade'
  | 'obsidian_titan'
  | 'sakura_storm'
  | 'inferno_lava'
  | 'angelic_crystal'
  | 'cobra_venom'
  | 'thunder_volt'
  | 'blood_moon_wall'
  | 'bunker_steel'
  | 'cosmic_nebula'
  | 'emerald_dragon'
  | 'phoenix_aegis';

export type GameMode = 'br' | 'cs' | 'lw';
export type TeamSide = 'blue' | 'red';
export type CsPhase = 'buy' | 'fight' | 'round_end' | 'match_end';
export type DifficultyLevel = 'normal' | 'pro';
export type GraphicsPreset = 'fps_max' | 'high' | 'ultra';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  category: 'Súng Trường' | 'Tiểu Liên' | 'Súng Ngắm' | 'Shotgun';
  damage: number;
  headshotMult: number;
  fireRateMs: number;
  magSize: number;
  reserveMax: number;
  reloadMs: number;
  range: number;
  baseSpread: number;
  adsSpread: number;
  recoilPitch: number;
  automatic: boolean;
  pellets: number;
  adsFov: number;
  accentHex: string;
  csPrice: number;
  description: string;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  scar: {
    id: 'scar',
    name: 'SCAR-L',
    category: 'Súng Trường',
    damage: 28,
    headshotMult: 2.35,
    fireRateMs: 112,
    magSize: 30,
    reserveMax: 150,
    reloadMs: 1500,
    range: 185,
    baseSpread: 0.02,
    adsSpread: 0.0035,
    recoilPitch: 0.013,
    automatic: true,
    pellets: 1,
    adsFov: 44,
    accentHex: '#f59e0b',
    csPrice: 1200,
    description: 'Cân bằng hoàn hảo, độ giật êm, hiệu quả ở mọi cự ly.',
  },
  ak47: {
    id: 'ak47',
    name: 'AK-47',
    category: 'Súng Trường',
    damage: 36,
    headshotMult: 2.45,
    fireRateMs: 132,
    magSize: 30,
    reserveMax: 150,
    reloadMs: 1650,
    range: 195,
    baseSpread: 0.025,
    adsSpread: 0.005,
    recoilPitch: 0.02,
    automatic: true,
    pellets: 1,
    adsFov: 44,
    accentHex: '#ef4444',
    csPrice: 1400,
    description: 'Uy lực đạn 7.62mm cực mạnh, xuyên giáp và phá Bom Keo nhanh.',
  },
  m4a1: {
    id: 'm4a1',
    name: 'M4A1',
    category: 'Súng Trường',
    damage: 29,
    headshotMult: 2.4,
    fireRateMs: 105,
    magSize: 32,
    reserveMax: 160,
    reloadMs: 1420,
    range: 205,
    baseSpread: 0.016,
    adsSpread: 0.0028,
    recoilPitch: 0.01,
    automatic: true,
    pellets: 1,
    adsFov: 42,
    accentHex: '#60a5fa',
    csPrice: 1300,
    description: 'Súng trường tầm xa siêu ổn định, tâm cực nhỏ khi bật ngắm.',
  },
  groza: {
    id: 'groza',
    name: 'GROZA',
    category: 'Súng Trường',
    damage: 38,
    headshotMult: 2.5,
    fireRateMs: 102,
    magSize: 30,
    reserveMax: 150,
    reloadMs: 1550,
    range: 210,
    baseSpread: 0.018,
    adsSpread: 0.0032,
    recoilPitch: 0.014,
    automatic: true,
    pellets: 1,
    adsFov: 42,
    accentHex: '#fbbf24',
    csPrice: 2200,
    description: 'Vũ khí hòm thính thượng hạng: sát thương khủng và tốc bắn cao.',
  },
  mp40: {
    id: 'mp40',
    name: 'MP40',
    category: 'Tiểu Liên',
    damage: 21,
    headshotMult: 2.1,
    fireRateMs: 65,
    magSize: 32,
    reserveMax: 192,
    reloadMs: 1300,
    range: 95,
    baseSpread: 0.028,
    adsSpread: 0.01,
    recoilPitch: 0.009,
    automatic: true,
    pellets: 1,
    adsFov: 52,
    accentHex: '#06b6d4',
    csPrice: 1500,
    description: 'Tốc độ xả đạn siêu nhanh, thống trị giao tranh tầm gần.',
  },
  ump: {
    id: 'ump',
    name: 'UMP',
    category: 'Tiểu Liên',
    damage: 25,
    headshotMult: 2.2,
    fireRateMs: 88,
    magSize: 35,
    reserveMax: 175,
    reloadMs: 1400,
    range: 112,
    baseSpread: 0.021,
    adsSpread: 0.006,
    recoilPitch: 0.01,
    automatic: true,
    pellets: 1,
    adsFov: 48,
    accentHex: '#38bdf8',
    csPrice: 1100,
    description: 'Tiểu liên chiến thuật giảm thanh, xuyên giáp tốt ở tầm trung.',
  },
  vector: {
    id: 'vector',
    name: 'VECTOR',
    category: 'Tiểu Liên',
    damage: 20,
    headshotMult: 2.15,
    fireRateMs: 56,
    magSize: 28,
    reserveMax: 196,
    reloadMs: 1180,
    range: 82,
    baseSpread: 0.027,
    adsSpread: 0.009,
    recoilPitch: 0.008,
    automatic: true,
    pellets: 1,
    adsFov: 52,
    accentHex: '#c084fc',
    csPrice: 1350,
    description: 'Tốc độ bắn nhanh nhất game, cơ động cao khi áp sát đối thủ.',
  },
  awm: {
    id: 'awm',
    name: 'AWM',
    category: 'Súng Ngắm',
    damage: 120,
    headshotMult: 2.45,
    fireRateMs: 1000,
    magSize: 5,
    reserveMax: 25,
    reloadMs: 2050,
    range: 340,
    baseSpread: 0.04,
    adsSpread: 0.0003,
    recoilPitch: 0.045,
    automatic: false,
    pellets: 1,
    adsFov: 20,
    accentHex: '#10b981',
    csPrice: 2400,
    description: 'Sát thương chí mạng tầm xa với ống ngắm 4x chuẩn xác.',
  },
  m1887: {
    id: 'm1887',
    name: 'M1887',
    category: 'Shotgun',
    damage: 23,
    headshotMult: 1.75,
    fireRateMs: 400,
    magSize: 2,
    reserveMax: 24,
    reloadMs: 1400,
    range: 42,
    baseSpread: 0.068,
    adsSpread: 0.045,
    recoilPitch: 0.036,
    automatic: false,
    pellets: 8,
    adsFov: 54,
    accentHex: '#f97316',
    csPrice: 1800,
    description: '2 viên nòng đôi huyền thoại, hạ gục mục tiêu cận chiến tức thì.',
  },
  m1014: {
    id: 'm1014',
    name: 'M1014',
    category: 'Shotgun',
    damage: 19,
    headshotMult: 1.7,
    fireRateMs: 320,
    magSize: 6,
    reserveMax: 36,
    reloadMs: 1850,
    range: 38,
    baseSpread: 0.078,
    adsSpread: 0.05,
    recoilPitch: 0.03,
    automatic: false,
    pellets: 7,
    adsFov: 54,
    accentHex: '#fb7185',
    csPrice: 1600,
    description: 'Shotgun bán tự động 6 viên liên tiếp, áp đảo trong nhà và cận chiến.',
  },
};

export const ALL_WEAPON_IDS: WeaponId[] = [
  'scar',
  'ak47',
  'm4a1',
  'groza',
  'mp40',
  'ump',
  'vector',
  'awm',
  'm1887',
  'm1014',
];

export const LONE_WOLF_WEAPONS: WeaponId[] = [
  'ak47',
  'scar',
  'm4a1',
  'groza',
  'mp40',
  'ump',
  'vector',
  'awm',
  'm1887',
  'm1014',
];

export interface WeaponSlotState {
  weaponId: WeaponId;
  mag: number;
  reserve: number;
}

export interface KillFeedItem {
  id: number;
  killer: string;
  victim: string;
  weaponName: string;
  headshot: boolean;
  isPlayerKiller: boolean;
  isPlayerVictim: boolean;
  timestamp: number;
}

export interface FloatingDamage {
  id: number;
  x: number;
  y: number;
  amount: number;
  headshot: boolean;
  armorHit: boolean;
  createdAt: number;
}

export interface MinimapBlip {
  x: number;
  z: number;
  type: 'loot' | 'gunfire' | 'drop' | 'ally' | 'enemy_human';
}

export interface DamageIndicator {
  id: number;
  angleDeg: number; // 0 = front (top of crosshair ring), +90 = right, 180 = behind, -90 = left
  isHit: boolean;   // true = shot hit player, false = enemy shot nearby toward player
  isHead: boolean;
  createdAt: number;
  label: string;
}

export interface HudSnapshot {
  mode: GameMode;
  fps: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  aliveCount: number;
  totalSurvivors: number;
  kills: number;
  headshots: number;
  damageDealt: number;
  medkits: number;
  glooWalls: number;
  activeSlot: 0 | 1;
  slots: [WeaponSlotState | null, WeaponSlotState | null];
  isReloading: boolean;
  reloadProgress: number;
  isHealing: boolean;
  healProgress: number;
  isAds: boolean;
  isCrouching: boolean;
  isTargetLocked: boolean;
  autoSprintOn: boolean;
  crosshairSpread: number;
  hitmarkerTime: number;
  hitmarkerHeadshot: boolean;
  zonePhase: number;
  zoneTimerSec: number;
  isOutsideZone: boolean;
  zoneCenter: { x: number; z: number };
  zoneRadius: number;
  nextZoneCenter: { x: number; z: number };
  nextZoneRadius: number;
  playerPos: { x: number; z: number; yaw: number };
  nearbyLootLabel: string | null;
  killFeed: KillFeedItem[];
  minimapBlips: MinimapBlip[];
  pointerLocked: boolean;
  matchStatus: 'playing' | 'booyah' | 'eliminated';
  placement: number;
  eliminatedBy: string | null;
  survivalTimeSec: number;
  locationName: string;
  // Multiplayer presence
  mpConnected: boolean;
  onlineCount: number;
  humanCountInRoom: number;
  // Clash Squad (Tử Chiến 4v4)
  csRound: number;
  csBlueScore: number;
  csRedScore: number;
  csBlueAlive: number;
  csRedAlive: number;
  csPhase: CsPhase;
  csCash: number;
  csTimerSec: number;
  csMyTeam: TeamSide;
  csLastRoundWinner: TeamSide | null;
  // Lone Wolf (Lang Chiến 1v1)
  lwRound?: number;
  lwMyScore?: number;
  lwEnemyScore?: number;
  lwPhase?: CsPhase;
  lwTimerSec?: number;
  lwPicker?: 'player' | 'enemy';
  lwWeaponChoices?: WeaponId[];
  lwSelectedGuns?: [WeaponId, WeaponId];
  lwLastRoundWinner?: TeamSide | null;
  isAdminInfinite?: boolean;
  playerElevation?: number;
  rankPointsDelta?: number;
  brCoins?: number;
  brShopOpen?: boolean;
  roomCode?: string;
  noBots?: boolean;
  killStreak?: number;
  lastKillBanner?: {
    id: number;
    victim: string;
    weaponName: string;
    headshot: boolean;
    streak: number;
    finisherLabel: string;
    timestamp: number;
  } | null;
  // Tactical Character Skill HUD
  activeSkillId?: ActiveCharacterId;
  activeSkillName?: string;
  activeSkillActive?: boolean;
  activeSkillRemainSec?: number;
  activeSkillCdSec?: number;
  activeSkillCdMaxSec?: number;
  activeSkillStealth?: boolean;
  equippedPassives?: [PassiveCharacterId, PassiveCharacterId, PassiveCharacterId];
  damageIndicators?: DamageIndicator[];
}

export interface FriendEntry {
  id: string;
  username: string;
  displayName: string;
  characterSkin: CharacterSkinId;
  rankPoints: number;
  tierName: string;
  tierColor: string;
  isOnline: boolean;
  mode: GameMode | 'lobby';
  roomCode?: string;
}

export interface FriendRequestEntry {
  id: string;
  fromUserId: string;
  toUserId: string;
  username: string;
  displayName: string;
  characterSkin: CharacterSkinId;
  rankPoints: number;
  tierName: string;
  tierColor: string;
  direction: 'in' | 'out';
  createdAt: number;
}

export interface OnlinePlayerSummary {
  id: string;
  username: string;
  displayName: string;
  characterSkin: CharacterSkinId;
  rankPoints: number;
  tierName: string;
  tierColor: string;
  mode: GameMode | 'lobby';
  roomCode?: string;
  isFriend: boolean;
  requestPending?: 'in' | 'out';
}

export interface MatchInvite {
  id: string;
  fromUserId: string;
  fromName: string;
  mode: GameMode;
  roomCode: string;
  createdAt: number;
}

export interface RoomSummary {
  roomCode: string;
  mode: GameMode;
  hostName: string;
  hostUserId?: string;
  playerCount: number;
  maxPlayers: number;
  createdAt: number;
  noBots?: boolean;
}

export interface CareerStats {
  matchesPlayed: number;
  booyahs: number;
  totalKills: number;
  totalHeadshots: number;
  bestPlacement: number;
  rankPoints: number;
  csMatches: number;
  csWins: number;
  csKills: number;
  lwMatches: number;
  lwWins: number;
  lwKills: number;
}

export type RankTierId =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'heroic'
  | 'master'
  | 'grandmaster';

export interface RankTierInfo {
  id: RankTierId;
  name: string;
  englishName: string;
  shortName: string;
  colorHex: string;
  minRp: number;
  nextRp: number;
  subTiers: number; // e.g., 3 for Đồng I-III, 4 for Vàng I-IV, 5 for Cao Thủ/Heroic, 0 for Grandmaster
  rewardGold: number; // Strictly NO diamonds in rank rewards!
  rewardLabel: string;
  rewardWeapon?: { weaponId: WeaponId; skinId: WeaponSkinId; label: string };
  rewardCharacter?: { skinId: CharacterSkinId; label: string };
  rewardGloo?: { skinId: GlooSkinId; label: string };
}

// Exact Free Fire Rank Progression (STRICTLY ZERO DIAMONDS in rewards)
export const ADMIN_MIN_RANK_POINTS = 9999;

export const RANK_TIERS: RankTierInfo[] = [
  {
    id: 'bronze',
    name: 'Đồng',
    englishName: 'Bronze',
    shortName: 'Đồng',
    colorHex: '#cd7f32',
    minRp: 0,
    nextRp: 1300,
    subTiers: 3,
    rewardGold: 500,
    rewardLabel: '500 Vàng',
  },
  {
    id: 'silver',
    name: 'Bạc',
    englishName: 'Silver',
    shortName: 'Bạc',
    colorHex: '#cbd5e1',
    minRp: 1300,
    nextRp: 1600,
    subTiers: 3,
    rewardGold: 900,
    rewardLabel: '900 Vàng',
  },
  {
    id: 'gold',
    name: 'Vàng',
    englishName: 'Gold',
    shortName: 'Vàng',
    colorHex: '#facc15',
    minRp: 1600,
    nextRp: 2100,
    subTiers: 4,
    rewardGold: 1500,
    rewardLabel: '1.500 Vàng + Skin M4A1 Titan Đặc Nhiệm',
    rewardWeapon: { weaponId: 'm4a1', skinId: 'titanium_spec', label: 'M4A1 Titan Đặc Nhiệm' },
  },
  {
    id: 'platinum',
    name: 'Bạch Kim',
    englishName: 'Platinum',
    shortName: 'Bạch Kim',
    colorHex: '#38bdf8',
    minRp: 2100,
    nextRp: 2700,
    subTiers: 4,
    rewardGold: 2200,
    rewardLabel: '2.200 Vàng + Trang phục Đặc Nhiệm Băng Giá',
    rewardCharacter: { skinId: 'arctic_ops', label: 'Đặc Nhiệm Băng Giá' },
  },
  {
    id: 'diamond',
    name: 'Kim Cương',
    englishName: 'Diamond',
    shortName: 'Kim Cương',
    colorHex: '#818cf8',
    minRp: 2700,
    nextRp: 3200,
    subTiers: 4,
    rewardGold: 3200,
    rewardLabel: '3.200 Vàng + Bom Keo Ngọc Lục Bảo',
    rewardGloo: { skinId: 'emerald_jade', label: 'Bom Keo Ngọc Lục Bảo' },
  },
  {
    id: 'heroic',
    name: 'Huyền Thoại',
    englishName: 'Heroic',
    shortName: 'Huyền Thoại',
    colorHex: '#f97316',
    minRp: 3200,
    nextRp: 4000,
    subTiers: 5,
    rewardGold: 4500,
    rewardLabel: '4.500 Vàng + Skin AK-47 Huyết Nguyệt',
    rewardWeapon: { weaponId: 'ak47', skinId: 'blood_moon', label: 'AK-47 Huyết Nguyệt' },
  },
  {
    id: 'master',
    name: 'Cao Thủ',
    englishName: 'Master',
    shortName: 'Cao Thủ',
    colorHex: '#ec4899',
    minRp: 4000,
    nextRp: 5000,
    subTiers: 0,
    rewardGold: 6500,
    rewardLabel: '6.500 Vàng + Trang phục Hiệp Sĩ Bóng Đêm',
    rewardCharacter: { skinId: 'night_knight', label: 'Hiệp Sĩ Bóng Đêm' },
  },
  {
    id: 'grandmaster',
    name: 'Thách Đấu (Grandmaster)',
    englishName: 'Grandmaster',
    shortName: 'Thách Đấu',
    colorHex: '#ef4444',
    minRp: 5000,
    nextRp: 10000,
    subTiers: 0,
    rewardGold: 10000,
    rewardLabel: '10.000 Vàng + Trang phục Hắc Hoàng Đế + Huy hiệu Grandmaster',
    rewardCharacter: { skinId: 'obsidian_phantom', label: 'Hắc Hoàng Đế' },
  },
];

export function getRankTier(rp: number): RankTierInfo {
  let tier = RANK_TIERS[0];
  for (const t of RANK_TIERS) {
    if (rp >= t.minRp) tier = t;
  }
  return tier;
}

const ROMAN_SUB_TIERS = ['I', 'II', 'III', 'IV', 'V'];

export function getRankSubTier(rp: number): string {
  const tier = getRankTier(rp);
  if (tier.subTiers <= 0) return tier.name;
  const span = Math.max(1, tier.nextRp - tier.minRp);
  const progress = Math.min(0.999, Math.max(0, (rp - tier.minRp) / span));
  const idx = Math.min(tier.subTiers - 1, Math.floor(progress * tier.subTiers));
  return `${tier.name} ${ROMAN_SUB_TIERS[idx] ?? ''}`.trim();
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  displayName: string;
  username: string;
  characterSkin: CharacterSkinId;
  rankPoints: number;
  tierName: string;
  tierColor: string;
  booyahs: number;
  totalKills: number;
  headshotRate: number;
  csWins: number;
  csKills: number;
  lwWins?: number;
  lwKills?: number;
  isOnline: boolean;
}

export interface GraphicsSettings {
  preset: GraphicsPreset;
  targetFps: 60 | 120 | 0; // 0 = Unlimited (VSync / Max)
  renderScale: 1 | 1.5 | 2;
  shadows: 'off' | 'medium' | 'ultra';
  showFps: boolean;
  dynamicMuzzleLight: boolean;
}

export interface FreeFireSensitivity {
  general: number;   // Nhìn xung quanh (0–200)
  redDot: number;    // Red Dot (0–200)
  scope2x: number;   // 2x Scope (0–200)
  scope4x: number;   // 4x Scope (0–200)
  awmScope: number;  // AWM Scope (0–200)
  freeLook: number;  // Nhìn tự do / Kéo dọc (0–200)
}

export const DEFAULT_FF_SENSITIVITY: FreeFireSensitivity = {
  general: 100,
  redDot: 85,
  scope2x: 75,
  scope4x: 65,
  awmScope: 45,
  freeLook: 90,
};

export type KillEffectId =
  | 'classic'
  | 'dragon_burst'
  | 'lightning_strike'
  | 'sakura_storm'
  | 'void_blackhole';

export type HealEffectId =
  | 'green_pulse'
  | 'alok_dj'
  | 'golden_lotus'
  | 'violet_aura';

export type EmoteStyleId =
  | 'dj_drop'
  | 'victory_fist'
  | 'salute_king'
  | 'dark_throne';

export type SniperFireMode = 'normal' | 'hold_to_scope' | 'auto_scope';
export type AimPrecisionMode = 'default' | 'precise_scope' | 'full_control';
export type LeftFireButtonMode = 'always' | 'scope_only' | 'off';
export type HudStyleChoice = 'classic' | 'new';
export type CrosshairStyleChoice = 'classic' | 'dot' | 'new';
export type VisualDamageStyle = 'classic' | 'dark' | 'no_blood';
export type AutoPickupSpeed = 'default' | 'fast';

export interface GameSettings {
  mode: GameMode;
  sensitivity: number;
  adsSensitivity?: number;
  ffSensitivity?: FreeFireSensitivity;
  soundEnabled: boolean;
  volumeMaster?: number;
  volumeSfx?: number;
  difficulty: DifficultyLevel;
  touchControls: boolean;
  preferredStarter: WeaponId;
  aimAssist: boolean;
  aimAssistStrength?: number;
  aimPrecision?: AimPrecisionMode;
  sniperFireMode?: SniperFireMode;
  sniperAutoScope?: boolean;
  sniperAutoAim?: boolean;
  leftFireButton?: LeftFireButtonMode;
  quickWeaponSwitch?: boolean;
  quickReload?: boolean;
  autoReload?: boolean;
  glooSmartCast?: boolean;
  autoMedkitCancel?: boolean;
  autoSprint: boolean;
  autoPickup: boolean;
  autoPickupSpeed?: AutoPickupSpeed;
  autoPickupArmor?: boolean;
  autoPickupMedkits?: boolean;
  autoPickupGloo?: boolean;
  autoPickupAmmo?: boolean;
  crosshairStyle?: CrosshairStyleChoice;
  damageIndicator?: HudStyleChoice;
  hitmarkerStyle?: HudStyleChoice;
  visualEffect?: VisualDamageStyle;
  killEffect?: KillEffectId;
  healEffect?: HealEffectId;
  emoteStyle?: EmoteStyleId;
  graphics: GraphicsSettings;
  tactical?: TacticalLoadout;
}

export interface TransactionRecord {
  id: string;
  title: string;
  amountLabel: string;
  method: string;
  createdAt: number;
}

export interface PlayerInventory {
  diamonds: number;
  gold: number;
  firstTopUpClaimed: boolean;
  unlockedWeaponSkins: Record<WeaponId, WeaponSkinId[]>;
  equippedWeaponSkins: Record<WeaponId, WeaponSkinId>;
  unlockedCharacters: CharacterSkinId[];
  equippedCharacter: CharacterSkinId;
  unlockedGlooSkins: GlooSkinId[];
  equippedGloo: GlooSkinId;
  claimedRankRewards?: string[];
  transactions: TransactionRecord[];
}

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  authProvider?: 'local' | 'google';
  hasPassword?: boolean;
  passwordUpdatedAt?: number;
  isAdmin?: boolean;
  isInfinite?: boolean;
  inventory: PlayerInventory;
  stats: CareerStats;
  settings?: GameSettings;
}

export interface AdminUserSummary {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  authProvider?: 'local' | 'google';
  diamonds: number;
  gold: number;
  unlockedCount: number;
  rankPoints?: number;
}

export interface BankOption {
  bin: string;
  shortName: string;
  name: string;
}

export interface MerchantConfig {
  bankBin: string;
  bankShortName: string;
  accountNumber: string;
  accountName: string;
}

export type OrderStatus = 'awaiting_payment' | 'pending_review' | 'paid' | 'rejected';

export interface PaymentOrder {
  id: string;
  orderCode: string;
  userId: string;
  username: string;
  packageId: string;
  diamonds: number;
  bonusDiamonds: number;
  amountVnd: number;
  priceVnd: string;
  method: string;
  status: OrderStatus;
  transferNote: string;
  createdAt: number;
  updatedAt: number;
}

export const DEFAULT_CAREER_STATS: CareerStats = {
  matchesPlayed: 0,
  booyahs: 0,
  totalKills: 0,
  totalHeadshots: 0,
  bestPlacement: 33,
  rankPoints: 1000,
  csMatches: 0,
  csWins: 0,
  csKills: 0,
  lwMatches: 0,
  lwWins: 0,
  lwKills: 0,
};

export const DEFAULT_GRAPHICS: GraphicsSettings = {
  preset: 'high',
  targetFps: 120,
  renderScale: 1,
  shadows: 'medium',
  showFps: true,
  dynamicMuzzleLight: true,
};

export const DEFAULT_SETTINGS: GameSettings = {
  mode: 'br',
  sensitivity: 1.0,
  adsSensitivity: 0.6,
  ffSensitivity: DEFAULT_FF_SENSITIVITY,
  soundEnabled: true,
  volumeMaster: 85,
  volumeSfx: 90,
  difficulty: 'normal',
  touchControls: false,
  preferredStarter: 'scar',
  aimAssist: true,
  aimAssistStrength: 75,
  aimPrecision: 'default',
  sniperFireMode: 'hold_to_scope',
  sniperAutoScope: true,
  sniperAutoAim: true,
  leftFireButton: 'always',
  quickWeaponSwitch: true,
  quickReload: true,
  autoReload: true,
  glooSmartCast: true,
  autoMedkitCancel: true,
  autoSprint: true,
  autoPickup: true,
  autoPickupSpeed: 'fast',
  autoPickupArmor: true,
  autoPickupMedkits: true,
  autoPickupGloo: true,
  autoPickupAmmo: true,
  crosshairStyle: 'classic',
  damageIndicator: 'new',
  hitmarkerStyle: 'new',
  visualEffect: 'classic',
  killEffect: 'dragon_burst',
  healEffect: 'alok_dj',
  emoteStyle: 'dj_drop',
  graphics: DEFAULT_GRAPHICS,
  tactical: DEFAULT_TACTICAL_LOADOUT,
};

export const DEFAULT_INVENTORY: PlayerInventory = {
  diamonds: 0,
  gold: 1000,
  firstTopUpClaimed: false,
  unlockedWeaponSkins: {
    scar: ['default'],
    ak47: ['default'],
    m4a1: ['default'],
    groza: ['default'],
    mp40: ['default'],
    ump: ['default'],
    vector: ['default'],
    awm: ['default'],
    m1887: ['default'],
    m1014: ['default'],
  },
  equippedWeaponSkins: {
    scar: 'default',
    ak47: 'default',
    m4a1: 'default',
    groza: 'default',
    mp40: 'default',
    ump: 'default',
    vector: 'default',
    awm: 'default',
    m1887: 'default',
    m1014: 'default',
  },
  unlockedCharacters: ['street_panda', 'storm_trooper', 'urban_runner', 'desert_rebel'],
  equippedCharacter: 'street_panda',
  unlockedGlooSkins: ['ice_blue'],
  equippedGloo: 'ice_blue',
  claimedRankRewards: [],
  transactions: [],
};
