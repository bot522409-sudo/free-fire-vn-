import * as THREE from 'three';
import type { GlooSkinDef } from './skins.ts';

function applyTextureQuality(tex: THREE.CanvasTexture, renderer: THREE.WebGLRenderer, repeatX = 1, repeatY = 1) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

export function createTerrainDetailTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#9aa38a';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 3.5;
    const shade = 128 + Math.floor(Math.random() * 58);
    ctx.fillStyle = `rgba(${shade}, ${shade + 8}, ${shade - 10}, 0.22)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(62, 82, 48, 0.25)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 4, y - 4 - Math.random() * 4);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  return applyTextureQuality(tex, renderer, 56, 56);
}

export function createContainerTexture(renderer: THREE.WebGLRenderer, baseHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, 0, 5, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(x + 6, 0, 3, 256);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(0, 114, 256, 18);

  ctx.strokeStyle = 'rgba(0,0,0,0.38)';
  ctx.lineWidth = 12;
  ctx.strokeRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  return applyTextureQuality(tex, renderer, 1, 1);
}

export function createConcreteTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7c8085';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 100 + Math.floor(Math.random() * 45);
    ctx.fillStyle = `rgba(${v},${v},${v},0.25)`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(30,32,36,0.32)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  return applyTextureQuality(tex, renderer, 2, 2);
}

export function createTacticalWeaveTexture(renderer?: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#cfcfd4';
  ctx.fillRect(0, 0, 512, 512);

  // Fine carbon-kevlar ripstop weave
  for (let y = 0; y < 512; y += 8) {
    for (let x = 0; x < 512; x += 8) {
      const checker = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = checker ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.26)';
      ctx.fillRect(x, y, 4, 8);
      ctx.fillStyle = checker ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.12)';
      ctx.fillRect(x + 4, y, 4, 8);
    }
  }

  // Ballistic armor panel seam grid & subtle stitching
  ctx.strokeStyle = 'rgba(20,24,30,0.42)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.26)';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1.5;
  for (let i = 8; i < 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Micro-surface wear & brushed highlights
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = Math.random() > 0.45 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3 + Math.random() * 4, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  if (renderer) return applyTextureQuality(tex, renderer, 3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

export function createArmorBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);

  // Recessed tactical plate lines + chamfered edges
  ctx.strokeStyle = '#2d2d2d';
  ctx.lineWidth = 6;
  for (let y = 64; y < 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    ctx.strokeStyle = '#b4b4b4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y + 4);
    ctx.lineTo(512, y + 4);
    ctx.stroke();
    ctx.strokeStyle = '#2d2d2d';
    ctx.lineWidth = 6;
  }

  // Rivets & hex embossing
  for (let y = 0; y < 512; y += 32) {
    for (let x = 0; x < 512; x += 32) {
      if ((x + y) % 64 === 0) {
        ctx.fillStyle = '#b8b8b8';
        ctx.fillRect(x, y, 8, 8);
      } else {
        ctx.fillStyle = '#626262';
        ctx.beginPath();
        ctx.arc(x + 16, y + 16, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

export function createWeaponFinishTexture(renderer?: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dcdce0';
  ctx.fillRect(0, 0, 512, 512);

  // Brushed anodized titanium streaks
  for (let y = 0; y < 512; y += 2) {
    const shade = 200 + Math.floor((Math.random() - 0.5) * 44);
    ctx.fillStyle = `rgba(${shade},${shade},${shade + 4},0.35)`;
    ctx.fillRect(0, y, 512, 2);
  }

  // Diagonal precision milling lines
  for (let i = -512; i < 1024; i += 14) {
    ctx.strokeStyle = i % 28 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 512, 512);
    ctx.stroke();
  }

  // Engraved panel borders & fastener dots
  ctx.strokeStyle = 'rgba(0,0,0,0.32)';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 472, 472);
  ctx.strokeStyle = 'rgba(255,255,255,0.38)';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, 460, 460);

  for (const [rx, ry] of [
    [40, 40],
    [472, 40],
    [40, 472],
    [472, 472],
    [256, 40],
    [256, 472],
  ]) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(rx, ry, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  if (renderer) return applyTextureQuality(tex, renderer, 2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

const glooTexCache = new Map<string, THREE.CanvasTexture>();

export function createGlooHexTexture(
  renderer: THREE.WebGLRenderer,
  topHex = '#bae6fd',
  midHex = '#38bdf8',
  botHex = '#0369a1',
  pattern: GlooSkinDef['pattern'] = 'hex'
): THREE.CanvasTexture {
  const cacheKey = `${pattern}|${topHex}|${midHex}|${botHex}`;
  const cached = glooTexCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Deep translucent crystalline base gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.28, midHex);
  grad.addColorStop(0.82, botHex);
  grad.addColorStop(1, '#0b1120');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle radial core luminance like high-tier Free Fire gloo skins
  const coreGlow = ctx.createRadialGradient(256, 220, 18, 256, 220, 240);
  coreGlow.addColorStop(0, 'rgba(255,255,255,0.42)');
  coreGlow.addColorStop(0.45, 'rgba(255,255,255,0.12)');
  coreGlow.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = coreGlow;
  ctx.fillRect(0, 0, 512, 512);

  // Crisp subtle tech honeycomb backdrop across every pattern for unified crystal feel
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.6;
  const hexSize = 26;
  const hexH = hexSize * Math.sqrt(3);
  for (let row = -1; row < 14; row++) {
    for (let col = -1; col < 15; col++) {
      const cx = col * hexSize * 1.5;
      const cy = row * hexH + (col % 2 === 0 ? 0 : hexH / 2);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 3) * i;
        const px = cx + hexSize * Math.cos(ang);
        const py = cy + hexSize * Math.sin(ang);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  // Deterministic pseudo-random helper so skins always look crisp and curated
  let seed = 42 + cacheKey.length * 17;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  if (pattern === 'dragon' || pattern === 'cobra') {
    // Sleek overlapping metallic dragon scales
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 2.6;
    for (let y = 0; y < 560; y += 38) {
      const shift = (Math.floor(y / 38) % 2) * 28;
      for (let x = -28; x < 560; x += 56) {
        const sg = ctx.createRadialGradient(x + shift, y - 6, 2, x + shift, y, 28);
        sg.addColorStop(0, 'rgba(255,255,255,0.2)');
        sg.addColorStop(1, 'rgba(0,0,0,0.34)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(x + shift, y, 28, 0, Math.PI, false);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (pattern === 'sakura') {
    // Graceful sakura petals & luminous swirl arcs
    ctx.strokeStyle = 'rgba(255,228,236,0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 256, 150, -0.8, 2.2);
    ctx.stroke();
    for (let i = 0; i < 48; i++) {
      const px = rand() * 512;
      const py = rand() * 512;
      const r = 7 + rand() * 14;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rand() * Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,235,242,0.88)' : 'rgba(251,113,133,0.78)';
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(256, 240);
    for (let p = 0; p < 5; p++) {
      ctx.rotate((Math.PI * 2) / 5);
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath();
      ctx.ellipse(0, -56, 22, 48, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (pattern === 'lava' || pattern === 'obsidian') {
    // Cracked dark basalt plate with razor-sharp glowing magma veins
    ctx.fillStyle = pattern === 'obsidian' ? 'rgba(8,10,16,0.72)' : 'rgba(24,12,10,0.62)';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = midHex;
    ctx.lineWidth = 8;
    const drawVein = (sx: number, sy: number, segs: number) => {
      let lx = sx;
      let ly = sy;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      for (let s = 0; s < segs; s++) {
        lx += (rand() - 0.5) * 95;
        ly += (rand() - 0.35) * 85;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    };
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 14; i++) drawVein(rand() * 512, rand() * 512, 5);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 10; i++) drawVein(rand() * 512, rand() * 512, 4);
  } else if (pattern === 'volt' || pattern === 'cyber') {
    // Sharp angular cyber circuit + bright electric bolts
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 2.2;
    for (let i = 64; i < 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
    }
    for (let b = 0; b < 6; b++) {
      let x = 44 + b * 82;
      let y = 0;
      ctx.strokeStyle = topHex;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      while (y < 512) {
        x += (rand() - 0.5) * 44;
        y += 42 + rand() * 30;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  } else if (pattern === 'angel' || pattern === 'gold' || pattern === 'moon') {
    // Radiant symmetrical crest rays
    ctx.strokeStyle = 'rgba(255,255,255,0.52)';
    ctx.lineWidth = 3.5;
    for (let r = 0; r < 16; r++) {
      const ang = (Math.PI * 2 * r) / 16;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(ang) * 76, 232 + Math.sin(ang) * 76);
      ctx.lineTo(256 + Math.cos(ang) * 240, 232 + Math.sin(ang) * 240);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(256, 232, 118, 0, Math.PI * 2);
    ctx.stroke();
    if (pattern === 'moon') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(240, 232, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = botHex;
      ctx.beginPath();
      ctx.arc(272, 218, 64, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // High-contrast crystalline honeycomb facets
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 3.2;
    const size = 34;
    const h = size * Math.sqrt(3);
    for (let row = -1; row < 12; row++) {
      for (let col = -1; col < 12; col++) {
        const cx = col * size * 1.5;
        const cy = row * h + (col % 2 === 0 ? 0 : h / 2);
        ctx.fillStyle = (row + col) % 3 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.06)';
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI / 3) * i;
          const px = cx + size * Math.cos(ang);
          const py = cy + size * Math.sin(ang);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  // Bold sculpted central tactical shield / diamond crest for instant Free Fire readability
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(256, 108);
  ctx.lineTo(356, 178);
  ctx.lineTo(332, 316);
  ctx.lineTo(256, 392);
  ctx.lineTo(180, 316);
  ctx.lineTo(156, 178);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = topHex;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Diagonal glossy glass specular sheen bands
  const sheen = ctx.createLinearGradient(0, 0, 512, 512);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.28, 'rgba(255,255,255,0.28)');
  sheen.addColorStop(0.36, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.65, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(0.72, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 512, 512);

  // Dark metallic outer armor border + bright inner rim highlight
  ctx.strokeStyle = 'rgba(10, 15, 28, 0.85)';
  ctx.lineWidth = 26;
  ctx.strokeRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 476, 476);

  // Luminous upper edge energy crest bar
  const barGrad = ctx.createLinearGradient(0, 0, 0, 62);
  barGrad.addColorStop(0, 'rgba(255,255,255,0.82)');
  barGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = barGrad;
  ctx.fillRect(0, 0, 512, 62);

  const tex = new THREE.CanvasTexture(canvas);
  const finalTex = applyTextureQuality(tex, renderer, 1, 1);
  glooTexCache.set(cacheKey, finalTex);
  return finalTex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.65)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createStuccoWallTexture(
  renderer: THREE.WebGLRenderer,
  baseHex = '#dfd7c8',
  repeatX = 2,
  repeatY = 1
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle plaster grain & weathering streaks
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const light = Math.random() > 0.5;
    ctx.fillStyle = light ? 'rgba(255,255,255,0.08)' : 'rgba(42,36,28,0.09)';
    ctx.fillRect(x, y, 2 + Math.random() * 4, 2 + Math.random() * 3);
  }

  // Lower wall dirt gradient (realistic ground splash)
  const dirt = ctx.createLinearGradient(0, 340, 0, 512);
  dirt.addColorStop(0, 'rgba(54,48,38,0)');
  dirt.addColorStop(1, 'rgba(44,38,30,0.34)');
  ctx.fillStyle = dirt;
  ctx.fillRect(0, 340, 512, 172);

  // Horizontal masonry courses & subtle hairline seams
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  return applyTextureQuality(tex, renderer, repeatX, repeatY);
}

export function createWoodPlankTexture(renderer: THREE.WebGLRenderer, repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7c5536';
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  for (let y = 0; y < 512; y += plankH) {
    const shade = (Math.random() - 0.5) * 26;
    ctx.fillStyle = `rgb(${Math.round(124 + shade)}, ${Math.round(85 + shade * 0.7)}, ${Math.round(54 + shade * 0.5)})`;
    ctx.fillRect(0, y + 1, 512, plankH - 2);

    // Wood grain lines
    for (let g = 0; g < 18; g++) {
      ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(48,28,14,0.22)' : 'rgba(205,160,110,0.12)';
      ctx.lineWidth = 1.5;
      const gy = y + 4 + Math.random() * (plankH - 8);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, gy + (Math.random() - 0.5) * 6, 340, gy + (Math.random() - 0.5) * 6, 512, gy);
      ctx.stroke();
    }

    // Plank seam
    ctx.fillStyle = 'rgba(26,14,8,0.55)';
    ctx.fillRect(0, y, 512, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  return applyTextureQuality(tex, renderer, repeatX, repeatY);
}

export function createRoofMetalTexture(
  renderer: THREE.WebGLRenderer,
  baseHex = '#52606d',
  repeatX = 3,
  repeatY = 2
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, 0, 6, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.fillRect(x + 7, 0, 4, 256);
  }

  // Slight rust speckles for weathered realism
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = Math.random() > 0.35 ? 'rgba(120,62,28,0.14)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  return applyTextureQuality(tex, renderer, repeatX, repeatY);
}

export function createAsphaltRoadTexture(renderer: THREE.WebGLRenderer, repeatX = 1, repeatY = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3d4147';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 4200; i++) {
    const v = 42 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgba(${v},${v},${v + 2},0.35)`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  // Edge shoulder lines
  ctx.fillStyle = 'rgba(235,235,235,0.55)';
  ctx.fillRect(10, 0, 5, 256);
  ctx.fillRect(241, 0, 5, 256);

  // Dashed yellow center line
  ctx.fillStyle = 'rgba(250,204,21,0.75)';
  ctx.fillRect(124, 16, 8, 96);
  ctx.fillRect(124, 144, 8, 96);

  const tex = new THREE.CanvasTexture(canvas);
  return applyTextureQuality(tex, renderer, repeatX, repeatY);
}

export function createHumanSkinTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#deb092');
  grad.addColorStop(0.5, '#d5a07e');
  grad.addColorStop(1, '#c88f6c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle natural skin undertone mottling & micro-pores
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1 + Math.random() * 2.5;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,222,196,0.08)' : 'rgba(160,92,64,0.08)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft vertical muscle highlight contour
  const sheen = ctx.createLinearGradient(0, 0, 256, 0);
  sheen.addColorStop(0, 'rgba(120,66,44,0.12)');
  sheen.addColorStop(0.32, 'rgba(255,232,212,0.12)');
  sheen.addColorStop(0.55, 'rgba(120,66,44,0.04)');
  sheen.addColorStop(0.82, 'rgba(255,232,212,0.09)');
  sheen.addColorStop(1, 'rgba(120,66,44,0.12)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createHumanFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base warm skin gradient (top to chin)
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#cfa082');
  bg.addColorStop(0.32, '#e2b698');
  bg.addColorStop(0.62, '#dcac8b');
  bg.addColorStop(1, '#c48f70');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle side-of-face contour shadow
  const sideShadow = ctx.createLinearGradient(0, 0, 512, 0);
  sideShadow.addColorStop(0, 'rgba(105,60,40,0.34)');
  sideShadow.addColorStop(0.28, 'rgba(105,60,40,0.16)');
  sideShadow.addColorStop(0.42, 'rgba(255,228,206,0.08)');
  sideShadow.addColorStop(0.5, 'rgba(255,236,218,0.18)');
  sideShadow.addColorStop(0.58, 'rgba(255,228,206,0.08)');
  sideShadow.addColorStop(0.72, 'rgba(105,60,40,0.16)');
  sideShadow.addColorStop(1, 'rgba(105,60,40,0.34)');
  ctx.fillStyle = sideShadow;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle blush / cheekbones around center u=0.5 (x=256)
  for (const cx of [214, 298]) {
    const blush = ctx.createRadialGradient(cx, 286, 4, cx, 286, 30);
    blush.addColorStop(0, 'rgba(210,115,96,0.22)');
    blush.addColorStop(1, 'rgba(210,115,96,0)');
    ctx.fillStyle = blush;
    ctx.fillRect(cx - 34, 250, 68, 72);
  }

  // Eye socket soft shading
  for (const ex of [231, 281]) {
    const sock = ctx.createRadialGradient(ex, 240, 4, ex, 240, 26);
    sock.addColorStop(0, 'rgba(110,68,48,0.36)');
    sock.addColorStop(1, 'rgba(110,68,48,0)');
    ctx.fillStyle = sock;
    ctx.fillRect(ex - 28, 212, 56, 56);
  }

  // Dark arched eyebrows
  ctx.strokeStyle = '#3b2b22';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(212, 224);
  ctx.quadraticCurveTo(230, 215, 248, 222);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(264, 222);
  ctx.quadraticCurveTo(282, 215, 300, 224);
  ctx.stroke();

  // Sharp anime-real eyes
  for (const ex of [232, 280]) {
    // Upper lash shadow
    ctx.fillStyle = '#241814';
    ctx.beginPath();
    ctx.ellipse(ex, 242, 13, 6.2, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    // Sclera
    ctx.fillStyle = '#f2ede8';
    ctx.beginPath();
    ctx.ellipse(ex, 244, 10.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Iris
    ctx.fillStyle = '#2c221e';
    ctx.beginPath();
    ctx.arc(ex, 244, 4.8, 0, Math.PI * 2);
    ctx.fill();
    // Catchlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 1.6, 242.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
    // Eyelid crease
    ctx.strokeStyle = 'rgba(84,48,32,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ex, 244, 11.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  // Nose bridge highlight & underside shadow
  const noseHi = ctx.createLinearGradient(250, 236, 262, 294);
  noseHi.addColorStop(0, 'rgba(255,235,216,0.34)');
  noseHi.addColorStop(1, 'rgba(255,235,216,0.08)');
  ctx.fillStyle = noseHi;
  ctx.fillRect(252, 236, 8, 56);
  ctx.fillStyle = 'rgba(110,64,44,0.42)';
  ctx.beginPath();
  ctx.ellipse(250, 295, 4.5, 2.5, 0, 0, Math.PI * 2);
  ctx.ellipse(262, 295, 4.5, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Philtrum dip
  ctx.fillStyle = 'rgba(130,78,56,0.22)';
  ctx.fillRect(253, 299, 6, 14);

  // Realistic lips
  ctx.fillStyle = '#a8645c';
  ctx.beginPath();
  ctx.moveTo(239, 322);
  ctx.quadraticCurveTo(256, 315, 273, 322);
  ctx.quadraticCurveTo(256, 325, 239, 322);
  ctx.fill();

  ctx.fillStyle = '#c47b71';
  ctx.beginPath();
  ctx.moveTo(240, 323);
  ctx.quadraticCurveTo(256, 333, 272, 323);
  ctx.quadraticCurveTo(256, 326, 240, 323);
  ctx.fill();

  // Mouth parting crease
  ctx.strokeStyle = 'rgba(72,32,28,0.68)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(238, 322);
  ctx.quadraticCurveTo(256, 324.5, 274, 322);
  ctx.stroke();

  // Chin soft shadow
  const chinSh = ctx.createRadialGradient(256, 338, 2, 256, 338, 18);
  chinSh.addColorStop(0, 'rgba(110,66,46,0.28)');
  chinSh.addColorStop(1, 'rgba(110,66,46,0)');
  ctx.fillStyle = chinSh;
  ctx.fillRect(236, 328, 40, 26);

  // Fine pores for tactile realism
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,228,206,0.06)' : 'rgba(110,66,46,0.06)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createPinstripeShirtTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f3f4f6';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle cotton weave
  for (let y = 0; y < 512; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(0,0,0,0.025)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, y, 512, 1);
  }

  // Soft vertical drape fold shading
  for (let x = 0; x < 512; x += 64) {
    const fold = ctx.createLinearGradient(x, 0, x + 64, 0);
    fold.addColorStop(0, 'rgba(30,36,48,0.08)');
    fold.addColorStop(0.5, 'rgba(255,255,255,0.12)');
    fold.addColorStop(1, 'rgba(30,36,48,0.08)');
    ctx.fillStyle = fold;
    ctx.fillRect(x, 0, 64, 512);
  }

  // Crisp Free Fire vertical pinstripes
  for (let x = 8; x < 512; x += 22) {
    ctx.fillStyle = '#181c24';
    ctx.fillRect(x, 0, 2.6, 512);
    ctx.fillStyle = 'rgba(40,46,60,0.28)';
    ctx.fillRect(x + 2.6, 0, 1, 512);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.2, 1.0);
  tex.needsUpdate = true;
  return tex;
}

export function createCargoShortsTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#36393f';
  ctx.fillRect(0, 0, 512, 512);

  // Diagonal cotton twill weave
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1.5;
  for (let i = -512; i < 1024; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 512, 512);
    ctx.stroke();
  }

  // Washed denim/twill distress grain
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 2);
  }

  // Subtle horizontal knee creases
  for (const cy of [170, 320, 360]) {
    const cg = ctx.createLinearGradient(0, cy - 16, 0, cy + 16);
    cg.addColorStop(0, 'rgba(0,0,0,0)');
    cg.addColorStop(0.5, 'rgba(0,0,0,0.18)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(0, cy - 16, 512, 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createHairStrandTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Ash-blonde root to golden-champagne tip gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#5a4632');
  grad.addColorStop(0.28, '#9b7d5b');
  grad.addColorStop(0.7, '#c7ab82');
  grad.addColorStop(1, '#e1cda8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Fine silky strand lines
  for (let x = 0; x < 256; x += 2) {
    const dark = Math.random() > 0.48;
    ctx.fillStyle = dark ? 'rgba(42,30,18,0.22)' : 'rgba(255,244,220,0.26)';
    ctx.fillRect(x, 0, 1.4, 256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}


