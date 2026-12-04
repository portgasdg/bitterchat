import * as THREE from 'three';
import type { CityLevelConfig, VehicleType } from '../types/game';

export interface TexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

const staticTextureCache = new Map<string, THREE.CanvasTexture>();
const vehicleLiveryCache = new Map<string, THREE.CanvasTexture>();

function seededRand(seed: number): () => number {
  let s = seed | 0 || 1337;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function adjustHexCss(hex: number, factor: number): string {
  const r = Math.max(0, Math.min(255, Math.round(((hex >> 16) & 0xff) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((hex >> 8) & 0xff) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((hex & 0xff) * factor)));
  return `rgb(${r},${g},${b})`;
}

// ---------------------------------------------------------------------------
// 1. SHARED TIRES, ALLOY RIMS, GRILLES, WINDOWS & LED SIGNS
// ---------------------------------------------------------------------------

export function getTireTexture(anisotropy = 4): THREE.CanvasTexture {
  const key = 'tire_bump';
  const existing = staticTextureCache.get(key);
  if (existing) return existing;

  const [canvas, ctx] = makeCanvas(128, 256);
  ctx.fillStyle = '#383838';
  ctx.fillRect(0, 0, 128, 256);

  // Diagonal rubber tread blocks
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(8, y + 2, 46, 9);
    ctx.fillRect(74, y + 8, 46, 9);
    ctx.fillStyle = '#737373';
    ctx.fillRect(57, y, 14, 14);
  }
  const tex = finalizeTexture(canvas, false, 1, 2, anisotropy);
  staticTextureCache.set(key, tex);
  return tex;
}

export function getAlloyRimTexture(anisotropy = 4): THREE.CanvasTexture {
  const key = 'alloy_rim';
  const existing = staticTextureCache.get(key);
  if (existing) return existing;

  const [canvas, ctx] = makeCanvas(128, 128);
  const cx = 64;
  const cy = 64;
  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 62);
  grad.addColorStop(0, '#f8fafc');
  grad.addColorStop(0.55, '#cbd5e1');
  grad.addColorStop(1, '#475569');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Dark recessed wheel openings between 5 spokes
  ctx.fillStyle = '#1e293b';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(16, -8);
    ctx.lineTo(50, -15);
    ctx.lineTo(50, 15);
    ctx.lineTo(16, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Center hub & lug nuts
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = finalizeTexture(canvas, true, 1, 1, anisotropy);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  staticTextureCache.set(key, tex);
  return tex;
}

export function getCabinWindowTexture(
  style: 'bus' | 'angkot' | 'bajaj',
  anisotropy = 4
): THREE.CanvasTexture {
  const key = `cabin_win_${style}`;
  const existing = staticTextureCache.get(key);
  if (existing) return existing;

  const [canvas, ctx] = makeCanvas(512, 128);
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.28, '#1e3a5f');
  grad.addColorStop(0.55, '#38bdf8');
  grad.addColorStop(0.62, '#0f172a');
  grad.addColorStop(1, '#090d16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  // Subtle diagonal sky sheen across glass
  ctx.fillStyle = 'rgba(224, 242, 254, 0.16)';
  for (let x = -40; x < 540; x += 92) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 36, 0);
    ctx.lineTo(x - 16, 128);
    ctx.lineTo(x - 52, 128);
    ctx.closePath();
    ctx.fill();
  }

  // Seat silhouettes visible inside cabin
  const seatCount = style === 'bus' ? 8 : 4;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  for (let i = 0; i < seatCount; i++) {
    const sx = 22 + i * (468 / seatCount);
    ctx.fillRect(sx, 72, 24, 56);
    ctx.fillRect(sx + 4, 56, 16, 16);
  }

  // Rubber window pillar mullions
  const pillars = style === 'bus' ? 6 : style === 'angkot' ? 3 : 2;
  ctx.fillStyle = '#090d16';
  for (let i = 1; i < pillars; i++) {
    const px = (i / pillars) * 512 - 5;
    ctx.fillRect(px, 0, 10, 128);
  }

  // Top & bottom weatherseal trim
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 118, 512, 10);

  const tex = finalizeTexture(canvas, true, 1, 1, anisotropy);
  staticTextureCache.set(key, tex);
  return tex;
}

export function getLedBoardTexture(type: VehicleType, anisotropy = 4): THREE.CanvasTexture {
  const key = `led_${type}`;
  const existing = staticTextureCache.get(key);
  if (existing) return existing;

  const [canvas, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 256, 64);

  const label =
    type === 'bus_sekolah'
      ? 'BUS SEKOLAH'
      : type === 'transjakarta'
      ? 'TJ KORIDOR 1'
      : 'JKT - SOLO';
  const color =
    type === 'transjakarta' ? '#38bdf8' : type === 'bus_sekolah' ? '#fde047' : '#fb923c';

  ctx.fillStyle = color;
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 33);

  // LED matrix dot-grid mask overlay
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  for (let x = 0; x < 256; x += 4) {
    ctx.fillRect(x, 0, 1, 64);
  }
  for (let y = 0; y < 64; y += 4) {
    ctx.fillRect(0, y, 256, 1);
  }

  const tex = finalizeTexture(canvas, true, 1, 1, anisotropy);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  staticTextureCache.set(key, tex);
  return tex;
}

export function getVehicleBodyTexture(
  type: VehicleType,
  colorHex: number,
  accentHex: number,
  anisotropy = 4
): THREE.CanvasTexture {
  const key = `${type}_${colorHex.toString(16)}_${accentHex.toString(16)}`;
  const existing = vehicleLiveryCache.get(key);
  if (existing) return existing;

  const [canvas, ctx] = makeCanvas(256, 256);
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 256);
  baseGrad.addColorStop(0, adjustHexCss(colorHex, 1.12));
  baseGrad.addColorStop(0.5, hexToCss(colorHex));
  baseGrad.addColorStop(1, adjustHexCss(colorHex, 0.8));
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Metallic flake micro-texture
  const rand = seededRand(colorHex ^ accentHex);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }

  // Indonesian bus "selendang" diagonal livery graphics
  ctx.fillStyle = hexToCss(accentHex);
  ctx.beginPath();
  ctx.moveTo(0, 138);
  ctx.lineTo(140, 118);
  ctx.lineTo(256, 48);
  ctx.lineTo(256, 86);
  ctx.lineTo(144, 152);
  ctx.lineTo(0, 166);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.fillRect(0, 172, 256, 7);

  // Body panel seam lines & baggage compartment hatches
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.lineWidth = 2;
  for (const px of [52, 104, 156, 208]) {
    ctx.beginPath();
    ctx.moveTo(px, 145);
    ctx.lineTo(px, 248);
    ctx.stroke();
  }
  ctx.strokeRect(2, 145, 252, 102);

  // Rear engine side ventilation louvers for buses
  if (type === 'bus_akap' || type === 'bus_sekolah' || type === 'transjakarta') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    for (let y = 175; y < 228; y += 8) {
      ctx.fillRect(14, y, 28, 4);
    }
  }

  const tex = finalizeTexture(canvas, true, 1, 1, anisotropy);
  vehicleLiveryCache.set(key, tex);
  return tex;
}

export function getBumperGrilleTexture(anisotropy = 4): THREE.CanvasTexture {
  const key = 'bumper_grille';
  const existing = staticTextureCache.get(key);
  if (existing) return existing;

  const [canvas, ctx] = makeCanvas(128, 64);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#475569';
  for (let y = 8; y < 56; y += 8) {
    for (let x = 8; x < 120; x += 10) {
      ctx.fillRect(x, y, 6, 4);
    }
  }
  const tex = finalizeTexture(canvas, true, 1, 1, anisotropy);
  staticTextureCache.set(key, tex);
  return tex;
}

// ---------------------------------------------------------------------------
// 2. CITY TERRAIN, WATER, OUTER RING ROAD & PARKING BAY TEXTURES
// ---------------------------------------------------------------------------

export function createTerrainTextureSet(
  config: CityLevelConfig,
  anisotropy: number
): TexturePair {
  const size = 512;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rand = seededRand(config.level * 977 + 31);

  cCtx.fillStyle = adjustHexCss(config.groundHex, 1.0);
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  if (config.envStyle === 'coastal_beach') {
    // Wind-rippled sand dunes & tiny shells
    for (let y = 0; y < size; y += 16) {
      const waveOffset = Math.sin((y / size) * Math.PI * 6) * 14;
      const g = cCtx.createLinearGradient(0, y, 0, y + 16);
      g.addColorStop(0, 'rgba(255,255,255,0.12)');
      g.addColorStop(0.5, 'rgba(217,119,6,0.12)');
      g.addColorStop(1, 'rgba(255,255,255,0.02)');
      cCtx.fillStyle = g;
      cCtx.fillRect(0, y + waveOffset * 0.15, size, 16);

      bCtx.fillStyle = y % 32 === 0 ? '#a8a8a8' : '#646464';
      bCtx.fillRect(0, y, size, 8);
    }
    for (let i = 0; i < 3800; i++) {
      const x = rand() * size;
      const y = rand() * size;
      cCtx.fillStyle = rand() > 0.65 ? 'rgba(255,251,235,0.35)' : 'rgba(180,83,9,0.18)';
      cCtx.fillRect(x, y, 2, 2);
      bCtx.fillStyle = rand() > 0.5 ? '#9c9c9c' : '#6b6b6b';
      bCtx.fillRect(x, y, 2, 2);
    }
  } else if (config.envStyle === 'metro_day' || config.envStyle === 'metro_night') {
    // Concrete city plaza tiles + subtle expansion joints + urban grit
    const step = 64;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const shade = 0.92 + rand() * 0.16;
        cCtx.fillStyle = adjustHexCss(config.groundHex, shade);
        cCtx.fillRect(x + 2, y + 2, step - 4, step - 4);
        bCtx.fillStyle = '#929292';
        bCtx.fillRect(x + 2, y + 2, step - 4, step - 4);
      }
    }
    cCtx.strokeStyle = config.isNight ? 'rgba(15,23,42,0.55)' : 'rgba(71,85,105,0.32)';
    cCtx.lineWidth = 3;
    bCtx.strokeStyle = '#383838';
    bCtx.lineWidth = 3;
    for (let p = 0; p <= size; p += step) {
      cCtx.beginPath();
      cCtx.moveTo(p, 0);
      cCtx.lineTo(p, size);
      cCtx.moveTo(0, p);
      cCtx.lineTo(size, p);
      cCtx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(p, 0);
      bCtx.lineTo(p, size);
      bCtx.moveTo(0, p);
      bCtx.lineTo(size, p);
      bCtx.stroke();
    }
    for (let i = 0; i < 2400; i++) {
      const x = rand() * size;
      const y = rand() * size;
      cCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
      cCtx.fillRect(x, y, 2, 2);
    }
  } else if (config.envStyle === 'heritage_jogja') {
    // Running-bond Javanese terracotta & andesite cobblestones
    const bw = 64;
    const bh = 32;
    for (let row = 0; row < size / bh; row++) {
      const offset = (row % 2) * (bw / 2);
      for (let col = -1; col <= size / bw; col++) {
        const bx = col * bw + offset;
        const by = row * bh;
        const f = 0.88 + rand() * 0.24;
        cCtx.fillStyle = adjustHexCss(config.groundHex, f);
        cCtx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
        bCtx.fillStyle = '#9a9a9a';
        bCtx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
      }
    }
    for (let i = 0; i < 1800; i++) {
      cCtx.fillStyle = 'rgba(120, 53, 15, 0.14)';
      cCtx.fillRect(rand() * size, rand() * size, 3, 2);
    }
  } else {
    // Grass, highland pine, rainforest, or riverside lush meadow
    for (let i = 0; i < 120; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const r = 14 + rand() * 34;
      cCtx.fillStyle =
        rand() > 0.45 ? 'rgba(22, 163, 74, 0.16)' : 'rgba(101, 163, 13, 0.15)';
      cCtx.beginPath();
      cCtx.arc(px, py, r, 0, Math.PI * 2);
      cCtx.fill();
    }
    // Crisp grass blade strokes + earth speckles
    for (let i = 0; i < 4200; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      cCtx.fillStyle =
        rand() > 0.55
          ? 'rgba(187, 247, 208, 0.22)'
          : rand() > 0.25
          ? 'rgba(20, 83, 45, 0.22)'
          : 'rgba(120, 53, 15, 0.14)';
      cCtx.fillRect(gx, gy, 2, 5 + rand() * 5);

      bCtx.fillStyle = rand() > 0.5 ? '#a2a2a2' : '#5e5e5e';
      bCtx.fillRect(gx, gy, 2, 5);
    }
  }

  return {
    map: finalizeTexture(cCanvas, true, 20, 20, anisotropy),
    bumpMap: finalizeTexture(bCanvas, false, 20, 20, anisotropy),
  };
}

export function createWaterTextureSet(anisotropy: number): TexturePair {
  const key = 'water_surface';
  const bKey = 'water_bump';
  if (staticTextureCache.has(key) && staticTextureCache.has(bKey)) {
    return {
      map: staticTextureCache.get(key)!,
      bumpMap: staticTextureCache.get(bKey)!,
    };
  }

  const size = 256;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rand = seededRand(8802);

  cCtx.fillStyle = '#0284c7';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#7f7f7f';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 18 + rand() * 34;
    cCtx.fillStyle = rand() > 0.45 ? 'rgba(56, 189, 248, 0.28)' : 'rgba(186, 230, 253, 0.2)';
    cCtx.fillRect(x, y, w, 4);

    bCtx.fillStyle = rand() > 0.5 ? '#b8b8b8' : '#525252';
    bCtx.fillRect(x, y, w, 5);
  }

  const map = finalizeTexture(cCanvas, true, 16, 6, anisotropy);
  const bumpMap = finalizeTexture(bCanvas, false, 16, 6, anisotropy);
  staticTextureCache.set(key, map);
  staticTextureCache.set(bKey, bumpMap);
  return { map, bumpMap };
}

export function createRingRoadTextureSet(
  config: CityLevelConfig,
  anisotropy: number
): TexturePair {
  const size = 1024;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rand = seededRand(config.level * 409 + 7);

  // Base coarse asphalt
  cCtx.fillStyle = hexToCss(config.roadHex);
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#7c7c7c';
  bCtx.fillRect(0, 0, size, size);

  // Asphalt aggregate speckles
  for (let i = 0; i < 14000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = rand();
    cCtx.fillStyle =
      v > 0.65
        ? 'rgba(255,255,255,0.065)'
        : v > 0.3
        ? 'rgba(15,23,42,0.14)'
        : 'rgba(148,163,184,0.05)';
    cCtx.fillRect(x, y, 2, 2);

    bCtx.fillStyle = v > 0.5 ? '#9c9c9c' : '#5c5c5c';
    bCtx.fillRect(x, y, 2, 2);
  }

  // Concrete sidewalk / trotoar border around outer perimeter of ring road
  const curbW = 28;
  cCtx.strokeStyle = config.isNight ? '#475569' : '#cbd5e1';
  cCtx.lineWidth = curbW;
  cCtx.strokeRect(curbW / 2, curbW / 2, size - curbW, size - curbW);

  // Alternating Indonesian black-and-white curb blocks
  cCtx.fillStyle = '#0f172a';
  const blockStep = 64;
  for (let p = 0; p < size; p += blockStep) {
    cCtx.fillRect(p, 0, blockStep / 2, 16);
    cCtx.fillRect(p, size - 16, blockStep / 2, 16);
    cCtx.fillRect(0, p, 16, blockStep / 2);
    cCtx.fillRect(size - 16, p, 16, blockStep / 2);
  }

  // Yellow shoulder lines & worn tire tracks along the two traffic lanes
  const innerOffset = 152;
  const midLaneOffset = 94;
  cCtx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  cCtx.lineWidth = 34;
  cCtx.strokeRect(64, 64, size - 128, size - 128);
  cCtx.strokeRect(128, 128, size - 256, size - 256);

  // Outer yellow edge stripe
  cCtx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
  cCtx.lineWidth = 5;
  cCtx.strokeRect(42, 42, size - 84, size - 84);
  cCtx.strokeRect(innerOffset, innerOffset, size - innerOffset * 2, size - innerOffset * 2);

  // Dashed white lane divider between Inner Lane and Outer Lane
  cCtx.save();
  cCtx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
  cCtx.lineWidth = 6;
  cCtx.setLineDash([28, 24]);
  cCtx.strokeRect(midLaneOffset, midLaneOffset, size - midLaneOffset * 2, size - midLaneOffset * 2);
  cCtx.restore();

  // Zebra crosswalk strips on the 4 cardinal sides
  cCtx.fillStyle = 'rgba(248, 250, 252, 0.72)';
  for (let s = -45; s <= 45; s += 18) {
    cCtx.fillRect(size / 2 + s - 5, 48, 10, 96);
    cCtx.fillRect(size / 2 + s - 5, size - 144, 10, 96);
    cCtx.fillRect(48, size / 2 + s - 5, 96, 10);
    cCtx.fillRect(size - 144, size / 2 + s - 5, 96, 10);
  }

  const map = finalizeTexture(cCanvas, true, 1, 1, anisotropy);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  const bumpMap = finalizeTexture(bCanvas, false, 1, 1, anisotropy);
  bumpMap.wrapS = THREE.ClampToEdgeWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  return { map, bumpMap };
}

export function createParkingPadTextureSet(
  config: CityLevelConfig,
  anisotropy: number
): TexturePair {
  const size = 1024;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rand = seededRand(config.level * 1301 + 19);

  cCtx.fillStyle = config.padColorCss;
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#7f7f7f';
  bCtx.fillRect(0, 0, size, size);

  const usePavingBlocks =
    config.envStyle === 'heritage_jogja' || config.envStyle === 'highland_pine';

  if (usePavingBlocks) {
    // Indonesian Conblock (hex / interlocking paving brick grid)
    const bw = 32;
    const bh = 20;
    for (let row = 0; row < size / bh; row++) {
      const shift = (row % 2) * (bw / 2);
      for (let col = -1; col <= size / bw; col++) {
        const x = col * bw + shift;
        const y = row * bh;
        const tint = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.09)';
        cCtx.fillStyle = tint;
        cCtx.fillRect(x + 1, y + 1, bw - 2, bh - 2);
        bCtx.fillStyle = rand() > 0.5 ? '#969696' : '#858585';
        bCtx.fillRect(x + 1, y + 1, bw - 2, bh - 2);
      }
    }
  } else {
    // Coarse terminal asphalt aggregate + subtle oil & tire wear patches
    for (let i = 0; i < 45; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const r = 24 + rand() * 68;
      cCtx.fillStyle =
        rand() > 0.5 ? 'rgba(15,23,42,0.09)' : 'rgba(255,255,255,0.04)';
      cCtx.beginPath();
      cCtx.arc(px, py, r, 0, Math.PI * 2);
      cCtx.fill();
    }
    for (let i = 0; i < 16000; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      const v = rand();
      cCtx.fillStyle =
        v > 0.65
          ? 'rgba(255,255,255,0.075)'
          : v > 0.25
          ? 'rgba(15,23,42,0.12)'
          : 'rgba(148,163,184,0.07)';
      cCtx.fillRect(gx, gy, 2, 2);
      bCtx.fillStyle = v > 0.5 ? '#a4a4a4' : '#585858';
      bCtx.fillRect(gx, gy, 2, 2);
    }
  }

  // Painted parking grid lines + corner brackets inside each slot
  const cellPx = size / config.gridSize;
  const lineColor =
    config.envStyle === 'heritage_jogja'
      ? 'rgba(254, 240, 138, 0.45)'
      : 'rgba(248, 250, 252, 0.42)';
  cCtx.strokeStyle = lineColor;
  cCtx.lineWidth = 3;
  cCtx.setLineDash([12, 10]);

  for (let i = 1; i < config.gridSize; i++) {
    const p = i * cellPx;
    cCtx.beginPath();
    cCtx.moveTo(p, 0);
    cCtx.lineTo(p, size);
    cCtx.moveTo(0, p);
    cCtx.lineTo(size, p);
    cCtx.stroke();
  }
  cCtx.setLineDash([]);

  // Subtle '+' registration ticks at grid intersections
  cCtx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
  cCtx.lineWidth = 2;
  for (let r = 1; r < config.gridSize; r++) {
    for (let c = 1; c < config.gridSize; c++) {
      const cx = c * cellPx;
      const cy = r * cellPx;
      cCtx.beginPath();
      cCtx.moveTo(cx - 5, cy);
      cCtx.lineTo(cx + 5, cy);
      cCtx.moveTo(cx, cy - 5);
      cCtx.lineTo(cx, cy + 5);
      cCtx.stroke();
    }
  }

  // Painted terminal perimeter border
  cCtx.strokeStyle = hexToCss(config.accentHex);
  cCtx.lineWidth = 14;
  cCtx.strokeRect(7, 7, size - 14, size - 14);

  const map = finalizeTexture(cCanvas, true, 1, 1, anisotropy);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  const bumpMap = finalizeTexture(bCanvas, false, 1, 1, anisotropy);
  bumpMap.wrapS = THREE.ClampToEdgeWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  return { map, bumpMap };
}

// ---------------------------------------------------------------------------
// 3. ARCHITECTURAL & NATURAL SURFACE TEXTURES (SKYSCRAPERS, STONE, BRICK, WOOD, FOLIAGE)
// ---------------------------------------------------------------------------

export function createSkyscraperTextures(
  colorHex: number,
  isNight: boolean,
  anisotropy: number
): TexturePair {
  const [cCanvas, cCtx] = makeCanvas(256, 512);
  const [bCanvas, bCtx] = makeCanvas(256, 512);
  const rand = seededRand(colorHex + (isNight ? 99 : 11));

  // Facade concrete/cladding
  cCtx.fillStyle = hexToCss(colorHex);
  cCtx.fillRect(0, 0, 256, 512);
  bCtx.fillStyle = '#9a9a9a';
  bCtx.fillRect(0, 0, 256, 512);

  // Horizontal floor spandrel bands + glass window grid
  const cols = 6;
  const rows = 16;
  const cellW = 256 / cols;
  const cellH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + 5;
      const wy = r * cellH + 6;
      const ww = cellW - 10;
      const wh = cellH - 12;

      const lit = isNight ? rand() > 0.34 : rand() > 0.65;
      if (isNight) {
        cCtx.fillStyle = lit ? '#fef08a' : '#1e293b';
      } else {
        cCtx.fillStyle = lit ? '#bae6fd' : '#38bdf8';
      }
      cCtx.fillRect(wx, wy, ww, wh);

      // Subtle vertical glass glare
      cCtx.fillStyle = 'rgba(255,255,255,0.22)';
      cCtx.fillRect(wx + 2, wy + 2, 4, wh - 4);

      // Recessed window bump
      bCtx.fillStyle = '#505050';
      bCtx.fillRect(wx, wy, ww, wh);
    }
  }

  return {
    map: finalizeTexture(cCanvas, true, 1, 1, anisotropy),
    bumpMap: finalizeTexture(bCanvas, false, 1, 1, anisotropy),
  };
}

export function getStoneTextureSet(anisotropy = 4): TexturePair {
  const key = 'stone_marble';
  const bKey = 'stone_marble_bump';
  if (staticTextureCache.has(key) && staticTextureCache.has(bKey)) {
    return { map: staticTextureCache.get(key)!, bumpMap: staticTextureCache.get(bKey)! };
  }

  const size = 256;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rand = seededRand(5151);

  cCtx.fillStyle = '#f1f5f9';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#828282';
  bCtx.fillRect(0, 0, size, size);

  // Subtle ashlar stone block joints
  cCtx.strokeStyle = 'rgba(100, 116, 139, 0.28)';
  cCtx.lineWidth = 2;
  bCtx.strokeStyle = '#4f4f4f';
  bCtx.lineWidth = 2;
  for (let y = 0; y < size; y += 32) {
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.lineTo(size, y);
    cCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(size, y);
    bCtx.stroke();
  }
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    cCtx.fillStyle = rand() > 0.5 ? 'rgba(148,163,184,0.16)' : 'rgba(255,255,255,0.22)';
    cCtx.fillRect(x, y, 3, 2);
    bCtx.fillStyle = rand() > 0.5 ? '#969696' : '#6e6e6e';
    bCtx.fillRect(x, y, 3, 2);
  }

  const map = finalizeTexture(cCanvas, true, 2, 2, anisotropy);
  const bumpMap = finalizeTexture(bCanvas, false, 2, 2, anisotropy);
  staticTextureCache.set(key, map);
  staticTextureCache.set(bKey, bumpMap);
  return { map, bumpMap };
}

export function getCarvedBrickTextureSet(anisotropy = 4): TexturePair {
  const key = 'brick_carved';
  const bKey = 'brick_carved_bump';
  if (staticTextureCache.has(key) && staticTextureCache.has(bKey)) {
    return { map: staticTextureCache.get(key)!, bumpMap: staticTextureCache.get(bKey)! };
  }

  const size = 256;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rand = seededRand(9921);

  cCtx.fillStyle = '#c2410c';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#606060';
  bCtx.fillRect(0, 0, size, size);

  const bh = 24;
  const bw = 48;
  for (let r = 0; r < size / bh; r++) {
    const shift = (r % 2) * (bw / 2);
    for (let c = -1; c <= size / bw; c++) {
      const x = c * bw + shift;
      const y = r * bh;
      cCtx.fillStyle = rand() > 0.5 ? '#ea580c' : '#9a3412';
      cCtx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      bCtx.fillStyle = '#a8a8a8';
      bCtx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
    }
  }

  const map = finalizeTexture(cCanvas, true, 1, 2, anisotropy);
  const bumpMap = finalizeTexture(bCanvas, false, 1, 2, anisotropy);
  staticTextureCache.set(key, map);
  staticTextureCache.set(bKey, bumpMap);
  return { map, bumpMap };
}

export function getWoodBarkTextureSet(anisotropy = 4): TexturePair {
  const key = 'wood_bark';
  const bKey = 'wood_bark_bump';
  if (staticTextureCache.has(key) && staticTextureCache.has(bKey)) {
    return { map: staticTextureCache.get(key)!, bumpMap: staticTextureCache.get(bKey)! };
  }

  const size = 128;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rand = seededRand(3344);

  cCtx.fillStyle = '#78350f';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 14 + rand() * 34;
    cCtx.fillStyle = rand() > 0.4 ? 'rgba(69, 26, 3, 0.5)' : 'rgba(180, 83, 9, 0.35)';
    cCtx.fillRect(x, y, 3, h);
    bCtx.fillStyle = rand() > 0.5 ? '#b0b0b0' : '#404040';
    bCtx.fillRect(x, y, 3, h);
  }

  const map = finalizeTexture(cCanvas, true, 1, 2, anisotropy);
  const bumpMap = finalizeTexture(bCanvas, false, 1, 2, anisotropy);
  staticTextureCache.set(key, map);
  staticTextureCache.set(bKey, bumpMap);
  return { map, bumpMap };
}

export function getFoliageTextureSet(
  variant: 'palm' | 'pine' | 'canopy',
  anisotropy = 4
): TexturePair {
  const key = `foliage_${variant}`;
  const bKey = `foliage_${variant}_bump`;
  if (staticTextureCache.has(key) && staticTextureCache.has(bKey)) {
    return { map: staticTextureCache.get(key)!, bumpMap: staticTextureCache.get(bKey)! };
  }

  const size = 128;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rand = seededRand(variant === 'pine' ? 701 : variant === 'palm' ? 702 : 703);

  cCtx.fillStyle = variant === 'pine' ? '#15803d' : '#16a34a';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#7f7f7f';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    cCtx.fillStyle =
      rand() > 0.55 ? 'rgba(134, 239, 172, 0.28)' : 'rgba(20, 83, 45, 0.34)';
    cCtx.fillRect(x, y, variant === 'palm' ? 2 : 5, variant === 'palm' ? 12 : 5);
    bCtx.fillStyle = rand() > 0.5 ? '#aeaeae' : '#525252';
    bCtx.fillRect(x, y, 3, 6);
  }

  const map = finalizeTexture(cCanvas, true, 1, 1, anisotropy);
  const bumpMap = finalizeTexture(bCanvas, false, 1, 1, anisotropy);
  staticTextureCache.set(key, map);
  staticTextureCache.set(bKey, bumpMap);
  return { map, bumpMap };
}

export function getStripedUmbrellaTexture(colorHex: number, anisotropy = 4): THREE.CanvasTexture {
  const key = `umbrella_${colorHex.toString(16)}`;
  const existing = staticTextureCache.get(key);
  if (existing) return existing;

  const [canvas, ctx] = makeCanvas(256, 64);
  const colCss = hexToCss(colorHex);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? colCss : '#f8fafc';
    ctx.fillRect(i * 32, 0, 32, 64);
  }
  const tex = finalizeTexture(canvas, true, 1, 1, anisotropy);
  staticTextureCache.set(key, tex);
  return tex;
}

export function getCorrugatedRoofTexture(colorHex: number, anisotropy = 4): THREE.CanvasTexture {
  const key = `roof_${colorHex.toString(16)}`;
  const existing = staticTextureCache.get(key);
  if (existing) return existing;

  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = hexToCss(colorHex);
  ctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 8) {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x, 0, 3, 128);
    ctx.fillStyle = 'rgba(15,23,42,0.22)';
    ctx.fillRect(x + 4, 0, 3, 128);
  }
  const tex = finalizeTexture(canvas, true, 2, 1, anisotropy);
  staticTextureCache.set(key, tex);
  return tex;
}
