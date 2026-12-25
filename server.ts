import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import QRCode from 'qrcode';
import { WebSocket, WebSocketServer } from 'ws';
import { buildVietQrPayload, VIETNAM_BANKS } from './server/vietqr.ts';
import { CHARACTER_SKINS, GLOO_SKINS, WEAPON_SKINS } from './src/game/skins.ts';
import {
  ADMIN_MIN_RANK_POINTS,
  ALL_WEAPON_IDS,
  DEFAULT_CAREER_STATS,
  DEFAULT_INVENTORY,
  getRankSubTier,
  getRankTier,
  RANK_TIERS,
  WEAPONS,
} from './src/game/types.ts';
import type {
  CareerStats,
  CharacterSkinId,
  FriendEntry,
  FriendRequestEntry,
  GameMode,
  GameSettings,
  GlooSkinId,
  LeaderboardEntry,
  MatchInvite,
  OnlinePlayerSummary,
  PlayerInventory,
  RoomSummary,
  TeamSide,
  WeaponId,
  WeaponSkinId,
} from './src/game/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAIL = 'bot522409@gmail.com';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');
if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid store path configuration');
}

function loadOrCreateSessionSecret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const secretFile = path.resolve(DATA_DIR, '.session-secret');
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = loadOrCreateSessionSecret();

function getFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      if (cfg.projectId) return cfg.projectId;
    }
  } catch {
    // ignore
  }
  return '';
}

const FIREBASE_PROJECT_ID = getFirebaseProjectId();

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getGoogleSecureTokenCerts(forceRefresh = false): Promise<Record<string, string>> {
  if (!forceRefresh && Date.now() < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const resp = await fetch(
        'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
      );
      if (!resp.ok) {
        throw new Error(`Google cert HTTP ${resp.status}`);
      }
      const cacheControl = resp.headers.get('cache-control') || '';
      const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
      const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
      cachedCerts = (await resp.json()) as Record<string, string>;
      certsExpiresAt = Date.now() + Math.max(60, maxAgeSec) * 1000;
      return cachedCerts;
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  // Keep using previously cached valid certs if Google's endpoint blipped briefly
  if (Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  throw lastErr instanceof Error ? lastErr : new Error('Không thể tải khóa xác thực Google.');
}

interface VerifiedGoogleUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

async function verifyFirebaseGoogleIdToken(idToken: string): Promise<VerifiedGoogleUser> {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error('Firebase projectId chưa được cấu hình.');
  }
  const segments = idToken.split('.');
  if (segments.length !== 3) {
    throw new Error('Google ID token không hợp lệ.');
  }
  const [headerB64, payloadB64, sigB64] = segments;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Thuật toán token Google không hợp lệ.');
  }

  let certs = await getGoogleSecureTokenCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    // Handle Google key rotation by forcing one fresh fetch
    certs = await getGoogleSecureTokenCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error('Không tìm thấy chứng chỉ ký Google phù hợp.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = Buffer.from(sigB64, 'base64url');
  if (!verifier.verify(certPem, signature)) {
    throw new Error('Chữ ký xác thực Google không hợp lệ.');
  }

  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Token Google không thuộc ứng dụng này.');
  }
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error('Nguồn phát hành token Google không hợp lệ.');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Thiếu mã định danh Google.');
  }
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Phiên đăng nhập Google đã hết hạn.');
  }
  if (payload.iat && payload.iat > nowSec + 300) {
    throw new Error('Thời gian phát hành token không hợp lệ.');
  }
  if (typeof payload.email !== 'string' || payload.email_verified !== true) {
    throw new Error('Tài khoản Google chưa xác minh email.');
  }

  return {
    uid: payload.sub,
    email: payload.email.trim().toLowerCase(),
    emailVerified: true,
    name: (payload.name || payload.email.split('@')[0] || 'Player').trim().slice(0, 24),
  };
}

interface ServerTopUpPkg {
  id: string;
  diamonds: number;
  bonusDiamonds: number;
  amountVnd: number;
  priceVnd: string;
}

const SERVER_TOP_UP_CATALOG: Record<string, ServerTopUpPkg> = {
  pkg_100: { id: 'pkg_100', diamonds: 100, bonusDiamonds: 10, amountVnd: 20000, priceVnd: '20.000đ' },
  pkg_310: { id: 'pkg_310', diamonds: 310, bonusDiamonds: 40, amountVnd: 50000, priceVnd: '50.000đ' },
  pkg_520: { id: 'pkg_520', diamonds: 520, bonusDiamonds: 80, amountVnd: 100000, priceVnd: '100.000đ' },
  pkg_1060: { id: 'pkg_1060', diamonds: 1060, bonusDiamonds: 180, amountVnd: 200000, priceVnd: '200.000đ' },
  pkg_2180: { id: 'pkg_2180', diamonds: 2180, bonusDiamonds: 420, amountVnd: 500000, priceVnd: '500.000đ' },
  pkg_5600: { id: 'pkg_5600', diamonds: 5600, bonusDiamonds: 1200, amountVnd: 1000000, priceVnd: '1.000.000đ' },
};

interface StoredUser {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  googleUid?: string;
  authProvider: 'local' | 'google';
  passwordHash: string;
  passwordSalt: string;
  passwordUpdatedAt?: number;
  createdAt: number;
  inventory: PlayerInventory;
  stats: CareerStats;
  settings?: GameSettings;
}

export type OrderStatus = 'awaiting_payment' | 'pending_review' | 'paid' | 'rejected';

interface StoredOrder {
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
  qrPayload?: string;
}

interface MerchantConfig {
  bankBin: string;
  bankShortName: string;
  accountNumber: string;
  accountName: string;
}

interface FriendRequestRecord {
  id: string;
  fromUserId: string;
  toUserId: string;
  createdAt: number;
}

interface StoreData {
  merchantConfig: MerchantConfig | null;
  users: Record<string, StoredUser>;
  usernameIndex: Record<string, string>;
  emailIndex: Record<string, string>;
  googleUidIndex: Record<string, string>;
  orders: StoredOrder[];
  friends: Record<string, string[]>;
  friendRequests: FriendRequestRecord[];
}

function defaultStore(): StoreData {
  return {
    merchantConfig: null,
    users: {},
    usernameIndex: {},
    emailIndex: {},
    googleUidIndex: {},
    orders: [],
    friends: {},
    friendRequests: [],
  };
}

function normalizeInventory(inv?: Partial<PlayerInventory>): PlayerInventory {
  const base = structuredClone(DEFAULT_INVENTORY);
  if (!inv) return base;
  const mergedUnlocked = { ...base.unlockedWeaponSkins };
  const mergedEquipped = { ...base.equippedWeaponSkins };
  for (const wId of ALL_WEAPON_IDS) {
    const existingList = inv.unlockedWeaponSkins?.[wId];
    const filteredList = Array.isArray(existingList)
      ? existingList.filter((sId) => WEAPON_SKINS[sId] && !WEAPON_SKINS[sId].adminOnly)
      : [];
    mergedUnlocked[wId] = filteredList.length > 0 ? filteredList : ['default'];
    const existingEq = inv.equippedWeaponSkins?.[wId];
    mergedEquipped[wId] =
      existingEq && WEAPON_SKINS[existingEq] && !WEAPON_SKINS[existingEq].adminOnly
        ? existingEq
        : 'default';
  }
  return {
    ...base,
    ...inv,
    unlockedWeaponSkins: mergedUnlocked,
    equippedWeaponSkins: mergedEquipped,
    unlockedCharacters:
      Array.isArray(inv.unlockedCharacters) && inv.unlockedCharacters.length > 0
        ? Array.from(
            new Set([
              'street_panda',
              'storm_trooper',
              'urban_runner',
              'desert_rebel',
              ...inv.unlockedCharacters.filter(
                (cId) => CHARACTER_SKINS[cId] && !CHARACTER_SKINS[cId].adminOnly
              ),
            ])
          )
        : ['street_panda', 'storm_trooper', 'urban_runner', 'desert_rebel'],
    equippedCharacter:
      inv.equippedCharacter &&
      CHARACTER_SKINS[inv.equippedCharacter] &&
      !CHARACTER_SKINS[inv.equippedCharacter].adminOnly
        ? inv.equippedCharacter
        : 'street_panda',
    unlockedGlooSkins:
      Array.isArray(inv.unlockedGlooSkins) && inv.unlockedGlooSkins.length > 0
        ? inv.unlockedGlooSkins
        : ['ice_blue'],
    equippedGloo: inv.equippedGloo && GLOO_SKINS[inv.equippedGloo] ? inv.equippedGloo : 'ice_blue',
    claimedRankRewards: Array.isArray(inv.claimedRankRewards) ? inv.claimedRankRewards : [],
    transactions: Array.isArray(inv.transactions) ? inv.transactions : [],
  };
}

function normalizeStats(stats?: Partial<CareerStats>): CareerStats {
  return {
    matchesPlayed: Number.isFinite(stats?.matchesPlayed) ? Number(stats!.matchesPlayed) : 0,
    booyahs: Number.isFinite(stats?.booyahs) ? Number(stats!.booyahs) : 0,
    totalKills: Number.isFinite(stats?.totalKills) ? Number(stats!.totalKills) : 0,
    totalHeadshots: Number.isFinite(stats?.totalHeadshots) ? Number(stats!.totalHeadshots) : 0,
    bestPlacement: Number.isFinite(stats?.bestPlacement) ? Number(stats!.bestPlacement) : 33,
    rankPoints: Number.isFinite(stats?.rankPoints) ? Number(stats!.rankPoints) : 1000,
    csMatches: Number.isFinite(stats?.csMatches) ? Number(stats!.csMatches) : 0,
    csWins: Number.isFinite(stats?.csWins) ? Number(stats!.csWins) : 0,
    csKills: Number.isFinite(stats?.csKills) ? Number(stats!.csKills) : 0,
    lwMatches: Number.isFinite(stats?.lwMatches) ? Number(stats!.lwMatches) : 0,
    lwWins: Number.isFinite(stats?.lwWins) ? Number(stats!.lwWins) : 0,
    lwKills: Number.isFinite(stats?.lwKills) ? Number(stats!.lwKills) : 0,
  };
}

function loadStore(): StoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const initial = defaultStore();
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    const users = parsed.users ?? {};
    for (const u of Object.values(users)) {
      u.inventory = normalizeInventory(u.inventory);
      u.stats = normalizeStats(u.stats);
      if (!u.authProvider) u.authProvider = u.googleUid ? 'google' : 'local';
    }
    return {
      ...defaultStore(),
      ...parsed,
      users,
      usernameIndex: parsed.usernameIndex ?? {},
      emailIndex: parsed.emailIndex ?? {},
      googleUidIndex: parsed.googleUidIndex ?? {},
      orders: parsed.orders ?? [],
      friends: parsed.friends ?? {},
      friendRequests: Array.isArray(parsed.friendRequests) ? parsed.friendRequests : [],
    };
  } catch {
    return defaultStore();
  }
}

let store: StoreData = loadStore();

function saveStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = path.resolve(DATA_DIR, 'store.json.tmp');
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) return;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  if (!salt || !expectedHex) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function timingSafeStringMatch(a: string, b: string): boolean {
  const da = crypto.createHash('sha256').update(a).digest();
  const db = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(da, db);
}

interface TokenPayload {
  sub: string;
  role: 'user' | 'admin';
  username: string;
  email?: string;
  emailVerified?: boolean;
  exp: number;
}

function signToken(payload: TokenPayload): string {
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(b64).digest('base64url');
  return `${b64}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [b64, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(b64).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function getEffectiveMerchantConfig(): MerchantConfig | null {
  const envBin = process.env.MERCHANT_BANK_BIN?.trim();
  const envAcc = process.env.MERCHANT_BANK_ACCOUNT?.trim();
  const envName = process.env.MERCHANT_BANK_NAME?.trim();
  if (envBin && envAcc && envName) {
    const foundBank = VIETNAM_BANKS.find((b) => b.bin === envBin);
    return {
      bankBin: envBin,
      bankShortName: foundBank?.shortName ?? 'Bank',
      accountNumber: envAcc,
      accountName: envName.toUpperCase(),
    };
  }
  return store.merchantConfig;
}

const INFINITE_CURRENCY = 999999999;

function getBestWeaponSkinId(): WeaponSkinId {
  if (WEAPON_SKINS.admin_sovereign) return 'admin_sovereign';
  let best: WeaponSkinId = 'default';
  let bestDmg = -1;
  for (const [id, def] of Object.entries(WEAPON_SKINS)) {
    if ((def.damageBonusPct ?? 0) > bestDmg) {
      bestDmg = def.damageBonusPct ?? 0;
      best = id as WeaponSkinId;
    }
  }
  return best;
}

function getBestGlooSkinId(): GlooSkinId {
  let best: GlooSkinId = 'ice_blue';
  let bestHp = -1;
  for (const [id, def] of Object.entries(GLOO_SKINS)) {
    if ((def.hp ?? 0) > bestHp) {
      bestHp = def.hp ?? 0;
      best = id as GlooSkinId;
    }
  }
  return best;
}

function getBestCharacterSkinId(): CharacterSkinId {
  if (CHARACTER_SKINS.alok_admin) return 'alok_admin';
  if (CHARACTER_SKINS.solar_sovereign) return 'solar_sovereign';
  let best: CharacterSkinId = 'storm_trooper';
  let bestPrice = -1;
  for (const [id, def] of Object.entries(CHARACTER_SKINS)) {
    if ((def.priceDiamonds ?? 0) > bestPrice) {
      bestPrice = def.priceDiamonds ?? 0;
      best = id as CharacterSkinId;
    }
  }
  return best;
}

function applyAdminInfiniteLoadout(inv: PlayerInventory): PlayerInventory {
  const normalized = normalizeInventory(inv);
  const allWeaponSkinIds = Object.keys(WEAPON_SKINS) as WeaponSkinId[];
  const bestWeaponSkin = getBestWeaponSkinId();
  const bestGloo = getBestGlooSkinId();
  const bestChar = getBestCharacterSkinId();

  // Admin ALWAYS unlocks every skin and ALWAYS auto-equips the highest-tier best items
  for (const wId of ALL_WEAPON_IDS) {
    normalized.unlockedWeaponSkins[wId] = [...allWeaponSkinIds];
    normalized.equippedWeaponSkins[wId] = bestWeaponSkin;
  }
  normalized.unlockedCharacters = Object.keys(CHARACTER_SKINS) as CharacterSkinId[];
  normalized.equippedCharacter = bestChar;
  normalized.unlockedGlooSkins = Object.keys(GLOO_SKINS) as GlooSkinId[];
  normalized.equippedGloo = bestGloo;
  normalized.diamonds = INFINITE_CURRENCY;
  normalized.gold = INFINITE_CURRENCY;
  return normalized;
}

function isUserAdmin(u: StoredUser): boolean {
  return u.authProvider === 'google' && Boolean(u.email) && u.email?.toLowerCase() === ADMIN_EMAIL;
}

function getEffectiveStats(u: StoredUser): CareerStats {
  const s = normalizeStats(u.stats);
  if (isUserAdmin(u)) {
    s.rankPoints = Math.max(ADMIN_MIN_RANK_POINTS, s.rankPoints);
  }
  return s;
}

function sanitizeUser(u: StoredUser) {
  const admin = isUserAdmin(u);
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    email: u.email,
    authProvider: u.authProvider,
    hasPassword: Boolean(u.passwordHash && u.passwordSalt),
    passwordUpdatedAt: u.passwordUpdatedAt,
    isAdmin: admin,
    isInfinite: admin,
    inventory: admin ? applyAdminInfiniteLoadout(u.inventory) : normalizeInventory(u.inventory),
    stats: getEffectiveStats(u),
    settings: u.settings,
  };
}

function creditOrderToUser(order: StoredOrder): StoredUser | null {
  if (order.status === 'paid') return store.users[order.userId] ?? null;
  const user = store.users[order.userId];
  if (!user) return null;

  const totalAdded = order.diamonds + order.bonusDiamonds;
  const isFirst = !user.inventory.firstTopUpClaimed;
  const scarSkins = new Set(user.inventory.unlockedWeaponSkins.scar);
  if (isFirst) scarSkins.add('dragon_fire');

  user.inventory.diamonds += totalAdded;
  user.inventory.firstTopUpClaimed = true;
  user.inventory.unlockedWeaponSkins.scar = Array.from(scarSkins);
  if (isFirst) {
    user.inventory.equippedWeaponSkins.scar = 'dragon_fire';
  }
  user.inventory.transactions = [
    {
      id: order.id,
      title: `Nạp ${order.diamonds} + ${order.bonusDiamonds} Kim Cương (${order.orderCode})`,
      amountLabel: order.priceVnd,
      method: order.method,
      createdAt: Date.now(),
    },
    ...user.inventory.transactions,
  ].slice(0, 25);

  order.status = 'paid';
  order.updatedAt = Date.now();
  saveStore();
  return user;
}

interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

function requireUser(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Vui lòng đăng nhập tài khoản.' });
    return;
  }
  const payload = verifyToken(header.slice(7).trim());
  if (!payload || payload.role !== 'user' || !store.users[payload.sub]) {
    res.status(401).json({ error: 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.' });
    return;
  }
  req.auth = payload;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Yêu cầu đăng nhập Google bằng tài khoản Quản Trị Viên.' });
    return;
  }
  const payload = verifyToken(header.slice(7).trim());
  if (
    !payload ||
    payload.role !== 'admin' ||
    payload.emailVerified !== true ||
    payload.email?.toLowerCase() !== ADMIN_EMAIL
  ) {
    res.status(403).json({
      error: `Khu Quản Trị chỉ dành riêng cho email ${ADMIN_EMAIL} đăng nhập qua Google.`,
    });
    return;
  }
  req.auth = payload;
  next();
}

function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

interface LiveClient {
  peerId: string;
  ws: WebSocket;
  mode: GameMode;
  roomCode: string;
  userId?: string;
  isAdmin?: boolean;
  name: string;
  team: TeamSide;
  characterSkin: CharacterSkinId;
  weaponId: WeaponId;
  weaponSkin: WeaponSkinId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  hp: number;
  alive: boolean;
  isCrouching: boolean;
  isAds: boolean;
  moving: boolean;
}

interface ServerRoom {
  roomCode: string;
  mode: GameMode;
  hostName: string;
  hostUserId?: string;
  createdAt: number;
  lastActiveAt: number;
  noBots?: boolean;
}

interface ServerInvite extends MatchInvite {
  toUserId: string;
}

const liveClients = new Map<string, LiveClient>();
const activeRooms = new Map<string, ServerRoom>();
let pendingInvites: ServerInvite[] = [];

function getMaxPlayersForMode(mode: GameMode): number {
  return mode === 'lw' ? 2 : mode === 'cs' ? 8 : 32;
}

function getRoomPlayerCount(mode: GameMode, roomCode: string): number {
  let count = 0;
  for (const c of liveClients.values()) {
    if (c.ws.readyState === WebSocket.OPEN && c.mode === mode && c.roomCode === roomCode) {
      count++;
    }
  }
  return count;
}

function purgeExpiredRooms() {
  const cutoff = Date.now() - 10 * 60 * 1000;
  for (const [code, room] of activeRooms.entries()) {
    const live = getRoomPlayerCount(room.mode, code);
    if (live > 0) {
      room.lastActiveAt = Date.now();
    } else if (room.lastActiveAt < cutoff) {
      activeRooms.delete(code);
    }
  }
}

function listOpenRooms(): RoomSummary[] {
  purgeExpiredRooms();
  const byCode = new Map<string, RoomSummary>();
  for (const room of activeRooms.values()) {
    byCode.set(room.roomCode, {
      roomCode: room.roomCode,
      mode: room.mode,
      hostName: room.hostName,
      hostUserId: room.hostUserId,
      playerCount: getRoomPlayerCount(room.mode, room.roomCode),
      maxPlayers: getMaxPlayersForMode(room.mode),
      createdAt: room.createdAt,
      noBots: Boolean(room.noBots ?? room.mode === 'lw'),
    });
  }
  // Ensure any live player inside a private room also surfaces
  for (const c of liveClients.values()) {
    if (!c.roomCode || c.ws.readyState !== WebSocket.OPEN) continue;
    if (!byCode.has(c.roomCode)) {
      byCode.set(c.roomCode, {
        roomCode: c.roomCode,
        mode: c.mode,
        hostName: c.name,
        hostUserId: c.userId,
        playerCount: getRoomPlayerCount(c.mode, c.roomCode),
        maxPlayers: getMaxPlayersForMode(c.mode),
        createdAt: Date.now(),
        noBots: c.mode === 'lw',
      });
    }
  }
  return Array.from(byCode.values()).sort((a, b) => {
    if (b.playerCount !== a.playerCount) return b.playerCount - a.playerCount;
    return b.createdAt - a.createdAt;
  });
}

function generateUniqueRoomCode(): string {
  for (let i = 0; i < 16; i++) {
    const candidate = `FZ${Math.floor(1000 + Math.random() * 9000)}`;
    if (!activeRooms.has(candidate)) return candidate;
  }
  return `FZ${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

function getFriendIds(userId: string): string[] {
  if (!Array.isArray(store.friends[userId])) store.friends[userId] = [];
  return store.friends[userId];
}

function addFriendship(a: string, b: string) {
  if (a === b) return;
  const la = getFriendIds(a);
  if (!la.includes(b)) la.push(b);
  const lb = getFriendIds(b);
  if (!lb.includes(a)) lb.push(a);
}

function removeFriendship(a: string, b: string) {
  store.friends[a] = getFriendIds(a).filter((id) => id !== b);
  store.friends[b] = getFriendIds(b).filter((id) => id !== a);
}

function getLiveStatusForUser(userId: string): { isOnline: boolean; mode?: GameMode; roomCode?: string } {
  for (const c of liveClients.values()) {
    if (c.userId === userId && c.ws.readyState === WebSocket.OPEN) {
      return { isOnline: true, mode: c.mode, roomCode: c.roomCode };
    }
  }
  return { isOnline: false };
}

function purgeExpiredInvites() {
  const cutoff = Date.now() - 5 * 60 * 1000;
  pendingInvites = pendingInvites.filter((inv) => inv.createdAt >= cutoff);
}

function getPresenceSnapshot() {
  let brHumans = 0;
  let csHumans = 0;
  let lwHumans = 0;
  for (const c of liveClients.values()) {
    if (c.ws.readyState !== WebSocket.OPEN) continue;
    if (c.mode === 'cs') csHumans++;
    else if (c.mode === 'lw') lwHumans++;
    else brHumans++;
  }
  return {
    onlineCount: brHumans + csHumans + lwHumans,
    brHumans,
    csHumans,
    lwHumans,
  };
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastPresence() {
  const snap = getPresenceSnapshot();
  const msg = JSON.stringify({ type: 'presence', ...snap });
  for (const c of liveClients.values()) {
    if (c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(msg);
    }
  }
}

function broadcastToRoom(
  mode: GameMode,
  roomCode: string,
  payload: unknown,
  excludePeerId?: string
) {
  const msg = JSON.stringify(payload);
  for (const c of liveClients.values()) {
    if (
      c.mode === mode &&
      c.roomCode === roomCode &&
      c.peerId !== excludePeerId &&
      c.ws.readyState === WebSocket.OPEN
    ) {
      c.ws.send(msg);
    }
  }
}

function serializePeer(c: LiveClient) {
  return {
    peerId: c.peerId,
    name: c.name,
    team: c.team,
    characterSkin: c.characterSkin,
    weaponId: c.weaponId,
    weaponSkin: c.weaponSkin,
    x: c.x,
    y: c.y,
    z: c.z,
    yaw: c.yaw,
    pitch: c.pitch,
    hp: c.hp,
    alive: c.alive,
    isCrouching: c.isCrouching,
    isAds: c.isAds,
    moving: c.moving,
  };
}

function pickBalancedCsTeam(mode: GameMode = 'cs', roomCode = ''): TeamSide {
  let blue = 0;
  let red = 0;
  for (const c of liveClients.values()) {
    if (c.mode !== mode || c.roomCode !== roomCode) continue;
    if (c.team === 'blue') blue++;
    else red++;
  }
  return blue <= red ? 'blue' : 'red';
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // 0. Live Presence & Real Player Ranking Leaderboard
  app.get('/api/presence', (_req, res) => {
    res.json(getPresenceSnapshot());
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: listOpenRooms() });
  });

  app.get('/api/rooms/:code', (req, res) => {
    purgeExpiredRooms();
    const code = sanitizeRoomCode(req.params.code);
    if (!code) {
      res.status(400).json({ error: 'Mã phòng không hợp lệ.' });
      return;
    }
    const found = listOpenRooms().find((r) => r.roomCode === code);
    if (!found) {
      res.status(404).json({ error: 'Không tìm thấy phòng này.' });
      return;
    }
    res.json({ room: found });
  });

  app.post('/api/rooms', (req, res) => {
    purgeExpiredRooms();
    const rawMode = req.body?.mode;
    const mode: GameMode = rawMode === 'cs' ? 'cs' : rawMode === 'br' ? 'br' : 'lw';
    const noBots = req.body?.noBots !== false;
    const requested = sanitizeRoomCode(req.body?.roomCode);
    const roomCode = requested && requested.length >= 3 ? requested : generateUniqueRoomCode();
    const authHeader = req.headers.authorization;
    const token =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';
    const authPayload = token ? verifyToken(token) : null;
    const authUser = authPayload ? store.users[authPayload.sub] : undefined;
    const rawHost =
      authUser?.displayName ||
      (typeof req.body?.hostName === 'string' ? req.body.hostName.trim().slice(0, 22) : '');
    const hostName = rawHost || 'Chủ phòng';

    const existing = activeRooms.get(roomCode);
    const now = Date.now();
    const room: ServerRoom = existing
      ? {
          ...existing,
          mode: getRoomPlayerCount(existing.mode, roomCode) > 0 ? existing.mode : mode,
          hostName: existing.hostName || hostName,
          noBots: existing.noBots ?? noBots,
          lastActiveAt: now,
        }
      : {
          roomCode,
          mode,
          hostName,
          hostUserId: authUser?.id,
          createdAt: now,
          lastActiveAt: now,
          noBots,
        };
    activeRooms.set(roomCode, room);

    res.json({
      room: {
        roomCode: room.roomCode,
        mode: room.mode,
        hostName: room.hostName,
        hostUserId: room.hostUserId,
        playerCount: getRoomPlayerCount(room.mode, room.roomCode),
        maxPlayers: getMaxPlayersForMode(room.mode),
        createdAt: room.createdAt,
        noBots: Boolean(room.noBots ?? room.mode === 'lw'),
      } satisfies RoomSummary,
    });
  });

  app.delete('/api/rooms/:code', (req, res) => {
    const code = sanitizeRoomCode(req.params.code);
    if (!code) {
      res.status(400).json({ error: 'Mã phòng không hợp lệ.' });
      return;
    }
    const existing = activeRooms.get(code);
    if (!existing) {
      res.json({ ok: true });
      return;
    }
    const live = getRoomPlayerCount(existing.mode, code);
    if (live > 0) {
      res.status(409).json({ error: 'Phòng đang có người chơi.' });
      return;
    }
    activeRooms.delete(code);
    res.json({ ok: true });
  });

  app.get('/api/leaderboard', (req, res) => {
    const modeParam = typeof req.query.mode === 'string' ? req.query.mode : 'all';
    const onlineUserIds = new Set<string>();
    for (const c of liveClients.values()) {
      if (c.userId && c.ws.readyState === WebSocket.OPEN) {
        onlineUserIds.add(c.userId);
      }
    }

    const entries: Omit<LeaderboardEntry, 'rank'>[] = Object.values(store.users).map((u) => {
      const admin = isUserAdmin(u);
      const s = getEffectiveStats(u);
      const inv = admin ? applyAdminInfiniteLoadout(u.inventory) : normalizeInventory(u.inventory);
      const tier = getRankTier(s.rankPoints);
      const tierDisplay = getRankSubTier(s.rankPoints);
      const hsRate =
        s.totalKills > 0 ? Math.min(100, Math.round((s.totalHeadshots / s.totalKills) * 100)) : 0;
      return {
        id: u.id,
        displayName: u.displayName || u.username,
        username: u.username,
        characterSkin: inv.equippedCharacter,
        rankPoints: s.rankPoints,
        tierName: tierDisplay,
        tierColor: tier.colorHex,
        booyahs: s.booyahs,
        totalKills: s.totalKills,
        headshotRate: hsRate,
        csWins: s.csWins,
        csKills: s.csKills,
        lwWins: s.lwWins,
        lwKills: s.lwKills,
        isOnline: onlineUserIds.has(u.id),
      };
    });

    entries.sort((a, b) => {
      const aAdmin = store.users[a.id] ? isUserAdmin(store.users[a.id]) : false;
      const bAdmin = store.users[b.id] ? isUserAdmin(store.users[b.id]) : false;
      if (aAdmin !== bAdmin) return aAdmin ? -1 : 1;
      if (modeParam === 'cs') {
        if (b.csWins !== a.csWins) return b.csWins - a.csWins;
        if (b.csKills !== a.csKills) return b.csKills - a.csKills;
      } else if (modeParam === 'lw') {
        const bw = b.lwWins ?? 0;
        const aw = a.lwWins ?? 0;
        if (bw !== aw) return bw - aw;
        if ((b.lwKills ?? 0) !== (a.lwKills ?? 0)) return (b.lwKills ?? 0) - (a.lwKills ?? 0);
      } else if (modeParam === 'br') {
        if (b.booyahs !== a.booyahs) return b.booyahs - a.booyahs;
        if (b.totalKills !== a.totalKills) return b.totalKills - a.totalKills;
      }
      if (b.rankPoints !== a.rankPoints) return b.rankPoints - a.rankPoints;
      return b.totalKills - a.totalKills;
    });

    const ranked: LeaderboardEntry[] = entries.slice(0, 50).map((e, idx) => ({
      ...e,
      rank: idx + 1,
    }));

    res.json({
      entries: ranked,
      presence: getPresenceSnapshot(),
    });
  });

  // 0.5 Online Friends, Search & Match Invites
  app.get('/api/friends', requireUser, (req: AuthedRequest, res) => {
    purgeExpiredInvites();
    const myId = req.auth!.sub;
    const friendIds = getFriendIds(myId);
    const friendSet = new Set(friendIds);

    const friends: FriendEntry[] = [];
    for (const fid of friendIds) {
      const fu = store.users[fid];
      if (!fu) continue;
      const fs = getEffectiveStats(fu);
      const finv = isUserAdmin(fu) ? applyAdminInfiniteLoadout(fu.inventory) : normalizeInventory(fu.inventory);
      const tier = getRankTier(fs.rankPoints);
      const live = getLiveStatusForUser(fid);
      friends.push({
        id: fu.id,
        username: fu.username,
        displayName: fu.displayName || fu.username,
        characterSkin: finv.equippedCharacter,
        rankPoints: fs.rankPoints,
        tierName: getRankSubTier(fs.rankPoints),
        tierColor: tier.colorHex,
        isOnline: live.isOnline,
        mode: live.mode ?? 'lobby',
        roomCode: live.roomCode || '',
      });
    }
    friends.sort((a, b) => Number(b.isOnline) - Number(a.isOnline) || b.rankPoints - a.rankPoints);

    const requests: FriendRequestEntry[] = [];
    const pendingMap = new Map<string, 'in' | 'out'>();
    for (const rq of store.friendRequests) {
      if (rq.toUserId !== myId && rq.fromUserId !== myId) continue;
      const isIncoming = rq.toUserId === myId;
      const otherId = isIncoming ? rq.fromUserId : rq.toUserId;
      const other = store.users[otherId];
      if (!other) continue;
      pendingMap.set(otherId, isIncoming ? 'in' : 'out');
      const os = getEffectiveStats(other);
      const oinv = isUserAdmin(other) ? applyAdminInfiniteLoadout(other.inventory) : normalizeInventory(other.inventory);
      const tier = getRankTier(os.rankPoints);
      requests.push({
        id: rq.id,
        fromUserId: rq.fromUserId,
        toUserId: rq.toUserId,
        direction: isIncoming ? 'in' : 'out',
        username: other.username,
        displayName: other.displayName || other.username,
        characterSkin: oinv.equippedCharacter,
        rankPoints: os.rankPoints,
        tierName: getRankSubTier(os.rankPoints),
        tierColor: tier.colorHex,
        createdAt: rq.createdAt,
      });
    }

    const seenOnline = new Set<string>();
    const onlinePlayers: OnlinePlayerSummary[] = [];
    for (const c of liveClients.values()) {
      if (c.ws.readyState !== WebSocket.OPEN || !c.userId || c.userId === myId) continue;
      if (seenOnline.has(c.userId)) continue;
      const ou = store.users[c.userId];
      if (!ou) continue;
      seenOnline.add(c.userId);
      const os = getEffectiveStats(ou);
      const oinv = isUserAdmin(ou) ? applyAdminInfiniteLoadout(ou.inventory) : normalizeInventory(ou.inventory);
      const tier = getRankTier(os.rankPoints);
      onlinePlayers.push({
        id: ou.id,
        username: ou.username,
        displayName: ou.displayName || ou.username,
        characterSkin: oinv.equippedCharacter,
        rankPoints: os.rankPoints,
        tierName: getRankSubTier(os.rankPoints),
        tierColor: tier.colorHex,
        mode: c.mode,
        roomCode: c.roomCode || '',
        isFriend: friendSet.has(ou.id),
        requestPending: pendingMap.get(ou.id),
      });
    }

    const invites: MatchInvite[] = pendingInvites
      .filter((inv) => inv.toUserId === myId)
      .map(({ toUserId: _ignored, ...rest }) => rest);
    res.json({ friends, requests, onlinePlayers, invites });
  });

  app.get('/api/friends/search', requireUser, (req: AuthedRequest, res) => {
    const myId = req.auth!.sub;
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const friendSet = new Set(getFriendIds(myId));
    const pendingMap = new Map<string, 'in' | 'out'>();
    for (const rq of store.friendRequests) {
      if (rq.fromUserId === myId) pendingMap.set(rq.toUserId, 'out');
      else if (rq.toUserId === myId) pendingMap.set(rq.fromUserId, 'in');
    }

    const results: OnlinePlayerSummary[] = [];
    for (const u of Object.values(store.users)) {
      if (u.id === myId) continue;
      if (q) {
        const matchUser = u.username.toLowerCase().includes(q);
        const matchDisp = (u.displayName || '').toLowerCase().includes(q);
        if (!matchUser && !matchDisp) continue;
      }
      const s = getEffectiveStats(u);
      const inv = isUserAdmin(u) ? applyAdminInfiniteLoadout(u.inventory) : normalizeInventory(u.inventory);
      const tier = getRankTier(s.rankPoints);
      const live = getLiveStatusForUser(u.id);
      results.push({
        id: u.id,
        username: u.username,
        displayName: u.displayName || u.username,
        characterSkin: inv.equippedCharacter,
        rankPoints: s.rankPoints,
        tierName: getRankSubTier(s.rankPoints),
        tierColor: tier.colorHex,
        mode: live.mode ?? 'lobby',
        roomCode: live.roomCode || '',
        isFriend: friendSet.has(u.id),
        requestPending: pendingMap.get(u.id),
      });
      if (results.length >= 25) break;
    }
    res.json({ results });
  });

  app.post('/api/friends/request', requireUser, (req: AuthedRequest, res) => {
    const myId = req.auth!.sub;
    const targetUserId = typeof req.body?.targetUserId === 'string' ? req.body.targetUserId : '';
    if (!targetUserId || targetUserId === myId || !store.users[targetUserId]) {
      res.status(400).json({ error: 'Người chơi không hợp lệ.' });
      return;
    }
    if (getFriendIds(myId).includes(targetUserId)) {
      res.json({ ok: true, alreadyFriends: true });
      return;
    }
    const reverse = store.friendRequests.find(
      (r) => r.fromUserId === targetUserId && r.toUserId === myId
    );
    if (reverse) {
      addFriendship(myId, targetUserId);
      store.friendRequests = store.friendRequests.filter((r) => r.id !== reverse.id);
      saveStore();
      res.json({ ok: true, accepted: true, message: 'Hai bạn đã trở thành bạn bè!' });
      return;
    }
    const existing = store.friendRequests.find(
      (r) => r.fromUserId === myId && r.toUserId === targetUserId
    );
    if (existing) {
      res.json({ ok: true, message: 'Đã gửi lời mời trước đó.' });
      return;
    }
    store.friendRequests.push({
      id: `fr_${crypto.randomBytes(6).toString('hex')}`,
      fromUserId: myId,
      toUserId: targetUserId,
      createdAt: Date.now(),
    });
    saveStore();
    res.status(201).json({ ok: true, message: 'Đã gửi lời mời kết bạn!' });
  });

  app.post('/api/friends/respond', requireUser, (req: AuthedRequest, res) => {
    const myId = req.auth!.sub;
    const requestId = typeof req.body?.requestId === 'string' ? req.body.requestId : '';
    const accept = Boolean(req.body?.accept);
    const rq = store.friendRequests.find((r) => r.id === requestId && r.toUserId === myId);
    if (!rq) {
      res.status(404).json({ error: 'Không tìm thấy lời mời kết bạn.' });
      return;
    }
    store.friendRequests = store.friendRequests.filter((r) => r.id !== rq.id);
    if (accept && store.users[rq.fromUserId]) {
      addFriendship(myId, rq.fromUserId);
    }
    saveStore();
    res.json({ ok: true, accepted: accept });
  });

  app.post('/api/friends/remove', requireUser, (req: AuthedRequest, res) => {
    const myId = req.auth!.sub;
    const friendUserId = typeof req.body?.friendUserId === 'string' ? req.body.friendUserId : '';
    if (!friendUserId) {
      res.status(400).json({ error: 'Thiếu mã người chơi.' });
      return;
    }
    removeFriendship(myId, friendUserId);
    saveStore();
    res.json({ ok: true });
  });

  app.post('/api/invite', requireUser, (req: AuthedRequest, res) => {
    purgeExpiredInvites();
    const myId = req.auth!.sub;
    const me = store.users[myId];
    const targetUserId = typeof req.body?.targetUserId === 'string' ? req.body.targetUserId : '';
    const mode: GameMode = req.body?.mode === 'cs' ? 'cs' : req.body?.mode === 'lw' ? 'lw' : 'br';
    const roomCode = sanitizeRoomCode(req.body?.roomCode) || `P${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    if (!targetUserId || targetUserId === myId || !store.users[targetUserId]) {
      res.status(400).json({ error: 'Người nhận lời mời không hợp lệ.' });
      return;
    }

    const invite: ServerInvite = {
      id: `inv_${crypto.randomBytes(5).toString('hex')}`,
      fromUserId: myId,
      fromName: me.displayName || me.username,
      toUserId: targetUserId,
      mode,
      roomCode,
      createdAt: Date.now(),
    };
    pendingInvites = pendingInvites.filter(
      (i) => !(i.fromUserId === myId && i.toUserId === targetUserId)
    );
    pendingInvites.unshift(invite);
    const { toUserId: _ignored, ...publicInvite } = invite;
    res.status(201).json({ invite: publicInvite });
  });

  app.post('/api/invite/dismiss', requireUser, (req: AuthedRequest, res) => {
    const myId = req.auth!.sub;
    const inviteId = typeof req.body?.inviteId === 'string' ? req.body.inviteId : '';
    pendingInvites = pendingInvites.filter((i) => !(i.id === inviteId && i.toUserId === myId));
    res.json({ ok: true });
  });

  // 1. User Auth: Username/Password + Google Sign-In
  app.post('/api/auth/register', (req, res) => {
    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const rawDisplay = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';

    const normalized = rawUsername.toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(normalized)) {
      res.status(400).json({
        error: 'Tên đăng nhập phải từ 3–20 ký tự (chữ thường, số hoặc dấu gạch dưới _).',
      });
      return;
    }
    if (password.length < 6 || password.length > 72) {
      res.status(400).json({ error: 'Mật khẩu phải từ 6 đến 72 ký tự.' });
      return;
    }
    if (store.usernameIndex[normalized]) {
      res.status(409).json({ error: 'Tên đăng nhập này đã tồn tại.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const id = `usr_${crypto.randomBytes(8).toString('hex')}`;
    const displayName = (rawDisplay || rawUsername).slice(0, 24);

    const newUser: StoredUser = {
      id,
      username: normalized,
      displayName,
      authProvider: 'local',
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: Date.now(),
      inventory: normalizeInventory(),
      stats: { ...DEFAULT_CAREER_STATS },
    };

    store.users[id] = newUser;
    store.usernameIndex[normalized] = id;
    saveStore();

    const token = signToken({
      sub: id,
      role: 'user',
      username: normalized,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });

    res.status(201).json({ token, adminToken: null, user: sanitizeUser(newUser) });
  });

  app.post('/api/auth/login', (req, res) => {
    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const userId = store.usernameIndex[rawUsername];
    const user = userId ? store.users[userId] : undefined;
    if (
      !user ||
      !user.passwordHash ||
      !user.passwordSalt ||
      !verifyPassword(password, user.passwordSalt, user.passwordHash)
    ) {
      res.status(401).json({
        error:
          user && (!user.passwordHash || !user.passwordSalt)
            ? 'Tài khoản này chưa tạo mật khẩu dự phòng. Hãy đăng nhập Google rồi vào "Tài khoản của tôi" để tạo.'
            : 'Sai tên đăng nhập hoặc mật khẩu.',
      });
      return;
    }

    const token = signToken({
      sub: user.id,
      role: 'user',
      username: user.username,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });

    res.json({ token, adminToken: null, user: sanitizeUser(user) });
  });

  // Update in-game display name (syncs into live matches, kill feeds & room host labels)
  app.put('/api/user/profile', requireUser, (req: AuthedRequest, res) => {
    const user = store.users[req.auth!.sub];
    const rawName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
    const cleanName = rawName.replace(/[\u0000-\u001f\u007f<>]/g, '').slice(0, 22).trim();
    if (cleanName.length < 2) {
      res.status(400).json({ error: 'Tên nhân vật phải từ 2 đến 22 ký tự.' });
      return;
    }
    user.displayName = cleanName;
    for (const c of liveClients.values()) {
      if (c.userId === user.id) c.name = cleanName;
    }
    for (const room of activeRooms.values()) {
      if (room.hostUserId === user.id) room.hostName = cleanName;
    }
    saveStore();
    res.json({ user: sanitizeUser(user) });
  });

  // Save player settings permanently to account so they are always remembered across reloads & logins
  app.put('/api/user/settings', requireUser, (req: AuthedRequest, res) => {
    const user = store.users[req.auth!.sub];
    const incoming = req.body?.settings;
    if (!incoming || typeof incoming !== 'object') {
      res.status(400).json({ error: 'Cài đặt không hợp lệ.' });
      return;
    }
    user.settings = {
      ...(user.settings ?? {}),
      ...incoming,
    } as GameSettings;
    saveStore();
    res.json({ ok: true, settings: user.settings });
  });

  // Set or update backup username & password (lets Google users log in even if Google is unavailable)
  app.post('/api/auth/credentials', requireUser, (req: AuthedRequest, res) => {
    const user = store.users[req.auth!.sub];
    const rawUsername =
      typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const newPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const hasExistingPassword = Boolean(user.passwordHash && user.passwordSalt);

    const targetUsername = rawUsername || user.username;
    if (!/^[a-z0-9_]{3,20}$/.test(targetUsername)) {
      res.status(400).json({
        error: 'Tên đăng nhập phải từ 3–20 ký tự (chữ thường, số hoặc dấu gạch dưới _).',
      });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 72) {
      res.status(400).json({ error: 'Mật khẩu mới phải từ 6 đến 72 ký tự.' });
      return;
    }

    // Require current password when updating an existing password outside a verified Google session
    if (hasExistingPassword && req.auth!.emailVerified !== true) {
      if (!verifyPassword(currentPassword, user.passwordSalt, user.passwordHash)) {
        res.status(401).json({ error: 'Mật khẩu hiện tại không đúng.' });
        return;
      }
    }

    const existingOwnerId = store.usernameIndex[targetUsername];
    if (existingOwnerId && existingOwnerId !== user.id) {
      res.status(409).json({ error: 'Tên đăng nhập này đã có người sử dụng.' });
      return;
    }

    if (targetUsername !== user.username) {
      if (store.usernameIndex[user.username] === user.id) {
        delete store.usernameIndex[user.username];
      }
      user.username = targetUsername;
      store.usernameIndex[targetUsername] = user.id;
    }

    const { salt, hash } = hashPassword(newPassword);
    user.passwordSalt = salt;
    user.passwordHash = hash;
    user.passwordUpdatedAt = Date.now();
    saveStore();

    const freshToken = signToken({
      sub: user.id,
      role: 'user',
      username: user.username,
      email: req.auth!.email ?? user.email,
      emailVerified: req.auth!.emailVerified,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });

    res.json({
      token: freshToken,
      user: sanitizeUser(user),
      message: hasExistingPassword
        ? 'Đã cập nhật thông tin đăng nhập dự phòng!'
        : 'Đã tạo tên đăng nhập & mật khẩu dự phòng thành công!',
    });
  });

  app.post('/api/auth/google', async (req, res) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken) {
      res.status(400).json({ error: 'Thiếu mã xác thực Google.' });
      return;
    }

    try {
      const verified = await verifyFirebaseGoogleIdToken(idToken);
      let userId = store.googleUidIndex[verified.uid] || store.emailIndex[verified.email];
      let user = userId ? store.users[userId] : undefined;

      if (!user) {
        const emailPrefix = verified.email
          .split('@')[0]
          .replace(/[^a-z0-9_]/g, '_')
          .slice(0, 14) || 'player';
        let candidate = emailPrefix.length >= 3 ? emailPrefix : `gg_${emailPrefix}`;
        while (store.usernameIndex[candidate]) {
          candidate = `${emailPrefix.slice(0, 12)}_${crypto.randomBytes(2).toString('hex')}`;
        }

        const id = `usr_${crypto.randomBytes(8).toString('hex')}`;
        user = {
          id,
          username: candidate,
          displayName: verified.name || candidate,
          email: verified.email,
          googleUid: verified.uid,
          authProvider: 'google',
          passwordHash: '',
          passwordSalt: '',
          createdAt: Date.now(),
          inventory: normalizeInventory(),
          stats: { ...DEFAULT_CAREER_STATS },
        };
        store.users[id] = user;
        store.usernameIndex[candidate] = id;
        store.emailIndex[verified.email] = id;
        store.googleUidIndex[verified.uid] = id;
        saveStore();
      } else {
        user.email = verified.email;
        user.googleUid = verified.uid;
        user.authProvider = 'google';
        if (!user.displayName) user.displayName = verified.name;
        store.emailIndex[verified.email] = user.id;
        store.googleUidIndex[verified.uid] = user.id;
        saveStore();
      }

      const isAdmin = verified.emailVerified && verified.email === ADMIN_EMAIL;
      const token = signToken({
        sub: user.id,
        role: 'user',
        username: user.username,
        email: verified.email,
        emailVerified: verified.emailVerified,
        exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
      });

      const adminToken = isAdmin
        ? signToken({
            sub: user.id,
            role: 'admin',
            username: user.username,
            email: ADMIN_EMAIL,
            emailVerified: true,
            exp: Date.now() + 1000 * 60 * 60 * 12,
          })
        : null;

      res.json({ token, adminToken, user: sanitizeUser(user) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Xác thực Google thất bại.';
      console.warn('[auth/google] verify failed:', msg);
      res.status(401).json({ error: msg });
    }
  });

  app.get('/api/auth/me', requireUser, (req: AuthedRequest, res) => {
    const user = store.users[req.auth!.sub];
    res.json({ user: sanitizeUser(user) });
  });

  // 2. Payment Orders (VietQR directly to Owner's bank account)
  app.get('/api/payments/config', (_req, res) => {
    const merchant = getEffectiveMerchantConfig();
    res.json({
      merchantConfigured: Boolean(merchant),
      merchant,
      banks: VIETNAM_BANKS,
    });
  });

  app.post('/api/payments/create', requireUser, async (req: AuthedRequest, res) => {
    const packageId = typeof req.body?.packageId === 'string' ? req.body.packageId : '';
    const method = typeof req.body?.method === 'string' ? req.body.method.slice(0, 40) : 'VietQR Ngân Hàng';
    const pkg = SERVER_TOP_UP_CATALOG[packageId];
    if (!pkg) {
      res.status(400).json({ error: 'Gói nạp không hợp lệ.' });
      return;
    }

    const merchant = getEffectiveMerchantConfig();
    if (!merchant) {
      res.status(400).json({
        error: `Chủ game (${ADMIN_EMAIL}) chưa cài đặt số tài khoản ngân hàng nhận tiền trong Khu Quản Trị.`,
      });
      return;
    }

    const user = store.users[req.auth!.sub];
    const orderCode = `FZ${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const transferNote = `NAP ${orderCode}`;
    const qrPayload = buildVietQrPayload({
      bankBin: merchant.bankBin,
      accountNumber: merchant.accountNumber,
      amountVnd: pkg.amountVnd,
      description: transferNote,
    });

    const qrDataUrl = await QRCode.toDataURL(qrPayload, {
      width: 300,
      margin: 2,
      color: { dark: '#09090b', light: '#ffffff' },
    });

    const order: StoredOrder = {
      id: `ord_${crypto.randomBytes(6).toString('hex')}`,
      orderCode,
      userId: user.id,
      username: user.username,
      packageId: pkg.id,
      diamonds: pkg.diamonds,
      bonusDiamonds: pkg.bonusDiamonds,
      amountVnd: pkg.amountVnd,
      priceVnd: pkg.priceVnd,
      method,
      status: 'awaiting_payment',
      transferNote,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      qrPayload,
    };

    store.orders.unshift(order);
    if (store.orders.length > 200) store.orders.length = 200;
    saveStore();

    res.status(201).json({
      order,
      qrDataUrl,
      merchant,
    });
  });

  app.post('/api/payments/:orderId/mark-paid', requireUser, (req: AuthedRequest, res) => {
    const order = store.orders.find((o) => o.id === req.params.orderId && o.userId === req.auth!.sub);
    if (!order) {
      res.status(404).json({ error: 'Không tìm thấy đơn nạp.' });
      return;
    }
    if (order.status === 'paid') {
      res.json({ order, user: sanitizeUser(store.users[req.auth!.sub]) });
      return;
    }
    if (order.status === 'awaiting_payment') {
      order.status = 'pending_review';
      order.updatedAt = Date.now();
      saveStore();
    }
    res.json({ order });
  });

  app.get('/api/payments/my-orders', requireUser, (req: AuthedRequest, res) => {
    const orders = store.orders.filter((o) => o.userId === req.auth!.sub).slice(0, 20);
    res.json({ orders });
  });

  // Optional Automated Bank Webhook (SePay / Casso / PayOS compatible)
  app.post('/api/webhooks/payment', (req, res) => {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET?.trim();
    if (!secret) {
      res.status(503).json({ error: 'Webhook secret not configured on server.' });
      return;
    }
    const provided = String(req.headers['x-webhook-secret'] || '');
    if (!provided || !timingSafeStringMatch(provided, secret)) {
      res.status(401).json({ error: 'Unauthorized webhook' });
      return;
    }

    const content = String(req.body?.content || req.body?.description || '').toUpperCase();
    const rawAmount = Number(req.body?.transferAmount ?? req.body?.amount ?? 0);
    const amount = Number.isFinite(rawAmount) ? rawAmount : 0;
    const match = content.match(/FZ[A-F0-9]{6}/);
    if (!match) {
      res.status(400).json({ error: 'No matching order code in transfer description' });
      return;
    }

    const order = store.orders.find((o) => o.orderCode === match[0]);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    if (order.status === 'rejected') {
      res.status(409).json({ error: 'Order was already rejected' });
      return;
    }
    if (amount < order.amountVnd) {
      res.status(400).json({ error: 'Insufficient transfer amount' });
      return;
    }

    creditOrderToUser(order);
    res.json({ ok: true, orderCode: order.orderCode });
  });

  // 3. Server-Authoritative Shop, Spin, and Match Rewards
  app.post('/api/shop/buy-weapon-skin', requireUser, (req: AuthedRequest, res) => {
    const weaponId = req.body?.weaponId as WeaponId;
    const skinId = req.body?.skinId as WeaponSkinId;
    const currency = req.body?.currency === 'gold' ? 'gold' : 'diamonds';
    if (!WEAPONS[weaponId] || !WEAPON_SKINS[skinId]) {
      res.status(400).json({ error: 'Vũ khí hoặc skin không hợp lệ.' });
      return;
    }

    const user = store.users[req.auth!.sub];
    const admin = isUserAdmin(user);
    const skin = WEAPON_SKINS[skinId];
    if (skin.adminOnly && !admin) {
      res.status(403).json({ error: 'Skin Hắc Đế Vô Cực chỉ dành riêng cho tài khoản Admin.' });
      return;
    }

    user.inventory = admin ? applyAdminInfiniteLoadout(user.inventory) : normalizeInventory(user.inventory);
    const unlocked = user.inventory.unlockedWeaponSkins[weaponId] ?? ['default'];
    if (admin || unlocked.includes(skinId)) {
      if (!unlocked.includes(skinId)) unlocked.push(skinId);
      user.inventory.unlockedWeaponSkins[weaponId] = unlocked;
      user.inventory.equippedWeaponSkins[weaponId] = skinId;
      saveStore();
      res.json({ user: sanitizeUser(user) });
      return;
    }

    if (currency === 'diamonds') {
      if (user.inventory.diamonds < skin.priceDiamonds) {
        res.status(400).json({ error: 'Không đủ Kim Cương.' });
        return;
      }
      user.inventory.diamonds -= skin.priceDiamonds;
    } else {
      if (skin.priceGold <= 0 || user.inventory.gold < skin.priceGold) {
        res.status(400).json({ error: 'Không đủ Vàng.' });
        return;
      }
      user.inventory.gold -= skin.priceGold;
    }

    user.inventory.unlockedWeaponSkins[weaponId] = [...unlocked, skinId];
    user.inventory.equippedWeaponSkins[weaponId] = skinId;
    user.inventory.transactions.unshift({
      id: `buy_${Date.now()}`,
      title: `Mua skin ${WEAPONS[weaponId].name} - ${skin.name}`,
      amountLabel: currency === 'diamonds' ? `-${skin.priceDiamonds} KC` : `-${skin.priceGold} Vàng`,
      method: 'Kho Vũ Khí',
      createdAt: Date.now(),
    });
    user.inventory.transactions = user.inventory.transactions.slice(0, 25);
    saveStore();
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/shop/buy-character-skin', requireUser, (req: AuthedRequest, res) => {
    const skinId = req.body?.skinId as CharacterSkinId;
    const currency = req.body?.currency === 'gold' ? 'gold' : 'diamonds';
    const skin = CHARACTER_SKINS[skinId];
    if (!skin) {
      res.status(400).json({ error: 'Trang phục không hợp lệ.' });
      return;
    }

    const user = store.users[req.auth!.sub];
    const admin = isUserAdmin(user);
    if (skin.adminOnly && !admin) {
      res.status(403).json({ error: 'Skin DJ Alok Huyền Thoại chỉ dành riêng cho tài khoản Admin.' });
      return;
    }
    user.inventory = admin ? applyAdminInfiniteLoadout(user.inventory) : normalizeInventory(user.inventory);
    if (admin || user.inventory.unlockedCharacters.includes(skinId)) {
      if (!user.inventory.unlockedCharacters.includes(skinId)) user.inventory.unlockedCharacters.push(skinId);
      user.inventory.equippedCharacter = skinId;
      saveStore();
      res.json({ user: sanitizeUser(user) });
      return;
    }

    if (currency === 'diamonds') {
      if (user.inventory.diamonds < skin.priceDiamonds) {
        res.status(400).json({ error: 'Không đủ Kim Cương.' });
        return;
      }
      user.inventory.diamonds -= skin.priceDiamonds;
    } else {
      if (skin.priceGold <= 0 || user.inventory.gold < skin.priceGold) {
        res.status(400).json({ error: 'Không đủ Vàng.' });
        return;
      }
      user.inventory.gold -= skin.priceGold;
    }

    user.inventory.unlockedCharacters.push(skinId);
    user.inventory.equippedCharacter = skinId;
    user.inventory.transactions.unshift({
      id: `buy_${Date.now()}`,
      title: `Mua trang phục ${skin.name}`,
      amountLabel: currency === 'diamonds' ? `-${skin.priceDiamonds} KC` : `-${skin.priceGold} Vàng`,
      method: 'Kho Trang Phục',
      createdAt: Date.now(),
    });
    user.inventory.transactions = user.inventory.transactions.slice(0, 25);
    saveStore();
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/shop/buy-gloo-skin', requireUser, (req: AuthedRequest, res) => {
    const skinId = req.body?.skinId as GlooSkinId;
    const currency = req.body?.currency === 'gold' ? 'gold' : 'diamonds';
    const skin = GLOO_SKINS[skinId];
    if (!skin) {
      res.status(400).json({ error: 'Skin Bom Keo không hợp lệ.' });
      return;
    }

    const user = store.users[req.auth!.sub];
    const admin = isUserAdmin(user);
    user.inventory = admin ? applyAdminInfiniteLoadout(user.inventory) : normalizeInventory(user.inventory);
    if (admin || user.inventory.unlockedGlooSkins.includes(skinId)) {
      if (!user.inventory.unlockedGlooSkins.includes(skinId)) user.inventory.unlockedGlooSkins.push(skinId);
      user.inventory.equippedGloo = skinId;
      saveStore();
      res.json({ user: sanitizeUser(user) });
      return;
    }

    if (currency === 'diamonds') {
      if (user.inventory.diamonds < skin.priceDiamonds) {
        res.status(400).json({ error: 'Không đủ Kim Cương.' });
        return;
      }
      user.inventory.diamonds -= skin.priceDiamonds;
    } else {
      if (skin.priceGold <= 0 || user.inventory.gold < skin.priceGold) {
        res.status(400).json({ error: 'Không đủ Vàng.' });
        return;
      }
      user.inventory.gold -= skin.priceGold;
    }

    user.inventory.unlockedGlooSkins.push(skinId);
    user.inventory.equippedGloo = skinId;
    user.inventory.transactions.unshift({
      id: `buy_${Date.now()}`,
      title: `Mua ${skin.name}`,
      amountLabel: currency === 'diamonds' ? `-${skin.priceDiamonds} KC` : `-${skin.priceGold} Vàng`,
      method: 'Kho Bom Keo',
      createdAt: Date.now(),
    });
    user.inventory.transactions = user.inventory.transactions.slice(0, 25);
    saveStore();
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/shop/spin', requireUser, (req: AuthedRequest, res) => {
    const user = store.users[req.auth!.sub];
    const admin = isUserAdmin(user);
    user.inventory = admin ? applyAdminInfiniteLoadout(user.inventory) : normalizeInventory(user.inventory);
    const cost = 40;
    if (!admin && user.inventory.diamonds < cost) {
      res.status(400).json({ error: 'Không đủ 40 Kim Cương để quay.' });
      return;
    }

    if (!admin) user.inventory.diamonds -= cost;
    const roll = Math.random();
    let rewardText = '';

    if (roll < 0.25) {
      const pool = (Object.keys(CHARACTER_SKINS) as CharacterSkinId[]).filter(
        (k) => k !== 'storm_trooper'
      );
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (!user.inventory.unlockedCharacters.includes(pick)) {
        user.inventory.unlockedCharacters.push(pick);
        user.inventory.equippedCharacter = pick;
        rewardText = `Trúng Skin Nhân Vật: ${CHARACTER_SKINS[pick].name}!`;
      } else {
        user.inventory.diamonds += 120;
        rewardText = 'Trúng Skin trùng — hoàn trả +120 Kim Cương!';
      }
    } else if (roll < 0.6) {
      const wPool = ALL_WEAPON_IDS;
      const sPool = (Object.keys(WEAPON_SKINS) as WeaponSkinId[]).filter((k) => k !== 'default');
      const wId = wPool[Math.floor(Math.random() * wPool.length)];
      const sId = sPool[Math.floor(Math.random() * sPool.length)];
      if (!user.inventory.unlockedWeaponSkins[wId].includes(sId)) {
        user.inventory.unlockedWeaponSkins[wId].push(sId);
        user.inventory.equippedWeaponSkins[wId] = sId;
        rewardText = `Trúng Skin Súng: ${WEAPONS[wId].name} - ${WEAPON_SKINS[sId].name}!`;
      } else {
        user.inventory.gold += 800;
        rewardText = 'Trúng Skin trùng — nhận +800 Vàng!';
      }
    } else if (roll < 0.85) {
      const gPool = (Object.keys(GLOO_SKINS) as GlooSkinId[]).filter((k) => k !== 'ice_blue');
      const gId = gPool[Math.floor(Math.random() * gPool.length)];
      if (!user.inventory.unlockedGlooSkins.includes(gId)) {
        user.inventory.unlockedGlooSkins.push(gId);
        user.inventory.equippedGloo = gId;
        rewardText = `Trúng Skin Bom Keo: ${GLOO_SKINS[gId].name}!`;
      } else {
        user.inventory.diamonds += 60;
        rewardText = 'Hoàn trả +60 Kim Cương!';
      }
    } else {
      user.inventory.gold += 600;
      rewardText = 'Nhận thưởng +600 Vàng!';
    }

    user.inventory.transactions.unshift({
      id: `spin_${Date.now()}`,
      title: `Vòng Quay: ${rewardText}`,
      amountLabel: '-40 KC',
      method: 'Vòng Quay',
      createdAt: Date.now(),
    });
    user.inventory.transactions = user.inventory.transactions.slice(0, 25);
    saveStore();
    res.json({ rewardText, user: sanitizeUser(user) });
  });

  app.post('/api/match/finish', requireUser, (req: AuthedRequest, res) => {
    const mode: GameMode = req.body?.mode === 'cs' ? 'cs' : req.body?.mode === 'lw' ? 'lw' : 'br';
    const rawKills = Number(req.body?.kills ?? 0);
    const rawHeadshots = Number(req.body?.headshots ?? 0);
    const rawPlacement = Number(req.body?.placement ?? 33);
    const kills = Number.isFinite(rawKills) ? Math.min(50, Math.max(0, Math.floor(rawKills))) : 0;
    const headshots = Number.isFinite(rawHeadshots)
      ? Math.min(kills, Math.max(0, Math.floor(rawHeadshots)))
      : 0;
    const placement = Number.isFinite(rawPlacement)
      ? Math.min(40, Math.max(1, Math.floor(rawPlacement)))
      : 33;
    const booyah = Boolean(req.body?.booyah) && placement === 1;

    const user = store.users[req.auth!.sub];
    user.stats = normalizeStats(user.stats);

    let goldEarned = 0;
    let rankPointsDelta = 0;

    if (mode === 'cs') {
      user.stats.csMatches += 1;
      user.stats.csKills += kills;
      user.stats.totalKills += kills;
      user.stats.totalHeadshots += headshots;
      if (booyah) {
        user.stats.csWins += 1;
        rankPointsDelta = 38 + Math.min(28, kills * 3);
        goldEarned = 520 + kills * 90;
      } else {
        rankPointsDelta = Math.max(-24, -18 + Math.min(18, kills * 3));
        goldEarned = 180 + kills * 55;
      }
    } else if (mode === 'lw') {
      user.stats.lwMatches += 1;
      user.stats.lwKills += kills;
      user.stats.totalKills += kills;
      user.stats.totalHeadshots += headshots;
      if (booyah) {
        user.stats.lwWins += 1;
        rankPointsDelta = 32 + Math.min(24, kills * 4);
        goldEarned = 420 + kills * 80;
      } else {
        rankPointsDelta = Math.max(-18, -14 + Math.min(12, kills * 3));
        goldEarned = 160 + kills * 45;
      }
    } else {
      user.stats.matchesPlayed += 1;
      if (booyah) user.stats.booyahs += 1;
      user.stats.totalKills += kills;
      user.stats.totalHeadshots += headshots;
      user.stats.bestPlacement = Math.min(user.stats.bestPlacement, placement);

      if (booyah) {
        rankPointsDelta = 64 + Math.min(40, kills * 4);
      } else if (placement <= 3) {
        rankPointsDelta = 38 + Math.min(28, kills * 4);
      } else if (placement <= 8) {
        rankPointsDelta = 20 + Math.min(22, kills * 3);
      } else if (placement <= 16) {
        rankPointsDelta = 6 + Math.min(15, kills * 3);
      } else {
        rankPointsDelta = -12 + Math.min(12, kills * 3);
      }
      goldEarned = kills * 90 + (booyah ? 620 : Math.max(50, (34 - placement) * 18));
    }

    user.stats.rankPoints = isUserAdmin(user)
      ? Math.max(ADMIN_MIN_RANK_POINTS, user.stats.rankPoints + Math.max(0, rankPointsDelta))
      : Math.max(0, user.stats.rankPoints + rankPointsDelta);
    if (!isUserAdmin(user)) {
      user.inventory.gold += goldEarned;
    }
    saveStore();

    res.json({ goldEarned, rankPointsDelta, user: sanitizeUser(user) });
  });

  // 3.5 Claim Free Fire Rank Tier Rewards (STRICTLY NO DIAMONDS — Gold + Skins/Gloo only)
  app.post('/api/rank/claim', requireUser, (req: AuthedRequest, res) => {
    const tierId = typeof req.body?.tierId === 'string' ? req.body.tierId : '';
    const tier = RANK_TIERS.find((t) => t.id === tierId);
    if (!tier) {
      res.status(400).json({ error: 'Hạng không hợp lệ.' });
      return;
    }

    const user = store.users[req.auth!.sub];
    user.inventory = normalizeInventory(user.inventory);
    const effectiveStats = getEffectiveStats(user);

    if (effectiveStats.rankPoints < tier.minRp) {
      res.status(400).json({ error: `Cần đạt ${tier.minRp.toLocaleString()} RP (${tier.name}) để nhận thưởng.` });
      return;
    }

    const claimed = new Set(user.inventory.claimedRankRewards ?? []);
    if (claimed.has(tier.id)) {
      res.status(400).json({ error: 'Bạn đã nhận phần thưởng hạng này rồi.' });
      return;
    }

    claimed.add(tier.id);
    user.inventory.claimedRankRewards = Array.from(claimed);

    // Strictly NO diamonds granted — only Gold + cosmetics
    if (!isUserAdmin(user)) {
      user.inventory.gold += tier.rewardGold;
      if (tier.rewardWeapon) {
        const list = new Set(user.inventory.unlockedWeaponSkins[tier.rewardWeapon.weaponId] ?? ['default']);
        list.add(tier.rewardWeapon.skinId);
        user.inventory.unlockedWeaponSkins[tier.rewardWeapon.weaponId] = Array.from(list);
      }
      if (tier.rewardCharacter) {
        const list = new Set(user.inventory.unlockedCharacters);
        list.add(tier.rewardCharacter.skinId);
        user.inventory.unlockedCharacters = Array.from(list);
      }
      if (tier.rewardGloo) {
        const list = new Set(user.inventory.unlockedGlooSkins);
        list.add(tier.rewardGloo.skinId);
        user.inventory.unlockedGlooSkins = Array.from(list);
      }
    }

    user.inventory.transactions = [
      {
        id: crypto.randomUUID(),
        title: `Thưởng Rank ${tier.name}`,
        amountLabel: tier.rewardLabel,
        method: 'Xếp Hạng',
        createdAt: Date.now(),
      },
      ...user.inventory.transactions,
    ].slice(0, 40);

    saveStore();
    res.json({ claimedTierId: tier.id, rewardLabel: tier.rewardLabel, user: sanitizeUser(user) });
  });

  // 4. Exclusive Owner Admin Panel (Strictly locked to Google account bot522409@gmail.com)
  app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    const revenueVnd = store.orders
      .filter((o) => o.status === 'paid')
      .reduce((acc, o) => acc + o.amountVnd, 0);
    res.json({
      orders: store.orders.slice(0, 100),
      revenueVnd,
      totalUsers: Object.keys(store.users).length,
      merchant: getEffectiveMerchantConfig(),
      banks: VIETNAM_BANKS,
    });
  });

  app.get('/api/admin/users', requireAdmin, (_req, res) => {
    const users = Object.values(store.users)
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((u) => {
        const inv = normalizeInventory(u.inventory);
        const wSkinCount = ALL_WEAPON_IDS.reduce(
          (acc, wId) => acc + (inv.unlockedWeaponSkins[wId]?.length ?? 1),
          0
        );
        return {
          id: u.id,
          username: u.username,
          displayName: u.displayName,
          email: u.email,
          authProvider: u.authProvider,
          diamonds: inv.diamonds,
          gold: inv.gold,
          rankPoints: getEffectiveStats(u).rankPoints,
          unlockedCount: wSkinCount + inv.unlockedCharacters.length + inv.unlockedGlooSkins.length,
        };
      });
    res.json({ users });
  });

  app.post('/api/admin/grant', requireAdmin, (req, res) => {
    const targetUserId = typeof req.body?.targetUserId === 'string' ? req.body.targetUserId : '';
    const action = typeof req.body?.action === 'string' ? req.body.action : '';
    const user = store.users[targetUserId];
    if (!user) {
      res.status(404).json({ error: 'Không tìm thấy tài khoản người chơi.' });
      return;
    }

    user.inventory = normalizeInventory(user.inventory);
    let summary = '';

    if (action === 'add_currency') {
      const rawD = Number(req.body?.diamondsDelta ?? 0);
      const rawG = Number(req.body?.goldDelta ?? 0);
      const dDelta = Number.isFinite(rawD) ? Math.max(-10000000, Math.min(100000000, Math.trunc(rawD))) : 0;
      const gDelta = Number.isFinite(rawG) ? Math.max(-10000000, Math.min(100000000, Math.trunc(rawG))) : 0;

      if (dDelta === 0 && gDelta === 0) {
        res.status(400).json({ error: 'Số Kim Cương hoặc Vàng cần cấp phải khác 0.' });
        return;
      }

      user.inventory.diamonds = Math.max(0, user.inventory.diamonds + dDelta);
      user.inventory.gold = Math.max(0, user.inventory.gold + gDelta);
      const parts: string[] = [];
      if (dDelta !== 0) parts.push(`${dDelta > 0 ? '+' : ''}${dDelta.toLocaleString('vi-VN')} KC`);
      if (gDelta !== 0) parts.push(`${gDelta > 0 ? '+' : ''}${gDelta.toLocaleString('vi-VN')} Vàng`);
      summary = `Admin cấp ${parts.join(' & ')}`;
    } else if (action === 'unlock_all') {
      const allWeaponSkins = Object.keys(WEAPON_SKINS) as WeaponSkinId[];
      for (const wId of ALL_WEAPON_IDS) {
        user.inventory.unlockedWeaponSkins[wId] = [...allWeaponSkins];
      }
      user.inventory.unlockedCharacters = Object.keys(CHARACTER_SKINS) as CharacterSkinId[];
      user.inventory.unlockedGlooSkins = Object.keys(GLOO_SKINS) as GlooSkinId[];
      summary = 'Admin mở khóa TOÀN BỘ Súng, Skin & Bom Keo';
    } else if (action === 'grant_weapon_skin') {
      const weaponId = req.body?.weaponId as WeaponId | 'all';
      const skinId = req.body?.weaponSkinId as WeaponSkinId;
      if (!WEAPON_SKINS[skinId]) {
        res.status(400).json({ error: 'Skin súng không hợp lệ.' });
        return;
      }
      if (weaponId === 'all') {
        for (const wId of ALL_WEAPON_IDS) {
          const set = new Set(user.inventory.unlockedWeaponSkins[wId]);
          set.add(skinId);
          user.inventory.unlockedWeaponSkins[wId] = Array.from(set);
          user.inventory.equippedWeaponSkins[wId] = skinId;
        }
        summary = `Admin tặng skin ${WEAPON_SKINS[skinId].name} cho TẤT CẢ súng`;
      } else if (WEAPONS[weaponId]) {
        const set = new Set(user.inventory.unlockedWeaponSkins[weaponId]);
        set.add(skinId);
        user.inventory.unlockedWeaponSkins[weaponId] = Array.from(set);
        user.inventory.equippedWeaponSkins[weaponId] = skinId;
        summary = `Admin tặng skin ${WEAPONS[weaponId].name} - ${WEAPON_SKINS[skinId].name}`;
      } else {
        res.status(400).json({ error: 'Loại súng không hợp lệ.' });
        return;
      }
    } else if (action === 'grant_character_skin') {
      const skinId = req.body?.characterSkinId as CharacterSkinId;
      if (!CHARACTER_SKINS[skinId]) {
        res.status(400).json({ error: 'Trang phục không hợp lệ.' });
        return;
      }
      const set = new Set(user.inventory.unlockedCharacters);
      set.add(skinId);
      user.inventory.unlockedCharacters = Array.from(set);
      user.inventory.equippedCharacter = skinId;
      summary = `Admin tặng trang phục ${CHARACTER_SKINS[skinId].name}`;
    } else if (action === 'grant_gloo_skin') {
      const skinId = req.body?.glooSkinId as GlooSkinId;
      if (!GLOO_SKINS[skinId]) {
        res.status(400).json({ error: 'Bom Keo không hợp lệ.' });
        return;
      }
      const set = new Set(user.inventory.unlockedGlooSkins);
      set.add(skinId);
      user.inventory.unlockedGlooSkins = Array.from(set);
      user.inventory.equippedGloo = skinId;
      summary = `Admin tặng ${GLOO_SKINS[skinId].name}`;
    } else {
      res.status(400).json({ error: 'Hành động quản trị không hợp lệ.' });
      return;
    }

    user.inventory.transactions.unshift({
      id: `adm_${Date.now()}`,
      title: summary,
      amountLabel: 'Quản Trị Viên',
      method: ADMIN_EMAIL,
      createdAt: Date.now(),
    });
    user.inventory.transactions = user.inventory.transactions.slice(0, 25);
    saveStore();

    res.json({
      message: summary,
      targetUser: sanitizeUser(user),
    });
  });

  app.post('/api/admin/merchant-config', requireAdmin, (req, res) => {
    const bankBin = typeof req.body?.bankBin === 'string' ? req.body.bankBin.trim() : '';
    const accountNumber =
      typeof req.body?.accountNumber === 'string' ? req.body.accountNumber.replace(/\s+/g, '') : '';
    const accountName =
      typeof req.body?.accountName === 'string' ? req.body.accountName.trim().toUpperCase() : '';

    const bank = VIETNAM_BANKS.find((b) => b.bin === bankBin);
    if (!bank) {
      res.status(400).json({ error: 'Ngân hàng không hợp lệ.' });
      return;
    }
    if (!/^[a-zA-Z0-9]{5,24}$/.test(accountNumber)) {
      res.status(400).json({ error: 'Số tài khoản ngân hàng không hợp lệ (5–24 ký tự).' });
      return;
    }
    if (accountName.length < 2 || accountName.length > 60) {
      res.status(400).json({ error: 'Tên chủ tài khoản không hợp lệ.' });
      return;
    }

    store.merchantConfig = {
      bankBin: bank.bin,
      bankShortName: bank.shortName,
      accountNumber,
      accountName,
    };
    saveStore();
    res.json({ merchant: store.merchantConfig });
  });

  app.post('/api/admin/orders/:orderId/approve', requireAdmin, (req, res) => {
    const order = store.orders.find((o) => o.id === req.params.orderId);
    if (!order) {
      res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
      return;
    }
    if (order.status === 'paid') {
      res.json({ order });
      return;
    }
    creditOrderToUser(order);
    res.json({ order });
  });

  app.post('/api/admin/orders/:orderId/reject', requireAdmin, (req, res) => {
    const order = store.orders.find((o) => o.id === req.params.orderId);
    if (!order) {
      res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
      return;
    }
    if (order.status === 'paid') {
      res.status(400).json({ error: 'Đơn đã cộng Kim Cương, không thể hủy.' });
      return;
    }
    order.status = 'rejected';
    order.updatedAt = Date.now();
    saveStore();
    res.json({ order });
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    const peerId = `p_${crypto.randomBytes(4).toString('hex')}`;
    let joinedClient: LiveClient | null = null;

    sendJson(ws, { type: 'welcome', peerId, ...getPresenceSnapshot() });

    ws.on('message', (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawBuf.toString('utf8')) as Record<string, unknown>;
      } catch {
        return;
      }
      const type = typeof msg.type === 'string' ? msg.type : '';

      if (type === 'join') {
        const requestedMode: GameMode = msg.mode === 'cs' ? 'cs' : msg.mode === 'lw' ? 'lw' : 'br';
        const roomCode = sanitizeRoomCode(msg.roomCode);
        const existingRoom = roomCode ? activeRooms.get(roomCode) : undefined;
        // Keep players joining the same room code locked to the room's canonical mode
        const mode: GameMode = existingRoom ? existingRoom.mode : requestedMode;
        const rawName = typeof msg.name === 'string' ? msg.name.trim().slice(0, 20) : '';
        const wsToken = typeof msg.token === 'string' ? msg.token.trim() : '';
        const verified = wsToken ? verifyToken(wsToken) : null;
        const verifiedUser = verified && store.users[verified.sub] ? store.users[verified.sub] : undefined;
        const userId =
          verifiedUser?.id ||
          (typeof msg.userId === 'string' && store.users[msg.userId] ? msg.userId : undefined);
        const isAdminVerified = Boolean(
          verified &&
            verified.emailVerified &&
            verified.email?.toLowerCase() === ADMIN_EMAIL &&
            verifiedUser &&
            isUserAdmin(verifiedUser)
        );
        const charSkin =
          typeof msg.characterSkin === 'string' &&
          CHARACTER_SKINS[msg.characterSkin as CharacterSkinId]
            ? (msg.characterSkin as CharacterSkinId)
            : 'storm_trooper';
        const weaponId =
          typeof msg.weaponId === 'string' && WEAPONS[msg.weaponId as WeaponId]
            ? (msg.weaponId as WeaponId)
            : 'scar';
        const weaponSkin =
          typeof msg.weaponSkin === 'string' && WEAPON_SKINS[msg.weaponSkin as WeaponSkinId]
            ? (msg.weaponSkin as WeaponSkinId)
            : 'default';

        // Remove from previous room if rejoining
        if (joinedClient) {
          broadcastToRoom(
            joinedClient.mode,
            joinedClient.roomCode,
            { type: 'player_left', peerId },
            peerId
          );
          liveClients.delete(peerId);
        }

        const displayName = rawName || verifiedUser?.displayName || `Khach_${peerId.slice(-4).toUpperCase()}`;
        const team: TeamSide = mode === 'cs' || mode === 'lw' ? pickBalancedCsTeam(mode, roomCode) : 'red';
        joinedClient = {
          peerId,
          ws,
          mode,
          roomCode,
          userId,
          isAdmin: isAdminVerified,
          name: displayName,
          team,
          characterSkin: charSkin,
          weaponId,
          weaponSkin,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          pitch: 0,
          hp: 200,
          alive: true,
          isCrouching: false,
          isAds: false,
          moving: false,
        };
        liveClients.set(peerId, joinedClient);

        if (roomCode) {
          const now = Date.now();
          if (existingRoom) {
            existingRoom.lastActiveAt = now;
          } else {
            activeRooms.set(roomCode, {
              roomCode,
              mode,
              hostName: displayName,
              hostUserId: userId,
              createdAt: now,
              lastActiveAt: now,
            });
          }
        }

        const peers = Array.from(liveClients.values())
          .filter((c) => c.mode === mode && c.roomCode === roomCode && c.peerId !== peerId)
          .map(serializePeer);

        sendJson(ws, {
          type: 'room_init',
          peerId,
          mode,
          roomCode,
          team,
          peers,
          ...getPresenceSnapshot(),
        });

        broadcastToRoom(
          mode,
          roomCode,
          { type: 'player_joined', player: serializePeer(joinedClient) },
          peerId
        );
        broadcastPresence();
        return;
      }

      if (!joinedClient) return;

      if (type === 'state') {
        const num = (v: unknown, fallback: number, min: number, max: number) => {
          const n = Number(v);
          return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
        };
        joinedClient.x = num(msg.x, joinedClient.x, -2100, 2100);
        joinedClient.y = num(msg.y, joinedClient.y, -20, 120);
        joinedClient.z = num(msg.z, joinedClient.z, -2100, 2100);
        joinedClient.yaw = num(msg.yaw, joinedClient.yaw, -100, 100);
        joinedClient.pitch = num(msg.pitch, joinedClient.pitch, -2, 2);
        joinedClient.hp = num(msg.hp, joinedClient.hp, 0, 225);
        joinedClient.alive = Boolean(msg.alive);
        joinedClient.isCrouching = Boolean(msg.isCrouching);
        joinedClient.isAds = Boolean(msg.isAds);
        joinedClient.moving = Boolean(msg.moving);

        if (typeof msg.weaponId === 'string' && WEAPONS[msg.weaponId as WeaponId]) {
          joinedClient.weaponId = msg.weaponId as WeaponId;
        }
        if (typeof msg.weaponSkin === 'string' && WEAPON_SKINS[msg.weaponSkin as WeaponSkinId]) {
          joinedClient.weaponSkin = msg.weaponSkin as WeaponSkinId;
        }
        if (
          typeof msg.characterSkin === 'string' &&
          CHARACTER_SKINS[msg.characterSkin as CharacterSkinId]
        ) {
          joinedClient.characterSkin = msg.characterSkin as CharacterSkinId;
        }

        broadcastToRoom(
          joinedClient.mode,
          joinedClient.roomCode,
          { type: 'player_state', player: serializePeer(joinedClient) },
          peerId
        );
        return;
      }

      if (type === 'shoot') {
        const sx = Number(msg.sx);
        const sy = Number(msg.sy);
        const sz = Number(msg.sz);
        const ex = Number(msg.ex);
        const ey = Number(msg.ey);
        const ez = Number(msg.ez);
        if (![sx, sy, sz, ex, ey, ez].every(Number.isFinite)) return;
        broadcastToRoom(
          joinedClient.mode,
          joinedClient.roomCode,
          {
            type: 'shoot',
            peerId,
            sx,
            sy,
            sz,
            ex,
            ey,
            ez,
            weaponId: joinedClient.weaponId,
            tracerColor: Number.isFinite(Number(msg.tracerColor))
              ? Number(msg.tracerColor)
              : 0xfef08a,
          },
          peerId
        );
        return;
      }

      if (type === 'gloo') {
        const x = Number(msg.x);
        const z = Number(msg.z);
        const yaw = Number(msg.yaw);
        if (![x, z, yaw].every(Number.isFinite)) return;
        const skinId =
          typeof msg.skinId === 'string' && GLOO_SKINS[msg.skinId as GlooSkinId]
            ? (msg.skinId as GlooSkinId)
            : 'ice_blue';
        broadcastToRoom(
          joinedClient.mode,
          joinedClient.roomCode,
          { type: 'gloo', peerId, x, z, yaw, skinId },
          peerId
        );
        return;
      }

      if (type === 'hit') {
        const targetPeerId = typeof msg.targetPeerId === 'string' ? msg.targetPeerId : '';
        const target = liveClients.get(targetPeerId);
        if (
          !target ||
          target.mode !== joinedClient.mode ||
          target.roomCode !== joinedClient.roomCode ||
          target.peerId === peerId
        ) {
          return;
        }
        if (joinedClient.mode === 'cs' && target.team === joinedClient.team) return;

        const rawDmg = Number(msg.damage);
        if (joinedClient.mode === 'lw' && target.team === joinedClient.team) return;
        const damage = Number.isFinite(rawDmg) ? Math.min(240, Math.max(1, Math.round(rawDmg))) : 0;
        if (damage <= 0) return;

        const weaponName =
          typeof msg.weaponName === 'string' ? msg.weaponName.slice(0, 24) : 'SCAR-L';
        const isHead = Boolean(msg.headshot);

        sendJson(target.ws, {
          type: 'damaged_by_player',
          attackerPeerId: peerId,
          attackerName: joinedClient.name,
          damage,
          weaponName,
          headshot: isHead,
        });
        return;
      }

      if (type === 'eliminate') {
        const killerName =
          typeof msg.killerName === 'string' ? msg.killerName.slice(0, 24) : 'Người chơi';
        const weaponName =
          typeof msg.weaponName === 'string' ? msg.weaponName.slice(0, 24) : 'SCAR-L';
        const headshot = Boolean(msg.headshot);
        broadcastToRoom(joinedClient.mode, joinedClient.roomCode, {
          type: 'kill_feed',
          killer: killerName,
          victim: joinedClient.name,
          victimPeerId: peerId,
          killerPeerId: typeof msg.killerPeerId === 'string' ? msg.killerPeerId : '',
          weaponName,
          headshot,
        });
        return;
      }

      if (type === 'wipe_room') {
        // Strictly Admin-only (verified Google JWT on join)
        if (!joinedClient.isAdmin) return;
        for (const c of liveClients.values()) {
          if (
            c.mode === joinedClient.mode &&
            c.roomCode === joinedClient.roomCode &&
            c.peerId !== peerId &&
            c.ws.readyState === WebSocket.OPEN
          ) {
            // Skip teammates in CS/LW
            if ((joinedClient.mode === 'cs' || joinedClient.mode === 'lw') && c.team === joinedClient.team) {
              continue;
            }
            sendJson(c.ws, {
              type: 'admin_wipe',
              killerPeerId: peerId,
              killerName: joinedClient.name,
            });
          }
        }
        return;
      }
    });

    ws.on('close', () => {
      if (joinedClient) {
        liveClients.delete(peerId);
        broadcastToRoom(
          joinedClient.mode,
          joinedClient.roomCode,
          { type: 'player_left', peerId },
          peerId
        );
        broadcastPresence();
      }
    });

    ws.on('error', () => {
      // handled on close
    });
  });

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FIREZONE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
