import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  ACTIVE_CHARACTERS,
  normalizeTacticalLoadout,
  type PassiveCharacterId,
  type TacticalLoadout,
} from './characters';
import { MultiplayerClient, RemotePeerSnapshot } from './multiplayer';
import { CHARACTER_SKINS, GLOO_SKINS, WEAPON_SKINS } from './skins';
import {
  ALL_WEAPON_IDS,
  CharacterSkinId,
  CsPhase,
  DamageIndicator,
  DEFAULT_FF_SENSITIVITY,
  DifficultyLevel,
  FloatingDamage,
  GameMode,
  GameSettings,
  GlooSkinId,
  HudSnapshot,
  KillFeedItem,
  MinimapBlip,
  PlayerInventory,
  TeamSide,
  WEAPONS,
  WeaponId,
  WeaponSkinId,
  WeaponSlotState,
} from './types';
import {
  ColliderBox,
  createClashSquadArena,
  createGlooWallMesh,
  createIslandEnvironment,
  createLoneWolfArena,
  createNameplateSprite,
  createSoldierModel,
  createWeaponModel,
  CS_ARENA_HALF_L,
  CS_ARENA_HALF_W,
  getLocationName,
  getTeamSpawnPoint,
  getWalkableHeightAt,
  groundHeightAt,
  ISLAND_PLAY_RADIUS,
  IslandEnvironment,
  LANDMARKS,
  LW_ARENA_HALF_L,
  LW_ARENA_HALF_W,
  SoldierRig,
} from './world';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();

const BOT_NAMES = [
  'Hoang_FF',
  'Sniper_VN',
  'BooyahKing',
  'Linh_99',
  'Tuan_Pro',
  'Kuro_X',
  'Hai_Bermuda',
  'Ghost_SG',
  'Minh_AK47',
  'Viper_07',
  'Quang_M18',
  'Shadow_HN',
  'Dat_BoKeo',
  'Long_AWM',
  'Bao_Rush',
  'An_Groza',
  'Khanh_MP40',
  'Duc_Headshot',
  'Phuc_Pro',
  'Khoa_AWM',
  'Vy_Sniper',
  'Huy_999',
  'Nam_Rush',
  'Tam_BoKeo',
  'Son_VN',
  'My_Ghost',
  'Cuong_M4',
  'Thao_FF',
  'Tien_Hero',
  'Phat_OneTap',
  'Ngan_X',
  'Khang_Titan',
];

const CS_ALLY_NAMES = ['Hung_Pro', 'Nam_SG', 'Minh_VN'];
const CS_ENEMY_NAMES = ['Kira_X', 'Viper_99', 'Bao_AWM', 'Zed_FF'];
const LW_DUEL_PAIRS: [WeaponId, WeaponId][] = [
  ['ak47', 'm1887'],
  ['groza', 'mp40'],
  ['awm', 'm1887'],
  ['scar', 'vector'],
  ['m4a1', 'm1014'],
];

interface Tracer {
  mesh: THREE.Mesh;
  life: number;
}

interface Spark {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface GlooInstance {
  id: string;
  mesh: THREE.Group;
  collider: ColliderBox;
  hp: number;
  maxHp: number;
  spawnAt: number;
}

type LootKind =
  | { type: 'weapon'; weaponId: WeaponId }
  | { type: 'medkit'; count: number }
  | { type: 'gloo'; count: number }
  | { type: 'armor'; amount: number }
  | { type: 'ammo'; amount: number };

interface LootDrop {
  id: string;
  kind: LootKind;
  label: string;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
}

interface BotActor {
  id: string;
  name: string;
  team: TeamSide | 'solo';
  rig: SoldierRig;
  nameplate?: THREE.Sprite;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  armor: number;
  alive: boolean;
  weaponId: WeaponId;
  glooCount: number;
  nextShotAt: number;
  nextThinkAt: number;
  patrolTarget: THREE.Vector3;
  strafeDir: number;
  flashUntil: number;
  stridePhase: number;
  nextHealAt: number;
  nextGlooAt: number;
  jumpVelY: number;
  isCrouching: boolean;
  crouchUntil: number;
  aggroPlayerUntil: number;
  botIndex: number;
}

interface RemotePlayerActor {
  peerId: string;
  name: string;
  team: TeamSide;
  rig: SoldierRig;
  nameplate: THREE.Sprite;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  targetPitch: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  hp: number;
  alive: boolean;
  moving: boolean;
  isCrouching: boolean;
  isAds: boolean;
  weaponId: WeaponId;
  weaponSkin: WeaponSkinId;
  characterSkin: CharacterSkinId;
  stridePhase: number;
  flashUntil: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onDamagePopup: (popup: FloatingDamage) => void;
  onMatchEnd: (result: {
    mode: GameMode;
    booyah: boolean;
    placement: number;
    kills: number;
    headshots: number;
    damageDealt: number;
    survivalTimeSec: number;
  }) => void;
}

export interface EngineIdentity {
  userId?: string;
  displayName?: string;
  isAdmin?: boolean;
  roomCode?: string;
  authToken?: string;
  noBots?: boolean;
}

interface FinisherFx {
  ring: THREE.Mesh;
  beam: THREE.Mesh;
  life: number;
  maxLife: number;
  isHeadshot: boolean;
}

export class BattleRoyaleEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  public sound: SoundEngine;
  private mode: GameMode;
  private identity: EngineIdentity;
  private activeRoomCode = '';
  private mp: MultiplayerClient | null = null;
  private mpConnected = false;
  private onlineCount = 1;
  private roomHumans = 1;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private muzzlePointLight!: THREE.PointLight;
  private env!: IslandEnvironment;
  private isSoftwareGl = false;

  private playerRig!: SoldierRig;
  private playerX = 0;
  private playerY = 4;
  private playerZ = 18;
  private playerVelX = 0;
  private playerVelY = 0;
  private playerVelZ = 0;
  private playerGrounded = true;
  private playerYaw = Math.PI;
  private playerPitch = 0.04;
  private playerStride = 0;
  private lastFootstepStep = -1;

  private hp = 200;
  private maxHp = 200;
  private armor = 60;
  private maxArmor = 100;
  private medkits = 2;
  private glooWalls = 3;
  private kills = 0;
  private headshots = 0;
  private damageDealt = 0;
  private matchStatus: 'playing' | 'booyah' | 'eliminated' = 'playing';
  private placement = 19;
  private eliminatedBy: string | null = null;
  private matchStartTime = performance.now();

  // Clash Squad (Tử Chiến 4v4) state
  private csMyTeam: TeamSide = 'blue';
  private csRound = 1;
  private csBlueScore = 0;
  private csRedScore = 0;
  private csPhase: CsPhase = 'buy';
  private csPhaseTimer = 12;
  private csCash = 800;
  private csLastRoundWinner: TeamSide | null = null;
  private csPlayerAliveThisRound = true;

  // Lone Wolf (Lang Chiến 1v1) state
  private lwRound = 1;
  private lwMyScore = 0;
  private lwEnemyScore = 0;
  private lwPhase: CsPhase = 'buy';
  private lwPhaseTimer = 10;
  private lwPicker: 'player' | 'enemy' = 'player';
  private lwSelectedGuns: [WeaponId, WeaponId] = ['ak47', 'm1887'];
  private lwLastRoundWinner: TeamSide | null = null;
  private lwPlayerAliveThisRound = true;
  private botTickCounter = 0;

  // BR In-Match Shop + Kill Streak Finisher State
  private brCoins = 600;
  private brShopOpen = false;
  // Tactical Active/Passive Character Skills
  private tactical: TacticalLoadout = normalizeTacticalLoadout();
  private skillActiveUntil = 0;
  private skillCooldownUntil = 0;
  private skillAlokTickAt = 0;
  private skillAuraRing: THREE.Mesh | null = null;
  private isStealthed = false;
  private josephBoostUntil = 0;
  private damageIndicators: DamageIndicator[] = [];
  private damageIndicatorSeq = 1;
  // Admin-exclusive mystic dark aura & running lightning arcs
  private adminAuraGroup: THREE.Group | null = null;
  private adminAuraRing: THREE.Mesh | null = null;
  private adminAuraShards: THREE.Mesh[] = [];
  private adminLightningArcs: Array<{ line: THREE.Line; life: number; maxLife: number }> = [];
  private nextAdminBoltAt = 0;
  private killStreak = 0;
  private lastKillAt = 0;
  private killBannerSeq = 0;
  private lastKillBanner: HudSnapshot['lastKillBanner'] = null;
  private finisherEffects: FinisherFx[] = [];

  private slots: [WeaponSlotState | null, WeaponSlotState | null] = [null, null];
  private activeSlot: 0 | 1 = 0;
  private lastShotAt = 0;
  private isReloading = false;
  private reloadStartedAt = 0;
  private isHealing = false;
  private healStartedAt = 0;
  private emoteActiveUntil = 0;
  private emoteStartedAt = 0;
  private nextEmoteFxAt = 0;
  private isAds = false;
  private awmHoldScoping = false;
  private isCrouching = false;
  private isFiringHeld = false;
  private autoSprintEnabled = true;
  private recoilOffset = 0;
  private hitmarkerTime = 0;
  private hitmarkerHeadshot = false;
  private playerFlashUntil = 0;

  private keys: Record<string, boolean> = {};
  private touchMove = { x: 0, y: 0 };
  private pointerLocked = false;
  private isMouseDragging = false;
  private lastMousePos = { x: 0, y: 0 };
  private settings: GameSettings;
  private inventory: PlayerInventory;

  private bots: BotActor[] = [];
  private remotePlayers = new Map<string, RemotePlayerActor>();
  private lootDrops: LootDrop[] = [];
  private glooInstances: GlooInstance[] = [];
  private tracers: Tracer[] = [];
  private sparks: Spark[] = [];
  private dustPuffs: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number; maxLife: number }[] = [];
  private killFeed: KillFeedItem[] = [];
  private killFeedSeq = 1;
  private damageSeq = 1;
  private gunfirePings: { x: number; z: number; expiresAt: number; type?: 'gunfire' | 'enemy_human' }[] = [];

  private tracerGeo = new THREE.BoxGeometry(0.045, 0.045, 1.65);
  private tracerMats = new Map<number, THREE.MeshBasicMaterial>();
  private lightningMats = new Map<number, THREE.LineBasicMaterial>();
  private tracerMatBot = new THREE.MeshBasicMaterial({ color: 0xfb923c });
  private sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
  private sparkMatHit = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  private sparkMatEnv = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  private sparkMats = new Map<number, THREE.MeshBasicMaterial>();
  private dustGeo = new THREE.SphereGeometry(0.14, 6, 6);
  private dustMat = new THREE.MeshBasicMaterial({ color: 0xd6cfc2, transparent: true, opacity: 0.48 });
  private finisherRingGeo = new THREE.RingGeometry(0.55, 0.95, 28);
  private finisherBeamGeo = new THREE.CylinderGeometry(0.18, 0.65, 9.5, 14, 1, true);

  private zonePhase = 1;
  private zoneCenter = new THREE.Vector2(0, 0);
  private zoneRadius = 228;
  private nextZoneCenter = new THREE.Vector2(0, 0);
  private nextZoneRadius = 150;
  private zonePhaseElapsed = 0;
  private zoneWaitSec = 26;
  private zoneShrinkSec = 20;
  private lastZoneDamageTick = 0;

  private frameId = 0;
  private disposed = false;
  private paused = false;
  private lastTime = performance.now();
  private lastRenderTime = performance.now();
  private lastHudPush = 0;
  private currentFov = 65;

  private fpsCounterFrames = 0;
  private fpsCounterWindowStart = performance.now();
  private currentFps = 60;

  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: MouseEvent | KeyboardEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: (e: MouseEvent) => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onPointerLockChangeBound: () => void;
  private onResizeBound: () => void;

  constructor(
    container: HTMLElement,
    settings: GameSettings,
    inventory: PlayerInventory,
    callbacks: EngineCallbacks,
    identity: EngineIdentity = {}
  ) {
    this.container = container;
    this.settings = { ...settings, graphics: { ...settings.graphics } };
    this.tactical = normalizeTacticalLoadout(settings.tactical, Boolean(identity.isAdmin));
    this.mode = settings.mode || 'br';
    this.autoSprintEnabled = settings.autoSprint !== false;
    this.inventory = inventory;
    this.callbacks = callbacks;
    this.identity = identity;
    this.activeRoomCode = (identity.roomCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    this.brCoins = identity.isAdmin ? 999999 : 600;
    this.sound = new SoundEngine();
    this.sound.enabled = settings.soundEnabled;
    this.sound.setVolumes(settings.volumeMaster ?? 85, settings.volumeSfx ?? 90);

    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this) as (e: MouseEvent | KeyboardEvent) => void;
    this.onMouseDownBound = this.handleMouseDown.bind(this);
    this.onMouseUpBound = this.handleMouseUp.bind(this);
    this.onMouseMoveBound = this.handleMouseMove.bind(this);
    this.onContextMenuBound = (e) => e.preventDefault();
    this.onPointerLockChangeBound = this.handlePointerLockChange.bind(this);
    this.onResizeBound = this.handleResize.bind(this);

    this.initScene();
    this.initPlayerLoadout();

    if (this.mode === 'br') {
      this.spawnLootDrops();
      this.spawnBrBots(settings.difficulty);
      this.zoneRadius = 1920;
      this.planNextZone(1);
    } else if (this.mode === 'lw') {
      this.startLwRound(1);
    } else {
      this.startCsRound(1);
    }

    this.initMultiplayer();
    this.attachEvents();
    this.pushHud(true);

    this.lastTime = performance.now();
    this.lastRenderTime = this.lastTime;
    this.startLoop();
  }

  private getTracerMaterial(hex: number): THREE.MeshBasicMaterial {
    let mat = this.tracerMats.get(hex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: hex });
      this.tracerMats.set(hex, mat);
    }
    return mat;
  }

  private initScene() {
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = this.mode === 'lw' ? 0xd8b498 : this.mode === 'cs' ? 0xc0d6ea : 0xd4d9d8;
    this.scene.background = new THREE.Color(skyColor);
    this.scene.fog = new THREE.FogExp2(
      skyColor,
      this.mode === 'lw' ? 0.0016 : this.mode === 'cs' ? 0.00095 : 0.00032
    );

    this.camera = new THREE.PerspectiveCamera(
      65,
      w / h,
      0.2,
      this.mode === 'lw' ? 820 : this.mode === 'cs' ? 1200 : 4800
    );

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xa8d8ff, 0x614b34, 1.02);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.55);
    this.sunLight.position.set(78, 108, 56);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 320;
    const d = this.mode === 'lw' ? 52 : this.mode === 'cs' ? 82 : 88;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rim = new THREE.DirectionalLight(0x7cc4ff, 0.85);
    rim.position.set(-70, 46, -65);
    this.scene.add(rim);

    this.muzzlePointLight = new THREE.PointLight(0xfbbf24, 0, 16, 2);
    this.scene.add(this.muzzlePointLight);

    this.env =
      this.mode === 'lw'
        ? createLoneWolfArena(this.scene, this.renderer, this.isSoftwareGl)
        : this.mode === 'cs'
          ? createClashSquadArena(this.scene, this.renderer, this.isSoftwareGl)
          : createIslandEnvironment(this.scene, this.renderer, this.isSoftwareGl);

    this.playerRig = createSoldierModel({
      isPlayer: true,
      skinId: this.inventory.equippedCharacter,
      shadowTexture: this.env.shadowTexture,
    });
    this.playerRig.setCharacterSkin(this.inventory.equippedCharacter);

    if (this.mode === 'cs' || this.mode === 'lw') {
      const sp = getTeamSpawnPoint(this.csMyTeam, 1, this.mode);
      this.playerX = sp.x;
      this.playerZ = sp.z;
      this.playerY = 0;
      this.playerYaw = sp.yaw;
    } else {
      const spawnAngle = Math.random() * Math.PI * 2;
      this.playerX = Math.cos(spawnAngle) * 76;
      this.playerZ = Math.sin(spawnAngle) * 76;
      this.playerY = groundHeightAt(this.playerX, this.playerZ, 'br');
      this.playerYaw = Math.atan2(-this.playerX, -this.playerZ);
    }

    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.scene.add(this.playerRig.root);
    if (this.identity.isAdmin) {
      this.initAdminMysticAura();
    }

    this.applyGraphicsSettings();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private initMultiplayer() {
    const activeW = this.slots[this.activeSlot]?.weaponId ?? 'scar';
    const playerName =
      this.identity.displayName || `Khach_${Math.floor(1000 + Math.random() * 9000)}`;

    this.mp = new MultiplayerClient(
      {
        mode: this.mode,
        roomCode: this.activeRoomCode,
        name: playerName,
        userId: this.identity.userId,
        token: this.identity.authToken,
        characterSkin: this.inventory.equippedCharacter,
        weaponId: activeW,
        weaponSkin: this.getEquippedSkin(activeW),
      },
      {
        onConnectionChange: (connected) => {
          this.mpConnected = connected;
          this.pushHud(true);
        },
        onPresence: (p) => {
          this.onlineCount = Math.max(1, p.onlineCount);
        },
        onRoomInit: ({ mode, team, roomCode, peers, presence }) => {
          if (roomCode !== undefined) this.activeRoomCode = roomCode;
          this.onlineCount = Math.max(1, presence.onlineCount);
          this.roomHumans = peers.length + 1;
          if ((this.mode === 'cs' || this.mode === 'lw') && mode === this.mode && team !== this.csMyTeam) {
            this.csMyTeam = team;
            const sp = getTeamSpawnPoint(team, 1, this.mode);
            this.playerX = sp.x;
            this.playerZ = sp.z;
            this.playerY = 0;
            this.playerYaw = sp.yaw;
          }
          for (const peer of peers) {
            this.upsertRemotePlayer(peer);
          }
          this.pushHud(true);
        },
        onPlayerJoined: (peer) => {
          const prevCount = this.remotePlayers.size;
          this.upsertRemotePlayer(peer);
          this.roomHumans = this.remotePlayers.size + 1;
          this.addKillFeed(peer.name, 'Phòng Đấu', 'VÀO TRẬN', false, false, false);
          if (this.mode === 'lw' && this.identity.noBots && prevCount === 0 && this.remotePlayers.size === 1) {
            // Start a fresh, fair 1v1 Round 1 the moment the real opponent enters!
            this.lwMyScore = 0;
            this.lwEnemyScore = 0;
            this.startLwRound(1);
          }
          this.pushHud(true);
        },
        onPlayerLeft: (peerId) => {
          this.removeRemotePlayer(peerId);
          this.roomHumans = this.remotePlayers.size + 1;
          this.pushHud(true);
        },
        onPlayerState: (peer) => {
          this.upsertRemotePlayer(peer);
        },
        onShoot: (data) => {
          _v1.set(data.sx, data.sy, data.sz);
          _v2.set(data.ex, data.ey, data.ez);
          this.spawnTracer(_v1, _v2, true, data.tracerColor);
          const dist = Math.hypot(data.sx - this.playerX, data.sz - this.playerZ);
          if (dist < 90) {
            this.sound.playGunshot(data.weaponId, Math.max(0.06, 0.55 * (1 - dist / 90)));
            this.gunfirePings.push({
              x: data.sx,
              z: data.sz,
              expiresAt: performance.now() + 2400,
              type: 'enemy_human',
            });
            const shooter = this.remotePlayers.get(data.peerId);
            const isAlly = (this.mode === 'cs' || this.mode === 'lw') && shooter?.team === this.csMyTeam;
            if (!isAlly) {
              this.pushDamageIndicator(data.sx, data.sz, false, false, shooter?.name || 'Địch');
            }
          }
          const rp = this.remotePlayers.get(data.peerId);
          if (rp) {
            rp.flashUntil = performance.now() + 65;
          }
        },
        onGloo: (data) => {
          this.spawnGlooWall(data.x, data.z, data.yaw, data.skinId, false);
          const dist = Math.hypot(data.x - this.playerX, data.z - this.playerZ);
          if (dist < 45) this.sound.playGlooDeploy();
        },
        onDamagedByPlayer: (data) => {
          const attacker = this.remotePlayers.get(data.attackerPeerId);
          if (attacker) {
            this.pushDamageIndicator(attacker.x, attacker.z, true, Boolean(data.headshot), data.attackerName);
          }
          this.applyDamageToPlayer(
            data.damage,
            data.attackerName,
            data.weaponName,
            false,
            data.attackerPeerId,
            data.headshot
          );
        },
        onKillFeed: (data) => {
          this.addKillFeed(
            data.killer,
            data.victim,
            data.weaponName,
            data.headshot,
            data.killerPeerId === this.mp?.peerId,
            data.victimPeerId === this.mp?.peerId
          );
          if (data.killerPeerId === this.mp?.peerId) {
            const rp = this.remotePlayers.get(data.victimPeerId);
            this.handlePlayerEliminatedEnemy(
              data.victim,
              data.weaponName,
              data.headshot,
              rp ? rp.x : this.playerX,
              rp ? rp.y : this.playerY,
              rp ? rp.z : this.playerZ
            );
          }
        },
        onAdminWipe: (data) => {
          if (this.identity.isAdmin && this.hasPassive('p_admin_immortal')) return;
          this.applyDamageToPlayer(
            99999,
            data.killerName,
            'Phán Quyết Diệt Thế',
            false,
            data.killerPeerId,
            true
          );
        },
      }
    );
  }

  private upsertRemotePlayer(peer: RemotePeerSnapshot) {
    let rp = this.remotePlayers.get(peer.peerId);
    const isAlly = (this.mode === 'cs' || this.mode === 'lw') && peer.team === this.csMyTeam;
    const plateColor = isAlly ? '#38bdf8' : '#ef4444';

    if (!rp) {
      const rig = createSoldierModel({
        isPlayer: false,
        skinId: peer.characterSkin,
        visorTint: isAlly ? 0x38bdf8 : 0xef4444,
        shadowTexture: this.env.shadowTexture,
      });
      rig.setCharacterSkin(peer.characterSkin);
      rig.setWeapon(peer.weaponId, peer.weaponSkin);
      rig.root.position.set(peer.x, peer.y, peer.z);
      const nameplate = createNameplateSprite(peer.name, plateColor, 'ONLINE');
      nameplate.position.set(0, 2.38, 0);
      rig.root.add(nameplate);
      this.scene.add(rig.root);

      rp = {
        peerId: peer.peerId,
        name: peer.name,
        team: peer.team,
        rig,
        nameplate,
        targetX: peer.x,
        targetY: peer.y,
        targetZ: peer.z,
        targetYaw: peer.yaw,
        targetPitch: peer.pitch,
        x: peer.x,
        y: peer.y,
        z: peer.z,
        yaw: peer.yaw,
        pitch: peer.pitch,
        hp: peer.hp,
        alive: peer.alive,
        moving: peer.moving,
        isCrouching: peer.isCrouching,
        isAds: peer.isAds,
        weaponId: peer.weaponId,
        weaponSkin: peer.weaponSkin,
        characterSkin: peer.characterSkin,
        stridePhase: 0,
        flashUntil: 0,
      };
      this.remotePlayers.set(peer.peerId, rp);
      return;
    }

    rp.name = peer.name;
    rp.team = peer.team;
    rp.targetX = peer.x;
    rp.targetY = peer.y;
    rp.targetZ = peer.z;
    rp.targetYaw = peer.yaw;
    rp.targetPitch = peer.pitch;
    rp.hp = peer.hp;
    rp.alive = peer.alive;
    rp.moving = peer.moving;
    rp.isCrouching = peer.isCrouching;
    rp.isAds = peer.isAds;
    if (rp.characterSkin !== peer.characterSkin) {
      rp.characterSkin = peer.characterSkin;
      rp.rig.setCharacterSkin(peer.characterSkin);
    }
    if (rp.weaponId !== peer.weaponId || rp.weaponSkin !== peer.weaponSkin) {
      rp.weaponId = peer.weaponId;
      rp.weaponSkin = peer.weaponSkin;
      rp.rig.setWeapon(peer.weaponId, peer.weaponSkin);
    }
    rp.rig.root.visible = rp.alive;
  }

  private removeRemotePlayer(peerId: string) {
    const rp = this.remotePlayers.get(peerId);
    if (!rp) return;
    this.scene.remove(rp.rig.root);
    rp.nameplate.material.map?.dispose();
    rp.nameplate.material.dispose();
    rp.rig.dispose();
    this.remotePlayers.delete(peerId);
  }

  private applyGraphicsSettings() {
    const gfx = this.settings.graphics;
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
      return;
    }

    const maxDpr = Math.min(window.devicePixelRatio || 1, Math.min(gfx.renderScale, 1.5));
    this.renderer.setPixelRatio(maxDpr);

    const shadowsOn = gfx.shadows !== 'off';
    this.renderer.shadowMap.enabled = shadowsOn;
    this.sunLight.castShadow = shadowsOn;
    const shadowRes = gfx.shadows === 'ultra' ? 1024 : 768;
    if (this.sunLight.shadow.mapSize.width !== shadowRes) {
      this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
  }

  private initAdminMysticAura() {
    if (this.adminAuraGroup) return;
    const aura = new THREE.Group();

    // Sleek dark obsidian sigil ring under feet
    const ringGeo = new THREE.RingGeometry(0.68, 1.02, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x0b0812,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    aura.add(ring);
    this.adminAuraRing = ring;

    // Radiant golden-amber & sovereign trim ring matching Alok Awakened
    const trimGeo = new THREE.RingGeometry(1.0, 1.09, 28);
    const trimMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const trimRing = new THREE.Mesh(trimGeo, trimMat);
    trimRing.rotation.x = -Math.PI / 2;
    trimRing.position.y = 0.045;
    aura.add(trimRing);

    // Translucent dark-gold mystic shoulder halo ring
    const haloGeo = new THREE.TorusGeometry(0.66, 0.02, 6, 24);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.set(0, 1.28, -0.22);
    aura.add(halo);

    // 4 orbiting void-gold diamond shards
    const shardGeo = new THREE.OctahedronGeometry(0.095, 0);
    const shardMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.adminAuraShards = [];
    for (let i = 0; i < 4; i++) {
      const shard = new THREE.Mesh(shardGeo, shardMat);
      shard.scale.set(0.55, 1.65, 0.55);
      aura.add(shard);
      this.adminAuraShards.push(shard);
    }

    this.adminAuraGroup = aura;
    this.playerRig.root.add(aura);
  }

  private spawnAdminLightningArc(isSprinting: boolean) {
    if (!this.identity.isAdmin) return;
    const segments = isSprinting ? 6 : 5;
    const pts: THREE.Vector3[] = [];
    const angle = Math.random() * Math.PI * 2;
    const baseRadius = 0.35 + Math.random() * 0.65;
    let cx = this.playerX + Math.cos(angle) * baseRadius;
    let cz = this.playerZ + Math.sin(angle) * baseRadius;
    let cy = this.playerY + (0.18 + Math.random() * 0.5);
    pts.push(new THREE.Vector3(cx, cy, cz));

    // Trail slightly behind the player's running velocity for dramatic anime-like aura streaks
    const trailX = -this.playerVelX * 0.045;
    const trailZ = -this.playerVelZ * 0.045;

    for (let i = 1; i <= segments; i++) {
      cx += trailX + (Math.random() - 0.5) * 0.55;
      cz += trailZ + (Math.random() - 0.5) * 0.55;
      cy += (Math.random() - 0.25) * 0.42;
      cy = Math.max(this.playerY + 0.08, Math.min(this.playerY + 2.35, cy));
      pts.push(new THREE.Vector3(cx, cy, cz));
    }

    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const color =
      Math.random() < 0.42 ? 0xfbbf24 : Math.random() < 0.72 ? 0xfef08a : 0xa855f7;
    let mat = this.lightningMats.get(color);
    if (!mat) {
      mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.92, depthWrite: false });
      this.lightningMats.set(color, mat);
    }
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    const maxLife = isSprinting ? 0.16 : 0.12;
    this.adminLightningArcs.push({ line, life: maxLife, maxLife });

    if (this.adminLightningArcs.length > 8) {
      const oldest = this.adminLightningArcs.shift();
      if (oldest) {
        this.scene.remove(oldest.line);
        oldest.line.geometry.dispose();
      }
    }
  }

  private getEquippedSkin(weaponId: WeaponId): WeaponSkinId {
    const cur = this.inventory.equippedWeaponSkins[weaponId] ?? 'default';
    if (this.identity.isAdmin) {
      return WEAPON_SKINS.admin_sovereign ? 'admin_sovereign' : 'celestial_ember';
    }
    return cur;
  }

  private hasPassive(id: PassiveCharacterId): boolean {
    return this.tactical.passives.includes(id);
  }

  private isSkillActive(now = performance.now()): boolean {
    return now < this.skillActiveUntil;
  }

  private setStealthVisual(stealth: boolean) {
    if (this.isStealthed === stealth) return;
    this.isStealthed = stealth;
    this.playerRig.root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      if (obj === this.playerRig.headHitbox || obj === this.playerRig.bodyHitbox || obj === this.playerRig.shadowPlane) {
        return;
      }
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        if (!mat) continue;
        if (stealth) {
          if (mat.userData.__origOpacity === undefined) {
            mat.userData.__origOpacity = mat.opacity;
            mat.userData.__origTransparent = mat.transparent;
          }
          mat.transparent = true;
          mat.opacity = 0.22;
        } else if (mat.userData.__origOpacity !== undefined) {
          mat.opacity = mat.userData.__origOpacity;
          mat.transparent = mat.userData.__origTransparent;
        }
      }
    });
  }

  public triggerActiveSkill() {
    if (this.matchStatus !== 'playing' || this.paused) return;
    if (this.mode === 'cs' && this.csPhase !== 'fight') return;
    if (this.mode === 'lw' && this.lwPhase !== 'fight') return;
    const now = performance.now();
    if (now < this.skillCooldownUntil) return;

    const def = ACTIVE_CHARACTERS[this.tactical.active];
    if (def.adminOnly && !this.identity.isAdmin) return;
    this.skillActiveUntil = now + def.durationSec * 1000;
    this.skillCooldownUntil = now + def.cooldownSec * 1000;
    this.skillAlokTickAt = now + 900;
    this.sound.playPickup();

    if (def.id === 'admin_destroyer') {
      // Dramatic dark-purple lightning sky pillar + wipe ALL enemies
      this.spawnKillFinisherFx(this.playerX, this.playerY, this.playerZ, true, 0x9333ea);
      this.spawnDustPuff(this.playerX, this.playerY + 0.8, this.playerZ, 12);
      const killerName = this.identity.displayName || 'ADMIN';
      const aliveEnemies = this.bots.filter((b) => {
        if (!b.alive) return false;
        if ((this.mode === 'cs' || this.mode === 'lw') && b.team === this.csMyTeam) return false;
        return true;
      });
      for (const bot of aliveEnemies) {
        this.applyDamageToBot(
          bot,
          99999,
          true,
          killerName,
          'Phán Quyết Diệt Thế',
          true,
          new THREE.Vector3(bot.x, bot.y + 1.5, bot.z)
        );
      }
      // Also wipe enemy online humans in this room (server verifies Admin JWT!)
      this.mp?.sendWipeRoom();
      this.sound.playHitmarker(true);
    }

    if (def.id === 'phantom_cloak') {
      this.setStealthVisual(true);
    } else if (def.id === 'aegis_dome') {
      this.armor = Math.min(this.maxArmor, this.armor + 70);
    } else if (def.id === 'skyler_breaker') {
      // Shatter nearby gloo walls within 45m and heal +18 HP per destroyed wall (max +72)
      let broken = 0;
      const toBreak = this.glooInstances.filter((g) => {
        const d = Math.hypot(g.mesh.position.x - this.playerX, g.mesh.position.z - this.playerZ);
        return d <= 45;
      });
      for (const g of toBreak) {
        this.damageGloo(g, 9999);
        broken++;
      }
      if (broken > 0) {
        this.hp = Math.min(this.maxHp, this.hp + Math.min(72, broken * 18));
      } else {
        this.hp = Math.min(this.maxHp, this.hp + 15);
      }
      this.spawnDustPuff(this.playerX, this.playerY + 0.6, this.playerZ, 6);
    } else if (def.id === 'tatsuya_blink') {
      // Dash 12m forward along playerYaw safely through collision check
      const dashDist = 12;
      const dx = Math.sin(this.playerYaw) * dashDist;
      const dz = Math.cos(this.playerYaw) * dashDist;
      const target = this.resolveCollisions(
        this.playerX + dx,
        this.playerY,
        this.playerZ + dz,
        0.48,
        Boolean(this.identity.isAdmin)
      );
      this.playerX = target.x;
      this.playerZ = target.z;
      this.playerY = getWalkableHeightAt(
        this.playerX,
        this.playerZ,
        this.playerY + 1.0,
        this.mode,
        this.env.walkableSurfaces
      );
      this.spawnDustPuff(this.playerX, this.playerY, this.playerZ, 8);
    }

    if (!this.skillAuraRing) {
      const geo = new THREE.RingGeometry(0.95, 1.35, 32);
      const mat = new THREE.MeshBasicMaterial({
        color: def.auraColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      this.skillAuraRing = new THREE.Mesh(geo, mat);
      this.skillAuraRing.rotation.x = -Math.PI / 2;
      this.scene.add(this.skillAuraRing);
    } else {
      const mat = this.skillAuraRing.material as THREE.MeshBasicMaterial;
      mat.color.setHex(def.auraColor);
      mat.opacity = 0.72;
    }
    this.skillAuraRing.visible = def.id !== 'phantom_cloak';
    this.pushHud(true);
  }

  private initPlayerLoadout() {
    this.tactical = normalizeTacticalLoadout(this.settings.tactical, Boolean(this.identity.isAdmin));
    if (this.hasPassive('p_antonio')) {
      this.maxHp = 225;
      this.hp = 225;
      this.armor = Math.min(this.maxArmor, this.armor + 40);
    }
    if (this.identity.isAdmin) {
      this.medkits = 99;
      this.glooWalls = 99;
      this.armor = this.maxArmor;
    } else if (this.hasPassive('p_gloo')) {
      this.glooWalls += 1;
    }
    const starterId: WeaponId = this.identity.isAdmin
      ? 'groza'
      : this.mode === 'cs'
        ? 'mp40'
        : this.settings.preferredStarter || 'scar';
    const def = WEAPONS[starterId] ?? WEAPONS.scar;
    const secondaryId: WeaponId = this.identity.isAdmin
      ? 'awm'
      : starterId === 'mp40' || starterId === 'ump' || starterId === 'vector'
        ? 'm1887'
        : 'mp40';
    this.slots = [
      {
        weaponId: def.id,
        mag: def.magSize,
        reserve: this.identity.isAdmin ? 999 : Math.min(def.reserveMax, def.magSize * 4),
      },
      {
        weaponId: secondaryId,
        mag: WEAPONS[secondaryId].magSize,
        reserve: this.identity.isAdmin ? 999 : WEAPONS[secondaryId].magSize * 4,
      },
    ];
    this.activeSlot = 0;
    this.playerRig.setWeapon(def.id, this.getEquippedSkin(def.id));
  }

  private clearBots() {
    for (const bot of this.bots) {
      this.scene.remove(bot.rig.root);
      if (bot.nameplate) {
        bot.nameplate.material.map?.dispose();
        bot.nameplate.material.dispose();
      }
      bot.rig.dispose();
    }
    this.bots = [];
  }

  private clearGlooWalls() {
    for (const g of this.glooInstances) {
      this.scene.remove(g.mesh);
      const ci = this.env.colliders.indexOf(g.collider);
      if (ci >= 0) this.env.colliders.splice(ci, 1);
      const si = this.env.shootableObstacles.indexOf(g.mesh);
      if (si >= 0) this.env.shootableObstacles.splice(si, 1);
    }
    this.glooInstances = [];
  }

  // ---- CLASH SQUAD (TỬ CHIẾN 4v4) ----
  private startCsRound(roundNum: number) {
    this.csRound = roundNum;
    this.csPhase = 'buy';
    this.csPhaseTimer = 12;
    this.csLastRoundWinner = null;
    this.csPlayerAliveThisRound = true;
    this.isReloading = false;
    this.isHealing = false;
    this.isAds = false;
    this.isFiringHeld = false;
    this.isMouseDragging = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }

    this.hp = this.maxHp;
    this.armor = this.identity.isAdmin
      ? this.maxArmor
      : roundNum === 1
        ? 50
        : Math.min(this.maxArmor, this.armor + 25);
    if (this.identity.isAdmin) {
      this.medkits = 99;
      this.glooWalls = 99;
      this.csCash = 999999;
    } else if (roundNum === 1) {
      this.medkits = 2;
      this.glooWalls = 3;
      this.csCash = 800;
    } else {
      this.medkits = Math.max(this.medkits, 2);
      this.glooWalls = Math.max(this.glooWalls, 2);
    }

    // Refill magazines for equipped guns
    for (const s of this.slots) {
      if (s) {
        const d = WEAPONS[s.weaponId];
        s.mag = d.magSize;
        s.reserve = Math.min(d.reserveMax, d.magSize * 4);
      }
    }

    const sp = getTeamSpawnPoint(this.csMyTeam, 1);
    this.playerX = sp.x;
    this.playerZ = sp.z;
    this.playerY = 0;
    this.playerVelX = 0;
    this.playerVelY = 0;
    this.playerVelZ = 0;
    this.playerYaw = sp.yaw;
    this.playerPitch = 0.02;
    this.playerRig.root.visible = true;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);

    this.clearGlooWalls();
    this.clearBots();

    // Reset CS Zone ring
    this.zoneCenter.set(0, 0);
    this.zoneRadius = 242;
    this.nextZoneCenter.set(0, 0);
    this.nextZoneRadius = 24;
    this.env.zoneMesh.position.set(0, 22, 0);
    this.env.zoneMesh.scale.set(242, 1, 242);

    const enemyTeam: TeamSide = this.csMyTeam === 'blue' ? 'red' : 'blue';
    const skinPool = Object.keys(CHARACTER_SKINS) as CharacterSkinId[];
    const weaponPool: WeaponId[] =
      roundNum === 1 ? ['mp40', 'ump', 'vector'] : ['scar', 'ak47', 'm4a1', 'mp40', 'm1887', 'groza'];

    // 3 Ally Bots
    for (let i = 0; i < 3; i++) {
      const slotIdx = i === 0 ? 0 : i + 1;
      const asp = getTeamSpawnPoint(this.csMyTeam, slotIdx);
      const skinId = skinPool[(i + roundNum) % skinPool.length];
      const wId = weaponPool[(i + roundNum) % weaponPool.length];
      this.spawnCsBot(`ally_${i}`, CS_ALLY_NAMES[i], this.csMyTeam, asp.x, asp.z, asp.yaw, skinId, wId);
    }

    // 4 Enemy Bots
    for (let i = 0; i < 4; i++) {
      const esp = getTeamSpawnPoint(enemyTeam, i);
      const skinId = skinPool[(i + roundNum + 5) % skinPool.length];
      const wId = weaponPool[(i + roundNum + 2) % weaponPool.length];
      this.spawnCsBot(`enemy_${i}`, CS_ENEMY_NAMES[i], enemyTeam, esp.x, esp.z, esp.yaw, skinId, wId);
    }

    this.pushHud(true);
  }

  private spawnCsBot(
    id: string,
    name: string,
    team: TeamSide,
    x: number,
    z: number,
    yaw: number,
    skinId: CharacterSkinId,
    weaponId: WeaponId
  ) {
    if (this.identity.noBots) return;
    const isAlly = team === this.csMyTeam;
    const isPro = this.settings.difficulty === 'pro';
    const rig = createSoldierModel({
      isPlayer: false,
      skinId,
      visorTint: isAlly ? 0x38bdf8 : 0xef4444,
      shadowTexture: this.env.shadowTexture,
    });
    rig.setCharacterSkin(skinId);
    rig.setWeapon(weaponId, 'default');
    rig.root.position.set(x, 0, z);

    const nameplate = createNameplateSprite(name, isAlly ? '#38bdf8' : '#f87171', '[BOT]');
    nameplate.position.set(0, 2.38, 0);
    rig.root.add(nameplate);
    this.scene.add(rig.root);

    const baseHp = isPro ? 190 : 165;
    this.bots.push({
      id,
      name,
      team,
      rig,
      nameplate,
      x,
      y: 0,
      z,
      yaw,
      hp: baseHp,
      maxHp: baseHp,
      armor: isPro ? 60 : 35,
      alive: true,
      weaponId,
      glooCount: 2,
      nextShotAt: performance.now() + 900 + Math.random() * 800,
      nextThinkAt: 0,
      patrolTarget: new THREE.Vector3((Math.random() - 0.5) * 32, 0, (Math.random() - 0.5) * 18),
      strafeDir: Math.random() < 0.5 ? 1 : -1,
      flashUntil: 0,
      stridePhase: 0,
      nextHealAt: 0,
      nextGlooAt: 0,
      jumpVelY: 0,
      isCrouching: false,
      crouchUntil: 0,
      aggroPlayerUntil: 0,
      botIndex: this.bots.length,
    });
  }

  // ---- LONE WOLF (LANG CHIẾN 1v1 - BO9 / FIRST TO 5) ----
  private startLwRound(roundNum: number) {
    this.lwRound = roundNum;
    this.lwPhase = 'buy';
    this.lwLastRoundWinner = null;
    this.lwPlayerAliveThisRound = true;
    this.isReloading = false;
    this.isHealing = false;
    this.isAds = false;
    this.isFiringHeld = false;

    this.hp = this.maxHp;
    this.armor = this.maxArmor;
    this.medkits = this.identity.isAdmin ? 99 : 2;
    this.glooWalls = this.identity.isAdmin ? 99 : 4;

    // Alternating pick every 2 rounds (R1-2 player, R3-4 enemy, R5-6 player...)
    const block = Math.floor((roundNum - 1) / 2);
    this.lwPicker = block % 2 === 0 ? 'player' : 'enemy';
    this.lwPhaseTimer = this.lwPicker === 'player' ? 10 : 4;
    this.isMouseDragging = false;
    if (this.lwPicker === 'player' && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }

    if (this.lwPicker === 'enemy' && (roundNum - 1) % 2 === 0) {
      this.lwSelectedGuns = LW_DUEL_PAIRS[block % LW_DUEL_PAIRS.length];
    }
    this.applyLwWeapons(this.lwSelectedGuns[0], this.lwSelectedGuns[1]);

    const sp = getTeamSpawnPoint(this.csMyTeam, 0, 'lw');
    this.playerX = sp.x;
    this.playerZ = sp.z;
    this.playerY = 0;
    this.playerVelX = 0;
    this.playerVelY = 0;
    this.playerVelZ = 0;
    this.playerYaw = sp.yaw;
    this.playerPitch = 0.02;
    this.playerRig.root.visible = true;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);

    this.clearGlooWalls();
    this.clearBots();

    this.zoneCenter.set(0, 0);
    this.zoneRadius = 102;
    this.nextZoneCenter.set(0, 0);
    this.nextZoneRadius = 12;
    this.env.zoneMesh.position.set(0, 12, 0);
    this.env.zoneMesh.scale.set(102, 1, 102);

    // Spawn 1 smart [BOT] duelist ONLY when not in a 100% online zero-bot custom room
    const enemyTeam: TeamSide = this.csMyTeam === 'blue' ? 'red' : 'blue';
    const hasHumanEnemy = Array.from(this.remotePlayers.values()).some((p) => p.team === enemyTeam);
    if (!hasHumanEnemy && !this.identity.noBots) {
      const esp = getTeamSpawnPoint(enemyTeam, 0, 'lw');
      const skinPool = Object.keys(CHARACTER_SKINS) as CharacterSkinId[];
      const enemySkin = skinPool[(roundNum * 3) % skinPool.length];
      const rig = createSoldierModel({
        isPlayer: false,
        skinId: enemySkin,
        visorTint: 0xf97316,
        shadowTexture: this.env.shadowTexture,
      });
      rig.setCharacterSkin(enemySkin);
      rig.setWeapon(this.lwSelectedGuns[0], 'default');
      rig.root.position.set(esp.x, 0, esp.z);
      const nameplate = createNameplateSprite('Wolf_Master', '#f97316', '[BOT]');
      nameplate.position.set(0, 2.38, 0);
      rig.root.add(nameplate);
      this.scene.add(rig.root);

      const isPro = this.settings.difficulty === 'pro';
      const hp = isPro ? 220 : 190;
      this.bots.push({
        id: 'lw_bot',
        name: 'Wolf_Master',
        team: enemyTeam,
        rig,
        nameplate,
        x: esp.x,
        y: 0,
        z: esp.z,
        yaw: esp.yaw,
        hp,
        maxHp: hp,
        armor: 100,
        alive: true,
        weaponId: this.lwSelectedGuns[0],
        glooCount: 3,
        nextShotAt: performance.now() + 700,
        nextThinkAt: 0,
        patrolTarget: new THREE.Vector3(0, 0, 0),
        strafeDir: Math.random() < 0.5 ? 1 : -1,
        flashUntil: 0,
        stridePhase: 0,
        nextHealAt: 0,
        nextGlooAt: 0,
        jumpVelY: 0,
        isCrouching: false,
        crouchUntil: 0,
        aggroPlayerUntil: 0,
        botIndex: 0,
      });
    }
    this.pushHud(true);
  }

  private applyLwWeapons(w1: WeaponId, w2: WeaponId) {
    const d1 = WEAPONS[w1] ?? WEAPONS.ak47;
    const d2 = WEAPONS[w2] ?? WEAPONS.m1887;
    this.lwSelectedGuns = [d1.id, d2.id];
    this.slots = [
      {
        weaponId: d1.id,
        mag: d1.magSize,
        reserve: this.identity.isAdmin ? 999 : d1.magSize * 4,
      },
      {
        weaponId: d2.id,
        mag: d2.magSize,
        reserve: this.identity.isAdmin ? 999 : d2.magSize * 4,
      },
    ];
    this.activeSlot = 0;
    this.playerRig.setWeapon(d1.id, this.getEquippedSkin(d1.id));
    for (const b of this.bots) {
      b.weaponId = d1.id;
      b.rig.setWeapon(d1.id, 'default');
    }
  }

  public selectLwWeapons(w1: WeaponId, w2: WeaponId) {
    if (this.mode !== 'lw' || this.lwPhase !== 'buy') return;
    this.applyLwWeapons(w1, w2);
    this.lwPhase = 'fight';
    this.lwPhaseTimer = 75;
    this.sound.playPickup();
    this.pushHud(true);
    if (!this.settings.touchControls) {
      this.requestPointerLock();
    }
  }

  private endLwRound(winner: TeamSide) {
    if (this.lwPhase === 'round_end' || this.lwPhase === 'match_end') return;
    this.lwPhase = 'round_end';
    this.lwPhaseTimer = 2.8;
    this.lwLastRoundWinner = winner;
    const iWon = winner === this.csMyTeam;
    if (iWon) {
      this.lwMyScore++;
      this.sound.playBooyah();
    } else {
      this.lwEnemyScore++;
    }

    if (this.lwMyScore >= 5 || this.lwEnemyScore >= 5) {
      this.lwPhase = 'match_end';
      const matchWon = this.lwMyScore >= 5;
      this.matchStatus = matchWon ? 'booyah' : 'eliminated';
      this.placement = matchWon ? 1 : 2;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      this.pushHud(true);
      this.callbacks.onMatchEnd({
        mode: 'lw',
        booyah: matchWon,
        placement: this.placement,
        kills: this.kills,
        headshots: this.headshots,
        damageDealt: this.damageDealt,
        survivalTimeSec: Math.floor((performance.now() - this.matchStartTime) / 1000),
      });
      return;
    }
    this.pushHud(true);
  }

  private checkLwRoundOutcome() {
    if (this.mode !== 'lw' || this.lwPhase !== 'fight') return;
    const enemyAlive =
      this.bots.filter((b) => b.alive).length +
      Array.from(this.remotePlayers.values()).filter((p) => p.alive && p.team !== this.csMyTeam).length;
    if (enemyAlive === 0) {
      this.endLwRound(this.csMyTeam);
    } else if (!this.lwPlayerAliveThisRound) {
      this.endLwRound(this.csMyTeam === 'blue' ? 'red' : 'blue');
    }
  }

  public skipCsBuyPhase() {
    if (this.mode !== 'cs' || this.csPhase !== 'buy') return;
    this.csPhase = 'fight';
    this.csPhaseTimer = 95;
    this.pushHud(true);
    if (!this.settings.touchControls) {
      this.requestPointerLock();
    }
  }

  public toggleBrShop() {
    if (this.mode !== 'br' || this.matchStatus !== 'playing') return;
    this.brShopOpen = !this.brShopOpen;
    if (this.brShopOpen) {
      this.isFiringHeld = false;
      this.isAds = false;
      this.isMouseDragging = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    } else if (!this.settings.touchControls) {
      this.requestPointerLock();
    }
    this.pushHud(true);
  }

  public buyBrItem(kind: 'weapon' | 'armor' | 'gloo' | 'medkit', weaponId?: WeaponId) {
    if (this.mode !== 'br' || this.matchStatus !== 'playing') return;
    const isFree = Boolean(this.identity.isAdmin);
    if (kind === 'weapon' && weaponId && WEAPONS[weaponId]) {
      const def = WEAPONS[weaponId];
      if (!isFree && this.brCoins < def.csPrice) return;
      if (!isFree) this.brCoins -= def.csPrice;
      this.slots[this.activeSlot] = {
        weaponId,
        mag: def.magSize,
        reserve: isFree ? 999 : Math.min(def.reserveMax, def.magSize * 4),
      };
      this.isReloading = false;
      this.playerRig.setWeapon(weaponId, this.getEquippedSkin(weaponId));
      this.sound.playPickup();
    } else if (kind === 'armor') {
      if ((!isFree && this.brCoins < 400) || this.armor >= this.maxArmor) return;
      if (!isFree) this.brCoins -= 400;
      this.armor = this.maxArmor;
      this.sound.playPickup();
    } else if (kind === 'gloo') {
      if (!isFree && this.brCoins < 300) return;
      if (!isFree) this.brCoins -= 300;
      this.glooWalls += 2;
      this.sound.playPickup();
    } else if (kind === 'medkit') {
      if (!isFree && this.brCoins < 250) return;
      if (!isFree) this.brCoins -= 250;
      this.medkits += 1;
      this.sound.playPickup();
    }
    this.pushHud(true);
  }

  public buyCsItem(kind: 'weapon' | 'armor' | 'gloo' | 'medkit', weaponId?: WeaponId) {
    if (this.mode !== 'cs' || this.csPhase !== 'buy') return;
    const isFree = Boolean(this.identity.isAdmin);
    if (kind === 'weapon' && weaponId && WEAPONS[weaponId]) {
      const def = WEAPONS[weaponId];
      if (!isFree && this.csCash < def.csPrice) return;
      if (!isFree) this.csCash -= def.csPrice;
      this.slots[this.activeSlot] = {
        weaponId,
        mag: def.magSize,
        reserve: isFree ? 999 : Math.min(def.reserveMax, def.magSize * 4),
      };
      this.isReloading = false;
      this.playerRig.setWeapon(weaponId, this.getEquippedSkin(weaponId));
      this.sound.playPickup();
    } else if (kind === 'armor') {
      if ((!isFree && this.csCash < 400) || this.armor >= this.maxArmor) return;
      if (!isFree) this.csCash -= 400;
      this.armor = this.maxArmor;
      this.sound.playPickup();
    } else if (kind === 'gloo') {
      if (!isFree && this.csCash < 300) return;
      if (!isFree) this.csCash -= 300;
      this.glooWalls += 2;
      this.sound.playPickup();
    } else if (kind === 'medkit') {
      if (!isFree && this.csCash < 250) return;
      if (!isFree) this.csCash -= 250;
      this.medkits += 1;
      this.sound.playPickup();
    }
    this.pushHud(true);
  }

  private endCsRound(winner: TeamSide) {
    if (this.csPhase === 'round_end' || this.csPhase === 'match_end') return;
    this.csPhase = 'round_end';
    this.csPhaseTimer = 3.2;
    this.csLastRoundWinner = winner;

    if (winner === 'blue') this.csBlueScore++;
    else this.csRedScore++;

    const iWonRound = winner === this.csMyTeam;
    this.csCash += iWonRound ? 2000 : 1500;
    if (iWonRound) this.sound.playBooyah();

    if (this.csBlueScore >= 4 || this.csRedScore >= 4) {
      this.csPhase = 'match_end';
      const matchWon =
        (this.csMyTeam === 'blue' && this.csBlueScore >= 4) ||
        (this.csMyTeam === 'red' && this.csRedScore >= 4);
      this.matchStatus = matchWon ? 'booyah' : 'eliminated';
      this.placement = matchWon ? 1 : 2;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      this.pushHud(true);
      this.callbacks.onMatchEnd({
        mode: 'cs',
        booyah: matchWon,
        placement: this.placement,
        kills: this.kills,
        headshots: this.headshots,
        damageDealt: this.damageDealt,
        survivalTimeSec: Math.floor((performance.now() - this.matchStartTime) / 1000),
      });
      return;
    }

    this.pushHud(true);
  }

  private checkCsRoundOutcome() {
    if (this.mode !== 'cs' || this.csPhase !== 'fight') return;
    const enemyTeam: TeamSide = this.csMyTeam === 'blue' ? 'red' : 'blue';
    const myTeamBots = this.bots.filter((b) => b.alive && b.team === this.csMyTeam).length;
    const enemyBots = this.bots.filter((b) => b.alive && b.team === enemyTeam).length;
    const myTeamAlive = myTeamBots + (this.csPlayerAliveThisRound ? 1 : 0);

    if (enemyBots === 0) {
      this.endCsRound(this.csMyTeam);
    } else if (myTeamAlive === 0) {
      this.endCsRound(enemyTeam);
    }
  }

  // ---- BR LOOT & BOTS ----
  private spawnLootDrops() {
    const weaponPool: WeaponId[] = ALL_WEAPON_IDS;
    let idx = 0;

    const addDrop = (kind: LootKind, x: number, z: number) => {
      const y = groundHeightAt(x, z, 'br');
      if (y < 0.5) return;

      const group = new THREE.Group();
      group.position.set(x, y + 0.55, z);

      let label = '';
      let beamColor = 0xf59e0b;

      if (kind.type === 'weapon') {
        const wDef = WEAPONS[kind.weaponId];
        const skinId = this.getEquippedSkin(kind.weaponId);
        label = `${wDef.name} (${wDef.category})`;
        beamColor = new THREE.Color(wDef.accentHex).getHex();
        const model = createWeaponModel(kind.weaponId, skinId);
        model.scale.setScalar(1.35);
        group.add(model);
      } else if (kind.type === 'medkit') {
        label = 'Túi Cứu Thương (+75 HP)';
        beamColor = 0x10b981;
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.5, 0.32, 0.38),
          new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.4 })
        );
        const cross = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.34, 0.1),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        group.add(box, cross);
      } else if (kind.type === 'gloo') {
        label = `Bom Keo x${kind.count}`;
        beamColor = 0x38bdf8;
        const orb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.26, 0),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0284c7,
            emissiveIntensity: 0.5,
            roughness: 0.25,
          })
        );
        group.add(orb);
      } else if (kind.type === 'armor') {
        label = 'Giáp Cấp 3 (+50 Giáp)';
        beamColor = 0xa855f7;
        const vest = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.5, 0.26),
          new THREE.MeshStandardMaterial({ color: 0x6366f1, roughness: 0.4, metalness: 0.5 })
        );
        group.add(vest);
      } else {
        label = `Hộp Đạn (+${kind.amount})`;
        beamColor = 0xfbbf24;
        const ammo = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 0.26, 0.3),
          new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.5, metalness: 0.4 })
        );
        group.add(ammo);
      }

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.54, 18),
        new THREE.MeshBasicMaterial({
          color: beamColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.65,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -0.48;
      group.add(ring);

      this.scene.add(group);
      this.lootDrops.push({
        id: `loot_${idx++}`,
        kind,
        label,
        x,
        y,
        z,
        mesh: group,
        collected: false,
      });
    };

    for (const lm of LANDMARKS) {
      addDrop({ type: 'weapon', weaponId: 'awm' }, lm.x + 4.5, lm.z + 3.2);
      addDrop({ type: 'weapon', weaponId: weaponPool[idx % weaponPool.length] }, lm.x - 5.2, lm.z - 2.6);
      addDrop({ type: 'medkit', count: 1 }, lm.x + 1.8, lm.z - 5.5);
      addDrop({ type: 'gloo', count: 2 }, lm.x - 3.6, lm.z + 5.2);
      addDrop({ type: 'armor', amount: 50 }, lm.x + 6.4, lm.z - 1.5);
    }

    for (let i = 0; i < 40; i++) {
      const ang = (i / 40) * Math.PI * 2 + 0.15;
      const rad = 45 + (i % 5) * 95;
      const lx = Math.cos(ang) * rad;
      const lz = Math.sin(ang) * rad;
      if (i % 4 === 0) addDrop({ type: 'weapon', weaponId: weaponPool[i % weaponPool.length] }, lx, lz);
      else if (i % 4 === 1) addDrop({ type: 'medkit', count: 1 }, lx, lz);
      else if (i % 4 === 2) addDrop({ type: 'gloo', count: 2 }, lx, lz);
      else addDrop({ type: 'ammo', amount: 45 }, lx, lz);
    }
  }

  private spawnBrBots(difficulty: DifficultyLevel) {
    if (this.identity.noBots) return;
    const botWeapons: WeaponId[] = ALL_WEAPON_IDS;
    const botCharSkins = Object.keys(CHARACTER_SKINS) as CharacterSkinId[];
    const totalBots = BOT_NAMES.length;

    for (let i = 0; i < totalBots; i++) {
      // Cluster first 20 bots in inner/mid POIs for early action; spread the rest across outer towns
      const lm =
        i < 20
          ? LANDMARKS[i % Math.min(LANDMARKS.length, 16)]
          : LANDMARKS[i % LANDMARKS.length];
      const scatterAng = Math.random() * Math.PI * 2;
      const scatterRad = 14 + Math.random() * 52;
      const bx = THREE.MathUtils.clamp(lm.x + Math.cos(scatterAng) * scatterRad, -980, 980);
      const bz = THREE.MathUtils.clamp(lm.z + Math.sin(scatterAng) * scatterRad, -980, 980);
      const by = groundHeightAt(bx, bz, 'br');

      const skinId = botCharSkins[i % botCharSkins.length];
      const rig = createSoldierModel({
        isPlayer: false,
        skinId,
        visorTint: 0xf97316,
        shadowTexture: this.env.shadowTexture,
      });
      rig.setCharacterSkin(skinId);
      const weaponId = botWeapons[i % botWeapons.length];
      rig.setWeapon(weaponId, 'default');
      rig.root.position.set(bx, by, bz);

      const nameplate = createNameplateSprite(BOT_NAMES[i], '#fb923c', '[BOT]');
      nameplate.position.set(0, 2.38, 0);
      rig.root.add(nameplate);

      this.scene.add(rig.root);

      const baseHp = difficulty === 'pro' ? 220 : 185;
      this.bots.push({
        id: `bot_${i}`,
        name: BOT_NAMES[i],
        team: 'solo',
        rig,
        nameplate,
        x: bx,
        y: by,
        z: bz,
        yaw: Math.random() * Math.PI * 2,
        hp: baseHp,
        maxHp: baseHp,
        armor: difficulty === 'pro' ? 80 : 45,
        alive: true,
        weaponId,
        glooCount: difficulty === 'pro' ? 3 : 2,
        nextShotAt: performance.now() + 1400 + Math.random() * 1800,
        nextThinkAt: 0,
        patrolTarget: new THREE.Vector3(
          bx + (Math.random() - 0.5) * 65,
          0,
          bz + (Math.random() - 0.5) * 65
        ),
        strafeDir: Math.random() < 0.5 ? 1 : -1,
        flashUntil: 0,
        stridePhase: Math.random() * Math.PI * 2,
        nextHealAt: 0,
        nextGlooAt: 0,
        jumpVelY: 0,
        isCrouching: false,
        crouchUntil: 0,
        aggroPlayerUntil: 0,
        botIndex: i,
      });
    }
  }

  private planNextZone(phase: number) {
    this.zonePhase = phase;
    this.zonePhaseElapsed = 0;

    const targetRadii = [1100, 620, 310, 120];
    const targetR = targetRadii[Math.min(phase - 1, targetRadii.length - 1)];
    const maxShift = Math.max(0, this.zoneRadius - targetR - 24) * 0.45;
    const ang = Math.random() * Math.PI * 2;
    this.nextZoneCenter.set(
      THREE.MathUtils.clamp(this.zoneCenter.x + Math.cos(ang) * maxShift, -1100, 1100),
      THREE.MathUtils.clamp(this.zoneCenter.y + Math.sin(ang) * maxShift, -1100, 1100)
    );
    this.nextZoneRadius = targetR;
    this.zoneWaitSec = phase === 1 ? 34 : 24;
    this.zoneShrinkSec = 28;
  }

  private attachEvents() {
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    canvas.addEventListener('contextmenu', this.onContextMenuBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    window.addEventListener('resize', this.onResizeBound);
  }

  private detachEvents() {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    canvas.removeEventListener('contextmenu', this.onContextMenuBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    window.removeEventListener('resize', this.onResizeBound);
  }

  private handlePointerLockChange() {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.pushHud(true);
  }

  public requestPointerLock() {
    this.sound.unlock();
    if (this.matchStatus !== 'playing' || this.paused || this.brShopOpen) return;
    if (this.mode === 'cs' && this.csPhase === 'buy') return;
    if (this.mode === 'lw' && this.lwPhase === 'buy' && this.lwPicker === 'player') return;
    if (document.pointerLockElement !== this.renderer.domElement) {
      this.renderer.domElement.requestPointerLock?.();
    }
  }

  private handleResize() {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handleKeyDown(e: KeyboardEvent) {
    this.keys[e.code] = true;
    if (this.matchStatus !== 'playing' || this.paused) return;

    if (e.code === 'KeyB' && this.mode === 'br') {
      this.toggleBrShop();
      return;
    }
    if (e.code === 'Escape' && this.brShopOpen) {
      this.brShopOpen = false;
      this.pushHud(true);
      return;
    }
    if (this.brShopOpen) return;

    if (e.code === 'Digit1') this.switchWeapon(0);
    else if (e.code === 'Digit2') this.switchWeapon(1);
    else if (e.code === 'KeyR') this.startReload();
    else if (e.code === 'KeyG') this.deployPlayerGloo();
    else if (e.code === 'KeyX') this.triggerActiveSkill();
    else if (e.code === 'KeyV') this.triggerEmote();
    else if (e.code === 'Digit4' || e.code === 'KeyH') this.startHeal();
    else if (e.code === 'KeyE' || e.code === 'KeyF') this.pickupNearestLoot();
    else if (e.code === 'KeyC') {
      this.isCrouching = !this.isCrouching;
      this.playerRig.setCrouch(this.isCrouching);
    } else if (e.code === 'KeyQ') {
      this.isAds = !this.isAds;
    } else if (e.code === 'KeyB' && this.mode === 'cs' && this.csPhase === 'buy') {
      this.skipCsBuyPhase();
    } else if (e.code === 'Space' && this.playerGrounded) {
      this.playerVelY = 7.6;
      this.playerGrounded = false;
      this.isCrouching = false;
      this.playerRig.setCrouch(false);
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys[e.code] = false;
  }

  private handleMouseDown(e: MouseEvent) {
    this.sound.unlock();
    if (this.matchStatus !== 'playing' || this.paused || this.brShopOpen) return;
    if (this.mode === 'cs' && this.csPhase === 'buy') return;
    if (this.mode === 'lw' && this.lwPhase === 'buy' && this.lwPicker === 'player') return;

    if (!this.pointerLocked && !this.settings.touchControls) {
      this.requestPointerLock();
    }

    if (e.button === 0) {
      this.isFiringHeld = true;
      this.isMouseDragging = true;
      this.lastMousePos = { x: e.clientX, y: e.clientY };
      const slot = this.slots[this.activeSlot];
      const sMode = this.getSniperFireMode();
      if (slot?.weaponId === 'awm' && sMode === 'hold_to_scope' && !this.identity.isAdmin) {
        this.awmHoldScoping = true;
        this.isAds = true;
      } else {
        this.tryPlayerShoot();
      }
    } else if (e.button === 2) {
      this.isAds = true;
      this.awmHoldScoping = false;
    }
  }

  private handleMouseUp(e: MouseEvent) {
    if (e.button === 0) {
      if (this.awmHoldScoping) {
        this.awmHoldScoping = false;
        this.tryPlayerShoot();
        this.isAds = false;
      }
      this.isFiringHeld = false;
      this.isMouseDragging = false;
    } else if (e.button === 2) {
      this.isAds = false;
      this.awmHoldScoping = false;
    }
  }

  private getSniperFireMode(): 'normal' | 'hold_to_scope' | 'auto_scope' {
    if (this.settings.sniperFireMode) return this.settings.sniperFireMode;
    return this.settings.sniperAutoScope === false ? 'normal' : 'hold_to_scope';
  }

  private getLookSensitivity(): { yaw: number; pitch: number } {
    const ff = {
      ...DEFAULT_FF_SENSITIVITY,
      ...(this.settings.ffSensitivity ?? {}),
    };
    const activeW = this.slots[this.activeSlot]?.weaponId ?? 'scar';
    let raw = ff.general;
    if (this.isAds) {
      if (activeW === 'awm') raw = ff.awmScope;
      else if (activeW === 'ak47' || activeW === 'groza') raw = ff.scope4x;
      else if (activeW === 'm4a1' || activeW === 'scar') raw = ff.scope2x;
      else raw = ff.redDot;
    }
    const base = Math.max(0.12, raw / 100);
    // Free Look adjusts vertical drag responsiveness for crisp Free Fire drag-headshots
    const vertMul = Math.max(0.35, ff.freeLook / 100);
    return {
      yaw: 0.0023 * base,
      pitch: 0.0021 * base * vertMul,
    };
  }

  private handleMouseMove(e: MouseEvent) {
    if (this.matchStatus !== 'playing' || this.paused || this.brShopOpen) return;
    if (this.mode === 'cs' && this.csPhase === 'buy') return;
    if (this.mode === 'lw' && this.lwPhase === 'buy' && this.lwPicker === 'player') return;

    const sens = this.getLookSensitivity();
    if (this.pointerLocked) {
      // Clamp spike packets emitted when browsers restore pointer lock inside iframes
      const mx = THREE.MathUtils.clamp(e.movementX, -85, 85);
      const my = THREE.MathUtils.clamp(e.movementY, -85, 85);
      this.playerYaw -= mx * sens.yaw;
      this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - my * sens.pitch, -0.68, 0.78);
    } else if (this.isMouseDragging) {
      const dx = THREE.MathUtils.clamp(e.clientX - this.lastMousePos.x, -85, 85);
      const dy = THREE.MathUtils.clamp(e.clientY - this.lastMousePos.y, -85, 85);
      this.lastMousePos = { x: e.clientX, y: e.clientY };
      this.playerYaw -= dx * sens.yaw * 1.25;
      this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - dy * sens.pitch * 1.25, -0.68, 0.78);
    }
  }

  public setTouchMove(nx: number, ny: number) {
    this.touchMove.x = THREE.MathUtils.clamp(nx, -1, 1);
    this.touchMove.y = THREE.MathUtils.clamp(ny, -1, 1);
  }

  public addTouchLook(dx: number, dy: number) {
    const sens = this.getLookSensitivity();
    this.playerYaw -= dx * sens.yaw * 1.85;
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - dy * sens.pitch * 1.85, -0.68, 0.78);
  }

  public setTouchFire(firing: boolean) {
    this.sound.unlock();
    const slot = this.slots[this.activeSlot];
    const sMode = this.getSniperFireMode();
    if (firing) {
      this.isFiringHeld = true;
      if (slot?.weaponId === 'awm' && sMode === 'hold_to_scope' && !this.identity.isAdmin) {
        this.awmHoldScoping = true;
        this.isAds = true;
      } else {
        this.tryPlayerShoot();
      }
    } else {
      if (this.awmHoldScoping) {
        this.awmHoldScoping = false;
        this.tryPlayerShoot();
        this.isAds = false;
      }
      this.isFiringHeld = false;
    }
  }

  public toggleAds() {
    this.isAds = !this.isAds;
    if (!this.isAds) this.awmHoldScoping = false;
  }

  public toggleCrouch() {
    this.isCrouching = !this.isCrouching;
    this.playerRig.setCrouch(this.isCrouching);
  }

  public toggleAutoSprint() {
    this.autoSprintEnabled = !this.autoSprintEnabled;
    this.pushHud(true);
  }

  public triggerJump() {
    if (this.playerGrounded) {
      this.playerVelY = 7.6;
      this.playerGrounded = false;
      this.isCrouching = false;
      this.playerRig.setCrouch(false);
    }
  }

  public switchWeapon(slot: 0 | 1) {
    if (this.slots[slot] && this.activeSlot !== slot) {
      this.activeSlot = slot;
      this.isReloading = false;
      this.isAds = false;
      this.awmHoldScoping = false;
      const wId = this.slots[slot]!.weaponId;
      this.playerRig.setWeapon(wId, this.getEquippedSkin(wId));
      this.sound.playPickup();
      this.pushHud(true);
    }
  }

  public quickSwitchWeapon() {
    const other: 0 | 1 = this.activeSlot === 0 ? 1 : 0;
    if (this.slots[other]) {
      this.switchWeapon(other);
    }
  }

  public startReload() {
    if (this.identity.isAdmin) return;
    const slot = this.slots[this.activeSlot];
    if (!slot || this.isReloading) return;
    const def = WEAPONS[slot.weaponId];
    if (slot.mag >= def.magSize || slot.reserve <= 0) return;

    this.isReloading = true;
    this.isHealing = false;
    this.reloadStartedAt = performance.now();
    this.sound.playReload();
    this.pushHud(true);
  }

  public triggerEmote() {
    if (this.matchStatus !== 'playing' || this.paused) return;
    const now = performance.now();
    this.emoteStartedAt = now;
    this.emoteActiveUntil = now + 3800;
    this.nextEmoteFxAt = now + 560;
    this.isAds = false;
    this.isReloading = false;
    this.isHealing = false;
    this.spawnEmoteEffectFx(false);
    this.sound.playKillFinisher(true, 1);
  }

  private spawnEmoteEffectFx(isPulse = false) {
    const style = this.settings.emoteStyle ?? 'dj_drop';
    const primaryHex =
      style === 'dj_drop'
        ? 0x00f0ff
        : style === 'victory_fist'
        ? 0xfbbf24
        : style === 'salute_king'
        ? 0x38bdf8
        : 0xa855f7;
    const secondaryHex =
      style === 'dj_drop'
        ? 0xfacc15
        : style === 'victory_fist'
        ? 0xf97316
        : style === 'salute_king'
        ? 0xe0f2fe
        : 0xec4899;

    const x = this.playerX;
    const y = this.playerY;
    const z = this.playerZ;
    const ringColor = isPulse ? secondaryHex : primaryHex;

    // Expanding celebratory ground ring + vertical light pillar
    const ringMat = new THREE.MeshBasicMaterial({
      color: ringColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isPulse ? 0.78 : 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.finisherRingGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, y + (isPulse ? 0.22 : 0.14), z);
    this.scene.add(ring);

    const beamMat = new THREE.MeshBasicMaterial({
      color: isPulse ? primaryHex : secondaryHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isPulse ? 0.24 : 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(this.finisherBeamGeo, beamMat);
    beam.position.set(x, y + 4.75, z);
    this.scene.add(beam);

    this.finisherEffects.push({
      ring,
      beam,
      life: isPulse ? 0.65 : 0.95,
      maxLife: isPulse ? 0.65 : 0.95,
      isHeadshot: !isPulse,
    });

    // Dual-color confetti/energy spark fountain (reuses cached sparkGeo + sparkMats)
    const count = isPulse ? 10 : 20;
    let matA = this.sparkMats.get(primaryHex);
    if (!matA) {
      matA = new THREE.MeshBasicMaterial({ color: primaryHex });
      this.sparkMats.set(primaryHex, matA);
    }
    let matB = this.sparkMats.get(secondaryHex);
    if (!matB) {
      matB = new THREE.MeshBasicMaterial({ color: secondaryHex });
      this.sparkMats.set(secondaryHex, matB);
    }

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.28;
      const spd = (isPulse ? 2.4 : 3.2) + Math.random() * (isPulse ? 2.6 : 4.2);
      const m = new THREE.Mesh(this.sparkGeo, i % 2 === 0 ? matA : matB);
      m.position.set(x, y + 0.9 + Math.random() * 0.5, z);
      m.scale.setScalar(isPulse ? 1.1 : 1.45);
      this.scene.add(m);
      this.sparks.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(ang) * spd, (isPulse ? 3.8 : 4.8) + Math.random() * 4.8, Math.sin(ang) * spd),
        life: (isPulse ? 0.45 : 0.72) + Math.random() * 0.25,
      });
    }
  }

  public startHeal() {
    if ((!this.identity.isAdmin && this.medkits <= 0) || this.hp >= this.maxHp || this.isHealing) return;
    this.isHealing = true;
    this.isReloading = false;
    this.isAds = false;
    this.emoteActiveUntil = 0;
    this.healStartedAt = performance.now();
    this.spawnHealEffectFx();
    this.pushHud(true);
  }

  private spawnHealEffectFx() {
    const style = this.settings.healEffect ?? 'alok_dj';
    const colorHex =
      style === 'alok_dj'
        ? 0x22d3ee
        : style === 'golden_lotus'
        ? 0xfbbf24
        : style === 'violet_aura'
        ? 0xa855f7
        : 0x10b981;
    this.spawnKillFinisherFx(this.playerX, this.playerY, this.playerZ, style === 'alok_dj' || style === 'golden_lotus', colorHex);
  }

  public deployPlayerGloo() {
    const infGloo = Boolean(this.identity.isAdmin && (this.hasPassive('p_admin_gloo') || this.identity.isAdmin));
    if ((!infGloo && this.glooWalls <= 0) || this.matchStatus !== 'playing') return;
    if (this.mode === 'cs' && !this.csPlayerAliveThisRound) return;
    if (this.mode === 'lw' && !this.lwPlayerAliveThisRound) return;
    if (!infGloo) this.glooWalls--;
    if (this.settings.glooSmartCast !== false && this.playerGrounded) {
      this.isCrouching = true;
      this.playerRig.setCrouch(true);
    }
    const dist = 3.6;
    const gx = this.playerX + Math.sin(this.playerYaw) * dist;
    const gz = this.playerZ + Math.cos(this.playerYaw) * dist;
    const skinId = this.inventory.equippedGloo;
    this.spawnGlooWall(gx, gz, this.playerYaw, skinId, true, this.playerY);
    this.mp?.sendGloo({ x: gx, z: gz, yaw: this.playerYaw, skinId });
    this.sound.playGlooDeploy();
    this.pushHud(true);
  }

  private spawnGlooWall(
    x: number,
    z: number,
    yaw: number,
    skinId: GlooSkinId = 'ice_blue',
    _isLocal = false,
    refY = 0
  ) {
    const gy = getWalkableHeightAt(x, z, refY + 1.0, this.mode, this.env.walkableSurfaces);
    const glooDef = GLOO_SKINS[skinId] ?? GLOO_SKINS.ice_blue;
    const mesh = createGlooWallMesh(this.renderer, skinId);
    mesh.position.set(x, gy, z);
    mesh.rotation.y = yaw;
    mesh.scale.set(1, 0.08, 1);
    this.scene.add(mesh);

    // Tight rotated AABB matching the enlarged ~5.8m wide x 3.15m tall curved bunker shield
    const hw = 2.85;
    const hd = 0.85;
    const cx = x + Math.sin(yaw) * 0.45;
    const cz = z + Math.cos(yaw) * 0.45;
    const halfX = Math.abs(Math.cos(yaw)) * hw + Math.abs(Math.sin(yaw)) * hd;
    const halfZ = Math.abs(Math.sin(yaw)) * hw + Math.abs(Math.cos(yaw)) * hd;

    const collider: ColliderBox = {
      minX: cx - halfX,
      maxX: cx + halfX,
      minY: gy,
      maxY: gy + 3.15,
      minZ: cz - halfZ,
      maxZ: cz + halfZ,
      mesh,
      isGloo: true,
      id: `gloo_${Date.now()}_${Math.random()}`,
    };
    this.env.colliders.push(collider);
    this.env.shootableObstacles.push(mesh);
    const bonusHp =
      (this.identity.isAdmin && this.hasPassive('p_admin_gloo') ? 9999 : 0) +
      (this.hasPassive('p_gloo') ? 100 : 0);
    this.glooInstances.push({
      id: collider.id!,
      mesh,
      collider,
      hp: glooDef.hp + bonusHp,
      maxHp: glooDef.hp + bonusHp,
      spawnAt: performance.now(),
    });
  }

  public pickupNearestLoot() {
    if (this.mode !== 'br') return;
    const nearest = this.findNearestLoot();
    if (!nearest) return;

    nearest.collected = true;
    this.scene.remove(nearest.mesh);
    this.sound.playPickup();

    const kind = nearest.kind;
    if (kind.type === 'weapon') {
      const def = WEAPONS[kind.weaponId];
      const newSlot: WeaponSlotState = {
        weaponId: kind.weaponId,
        mag: def.magSize,
        reserve: Math.min(def.reserveMax, def.magSize * 4),
      };
      if (!this.slots[0]) {
        this.slots[0] = newSlot;
        this.activeSlot = 0;
      } else if (!this.slots[1]) {
        this.slots[1] = newSlot;
        this.activeSlot = 1;
      } else {
        this.slots[this.activeSlot] = newSlot;
      }
      this.isReloading = false;
      this.playerRig.setWeapon(kind.weaponId, this.getEquippedSkin(kind.weaponId));
    } else if (kind.type === 'medkit') {
      this.medkits += kind.count;
    } else if (kind.type === 'gloo') {
      this.glooWalls += kind.count;
    } else if (kind.type === 'armor') {
      this.armor = Math.min(this.maxArmor, this.armor + kind.amount);
    } else if (kind.type === 'ammo') {
      for (const s of this.slots) {
        if (s) {
          const def = WEAPONS[s.weaponId];
          s.reserve = Math.min(def.reserveMax, s.reserve + Math.ceil(kind.amount * 0.65));
        }
      }
    }
    this.pushHud(true);
  }

  private findNearestLoot(): LootDrop | null {
    if (this.mode !== 'br') return null;
    let best: LootDrop | null = null;
    let bestDist = 3.4;
    for (const item of this.lootDrops) {
      if (item.collected) continue;
      const d = Math.hypot(item.x - this.playerX, item.z - this.playerZ);
      if (d < bestDist) {
        bestDist = d;
        best = item;
      }
    }
    return best;
  }

  public updateSettings(next: GameSettings) {
    this.settings = { ...next, graphics: { ...next.graphics } };
    this.autoSprintEnabled = next.autoSprint !== false;
    this.sound.enabled = next.soundEnabled;
    this.sound.setVolumes(next.volumeMaster ?? 85, next.volumeSfx ?? 90);
    this.applyGraphicsSettings();
  }

  public setPaused(p: boolean) {
    this.paused = p;
    if (p && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.isFiringHeld = false;
    this.awmHoldScoping = false;
  }

  // Subtle magnetic Free Fire-style Aim Assist + dedicated AWM Sniper Auto-Aim + Aim Precision + Admin Auto Headshot
  private applyAimAssist(dt: number) {
    const activeW = this.slots[this.activeSlot]?.weaponId ?? 'scar';
    const isSniper = activeW === 'awm';
    const adminAutoHead = Boolean(this.identity.isAdmin && this.hasPassive('p_admin_headshot'));
    const precision = this.settings.aimPrecision ?? 'default';
    if (!adminAutoHead) {
      if (precision === 'full_control') return;
      if (isSniper) {
        if (this.settings.sniperAutoAim === false) return;
      } else if (!this.settings.aimAssist) {
        return;
      }
    }
    if (!this.isFiringHeld && !this.isAds) return;

    const fwdX = Math.sin(this.playerYaw);
    const fwdZ = Math.cos(this.playerYaw);
    const preciseTight = !adminAutoHead && precision === 'precise_scope' && this.isAds;
    let bestYawErr = adminAutoHead ? 0.34 : preciseTight ? 0.055 : isSniper ? 0.165 : 0.095;
    let targetYawDelta = 0;
    let targetPitchDelta = 0;
    const minDot = adminAutoHead ? 0.78 : preciseTight ? 0.975 : isSniper ? 0.9 : 0.94;
    const aimOffsetY = adminAutoHead ? 1.72 : 1.38;

    const checkPoint = (tx: number, ty: number, tz: number) => {
      const dx = tx - this.playerX;
      const dz = tz - this.playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.2 || dist > (isSniper || adminAutoHead ? 280 : 110)) return;
      const dot = (dx * fwdX + dz * fwdZ) / dist;
      if (dot < minDot) return;
      const desiredYaw = Math.atan2(dx, dz);
      let yawErr = desiredYaw - this.playerYaw;
      while (yawErr > Math.PI) yawErr -= Math.PI * 2;
      while (yawErr < -Math.PI) yawErr += Math.PI * 2;
      if (Math.abs(yawErr) < bestYawErr) {
        bestYawErr = Math.abs(yawErr);
        targetYawDelta = yawErr;
        const desiredPitch = Math.atan2(ty - (this.playerY + 1.55), dist);
        targetPitchDelta = THREE.MathUtils.clamp(desiredPitch - this.playerPitch, -0.35, 0.35);
      }
    };

    for (const bot of this.bots) {
      if (!bot.alive) continue;
      if ((this.mode === 'cs' || this.mode === 'lw') && bot.team === this.csMyTeam) continue;
      checkPoint(bot.x, bot.y + aimOffsetY, bot.z);
    }
    for (const rp of this.remotePlayers.values()) {
      if (!rp.alive) continue;
      if ((this.mode === 'cs' || this.mode === 'lw') && rp.team === this.csMyTeam) continue;
      checkPoint(rp.x, rp.y + aimOffsetY, rp.z);
    }

    if (targetYawDelta !== 0) {
      const assistPct = THREE.MathUtils.clamp((this.settings.aimAssistStrength ?? 75) / 100, 0.1, 1.35);
      const baseRate = adminAutoHead ? 22 : (isSniper ? 11.5 : 6.5) * assistPct;
      const strength = Math.min(1, dt * baseRate);
      this.playerYaw += targetYawDelta * strength;
      this.playerPitch = THREE.MathUtils.clamp(
        this.playerPitch + targetPitchDelta * strength * (adminAutoHead ? 1.0 : isSniper ? 0.85 : 0.65),
        -0.62,
        0.72
      );
    }
  }

  private tryPlayerShoot() {
    if (this.matchStatus !== 'playing' || this.paused || this.brShopOpen) return;
    if (this.mode === 'cs' && (this.csPhase !== 'fight' || !this.csPlayerAliveThisRound)) return;
    if (this.mode === 'lw' && (this.lwPhase !== 'fight' || !this.lwPlayerAliveThisRound)) return;
    const slot = this.slots[this.activeSlot];
    const isAdmin = Boolean(this.identity.isAdmin);
    if (!slot || (!isAdmin && this.isReloading)) return;

    const now = performance.now();
    const def = WEAPONS[slot.weaponId];
    const skillOn = this.isSkillActive(now);
    const activeHero = this.tactical.active;
    const rofMult =
      (this.hasPassive('p_rapid') ? 0.86 : 1) *
      (skillOn && activeHero === 'crimson_rage' ? 0.7 : 1) *
      (skillOn && activeHero === 'homero_drone' ? 0.78 : 1);
    // Admin rapid continuous fire on ANY gun (including AWM, M1887, M1014!)
    const fireIntervalMs = isAdmin ? Math.min(def.fireRateMs * rofMult, 92) : def.fireRateMs * rofMult;
    if (now - this.lastShotAt < fireIntervalMs) return;

    if (!isAdmin && slot.mag <= 0) {
      this.startReload();
      return;
    }

    // Firing reveals player out of stealth immediately
    if (this.isStealthed) {
      this.skillActiveUntil = Math.min(this.skillActiveUntil, now);
      this.setStealthVisual(false);
    }

    // Free Fire sniper fire mode (normal = never auto-scope, auto_scope = open scope on fire)
    const sniperMode = this.getSniperFireMode();
    if (slot.weaponId === 'awm' && sniperMode === 'auto_scope' && !this.isAds) {
      this.isAds = true;
    }

    this.emoteActiveUntil = 0;
    if (this.settings.autoMedkitCancel !== false) {
      this.isHealing = false;
    }
    this.lastShotAt = now;
    if (!isAdmin) {
      slot.mag--;
    } else {
      slot.mag = def.magSize;
      slot.reserve = 999;
    }

    const skinId = this.getEquippedSkin(slot.weaponId);
    const skinDef = WEAPON_SKINS[skinId] ?? WEAPON_SKINS.default;
    const rageBonus = skillOn && activeHero === 'crimson_rage' ? 1.18 : 1;
    const irisBonus = skillOn && activeHero === 'iris_piercer' ? 1.16 : 1;
    const hayatoBonus = this.hasPassive('p_hayato') && this.hp / this.maxHp < 0.6 ? 1.22 : 1;
    const dmgScale = (1 + skinDef.damageBonusPct / 100) * rageBonus * irisBonus * hayatoBonus;
    const extraHeadMult =
      (this.hasPassive('p_headshot') ? 1.2 : 1) *
      (skillOn && activeHero === 'radar_hawk' ? 1.25 : 1);

    this.sound.playGunshot(slot.weaponId, 1);
    this.playerRig.muzzleFlash.visible = true;
    this.playerFlashUntil = now + 55;
    const recoilSkillMult =
      (isAdmin ? 0.22 : 1) *
      (skillOn && activeHero === 'chrono_dash' ? 0.75 : 1) *
      (skillOn && activeHero === 'homero_drone' ? 0.65 : 1) *
      (this.isAds && this.hasPassive('p_laura') ? 0.65 : 1);
    this.recoilOffset = Math.min(0.14, this.recoilOffset + def.recoilPitch * recoilSkillMult);
    this.playerPitch = Math.min(0.72, this.playerPitch + def.recoilPitch * 0.35 * recoilSkillMult);
    this.gunfirePings.push({ x: this.playerX, z: this.playerZ, expiresAt: now + 2400 });

    const spreadBase = this.isAds ? def.adsSpread : def.baseSpread;
    const crouchMult = this.isCrouching ? 0.65 : 1;
    const spread = isAdmin ? 0 : spreadBase * crouchMult * recoilSkillMult;

    const targets: THREE.Object3D[] = isAdmin ? [] : [...this.env.shootableObstacles];
    const hitboxToBot = new Map<THREE.Object3D, BotActor>();
    const hitboxToRemote = new Map<THREE.Object3D, RemotePlayerActor>();

    for (const bot of this.bots) {
      if (!bot.alive) continue;
      if ((this.mode === 'cs' || this.mode === 'lw') && bot.team === this.csMyTeam) continue;
      targets.push(bot.rig.headHitbox, bot.rig.bodyHitbox);
      hitboxToBot.set(bot.rig.headHitbox, bot);
      hitboxToBot.set(bot.rig.bodyHitbox, bot);
    }

    for (const rp of this.remotePlayers.values()) {
      if (!rp.alive) continue;
      if ((this.mode === 'cs' || this.mode === 'lw') && rp.team === this.csMyTeam) continue;
      targets.push(rp.rig.headHitbox, rp.rig.bodyHitbox);
      hitboxToRemote.set(rp.rig.headHitbox, rp);
      hitboxToRemote.set(rp.rig.bodyHitbox, rp);
    }

    this.playerRig.muzzlePoint.getWorldPosition(_v3);

    if (this.settings.graphics.dynamicMuzzleLight && !this.isSoftwareGl) {
      this.muzzlePointLight.position.copy(_v3);
      this.muzzlePointLight.color.setHex(skinDef.tracerColor);
      this.muzzlePointLight.intensity = 4.8;
    }

    // Admin 100% Piercing Headshot helper: finds closest living enemy to the aim ray (ignoring walls & barriers!)
    const findAdminHeadshotTarget = (): {
      bot?: BotActor;
      rp?: RemotePlayerActor;
      headPos: THREE.Vector3;
      dist: number;
    } | null => {
      const aimDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
      let bestScore = Infinity;
      let best: {
        bot?: BotActor;
        rp?: RemotePlayerActor;
        headPos: THREE.Vector3;
        dist: number;
      } | null = null;

      const evalEnemy = (x: number, y: number, z: number, bot?: BotActor, rp?: RemotePlayerActor) => {
        const headPos = new THREE.Vector3(x, y + 1.62, z);
        const toEnemy = headPos.clone().sub(this.camera.position);
        const dist = toEnemy.length();
        if (dist < 0.8) return;
        const dir = toEnemy.multiplyScalar(1 / dist);
        const dot = aimDir.dot(dir);
        // Strongly prefer enemies near the crosshair; still fall back to closest living enemy so shots never miss
        const anglePenalty = (1 - Math.max(-1, dot)) * 180;
        const score = dot > 0.25 ? anglePenalty + dist * 0.08 : 500 + dist;
        if (score < bestScore) {
          bestScore = score;
          best = { bot, rp, headPos, dist };
        }
      };

      for (const bot of this.bots) {
        if (!bot.alive) continue;
        if ((this.mode === 'cs' || this.mode === 'lw') && bot.team === this.csMyTeam) continue;
        evalEnemy(bot.x, bot.y, bot.z, bot, undefined);
      }
      for (const rp of this.remotePlayers.values()) {
        if (!rp.alive) continue;
        if ((this.mode === 'cs' || this.mode === 'lw') && rp.team === this.csMyTeam) continue;
        evalEnemy(rp.x, rp.y, rp.z, undefined, rp);
      }
      return best;
    };

    for (let p = 0; p < def.pellets; p++) {
      _dir.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
      _dir.x += (Math.random() - 0.5) * spread;
      _dir.y += (Math.random() - 0.5) * spread;
      _dir.z += (Math.random() - 0.5) * spread;
      _dir.normalize();

      _raycaster.set(this.camera.position, _dir);
      _raycaster.near = 1.4;
      _raycaster.far = isAdmin ? 10000 : def.range;

      const hits = _raycaster.intersectObjects(targets, true);
      let endPoint = _v4.copy(this.camera.position).addScaledVector(_dir, isAdmin ? 650 : Math.min(def.range, 95));

      let hitBot: BotActor | undefined;
      let hitRp: RemotePlayerActor | undefined;
      let hitDist = 0;
      let hitPoint: THREE.Vector3 | null = null;
      let isObstacleHit = false;
      let rawHitObj: THREE.Object3D | null = null;

      if (hits.length > 0) {
        const hit = hits[0];
        endPoint = hit.point;
        hitPoint = hit.point;
        hitDist = hit.distance;
        rawHitObj = hit.object;
        hitBot = hitboxToBot.get(hit.object);
        hitRp = hitboxToRemote.get(hit.object);
        isObstacleHit = !hitBot && !hitRp;
      }

      // Admin guarantees wallbang piercing + 100% HEADSHOT on every single trigger pull!
      if (isAdmin && !hitBot && !hitRp) {
        const locked = findAdminHeadshotTarget();
        if (locked) {
          hitBot = locked.bot;
          hitRp = locked.rp;
          hitDist = locked.dist;
          hitPoint = locked.headPos;
          endPoint = locked.headPos;
          isObstacleHit = false;
        }
      }

      if (hitBot && hitBot.alive && hitPoint) {
        const isHead = isAdmin || (rawHitObj ? rawHitObj.userData.hitZone === 'head' : false);
        const distBonus =
          this.hasPassive('p_maro') && hitDist > 20
            ? 1 + Math.min(0.28, ((hitDist - 20) / 40) * 0.28)
            : 1;
        const headPoint = isAdmin
          ? new THREE.Vector3(hitBot.x, hitBot.y + 1.62, hitBot.z)
          : hitPoint;
        endPoint = headPoint;
        const rawDamage = Math.round(
          def.damage * dmgScale * distBonus * (isHead ? def.headshotMult * extraHeadMult : 1)
        );
        this.applyDamageToBot(
          hitBot,
          rawDamage,
          isHead,
          this.identity.displayName || 'Bạn',
          def.name,
          true,
          headPoint
        );
      } else if (hitRp && hitRp.alive && hitPoint) {
        const isHead = isAdmin || (rawHitObj ? rawHitObj.userData.hitZone === 'head' : false);
        const distBonus =
          this.hasPassive('p_maro') && hitDist > 20
            ? 1 + Math.min(0.28, ((hitDist - 20) / 40) * 0.28)
            : 1;
        const headPoint = isAdmin
          ? new THREE.Vector3(hitRp.x, hitRp.y + 1.62, hitRp.z)
          : hitPoint;
        endPoint = headPoint;
        const rawDamage = Math.round(
          def.damage * dmgScale * distBonus * (isHead ? def.headshotMult * extraHeadMult : 1)
        );
        this.damageDealt += rawDamage;
        this.hitmarkerTime = now;
        this.hitmarkerHeadshot = isHead;
        this.sound.playHitmarker(isHead);
        this.spawnSparks(headPoint, true);
        this.showDamagePopupAt(headPoint, rawDamage, isHead, false);
        this.mp?.sendHit({
          targetPeerId: hitRp.peerId,
          damage: rawDamage,
          weaponName: def.name,
          headshot: isHead,
        });
      } else if (isObstacleHit && rawHitObj && hitPoint) {
        const gloo = this.findGlooFromHit(rawHitObj);
        if (gloo) {
          const glooMult = skillOn && activeHero === 'iris_piercer' ? 1.35 : 1;
          this.damageGloo(gloo, Math.round(def.damage * dmgScale * glooMult));
        }
        this.spawnSparks(hitPoint, false);
      }

      this.spawnTracer(_v3, endPoint, true, skinDef.tracerColor);
      if (p === 0) {
        this.mp?.sendShoot({
          sx: _v3.x,
          sy: _v3.y,
          sz: _v3.z,
          ex: endPoint.x,
          ey: endPoint.y,
          ez: endPoint.z,
          tracerColor: skinDef.tracerColor,
        });
      }
    }

    if (!isAdmin && slot.mag === 0 && slot.reserve > 0 && this.settings.autoReload !== false) {
      this.startReload();
    }
    this.pushHud(true);
  }

  private showDamagePopupAt(
    hitPoint: THREE.Vector3,
    amount: number,
    headshot: boolean,
    armorHit: boolean
  ) {
    _v1.copy(hitPoint).project(this.camera);
    if (_v1.z < 1) {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      const sx = ((_v1.x + 1) / 2) * w;
      const sy = ((-_v1.y + 1) / 2) * h;
      this.callbacks.onDamagePopup({
        id: this.damageSeq++,
        x: sx,
        y: sy,
        amount,
        headshot,
        armorHit,
        createdAt: performance.now(),
      });
    }
  }

  private findGlooFromHit(obj: THREE.Object3D): GlooInstance | undefined {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      const found = this.glooInstances.find((g) => g.mesh === cur);
      if (found) return found;
      cur = cur.parent;
    }
    return undefined;
  }

  private damageGloo(gloo: GlooInstance, dmg: number) {
    gloo.hp -= dmg;
    const ratio = Math.max(0.25, gloo.hp / gloo.maxHp);
    gloo.mesh.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (mat && mat.transparent && mat.opacity !== undefined) {
          mat.opacity = Math.min(mat.opacity, 0.35 + ratio * 0.52);
        }
      }
    });

    if (gloo.hp <= 0) {
      this.scene.remove(gloo.mesh);
      const cIdx = this.env.colliders.indexOf(gloo.collider);
      if (cIdx >= 0) this.env.colliders.splice(cIdx, 1);
      const sIdx = this.env.shootableObstacles.indexOf(gloo.mesh);
      if (sIdx >= 0) this.env.shootableObstacles.splice(sIdx, 1);
      this.glooInstances = this.glooInstances.filter((g) => g.id !== gloo.id);
    }
  }

  private applyDamageToBot(
    bot: BotActor,
    rawDmg: number,
    isHead: boolean,
    attackerName: string,
    weaponName: string,
    isPlayerAttacker: boolean,
    hitPoint: THREE.Vector3
  ) {
    if (!bot.alive) return;

    let finalDmg = rawDmg;
    let armorHit = false;
    if (!isHead && bot.armor > 0) {
      const absorbed = Math.min(bot.armor, Math.round(rawDmg * 0.35));
      bot.armor -= absorbed;
      finalDmg = rawDmg - absorbed;
      armorHit = absorbed > 0;
    }

    bot.hp = Math.max(0, bot.hp - finalDmg);
    this.spawnSparks(hitPoint, true);

    if (isPlayerAttacker) {
      this.damageDealt += finalDmg;
      this.hitmarkerTime = performance.now();
      this.hitmarkerHeadshot = isHead;
      this.sound.playHitmarker(isHead);
      this.showDamagePopupAt(hitPoint, finalDmg, isHead, armorHit);
    }

    const now = performance.now();
    if (isPlayerAttacker && bot.alive) {
      // Instant tactical awareness & strafe juke when hit by player!
      bot.aggroPlayerUntil = now + 7500;
      bot.strafeDir = -bot.strafeDir;
      bot.nextThinkAt = now + 380 + Math.random() * 480;
    }

    if (
      bot.alive &&
      bot.glooCount > 0 &&
      now > bot.nextGlooAt &&
      (bot.hp < bot.maxHp * 0.68 || isHead)
    ) {
      bot.glooCount--;
      bot.nextGlooAt = now + 5200 + Math.random() * 2200;
      const dirYaw = isPlayerAttacker
        ? Math.atan2(this.playerX - bot.x, this.playerZ - bot.z)
        : bot.yaw;
      this.spawnGlooWall(
        bot.x + Math.sin(dirYaw) * 2.6,
        bot.z + Math.cos(dirYaw) * 2.6,
        dirYaw,
        'ice_blue',
        false,
        bot.y
      );
      // Drop into crouch behind own Gloo wall briefly
      bot.isCrouching = true;
      bot.crouchUntil = now + 850;
    }

    if (bot.hp <= 0) {
      bot.alive = false;
      this.scene.remove(bot.rig.root);
      if (bot.nameplate) {
        bot.nameplate.material.map?.dispose();
        bot.nameplate.material.dispose();
      }
      bot.rig.dispose();

      if (this.mode === 'br') {
        this.spawnBotLootCrate(bot.x, bot.z);
      }

      if (isPlayerAttacker) {
        this.handlePlayerEliminatedEnemy(bot.name, weaponName, isHead, bot.x, bot.y, bot.z);
      } else {
        this.spawnKillFinisherFx(bot.x, bot.y, bot.z, isHead, isHead ? 0xf59e0b : 0xf97316);
      }

      this.addKillFeed(attackerName, bot.name, weaponName, isHead, isPlayerAttacker, false);
      if (this.mode === 'lw') this.checkLwRoundOutcome();
      else if (this.mode === 'cs') this.checkCsRoundOutcome();
      else this.checkBrMatchStatus();
    }
  }

  private handlePlayerEliminatedEnemy(
    victimName: string,
    weaponName: string,
    isHead: boolean,
    x: number,
    y: number,
    z: number
  ) {
    const now = performance.now();
    this.kills++;
    if (isHead) this.headshots++;
    if (now - this.lastKillAt <= 10500) this.killStreak++;
    else this.killStreak = 1;
    this.lastKillAt = now;

    if (this.mode === 'cs') {
      this.csCash += isHead ? 450 : 300;
    } else if (this.mode === 'br') {
      this.brCoins += isHead ? 600 : 450;
    }

    // Passive: Jota Huyết Thực heals HP on kill (+50 on headshot, +35 on body)
    if (this.hasPassive('p_vamp')) {
      this.hp = Math.min(this.maxHp, this.hp + (isHead ? 50 : 35));
    }
    // Passive: Luqueta Giáp Chiến restores +25 Armor on kill
    if (this.hasPassive('p_luqueta')) {
      this.armor = Math.min(this.maxArmor, this.armor + 25);
    }

    const activeW = this.slots[this.activeSlot]?.weaponId ?? 'scar';
    const skinDef = WEAPON_SKINS[this.getEquippedSkin(activeW)] ?? WEAPON_SKINS.default;
    const ke = this.settings.killEffect ?? 'dragon_burst';
    const fxColor =
      ke === 'lightning_strike'
        ? 0x38bdf8
        : ke === 'sakura_storm'
        ? 0xf472b6
        : ke === 'void_blackhole'
        ? 0x8b5cf6
        : ke === 'classic'
        ? 0xef4444
        : isHead
        ? 0xfbbf24
        : skinDef.tracerColor || 0xf97316;

    this.sound.playKillFinisher(isHead, this.killStreak);
    this.spawnKillFinisherFx(x, y, z, isHead || ke === 'void_blackhole' || ke === 'lightning_strike', fxColor);

    const streakLabel =
      this.killStreak >= 5
        ? 'RAMPAGE!'
        : this.killStreak === 4
          ? 'QUADRA KILL!'
          : this.killStreak === 3
            ? 'TRIPLE KILL!'
            : this.killStreak === 2
              ? 'DOUBLE KILL!'
              : isHead
                ? 'HEADSHOT KẾT LIỄU'
                : 'HẠ GỤC';

    this.lastKillBanner = {
      id: ++this.killBannerSeq,
      victim: victimName,
      weaponName,
      headshot: isHead,
      streak: this.killStreak,
      finisherLabel: streakLabel,
      timestamp: now,
    };
    this.pushHud(true);
  }

  private spawnKillFinisherFx(x: number, y: number, z: number, isHead: boolean, colorHex: number) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.finisherRingGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, y + 0.14, z);
    this.scene.add(ring);

    const beamMat = new THREE.MeshBasicMaterial({
      color: isHead ? 0xfef08a : colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isHead ? 0.52 : 0.34,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(this.finisherBeamGeo, beamMat);
    beam.position.set(x, y + 4.75, z);
    this.scene.add(beam);

    this.finisherEffects.push({
      ring,
      beam,
      life: 0.95,
      maxLife: 0.95,
      isHeadshot: isHead,
    });

    // Burst ember sparks upward using cached material (zero leak / shader churn)
    const sparkCount = isHead ? 14 : 10;
    let sparkMat = this.sparkMats.get(colorHex);
    if (!sparkMat) {
      sparkMat = new THREE.MeshBasicMaterial({ color: colorHex });
      this.sparkMats.set(colorHex, sparkMat);
    }
    for (let i = 0; i < sparkCount; i++) {
      const ang = (i / sparkCount) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 2.8 + Math.random() * 4.2;
      const m = new THREE.Mesh(this.sparkGeo, sparkMat);
      m.position.set(x, y + 1.15, z);
      m.scale.setScalar(1.25);
      this.scene.add(m);
      this.sparks.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 4.2 + Math.random() * 5.2, Math.sin(ang) * spd),
        life: 0.58 + Math.random() * 0.28,
      });
    }
  }

  private spawnBotLootCrate(x: number, z: number) {
    const y = groundHeightAt(x, z, 'br');
    const group = new THREE.Group();
    group.position.set(x, y + 0.45, z);
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.42, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.5 })
    );
    group.add(box);
    this.scene.add(group);
    this.lootDrops.push({
      id: `crate_${Date.now()}_${Math.random()}`,
      kind: Math.random() < 0.5 ? { type: 'medkit', count: 1 } : { type: 'gloo', count: 2 },
      label: Math.random() < 0.5 ? 'Hòm Xác (+1 Túi Cứu Thương)' : 'Hòm Xác (+2 Bom Keo)',
      x,
      y,
      z,
      mesh: group,
      collected: false,
    });
  }

  private applyDamageToPlayer(
    rawDmg: number,
    attackerName: string,
    weaponName: string,
    isZone = false,
    attackerPeerId = '',
    isHead = false
  ) {
    if (this.matchStatus !== 'playing') return;
    if (this.identity.isAdmin && this.hasPassive('p_admin_immortal')) {
      this.hp = this.maxHp;
      this.armor = this.maxArmor;
      return;
    }
    if (this.mode === 'cs' && (this.csPhase !== 'fight' || !this.csPlayerAliveThisRound)) return;
    if (this.mode === 'lw' && (this.lwPhase !== 'fight' || !this.lwPlayerAliveThisRound)) return;

    let finalDmg = rawDmg;
    if (!isZone) {
      if (this.hasPassive('p_armor')) {
        finalDmg = Math.round(finalDmg * 0.88);
      }
      if (this.isSkillActive() && this.tactical.active === 'aegis_dome') {
        finalDmg = Math.round(finalDmg * 0.7);
      }
      if (this.isSkillActive() && this.tactical.active === 'orion_drain') {
        finalDmg = Math.round(finalDmg * 0.6);
      }
      if (this.hasPassive('p_joseph')) {
        this.josephBoostUntil = performance.now() + 1800;
      }
      if (this.armor > 0) {
        const absorbed = Math.min(this.armor, Math.round(finalDmg * 0.35));
        this.armor -= absorbed;
        finalDmg = finalDmg - absorbed;
      }
    }

    this.hp = Math.max(0, this.hp - finalDmg);
    if (this.hp <= 0) {
      this.addKillFeed(attackerName, 'Bạn', weaponName, isHead, false, true);
      if (attackerPeerId) {
        this.mp?.sendEliminate({
          killerPeerId: attackerPeerId,
          killerName: attackerName,
          weaponName,
          headshot: isHead,
        });
      }

      if (this.mode === 'lw') {
        this.lwPlayerAliveThisRound = false;
        this.playerRig.root.visible = false;
        this.isFiringHeld = false;
        this.checkLwRoundOutcome();
        return;
      }

      if (this.mode === 'cs') {
        this.csPlayerAliveThisRound = false;
        this.playerRig.root.visible = false;
        this.isFiringHeld = false;
        this.checkCsRoundOutcome();
        return;
      }

      this.matchStatus = 'eliminated';
      this.eliminatedBy = attackerName;
      const aliveBots = this.bots.filter((b) => b.alive).length;
      const aliveHumans = Array.from(this.remotePlayers.values()).filter((p) => p.alive).length;
      this.placement = aliveBots + aliveHumans + 1;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      this.pushHud(true);
      this.callbacks.onMatchEnd({
        mode: 'br',
        booyah: false,
        placement: this.placement,
        kills: this.kills,
        headshots: this.headshots,
        damageDealt: this.damageDealt,
        survivalTimeSec: Math.floor((performance.now() - this.matchStartTime) / 1000),
      });
    }
  }

  private addKillFeed(
    killer: string,
    victim: string,
    weaponName: string,
    headshot: boolean,
    isPlayerKiller: boolean,
    isPlayerVictim: boolean
  ) {
    this.killFeed.unshift({
      id: this.killFeedSeq++,
      killer,
      victim,
      weaponName,
      headshot,
      isPlayerKiller,
      isPlayerVictim,
      timestamp: performance.now(),
    });
    if (this.killFeed.length > 4) this.killFeed.length = 4;
  }

  private checkBrMatchStatus() {
    if (this.mode !== 'br' || this.matchStatus !== 'playing') return;
    const aliveBots = this.bots.filter((b) => b.alive).length;
    const aliveHumans = Array.from(this.remotePlayers.values()).filter((p) => p.alive).length;
    if (aliveBots + aliveHumans === 0) {
      this.matchStatus = 'booyah';
      this.placement = 1;
      this.sound.playBooyah();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      this.pushHud(true);
      this.callbacks.onMatchEnd({
        mode: 'br',
        booyah: true,
        placement: 1,
        kills: this.kills,
        headshots: this.headshots,
        damageDealt: this.damageDealt,
        survivalTimeSec: Math.floor((performance.now() - this.matchStartTime) / 1000),
      });
    }
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, isPlayer: boolean, tracerHex = 0xfef08a) {
    const mat = isPlayer ? this.getTracerMaterial(tracerHex) : this.tracerMatBot;
    const mesh = new THREE.Mesh(this.tracerGeo, mat);
    const mid = _v1.copy(start).lerp(end, 0.5);
    const len = start.distanceTo(end);
    mesh.position.copy(mid);
    mesh.lookAt(end);
    mesh.scale.set(1, 1, Math.min(len, 18) * 0.45);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.068 });
  }

  private spawnSparks(point: THREE.Vector3, isBody: boolean) {
    const count = isBody ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.sparkGeo, isBody ? this.sparkMatHit : this.sparkMatEnv);
      mesh.position.copy(point);
      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          1.5 + Math.random() * 4,
          (Math.random() - 0.5) * 6
        ),
        life: 0.24,
      });
    }
  }

  private spawnDustPuff(x: number, y: number, z: number, count = 2) {
    if (this.dustPuffs.length > 36) return;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.dustGeo, this.dustMat);
      mesh.position.set(
        x + (Math.random() - 0.5) * 0.35,
        y + 0.12,
        z + (Math.random() - 0.5) * 0.35
      );
      mesh.scale.setScalar(0.6 + Math.random() * 0.5);
      this.scene.add(mesh);
      this.dustPuffs.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 1.4,
          0.7 + Math.random() * 0.9,
          (Math.random() - 0.5) * 1.4
        ),
        life: 0.35,
        maxLife: 0.35,
      });
    }
  }

  private resolveCollisions(
    x: number,
    y: number,
    z: number,
    radius: number,
    ignoreObstacles = false
  ): { x: number; z: number } {
    let rx = x;
    let rz = z;

    if (this.mode === 'lw') {
      rx = THREE.MathUtils.clamp(rx, -LW_ARENA_HALF_W + 1.1, LW_ARENA_HALF_W - 1.1);
      rz = THREE.MathUtils.clamp(rz, -LW_ARENA_HALF_L + 1.1, LW_ARENA_HALF_L - 1.1);
    } else if (this.mode === 'cs') {
      rx = THREE.MathUtils.clamp(rx, -CS_ARENA_HALF_W + 1.2, CS_ARENA_HALF_W - 1.2);
      rz = THREE.MathUtils.clamp(rz, -CS_ARENA_HALF_L + 1.2, CS_ARENA_HALF_L - 1.2);
    } else {
      const dist = Math.hypot(rx, rz);
      if (dist > ISLAND_PLAY_RADIUS) {
        const s = ISLAND_PLAY_RADIUS / dist;
        rx *= s;
        rz *= s;
      }
    }

    // Admin walks straight through all buildings, houses, walls, rocks, trees, and gloo walls!
    if (ignoreObstacles) {
      return { x: rx, z: rz };
    }

    for (const c of this.env.colliders) {
      if (y + 1.6 < c.minY || y > c.maxY - 0.15) continue;
      const closestX = THREE.MathUtils.clamp(rx, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(rz, c.minZ, c.maxZ);
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const d = Math.sqrt(distSq) || 0.0001;
        const push = radius - d;
        rx += (dx / d) * push;
        rz += (dz / d) * push;
      }
    }

    return { x: rx, z: rz };
  }

  private updatePlayer(dt: number, now: number) {
    if (this.matchStatus !== 'playing') return;

    this.applyAimAssist(dt);

    const canPlayerFire =
      this.mode === 'cs'
        ? this.csPhase === 'fight' && this.csPlayerAliveThisRound
        : this.mode === 'lw'
        ? this.lwPhase === 'fight' && this.lwPlayerAliveThisRound
        : true;
    if (this.isFiringHeld && !this.awmHoldScoping && canPlayerFire) {
      const slot = this.slots[this.activeSlot];
      if (slot && (this.identity.isAdmin || WEAPONS[slot.weaponId].automatic)) {
        this.tryPlayerShoot();
      }
    }

    // Active skill lifecycle (regen aura, stealth end, ground ring follow)
    const skillOn = this.isSkillActive(now);
    const activeHero = this.tactical.active;
    if (!skillOn && this.isStealthed) {
      this.setStealthVisual(false);
    }
    if (skillOn && activeHero === 'alok_aura' && now >= this.skillAlokTickAt) {
      this.hp = Math.min(this.maxHp, this.hp + 12);
      this.skillAlokTickAt = now + 1000;
    } else if (skillOn && activeHero === 'k_master' && now >= this.skillAlokTickAt) {
      this.hp = Math.min(this.maxHp, this.hp + 8);
      this.armor = Math.min(this.maxArmor, this.armor + 12);
      this.skillAlokTickAt = now + 1000;
    } else if (skillOn && activeHero === 'orion_drain' && now >= this.skillAlokTickAt) {
      let drained = 0;
      for (const bot of this.bots) {
        if (!bot.alive) continue;
        if ((this.mode === 'cs' || this.mode === 'lw') && bot.team === this.csMyTeam) continue;
        if (Math.hypot(bot.x - this.playerX, bot.z - this.playerZ) <= 24) {
          this.applyDamageToBot(
            bot,
            10,
            false,
            this.identity.displayName || 'Bạn',
            'Orion Hấp Huyết',
            true,
            new THREE.Vector3(bot.x, bot.y + 1.1, bot.z)
          );
          drained++;
        }
      }
      this.hp = Math.min(this.maxHp, this.hp + Math.min(30, Math.max(8, drained * 10)));
      this.skillAlokTickAt = now + 1000;
    }
    if (this.skillAuraRing) {
      this.skillAuraRing.visible = skillOn && activeHero !== 'phantom_cloak';
      if (this.skillAuraRing.visible) {
        this.skillAuraRing.position.set(this.playerX, this.playerY + 0.08, this.playerZ);
        const pulse = 1 + Math.sin(now * 0.008) * 0.14;
        this.skillAuraRing.scale.set(pulse, pulse, 1);
      }
    }

    if (this.isReloading) {
      const slot = this.slots[this.activeSlot];
      if (slot) {
        const def = WEAPONS[slot.weaponId];
        const reloadDur =
          def.reloadMs *
          (this.hasPassive('p_reload') ? 0.72 : 1) *
          (this.settings.quickReload !== false ? 0.88 : 1);
        if (now - this.reloadStartedAt >= reloadDur) {
          if (this.identity.isAdmin) {
            slot.mag = def.magSize;
            slot.reserve = 999;
          } else {
            const needed = def.magSize - slot.mag;
            const load = Math.min(needed, slot.reserve);
            slot.mag += load;
            slot.reserve -= load;
          }
          this.isReloading = false;
        }
      } else {
        this.isReloading = false;
      }
    }

    if (this.isHealing) {
      const healDur = this.hasPassive('p_medic') ? 1260 : 1800;
      const healAmt = this.hasPassive('p_medic') ? 105 : 80;
      if (now - this.healStartedAt >= healDur) {
        if (this.identity.isAdmin || this.medkits > 0) {
          if (!this.identity.isAdmin) this.medkits--;
          this.hp = Math.min(this.maxHp, this.hp + healAmt);
          this.spawnHealEffectFx();
        }
        this.isHealing = false;
      }
    }

    let moveForward = 0;
    let moveRight = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) moveForward += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) moveForward -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) moveRight += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveRight -= 1;

    moveForward += -this.touchMove.y;
    moveRight += this.touchMove.x;

    const len = Math.hypot(moveForward, moveRight);
    if (len > 1) {
      moveForward /= len;
      moveRight /= len;
    }

    const canSprint =
      !this.isAds &&
      !this.isCrouching &&
      !this.isHealing &&
      (moveForward > 0.2 && (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.autoSprintEnabled));
    let speed = 8.8;
    if (canSprint) speed = this.mode === 'br' ? 15.5 : this.mode === 'cs' ? 14.0 : 13.0;
    else if (this.isCrouching) speed = 5.2;
    else if (this.isAds || this.isHealing) speed = 5.5;

    if (this.identity.isAdmin && canSprint) speed *= 1.35;
    if (this.hasPassive('p_swift')) speed *= 1.12;
    if (now < this.josephBoostUntil) speed *= 1.22;
    if (skillOn && activeHero === 'chrono_dash') speed *= 1.45;
    else if (skillOn && activeHero === 'tatsuya_blink') speed *= 1.25;
    else if (skillOn && activeHero === 'alok_aura') speed *= 1.18;

    const canMove =
      this.mode === 'lw'
        ? this.lwPlayerAliveThisRound
        : this.mode === 'cs'
          ? this.csPlayerAliveThisRound
          : true;
    if (!canMove) {
      moveForward = 0;
      moveRight = 0;
    }

    const fwdX = Math.sin(this.playerYaw);
    const fwdZ = Math.cos(this.playerYaw);
    const rightX = -Math.cos(this.playerYaw);
    const rightZ = Math.sin(this.playerYaw);

    const targetVx = (fwdX * moveForward + rightX * moveRight) * speed;
    const targetVz = (fwdZ * moveForward + rightZ * moveRight) * speed;
    const accel = len > 0.05 ? 20 : 15;
    this.playerVelX = THREE.MathUtils.damp(this.playerVelX, targetVx, accel, dt);
    this.playerVelZ = THREE.MathUtils.damp(this.playerVelZ, targetVz, accel, dt);

    const isAdminNoclip = Boolean(this.identity.isAdmin);
    const nextPos = this.resolveCollisions(
      this.playerX + this.playerVelX * dt,
      this.playerY,
      this.playerZ + this.playerVelZ * dt,
      0.48,
      isAdminNoclip
    );
    // Keep regular players behind buy-phase barriers in CS / LW (Admin walks right through!)
    if (!isAdminNoclip) {
      if (this.mode === 'cs' && this.csPhase === 'buy') {
        if (this.csMyTeam === 'blue') nextPos.z = Math.max(nextPos.z, 149);
        else nextPos.z = Math.min(nextPos.z, -149);
      } else if (this.mode === 'lw' && this.lwPhase === 'buy') {
        if (this.csMyTeam === 'blue') nextPos.z = Math.max(nextPos.z, 57);
        else nextPos.z = Math.min(nextPos.z, -57);
      }
    }
    this.playerX = nextPos.x;
    this.playerZ = nextPos.z;

    const wasGrounded = this.playerGrounded;
    const groundY = getWalkableHeightAt(
      this.playerX,
      this.playerZ,
      this.playerY,
      this.mode,
      this.env.walkableSurfaces
    );
    if (!this.playerGrounded || this.playerY > groundY + 0.18) {
      this.playerVelY -= 19.5 * dt;
      this.playerY += this.playerVelY * dt;
      if (this.playerY <= groundY) {
        this.playerY = groundY;
        this.playerVelY = 0;
        this.playerGrounded = true;
        if (!wasGrounded) {
          this.spawnDustPuff(this.playerX, this.playerY, this.playerZ, 4);
          this.sound.playFootstep(true);
        }
      }
    } else {
      this.playerY = groundY;
    }

    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.muzzleFlash.visible = now < this.playerFlashUntil;

    if (this.muzzlePointLight.intensity > 0.01) {
      this.muzzlePointLight.intensity = THREE.MathUtils.damp(
        this.muzzlePointLight.intensity,
        0,
        28,
        dt
      );
    }

    // Texel-snap directional sun shadow frustum around the player to eliminate shimmer/stutter
    if (this.sunLight.castShadow) {
      const sx = Math.round(this.playerX / 2) * 2;
      const sz = Math.round(this.playerZ / 2) * 2;
      this.sunLight.position.set(sx + 55, this.playerY + 85, sz + 40);
      this.sunLight.target.position.set(sx, this.playerY, sz);
      this.sunLight.target.updateMatrixWorld();
    }

    const moveMag = Math.hypot(this.playerVelX, this.playerVelZ);
    if (moveMag > 0.45 && this.playerGrounded && canMove) {
      this.playerStride += dt * moveMag * 1.48;
      const stepIdx = Math.floor(this.playerStride / Math.PI);
      if (stepIdx !== this.lastFootstepStep) {
        this.lastFootstepStep = stepIdx;
        if (canSprint) {
          this.spawnDustPuff(this.playerX, this.playerY, this.playerZ, 1);
        }
        this.sound.playFootstep(canSprint);
      }
    }

    // Animate Admin mystic black aura & crackling running lightning arcs
    if (this.identity.isAdmin && this.adminAuraGroup) {
      const tSec = now * 0.001;
      if (this.adminAuraRing) {
        this.adminAuraRing.rotation.z = tSec * 1.4;
      }
      for (let i = 0; i < this.adminAuraShards.length; i++) {
        const shard = this.adminAuraShards[i];
        const a = tSec * 2.1 + (i * Math.PI * 2) / this.adminAuraShards.length;
        const r = moveMag > 0.8 ? 0.92 : 0.72;
        shard.position.set(
          Math.cos(a) * r,
          1.05 + Math.sin(tSec * 3.4 + i * 1.7) * 0.24,
          Math.sin(a) * r
        );
        shard.rotation.y = a;
        shard.rotation.x = Math.sin(tSec * 4 + i) * 0.4;
      }
      if (moveMag > 1.0 && canMove && now >= this.nextAdminBoltAt) {
        this.spawnAdminLightningArc(canSprint);
        this.nextAdminBoltAt = now + (canSprint ? 95 : 150);
      }
    }

    if (moveMag > 1.2 && now < this.emoteActiveUntil) {
      this.emoteActiveUntil = 0;
    }
    const emoteActive = now < this.emoteActiveUntil;
    if (emoteActive && now >= this.nextEmoteFxAt) {
      this.spawnEmoteEffectFx(true);
      this.sound.playPickup();
      this.nextEmoteFxAt = now + 560;
    }
    this.playerRig.animateLocomotion({
      stridePhase: this.playerStride,
      moveSpeedRatio: moveMag / 7.8,
      strafeRatio: moveRight,
      aimPitch: this.playerPitch,
      isCrouching: this.isCrouching,
      isGrounded: this.playerGrounded,
      isAds: this.isAds,
      recoil: this.recoilOffset,
      timeSec: now * 0.001,
      emote: emoteActive ? (this.settings.emoteStyle ?? 'dj_drop') : null,
      emoteTime: emoteActive ? (now - this.emoteStartedAt) * 0.001 : 0,
    });

    this.recoilOffset = THREE.MathUtils.damp(this.recoilOffset, 0, 10, dt);

    // Send live state to real multiplayer room (~15 Hz)
    const activeW = this.slots[this.activeSlot]?.weaponId ?? 'scar';
    this.mp?.sendState({
      x: this.playerX,
      y: this.playerY,
      z: this.playerZ,
      yaw: this.playerYaw,
      pitch: this.playerPitch,
      hp: this.hp,
      alive:
        this.mode === 'cs'
          ? this.csPlayerAliveThisRound
          : this.mode === 'lw'
          ? this.lwPlayerAliveThisRound
          : this.matchStatus === 'playing',
      weaponId: activeW,
      weaponSkin: this.getEquippedSkin(activeW),
      characterSkin: this.inventory.equippedCharacter,
      isCrouching: this.isCrouching,
      isAds: this.isAds,
      moving: moveMag > 0.5,
    });

    // Auto-Pickup in Battle Royale (respects Free Fire pickup speed & item filters)
    if (this.mode === 'br') {
      const pickupRad = this.settings.autoPickupSpeed === 'fast' ? 3.1 : 1.9;
      for (const drop of this.lootDrops) {
        if (drop.collected) continue;
        const d = Math.hypot(drop.x - this.playerX, drop.z - this.playerZ);
        if (d < pickupRad) {
          if (drop.kind.type !== 'weapon') {
            if (!this.settings.autoPickup) continue;
            if (drop.kind.type === 'medkit' && this.settings.autoPickupMedkits === false) continue;
            if (drop.kind.type === 'gloo' && this.settings.autoPickupGloo === false) continue;
            if (drop.kind.type === 'armor' && this.settings.autoPickupArmor === false) continue;
            if (drop.kind.type === 'ammo' && this.settings.autoPickupAmmo === false) continue;
            drop.collected = true;
            this.scene.remove(drop.mesh);
            this.sound.playPickup();
            this.brCoins += 200;
            if (drop.kind.type === 'medkit') this.medkits += drop.kind.count;
            else if (drop.kind.type === 'gloo') this.glooWalls += drop.kind.count;
            else if (drop.kind.type === 'armor')
              this.armor = Math.min(this.maxArmor, this.armor + drop.kind.amount);
            else if (drop.kind.type === 'ammo') {
              for (const s of this.slots) {
                if (s) {
                  const def = WEAPONS[s.weaponId];
                  s.reserve = Math.min(def.reserveMax, s.reserve + Math.ceil(drop.kind.amount * 0.65));
                }
              }
            }
          } else if (this.settings.autoPickup && (!this.slots[0] || !this.slots[1])) {
            this.pickupNearestLoot();
          }
        }
      }
    }

    const targetFov = this.isAds ? WEAPONS[activeW].adsFov : canSprint && moveMag > 2 ? 72 : 65;
    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 14, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    const hidePlayerForScope = this.isAds && activeW === 'awm';
    this.playerRig.root.visible = !hidePlayerForScope && canMove;

    const shoulderRight = hidePlayerForScope ? 0 : this.isAds ? 0.56 : 0.78;
    const camBack = hidePlayerForScope ? 0.1 : this.isAds ? 1.85 : canSprint && moveMag > 2 ? 4.15 : 3.9;
    const camBob =
      !this.isAds && this.playerGrounded && moveMag > 0.8 ? Math.sin(this.playerStride * 2) * 0.022 : 0;
    const camHeight = (this.isCrouching ? 1.28 : 1.72) + Math.sin(this.playerPitch) * 0.35 + camBob;

    const lookDirX = Math.sin(this.playerYaw) * Math.cos(this.playerPitch);
    const lookDirY = Math.sin(this.playerPitch);
    const lookDirZ = Math.cos(this.playerYaw) * Math.cos(this.playerPitch);

    const desiredCamX = this.playerX - lookDirX * camBack + rightX * shoulderRight;
    const desiredCamY = this.playerY + camHeight - lookDirY * camBack;
    const desiredCamZ = this.playerZ - lookDirZ * camBack + rightZ * shoulderRight;

    const camGround = groundHeightAt(desiredCamX, desiredCamZ, this.mode) + 0.45;
    const clampedY = Math.max(desiredCamY, camGround);
    // Lock horizontal orbit 1:1 with player aim (zero floaty lag); smoothly damp only height steps
    const smoothY = THREE.MathUtils.damp(this.camera.position.y, clampedY, 26, dt);
    this.camera.position.set(desiredCamX, Math.max(smoothY, camGround), desiredCamZ);

    _camLook.set(
      this.playerX + lookDirX * 32 + rightX * (hidePlayerForScope ? 0 : 0.25),
      this.playerY + camHeight + lookDirY * 32,
      this.playerZ + lookDirZ * 32 + rightZ * (hidePlayerForScope ? 0 : 0.25)
    );
    this.camera.lookAt(_camLook);
  }

  private updateRemotePlayers(dt: number, now: number) {
    const smooth = 1 - Math.exp(-14 * dt);
    for (const rp of this.remotePlayers.values()) {
      rp.x = THREE.MathUtils.lerp(rp.x, rp.targetX, smooth);
      rp.y = THREE.MathUtils.lerp(rp.y, rp.targetY, smooth);
      rp.z = THREE.MathUtils.lerp(rp.z, rp.targetZ, smooth);
      rp.yaw = THREE.MathUtils.lerp(rp.yaw, rp.targetYaw, smooth);
      rp.pitch = THREE.MathUtils.lerp(rp.pitch, rp.targetPitch, smooth);
      rp.rig.root.position.set(rp.x, rp.y, rp.z);
      rp.rig.root.rotation.y = rp.yaw;
      rp.rig.setCrouch(rp.isCrouching);
      rp.rig.muzzleFlash.visible = now < rp.flashUntil;
      if (rp.moving) rp.stridePhase += dt * 9.5;
      rp.rig.animateLocomotion({
        stridePhase: rp.stridePhase,
        moveSpeedRatio: rp.moving ? 1 : 0,
        strafeRatio: 0,
        aimPitch: rp.pitch,
        isCrouching: rp.isCrouching,
        isGrounded: true,
        isAds: rp.isAds,
        recoil: now < rp.flashUntil ? 0.08 : 0,
        timeSec: now * 0.001,
      });
    }
  }

  private updateBots(dt: number, now: number) {
    if (this.mode === 'cs' && this.csPhase !== 'fight') return;
    if (this.mode === 'lw' && this.lwPhase !== 'fight') return;

    this.botTickCounter++;
    const isPro = this.settings.difficulty === 'pro';

    for (const bot of this.bots) {
      if (!bot.alive) continue;
      bot.rig.muzzleFlash.visible = now < bot.flashUntil;

      // Distance throttling for faraway bots (>115m) on the massive 280m BR island for 120 FPS
      const distToPlayer = Math.hypot(this.playerX - bot.x, this.playerZ - bot.z);
      const isFar = this.mode === 'br' && distToPlayer > 115;
      if (isFar && (this.botTickCounter + bot.botIndex) % 3 !== 0) {
        continue;
      }
      const stepDt = isFar ? Math.min(0.14, dt * 3) : dt;

      // Smart bots drop cover & pop medkit when wounded!
      if (bot.hp < bot.maxHp * 0.42 && now > bot.nextHealAt) {
        bot.hp = Math.min(bot.maxHp, bot.hp + (isPro ? 85 : 65));
        bot.nextHealAt = now + (isPro ? 6800 : 8500) + Math.random() * 3500;
        if (bot.glooCount > 0 && now > bot.nextGlooAt) {
          bot.glooCount--;
          bot.nextGlooAt = now + 5200;
          this.spawnGlooWall(
            bot.x + Math.sin(bot.yaw) * 2.5,
            bot.z + Math.cos(bot.yaw) * 2.5,
            bot.yaw,
            'ice_blue',
            false,
            bot.y
          );
        }
      }

      if (bot.isCrouching && now > bot.crouchUntil) {
        bot.isCrouching = false;
      }

      const distFromZone = Math.hypot(bot.x - this.zoneCenter.x, bot.z - this.zoneCenter.y);
      const outsideZone = distFromZone > this.zoneRadius;

      let targetPos: { x: number; y: number; z: number; isPlayer: boolean; botRef?: BotActor } | null =
        null;
      let bestScoreDist = this.mode === 'lw' ? 85 : this.mode === 'cs' ? 145 : 112;

      // 1) Check other bots so BR stays lively with real crossfire
      for (const other of this.bots) {
        if (!other.alive || other.id === bot.id) continue;
        if ((this.mode === 'cs' || this.mode === 'lw') && other.team === bot.team) continue;
        const db = Math.hypot(other.x - bot.x, other.z - bot.z);
        if (db < bestScoreDist) {
          bestScoreDist = db;
          targetPos = {
            x: other.x,
            y: other.y + 1.38,
            z: other.z,
            isPlayer: false,
            botRef: other,
          };
        }
      }

      // 2) Check player (stealth phantom_cloak breaks bot lock-on; aggro prioritizes attacker!)
      const playerIsEnemy =
        !this.isStealthed &&
        this.matchStatus === 'playing' &&
        (this.mode === 'br' ||
          (this.mode === 'cs' && this.csPlayerAliveThisRound && bot.team !== this.csMyTeam) ||
          (this.mode === 'lw' && this.lwPlayerAliveThisRound && bot.team !== this.csMyTeam));
      if (playerIsEnemy) {
        const dp = distToPlayer;
        const isAggro = now < bot.aggroPlayerUntil;
        const detectRange = isAggro ? 155 : this.mode === 'br' ? 120 : this.mode === 'cs' ? 150 : 108;
        const scoreDist = isAggro ? dp * 0.55 : this.mode === 'br' ? dp * 0.95 : dp * 0.85;
        if (dp < detectRange && scoreDist < bestScoreDist) {
          bestScoreDist = scoreDist;
          targetPos = { x: this.playerX, y: this.playerY + 1.38, z: this.playerZ, isPlayer: true };
        }
      }

      let moveX = 0;
      let moveZ = 0;
      const moveSpeed = isPro ? 8.8 : 7.3;

      if (outsideZone) {
        const toCenterX = this.zoneCenter.x - bot.x;
        const toCenterZ = this.zoneCenter.y - bot.z;
        const d = Math.hypot(toCenterX, toCenterZ) || 1;
        moveX = (toCenterX / d) * moveSpeed;
        moveZ = (toCenterZ / d) * moveSpeed;
        bot.yaw = Math.atan2(toCenterX, toCenterZ);
      } else if (targetPos) {
        const dx = targetPos.x - bot.x;
        const dz = targetPos.z - bot.z;
        const dist = Math.hypot(dx, dz) || 1;
        bot.yaw = Math.atan2(dx, dz);

        if (now > bot.nextThinkAt) {
          // Sharp unpredictable strafe switches + occasional jump-shot or crouch-peek!
          bot.strafeDir = Math.random() < 0.65 ? -bot.strafeDir : bot.strafeDir;
          if (Math.random() < (isPro ? 0.34 : 0.18) && dist < 32 && bot.y <= getWalkableHeightAt(bot.x, bot.z, bot.y, this.mode, this.env.walkableSurfaces) + 0.08) {
            bot.jumpVelY = 6.2;
          } else if (Math.random() < (isPro ? 0.28 : 0.16) && dist < 44) {
            bot.isCrouching = true;
            bot.crouchUntil = now + 450 + Math.random() * 450;
          }
          bot.nextThinkAt = now + (isPro ? 420 : 620) + Math.random() * 680;
        }

        const desiredDist = bot.weaponId === 'm1887' || bot.weaponId === 'm1014' ? 8 : bot.weaponId === 'mp40' || bot.weaponId === 'vector' ? 14 : bot.weaponId === 'awm' ? 40 : 20;
        const radial = dist > desiredDist ? 0.92 : dist < desiredDist * 0.52 ? -0.72 : 0.12;
        const sx = -dz / dist;
        const sz = dx / dist;
        const strafeBoost = isPro ? 0.96 : 0.82;
        moveX = ((dx / dist) * radial + sx * bot.strafeDir * strafeBoost) * moveSpeed;
        moveZ = ((dz / dist) * radial + sz * bot.strafeDir * strafeBoost) * moveSpeed;

        if (now >= bot.nextShotAt && dist < WEAPONS[bot.weaponId].range * 0.92) {
          const def = WEAPONS[bot.weaponId];
          // Realistic crisp burst fire cadence (much harder & more exciting like real FF players!)
          const cd = Math.max(
            def.fireRateMs * (isPro ? 1.15 : 1.48),
            isPro ? 150 + Math.random() * 140 : 220 + Math.random() * 210
          );
          bot.nextShotAt = now + cd;
          this.botShoot(bot, targetPos);
        }
      } else {
        const pdx = bot.patrolTarget.x - bot.x;
        const pdz = bot.patrolTarget.z - bot.z;
        const pd = Math.hypot(pdx, pdz);
        if (pd < 3.5 || now > bot.nextThinkAt) {
          if (this.mode === 'lw') {
            bot.patrolTarget.set((Math.random() - 0.5) * 20, 0, (Math.random() - 0.5) * 14);
          } else if (this.mode === 'cs') {
            bot.patrolTarget.set((Math.random() - 0.5) * 34, 0, (Math.random() - 0.5) * 20);
          } else {
            const lm = LANDMARKS[Math.floor(Math.random() * LANDMARKS.length)];
            bot.patrolTarget.set(
              THREE.MathUtils.clamp(lm.x + (Math.random() - 0.5) * 44, -this.zoneRadius * 0.8, this.zoneRadius * 0.8),
              0,
              THREE.MathUtils.clamp(lm.z + (Math.random() - 0.5) * 44, -this.zoneRadius * 0.8, this.zoneRadius * 0.8)
            );
          }
          bot.nextThinkAt = now + 2800 + Math.random() * 2600;
        } else {
          moveX = (pdx / pd) * (moveSpeed * 0.88);
          moveZ = (pdz / pd) * (moveSpeed * 0.88);
          bot.yaw = Math.atan2(pdx, pdz);
        }
      }

      const resolved = this.resolveCollisions(bot.x + moveX * stepDt, bot.y, bot.z + moveZ * stepDt, 0.48);
      const movedDistSq = (resolved.x - bot.x) ** 2 + (resolved.z - bot.z) ** 2;
      bot.x = resolved.x;
      bot.z = resolved.z;

      const baseGroundY =
        movedDistSq > 0.0025 || bot.jumpVelY !== 0
          ? getWalkableHeightAt(bot.x, bot.z, bot.y, this.mode, this.env.walkableSurfaces)
          : bot.y;
      if (bot.jumpVelY !== 0 || bot.y > baseGroundY + 0.04) {
        bot.jumpVelY -= 19.5 * stepDt;
        bot.y += bot.jumpVelY * stepDt;
        if (bot.y <= baseGroundY) {
          bot.y = baseGroundY;
          bot.jumpVelY = 0;
        }
      } else {
        bot.y = baseGroundY;
      }

      bot.rig.setCrouch(bot.isCrouching);
      bot.rig.root.position.set(bot.x, bot.y, bot.z);
      bot.rig.root.rotation.y = bot.yaw;

      const distSqToPlayer =
        (bot.x - this.playerX) ** 2 + (bot.z - this.playerZ) ** 2;
      if (distSqToPlayer <= 110 * 110) {
        const spd = Math.hypot(moveX, moveZ);
        if (spd > 0.4) {
          bot.stridePhase += stepDt * spd * 1.48;
        }
        bot.rig.animateLocomotion({
          stridePhase: bot.stridePhase,
          moveSpeedRatio: spd / 7.2,
          strafeRatio: targetPos ? bot.strafeDir * 0.65 : 0,
          aimPitch: 0,
          isCrouching: bot.isCrouching,
          isGrounded: bot.y <= baseGroundY + 0.1,
          isAds: Boolean(targetPos),
          recoil: now < bot.flashUntil ? 0.08 : 0,
          timeSec: now * 0.001,
        });
      }
    }
  }

  private botShoot(
    bot: BotActor,
    target: { x: number; y: number; z: number; isPlayer: boolean; botRef?: BotActor }
  ) {
    const now = performance.now();
    const def = WEAPONS[bot.weaponId];
    bot.rig.muzzleFlash.visible = true;
    bot.flashUntil = now + 60;

    bot.rig.muzzlePoint.getWorldPosition(_v1);
    const distToPlayer = Math.hypot(bot.x - this.playerX, bot.z - this.playerZ);
    if (distToPlayer < 95) {
      this.sound.playGunshot(bot.weaponId, Math.max(0.06, 0.46 * (1 - distToPlayer / 95)));
      this.gunfirePings.push({ x: bot.x, z: bot.z, expiresAt: now + 2000 });
      if (target.isPlayer && this.matchStatus === 'playing') {
        this.pushDamageIndicator(bot.x, bot.z, false, false, bot.name);
      }
    }

    const isPro = this.settings.difficulty === 'pro';
    const inaccuracy = isPro ? 0.032 : 0.058;

    // Velocity lead prediction when aiming at a strafing player!
    const leadT = target.isPlayer ? (isPro ? 0.14 : 0.08) : 0;
    const aimX = target.x + (target.isPlayer ? this.playerVelX * leadT : 0);
    const aimZ = target.z + (target.isPlayer ? this.playerVelZ * leadT : 0);
    const wantHeadshot = target.isPlayer && Math.random() < (isPro ? 0.28 : 0.15);
    const aimY = wantHeadshot ? target.y + 0.28 : target.y;

    _v2.set(
      aimX + (Math.random() - 0.5) * inaccuracy * Math.max(6, distToPlayer * 0.42),
      aimY + (Math.random() - 0.5) * inaccuracy * 6,
      aimZ + (Math.random() - 0.5) * inaccuracy * Math.max(6, distToPlayer * 0.42)
    );
    _dir.copy(_v2).sub(_v1).normalize();

    _raycaster.set(_v1, _dir);
    _raycaster.near = 0.6;
    _raycaster.far = def.range;

    const obstacles: THREE.Object3D[] = [...this.env.shootableObstacles];
    if (target.isPlayer && this.matchStatus === 'playing') {
      obstacles.push(this.playerRig.headHitbox, this.playerRig.bodyHitbox);
    } else if (target.botRef && target.botRef.alive) {
      obstacles.push(target.botRef.rig.headHitbox, target.botRef.rig.bodyHitbox);
    }

    const hits = _raycaster.intersectObjects(obstacles, true);
    let endPoint = _v3.copy(_v1).addScaledVector(_dir, 55);

    if (hits.length > 0) {
      const hit = hits[0];
      endPoint = hit.point;

      if (hit.object === this.playerRig.headHitbox || hit.object === this.playerRig.bodyHitbox) {
        const isHead = wantHeadshot || hit.object === this.playerRig.headHitbox;
        const dmg = Math.round(
          def.damage * (isPro ? 0.88 : 0.66) * (isHead ? 1.48 : 1.0)
        );
        this.pushDamageIndicator(bot.x, bot.z, true, isHead, bot.name);
        this.applyDamageToPlayer(dmg, bot.name, def.name, false);
        this.spawnSparks(hit.point, true);
      } else if (
        target.botRef &&
        (hit.object === target.botRef.rig.headHitbox ||
          hit.object === target.botRef.rig.bodyHitbox)
      ) {
        const isHead = hit.object.userData.hitZone === 'head';
        this.applyDamageToBot(
          target.botRef,
          Math.round(def.damage * (isHead ? 1.65 : 0.92)),
          isHead,
          bot.name,
          def.name,
          false,
          hit.point
        );
      } else {
        const gloo = this.findGlooFromHit(hit.object);
        if (gloo) this.damageGloo(gloo, def.damage);
        this.spawnSparks(hit.point, false);
      }
    }

    this.spawnTracer(_v1, endPoint, false);
  }

  private updateSafeZone(dt: number, now: number) {
    if (this.matchStatus !== 'playing') return;

    // Toggle Buy Phase glowing barriers
    if (this.env.barrierBlue && this.env.barrierRed) {
      const showBarrier =
        (this.mode === 'cs' && this.csPhase === 'buy') ||
        (this.mode === 'lw' && this.lwPhase === 'buy');
      this.env.barrierBlue.visible = showBarrier;
      this.env.barrierRed.visible = showBarrier;
    }

    if (this.mode === 'lw') {
      this.lwPhaseTimer -= dt;
      if (this.lwPhase === 'buy' && this.lwPhaseTimer <= 0) {
        this.lwPhase = 'fight';
        this.lwPhaseTimer = 75;
        this.pushHud(true);
      } else if (this.lwPhase === 'fight') {
        if (this.lwPhaseTimer < 30) {
          this.zoneRadius = Math.max(5, THREE.MathUtils.lerp(this.zoneRadius, 5, dt * 0.16));
          this.env.zoneMesh.scale.set(this.zoneRadius, 1, this.zoneRadius);
          if (now - this.lastZoneDamageTick >= 1000) {
            this.lastZoneDamageTick = now;
            if (Math.hypot(this.playerX, this.playerZ) > this.zoneRadius) {
              this.applyDamageToPlayer(14, 'Vòng Bo', 'Bo Thu', true);
            }
          }
        }
        if (this.lwPhaseTimer <= 0) {
          this.endLwRound(this.hp >= (this.bots[0]?.hp ?? 0) ? this.csMyTeam : this.csMyTeam === 'blue' ? 'red' : 'blue');
        }
      } else if (this.lwPhase === 'round_end' && this.lwPhaseTimer <= 0) {
        this.startLwRound(this.lwRound + 1);
      }
      return;
    }

    if (this.mode === 'cs') {
      this.csPhaseTimer -= dt;
      if (this.csPhase === 'buy' && this.csPhaseTimer <= 0) {
        this.csPhase = 'fight';
        this.csPhaseTimer = 95;
        this.pushHud(true);
      } else if (this.csPhase === 'fight') {
        if (this.csPhaseTimer < 45) {
          this.zoneRadius = Math.max(18, THREE.MathUtils.lerp(this.zoneRadius, 18, dt * 0.12));
          this.env.zoneMesh.scale.set(this.zoneRadius, 1, this.zoneRadius);
          if (now - this.lastZoneDamageTick >= 1000) {
            this.lastZoneDamageTick = now;
            if (Math.hypot(this.playerX, this.playerZ) > this.zoneRadius) {
              this.applyDamageToPlayer(12, 'Vòng Bo', 'Bo Thu', true);
            }
          }
        }
        if (this.csPhaseTimer <= 0) {
          const enemyTeam: TeamSide = this.csMyTeam === 'blue' ? 'red' : 'blue';
          const myAlive =
            this.bots.filter((b) => b.alive && b.team === this.csMyTeam).length +
            (this.csPlayerAliveThisRound ? 1 : 0);
          const enAlive = this.bots.filter((b) => b.alive && b.team === enemyTeam).length;
          this.endCsRound(myAlive >= enAlive ? this.csMyTeam : enemyTeam);
        }
      } else if (this.csPhase === 'round_end' && this.csPhaseTimer <= 0) {
        this.startCsRound(this.csRound + 1);
      }
      return;
    }

    this.zonePhaseElapsed += dt;
    if (this.zonePhaseElapsed > this.zoneWaitSec) {
      const shrinkT = Math.min(1, (this.zonePhaseElapsed - this.zoneWaitSec) / this.zoneShrinkSec);
      const stepRate = dt / this.zoneShrinkSec;
      this.zoneRadius = THREE.MathUtils.lerp(
        this.zoneRadius,
        this.nextZoneRadius,
        Math.min(1, stepRate * 2.2)
      );
      this.zoneCenter.x = THREE.MathUtils.lerp(
        this.zoneCenter.x,
        this.nextZoneCenter.x,
        Math.min(1, stepRate * 2.2)
      );
      this.zoneCenter.y = THREE.MathUtils.lerp(
        this.zoneCenter.y,
        this.nextZoneCenter.y,
        Math.min(1, stepRate * 2.2)
      );

      if (shrinkT >= 1 && this.zonePhase < 4) {
        this.zoneRadius = this.nextZoneRadius;
        this.zoneCenter.copy(this.nextZoneCenter);
        this.planNextZone(this.zonePhase + 1);
      }
    }

    this.env.zoneMesh.position.set(this.zoneCenter.x, 48, this.zoneCenter.y);
    this.env.zoneMesh.scale.set(Math.max(2, this.zoneRadius), 1, Math.max(2, this.zoneRadius));

    if (now - this.lastZoneDamageTick >= 1000) {
      this.lastZoneDamageTick = now;
      const zoneDmg = 4 + this.zonePhase * 4;

      const playerDist = Math.hypot(this.playerX - this.zoneCenter.x, this.playerZ - this.zoneCenter.y);
      if (playerDist > this.zoneRadius) {
        this.applyDamageToPlayer(zoneDmg, 'Vòng Bo', 'Bo Thu', true);
      }

      for (const bot of this.bots) {
        if (!bot.alive) continue;
        const d = Math.hypot(bot.x - this.zoneCenter.x, bot.z - this.zoneCenter.y);
        if (d > this.zoneRadius) {
          bot.hp -= zoneDmg;
          if (bot.hp <= 0) {
            bot.alive = false;
            this.scene.remove(bot.rig.root);
            if (bot.nameplate) {
              bot.nameplate.material.map?.dispose();
              bot.nameplate.material.dispose();
            }
            bot.rig.dispose();
            this.addKillFeed('Vòng Bo', bot.name, 'Bo Thu', false, false, false);
            this.checkBrMatchStatus();
          }
        }
      }
    }
  }

  private updateEffects(dt: number, now: number) {
    // Smooth Bom Keo deploy pop-up animation
    for (const g of this.glooInstances) {
      const age = (now - g.spawnAt) / 160;
      if (age < 1) {
        const easeOut = 1 - Math.pow(1 - Math.max(0, age), 3);
        g.mesh.scale.y = 0.08 + easeOut * 0.92;
      } else if (g.mesh.scale.y !== 1) {
        g.mesh.scale.y = 1;
      }
    }

    for (const drop of this.lootDrops) {
      if (!drop.collected) {
        drop.mesh.rotation.y += dt * 1.6;
        drop.mesh.position.y = drop.y + 0.55 + Math.sin(now * 0.003 + drop.x) * 0.1;
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        this.tracers.splice(i, 1);
      }
    }

    for (let i = this.adminLightningArcs.length - 1; i >= 0; i--) {
      const arc = this.adminLightningArcs[i];
      arc.life -= dt;
      if (arc.life <= 0) {
        this.scene.remove(arc.line);
        arc.line.geometry.dispose();
        this.adminLightningArcs.splice(i, 1);
      }
    }

    // Hard caps keep heavy combat / emote spam silky smooth at 60 FPS
    while (this.finisherEffects.length > 8) {
      const oldFx = this.finisherEffects.shift();
      if (oldFx) {
        this.scene.remove(oldFx.ring);
        this.scene.remove(oldFx.beam);
        (oldFx.ring.material as THREE.Material).dispose();
        (oldFx.beam.material as THREE.Material).dispose();
      }
    }
    while (this.sparks.length > 85) {
      const oldSp = this.sparks.shift();
      if (oldSp) this.scene.remove(oldSp.mesh);
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      s.vel.y -= 14 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.sparks.splice(i, 1);
      }
    }

    for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
      const d = this.dustPuffs[i];
      d.life -= dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      const scale = 0.7 + (1 - d.life / d.maxLife) * 1.1;
      d.mesh.scale.setScalar(scale);
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        this.dustPuffs.splice(i, 1);
      }
    }

    for (let i = this.finisherEffects.length - 1; i >= 0; i--) {
      const fx = this.finisherEffects[i];
      fx.life -= dt;
      const progress = 1 - Math.max(0, fx.life / fx.maxLife);
      const ringScale = 1 + progress * (fx.isHeadshot ? 5.8 : 4.2);
      fx.ring.scale.set(ringScale, ringScale, 1);
      (fx.ring.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.92;
      fx.beam.scale.set(1 - progress * 0.68, 1 + progress * 0.55, 1 - progress * 0.68);
      (fx.beam.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * (fx.isHeadshot ? 0.52 : 0.34);
      if (fx.life <= 0) {
        this.scene.remove(fx.ring);
        this.scene.remove(fx.beam);
        (fx.ring.material as THREE.Material).dispose();
        (fx.beam.material as THREE.Material).dispose();
        this.finisherEffects.splice(i, 1);
      }
    }

    this.gunfirePings = this.gunfirePings.filter((p) => p.expiresAt > now);
  }

  private checkTargetLock(): boolean {
    if (this.matchStatus !== 'playing') return false;
    _dir.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    _raycaster.set(this.camera.position, _dir);
    _raycaster.near = 1.4;
    _raycaster.far = 115;

    const hitboxes: THREE.Object3D[] = [];
    for (const bot of this.bots) {
      if (!bot.alive) continue;
      if ((this.mode === 'cs' || this.mode === 'lw') && bot.team === this.csMyTeam) continue;
      hitboxes.push(bot.rig.headHitbox, bot.rig.bodyHitbox);
    }
    for (const rp of this.remotePlayers.values()) {
      if (!rp.alive) continue;
      if ((this.mode === 'cs' || this.mode === 'lw') && rp.team === this.csMyTeam) continue;
      hitboxes.push(rp.rig.headHitbox, rp.rig.bodyHitbox);
    }
    if (hitboxes.length === 0) return false;
    return _raycaster.intersectObjects(hitboxes, false).length > 0;
  }

  private pushDamageIndicator(
    attackerX: number,
    attackerZ: number,
    isHit: boolean,
    isHead: boolean,
    label: string
  ) {
    const now = performance.now();
    const dx = attackerX - this.playerX;
    const dz = attackerZ - this.playerZ;
    if (dx * dx + dz * dz < 0.04) return;
    const fwdDot = dx * Math.sin(this.playerYaw) + dz * Math.cos(this.playerYaw);
    const rightDot = dx * -Math.cos(this.playerYaw) + dz * Math.sin(this.playerYaw);
    const angleDeg = (Math.atan2(rightDot, fwdDot) * 180) / Math.PI;

    // Deduplicate nearby shooter entries within 22 degrees so the ring stays clean
    this.damageIndicators = this.damageIndicators.filter((d) => {
      if (now - d.createdAt > 1750) return false;
      const diff = Math.abs((((d.angleDeg - angleDeg) % 360) + 540) % 360 - 180);
      return diff > 22 || (d.isHit && !isHit);
    });
    this.damageIndicators.push({
      id: this.damageIndicatorSeq++,
      angleDeg,
      isHit,
      isHead,
      createdAt: now,
      label,
    });
    if (this.damageIndicators.length > 5) {
      this.damageIndicators.splice(0, this.damageIndicators.length - 5);
    }
  }

  private pushHud(force = false) {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 65) return;
    this.lastHudPush = now;
    this.damageIndicators = this.damageIndicators.filter((d) => now - d.createdAt <= 1750);

    const aliveBots = this.bots.filter((b) => b.alive).length;
    const aliveRemoteEnemies = Array.from(this.remotePlayers.values()).filter(
      (p) => p.alive && (this.mode === 'br' || p.team !== this.csMyTeam)
    ).length;

    const slot = this.slots[this.activeSlot];
    const def = slot ? WEAPONS[slot.weaponId] : WEAPONS.scar;

    const reloadDur = def.reloadMs * (this.hasPassive('p_reload') ? 0.72 : 1);
    const reloadProgress =
      this.isReloading && slot
        ? Math.min(1, (now - this.reloadStartedAt) / reloadDur)
        : 0;
    const healDur = this.hasPassive('p_medic') ? 1260 : 1800;
    const healProgress = this.isHealing ? Math.min(1, (now - this.healStartedAt) / healDur) : 0;

    const timeLeft =
      this.zonePhaseElapsed < this.zoneWaitSec
        ? Math.ceil(this.zoneWaitSec - this.zonePhaseElapsed)
        : Math.ceil(Math.max(0, this.zoneWaitSec + this.zoneShrinkSec - this.zonePhaseElapsed));

    const nearestLoot = this.findNearestLoot();
    const blips: MinimapBlip[] = [];
    for (const p of this.gunfirePings) {
      blips.push({ x: p.x, z: p.z, type: p.type === 'enemy_human' ? 'enemy_human' : 'gunfire' });
    }
    const radarOn =
      this.isSkillActive(now) &&
      (this.tactical.active === 'radar_hawk' || this.tactical.active === 'homero_drone');
    if (radarOn) {
      for (const bot of this.bots) {
        if (!bot.alive) continue;
        if ((this.mode === 'cs' || this.mode === 'lw') && bot.team === this.csMyTeam) continue;
        if (Math.hypot(bot.x - this.playerX, bot.z - this.playerZ) <= 85) {
          blips.push({ x: bot.x, z: bot.z, type: 'enemy_human' });
        }
      }
      for (const rp of this.remotePlayers.values()) {
        if (!rp.alive) continue;
        if ((this.mode === 'cs' || this.mode === 'lw') && rp.team === this.csMyTeam) continue;
        if (Math.hypot(rp.x - this.playerX, rp.z - this.playerZ) <= 85) {
          blips.push({ x: rp.x, z: rp.z, type: 'enemy_human' });
        }
      }
    }
    if (this.mode === 'br') {
      for (const d of this.lootDrops) {
        if (!d.collected && d.kind.type === 'weapon' && d.kind.weaponId === 'awm') {
          blips.push({ x: d.x, z: d.z, type: 'drop' });
        }
      }
    } else {
      for (const bot of this.bots) {
        if (bot.alive && bot.team === this.csMyTeam) {
          blips.push({ x: bot.x, z: bot.z, type: 'ally' });
        }
      }
      for (const rp of this.remotePlayers.values()) {
        if (rp.alive && rp.team === this.csMyTeam) {
          blips.push({ x: rp.x, z: rp.z, type: 'ally' });
        }
      }
    }

    const csBlueAlive =
      this.bots.filter((b) => b.alive && b.team === 'blue').length +
      (this.csMyTeam === 'blue' && this.csPlayerAliveThisRound ? 1 : 0) +
      Array.from(this.remotePlayers.values()).filter((p) => p.alive && p.team === 'blue').length;
    const csRedAlive =
      this.bots.filter((b) => b.alive && b.team === 'red').length +
      (this.csMyTeam === 'red' && this.csPlayerAliveThisRound ? 1 : 0) +
      Array.from(this.remotePlayers.values()).filter((p) => p.alive && p.team === 'red').length;

    const isTargetLocked = this.checkTargetLock();

    this.callbacks.onHudUpdate({
      mode: this.mode,
      fps: this.currentFps,
      hp: this.hp,
      maxHp: this.maxHp,
      armor: this.armor,
      maxArmor: this.maxArmor,
      aliveCount:
        this.mode === 'cs'
          ? csBlueAlive + csRedAlive
          : this.mode === 'lw'
          ? (this.lwPlayerAliveThisRound ? 1 : 0) + aliveBots + aliveRemoteEnemies
          : aliveBots + aliveRemoteEnemies + (this.matchStatus === 'eliminated' ? 0 : 1),
      totalSurvivors:
        this.mode === 'cs'
          ? 8
          : this.mode === 'lw'
          ? 2
          : BOT_NAMES.length + 1 + this.remotePlayers.size,
      kills: this.kills,
      headshots: this.headshots,
      damageDealt: this.damageDealt,
      medkits: this.medkits,
      glooWalls: this.glooWalls,
      activeSlot: this.activeSlot,
      slots: [
        this.slots[0] ? { ...this.slots[0] } : null,
        this.slots[1] ? { ...this.slots[1] } : null,
      ],
      isReloading: this.isReloading,
      reloadProgress,
      isHealing: this.isHealing,
      healProgress,
      isAds: this.isAds,
      isCrouching: this.isCrouching,
      isTargetLocked,
      autoSprintOn: this.autoSprintEnabled,
      crosshairSpread: (this.isAds ? def.adsSpread : def.baseSpread) + this.recoilOffset,
      hitmarkerTime: this.hitmarkerTime,
      hitmarkerHeadshot: this.hitmarkerHeadshot,
      zonePhase: this.zonePhase,
      zoneTimerSec:
        this.mode === 'cs'
          ? Math.max(0, Math.ceil(this.csPhaseTimer))
          : this.mode === 'lw'
          ? Math.max(0, Math.ceil(this.lwPhaseTimer))
          : timeLeft,
      isOutsideZone:
        Math.hypot(this.playerX - this.zoneCenter.x, this.playerZ - this.zoneCenter.y) >
        this.zoneRadius,
      zoneCenter: { x: this.zoneCenter.x, z: this.zoneCenter.y },
      zoneRadius: this.zoneRadius,
      nextZoneCenter: { x: this.nextZoneCenter.x, z: this.nextZoneCenter.y },
      nextZoneRadius: this.nextZoneRadius,
      playerPos: { x: this.playerX, z: this.playerZ, yaw: this.playerYaw },
      nearbyLootLabel: nearestLoot ? nearestLoot.label : null,
      killFeed: [...this.killFeed],
      minimapBlips: blips,
      pointerLocked: this.pointerLocked,
      matchStatus: this.matchStatus,
      placement: this.placement,
      eliminatedBy: this.eliminatedBy,
      survivalTimeSec: Math.floor((now - this.matchStartTime) / 1000),
      locationName: getLocationName(this.playerX, this.playerZ, this.mode),
      mpConnected: this.mpConnected,
      onlineCount: this.onlineCount,
      humanCountInRoom: Math.max(1, this.remotePlayers.size + 1),
      csRound: this.csRound,
      csBlueScore: this.csBlueScore,
      csRedScore: this.csRedScore,
      csBlueAlive,
      csRedAlive,
      csPhase: this.csPhase,
      csCash: this.csCash,
      csTimerSec: Math.max(0, Math.ceil(this.mode === 'lw' ? this.lwPhaseTimer : this.csPhaseTimer)),
      csMyTeam: this.csMyTeam,
      csLastRoundWinner: this.csLastRoundWinner,
      lwRound: this.lwRound,
      lwMyScore: this.lwMyScore,
      lwEnemyScore: this.lwEnemyScore,
      lwPhase: this.lwPhase,
      lwTimerSec: Math.max(0, Math.ceil(this.lwPhaseTimer)),
      lwPicker: this.lwPicker,
      lwSelectedGuns: [...this.lwSelectedGuns] as [WeaponId, WeaponId],
      lwLastRoundWinner: this.lwLastRoundWinner,
      isAdminInfinite: Boolean(this.identity.isAdmin),
      playerElevation: Math.max(0, Math.round(this.playerY - groundHeightAt(this.playerX, this.playerZ, this.mode))),
      brCoins: this.brCoins,
      brShopOpen: this.brShopOpen,
      roomCode: this.activeRoomCode,
      noBots: Boolean(this.identity.noBots),
      killStreak: this.killStreak,
      lastKillBanner: this.lastKillBanner,
      activeSkillId: this.tactical.active,
      activeSkillName: ACTIVE_CHARACTERS[this.tactical.active].skillShort,
      activeSkillActive: this.isSkillActive(now),
      activeSkillRemainSec: Math.max(0, Math.ceil((this.skillActiveUntil - now) / 1000)),
      activeSkillCdSec: Math.max(0, Math.ceil((this.skillCooldownUntil - now) / 1000)),
      activeSkillCdMaxSec: ACTIVE_CHARACTERS[this.tactical.active].cooldownSec,
      activeSkillStealth: this.isStealthed,
      equippedPassives: [...this.tactical.passives] as [
        PassiveCharacterId,
        PassiveCharacterId,
        PassiveCharacterId,
      ],
      damageIndicators: this.damageIndicators.map((d) => ({ ...d })),
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();

      if (!this.isSoftwareGl && this.settings.graphics.targetFps === 60) {
        if (now - this.lastRenderTime < 15.5) {
          this.frameId = requestAnimationFrame(tick);
          return;
        }
      }
      this.lastRenderTime = now;

      this.fpsCounterFrames++;
      const fpsElapsed = now - this.fpsCounterWindowStart;
      if (fpsElapsed >= 500) {
        this.currentFps = Math.round((this.fpsCounterFrames * 1000) / fpsElapsed);
        this.fpsCounterFrames = 0;
        this.fpsCounterWindowStart = now;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      if (!this.paused) {
        this.updatePlayer(dt, now);
        this.updateRemotePlayers(dt, now);
        this.updateBots(dt, now);
        this.updateSafeZone(dt, now);
        this.updateEffects(dt, now);
        if (this.env.cloudsGroup) {
          this.env.cloudsGroup.rotation.y += dt * 0.004;
        }
        const oceanShaderMat = this.env.oceanMesh?.material as THREE.ShaderMaterial | undefined;
        if (oceanShaderMat && oceanShaderMat.uniforms?.uTime) {
          oceanShaderMat.uniforms.uTime.value = now * 0.001;
        }
        this.pushHud(false);
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.detachEvents();
    this.mp?.close();

    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }

    this.playerRig.dispose();
    this.clearBots();
    for (const rp of this.remotePlayers.values()) {
      this.scene.remove(rp.rig.root);
      rp.nameplate.material.map?.dispose();
      rp.nameplate.material.dispose();
      rp.rig.dispose();
    }
    this.remotePlayers.clear();
    this.env.dispose();
    this.tracerGeo.dispose();
    this.tracerMats.forEach((m) => m.dispose());
    this.tracerMatBot.dispose();
    this.sparkGeo.dispose();
    this.sparkMatHit.dispose();
    this.sparkMatEnv.dispose();
    this.sparkMats.forEach((m) => m.dispose());
    this.sparkMats.clear();
    for (const fx of this.finisherEffects) {
      this.scene.remove(fx.ring);
      this.scene.remove(fx.beam);
      (fx.ring.material as THREE.Material).dispose();
      (fx.beam.material as THREE.Material).dispose();
    }
    this.finisherEffects = [];
    this.finisherRingGeo.dispose();
    this.finisherBeamGeo.dispose();
    this.dustGeo.dispose();
    this.dustMat.dispose();
    if (this.skillAuraRing) {
      this.scene.remove(this.skillAuraRing);
      this.skillAuraRing.geometry.dispose();
      (this.skillAuraRing.material as THREE.Material).dispose();
      this.skillAuraRing = null;
    }
    for (const arc of this.adminLightningArcs) {
      this.scene.remove(arc.line);
      arc.line.geometry.dispose();
    }
    this.lightningMats.forEach((m) => m.dispose());
    this.lightningMats.clear();
    this.adminLightningArcs = [];
    this.adminAuraGroup = null;
    this.adminAuraRing = null;
    this.adminAuraShards = [];
    this.sound.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
