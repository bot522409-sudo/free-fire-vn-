import * as THREE from 'three';
import { CHARACTER_SKINS, GLOO_SKINS, WEAPON_SKINS } from './skins.ts';
import {
  createArmorBumpTexture,
  createAsphaltRoadTexture,
  createCargoShortsTexture,
  createConcreteTexture,
  createContactShadowTexture,
  createContainerTexture,
  createGlooHexTexture,
  createHairStrandTexture,
  createHumanFaceTexture,
  createHumanSkinTexture,
  createPinstripeShirtTexture,
  createRoofMetalTexture,
  createStuccoWallTexture,
  createTacticalWeaveTexture,
  createTerrainDetailTexture,
  createWeaponFinishTexture,
  createWoodPlankTexture,
} from './textures.ts';
import type { CharacterSkinId, GameMode, GlooSkinId, TeamSide, WeaponId, WeaponSkinId } from './types.ts';

// Massively expanded Battle Royale island (420m radius — 2.25x larger area!)
export const ISLAND_PLAY_RADIUS = 420;
export const CS_ARENA_HALF_W = 38;
export const CS_ARENA_HALF_L = 50;
export const LW_ARENA_HALF_W = 22;
export const LW_ARENA_HALF_L = 28;

export interface WalkableSurface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  axis: 'flat' | 'x' | 'z';
  yStart: number;
  yEnd: number;
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  mesh?: THREE.Object3D;
  isGloo?: boolean;
  id?: string;
}

export interface ZoneLandmark {
  name: string;
  x: number;
  z: number;
  radius: number;
}

export const LANDMARKS: ZoneLandmark[] = [
  { name: 'Tháp Đồng Hồ', x: 0, z: 0, radius: 38 },
  { name: 'Xưởng Cơ Khí', x: -115, z: -72, radius: 34 },
  { name: 'Trạm Ra-đa', x: 122, z: -92, radius: 32 },
  { name: 'Đỉnh Quân Sự', x: 108, z: 108, radius: 34 },
  { name: 'Làng Thông', x: -112, z: 106, radius: 32 },
  { name: 'Cảng Biển', x: -206, z: 18, radius: 34 },
  { name: 'Khu Dân Cư', x: 204, z: 14, radius: 34 },
  { name: 'Thung Lũng Cũ', x: -14, z: 206, radius: 34 },
  { name: 'Pháo Đài Bắc', x: 16, z: -208, radius: 34 },
  { name: 'Căn Cứ Đảo', x: 176, z: 176, radius: 32 },
  { name: 'Trạm Dầu Tây', x: -186, z: -158, radius: 32 },
  { name: 'Biệt Thự Đông', x: 184, z: -172, radius: 32 },
  // 8 new outer-island landmarks for the massive 420m map
  { name: 'Sân Bay Cổ', x: -295, z: -95, radius: 42 },
  { name: 'Rừng Nhiệt Đới', x: 292, z: 112, radius: 38 },
  { name: 'Nhà Máy Điện', x: -286, z: 142, radius: 38 },
  { name: 'Khu Đô Thị Mới', x: 288, z: -124, radius: 38 },
  { name: 'Trạm Thiên Văn', x: -16, z: -318, radius: 38 },
  { name: 'Thành Cổ Đá', x: 18, z: 316, radius: 38 },
  { name: 'Cầu Cảng Nam', x: -178, z: 296, radius: 36 },
  { name: 'Vịnh San Hô', x: 182, z: 294, radius: 36 },
];

export function getLocationName(x: number, z: number, mode: GameMode = 'br'): string {
  if (mode === 'lw') {
    if (z > 10) return 'Sân Đấu Xanh (1v1)';
    if (z < -10) return 'Sân Đấu Đỏ (1v1)';
    return 'Lồng Thép Lang Chiến';
  }
  if (mode === 'cs') {
    if (z > 24) return 'Căn Cứ Đội Xanh';
    if (z < -24) return 'Căn Cứ Đội Đỏ';
    if (Math.abs(x) < 12) return 'Chòi Trung Tâm';
    return x < 0 ? 'Hẻm Container A' : 'Hẻm Container B';
  }
  for (const lm of LANDMARKS) {
    const dx = x - lm.x;
    const dz = z - lm.z;
    if (dx * dx + dz * dz <= lm.radius * lm.radius) {
      return lm.name;
    }
  }
  const dist = Math.hypot(x, z);
  if (dist > 362) return 'Bờ Biển Đảo';
  return 'Đồi Chiến Thuật';
}

export function groundHeightAt(x: number, z: number, mode: GameMode = 'br'): number {
  if (mode === 'cs' || mode === 'lw') return 0;

  const dist = Math.hypot(x, z);
  let h =
    Math.sin(x * 0.015) * Math.cos(z * 0.015) * 4.2 +
    Math.sin(x * 0.041 + 1.1) * Math.sin(z * 0.039 - 0.5) * 1.45 +
    Math.cos((x + z) * 0.01) * 2.4 +
    Math.sin(x * 0.095) * Math.cos(z * 0.088) * 0.32;

  h += Math.max(0, 1 - dist / 355) * 5.2;

  for (const lm of LANDMARKS) {
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (d < 30) {
      const blend = THREE.MathUtils.smoothstep(d, 16, 30);
      const targetH =
        lm.name === 'Tháp Đồng Hồ'
          ? 5.2
          : lm.name === 'Đỉnh Quân Sự' || lm.name === 'Trạm Thiên Văn'
            ? 7.0
            : lm.name === 'Cầu Cảng Nam' || lm.name === 'Vịnh San Hô'
              ? 2.4
              : 3.1;
      h = THREE.MathUtils.lerp(targetH, h, blend);
    }
  }

  if (dist > 362) {
    const coastT = THREE.MathUtils.clamp((dist - 362) / 76, 0, 1);
    const smoothCoast = coastT * coastT * (3 - 2 * coastT);
    h = THREE.MathUtils.lerp(h, -4.6, smoothCoast);
  }

  return h;
}

export function getWalkableHeightAt(
  x: number,
  z: number,
  currentY: number,
  mode: GameMode,
  surfaces?: WalkableSurface[]
): number {
  let bestY = groundHeightAt(x, z, mode);
  if (!surfaces || surfaces.length === 0) return bestY;

  for (let i = 0; i < surfaces.length; i++) {
    const s = surfaces[i];
    if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
    let sy = s.yStart;
    if (s.axis === 'x') {
      const span = Math.max(0.001, s.maxX - s.minX);
      const t = THREE.MathUtils.clamp((x - s.minX) / span, 0, 1);
      sy = THREE.MathUtils.lerp(s.yStart, s.yEnd, t);
    } else if (s.axis === 'z') {
      const span = Math.max(0.001, s.maxZ - s.minZ);
      const t = THREE.MathUtils.clamp((z - s.minZ) / span, 0, 1);
      sy = THREE.MathUtils.lerp(s.yStart, s.yEnd, t);
    }
    // Allow stepping smoothly up ramps/stairs or standing on platforms within reach
    if (sy <= currentY + 1.45 && sy > bestY) {
      bestY = sy;
    }
  }
  return bestY;
}

let sharedWeaponFinishTex: THREE.CanvasTexture | null = null;
let sharedTacticalWeaveTex: THREE.CanvasTexture | null = null;
let sharedArmorBumpTex: THREE.CanvasTexture | null = null;

function getWeaponFinishTex() {
  if (!sharedWeaponFinishTex) {
    sharedWeaponFinishTex = createWeaponFinishTexture();
  }
  return sharedWeaponFinishTex;
}

function getTacticalWeaveTex() {
  if (!sharedTacticalWeaveTex) {
    sharedTacticalWeaveTex = createTacticalWeaveTexture();
  }
  return sharedTacticalWeaveTex;
}

function getArmorBumpTex() {
  if (!sharedArmorBumpTex) {
    sharedArmorBumpTex = createArmorBumpTexture();
  }
  return sharedArmorBumpTex;
}

let sharedHumanSkinTex: THREE.CanvasTexture | null = null;
let sharedHumanFaceTex: THREE.CanvasTexture | null = null;
let sharedPinstripeTex: THREE.CanvasTexture | null = null;
let sharedCargoTex: THREE.CanvasTexture | null = null;
let sharedHairTex: THREE.CanvasTexture | null = null;

function getHumanSkinTex() {
  if (!sharedHumanSkinTex) sharedHumanSkinTex = createHumanSkinTexture();
  return sharedHumanSkinTex;
}
function getHumanFaceTex() {
  if (!sharedHumanFaceTex) sharedHumanFaceTex = createHumanFaceTexture();
  return sharedHumanFaceTex;
}
function getPinstripeTex() {
  if (!sharedPinstripeTex) sharedPinstripeTex = createPinstripeShirtTexture();
  return sharedPinstripeTex;
}
function getCargoTex() {
  if (!sharedCargoTex) sharedCargoTex = createCargoShortsTexture();
  return sharedCargoTex;
}
function getHairTex() {
  if (!sharedHairTex) sharedHairTex = createHairStrandTexture();
  return sharedHairTex;
}

export function createNameplateSprite(label: string, colorHex: string, subLabel?: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgba(9, 9, 11, 0.78)';
  ctx.beginPath();
  ctx.roundRect(12, 8, 232, 48, 12);
  ctx.fill();
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label.slice(0, 16), 128, subLabel ? 26 : 33);

  if (subLabel) {
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = colorHex;
    ctx.fillText(subLabel, 128, 46);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.1, 0.52, 1);
  sprite.renderOrder = 20;
  return sprite;
}

export function createWeaponModel(
  weaponId: WeaponId,
  skinId: WeaponSkinId = 'default',
  isHero = true
): THREE.Group {
  const group = new THREE.Group();
  const skin = WEAPON_SKINS[skinId] ?? WEAPON_SKINS.default;
  const isDefault = skinId === 'default';
  const finishTex = getWeaponFinishTex();
  const bumpTex = getArmorBumpTex();

  const gunMetal = new THREE.MeshStandardMaterial({
    color: 0x191d24,
    roughness: 0.2,
    metalness: 0.94,
  });
  const darkPolymer = new THREE.MeshStandardMaterial({
    color: 0x12141a,
    roughness: 0.56,
    metalness: 0.28,
  });

  const defaultBodyHex: Record<WeaponId, number> = {
    scar: 0xb48a4e,
    ak47: 0x2b2d32,
    m4a1: 0x333842,
    groza: 0x272a30,
    mp40: 0x343840,
    ump: 0x2b303a,
    vector: 0x303038,
    awm: 0x3b5239,
    m1887: 0x2e3138,
    m1014: 0x2d3036,
  };

  const bodyColor = isDefault ? defaultBodyHex[weaponId] : skin.bodyColor;
  const skinBodyMat = isHero
    ? new THREE.MeshPhysicalMaterial({
        map: finishTex,
        bumpMap: bumpTex,
        bumpScale: 0.018,
        color: bodyColor,
        roughness: Math.max(0.14, skin.roughness * 0.85),
        metalness: Math.min(0.95, skin.metalness + 0.08),
        clearcoat: isDefault ? 0.32 : 1.0,
        clearcoatRoughness: 0.08,
        emissive: isDefault ? 0x000000 : skin.emissiveColor,
        emissiveIntensity: isDefault ? 0 : 0.14,
      })
    : new THREE.MeshStandardMaterial({
        map: finishTex,
        color: bodyColor,
        roughness: skin.roughness,
        metalness: skin.metalness,
      });

  const skinAccentMat = new THREE.MeshStandardMaterial({
    color: skin.accentColor,
    emissive: skin.emissiveColor,
    emissiveIntensity: isDefault ? 0 : Math.min(1.5, skin.emissiveIntensity * 1.15),
    roughness: 0.14,
    metalness: 0.94,
  });
  const energyStripMat = new THREE.MeshBasicMaterial({
    color: skin.tracerColor,
    transparent: true,
    opacity: isDefault ? 0 : 0.95,
  });

  if (weaponId === 'scar') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.115, 0.48), skinBodyMat);
    receiver.position.set(0, 0.04, 0);
    group.add(receiver);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.024, 0.44), skinAccentMat);
    rail.position.set(0, 0.104, 0.05);
    group.add(rail);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.39, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.052, 0.39);
    group.add(barrel);

    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.019, 0.065, 8), skinAccentMat);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.052, 0.59);
    group.add(muzzle);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.095, 0.25), skinBodyMat);
    stock.position.set(0, 0.02, -0.33);
    group.add(stock);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.19, 0.07), isDefault ? darkPolymer : skinAccentMat);
    mag.position.set(0, -0.09, 0.06);
    mag.rotation.x = 0.22;
    group.add(mag);

    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.048, 0.095), gunMetal);
    sight.position.set(0, 0.13, 0.02);
    group.add(sight);
  } else if (weaponId === 'ak47') {
    const woodOrSkin = isDefault
      ? new THREE.MeshStandardMaterial({ color: 0x7c3f1d, roughness: 0.52, metalness: 0.12 })
      : skinAccentMat;

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.105, 0.43), skinBodyMat);
    receiver.position.set(0, 0.04, -0.02);
    group.add(receiver);

    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.078, 0.25), woodOrSkin);
    handguard.position.set(0, 0.04, 0.27);
    group.add(handguard);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.38, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, 0.49);
    group.add(barrel);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.098, 0.29), woodOrSkin);
    stock.position.set(0, 0.01, -0.35);
    stock.rotation.x = 0.1;
    group.add(stock);

    const magTop = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 0.07), skinAccentMat);
    magTop.position.set(0, -0.06, 0.08);
    magTop.rotation.x = 0.25;
    group.add(magTop);

    const magTip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.065), skinBodyMat);
    magTip.position.set(0, -0.15, 0.12);
    magTip.rotation.x = 0.52;
    group.add(magTip);
  } else if (weaponId === 'm4a1') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.102, 0.39), skinBodyMat);
    receiver.position.set(0, 0.04, -0.02);
    group.add(receiver);

    const quadRail = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.29, 8), skinAccentMat);
    quadRail.rotation.x = Math.PI / 2;
    quadRail.position.set(0, 0.05, 0.28);
    group.add(quadRail);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.33, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, 0.49);
    group.add(barrel);

    const holoSight = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.055, 0.085), skinAccentMat);
    holoSight.position.set(0, 0.12, 0.01);
    group.add(holoSight);

    const stockTube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 8), gunMetal);
    stockTube.rotation.x = Math.PI / 2;
    stockTube.position.set(0, 0.04, -0.31);
    group.add(stockTube);

    const stockPad = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.115, 0.095), skinBodyMat);
    stockPad.position.set(0, 0.025, -0.43);
    group.add(stockPad);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.18, 0.068), darkPolymer);
    mag.position.set(0, -0.08, 0.07);
    mag.rotation.x = 0.18;
    group.add(mag);
  } else if (weaponId === 'groza') {
    const bullpupBody = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.122, 0.47), skinBodyMat);
    bullpupBody.position.set(0, 0.045, -0.05);
    group.add(bullpupBody);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.05, 0.25), skinAccentMat);
    handle.position.set(0, 0.132, 0.02);
    group.add(handle);

    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.3, 12), gunMetal);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.05, 0.32);
    group.add(suppressor);

    const ringGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.034, 12), skinAccentMat);
    ringGlow.rotation.x = Math.PI / 2;
    ringGlow.position.set(0, 0.05, 0.24);
    group.add(ringGlow);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.18, 0.068), skinAccentMat);
    mag.position.set(0, -0.08, -0.18);
    mag.rotation.x = 0.2;
    group.add(mag);

    const foregrip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.11, 8), darkPolymer);
    foregrip.position.set(0, -0.045, 0.16);
    group.add(foregrip);
  } else if (weaponId === 'mp40') {
    const receiver = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.43, 12), skinBodyMat);
    receiver.rotation.x = Math.PI / 2;
    receiver.position.set(0, 0.04, 0.02);
    group.add(receiver);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.014, 0.25, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, 0.34);
    group.add(barrel);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.22, 0.05), darkPolymer);
    mag.position.set(0, -0.09, 0.12);
    group.add(mag);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.055), darkPolymer);
    grip.position.set(0, -0.05, -0.1);
    grip.rotation.x = -0.25;
    group.add(grip);

    const accent = new THREE.Mesh(
      new THREE.BoxGeometry(0.058, 0.044, 0.2),
      isDefault
        ? new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.35, metalness: 0.6 })
        : skinAccentMat
    );
    accent.position.set(0, 0.04, 0.04);
    group.add(accent);
  } else if (weaponId === 'ump') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.108, 0.43), skinBodyMat);
    receiver.position.set(0, 0.045, 0.02);
    group.add(receiver);

    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.23, 12), gunMetal);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.05, 0.33);
    group.add(suppressor);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.024, 0.32), skinAccentMat);
    strip.position.set(0, 0.075, 0.05);
    group.add(strip);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.21, 0.058), skinAccentMat);
    mag.position.set(0, -0.08, 0.12);
    mag.rotation.x = 0.12;
    group.add(mag);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.075, 0.22), darkPolymer);
    stock.position.set(0, 0.03, -0.28);
    group.add(stock);
  } else if (weaponId === 'vector') {
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.088, 0.39), skinBodyMat);
    upper.position.set(0, 0.055, 0.02);
    group.add(upper);

    const angledHousing = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.145, 0.145), skinAccentMat);
    angledHousing.position.set(0, -0.02, 0.11);
    angledHousing.rotation.x = 0.35;
    group.add(angledHousing);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.21, 0.048), darkPolymer);
    mag.position.set(0, -0.12, 0.13);
    mag.rotation.x = 0.28;
    group.add(mag);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.055, 0.28);
    group.add(barrel);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.075, 0.22), darkPolymer);
    stock.position.set(0, 0.04, -0.24);
    group.add(stock);
  } else if (weaponId === 'awm') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.104, 0.58), skinBodyMat);
    body.position.set(0, 0.03, 0);
    group.add(body);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.6, 12), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, 0.55);
    group.add(barrel);

    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.046, 0.09), skinAccentMat);
    muzzle.position.set(0, 0.05, 0.85);
    group.add(muzzle);

    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.025, 0.29, 12), gunMetal);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.128, 0.06);
    group.add(scopeTube);

    const scopeLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.044, 12),
      isDefault
        ? new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.15, metalness: 0.9 })
        : skinAccentMat
    );
    scopeLens.rotation.x = Math.PI / 2;
    scopeLens.position.set(0, 0.128, 0.21);
    group.add(scopeLens);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.1, 0.25), skinBodyMat);
    stock.position.set(0, 0.01, -0.37);
    group.add(stock);
  } else if (weaponId === 'm1887') {
    const woodOrSkin = isDefault
      ? new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.6, metalness: 0.1 })
      : skinBodyMat;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.092, 0.35), woodOrSkin);
    stock.position.set(0, 0.01, -0.2);
    stock.rotation.x = 0.12;
    group.add(stock);

    const receiver = new THREE.Mesh(
      new THREE.BoxGeometry(0.078, 0.098, 0.21),
      isDefault ? gunMetal : skinAccentMat
    );
    receiver.position.set(0, 0.04, 0.04);
    group.add(receiver);

    const barrelTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.5, 10),
      isDefault ? gunMetal : skinBodyMat
    );
    barrelTop.rotation.x = Math.PI / 2;
    barrelTop.position.set(0, 0.065, 0.37);
    group.add(barrelTop);

    const barrelBot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.46, 10),
      isDefault ? gunMetal : skinAccentMat
    );
    barrelBot.rotation.x = Math.PI / 2;
    barrelBot.position.set(0, 0.028, 0.35);
    group.add(barrelBot);

    const foregrip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.052, 0.22), woodOrSkin);
    foregrip.position.set(0, 0.008, 0.26);
    group.add(foregrip);
  } else {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.108, 0.37), skinBodyMat);
    receiver.position.set(0, 0.04, -0.02);
    group.add(receiver);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.021, 0.49, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.062, 0.39);
    group.add(barrel);

    const tubeMag = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.45, 10), skinAccentMat);
    tubeMag.rotation.x = Math.PI / 2;
    tubeMag.position.set(0, 0.024, 0.36);
    group.add(tubeMag);

    const heatShield = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.022, 0.32), skinAccentMat);
    heatShield.position.set(0, 0.092, 0.28);
    group.add(heatShield);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.29), darkPolymer);
    stock.position.set(0, 0.01, -0.32);
    group.add(stock);
  }

  // Heroic glowing energy channels, optic reflex lens & Evo muzzle collar for skinned weapons
  if (!isDefault) {
    for (const sx of [-0.044, 0.044]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.016, 0.36), energyStripMat);
      strip.position.set(sx, 0.052, 0.08);
      group.add(strip);

      const lowerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.01, 0.24), skinAccentMat);
      lowerTrim.position.set(sx * 1.02, 0.016, 0.12);
      group.add(lowerTrim);
    }

    if (isHero) {
      // Glowing reflex optic glass & barrel shroud aura ring
      const opticLens = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.022, 0.01), energyStripMat);
      opticLens.position.set(0, 0.132, 0.02);
      group.add(opticLens);

      const shroudRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.027, 0.0055, 6, 14),
        energyStripMat
      );
      shroudRing.position.set(0, 0.052, weaponId === 'awm' ? 0.62 : 0.38);
      group.add(shroudRing);
    }

    if (skin.rarity === 'Thần Thoại' || skin.rarity === 'Huyền Thoại' || skin.rarity === 'Hiếm') {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.15, 4), energyStripMat);
      fin.rotation.x = -Math.PI * 0.62;
      fin.position.set(0, 0.118, -0.15);
      group.add(fin);

      if (skin.rarity === 'Thần Thoại' && isHero) {
        for (const sx of [-0.055, 0.055]) {
          const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.048, 0.18), energyStripMat);
          wingBlade.position.set(sx, 0.095, -0.06);
          wingBlade.rotation.z = sx < 0 ? 0.42 : -0.42;
          wingBlade.rotation.x = -0.18;
          group.add(wingBlade);
        }
      }
    }
  }

  // Only hero player weapon casts shadow onto ground — cuts draw cost across 32 bots
  if (isHero) {
    let mainCast = false;
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && !mainCast) {
        obj.castShadow = true;
        mainCast = true;
      }
    });
  }

  return group;
}

export interface SoldierRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightLeg: THREE.Group;
  rightKnee: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  weaponMount: THREE.Group;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  headHitbox: THREE.Mesh;
  bodyHitbox: THREE.Mesh;
  shadowPlane: THREE.Mesh;
  setWeapon: (weaponId: WeaponId, skinId?: WeaponSkinId) => void;
  setCharacterSkin: (skinId: CharacterSkinId) => void;
  setCharacterColors: (clothTint: number, armorTint: number, visorTint: number, trimTint?: number) => void;
  setCrouch: (crouching: boolean) => void;
  animateLocomotion: (params: {
    stridePhase: number;
    moveSpeedRatio: number;
    strafeRatio: number;
    aimPitch: number;
    isCrouching: boolean;
    isGrounded: boolean;
    isAds: boolean;
    recoil: number;
    timeSec: number;
    lobbyPose?: boolean;
  }) => void;
  dispose: () => void;
}

// Helper: build a smooth organic tapered limb using LatheGeometry
function makeLatheLimb(radii: Array<[number, number]>, segs = 12) {
  const pts = radii.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
  return new THREE.LatheGeometry(pts, segs);
}

// Helper: build a sculpted face cranium with narrower realistic jawline & chin
function makeSculptedHeadGeo() {
  const geo = new THREE.SphereGeometry(0.128, 22, 18);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Elongate head slightly vertically (realistic adult human ratio)
    y *= 1.15;
    // Slight front-to-back depth
    z *= 1.04;
    // Narrow lower half into refined V-jawline and subtle chin point
    if (y < 0.01) {
      const t = Math.min(1, Math.abs(y) / 0.145);
      x *= 1 - t * 0.34;
      if (x < 0) z *= 1 - t * 0.14; // keep back of skull tucked
      else z *= 1 - t * 0.06;
    }
    // Slight cheek flatness on sides
    if (Math.abs(y) < 0.06 && Math.abs(z) > 0.075) {
      z *= 0.94;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  // Rotate so canvas face center (u=0.5) points straight along +Z
  geo.rotateY(-Math.PI / 2);
  return geo;
}

// Helper: curved tapered sculpted hair lock
function makeHairLockGeo(width: number, length: number, thickness: number, bend: number) {
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.5, 0);
  shape.quadraticCurveTo(-width * 0.42, length * 0.55, 0, length);
  shape.quadraticCurveTo(width * 0.42, length * 0.55, width * 0.5, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.35,
    bevelSize: width * 0.08,
    bevelSegments: 2,
    steps: 4,
  });
  geo.translate(0, 0, -thickness * 0.5);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / Math.max(0.001, length), 0, 1);
    pos.setZ(i, pos.getZ(i) + bend * t * t);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createSoldierModel(options: {
  isPlayer: boolean;
  skinId?: CharacterSkinId;
  clothTint?: number;
  armorTint?: number;
  visorTint?: number;
  trimTint?: number;
  shadowTexture?: THREE.Texture;
}): SoldierRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const initialSkin = options.skinId ? CHARACTER_SKINS[options.skinId] : CHARACTER_SKINS.street_panda;
  const clothColor = options.clothTint ?? (options.isPlayer ? initialSkin.clothColor : 0x2d2424);
  const armorColor = options.armorTint ?? (options.isPlayer ? initialSkin.armorColor : 0x991b1b);
  const visorColor = options.visorTint ?? (options.isPlayer ? initialSkin.visorColor : 0xf97316);
  const trimColor = options.trimTint ?? (options.isPlayer ? initialSkin.trimColor : 0xef4444);

  const weaveTex = getTacticalWeaveTex();
  const bumpTex = getArmorBumpTex();
  const humanSkinTex = getHumanSkinTex();
  const humanFaceTex = getHumanFaceTex();
  const pinstripeTex = getPinstripeTex();
  const cargoTex = getCargoTex();
  const hairTex = getHairTex();

  const clothMat = new THREE.MeshPhysicalMaterial({
    map: weaveTex,
    bumpMap: bumpTex,
    bumpScale: 0.022,
    color: clothColor,
    roughness: 0.62,
    metalness: 0.14,
    sheen: 0.45,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xffffff),
  });
  const vestMat = options.isPlayer
    ? new THREE.MeshPhysicalMaterial({
        map: weaveTex,
        bumpMap: bumpTex,
        bumpScale: 0.028,
        color: armorColor,
        roughness: 0.16,
        metalness: 0.84,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
        reflectivity: 0.95,
      })
    : new THREE.MeshPhysicalMaterial({
        map: weaveTex,
        color: armorColor,
        roughness: 0.24,
        metalness: 0.72,
        clearcoat: 0.55,
        clearcoatRoughness: 0.18,
      });
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: trimColor,
    emissive: trimColor,
    emissiveIntensity: 1.35,
    roughness: 0.1,
    metalness: 0.96,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const darkMetalMat = new THREE.MeshPhysicalMaterial({
    color: 0x161922,
    roughness: 0.22,
    metalness: 0.9,
    clearcoat: 0.6,
    clearcoatRoughness: 0.16,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    map: humanSkinTex,
    color: 0xf4dfd0,
    roughness: 0.48,
    metalness: 0.02,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: humanFaceTex,
    color: 0xf7e6da,
    roughness: 0.44,
    metalness: 0.02,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: visorColor,
    emissive: visorColor,
    emissiveIntensity: 1.55,
    roughness: 0.05,
    metalness: 0.96,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const wingMat = new THREE.MeshPhysicalMaterial({
    color: trimColor,
    emissive: visorColor,
    emissiveIntensity: 1.35,
    roughness: 0.12,
    metalness: 0.72,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });

  // Dedicated realistic streetwear PBR materials (Công Tử Panda)
  const pinstripeMat = new THREE.MeshStandardMaterial({
    map: pinstripeTex,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const innerBlackTeeMat = new THREE.MeshStandardMaterial({
    color: 0x121418,
    roughness: 0.84,
    metalness: 0.04,
  });
  const cargoShortsMat = new THREE.MeshStandardMaterial({
    map: cargoTex,
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.02,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x17181c,
    roughness: 0.42,
    metalness: 0.18,
  });
  const silverChainMat = new THREE.MeshStandardMaterial({
    color: 0xe8edf4,
    roughness: 0.14,
    metalness: 0.98,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    map: hairTex,
    color: 0xf3e4c8,
    roughness: 0.58,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const hairRootMat = new THREE.MeshStandardMaterial({
    color: 0x4f3d2b,
    roughness: 0.72,
    metalness: 0.04,
  });
  const sunglassesLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b0e14,
    roughness: 0.06,
    metalness: 0.65,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.92,
  });
  const pandaWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f2,
    roughness: 0.94,
    metalness: 0.0,
  });
  const pandaBlackMat = new THREE.MeshStandardMaterial({
    color: 0x181a1f,
    roughness: 0.9,
    metalness: 0.0,
  });

  // ---- PELVIS / HIPS (sleek athletic ratio) ----
  const pelvis = new THREE.Mesh(
    makeLatheLimb(
      [
        [0.145, -0.09],
        [0.175, -0.02],
        [0.168, 0.06],
        [0.156, 0.11],
      ],
      14
    ),
    clothMat
  );
  pelvis.scale.set(1.06, 1, 0.74);
  pelvis.position.y = 0.89;
  pelvis.castShadow = true;
  bodyGroup.add(pelvis);

  // Streetwear cargo shorts waistband
  const shortsWaist = new THREE.Group();
  const swBand = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.178, 0.19, 14), cargoShortsMat);
  swBand.scale.set(1.06, 1, 0.76);
  swBand.position.y = 0.91;
  swBand.castShadow = true;
  shortsWaist.add(swBand);
  const swHem = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.042, 14), cargoShortsMat);
  swHem.scale.set(1.07, 1, 0.78);
  swHem.position.y = 0.985;
  shortsWaist.add(swHem);
  for (const bx of [-0.11, -0.03, 0.05, 0.12]) {
    const loop = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.048, 0.018), pandaBlackMat);
    loop.position.set(bx, 0.985, 0.13);
    shortsWaist.add(loop);
  }
  const flyLine = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.11, 0.012), pandaBlackMat);
  flyLine.position.set(0, 0.905, 0.136);
  shortsWaist.add(flyLine);
  bodyGroup.add(shortsWaist);

  // Armored tactical belt
  const armorBeltGroup = new THREE.Group();
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.184, 0.065, 14), darkMetalMat);
  belt.scale.set(1.08, 1, 0.78);
  belt.position.y = 0.96;
  armorBeltGroup.add(belt);
  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.038), trimMat);
  beltBuckle.position.set(0, 0.96, 0.145);
  armorBeltGroup.add(beltBuckle);
  bodyGroup.add(armorBeltGroup);

  // ---- ARTICULATED ANATOMICAL LEGS ----
  const armorLegParts: THREE.Object3D[] = [];
  const streetLegParts: THREE.Object3D[] = [];

  const makeLeg = (xOffset: number, side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(xOffset, 0.88, 0);

    // Sculpted thigh (shared core geometry)
    const thighGeo = makeLatheLimb(
      [
        [0.064, -0.41],
        [0.072, -0.34],
        [0.086, -0.22],
        [0.098, -0.09],
        [0.096, 0.0],
      ],
      14
    );
    const thighArmor = new THREE.Mesh(thighGeo, clothMat);
    thighArmor.castShadow = true;
    leg.add(thighArmor);
    armorLegParts.push(thighArmor);

    const thighPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.09, 0.11, 12), vestMat);
    thighPlate.position.set(side * 0.012, -0.2, 0);
    leg.add(thighPlate);
    armorLegParts.push(thighPlate);

    // Streetwear loose knee-length cargo shorts leg
    const shortLegGroup = new THREE.Group();
    const shortTube = new THREE.Mesh(
      makeLatheLimb(
        [
          [0.094, -0.44],
          [0.098, -0.36],
          [0.106, -0.22],
          [0.112, -0.08],
          [0.106, 0.01],
        ],
        14
      ),
      cargoShortsMat
    );
    shortTube.castShadow = true;
    shortLegGroup.add(shortTube);
    // Hem cuff ring
    const shortCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.094, 0.036, 14), cargoShortsMat);
    shortCuff.position.y = -0.43;
    shortLegGroup.add(shortCuff);
    // Dark inner shadow ring under shorts opening
    const shortInner = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), pandaBlackMat);
    shortInner.rotation.x = Math.PI / 2;
    shortInner.position.y = -0.445;
    shortLegGroup.add(shortInner);
    // Cargo side pocket + flap
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.13, 0.125), cargoShortsMat);
    pocket.position.set(side * 0.098, -0.27, 0.005);
    shortLegGroup.add(pocket);
    const pocketFlap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.032, 0.13), pandaBlackMat);
    pocketFlap.position.set(side * 0.099, -0.21, 0.005);
    shortLegGroup.add(pocketFlap);
    leg.add(shortLegGroup);
    streetLegParts.push(shortLegGroup);

    const kneeGroup = new THREE.Group();
    kneeGroup.position.set(0, -0.42, 0);
    leg.add(kneeGroup);

    // Sculpted bare athletic calf (streetwear)
    const bareCalf = new THREE.Mesh(
      makeLatheLimb(
        [
          [0.042, -0.37],
          [0.045, -0.31],
          [0.056, -0.23],
          [0.068, -0.14],
          [0.064, -0.05],
          [0.062, 0.01],
        ],
        14
      ),
      skinMat
    );
    bareCalf.castShadow = true;
    kneeGroup.add(bareCalf);
    streetLegParts.push(bareCalf);

    // Armored knee + shin + tactical combat boot
    const armorShinGroup = new THREE.Group();
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), darkMetalMat);
    kneeCap.scale.set(0.95, 0.9, 1.05);
    kneeCap.position.set(0, 0, 0.016);
    armorShinGroup.add(kneeCap);
    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.088, 0.045), trimMat);
    kneePad.position.set(0, 0, 0.072);
    armorShinGroup.add(kneePad);
    const shin = new THREE.Mesh(
      makeLatheLimb(
        [
          [0.052, -0.35],
          [0.058, -0.26],
          [0.072, -0.14],
          [0.068, -0.02],
        ],
        12
      ),
      clothMat
    );
    shin.castShadow = true;
    armorShinGroup.add(shin);
    const shinGuard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.06, 0.22, 10, 1, false, -1.05, 2.1),
      vestMat
    );
    shinGuard.position.set(0, -0.17, 0.015);
    armorShinGroup.add(shinGuard);
    const bootUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.072, 0.13, 12), darkMetalMat);
    bootUpper.position.set(0, -0.36, 0.012);
    bootUpper.castShadow = true;
    armorShinGroup.add(bootUpper);
    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.062, 0.26), darkMetalMat);
    bootSole.position.set(0, -0.425, 0.055);
    bootSole.castShadow = true;
    armorShinGroup.add(bootSole);
    const bootToe = new THREE.Mesh(new THREE.SphereGeometry(0.066, 10, 8), darkMetalMat);
    bootToe.scale.set(0.95, 0.72, 1.18);
    bootToe.position.set(0, -0.395, 0.12);
    armorShinGroup.add(bootToe);
    const bootStrip = new THREE.Mesh(new THREE.BoxGeometry(0.134, 0.016, 0.052), trimMat);
    bootStrip.position.set(0, -0.375, 0.12);
    armorShinGroup.add(bootStrip);
    kneeGroup.add(armorShinGroup);
    armorLegParts.push(armorShinGroup);

    // ---- ADORABLE PLUSH PANDA SLIPPERS (exact match to user's screenshot!) ----
    const pandaSlipper = new THREE.Group();
    pandaSlipper.position.set(0, -0.42, 0.04);
    // Flat dark rubber sole flush on ground (y=-0.04 -> world y=0.0)
    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.098, 0.032, 16), pandaBlackMat);
    sole.scale.set(1.06, 1, 1.48);
    sole.position.set(0, -0.022, 0.02);
    sole.castShadow = true;
    pandaSlipper.add(sole);
    // White plush outer midsole trim
    const midTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.099, 0.024, 16), pandaWhiteMat);
    midTrim.scale.set(1.07, 1, 1.48);
    midTrim.position.set(0, 0.0, 0.02);
    pandaSlipper.add(midTrim);
    // Big rounded fluffy white panda head/shoe body
    const plushBody = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 12), pandaWhiteMat);
    plushBody.scale.set(1.02, 0.72, 1.28);
    plushBody.position.set(0, 0.052, 0.045);
    plushBody.castShadow = true;
    pandaSlipper.add(plushBody);
    // Black plush ankle collar wrap
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.024, 8, 14), pandaBlackMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, 0.088, -0.03);
    pandaSlipper.add(cuff);
    // Heel black band
    const heelBand = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), pandaBlackMat);
    heelBand.scale.set(1.02, 0.68, 0.92);
    heelBand.position.set(0, 0.045, -0.065);
    pandaSlipper.add(heelBand);
    // Cute puffy white tail tuft on outer heel
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), pandaBlackMat);
    tail.position.set(0, 0.072, -0.148);
    pandaSlipper.add(tail);
    // Two round black panda ears on top-front
    for (const ex of [-0.082, 0.082]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), pandaBlackMat);
      ear.scale.set(1, 0.88, 0.56);
      ear.position.set(ex, 0.132, 0.05);
      ear.rotation.z = ex < 0 ? 0.35 : -0.35;
      pandaSlipper.add(ear);
    }
    // Black panda eye patches + white X-stitch eyes!
    for (const ex of [-0.046, 0.046]) {
      const patch = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), pandaBlackMat);
      patch.scale.set(1.15, 0.92, 0.5);
      patch.position.set(ex, 0.084, 0.155);
      patch.rotation.z = ex < 0 ? 0.25 : -0.25;
      pandaSlipper.add(patch);
      // X-stitch pupil
      const xBar1 = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.006, 0.008), pandaWhiteMat);
      xBar1.position.set(ex, 0.085, 0.172);
      xBar1.rotation.z = Math.PI / 4;
      pandaSlipper.add(xBar1);
      const xBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.006, 0.008), pandaWhiteMat);
      xBar2.position.set(ex, 0.085, 0.172);
      xBar2.rotation.z = -Math.PI / 4;
      pandaSlipper.add(xBar2);
    }
    // Cute tiny round panda nose
    const pNose = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), pandaBlackMat);
    pNose.scale.set(1.2, 0.85, 0.7);
    pNose.position.set(0, 0.056, 0.188);
    pandaSlipper.add(pNose);

    kneeGroup.add(pandaSlipper);
    streetLegParts.push(pandaSlipper);

    return { leg, kneeGroup };
  };

  const leftL = makeLeg(-0.118, -1);
  const rightL = makeLeg(0.118, 1);
  const leftLeg = leftL.leg;
  const leftKnee = leftL.kneeGroup;
  const rightLeg = rightL.leg;
  const rightKnee = rightL.kneeGroup;
  bodyGroup.add(leftLeg, rightLeg);

  // ---- ARTICULATED UPPER TORSO ----
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.96, 0);
  bodyGroup.add(torsoGroup);

  // 1) Armored Tactical Torso (sleek athletic V-taper!)
  const armorTorsoGroup = new THREE.Group();
  const torsoCore = new THREE.Mesh(
    makeLatheLimb(
      [
        [0.148, 0.0],
        [0.156, 0.12],
        [0.182, 0.28],
        [0.212, 0.44],
        [0.195, 0.52],
        [0.11, 0.55],
      ],
      16
    ),
    clothMat
  );
  torsoCore.scale.set(1.08, 1, 0.68);
  torsoCore.castShadow = true;
  armorTorsoGroup.add(torsoCore);

  const chestPlate = new THREE.Mesh(
    makeLatheLimb(
      [
        [0.165, 0.11],
        [0.195, 0.25],
        [0.225, 0.41],
        [0.19, 0.49],
      ],
      16
    ),
    vestMat
  );
  chestPlate.scale.set(1.1, 1, 0.74);
  chestPlate.castShadow = true;
  armorTorsoGroup.add(chestPlate);

  for (const ry of [0.21, 0.39]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.198, 0.009, 6, 20), trimMat);
    rib.rotation.x = Math.PI / 2;
    rib.scale.set(1.1, 0.75, 1);
    rib.position.y = ry;
    armorTorsoGroup.add(rib);
  }

  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), visorMat);
  chestCore.scale.set(1, 1.32, 0.4);
  chestCore.position.set(0, 0.36, 0.162);
  armorTorsoGroup.add(chestCore);

  for (const px of [-0.115, 0.115]) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.105, 0.048), darkMetalMat);
    pouch.position.set(px, 0.18, 0.148);
    armorTorsoGroup.add(pouch);
  }

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.135, 0.075, 14), vestMat);
  collar.position.set(0, 0.54, -0.005);
  armorTorsoGroup.add(collar);
  const collarRim = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.009, 6, 18), trimMat);
  collarRim.rotation.x = Math.PI / 2;
  collarRim.position.set(0, 0.575, -0.005);
  armorTorsoGroup.add(collarRim);

  for (const sx of [-0.245, 0.245]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.104, 12, 8), vestMat);
    pauldron.scale.set(1.1, 0.86, 1.12);
    pauldron.position.set(sx, 0.47, 0);
    pauldron.castShadow = options.isPlayer;
    armorTorsoGroup.add(pauldron);
    const pauldronTrim = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.009, 6, 14), trimMat);
    pauldronTrim.rotation.y = Math.PI / 2;
    pauldronTrim.position.set(sx * 1.1, 0.47, 0);
    armorTorsoGroup.add(pauldronTrim);
    const pauldronWing = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.17, 4), trimMat);
    pauldronWing.position.set(sx * 1.28, 0.535, -0.015);
    pauldronWing.rotation.z = sx < 0 ? 0.65 : -0.65;
    armorTorsoGroup.add(pauldronWing);
  }

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.125), darkMetalMat);
  backpack.position.set(0, 0.32, -0.175);
  backpack.castShadow = true;
  armorTorsoGroup.add(backpack);
  const packAccent = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.032), trimMat);
  packAccent.position.set(0, 0.38, -0.24);
  armorTorsoGroup.add(packAccent);

  torsoGroup.add(armorTorsoGroup);

  // 2) STREETWEAR OPEN PINSTRIPE SHIRT + BLACK TURTLENECK + CHAINS + CROSSBODY POUCH
  const streetTorsoGroup = new THREE.Group();

  // Inner black tight compression turtleneck
  const innerTee = new THREE.Mesh(
    makeLatheLimb(
      [
        [0.142, -0.02],
        [0.15, 0.12],
        [0.176, 0.28],
        [0.198, 0.44],
        [0.18, 0.51],
        [0.082, 0.55],
        [0.072, 0.6],
      ],
      16
    ),
    innerBlackTeeMat
  );
  innerTee.scale.set(1.06, 1, 0.68);
  innerTee.castShadow = true;
  streetTorsoGroup.add(innerTee);

  // Double layered gleaming silver necklaces draped on chest!
  const chain1 = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.0065, 8, 28), silverChainMat);
  chain1.position.set(0, 0.485, 0.098);
  chain1.rotation.x = 0.85;
  chain1.scale.set(0.95, 1.18, 1);
  streetTorsoGroup.add(chain1);

  const chain2 = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.0052, 8, 28), silverChainMat);
  chain2.position.set(0, 0.468, 0.106);
  chain2.rotation.x = 0.92;
  chain2.scale.set(0.92, 1.24, 1);
  streetTorsoGroup.add(chain2);

  // Open White Vertical-Pinstriped Button-Up Shirt (back & draped sides + flared open lapels!)
  // Back shell (covers -Z side and wraps halfway around flanks)
  const shirtBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.208, 0.196, 0.57, 18, 4, true, Math.PI * 0.42, Math.PI * 1.16),
    pinstripeMat
  );
  shirtBack.scale.set(1.12, 1, 0.78);
  shirtBack.position.set(0, 0.26, -0.006);
  shirtBack.castShadow = true;
  streetTorsoGroup.add(shirtBack);

  // Left & right open front shirt panels leaving sleek V-neck gap to reveal black tee & silver chains
  const makeShirtFrontPanel = (side: -1 | 1, hemLen: number) => {
    const panel = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.28); // shoulder neck edge
    shape.lineTo(side * 0.175, 0.255); // shoulder outer edge
    shape.lineTo(side * 0.195, -hemLen); // bottom outer hem
    shape.lineTo(side * 0.045, -hemLen + 0.02); // inner hem casually parted
    shape.lineTo(side * 0.072, 0.15); // open lapel revealing black tee
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    const m = new THREE.Mesh(geo, pinstripeMat);
    m.position.set(side * 0.012, 0.26, 0.118);
    m.rotation.y = side * -0.18;
    m.castShadow = true;
    panel.add(m);
    // Crisp turned-back lapel fold near collar
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.26, 0.018), pinstripeMat);
    lapel.position.set(side * 0.088, 0.42, 0.135);
    lapel.rotation.z = side * -0.26;
    lapel.rotation.y = side * 0.35;
    panel.add(lapel);
    return panel;
  };
  streetTorsoGroup.add(makeShirtFrontPanel(-1, 0.27));
  streetTorsoGroup.add(makeShirtFrontPanel(1, 0.32)); // slightly asymmetrical casual untucked drape!

  // Shirt shoulders bridge & crisp popped collar
  for (const side of [-1, 1]) {
    const shBridge = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.042, 0.2), pinstripeMat);
    shBridge.position.set(side * 0.155, 0.515, 0.0);
    shBridge.rotation.z = side * -0.14;
    streetTorsoGroup.add(shBridge);
  }
  const poppedCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.128, 0.082, 16, 1, true, Math.PI * 0.25, Math.PI * 1.5),
    pinstripeMat
  );
  poppedCollar.position.set(0, 0.555, -0.01);
  poppedCollar.rotation.y = Math.PI * 0.0;
  poppedCollar.rotation.x = -0.14;
  streetTorsoGroup.add(poppedCollar);

  // Crossbody tactical leather chest strap + silver O-ring + hanging black pouch!
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.56, 0.022), leatherMat);
  strap.position.set(0.035, 0.32, 0.156);
  strap.rotation.z = -0.58;
  strap.rotation.x = 0.08;
  strap.castShadow = true;
  streetTorsoGroup.add(strap);

  const strapBack = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.52, 0.02), leatherMat);
  strapBack.position.set(0.02, 0.32, -0.165);
  strapBack.rotation.z = 0.56;
  streetTorsoGroup.add(strapBack);

  // Silver O-ring buckle dead center chest
  const chestRing = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.0085, 10, 22), silverChainMat);
  chestRing.position.set(0.0, 0.325, 0.175);
  streetTorsoGroup.add(chestRing);

  // Hanging matte black utility chest pouch
  const pouchConnector = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.016), silverChainMat);
  pouchConnector.position.set(0.0, 0.282, 0.178);
  streetTorsoGroup.add(pouchConnector);

  const chestPouch = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.132, 0.044), leatherMat);
  chestPouch.position.set(0.0, 0.205, 0.178);
  chestPouch.castShadow = true;
  streetTorsoGroup.add(chestPouch);

  const pouchFlap = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.036, 0.048), pandaBlackMat);
  pouchFlap.position.set(0.0, 0.252, 0.179);
  streetTorsoGroup.add(pouchFlap);

  const pouchClip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.016), silverChainMat);
  pouchClip.position.set(0.0, 0.232, 0.203);
  streetTorsoGroup.add(pouchClip);

  torsoGroup.add(streetTorsoGroup);

  // ---- BACK ACCESSORIES (Free Fire armored/mythic skins!) ----
  const capeGroup = new THREE.Group();
  capeGroup.position.set(0, 0.52, -0.19);
  const capeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.84, 0.025), vestMat);
  capeMesh.position.set(0, -0.42, -0.05);
  capeMesh.rotation.x = 0.14;
  capeMesh.castShadow = true;
  capeGroup.add(capeMesh);
  const capeHem = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.03), trimMat);
  capeHem.position.set(0, -0.82, -0.1);
  capeGroup.add(capeHem);
  torsoGroup.add(capeGroup);

  const wingsGroup = new THREE.Group();
  wingsGroup.position.set(0, 0.44, -0.22);
  for (const side of [-1, 1]) {
    for (let f = 0; f < 3; f++) {
      const feather = new THREE.Mesh(
        new THREE.BoxGeometry(0.64 - f * 0.11, 0.13 - f * 0.02, 0.022),
        f === 0 ? trimMat : wingMat
      );
      feather.position.set(side * (0.39 - f * 0.05), 0.18 - f * 0.16, -0.07 - f * 0.04);
      feather.rotation.z = side * (0.48 - f * 0.24);
      feather.rotation.y = -side * 0.28;
      wingsGroup.add(feather);
    }
  }
  torsoGroup.add(wingsGroup);

  const haloGroup = new THREE.Group();
  haloGroup.position.set(0, 0.62, -0.28);
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.022, 8, 28), trimMat);
  haloGroup.add(haloRing);
  const haloInner = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.012, 6, 6), visorMat);
  haloGroup.add(haloInner);
  torsoGroup.add(haloGroup);

  const bladesGroup = new THREE.Group();
  bladesGroup.position.set(0, 0.4, -0.25);
  for (const side of [-1, 1]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.82, 0.018), visorMat);
    blade.rotation.z = side * 0.56;
    blade.position.set(side * 0.06, 0.08, -0.03);
    bladesGroup.add(blade);
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.18, 0.036), darkMetalMat);
    hilt.rotation.z = side * 0.56;
    hilt.position.set(-side * 0.17, 0.44, -0.03);
    bladesGroup.add(hilt);
  }
  torsoGroup.add(bladesGroup);

  // ---- SCULPTED REALISTIC HUMAN HEAD & FACE ----
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.56, 0);
  torsoGroup.add(headGroup);

  // Tapered athletic neck
  const neck = new THREE.Mesh(
    makeLatheLimb(
      [
        [0.078, -0.01],
        [0.062, 0.045],
        [0.056, 0.095],
        [0.058, 0.125],
      ],
      14
    ),
    skinMat
  );
  headGroup.add(neck);

  // Sculpted V-jaw human head with painted detailed face texture facing +Z!
  const cranium = new THREE.Mesh(makeSculptedHeadGeo(), faceMat);
  cranium.position.y = 0.215;
  cranium.castShadow = true;
  headGroup.add(cranium);

  // 3D sculpted nose bridge & tip
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.052, 6), skinMat);
  nose.scale.set(0.75, 1, 0.85);
  nose.rotation.x = Math.PI * 0.16;
  nose.position.set(0, 0.204, 0.132);
  headGroup.add(nose);

  // 3D human ears on both sides
  for (const ex of [-0.124, 0.124]) {
    const hEar = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), skinMat);
    hEar.scale.set(0.42, 1.15, 0.72);
    hEar.position.set(ex, 0.212, -0.004);
    headGroup.add(hEar);
  }

  // ---- STREETWEAR ASH-BLONDE LAYERED HAIR + SUNGLASSES (Công Tử Panda) ----
  const streetHairGroup = new THREE.Group();
  streetHairGroup.position.set(0, 0.215, 0);

  // Dark root under-cap so no bald seam ever shows
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.133, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairRootMat
  );
  hairCap.scale.set(1.03, 1.1, 1.08);
  hairCap.position.set(0, 0.015, -0.008);
  hairCap.castShadow = true;
  streetHairGroup.add(hairCap);

  // Back nape volume layers
  const lockGeoBack = makeHairLockGeo(0.068, 0.15, 0.024, 0.042);
  for (let i = -3; i <= 3; i++) {
    const m = new THREE.Mesh(lockGeoBack, hairMat);
    m.position.set(i * 0.03, 0.078, -0.105 + Math.abs(i) * 0.014);
    m.rotation.x = -Math.PI + 0.28;
    m.rotation.y = i * 0.18;
    m.rotation.z = i * 0.06;
    streetHairGroup.add(m);
  }

  // Curtain-parted tousled front bangs sweeping across forehead toward sunglasses
  const lockGeoBang = makeHairLockGeo(0.056, 0.155, 0.022, 0.048);
  const bangSpecs: Array<[number, number, number, number, number, number]> = [
    [-0.026, 0.128, 0.088, 2.28, -0.16, 0.36],
    [-0.062, 0.122, 0.072, 2.38, -0.35, 0.52],
    [-0.094, 0.102, 0.048, 2.52, -0.78, 0.42],
    [0.026, 0.128, 0.088, 2.28, 0.16, -0.36],
    [0.062, 0.122, 0.072, 2.38, 0.35, -0.52],
    [0.094, 0.102, 0.048, 2.52, 0.78, -0.42],
  ];
  for (const [bx, by, bz, rx, ry, rz] of bangSpecs) {
    const m = new THREE.Mesh(lockGeoBang, hairMat);
    m.position.set(bx, by, bz);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    streetHairGroup.add(m);
  }

  // Fluffy lifted crown spikes & side volume (iconic Free Fire stylish silhouette!)
  const lockGeoCrown = makeHairLockGeo(0.064, 0.145, 0.028, 0.055);
  const crownSpecs: Array<[number, number, number, number, number, number]> = [
    [0, 0.125, -0.02, -0.42, 0, 0.08],
    [-0.052, 0.12, 0.01, -0.32, -0.45, 0.44],
    [0.052, 0.12, 0.01, -0.32, 0.45, -0.44],
    [-0.078, 0.095, -0.01, -0.18, -0.95, 0.55],
    [0.078, 0.095, -0.01, -0.18, 0.95, -0.55],
    [-0.032, 0.132, 0.045, 0.35, -0.25, 0.25],
    [0.032, 0.132, 0.045, 0.35, 0.25, -0.25],
    [0.012, 0.138, 0.02, 0.15, 0.1, -0.18],
  ];
  for (const [cx, cy, cz, rx, ry, rz] of crownSpecs) {
    const m = new THREE.Mesh(lockGeoCrown, hairMat);
    m.position.set(cx, cy, cz);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    streetHairGroup.add(m);
  }

  // Small extra messy side tufts near top (matching the playful spike on top-right in photo)
  const tuft = new THREE.Mesh(makeHairLockGeo(0.034, 0.095, 0.018, 0.032), hairMat);
  tuft.position.set(0.028, 0.148, 0.012);
  tuft.rotation.set(-0.18, 0.25, -0.38);
  streetHairGroup.add(tuft);

  headGroup.add(streetHairGroup);

  // Sleek dark rectangular sunglasses with silver wire frame & temples
  const sunglassesGroup = new THREE.Group();
  sunglassesGroup.position.set(0, 0.222, 0.128);
  for (const lx of [-0.041, 0.041]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.032, 0.01), sunglassesLensMat);
    lens.position.set(lx, 0, 0.004);
    sunglassesGroup.add(lens);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.0055, 0.012), silverChainMat);
    frameTop.position.set(lx, 0.017, 0.004);
    sunglassesGroup.add(frameTop);
    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.004, 0.012), silverChainMat);
    frameBot.position.set(lx, -0.016, 0.004);
    sunglassesGroup.add(frameBot);
    // Side temple arms back to ears
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.006, 0.145), silverChainMat);
    arm.position.set(lx + (lx < 0 ? -0.031 : 0.031), 0.01, -0.068);
    arm.rotation.y = lx < 0 ? -0.14 : 0.14;
    sunglassesGroup.add(arm);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.0055, 0.01), silverChainMat);
  bridge.position.set(0, 0.01, 0.006);
  sunglassesGroup.add(bridge);
  headGroup.add(sunglassesGroup);

  // ---- ARMORED / TACTICAL HELMETS (sleek fitted proportions) ----
  const armorHelmetBase = new THREE.Group();
  const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.098, 0.095, 14), darkMetalMat);
  mask.position.set(0, 0.155, 0.018);
  armorHelmetBase.add(mask);
  const helmetDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.142, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    vestMat
  );
  helmetDome.position.y = 0.235;
  helmetDome.castShadow = true;
  armorHelmetBase.add(helmetDome);
  const visorFrame = new THREE.Mesh(
    new THREE.CylinderGeometry(0.138, 0.138, 0.068, 16, 1, true, -0.85, 1.7),
    darkMetalMat
  );
  visorFrame.position.set(0, 0.228, 0.01);
  armorHelmetBase.add(visorFrame);
  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.141, 0.141, 0.044, 16, 1, true, -0.78, 1.56),
    visorMat
  );
  visor.position.set(0, 0.228, 0.014);
  armorHelmetBase.add(visor);
  const helmetBand = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.009, 6, 18), trimMat);
  helmetBand.rotation.x = Math.PI / 2;
  helmetBand.position.set(0, 0.275, 0.004);
  armorHelmetBase.add(helmetBand);
  for (const ex of [-0.135, 0.135]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.036, 10), darkMetalMat);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(ex, 0.215, 0);
    armorHelmetBase.add(ear);
  }
  headGroup.add(armorHelmetBase);

  const samuraiHorns = new THREE.Group();
  for (const hx of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.2, 6), trimMat);
    horn.position.set(hx * 0.095, 0.38, 0.08);
    horn.rotation.z = -hx * 0.52;
    horn.rotation.x = 0.25;
    samuraiHorns.add(horn);
  }
  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.046, 0), trimMat);
  crest.position.set(0, 0.35, 0.125);
  samuraiHorns.add(crest);
  headGroup.add(samuraiHorns);

  const demonHorns = new THREE.Group();
  for (const hx of [-1, 1]) {
    const base = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.28, 6), visorMat);
    base.position.set(hx * 0.115, 0.39, 0.03);
    base.rotation.z = -hx * 0.62;
    base.rotation.x = -0.35;
    demonHorns.add(base);
  }
  headGroup.add(demonHorns);

  const emperorCrown = new THREE.Group();
  for (let i = -2; i <= 2; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.022, i === 0 ? 0.14 : 0.088, 5), trimMat);
    spike.position.set(i * 0.048, 0.365, 0.068 - Math.abs(i) * 0.02);
    emperorCrown.add(spike);
  }
  headGroup.add(emperorCrown);

  const phoenixCrest = new THREE.Group();
  const beakPlume = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.22, 5), trimMat);
  beakPlume.rotation.x = -0.65;
  beakPlume.position.set(0, 0.38, 0.035);
  phoenixCrest.add(beakPlume);
  for (const sx of [-1, 1]) {
    const earWing = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.12, 0.19), wingMat);
    earWing.position.set(sx * 0.148, 0.28, -0.035);
    earWing.rotation.y = sx * 0.35;
    phoenixCrest.add(earWing);
  }
  headGroup.add(phoenixCrest);

  const hoodCowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.158, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.66),
    clothMat
  );
  hoodCowl.position.set(0, 0.23, -0.018);
  headGroup.add(hoodCowl);

  const cyberAntennas = new THREE.Group();
  for (const cx of [-0.14, 0.14]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.165, 0.048), visorMat);
    fin.position.set(cx, 0.3, -0.018);
    cyberAntennas.add(fin);
  }
  headGroup.add(cyberAntennas);

  const specOpsNvg = new THREE.Group();
  const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.038, 0.048), darkMetalMat);
  nvgMount.position.set(0, 0.28, 0.132);
  specOpsNvg.add(nvgMount);
  for (const gx of [-0.06, -0.02, 0.02, 0.06]) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.062, 8), darkMetalMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(gx, 0.268, 0.162);
    specOpsNvg.add(tube);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.013, 8), visorMat);
    lens.position.set(gx, 0.268, 0.194);
    specOpsNvg.add(lens);
  }
  const radioWhip = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.008, 0.24, 6), darkMetalMat);
  radioWhip.position.set(-0.145, 0.36, -0.05);
  specOpsNvg.add(radioWhip);
  headGroup.add(specOpsNvg);

  const mechHead = new THREE.Group();
  const mechCrest = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.095, 0.28), vestMat);
  mechCrest.position.set(0, 0.365, 0.0);
  mechHead.add(mechCrest);
  const mechJaw = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.08, 0.12), vestMat);
  mechJaw.position.set(0, 0.145, 0.085);
  mechHead.add(mechJaw);
  for (const sx of [-0.148, 0.148]) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.12, 0.14), trimMat);
    vent.position.set(sx, 0.25, -0.01);
    mechHead.add(vent);
  }
  headGroup.add(mechHead);

  const valkyrieHelm = new THREE.Group();
  const vCrown = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.16, 4), trimMat);
  vCrown.position.set(0, 0.39, 0.1);
  vCrown.rotation.x = 0.28;
  valkyrieHelm.add(vCrown);
  for (const side of [-1, 1]) {
    for (let f = 0; f < 2; f++) {
      const hw = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.095 - f * 0.018, 0.24 - f * 0.04), trimMat);
      hw.position.set(side * (0.16 + f * 0.018), 0.29 + f * 0.052, -0.04 - f * 0.035);
      hw.rotation.y = side * 0.32;
      hw.rotation.x = 0.38 + f * 0.2;
      valkyrieHelm.add(hw);
    }
  }
  headGroup.add(valkyrieHelm);

  // ---- ARTICULATED ANATOMICAL ARMS ----
  const armorArmParts: THREE.Object3D[] = [];
  const streetArmParts: THREE.Object3D[] = [];

  // Note: Right hand is at -X (viewer's left when facing +Z!), Left arm is at +X (viewer's right)
  const makeArm = (xOffset: number, isCharacterRight: boolean) => {
    const arm = new THREE.Group();
    arm.position.set(xOffset, 0.455, 0);

    // Armored upper arm
    const upperArmor = new THREE.Mesh(
      makeLatheLimb(
        [
          [0.046, -0.26],
          [0.054, -0.14],
          [0.064, -0.03],
          [0.054, 0.04],
        ],
        12
      ),
      clothMat
    );
    upperArmor.castShadow = true;
    arm.add(upperArmor);
    armorArmParts.push(upperArmor);

    // Streetwear rolled-up pinstripe short sleeve + bare upper arm bicep
    const sleeveGroup = new THREE.Group();
    const upperSkin = new THREE.Mesh(
      makeLatheLimb(
        [
          [0.042, -0.26],
          [0.049, -0.16],
          [0.056, -0.06],
          [0.05, 0.03],
        ],
        12
      ),
      skinMat
    );
    upperSkin.castShadow = true;
    sleeveGroup.add(upperSkin);

    const shirtSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.072, 0.22, 14, 1, false),
      pinstripeMat
    );
    shirtSleeve.position.y = -0.075;
    shirtSleeve.castShadow = true;
    sleeveGroup.add(shirtSleeve);

    const sleeveCuff = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 8, 16), pinstripeMat);
    sleeveCuff.rotation.x = Math.PI / 2;
    sleeveCuff.position.y = -0.18;
    sleeveGroup.add(sleeveCuff);
    arm.add(sleeveGroup);
    streetArmParts.push(sleeveGroup);

    const forearmGroup = new THREE.Group();
    forearmGroup.position.set(0, -0.26, 0);
    arm.add(forearmGroup);

    // Armored forearm + elbow pad + tactical glove
    const armorForearmG = new THREE.Group();
    const elbowPad = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), vestMat);
    armorForearmG.add(elbowPad);
    const forearm = new THREE.Mesh(
      makeLatheLimb(
        [
          [0.036, -0.23],
          [0.044, -0.12],
          [0.048, -0.01],
        ],
        12
      ),
      vestMat
    );
    forearm.castShadow = true;
    armorForearmG.add(forearm);
    const wristRing = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.025, 10), trimMat);
    wristRing.position.y = -0.205;
    armorForearmG.add(wristRing);
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.095, 0.078), darkMetalMat);
    glove.position.y = -0.255;
    armorForearmG.add(glove);
    forearmGroup.add(armorForearmG);
    armorArmParts.push(armorForearmG);

    // Streetwear forearm (matches photo: character's right has exposed skin + black fingerless glove,
    // character's left has black compression sleeve + exposed skin hand!)
    const streetForearmG = new THREE.Group();
    const skinFore = new THREE.Mesh(
      makeLatheLimb(
        [
          [0.033, -0.23],
          [0.042, -0.12],
          [0.045, 0.0],
        ],
        12
      ),
      isCharacterRight ? skinMat : innerBlackTeeMat
    );
    skinFore.castShadow = true;
    streetForearmG.add(skinFore);
    if (isCharacterRight) {
      // Short dark cuff wristband + fingerless black tactical glove
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.045, 12), leatherMat);
      band.position.y = -0.195;
      streetForearmG.add(band);
      const handPalm = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.062, 0.04), leatherMat);
      handPalm.position.y = -0.245;
      streetForearmG.add(handPalm);
      const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.036, 0.03), skinMat);
      fingers.position.y = -0.285;
      streetForearmG.add(fingers);
    } else {
      // Bare sculpted skin hand peeking out from black arm sleeve
      const handPalm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.066, 0.036), skinMat);
      handPalm.position.y = -0.25;
      streetForearmG.add(handPalm);
      const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.038, 0.028), skinMat);
      fingers.position.y = -0.292;
      streetForearmG.add(fingers);
    }
    forearmGroup.add(streetForearmG);
    streetArmParts.push(streetForearmG);

    return { arm, forearmGroup };
  };

  const rightA = makeArm(-0.235, true); // -X is character's right (viewer's left!)
  const leftA = makeArm(0.235, false); // +X is character's left (viewer's right!)
  const leftArm = leftA.arm;
  const leftForearm = leftA.forearmGroup;
  const rightArm = rightA.arm;
  const rightForearm = rightA.forearmGroup;

  leftArm.rotation.set(-0.75, 0.35, 0);
  leftForearm.rotation.set(-0.65, 0, 0);
  rightArm.rotation.set(-0.88, -0.2, 0);
  rightForearm.rotation.set(-0.65, 0, 0);

  torsoGroup.add(leftArm, rightArm);

  const applySkinVisuals = (style: string, accessory = 'none') => {
    const isStreet = style === 'street_hair';

    // Swap whole-body anatomical layer between Streetwear Human and Tactical Armored
    shortsWaist.visible = isStreet;
    armorBeltGroup.visible = !isStreet;
    armorTorsoGroup.visible = !isStreet;
    streetTorsoGroup.visible = isStreet;
    for (const o of armorLegParts) o.visible = !isStreet;
    for (const o of streetLegParts) o.visible = isStreet;
    for (const o of armorArmParts) o.visible = !isStreet;
    for (const o of streetArmParts) o.visible = isStreet;

    // Headgear vs realistic exposed face/hair/sunglasses
    streetHairGroup.visible = isStreet;
    sunglassesGroup.visible = isStreet;
    armorHelmetBase.visible = !isStreet;

    samuraiHorns.visible = style === 'samurai';
    demonHorns.visible = style === 'demon';
    emperorCrown.visible = style === 'crown';
    phoenixCrest.visible = style === 'phoenix';
    hoodCowl.visible = style === 'hood' || style === 'phantom';
    cyberAntennas.visible = style === 'cyber' || style === 'knight';
    specOpsNvg.visible = style === 'spec_ops';
    mechHead.visible = style === 'mech';
    valkyrieHelm.visible = style === 'valkyrie';

    capeGroup.visible = accessory === 'cape';
    wingsGroup.visible = accessory === 'wings';
    haloGroup.visible = accessory === 'halo';
    bladesGroup.visible = accessory === 'blades';
  };
  applySkinVisuals(initialSkin.helmetStyle, initialSkin.accessory ?? 'none');

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.18, 0.3, 0.34);
  torsoGroup.add(weaponMount);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.05, 0.65);
  weaponMount.add(muzzlePoint);

  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.15, 0),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.96 })
  );
  muzzleFlash.position.copy(muzzlePoint.position);
  muzzleFlash.visible = false;
  weaponMount.add(muzzleFlash);

  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
  const headHitbox = new THREE.Mesh(new THREE.SphereGeometry(0.27, 8, 8), hitboxMat);
  headHitbox.position.set(0, 0.22, 0);
  headHitbox.userData.hitZone = 'head';
  headGroup.add(headHitbox);

  const bodyHitbox = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.36, 1.4, 8), hitboxMat);
  bodyHitbox.position.set(0, 0.72, 0);
  bodyHitbox.userData.hitZone = 'body';
  bodyGroup.add(bodyHitbox);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({
      map: options.shadowTexture ?? null,
      color: 0x000000,
      transparent: true,
      opacity: options.shadowTexture ? 0.58 : 0.25,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.015;
  root.add(shadowPlane);

  let currentWeaponGroup: THREE.Group | null = null;
  let currentWeaponKey = '';

  const setWeapon = (weaponId: WeaponId, skinId: WeaponSkinId = 'default') => {
    const key = `${weaponId}:${skinId}`;
    if (currentWeaponKey === key) return;
    currentWeaponKey = key;
    if (currentWeaponGroup) {
      weaponMount.remove(currentWeaponGroup);
      currentWeaponGroup.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          const m = c as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    }
    currentWeaponGroup = createWeaponModel(weaponId, skinId, options.isPlayer);
    weaponMount.add(currentWeaponGroup);
    muzzlePoint.position.set(0, 0.05, weaponId === 'awm' ? 0.88 : weaponId === 'groza' ? 0.48 : 0.58);
    muzzleFlash.position.copy(muzzlePoint.position);
  };

  setWeapon('scar', 'default');

  const setCharacterColors = (
    nextCloth: number,
    nextArmor: number,
    nextVisor: number,
    nextTrim?: number
  ) => {
    clothMat.color.setHex(nextCloth);
    vestMat.color.setHex(nextArmor);
    visorMat.color.setHex(nextVisor);
    visorMat.emissive.setHex(nextVisor);
    wingMat.emissive.setHex(nextVisor);
    if (nextTrim !== undefined) {
      trimMat.color.setHex(nextTrim);
      trimMat.emissive.setHex(nextTrim);
      wingMat.color.setHex(nextTrim);
    }
  };

  const setCharacterSkin = (skinId: CharacterSkinId) => {
    const def = CHARACTER_SKINS[skinId] ?? CHARACTER_SKINS.street_panda;
    setCharacterColors(def.clothColor, def.armorColor, def.visorColor, def.trimColor);
    const rarityBoost =
      def.rarity === 'Thần Thoại'
        ? 1.95
        : def.rarity === 'Huyền Thoại'
        ? 1.55
        : def.rarity === 'Sử Thi'
        ? 1.25
        : 0.85;
    trimMat.emissiveIntensity = rarityBoost;
    visorMat.emissiveIntensity = rarityBoost + 0.25;
    wingMat.emissiveIntensity = rarityBoost + 0.15;
    vestMat.roughness =
      def.rarity === 'Thần Thoại' || def.rarity === 'Huyền Thoại' ? 0.13 : 0.2;
    vestMat.metalness =
      def.rarity === 'Thần Thoại' ? 0.9 : def.rarity === 'Huyền Thoại' ? 0.84 : 0.72;
    applySkinVisuals(def.helmetStyle, def.accessory ?? 'none');
  };

  const setCrouch = (crouching: boolean) => {
    bodyGroup.position.y = crouching ? -0.32 : 0;
  };

  const animateLocomotion: SoldierRig['animateLocomotion'] = ({
    stridePhase,
    moveSpeedRatio,
    strafeRatio,
    aimPitch,
    isCrouching,
    isGrounded,
    isAds,
    recoil,
    timeSec,
    lobbyPose = false,
  }) => {
    const moving = moveSpeedRatio > 0.08;
    const clampedMove = THREE.MathUtils.clamp(moveSpeedRatio, 0, 1.35);

    if (haloGroup.visible) {
      haloGroup.rotation.z = timeSec * 1.1;
    }
    if (wingsGroup.visible) {
      wingsGroup.rotation.x = -0.08 + Math.sin(timeSec * 3.1) * 0.06;
    }
    if (capeGroup.visible) {
      capeMesh.rotation.x = 0.12 + clampedMove * 0.38 + Math.sin(timeSec * 4.5) * 0.04;
    }

    // Relaxed hero showcase stance in Lobby (keeps face, shirt, chains, pouch & slippers unobstructed!)
    if (lobbyPose) {
      const breath = Math.sin(timeSec * 2.0) * 0.012;
      bodyGroup.position.y = 0;
      leftLeg.rotation.set(-0.04, -0.1, 0.08);
      rightLeg.rotation.set(0.03, 0.1, -0.08);
      leftKnee.rotation.x = 0.06;
      rightKnee.rotation.x = 0.04;
      torsoGroup.rotation.set(breath, Math.sin(timeSec * 0.9) * 0.03, 0);
      headGroup.rotation.set(-0.03, -Math.sin(timeSec * 0.9) * 0.03, 0);

      // Right arm relaxed slightly out, left arm relaxed by side (matches Free Fire lobby pose!)
      rightArm.rotation.set(-0.08, 0.1, -0.18 + breath * 0.5);
      rightForearm.rotation.set(-0.18, 0, 0.06);
      leftArm.rotation.set(0.02, -0.08, 0.16 - breath * 0.5);
      leftForearm.rotation.set(-0.14, 0, -0.04);

      weaponMount.visible = false;
      return;
    }

    weaponMount.visible = true;

    if (!isGrounded) {
      leftLeg.rotation.set(-0.52, 0, 0);
      leftKnee.rotation.x = 0.85;
      rightLeg.rotation.set(0.28, 0, 0);
      rightKnee.rotation.x = 0.65;
      torsoGroup.rotation.set(0.12, 0, 0);
      bodyGroup.position.y = 0.06;
    } else if (isCrouching) {
      const crouchSwing = moving ? Math.sin(stridePhase) * 0.35 * clampedMove : 0;
      bodyGroup.position.y = -0.32 + (moving ? Math.abs(Math.cos(stridePhase)) * 0.03 : 0);
      leftLeg.rotation.set(-0.78 + crouchSwing, 0, 0);
      leftKnee.rotation.x = 1.25;
      rightLeg.rotation.set(-0.35 - crouchSwing, 0, 0);
      rightKnee.rotation.x = 1.1;
      torsoGroup.rotation.set(0.26 - aimPitch * 0.45, 0, -strafeRatio * 0.06);
    } else if (moving) {
      const swingAmp = 0.62 * Math.min(1.15, clampedMove);
      leftLeg.rotation.set(Math.sin(stridePhase) * swingAmp, 0, 0);
      rightLeg.rotation.set(Math.sin(stridePhase + Math.PI) * swingAmp, 0, 0);
      leftKnee.rotation.x = Math.max(0.08, -Math.cos(stridePhase) * 0.72 * Math.min(1, clampedMove));
      rightKnee.rotation.x = Math.max(0.08, -Math.cos(stridePhase + Math.PI) * 0.72 * Math.min(1, clampedMove));

      bodyGroup.position.y = Math.abs(Math.sin(stridePhase)) * 0.055 * Math.min(1, clampedMove);
      torsoGroup.rotation.set(
        0.14 * clampedMove - aimPitch * 0.45,
        Math.sin(stridePhase) * 0.06 * Math.min(1, clampedMove),
        -strafeRatio * 0.09
      );
    } else {
      const breath = Math.sin(timeSec * 2.2) * 0.015;
      bodyGroup.position.y = 0;
      leftLeg.rotation.set(THREE.MathUtils.lerp(leftLeg.rotation.x, -0.05, 0.18), 0, 0);
      rightLeg.rotation.set(THREE.MathUtils.lerp(rightLeg.rotation.x, 0.06, 0.18), 0, 0);
      leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, 0.08, 0.18);
      rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, 0.1, 0.18);
      torsoGroup.rotation.set(breath - aimPitch * 0.55, Math.sin(timeSec * 1.1) * 0.03, 0);
    }

    headGroup.rotation.set(-aimPitch * 0.45, 0, 0);

    const adsOffsetZ = isAds ? 0.28 : 0.34;
    const adsOffsetX = isAds ? 0.12 : 0.18;
    weaponMount.position.x = THREE.MathUtils.lerp(weaponMount.position.x, adsOffsetX, 0.25);
    weaponMount.position.z = adsOffsetZ - recoil * 0.45;
    weaponMount.position.y = 0.3 + (moving ? Math.sin(stridePhase * 2) * 0.012 : Math.sin(timeSec * 2.2) * 0.005);
    weaponMount.rotation.x = -aimPitch * 0.55 + recoil * 1.35;

    const armBob = moving ? Math.sin(stridePhase) * 0.1 * clampedMove : 0;
    leftArm.rotation.set(-0.78 - aimPitch * 0.4 + armBob, 0.35, 0);
    leftForearm.rotation.set(-0.65, 0, 0);
    rightArm.rotation.set(-0.9 - aimPitch * 0.4 - armBob * 0.5 + recoil * 0.8, -0.2, 0);
    rightForearm.rotation.set(-0.65, 0, 0);
  };

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry.dispose();
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else mesh.material.dispose();
      } else if ((obj as THREE.Sprite).isSprite) {
        const sp = obj as THREE.Sprite;
        sp.material.map?.dispose();
        sp.material.dispose();
      }
    });
  };

  return {
    root,
    bodyGroup,
    torsoGroup,
    headGroup,
    leftLeg,
    leftKnee,
    rightLeg,
    rightKnee,
    leftArm,
    leftForearm,
    rightArm,
    rightForearm,
    weaponMount,
    muzzlePoint,
    muzzleFlash,
    headHitbox,
    bodyHitbox,
    shadowPlane,
    setWeapon,
    setCharacterSkin,
    setCharacterColors,
    setCrouch,
    animateLocomotion,
    dispose,
  };
}

interface GlooGeoCache {
  outerArc: THREE.CylinderGeometry;
  innerArc: THREE.CylinderGeometry;
  baseRim: THREE.CylinderGeometry;
  rib: THREE.BoxGeometry;
  ribGlow: THREE.BoxGeometry;
  wing: THREE.BoxGeometry;
  wingEdge: THREE.BoxGeometry;
  topArch: THREE.TorusGeometry;
  midArch: THREE.TorusGeometry;
  lowArch: THREE.TorusGeometry;
  crestDiamond: THREE.OctahedronGeometry;
  crestHorn: THREE.ConeGeometry;
  crestCrown: THREE.ConeGeometry;
  crestWing: THREE.BoxGeometry;
  frameMat: THREE.MeshStandardMaterial;
}

let cachedGlooGeo: GlooGeoCache | null = null;
const glooMaterialCache = new Map<
  GlooSkinId,
  {
    shieldMat: THREE.MeshPhysicalMaterial;
    innerMat: THREE.MeshBasicMaterial;
    emitterMat: THREE.MeshStandardMaterial;
  }
>();

function getGlooGeoCache(): GlooGeoCache {
  if (cachedGlooGeo) return cachedGlooGeo;
  const radiusOuter = 4.3;
  const arcSpan = 1.48;
  const wallHeight = 3.18;
  cachedGlooGeo = {
    outerArc: new THREE.CylinderGeometry(
      radiusOuter,
      radiusOuter + 0.22,
      wallHeight,
      28,
      1,
      true,
      -arcSpan / 2,
      arcSpan
    ),
    innerArc: new THREE.CylinderGeometry(
      radiusOuter - 0.18,
      radiusOuter - 0.04,
      wallHeight - 0.14,
      22,
      1,
      true,
      -arcSpan / 2 + 0.03,
      arcSpan - 0.06
    ),
    baseRim: new THREE.CylinderGeometry(
      radiusOuter + 0.16,
      radiusOuter + 0.36,
      0.24,
      26,
      1,
      true,
      -arcSpan / 2 - 0.03,
      arcSpan + 0.06
    ),
    rib: new THREE.BoxGeometry(0.11, wallHeight + 0.06, 0.2),
    ribGlow: new THREE.BoxGeometry(0.045, wallHeight + 0.08, 0.24),
    wing: new THREE.BoxGeometry(0.88, wallHeight * 0.84, 0.11),
    wingEdge: new THREE.BoxGeometry(0.1, wallHeight * 0.86, 0.14),
    topArch: new THREE.TorusGeometry(radiusOuter - 0.02, 0.075, 8, 28, arcSpan + 0.06),
    midArch: new THREE.TorusGeometry(radiusOuter + 0.04, 0.038, 6, 26, arcSpan + 0.02),
    lowArch: new THREE.TorusGeometry(radiusOuter + 0.26, 0.052, 6, 26, arcSpan + 0.06),
    crestDiamond: new THREE.OctahedronGeometry(0.32, 0),
    crestHorn: new THREE.ConeGeometry(0.2, 1.15, 5),
    crestCrown: new THREE.ConeGeometry(0.15, 0.82, 4),
    crestWing: new THREE.BoxGeometry(1.45, 0.42, 0.08),
    frameMat: new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      roughness: 0.2,
      metalness: 0.94,
    }),
  };
  return cachedGlooGeo;
}

export function createGlooWallMesh(renderer: THREE.WebGLRenderer, skinId: GlooSkinId = 'ice_blue'): THREE.Group {
  const group = new THREE.Group();
  const skin = GLOO_SKINS[skinId] ?? GLOO_SKINS.ice_blue;
  const geo = getGlooGeoCache();

  let mats = glooMaterialCache.get(skinId);
  if (!mats) {
    const topHex = `#${skin.rimColor.toString(16).padStart(6, '0')}`;
    const midHex = `#${skin.baseColor.toString(16).padStart(6, '0')}`;
    const botHex = `#${skin.emissiveColor.toString(16).padStart(6, '0')}`;
    const tex = createGlooHexTexture(renderer, topHex, midHex, botHex, skin.pattern);

    mats = {
      shieldMat: new THREE.MeshPhysicalMaterial({
        map: tex,
        color: 0xffffff,
        emissive: skin.emissiveColor,
        emissiveIntensity: 0.68,
        roughness: 0.1,
        metalness: 0.32,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      }),
      innerMat: new THREE.MeshBasicMaterial({
        color: skin.rimColor,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
      }),
      emitterMat: new THREE.MeshStandardMaterial({
        color: skin.rimColor,
        emissive: skin.baseColor,
        emissiveIntensity: 1.35,
        roughness: 0.1,
        metalness: 0.72,
      }),
    };
    glooMaterialCache.set(skinId, mats);
  }

  const radiusOuter = 4.3;
  const arcSpan = 1.48;
  const wallHeight = 3.18;
  const centerZ = -3.45;

  // Primary sleek curved crystalline armor shield
  const arcMesh = new THREE.Mesh(geo.outerArc, mats.shieldMat);
  arcMesh.position.set(0, wallHeight / 2, centerZ);
  arcMesh.castShadow = true;
  arcMesh.receiveShadow = true;
  group.add(arcMesh);

  // Inner luminous translucent energy backing layer for rich layered depth
  const backMesh = new THREE.Mesh(geo.innerArc, mats.innerMat);
  backMesh.position.set(0, (wallHeight - 0.1) / 2, centerZ);
  group.add(backMesh);

  // Sleek low-profile metallic base stabilizer skirt
  const baseArch = new THREE.Mesh(geo.baseRim, geo.frameMat);
  baseArch.position.set(0, 0.12, centerZ);
  group.add(baseArch);

  const lowGlow = new THREE.Mesh(geo.lowArch, mats.emitterMat);
  lowGlow.rotation.x = Math.PI / 2;
  lowGlow.rotation.z = Math.PI / 2 - (arcSpan + 0.06) / 2;
  lowGlow.position.set(0, 0.22, centerZ);
  group.add(lowGlow);

  // Slim beveled vertical tactical ribs (no clunky square pillars)
  for (const frac of [-0.94, -0.48, 0.48, 0.94]) {
    const theta = frac * (arcSpan / 2);
    const px = Math.sin(theta) * (radiusOuter - 0.02);
    const pz = centerZ + Math.cos(theta) * (radiusOuter - 0.02);

    const rib = new THREE.Mesh(geo.rib, geo.frameMat);
    rib.position.set(px, wallHeight / 2, pz);
    rib.rotation.y = theta;
    group.add(rib);

    const railGlow = new THREE.Mesh(geo.ribGlow, mats.emitterMat);
    railGlow.position.set(px, wallHeight / 2, pz);
    railGlow.rotation.y = theta;
    group.add(railGlow);
  }

  // Swept angled side wing deflectors like Free Fire Evolution gloo walls
  for (const s of [-1, 1]) {
    const edgeTheta = s * (arcSpan / 2);
    const ex = Math.sin(edgeTheta) * (radiusOuter + 0.05);
    const ez = centerZ + Math.cos(edgeTheta) * (radiusOuter + 0.05);

    const wing = new THREE.Mesh(geo.wing, mats.shieldMat);
    wing.position.set(ex + s * 0.34, wallHeight * 0.48, ez - 0.28);
    wing.rotation.y = edgeTheta - s * 0.55;
    wing.rotation.z = -s * 0.1;
    group.add(wing);

    const wingEdge = new THREE.Mesh(geo.wingEdge, mats.emitterMat);
    wingEdge.position.set(ex + s * 0.68, wallHeight * 0.48, ez - 0.5);
    wingEdge.rotation.y = edgeTheta - s * 0.55;
    wingEdge.rotation.z = -s * 0.1;
    group.add(wingEdge);
  }

  // Crisp luminous upper crown rail & slender mid accent curve
  const topArch = new THREE.Mesh(geo.topArch, mats.emitterMat);
  topArch.rotation.x = Math.PI / 2;
  topArch.rotation.z = Math.PI / 2 - (arcSpan + 0.06) / 2;
  topArch.position.set(0, wallHeight, centerZ);
  group.add(topArch);

  const midArch = new THREE.Mesh(geo.midArch, geo.frameMat);
  midArch.rotation.x = Math.PI / 2;
  midArch.rotation.z = Math.PI / 2 - (arcSpan + 0.02) / 2;
  midArch.position.set(0, 1.52, centerZ);
  group.add(midArch);

  // Floating luminous central diamond crest medallion
  const centerGem = new THREE.Mesh(geo.crestDiamond, mats.emitterMat);
  centerGem.scale.set(0.85, 1.35, 0.45);
  centerGem.position.set(0, wallHeight + 0.34, centerZ + radiusOuter);
  group.add(centerGem);

  // Sculpted theme-specific crest silhouettes
  if (skin.crest === 'horns') {
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(geo.crestHorn, mats.emitterMat);
      horn.position.set(s * 1.45, wallHeight + 0.45, centerZ + Math.cos(0.35) * radiusOuter);
      horn.rotation.z = -s * 0.56;
      horn.rotation.x = 0.18;
      group.add(horn);
    }
  } else if (skin.crest === 'crown') {
    for (let i = -2; i <= 2; i++) {
      if (i === 0) continue;
      const theta = i * 0.22;
      const sp = new THREE.Mesh(geo.crestCrown, mats.emitterMat);
      sp.position.set(
        Math.sin(theta) * radiusOuter,
        wallHeight + (Math.abs(i) === 1 ? 0.32 : 0.2),
        centerZ + Math.cos(theta) * radiusOuter
      );
      sp.scale.setScalar(Math.abs(i) === 1 ? 1 : 0.78);
      group.add(sp);
    }
  } else if (skin.crest === 'wings') {
    for (const s of [-1, 1]) {
      const topWing = new THREE.Mesh(geo.crestWing, mats.emitterMat);
      topWing.position.set(s * 1.85, wallHeight + 0.26, centerZ + Math.cos(0.45) * radiusOuter);
      topWing.rotation.z = s * 0.32;
      topWing.rotation.y = -s * 0.35;
      group.add(topWing);
    }
  } else if (skin.crest === 'spikes') {
    for (const theta of [-0.54, -0.24, 0.24, 0.54]) {
      const spike = new THREE.Mesh(geo.crestCrown, mats.emitterMat);
      spike.position.set(
        Math.sin(theta) * radiusOuter,
        wallHeight + 0.34,
        centerZ + Math.cos(theta) * radiusOuter
      );
      spike.rotation.z = -theta * 0.6;
      group.add(spike);
    }
  } else {
    for (const theta of [-0.42, 0.42]) {
      const node = new THREE.Mesh(geo.crestDiamond, mats.emitterMat);
      node.scale.setScalar(0.62);
      node.position.set(
        Math.sin(theta) * radiusOuter,
        wallHeight + 0.22,
        centerZ + Math.cos(theta) * radiusOuter
      );
      group.add(node);
    }
  }

  return group;
}

export interface IslandEnvironment {
  colliders: ColliderBox[];
  walkableSurfaces: WalkableSurface[];
  shootableObstacles: THREE.Object3D[];
  zoneMesh: THREE.Mesh;
  oceanMesh: THREE.Mesh;
  barrierBlue?: THREE.Mesh;
  barrierRed?: THREE.Mesh;
  cloudsGroup?: THREE.Group;
  shadowTexture: THREE.CanvasTexture;
  dispose: () => void;
}

function createSkyDome(
  scene: THREE.Scene,
  disposables: { dispose: () => void }[],
  radius = 1350
): THREE.Group {
  const skyGeo = new THREE.SphereGeometry(radius, 40, 22);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x1f5699) },
      midColor: { value: new THREE.Color(0x7cb0d8) },
      horizonColor: { value: new THREE.Color(0xf8cba0) },
      sunDir: { value: new THREE.Vector3(0.56, 0.34, 0.72).normalize() },
      sunColor: { value: new THREE.Color(0xffdfa8) },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      varying vec3 vWorldDir;
      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.22, h));
        col = mix(col, topColor, smoothstep(0.20, 0.82, h));
        // Warm horizon atmospheric haze band
        float haze = exp(-abs(dir.y) * 9.0);
        col = mix(col, horizonColor * 1.08, haze * 0.42);
        // Mie scattering glow + crisp solar disk
        float sunAmt = max(dot(dir, sunDir), 0.0);
        col += sunColor * pow(sunAmt, 7.0) * 0.34;
        col += vec3(1.0, 0.92, 0.72) * pow(sunAmt, 60.0) * 0.45;
        col += vec3(1.0, 0.97, 0.88) * pow(sunAmt, 420.0) * 1.45;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyMesh);
  disposables.push(skyGeo, skyMat);

  // Volumetric layered sunlit cumulus clouds drifting across the sky
  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e4,
    emissive: 0xd9a773,
    emissiveIntensity: 0.14,
    roughness: 0.95,
    metalness: 0,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
  });
  const puffGeo = new THREE.SphereGeometry(1, 10, 7);
  disposables.push(cloudMat, puffGeo);

  let s = 9001;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let c = 0; c < 26; c++) {
    const cluster = new THREE.Group();
    const ang = (c / 26) * Math.PI * 2 + r() * 0.3;
    const dist = radius * (0.24 + r() * 0.48);
    cluster.position.set(Math.cos(ang) * dist, 118 + r() * 72, Math.sin(ang) * dist);
    for (let p = 0; p < 4; p++) {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      m.position.set((p - 1.5) * (20 + r() * 12), (r() - 0.5) * 6, (r() - 0.5) * 14);
      m.scale.set(28 + r() * 18, 7.5 + r() * 5, 18 + r() * 14);
      cluster.add(m);
    }
    cloudsGroup.add(cluster);
  }
  scene.add(cloudsGroup);
  return cloudsGroup;
}

function addRampHelper(
  parent: THREE.Group,
  shootableObstacles: THREE.Object3D[],
  walkableSurfaces: WalkableSurface[],
  disposables: { dispose: () => void }[],
  mat: THREE.Material,
  isSoftwareGl: boolean,
  params: {
    wx: number;
    wy: number;
    wz: number;
    localX: number;
    localZ: number;
    width: number;
    length: number;
    yStart: number;
    yEnd: number;
    axis: 'x' | 'z';
  }
) {
  const { wx, wy, wz, localX, localZ, width, length, yStart, yEnd, axis } = params;
  const rise = yEnd - yStart;
  const slopeLen = Math.hypot(length, rise);
  const angle = Math.atan2(rise, length);

  const geo =
    axis === 'x'
      ? new THREE.BoxGeometry(slopeLen, 0.28, width)
      : new THREE.BoxGeometry(width, 0.28, slopeLen);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(localX, (yStart + yEnd) * 0.5 - 0.14, localZ);
  if (axis === 'x') mesh.rotation.z = angle;
  else mesh.rotation.x = -angle;
  mesh.castShadow = !isSoftwareGl;
  mesh.receiveShadow = true;
  parent.add(mesh);
  shootableObstacles.push(mesh);
  disposables.push(geo);

  const cx = wx + localX;
  const cz = wz + localZ;
  if (axis === 'x') {
    walkableSurfaces.push({
      minX: cx - length * 0.5 - 0.25,
      maxX: cx + length * 0.5 + 0.25,
      minZ: cz - width * 0.5 - 0.2,
      maxZ: cz + width * 0.5 + 0.2,
      axis: 'x',
      yStart: wy + yStart,
      yEnd: wy + yEnd,
    });
  } else {
    walkableSurfaces.push({
      minX: cx - width * 0.5 - 0.2,
      maxX: cx + width * 0.5 + 0.2,
      minZ: cz - length * 0.5 - 0.25,
      maxZ: cz + length * 0.5 + 0.25,
      axis: 'z',
      yStart: wy + yStart,
      yEnd: wy + yEnd,
    });
  }
}

export function createIslandEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): IslandEnvironment {
  const colliders: ColliderBox[] = [];
  const walkableSurfaces: WalkableSurface[] = [];
  const shootableObstacles: THREE.Object3D[] = [];
  const disposables: { dispose: () => void }[] = [];

  const cloudsGroup = createSkyDome(scene, disposables, 1380);

  const shadowTexture = createContactShadowTexture();
  const terrainTex = createTerrainDetailTexture(renderer);
  terrainTex.repeat.set(36, 36);
  const concreteTex = createConcreteTexture(renderer);
  const stuccoCreamTex = createStuccoWallTexture(renderer, '#dfd4bf', 2, 1);
  const stuccoSandTex = createStuccoWallTexture(renderer, '#c9b394', 2, 1);
  const woodPlankTex = createWoodPlankTexture(renderer, 2, 2);
  const roofRedTex = createRoofMetalTexture(renderer, '#8a3d2f', 3, 2);
  const roofSlateTex = createRoofMetalTexture(renderer, '#4a5568', 3, 2);
  const asphaltTex = createAsphaltRoadTexture(renderer, 1, 20);
  const oliveContainerTex = createContainerTexture(renderer, '#3f573a');
  const rustContainerTex = createContainerTexture(renderer, '#8c3b2b');
  const sandContainerTex = createContainerTexture(renderer, '#8c7246');
  const blueContainerTex = createContainerTexture(renderer, '#254c73');

  disposables.push(
    shadowTexture,
    terrainTex,
    concreteTex,
    stuccoCreamTex,
    stuccoSandTex,
    woodPlankTex,
    roofRedTex,
    roofSlateTex,
    asphaltTex,
    oliveContainerTex,
    rustContainerTex,
    sandContainerTex,
    blueContainerTex
  );

  // Massively expanded 980m x 980m high-detail island terrain mesh
  const terrainGeo = new THREE.PlaneGeometry(980, 980, 176, 176);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cWetSand = new THREE.Color(0x9d8458);
  const cSand = new THREE.Color(0xd2bc8d);
  const cGrass = new THREE.Color(0x56773d);
  const cMeadow = new THREE.Color(0x6e8c48);
  const cHill = new THREE.Color(0x3a5230);
  const cRock = new THREE.Color(0x64625d);
  const cRoad = new THREE.Color(0x52565c);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundHeightAt(x, z, 'br');
    posAttr.setY(i, y);

    const dist = Math.hypot(x, z);
    if (y < 0.15) {
      tmpColor.copy(cWetSand);
    } else if (y < 1.15 || dist > 358) {
      const st = THREE.MathUtils.clamp((y - 0.15) / 1.0, 0, 1);
      tmpColor.copy(cWetSand).lerp(cSand, st);
    } else {
      const onRoad =
        Math.abs(x) < 6.4 || Math.abs(z) < 6.4 || Math.abs(Math.abs(x) - Math.abs(z)) < 4.2;
      if (onRoad && dist < 332) {
        tmpColor.copy(cRoad);
      } else {
        const patch = (Math.sin(x * 0.055) * Math.cos(z * 0.048) + 1) * 0.5;
        tmpColor.copy(cGrass).lerp(cMeadow, patch * 0.45);
        const hillT = THREE.MathUtils.clamp((y - 2.4) / 6.0, 0, 1);
        tmpColor.lerp(cHill, hillT * 0.72);
        if (y > 8.0) {
          tmpColor.lerp(cRock, THREE.MathUtils.clamp((y - 8.0) / 3.2, 0, 0.75));
        }
      }
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainTex,
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);
  shootableObstacles.push(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // Realistic coastal tropical ocean shader with animated ripples, turquoise shallows & golden sun glint
  const oceanGeo = new THREE.PlaneGeometry(3600, 3600, 1, 1);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.56, 0.34, 0.72).normalize() },
      uShallowColor: { value: new THREE.Color(0x16a3b5) },
      uDeepColor: { value: new THREE.Color(0x063659) },
      uFoamColor: { value: new THREE.Color(0xeef8fb) },
      uSunColor: { value: new THREE.Color(0xffe6b5) },
      uFogColor: { value: new THREE.Color(0xd4d9d8) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;
      uniform vec3 uSunColor;
      uniform vec3 uFogColor;
      varying vec3 vWorldPos;
      void main() {
        float dist = length(vWorldPos.xz);
        float shallow = 1.0 - smoothstep(355.0, 465.0, dist);
        vec3 baseCol = mix(uDeepColor, uShallowColor, shallow);

        // Layered ripple normal perturbation
        float w1 = sin(vWorldPos.x * 0.08 + uTime * 1.4) * cos(vWorldPos.z * 0.07 - uTime * 1.1);
        float w2 = sin((vWorldPos.x + vWorldPos.z) * 0.14 - uTime * 1.9);
        vec3 n = normalize(vec3((w1 + w2) * 0.055, 1.0, (w1 - w2) * 0.055));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 halfVec = normalize(uSunDir + viewDir);
        float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 4.0);
        float spec = pow(max(dot(n, halfVec), 0.0), 96.0);

        vec3 col = mix(baseCol, vec3(0.45, 0.72, 0.88), fresnel * 0.45);
        col += uSunColor * spec * 1.25;

        // Shoreline animated white foam rings
        float foamBand = smoothstep(388.0, 368.0, dist) * (0.5 + 0.5 * sin(dist * 0.35 - uTime * 2.1));
        col = mix(col, uFoamColor, clamp(foamBand * 0.68, 0.0, 0.75));

        // Match horizon fog seamlessly
        float camDist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-pow(camDist * 0.00118, 2.0));
        col = mix(col, uFogColor, clamp(fogAmt, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = -0.35;
  scene.add(oceanMesh);
  disposables.push(oceanGeo, oceanMat);

  const concreteMat = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.84, metalness: 0.08 });
  const stuccoCreamMat = new THREE.MeshStandardMaterial({ map: stuccoCreamTex, roughness: 0.88, metalness: 0.04 });
  const stuccoSandMat = new THREE.MeshStandardMaterial({ map: stuccoSandTex, roughness: 0.88, metalness: 0.04 });
  const woodPlankMat = new THREE.MeshStandardMaterial({ map: woodPlankTex, roughness: 0.82, metalness: 0.06 });
  const roofRedMat = new THREE.MeshStandardMaterial({ map: roofRedTex, roughness: 0.56, metalness: 0.48 });
  const roofSlateMat = new THREE.MeshStandardMaterial({ map: roofSlateTex, roughness: 0.52, metalness: 0.55 });
  const oliveMat = new THREE.MeshStandardMaterial({ map: oliveContainerTex, roughness: 0.48, metalness: 0.58 });
  const rustMat = new THREE.MeshStandardMaterial({ map: rustContainerTex, roughness: 0.58, metalness: 0.48 });
  const sandMat = new THREE.MeshStandardMaterial({ map: sandContainerTex, roughness: 0.68, metalness: 0.28 });
  const blueMat = new THREE.MeshStandardMaterial({ map: blueContainerTex, roughness: 0.46, metalness: 0.6 });
  const woodCrateMat = new THREE.MeshStandardMaterial({ map: woodPlankTex, color: 0xb98d62, roughness: 0.85 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x353b44, roughness: 0.32, metalness: 0.88 });
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.08,
    metalness: 0.9,
    transparent: true,
    opacity: 0.55,
  });
  disposables.push(
    concreteMat,
    stuccoCreamMat,
    stuccoSandMat,
    woodPlankMat,
    roofRedMat,
    roofSlateMat,
    oliveMat,
    rustMat,
    sandMat,
    blueMat,
    woodCrateMat,
    steelMat,
    windowGlassMat
  );

  const addSolidBox = (
    parent: THREE.Group,
    w: number,
    h: number,
    d: number,
    localX: number,
    localY: number,
    localZ: number,
    mat: THREE.Material,
    worldCenterX: number,
    worldBaseY: number,
    worldCenterZ: number,
    isWalkableTop = false
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(localX, localY, localZ);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    parent.add(mesh);
    shootableObstacles.push(mesh);
    disposables.push(geo);

    const wx = worldCenterX + localX;
    const wy = worldBaseY + localY;
    const wz = worldCenterZ + localZ;
    colliders.push({
      minX: wx - w / 2,
      maxX: wx + w / 2,
      minY: wy - h / 2,
      maxY: wy + h / 2,
      minZ: wz - d / 2,
      maxZ: wz + d / 2,
      mesh,
    });
    if (isWalkableTop) {
      walkableSurfaces.push({
        minX: wx - w / 2 - 0.15,
        maxX: wx + w / 2 + 0.15,
        minZ: wz - d / 2 - 0.15,
        maxZ: wz + d / 2 + 0.15,
        axis: 'flat',
        yStart: wy + h / 2,
        yEnd: wy + h / 2,
      });
    }
  };

  // 1) Climbable 2-Story Tactical House (ground doorway -> walkable stairs -> 2F balcony -> rooftop sniper deck!)
  const addClimbableHouse = (
    cx: number,
    cz: number,
    wallMat: THREE.Material,
    roofMat: THREE.Material
  ) => {
    const baseY = groundHeightAt(cx, cz, 'br');
    const group = new THREE.Group();
    group.position.set(cx, baseY, cz);

    // Ground slab foundation
    const baseGeo = new THREE.BoxGeometry(12.6, 0.35, 10.6);
    const baseMesh = new THREE.Mesh(baseGeo, concreteMat);
    baseMesh.position.set(0, 0.05, 0);
    baseMesh.receiveShadow = true;
    group.add(baseMesh);
    disposables.push(baseGeo);

    // Ground floor walls (open front doorway & rear side exit)
    addSolidBox(group, 12.0, 3.6, 0.55, 0, 1.8, -4.8, wallMat, cx, baseY, cz); // Back wall
    addSolidBox(group, 0.55, 3.6, 9.6, -5.75, 1.8, 0, wallMat, cx, baseY, cz); // Left wall
    addSolidBox(group, 0.55, 3.6, 9.6, 5.75, 1.8, 0, wallMat, cx, baseY, cz); // Right wall
    // Front wall with wide center doorway (gap x in [-2.0, 2.0])
    addSolidBox(group, 3.8, 3.6, 0.55, -3.9, 1.8, 4.8, wallMat, cx, baseY, cz);
    addSolidBox(group, 3.8, 3.6, 0.55, 3.9, 1.8, 4.8, wallMat, cx, baseY, cz);

    // Interior crate cover
    addSolidBox(group, 1.8, 1.4, 1.6, -2.8, 0.7, -1.8, woodCrateMat, cx, baseY, cz, true);

    // 2nd floor walkable slab (y = 3.7m)
    const f2Y = 3.7;
    const slabGeo = new THREE.BoxGeometry(12.4, 0.36, 10.4);
    const slab = new THREE.Mesh(slabGeo, concreteMat);
    slab.position.set(0, f2Y - 0.18, 0);
    slab.castShadow = !isSoftwareGl;
    slab.receiveShadow = true;
    group.add(slab);
    shootableObstacles.push(slab);
    disposables.push(slabGeo);
    walkableSurfaces.push({
      minX: cx - 6.2,
      maxX: cx + 6.2,
      minZ: cz - 5.2,
      maxZ: cz + 5.2,
      axis: 'flat',
      yStart: baseY + f2Y,
      yEnd: baseY + f2Y,
    });

    // 2nd floor sniper parapet walls (waist-high 1.05m so you can peek and shoot down!)
    addSolidBox(group, 12.2, 1.05, 0.45, 0, f2Y + 0.52, 4.85, concreteMat, cx, baseY, cz);
    addSolidBox(group, 12.2, 1.05, 0.45, 0, f2Y + 0.52, -4.85, concreteMat, cx, baseY, cz);
    addSolidBox(group, 0.45, 1.05, 9.6, -5.8, f2Y + 0.52, 0, concreteMat, cx, baseY, cz);
    addSolidBox(group, 0.45, 1.05, 9.6, 5.8, f2Y + 0.52, 0, concreteMat, cx, baseY, cz);

    // Partial roof canopy on the back half so 2F front stays an open sniper balcony!
    const roofY = 6.9;
    addSolidBox(group, 0.42, 3.2, 0.42, -5.6, f2Y + 1.6, -4.6, steelMat, cx, baseY, cz);
    addSolidBox(group, 0.42, 3.2, 0.42, 5.6, f2Y + 1.6, -4.6, steelMat, cx, baseY, cz);
    addSolidBox(group, 0.42, 3.2, 0.42, -5.6, f2Y + 1.6, -0.4, steelMat, cx, baseY, cz);
    addSolidBox(group, 0.42, 3.2, 0.42, 5.6, f2Y + 1.6, -0.4, steelMat, cx, baseY, cz);
    addSolidBox(group, 12.8, 0.34, 5.4, 0, roofY, -2.5, roofMat, cx, baseY, cz, true);

    // Rooftop detail props (AC unit + radio antenna)
    addSolidBox(group, 1.4, 0.9, 1.1, -3.5, roofY + 0.62, -2.8, steelMat, cx, baseY, cz);
    const antGeo = new THREE.CylinderGeometry(0.06, 0.1, 3.6, 6);
    const ant = new THREE.Mesh(antGeo, steelMat);
    ant.position.set(4.8, roofY + 1.8, -3.8);
    group.add(ant);
    disposables.push(antGeo);

    // Exterior walkable Ramp 1: Ground -> 2F Balcony (along left-front side +X -> -X)
    addRampHelper(group, shootableObstacles, walkableSurfaces, disposables, woodPlankMat, isSoftwareGl, {
      wx: cx,
      wy: baseY,
      wz: cz,
      localX: -7.4,
      localZ: 0.4,
      width: 2.3,
      length: 7.4,
      yStart: 0,
      yEnd: f2Y,
      axis: 'z',
    });

    // Ramp 2: 2F Balcony -> Rooftop Sniper Deck (right side)
    addRampHelper(group, shootableObstacles, walkableSurfaces, disposables, steelMat, isSoftwareGl, {
      wx: cx,
      wy: baseY,
      wz: cz,
      localX: 7.2,
      localZ: -2.0,
      width: 2.0,
      length: 6.2,
      yStart: f2Y,
      yEnd: roofY + 0.17,
      axis: 'z',
    });

    // Side balcony landing bridge linking exterior ramps to the 2F slab
    addSolidBox(group, 2.6, 0.3, 3.2, -7.2, f2Y - 0.15, 4.3, steelMat, cx, baseY, cz, true);
    addSolidBox(group, 2.4, 0.3, 3.2, 7.1, f2Y - 0.15, 2.2, steelMat, cx, baseY, cz, true);

    scene.add(group);
  };

  // 2) Climbable Sniper Watchtower (Chòi Bắn Tỉa cao 5.2m leo lên được!)
  const addSniperTower = (cx: number, cz: number, roofMat: THREE.Material) => {
    const baseY = groundHeightAt(cx, cz, 'br');
    const group = new THREE.Group();
    group.position.set(cx, baseY, cz);

    const deckY = 5.2;
    for (const px of [-2.8, 2.8]) {
      for (const pz of [-2.8, 2.8]) {
        addSolidBox(group, 0.55, deckY + 3.0, 0.55, px, (deckY + 3.0) / 2, pz, steelMat, cx, baseY, cz);
      }
    }

    // Elevated sniper platform
    const deckGeo = new THREE.BoxGeometry(6.6, 0.38, 6.6);
    const deck = new THREE.Mesh(deckGeo, woodPlankMat);
    deck.position.set(0, deckY - 0.19, 0);
    deck.castShadow = !isSoftwareGl;
    deck.receiveShadow = true;
    group.add(deck);
    shootableObstacles.push(deck);
    disposables.push(deckGeo);
    walkableSurfaces.push({
      minX: cx - 3.35,
      maxX: cx + 3.35,
      minZ: cz - 3.35,
      maxZ: cz + 3.35,
      axis: 'flat',
      yStart: baseY + deckY,
      yEnd: baseY + deckY,
    });

    // Waist-high parapet railings around the sniper deck (leaving south gap for ramp entry)
    addSolidBox(group, 6.4, 1.0, 0.4, 0, deckY + 0.5, -3.1, concreteMat, cx, baseY, cz);
    addSolidBox(group, 0.4, 1.0, 6.0, -3.1, deckY + 0.5, 0, concreteMat, cx, baseY, cz);
    addSolidBox(group, 0.4, 1.0, 6.0, 3.1, deckY + 0.5, 0, concreteMat, cx, baseY, cz);
    addSolidBox(group, 1.9, 1.0, 0.4, -2.2, deckY + 0.5, 3.1, concreteMat, cx, baseY, cz);
    addSolidBox(group, 1.9, 1.0, 0.4, 2.2, deckY + 0.5, 3.1, concreteMat, cx, baseY, cz);

    // Roof canopy
    addSolidBox(group, 7.2, 0.34, 7.2, 0, deckY + 3.15, 0, roofMat, cx, baseY, cz, true);

    // Long walkable ramp up into the sniper tower (+Z -> deck)
    addRampHelper(group, shootableObstacles, walkableSurfaces, disposables, woodPlankMat, isSoftwareGl, {
      wx: cx,
      wy: baseY,
      wz: cz,
      localX: 0,
      localZ: 7.9,
      width: 2.3,
      length: 9.6,
      yStart: deckY,
      yEnd: 0,
      axis: 'z',
    });

    // Base cover sandbags/barriers
    addSolidBox(group, 4.4, 1.4, 0.6, -5.2, 0.7, 0, concreteMat, cx, baseY, cz);
    addSolidBox(group, 4.4, 1.4, 0.6, 5.2, 0.7, 0, concreteMat, cx, baseY, cz);

    scene.add(group);
  };

  // 3) Climbable 2-Story Container Deck
  const addContainerDeck = (cx: number, cz: number, matA: THREE.Material, matB: THREE.Material) => {
    const baseY = groundHeightAt(cx, cz, 'br');
    const group = new THREE.Group();
    group.position.set(cx, baseY, cz);

    addSolidBox(group, 7.8, 3.0, 3.2, -4.8, 1.5, 0, matA, cx, baseY, cz, true);
    addSolidBox(group, 3.2, 3.0, 7.8, 5.4, 1.5, -2.5, matB, cx, baseY, cz, true);
    addSolidBox(group, 7.4, 2.9, 3.0, -4.8, 4.45, 0, matB, cx, baseY, cz, true);
    addSolidBox(group, 3.0, 1.5, 1.8, 1.2, 0.75, 4.8, woodCrateMat, cx, baseY, cz, true);
    // Steel ramp onto the lower container roof
    addRampHelper(group, shootableObstacles, walkableSurfaces, disposables, steelMat, isSoftwareGl, {
      wx: cx,
      wy: baseY,
      wz: cz,
      localX: 5.4,
      localZ: 4.5,
      width: 2.2,
      length: 6.0,
      yStart: 3.0,
      yEnd: 0,
      axis: 'z',
    });

    scene.add(group);
  };

  // Build all 20 rich POIs across the massive 420m island!
  addSniperTower(0, 0, roofRedMat);
  addClimbableHouse(-24, -18, stuccoCreamMat, roofRedMat);
  addClimbableHouse(24, 20, stuccoSandMat, roofSlateMat);

  addContainerDeck(-115, -72, oliveMat, rustMat);
  addClimbableHouse(-132, -90, stuccoSandMat, roofSlateMat);

  addClimbableHouse(122, -92, stuccoCreamMat, roofRedMat);
  addSniperTower(142, -106, roofSlateMat);

  addSniperTower(108, 108, roofRedMat);
  addClimbableHouse(86, 120, stuccoSandMat, roofSlateMat);

  addClimbableHouse(-112, 106, stuccoCreamMat, roofRedMat);
  addContainerDeck(-92, 126, sandMat, blueMat);

  addContainerDeck(-206, 18, blueMat, rustMat);
  addSniperTower(-184, 38, roofSlateMat);

  addClimbableHouse(204, 14, stuccoCreamMat, roofRedMat);
  addClimbableHouse(182, -14, stuccoSandMat, roofSlateMat);

  addContainerDeck(-14, 206, rustMat, sandMat);
  addSniperTower(14, 192, roofRedMat);

  addClimbableHouse(16, -208, stuccoSandMat, roofSlateMat);
  addSniperTower(-14, -190, roofRedMat);

  addSniperTower(176, 176, roofRedMat);
  addContainerDeck(-186, -158, oliveMat, blueMat);
  addClimbableHouse(184, -172, stuccoCreamMat, roofRedMat);

  // 8 new outer-island compounds
  addContainerDeck(-295, -95, blueMat, sandMat);
  addSniperTower(-272, -112, roofRedMat);
  addClimbableHouse(292, 112, stuccoSandMat, roofRedMat);
  addSniperTower(270, 96, roofSlateMat);
  addContainerDeck(-286, 142, oliveMat, rustMat);
  addClimbableHouse(-262, 160, stuccoCreamMat, roofSlateMat);
  addClimbableHouse(288, -124, stuccoCreamMat, roofRedMat);
  addClimbableHouse(264, -140, stuccoSandMat, roofSlateMat);
  addSniperTower(-16, -318, roofSlateMat);
  addClimbableHouse(12, -304, stuccoCreamMat, roofRedMat);
  addClimbableHouse(18, 316, stuccoSandMat, roofRedMat);
  addSniperTower(-12, 300, roofSlateMat);
  addContainerDeck(-178, 296, sandMat, blueMat);
  addContainerDeck(182, 294, rustMat, oliveMat);

  // Additional field cover walls along highways & tactical ridges
  const fieldCovers = [
    { x: -46, z: -32, w: 4.4, h: 1.7, d: 1.3, mat: concreteMat },
    { x: 46, z: -34, w: 1.3, h: 1.7, d: 4.4, mat: concreteMat },
    { x: -48, z: 42, w: 2.8, h: 1.6, d: 2.8, mat: woodCrateMat },
    { x: 52, z: 44, w: 4.2, h: 1.7, d: 1.3, mat: concreteMat },
    { x: 0, z: -72, w: 6.8, h: 3.0, d: 2.8, mat: rustMat },
    { x: 0, z: 72, w: 6.8, h: 3.0, d: 2.8, mat: oliveMat },
    { x: -78, z: 8, w: 2.8, h: 3.0, d: 6.4, mat: sandMat },
    { x: 78, z: 6, w: 2.8, h: 3.0, d: 6.4, mat: blueMat },
    { x: -32, z: -136, w: 5.0, h: 1.75, d: 1.4, mat: concreteMat },
    { x: 36, z: 140, w: 5.0, h: 1.75, d: 1.4, mat: concreteMat },
    { x: -152, z: -120, w: 6.2, h: 2.8, d: 2.6, mat: blueMat },
    { x: 152, z: -132, w: 6.2, h: 2.8, d: 2.6, mat: rustMat },
    { x: -152, z: 138, w: 6.2, h: 2.8, d: 2.6, mat: oliveMat },
    { x: -232, z: -48, w: 6.2, h: 2.8, d: 2.6, mat: sandMat },
    { x: 238, z: 58, w: 6.2, h: 2.8, d: 2.6, mat: rustMat },
    { x: -236, z: 212, w: 5.6, h: 1.8, d: 1.5, mat: concreteMat },
    { x: 236, z: -214, w: 5.6, h: 1.8, d: 1.5, mat: concreteMat },
    { x: 108, z: -242, w: 6.2, h: 2.8, d: 2.6, mat: blueMat },
    { x: -108, z: 242, w: 6.2, h: 2.8, d: 2.6, mat: oliveMat },
  ];

  for (const spot of fieldCovers) {
    const baseY = groundHeightAt(spot.x, spot.z, 'br');
    const grp = new THREE.Group();
    grp.position.set(spot.x, baseY, spot.z);
    addSolidBox(grp, spot.w, spot.h, spot.d, 0, spot.h / 2, 0, spot.mat, spot.x, baseY, spot.z, true);
    scene.add(grp);
  }

  // Dense Instanced Multi-Tier Trees, Rocks & Grass Tufts across huge 420m island
  const treeCount = 560;
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.46, 3.6, 8);
  trunkGeo.translate(0, 1.8, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3520, roughness: 0.92 });

  const crownGeo = new THREE.ConeGeometry(2.55, 6.2, 8);
  crownGeo.translate(0, 5.2, 0);
  const crownUpperGeo = new THREE.ConeGeometry(1.75, 4.4, 8);
  crownUpperGeo.translate(0, 8.2, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x2c5c28, roughness: 0.84 });

  const trunkInstances = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crownInstances = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  const crownUpperInstances = new THREE.InstancedMesh(crownUpperGeo, crownMat, treeCount);
  trunkInstances.castShadow = !isSoftwareGl;
  crownInstances.castShadow = !isSoftwareGl;
  crownInstances.receiveShadow = true;
  crownUpperInstances.castShadow = !isSoftwareGl;
  crownUpperInstances.receiveShadow = true;

  const rockCount = 210;
  const rockGeo = new THREE.DodecahedronGeometry(1.7, 1);
  rockGeo.translate(0, 0.82, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x67696d, roughness: 0.88, metalness: 0.04 });
  const rockInstances = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rockInstances.castShadow = !isSoftwareGl;
  rockInstances.receiveShadow = true;

  // Ground foliage bush tufts for foreground realism
  const bushCount = 220;
  const bushGeo = new THREE.IcosahedronGeometry(0.75, 0);
  bushGeo.translate(0, 0.35, 0);
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x3b6e2f, roughness: 0.9 });
  const bushInstances = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
  bushInstances.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let seed = 2026;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  let placedTrees = 0;
  let attempts = 0;
  while (placedTrees < treeCount && attempts < 4500) {
    attempts++;
    const angle = rand() * Math.PI * 2;
    const radius = 32 + Math.pow(rand(), 0.7) * 320;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;

    if (Math.abs(tx) < 11 || Math.abs(tz) < 11) continue;
    let tooClose = false;
    for (const lm of LANDMARKS) {
      if (Math.hypot(tx - lm.x, tz - lm.z) < 30) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;
    const ty = groundHeightAt(tx, tz, 'br');
    if (ty < 1.1) continue;

    const scale = 0.85 + rand() * 0.78;
    dummy.position.set(tx, ty - 0.12, tz);
    dummy.rotation.set((rand() - 0.5) * 0.05, rand() * Math.PI * 2, (rand() - 0.5) * 0.05);
    dummy.scale.set(scale, scale * (0.9 + rand() * 0.25), scale);
    dummy.updateMatrix();

    trunkInstances.setMatrixAt(placedTrees, dummy.matrix);
    crownInstances.setMatrixAt(placedTrees, dummy.matrix);
    crownUpperInstances.setMatrixAt(placedTrees, dummy.matrix);
    const gShift = 0.78 + rand() * 0.4;
    tint.setRGB(0.86 * gShift, 1.04 * gShift, 0.82 * gShift);
    crownInstances.setColorAt(placedTrees, tint);
    crownUpperInstances.setColorAt(placedTrees, tint);

    colliders.push({
      minX: tx - 0.5 * scale,
      maxX: tx + 0.5 * scale,
      minY: ty,
      maxY: ty + 3.4 * scale,
      minZ: tz - 0.5 * scale,
      maxZ: tz + 0.5 * scale,
    });
    placedTrees++;
  }
  trunkInstances.count = placedTrees;
  crownInstances.count = placedTrees;
  crownUpperInstances.count = placedTrees;
  trunkInstances.instanceMatrix.needsUpdate = true;
  crownInstances.instanceMatrix.needsUpdate = true;
  crownUpperInstances.instanceMatrix.needsUpdate = true;
  if (crownInstances.instanceColor) crownInstances.instanceColor.needsUpdate = true;
  if (crownUpperInstances.instanceColor) crownUpperInstances.instanceColor.needsUpdate = true;
  trunkInstances.computeBoundingSphere();
  crownInstances.computeBoundingSphere();
  crownUpperInstances.computeBoundingSphere();
  scene.add(trunkInstances, crownInstances, crownUpperInstances);
  shootableObstacles.push(trunkInstances);
  disposables.push(trunkGeo, trunkMat, crownGeo, crownUpperGeo, crownMat);

  let placedRocks = 0;
  for (let i = 0; i < rockCount; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 34 + rand() * 328;
    const rx = Math.cos(angle) * radius;
    const rz = Math.sin(angle) * radius;
    const ry = groundHeightAt(rx, rz, 'br');
    const sx = 0.95 + rand() * 1.45;
    const sy = 0.78 + rand() * 1.1;
    const sz = 0.95 + rand() * 1.45;

    dummy.position.set(rx, ry - 0.25, rz);
    dummy.rotation.set(rand() * 0.3, rand() * Math.PI * 2, rand() * 0.3);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockInstances.setMatrixAt(placedRocks, dummy.matrix);
    const shade = 0.74 + rand() * 0.38;
    tint.setRGB(shade, shade * 0.98, shade * 1.03);
    rockInstances.setColorAt(placedRocks, tint);
    if (ry > 0.3) {
      colliders.push({
        minX: rx - 1.3 * sx,
        maxX: rx + 1.3 * sx,
        minY: ry - 0.3,
        maxY: ry + 1.9 * sy,
        minZ: rz - 1.3 * sz,
        maxZ: rz + 1.3 * sz,
      });
    }
    placedRocks++;
  }
  rockInstances.instanceMatrix.needsUpdate = true;
  if (rockInstances.instanceColor) rockInstances.instanceColor.needsUpdate = true;
  rockInstances.computeBoundingSphere();
  scene.add(rockInstances);
  shootableObstacles.push(rockInstances);
  disposables.push(rockGeo, rockMat);

  let placedBushes = 0;
  for (let i = 0; i < bushCount; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 22 + rand() * 320;
    const bx = Math.cos(angle) * radius;
    const bz = Math.sin(angle) * radius;
    if (Math.abs(bx) < 9 || Math.abs(bz) < 9) continue;
    const by = groundHeightAt(bx, bz, 'br');
    if (by < 1.15) continue;
    const bs = 0.75 + rand() * 0.9;
    dummy.position.set(bx, by - 0.1, bz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(bs * 1.25, bs * 0.72, bs * 1.25);
    dummy.updateMatrix();
    bushInstances.setMatrixAt(placedBushes, dummy.matrix);
    const bt = 0.8 + rand() * 0.42;
    tint.setRGB(0.88 * bt, 1.06 * bt, 0.78 * bt);
    bushInstances.setColorAt(placedBushes, tint);
    placedBushes++;
  }
  bushInstances.count = placedBushes;
  bushInstances.instanceMatrix.needsUpdate = true;
  if (bushInstances.instanceColor) bushInstances.instanceColor.needsUpdate = true;
  bushInstances.computeBoundingSphere();
  scene.add(bushInstances);
  disposables.push(bushGeo, bushMat);

  const zoneGeo = new THREE.CylinderGeometry(1, 1, 140, 48, 1, true);
  const zoneMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const zoneMesh = new THREE.Mesh(zoneGeo, zoneMat);
  zoneMesh.position.y = 56;
  scene.add(zoneMesh);
  disposables.push(zoneGeo, zoneMat);

  return {
    colliders,
    walkableSurfaces,
    shootableObstacles,
    zoneMesh,
    oceanMesh,
    cloudsGroup,
    shadowTexture,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

/**
 * Upgraded Free Fire-style Clash Squad (Tử Chiến 4v4) Tactical Arena
 * Features a climbable Central 2-Story Sniper Balcony, side container alleys & glowing Buy Phase barriers!
 */
export function createClashSquadArena(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): IslandEnvironment {
  const colliders: ColliderBox[] = [];
  const walkableSurfaces: WalkableSurface[] = [];
  const shootableObstacles: THREE.Object3D[] = [];
  const disposables: { dispose: () => void }[] = [];

  const cloudsGroup = createSkyDome(scene, disposables, 420);

  const shadowTexture = createContactShadowTexture();
  const concreteTex = createConcreteTexture(renderer);
  const stuccoTex = createStuccoWallTexture(renderer, '#d7cbb5', 2, 1);
  const woodTex = createWoodPlankTexture(renderer, 2, 2);
  const blueTex = createContainerTexture(renderer, '#1d4ed8');
  const redTex = createContainerTexture(renderer, '#b91c1c');
  const sandTex = createContainerTexture(renderer, '#a1865e');
  const roofTex = createRoofMetalTexture(renderer, '#475569', 3, 2);
  disposables.push(shadowTexture, concreteTex, stuccoTex, woodTex, blueTex, redTex, sandTex, roofTex);

  const floorGeo = new THREE.PlaneGeometry(CS_ARENA_HALF_W * 2 + 12, CS_ARENA_HALF_L * 2 + 12);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    map: concreteTex,
    color: 0x9aa0a8,
    roughness: 0.88,
    metalness: 0.06,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.receiveShadow = true;
  scene.add(floor);
  shootableObstacles.push(floor);
  disposables.push(floorGeo, floorMat);

  const wallMat = new THREE.MeshStandardMaterial({ map: stuccoTex, roughness: 0.86 });
  const blueMat = new THREE.MeshStandardMaterial({ map: blueTex, roughness: 0.45, metalness: 0.55 });
  const redMat = new THREE.MeshStandardMaterial({ map: redTex, roughness: 0.45, metalness: 0.55 });
  const sandMat = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.65, metalness: 0.25 });
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.82 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.55, metalness: 0.5 });
  disposables.push(wallMat, blueMat, redMat, sandMat, woodMat, steelMat, roofMat);

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    walkable = false
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    scene.add(mesh);
    shootableObstacles.push(mesh);
    disposables.push(geo);
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y - h / 2,
      maxY: y + h / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      mesh,
    });
    if (walkable) {
      walkableSurfaces.push({
        minX: x - w / 2 - 0.15,
        maxX: x + w / 2 + 0.15,
        minZ: z - d / 2 - 0.15,
        maxZ: z + d / 2 + 0.15,
        axis: 'flat',
        yStart: y + h / 2,
        yEnd: y + h / 2,
      });
    }
  };

  // Perimeter Walls
  addBox(CS_ARENA_HALF_W * 2 + 2, 6.2, 1.5, 0, 3.1, -CS_ARENA_HALF_L, wallMat);
  addBox(CS_ARENA_HALF_W * 2 + 2, 6.2, 1.5, 0, 3.1, CS_ARENA_HALF_L, wallMat);
  addBox(1.5, 6.2, CS_ARENA_HALF_L * 2, -CS_ARENA_HALF_W, 3.1, 0, wallMat);
  addBox(1.5, 6.2, CS_ARENA_HALF_L * 2, CS_ARENA_HALF_W, 3.1, 0, wallMat);

  // Team Spawn Shields
  addBox(8.5, 2.2, 1.2, -11, 1.1, 31, blueMat);
  addBox(8.5, 2.2, 1.2, 11, 1.1, 31, blueMat);
  addBox(8.5, 2.2, 1.2, -11, 1.1, -31, redMat);
  addBox(8.5, 2.2, 1.2, 11, 1.1, -31, redMat);

  // Central Climbable 2-Story Sniper Platform (Clock Tower style!)
  const grp = new THREE.Group();
  scene.add(grp);
  const deckY = 3.4;
  // Support pillars
  for (const px of [-5.5, 5.5]) {
    for (const pz of [-5.5, 5.5]) {
      addBox(0.8, deckY, 0.8, px, deckY / 2, pz, steelMat);
    }
  }
  addBox(12.2, 0.4, 12.2, 0, deckY - 0.2, 0, wallMat, true);
  // Side parapet walls (peek cover!)
  addBox(0.45, 1.0, 11.6, -5.85, deckY + 0.5, 0, wallMat);
  addBox(0.45, 1.0, 11.6, 5.85, deckY + 0.5, 0, wallMat);
  // Center crate on sniper deck
  addBox(2.2, 1.2, 1.6, 0, deckY + 0.6, 0, woodMat, true);
  // Overhead steel pergola frame
  addBox(13.2, 0.35, 3.6, 0, deckY + 3.4, 0, roofMat, true);

  // Dual symmetric ramps from Blue (+Z) and Red (-Z) up onto the central deck
  addRampHelper(grp, shootableObstacles, walkableSurfaces, disposables, woodMat, isSoftwareGl, {
    wx: 0,
    wy: 0,
    wz: 0,
    localX: 0,
    localZ: 9.8,
    width: 3.4,
    length: 7.6,
    yStart: deckY,
    yEnd: 0,
    axis: 'z',
  });
  addRampHelper(grp, shootableObstacles, walkableSurfaces, disposables, woodMat, isSoftwareGl, {
    wx: 0,
    wy: 0,
    wz: 0,
    localX: 0,
    localZ: -9.8,
    width: 3.4,
    length: 7.6,
    yStart: 0,
    yEnd: deckY,
    axis: 'z',
  });

  // Side Container Alleys (walkable tops!)
  addBox(3.4, 3.0, 10.5, -21, 1.5, 0, blueMat, true);
  addBox(3.4, 3.0, 10.5, 21, 1.5, 0, redMat, true);
  addBox(2.2, 1.6, 2.2, -13, 0.8, 17, woodMat, true);
  addBox(2.2, 1.6, 2.2, 13, 0.8, 17, woodMat, true);
  addBox(2.2, 1.6, 2.2, -13, 0.8, -17, woodMat, true);
  addBox(2.2, 1.6, 2.2, 13, 0.8, -17, woodMat, true);
  addBox(5.2, 1.6, 1.2, -29, 0.8, 16, sandMat);
  addBox(5.2, 1.6, 1.2, 29, 0.8, -16, sandMat);

  // Glowing Buy-Phase Barriers (just like Free Fire Clash Squad!)
  const barrierGeo = new THREE.PlaneGeometry(CS_ARENA_HALF_W * 2, 5.2);
  const barrierBlueMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const barrierRedMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const barrierBlue = new THREE.Mesh(barrierGeo, barrierBlueMat);
  barrierBlue.position.set(0, 2.6, 24);
  barrierBlue.visible = false;
  scene.add(barrierBlue);

  const barrierRed = new THREE.Mesh(barrierGeo, barrierRedMat);
  barrierRed.position.set(0, 2.6, -24);
  barrierRed.visible = false;
  scene.add(barrierRed);
  disposables.push(barrierGeo, barrierBlueMat, barrierRedMat);

  // Team Floor Painted Strips
  const stripeBlue = new THREE.Mesh(
    new THREE.PlaneGeometry(CS_ARENA_HALF_W * 1.9, 10),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.16 })
  );
  stripeBlue.rotation.x = -Math.PI / 2;
  stripeBlue.position.set(0, 0.02, 41);
  scene.add(stripeBlue);
  disposables.push(stripeBlue.geometry, stripeBlue.material);

  const stripeRed = new THREE.Mesh(
    new THREE.PlaneGeometry(CS_ARENA_HALF_W * 1.9, 10),
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.16 })
  );
  stripeRed.rotation.x = -Math.PI / 2;
  stripeRed.position.set(0, 0.02, -41);
  scene.add(stripeRed);
  disposables.push(stripeRed.geometry, stripeRed.material);

  // Zone Ring Mesh
  const zoneGeo = new THREE.CylinderGeometry(1, 1, 30, 40, 1, true);
  const zoneMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const zoneMesh = new THREE.Mesh(zoneGeo, zoneMat);
  zoneMesh.position.y = 14;
  scene.add(zoneMesh);
  disposables.push(zoneGeo, zoneMat);

  const oceanMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(420, 420),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 })
  );
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.y = -0.25;
  scene.add(oceanMesh);
  disposables.push(oceanMesh.geometry, oceanMesh.material);

  return {
    colliders,
    walkableSurfaces,
    shootableObstacles,
    zoneMesh,
    oceanMesh,
    barrierBlue,
    barrierRed,
    cloudsGroup,
    shadowTexture,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

/**
 * Free Fire Lone Wolf (Lang Chiến 1v1) Iron-Cage Duel Arena
 */
export function createLoneWolfArena(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): IslandEnvironment {
  const colliders: ColliderBox[] = [];
  const walkableSurfaces: WalkableSurface[] = [];
  const shootableObstacles: THREE.Object3D[] = [];
  const disposables: { dispose: () => void }[] = [];

  const cloudsGroup = createSkyDome(scene, disposables, 320);

  const shadowTexture = createContactShadowTexture();
  const concreteTex = createConcreteTexture(renderer);
  const orangeTex = createContainerTexture(renderer, '#c2410c');
  const darkTex = createContainerTexture(renderer, '#1f2937');
  const woodTex = createWoodPlankTexture(renderer, 2, 2);
  disposables.push(shadowTexture, concreteTex, orangeTex, darkTex, woodTex);

  const floorGeo = new THREE.PlaneGeometry(LW_ARENA_HALF_W * 2 + 8, LW_ARENA_HALF_L * 2 + 8);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    map: concreteTex,
    color: 0x8d959e,
    roughness: 0.85,
    metalness: 0.1,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.receiveShadow = true;
  scene.add(floor);
  shootableObstacles.push(floor);
  disposables.push(floorGeo, floorMat);

  const wallMat = new THREE.MeshStandardMaterial({ map: darkTex, roughness: 0.45, metalness: 0.72 });
  const orangeMat = new THREE.MeshStandardMaterial({ map: orangeTex, roughness: 0.48, metalness: 0.52 });
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.82 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3f4752, roughness: 0.35, metalness: 0.88 });
  disposables.push(wallMat, orangeMat, woodMat, steelMat);

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    walkable = false
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    scene.add(mesh);
    shootableObstacles.push(mesh);
    disposables.push(geo);
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y - h / 2,
      maxY: y + h / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      mesh,
    });
    if (walkable) {
      walkableSurfaces.push({
        minX: x - w / 2 - 0.15,
        maxX: x + w / 2 + 0.15,
        minZ: z - d / 2 - 0.15,
        maxZ: z + d / 2 + 0.15,
        axis: 'flat',
        yStart: y + h / 2,
        yEnd: y + h / 2,
      });
    }
  };

  // Iron-cage perimeter walls
  addBox(LW_ARENA_HALF_W * 2 + 1.5, 5.2, 1.2, 0, 2.6, -LW_ARENA_HALF_L, wallMat);
  addBox(LW_ARENA_HALF_W * 2 + 1.5, 5.2, 1.2, 0, 2.6, LW_ARENA_HALF_L, wallMat);
  addBox(1.2, 5.2, LW_ARENA_HALF_L * 2, -LW_ARENA_HALF_W, 2.6, 0, wallMat);
  addBox(1.2, 5.2, LW_ARENA_HALF_L * 2, LW_ARENA_HALF_W, 2.6, 0, wallMat);

  // Glowing Arena Top Trim
  const neonMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const trimGeo = new THREE.BoxGeometry(LW_ARENA_HALF_W * 2, 0.18, 0.2);
  const t1 = new THREE.Mesh(trimGeo, neonMat);
  t1.position.set(0, 5.25, -LW_ARENA_HALF_L + 0.65);
  const t2 = new THREE.Mesh(trimGeo, neonMat);
  t2.position.set(0, 5.25, LW_ARENA_HALF_L - 0.65);
  scene.add(t1, t2);
  disposables.push(neonMat, trimGeo);

  // Iconic Lone Wolf duel layout: mirrored side containers, central peek crate, elevated side ramp boxes
  addBox(3.0, 2.6, 8.2, -10.5, 1.3, 0, orangeMat, true);
  addBox(3.0, 2.6, 8.2, 10.5, 1.3, 0, orangeMat, true);
  addBox(3.6, 1.7, 2.2, 0, 0.85, 0, woodMat, true);
  addBox(2.2, 1.5, 2.2, -6.2, 0.75, 12, woodMat, true);
  addBox(2.2, 1.5, 2.2, 6.2, 0.75, -12, woodMat, true);

  // Small walkable sniper ramps up to the side orange containers
  const grp = new THREE.Group();
  scene.add(grp);
  addRampHelper(grp, shootableObstacles, walkableSurfaces, disposables, steelMat, isSoftwareGl, {
    wx: 0,
    wy: 0,
    wz: 0,
    localX: -10.5,
    localZ: 7.4,
    width: 2.2,
    length: 6.4,
    yStart: 2.6,
    yEnd: 0,
    axis: 'z',
  });
  addRampHelper(grp, shootableObstacles, walkableSurfaces, disposables, steelMat, isSoftwareGl, {
    wx: 0,
    wy: 0,
    wz: 0,
    localX: 10.5,
    localZ: -7.4,
    width: 2.2,
    length: 6.4,
    yStart: 0,
    yEnd: 2.6,
    axis: 'z',
  });

  // Weapon-pick phase barriers
  const bGeo = new THREE.PlaneGeometry(LW_ARENA_HALF_W * 2, 4.4);
  const bBlueMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const bRedMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const barrierBlue = new THREE.Mesh(bGeo, bBlueMat);
  barrierBlue.position.set(0, 2.2, 14);
  barrierBlue.visible = false;
  scene.add(barrierBlue);
  const barrierRed = new THREE.Mesh(bGeo, bRedMat);
  barrierRed.position.set(0, 2.2, -14);
  barrierRed.visible = false;
  scene.add(barrierRed);
  disposables.push(bGeo, bBlueMat, bRedMat);

  const zoneGeo = new THREE.CylinderGeometry(1, 1, 24, 36, 1, true);
  const zoneMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const zoneMesh = new THREE.Mesh(zoneGeo, zoneMat);
  zoneMesh.position.y = 12;
  scene.add(zoneMesh);
  disposables.push(zoneGeo, zoneMat);

  const oceanMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(320, 320),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.92 })
  );
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.y = -0.25;
  scene.add(oceanMesh);
  disposables.push(oceanMesh.geometry, oceanMesh.material);

  return {
    colliders,
    walkableSurfaces,
    shootableObstacles,
    zoneMesh,
    oceanMesh,
    barrierBlue,
    barrierRed,
    cloudsGroup,
    shadowTexture,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function getTeamSpawnPoint(team: TeamSide, slotIndex: number, mode: GameMode = 'cs'): { x: number; z: number; yaw: number } {
  if (mode === 'lw') {
    return team === 'blue' ? { x: 0, z: 21, yaw: Math.PI } : { x: 0, z: -21, yaw: 0 };
  }
  const xs = [-10, -3.5, 3.5, 10];
  const x = xs[slotIndex % xs.length];
  if (team === 'blue') return { x, z: 40, yaw: Math.PI };
  return { x, z: -40, yaw: 0 };
}
