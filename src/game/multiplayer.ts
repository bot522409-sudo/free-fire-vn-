import type {
  CharacterSkinId,
  GameMode,
  GlooSkinId,
  TeamSide,
  WeaponId,
  WeaponSkinId,
} from './types';

export interface RemotePeerSnapshot {
  peerId: string;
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

export interface PresenceSnapshot {
  onlineCount: number;
  brHumans: number;
  csHumans: number;
  lwHumans: number;
}

export interface MultiplayerCallbacks {
  onPresence: (p: PresenceSnapshot) => void;
  onRoomInit: (data: {
    peerId: string;
    mode: GameMode;
    roomCode: string;
    team: TeamSide;
    peers: RemotePeerSnapshot[];
    presence: PresenceSnapshot;
  }) => void;
  onPlayerJoined: (player: RemotePeerSnapshot) => void;
  onPlayerLeft: (peerId: string) => void;
  onPlayerState: (player: RemotePeerSnapshot) => void;
  onShoot: (data: {
    peerId: string;
    sx: number;
    sy: number;
    sz: number;
    ex: number;
    ey: number;
    ez: number;
    weaponId: WeaponId;
    tracerColor: number;
  }) => void;
  onGloo: (data: {
    peerId: string;
    x: number;
    z: number;
    yaw: number;
    skinId: GlooSkinId;
  }) => void;
  onDamagedByPlayer: (data: {
    attackerPeerId: string;
    attackerName: string;
    damage: number;
    weaponName: string;
    headshot: boolean;
  }) => void;
  onKillFeed: (data: {
    killer: string;
    victim: string;
    killerPeerId: string;
    victimPeerId: string;
    weaponName: string;
    headshot: boolean;
  }) => void;
  onAdminWipe?: (data: { killerPeerId: string; killerName: string }) => void;
  onConnectionChange: (connected: boolean) => void;
}

export interface JoinConfig {
  mode: GameMode;
  roomCode?: string;
  name: string;
  userId?: string;
  token?: string;
  characterSkin: CharacterSkinId;
  weaponId: WeaponId;
  weaponSkin: WeaponSkinId;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: MultiplayerCallbacks;
  private joinConfig: JoinConfig;
  private closed = false;
  private reconnectTimer: number | null = null;
  private lastStateSentAt = 0;
  public connected = false;
  public peerId: string | null = null;

  constructor(joinConfig: JoinConfig, callbacks: MultiplayerCallbacks) {
    this.joinConfig = joinConfig;
    this.callbacks = callbacks;
    this.connect();
  }

  private connect() {
    if (this.closed) return;
    try {
      const wsProto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const url = `${wsProto}://${window.location.host}/ws`;
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.addEventListener('open', () => {
        if (this.closed) {
          socket.close();
          return;
        }
        this.connected = true;
        this.callbacks.onConnectionChange(true);
        this.send({ type: 'join', ...this.joinConfig });
      });

      socket.addEventListener('message', (evt) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(evt.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        const type = typeof msg.type === 'string' ? msg.type : '';
        if (type === 'presence') {
          this.callbacks.onPresence({
            onlineCount: Number(msg.onlineCount ?? 0),
            brHumans: Number(msg.brHumans ?? 0),
            csHumans: Number(msg.csHumans ?? 0),
            lwHumans: Number(msg.lwHumans ?? 0),
          });
        } else if (type === 'room_init') {
          this.peerId = String(msg.peerId ?? '');
          const roomMode: GameMode = msg.mode === 'cs' ? 'cs' : msg.mode === 'lw' ? 'lw' : 'br';
          this.callbacks.onRoomInit({
            peerId: this.peerId,
            mode: roomMode,
            roomCode: typeof msg.roomCode === 'string' ? msg.roomCode : '',
            team: msg.team === 'red' ? 'red' : 'blue',
            peers: Array.isArray(msg.peers) ? (msg.peers as RemotePeerSnapshot[]) : [],
            presence: {
              onlineCount: Number(msg.onlineCount ?? 1),
              brHumans: Number(msg.brHumans ?? 0),
              csHumans: Number(msg.csHumans ?? 0),
              lwHumans: Number(msg.lwHumans ?? 0),
            },
          });
        } else if (type === 'player_joined' && msg.player) {
          this.callbacks.onPlayerJoined(msg.player as RemotePeerSnapshot);
        } else if (type === 'player_left' && typeof msg.peerId === 'string') {
          this.callbacks.onPlayerLeft(msg.peerId);
        } else if (type === 'player_state' && msg.player) {
          this.callbacks.onPlayerState(msg.player as RemotePeerSnapshot);
        } else if (type === 'shoot') {
          this.callbacks.onShoot({
            peerId: String(msg.peerId ?? ''),
            sx: Number(msg.sx ?? 0),
            sy: Number(msg.sy ?? 0),
            sz: Number(msg.sz ?? 0),
            ex: Number(msg.ex ?? 0),
            ey: Number(msg.ey ?? 0),
            ez: Number(msg.ez ?? 0),
            weaponId: (msg.weaponId as WeaponId) || 'scar',
            tracerColor: Number(msg.tracerColor ?? 0xfef08a),
          });
        } else if (type === 'gloo') {
          this.callbacks.onGloo({
            peerId: String(msg.peerId ?? ''),
            x: Number(msg.x ?? 0),
            z: Number(msg.z ?? 0),
            yaw: Number(msg.yaw ?? 0),
            skinId: (msg.skinId as GlooSkinId) || 'ice_blue',
          });
        } else if (type === 'damaged_by_player') {
          this.callbacks.onDamagedByPlayer({
            attackerPeerId: String(msg.attackerPeerId ?? ''),
            attackerName: String(msg.attackerName ?? 'Người chơi'),
            damage: Number(msg.damage ?? 0),
            weaponName: String(msg.weaponName ?? 'SCAR-L'),
            headshot: Boolean(msg.headshot),
          });
        } else if (type === 'kill_feed') {
          this.callbacks.onKillFeed({
            killer: String(msg.killer ?? ''),
            victim: String(msg.victim ?? ''),
            killerPeerId: String(msg.killerPeerId ?? ''),
            victimPeerId: String(msg.victimPeerId ?? ''),
            weaponName: String(msg.weaponName ?? ''),
            headshot: Boolean(msg.headshot),
          });
        } else if (type === 'admin_wipe') {
          this.callbacks.onAdminWipe?.({
            killerPeerId: String(msg.killerPeerId ?? ''),
            killerName: String(msg.killerName ?? 'Admin'),
          });
        }
      });

      socket.addEventListener('close', () => {
        this.connected = false;
        this.callbacks.onConnectionChange(false);
        this.ws = null;
        if (!this.closed) {
          this.reconnectTimer = window.setTimeout(() => this.connect(), 2500);
        }
      });

      socket.addEventListener('error', () => {
        // handled on close
      });
    } catch {
      if (!this.closed) {
        this.reconnectTimer = window.setTimeout(() => this.connect(), 3000);
      }
    }
  }

  private send(payload: unknown) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public sendState(state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    hp: number;
    alive: boolean;
    weaponId: WeaponId;
    weaponSkin: WeaponSkinId;
    characterSkin: CharacterSkinId;
    isCrouching: boolean;
    isAds: boolean;
    moving: boolean;
  }) {
    const now = performance.now();
    if (now - this.lastStateSentAt < 65) return;
    this.lastStateSentAt = now;
    this.send({ type: 'state', ...state });
  }

  public sendShoot(data: {
    sx: number;
    sy: number;
    sz: number;
    ex: number;
    ey: number;
    ez: number;
    tracerColor: number;
  }) {
    this.send({ type: 'shoot', ...data });
  }

  public sendGloo(data: { x: number; z: number; yaw: number; skinId: GlooSkinId }) {
    this.send({ type: 'gloo', ...data });
  }

  public sendHit(data: {
    targetPeerId: string;
    damage: number;
    weaponName: string;
    headshot: boolean;
  }) {
    this.send({ type: 'hit', ...data });
  }

  public sendEliminate(data: {
    killerPeerId: string;
    killerName: string;
    weaponName: string;
    headshot: boolean;
  }) {
    this.send({ type: 'eliminate', ...data });
  }

  public sendWipeRoom() {
    this.send({ type: 'wipe_room' });
  }

  public close() {
    this.closed = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.connected = false;
  }
}
