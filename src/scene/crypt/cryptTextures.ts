import * as THREE from 'three';
import {
  getCryptTextureCandidates,
  resolveImageUrl,
} from '../../assets/assetManifest';
import type { Quality3Level } from '../../types/menu';

export interface CryptTextureBundle {
  floorAlbedo: THREE.Texture;
  floorNormal: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  floorAo: THREE.CanvasTexture;
  wallAlbedo: THREE.Texture;
  wallNormal: THREE.CanvasTexture;
  wallRoughness: THREE.CanvasTexture;
  wallAo: THREE.CanvasTexture;
  woodAlbedo: THREE.Texture;
  woodNormal: THREE.CanvasTexture;
  woodRoughness: THREE.CanvasTexture;
  runeCircleMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  particleSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getTextureResolution(quality: Quality3Level): number {
  switch (quality) {
    case 'Bajo':
      return 256;
    case 'Medio':
      return 512;
    case 'Alto':
      return 1024;
  }
}

function getAnisotropyForQuality(
  quality: Quality3Level,
  maxAnisotropy: number
): number {
  if (quality === 'Bajo') return 1;
  if (quality === 'Medio') return Math.min(4, maxAnisotropy);
  return Math.min(16, maxAnisotropy);
}

/**
 * Converts a grayscale height canvas into a tangent-space normal CanvasTexture.
 */
function buildNormalFromHeightCanvas(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const srcData = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sampleH = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return srcData[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  return tex;
}

function configureColorTexture(
  tex: THREE.Texture,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): void {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
}

function configureDataTexture(
  tex: THREE.CanvasTexture,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createStoneFlagstoneSet(
  size: number,
  anisotropy: number,
  repeatX: number,
  repeatY: number,
  seed: number,
  variant: 'floor' | 'wall'
): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  ao: THREE.CanvasTexture;
} {
  const rng = mulberry32(seed);

  const albedoCanvas = document.createElement('canvas');
  const heightCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const aoCanvas = document.createElement('canvas');
  [albedoCanvas, heightCanvas, roughCanvas, aoCanvas].forEach((c) => {
    c.width = size;
    c.height = size;
  });

  const aCtx = albedoCanvas.getContext('2d')!;
  const hCtx = heightCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;
  const aoCtx = aoCanvas.getContext('2d')!;

  // Base mortar bed
  aCtx.fillStyle = variant === 'floor' ? '#171c19' : '#1b201d';
  aCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#262626';
  hCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#e8e8e8';
  rCtx.fillRect(0, 0, size, size);

  aoCtx.fillStyle = '#484848';
  aoCtx.fillRect(0, 0, size, size);

  const rows = variant === 'floor' ? 4 : 6;
  const rowH = size / rows;
  const mortar = Math.max(2, Math.round(size * 0.012));

  for (let row = 0; row < rows; row++) {
    const cols = variant === 'floor' ? (row % 2 === 0 ? 4 : 3) : 4;
    const offset = row % 2 === 1 ? size / (cols * 2) : 0;

    for (let col = -1; col <= cols; col++) {
      const w = size / cols;
      const x = col * w + offset + mortar * 0.5;
      const y = row * rowH + mortar * 0.5;
      const bw = w - mortar;
      const bh = rowH - mortar;

      const shadeBase =
        variant === 'floor'
          ? 44 + Math.floor(rng() * 18)
          : 50 + Math.floor(rng() * 20);
      const mossTint = rng() > 0.65 ? Math.floor(rng() * 9) : 0;

      // Stone slab albedo
      const grad = aCtx.createLinearGradient(x, y, x + bw, y + bh);
      grad.addColorStop(
        0,
        `rgb(${shadeBase + 4}, ${shadeBase + 7 + mossTint}, ${shadeBase + 5})`
      );
      grad.addColorStop(
        1,
        `rgb(${shadeBase - 5}, ${shadeBase - 1 + mossTint}, ${shadeBase - 2})`
      );
      aCtx.fillStyle = grad;
      aCtx.fillRect(x, y, bw, bh);

      // Subtle bevel edge highlight
      aCtx.strokeStyle = 'rgba(130, 148, 138, 0.16)';
      aCtx.lineWidth = Math.max(1, size * 0.004);
      aCtx.strokeRect(x + 1, y + 1, bw - 2, bh - 2);

      // Height block
      const hVal = 175 + Math.floor(rng() * 55);
      hCtx.fillStyle = `rgb(${hVal}, ${hVal}, ${hVal})`;
      hCtx.fillRect(x, y, bw, bh);

      // Roughness block (worn smooth patches + rougher edges)
      const rVal =
        variant === 'floor'
          ? 125 + Math.floor(rng() * 55)
          : 155 + Math.floor(rng() * 55);
      rCtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
      rCtx.fillRect(x, y, bw, bh);

      // AO bright center, darker rim near mortar
      const aoGrad = aoCtx.createRadialGradient(
        x + bw * 0.5,
        y + bh * 0.5,
        bw * 0.12,
        x + bw * 0.5,
        y + bh * 0.5,
        Math.max(bw, bh) * 0.72
      );
      aoGrad.addColorStop(0, '#f4f4f4');
      aoGrad.addColorStop(0.75, '#d4d4d4');
      aoGrad.addColorStop(1, '#7a7a7a');
      aoCtx.fillStyle = aoGrad;
      aoCtx.fillRect(x, y, bw, bh);
    }
  }

  // Stone grain, pits, and subtle cracks
  const speckleCount = Math.floor(size * 3.5);
  for (let i = 0; i < speckleCount; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const rad = 0.8 + rng() * (size * 0.009);
    const dark = rng() > 0.45;
    aCtx.fillStyle = dark
      ? `rgba(12, 16, 14, ${0.12 + rng() * 0.18})`
      : `rgba(140, 160, 148, ${0.05 + rng() * 0.08})`;
    aCtx.beginPath();
    aCtx.arc(px, py, rad, 0, Math.PI * 2);
    aCtx.fill();

    hCtx.fillStyle = dark ? 'rgba(40,40,40,0.32)' : 'rgba(235,235,235,0.22)';
    hCtx.beginPath();
    hCtx.arc(px, py, rad, 0, Math.PI * 2);
    hCtx.fill();
  }

  // Hairline stone fractures
  const crackCount = variant === 'floor' ? 14 : 10;
  for (let c = 0; c < crackCount; c++) {
    let cx = rng() * size;
    let cy = rng() * size;
    aCtx.strokeStyle = 'rgba(10, 13, 11, 0.45)';
    aCtx.lineWidth = Math.max(1, size * 0.0025);
    hCtx.strokeStyle = 'rgba(20, 20, 20, 0.65)';
    hCtx.lineWidth = Math.max(1, size * 0.003);
    aCtx.beginPath();
    hCtx.beginPath();
    aCtx.moveTo(cx, cy);
    hCtx.moveTo(cx, cy);
    const segs = 5 + Math.floor(rng() * 5);
    for (let s = 0; s < segs; s++) {
      cx += (rng() - 0.5) * (size * 0.09);
      cy += (rng() - 0.5) * (size * 0.09);
      aCtx.lineTo(cx, cy);
      hCtx.lineTo(cx, cy);
    }
    aCtx.stroke();
    hCtx.stroke();
  }

  // Mossy damp spots near mortar seams on floor
  if (variant === 'floor') {
    for (let m = 0; m < 22; m++) {
      const mx = rng() * size;
      const my = rng() * size;
      const mr = size * (0.025 + rng() * 0.05);
      const mGrad = aCtx.createRadialGradient(mx, my, 1, mx, my, mr);
      mGrad.addColorStop(0, 'rgba(38, 72, 48, 0.34)');
      mGrad.addColorStop(1, 'rgba(38, 72, 48, 0)');
      aCtx.fillStyle = mGrad;
      aCtx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
    }
  }

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  configureColorTexture(albedo, repeatX, repeatY, anisotropy);

  const normal = buildNormalFromHeightCanvas(
    heightCanvas,
    variant === 'floor' ? 2.4 : 2.1,
    repeatX,
    repeatY,
    anisotropy
  );
  const roughness = configureDataTexture(
    new THREE.CanvasTexture(roughCanvas),
    repeatX,
    repeatY,
    anisotropy
  );
  const ao = configureDataTexture(
    new THREE.CanvasTexture(aoCanvas),
    repeatX,
    repeatY,
    anisotropy
  );

  return { albedo, normal, roughness, ao };
}

function createWoodPlankSet(
  size: number,
  anisotropy: number,
  seed: number
): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const rng = mulberry32(seed);
  const aCanvas = document.createElement('canvas');
  const hCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  [aCanvas, hCanvas, rCanvas].forEach((c) => {
    c.width = size;
    c.height = size;
  });

  const aCtx = aCanvas.getContext('2d')!;
  const hCtx = hCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  const planks = 5;
  const plankH = size / planks;

  for (let p = 0; p < planks; p++) {
    const y = p * plankH;
    const tone = 68 + Math.floor(rng() * 24);
    aCtx.fillStyle = `rgb(${tone + 18}, ${tone - 4}, ${tone - 22})`;
    aCtx.fillRect(0, y, size, plankH - 2);

    hCtx.fillStyle = `rgb(${170 + Math.floor(rng() * 30)}, 170, 170)`;
    hCtx.fillRect(0, y, size, plankH - 2);

    rCtx.fillStyle = `rgb(${165 + Math.floor(rng() * 35)}, 165, 165)`;
    rCtx.fillRect(0, y, size, plankH - 2);

    // Grain lines
    for (let g = 0; g < 18; g++) {
      const gy = y + rng() * (plankH - 3);
      aCtx.strokeStyle = `rgba(34, 20, 10, ${0.14 + rng() * 0.16})`;
      aCtx.lineWidth = Math.max(1, size * 0.003);
      aCtx.beginPath();
      aCtx.moveTo(0, gy);
      aCtx.bezierCurveTo(
        size * 0.33,
        gy + (rng() - 0.5) * 6,
        size * 0.66,
        gy + (rng() - 0.5) * 6,
        size,
        gy
      );
      aCtx.stroke();
    }

    // Plank seam
    aCtx.fillStyle = '#1d120a';
    aCtx.fillRect(0, y + plankH - 2, size, 2);
    hCtx.fillStyle = '#202020';
    hCtx.fillRect(0, y + plankH - 2, size, 2);
  }

  const albedo = new THREE.CanvasTexture(aCanvas);
  configureColorTexture(albedo, 1, 1, anisotropy);

  const normal = buildNormalFromHeightCanvas(hCanvas, 2.0, 1, 1, anisotropy);
  const roughness = configureDataTexture(
    new THREE.CanvasTexture(rCanvas),
    1,
    1,
    anisotropy
  );
  return { albedo, normal, roughness };
}

function createRuneCircleTexture(size: number, anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);

  const glow = ctx.createRadialGradient(c, c, size * 0.08, c, c, size * 0.49);
  glow.addColorStop(0, 'rgba(94, 255, 157, 0.32)');
  glow.addColorStop(0.55, 'rgba(16, 185, 129, 0.18)');
  glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  const drawRing = (r: number, lw: number, alpha: number) => {
    ctx.strokeStyle = `rgba(110, 255, 174, ${alpha})`;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  };

  drawRing(size * 0.45, Math.max(2, size * 0.008), 0.92);
  drawRing(size * 0.41, Math.max(1, size * 0.004), 0.65);
  drawRing(size * 0.31, Math.max(2, size * 0.007), 0.85);
  drawRing(size * 0.21, Math.max(1.5, size * 0.005), 0.72);

  // Geometric arcane star & rune ticks
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.78)';
  ctx.lineWidth = Math.max(1.5, size * 0.0045);
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const x1 = c + Math.cos(ang) * (size * 0.32);
    const y1 = c + Math.sin(ang) * (size * 0.32);
    const x2 = c + Math.cos(ang) * (size * 0.445);
    const y2 = c + Math.sin(ang) * (size * 0.445);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Glyph bar
    const gx = c + Math.cos(ang + Math.PI / 16) * (size * 0.37);
    const gy = c + Math.sin(ang + Math.PI / 16) * (size * 0.37);
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(ang + Math.PI / 2);
    ctx.fillStyle = 'rgba(134, 255, 184, 0.9)';
    ctx.fillRect(-size * 0.012, -size * 0.004, size * 0.024, size * 0.008);
    ctx.fillRect(-size * 0.004, -size * 0.015, size * 0.008, size * 0.03);
    ctx.restore();
  }

  // Twin overlapping hexagrams
  for (let pass = 0; pass < 2; pass++) {
    const rotOffset = pass * (Math.PI / 4);
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const a = rotOffset + (i / 4) * Math.PI * 2;
      const px = c + Math.cos(a) * (size * 0.305);
      const py = c + Math.sin(a) * (size * 0.305);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.05,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createParticleSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    1,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.7)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createCryptTextureBundle(
  textureQuality: Quality3Level,
  maxAnisotropy: number,
  onExternalTextureLoaded?: () => void
): CryptTextureBundle {
  const size = getTextureResolution(textureQuality);
  const anisotropy = getAnisotropyForQuality(textureQuality, maxAnisotropy);

  const floorSet = createStoneFlagstoneSet(size, anisotropy, 9, 13, 101, 'floor');
  const wallSet = createStoneFlagstoneSet(size, anisotropy, 4, 2, 202, 'wall');
  const woodSet = createWoodPlankSet(Math.min(512, size), anisotropy, 303);
  const runeCircleMap = createRuneCircleTexture(Math.min(1024, size), anisotropy);
  const contactShadowMap = createContactShadowTexture();
  const particleSprite = createParticleSpriteTexture();

  let floorAlbedo: THREE.Texture = floorSet.albedo;
  let wallAlbedo: THREE.Texture = wallSet.albedo;
  let woodAlbedo: THREE.Texture = woodSet.albedo;

  const extraTextures: THREE.Texture[] = [];
  const loader = new THREE.TextureLoader();

  const tryOverride = (
    candidates: string[],
    repeatX: number,
    repeatY: number,
    assign: (tex: THREE.Texture) => void
  ) => {
    const url = resolveImageUrl(candidates);
    if (!url) return;
    loader.load(url, (loaded) => {
      configureColorTexture(loaded, repeatX, repeatY, anisotropy);
      extraTextures.push(loaded);
      assign(loaded);
      onExternalTextureLoaded?.();
    });
  };

  tryOverride(getCryptTextureCandidates('piedra_suelo'), 9, 13, (t) => {
    floorAlbedo = t;
  });
  tryOverride(getCryptTextureCandidates('piedra_muros'), 4, 2, (t) => {
    wallAlbedo = t;
  });
  tryOverride(getCryptTextureCandidates('madera_cajas'), 1, 1, (t) => {
    woodAlbedo = t;
  });

  const bundle: CryptTextureBundle = {
    get floorAlbedo() {
      return floorAlbedo;
    },
    floorNormal: floorSet.normal,
    floorRoughness: floorSet.roughness,
    floorAo: floorSet.ao,
    get wallAlbedo() {
      return wallAlbedo;
    },
    wallNormal: wallSet.normal,
    wallRoughness: wallSet.roughness,
    wallAo: wallSet.ao,
    get woodAlbedo() {
      return woodAlbedo;
    },
    woodNormal: woodSet.normal,
    woodRoughness: woodSet.roughness,
    runeCircleMap,
    contactShadowMap,
    particleSprite,
    dispose: () => {
      floorSet.albedo.dispose();
      floorSet.normal.dispose();
      floorSet.roughness.dispose();
      floorSet.ao.dispose();
      wallSet.albedo.dispose();
      wallSet.normal.dispose();
      wallSet.roughness.dispose();
      wallSet.ao.dispose();
      woodSet.albedo.dispose();
      woodSet.normal.dispose();
      woodSet.roughness.dispose();
      runeCircleMap.dispose();
      contactShadowMap.dispose();
      particleSprite.dispose();
      extraTextures.forEach((t) => t.dispose());
    },
  };

  return bundle;
}
