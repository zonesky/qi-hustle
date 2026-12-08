import * as THREE from 'three';
import { getAssetEntry, shouldRenderRealAsset } from '../../data/assetsManifest';
import type { BoardSkinId, CellObstacle, CellTerrain } from '../../types/board';

export interface BoardSkin3DTheme {
  trayColor: number;
  lipColor: number;
  cellColor: number;
  accentColor: number;
  cellAssetKey: string;
}

export const BOARD_SKIN_3D_THEMES: Record<BoardSkinId, BoardSkin3DTheme> = {
  skin_boba_king: {
    trayColor: 0xcfa579,
    lipColor: 0x7d522d,
    cellColor: 0xbe9363,
    accentColor: 0xe0b86a,
    cellAssetKey: 'skin_boba_king_cell',
  },
  skin_dark_alchemy: {
    trayColor: 0x5a6468,
    lipColor: 0x2e3438,
    cellColor: 0x383c42,
    accentColor: 0x9b5de5,
    cellAssetKey: 'skin_dark_alchemy_cell',
  },
  skin_thunder_gambler: {
    trayColor: 0x7e5438,
    lipColor: 0x422818,
    cellColor: 0x5e3b1e,
    accentColor: 0xc84b31,
    cellAssetKey: 'skin_thunder_gambler_cell',
  },
  skin_chill_mart: {
    trayColor: 0xb7c7ae,
    lipColor: 0x6e8265,
    cellColor: 0xa8ba9d,
    accentColor: 0xf5eedb,
    cellAssetKey: 'skin_chill_mart_cell',
  },
};

interface CachedDieCutPair {
  frontTexture: THREE.Texture;
  borderTexture: THREE.Texture;
  aspect: number;
  loaded: boolean;
  listeners: Array<(pair: CachedDieCutPair) => void>;
}

function createFallbackCardTexture(
  emoji: string,
  bgColor: string
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const pad = 22;
    const r = 36;
    ctx.beginPath();
    ctx.roundRect(pad, pad, size - pad * 2, size - pad * 2, r);
    ctx.fillStyle = bgColor || '#FFF8EE';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#FFF8EE';
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#4A3525';
    ctx.stroke();

    ctx.font = '112px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#4A3525';
    ctx.fillText(emoji || '📦', size / 2, size / 2 + 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFallbackBorderTexture(bgColor = '#FFF8EE'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const pad = 14;
    ctx.beginPath();
    ctx.roundRect(pad, pad, size - pad * 2, size - pad * 2, 40);
    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#4A3525';
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildDieCutTexturesFromImage(img: HTMLImageElement): {
  frontTexture: THREE.CanvasTexture;
  borderTexture: THREE.CanvasTexture;
  aspect: number;
} {
  const size = 256;
  const pad = 20;
  const drawArea = size - pad * 2;
  const imgW = img.naturalWidth || 256;
  const imgH = img.naturalHeight || 256;
  const scale = Math.min(drawArea / imgW, drawArea / imgH);
  const w = imgW * scale;
  const h = imgH * scale;
  const dx = (size - w) / 2;
  const dy = (size - h) / 2;

  // Front crisp sprite texture
  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = size;
  frontCanvas.height = size;
  const fCtx = frontCanvas.getContext('2d');
  if (fCtx) {
    fCtx.clearRect(0, 0, size, size);
    fCtx.drawImage(img, dx, dy, w, h);
  }
  const frontTexture = new THREE.CanvasTexture(frontCanvas);
  frontTexture.colorSpace = THREE.SRGBColorSpace;
  frontTexture.needsUpdate = true;

  // Programmatic die-cut cream cardboard border texture (dilated silhouette)
  const borderCanvas = document.createElement('canvas');
  borderCanvas.width = size;
  borderCanvas.height = size;
  const bCtx = borderCanvas.getContext('2d');
  if (bCtx) {
    // 1. Outer #4A3525 paper cut edge
    const outerCanvas = document.createElement('canvas');
    outerCanvas.width = size;
    outerCanvas.height = size;
    const oCtx = outerCanvas.getContext('2d');
    if (oCtx) {
      const outerR = 11;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        oCtx.drawImage(
          img,
          dx + Math.cos(a) * outerR,
          dy + Math.sin(a) * outerR,
          w,
          h
        );
      }
      oCtx.globalCompositeOperation = 'source-in';
      oCtx.fillStyle = '#4A3525';
      oCtx.fillRect(0, 0, size, size);
    }

    // 2. Inner thick cream cardboard die-cut border (#FFF8EE)
    const creamCanvas = document.createElement('canvas');
    creamCanvas.width = size;
    creamCanvas.height = size;
    const cCtx = creamCanvas.getContext('2d');
    if (cCtx) {
      const innerR = 8.5;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        cCtx.drawImage(
          img,
          dx + Math.cos(a) * innerR,
          dy + Math.sin(a) * innerR,
          w,
          h
        );
      }
      cCtx.drawImage(img, dx, dy, w, h);
      cCtx.globalCompositeOperation = 'source-in';
      cCtx.fillStyle = '#FFF8EE';
      cCtx.fillRect(0, 0, size, size);
    }

    bCtx.clearRect(0, 0, size, size);
    bCtx.drawImage(outerCanvas, 0, 0);
    bCtx.drawImage(creamCanvas, 0, 0);
  }
  const borderTexture = new THREE.CanvasTexture(borderCanvas);
  borderTexture.colorSpace = THREE.SRGBColorSpace;
  borderTexture.needsUpdate = true;

  return {
    frontTexture,
    borderTexture,
    aspect: imgW / Math.max(1, imgH),
  };
}

/**
 * Caches Three.js textures & programmatic die-cut cardboard borders per assetKey,
 * and supports clean single-texture hot-swapping and full GPU disposal.
 */
export class PapercraftTextureCache {
  private dieCutCache = new Map<string, CachedDieCutPair>();
  private flatTextureCache = new Map<string, THREE.Texture>();
  private disposed = false;

  getDieCutPair(
    assetKey: string,
    onLoaded?: (pair: CachedDieCutPair) => void
  ): CachedDieCutPair {
    const existing = this.dieCutCache.get(assetKey);
    if (existing) {
      if (!existing.loaded && onLoaded) {
        existing.listeners.push(onLoaded);
      }
      return existing;
    }

    const entry = getAssetEntry(assetKey);
    const pair: CachedDieCutPair = {
      frontTexture: createFallbackCardTexture(
        entry.fallbackEmoji,
        entry.fallbackColor
      ),
      borderTexture: createFallbackBorderTexture('#FFF8EE'),
      aspect: 1,
      loaded: false,
      listeners: onLoaded ? [onLoaded] : [],
    };
    this.dieCutCache.set(assetKey, pair);

    if (shouldRenderRealAsset(entry) && typeof Image !== 'undefined') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (this.disposed) return;
        const built = buildDieCutTexturesFromImage(img);
        pair.frontTexture.dispose();
        pair.borderTexture.dispose();
        pair.frontTexture = built.frontTexture;
        pair.borderTexture = built.borderTexture;
        pair.aspect = built.aspect;
        pair.loaded = true;
        const cbs = pair.listeners.splice(0);
        for (const cb of cbs) cb(pair);
      };
      img.onerror = () => {
        pair.loaded = true;
        pair.listeners.length = 0;
      };
      img.src = entry.path;
    } else {
      pair.loaded = true;
    }

    return pair;
  }

  getFlatTexture(assetKey: string, fallbackColor = '#F5E6D3'): THREE.Texture {
    const existing = this.flatTextureCache.get(assetKey);
    if (existing) return existing;

    const entry = getAssetEntry(assetKey);
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = entry.fallbackColor || fallbackColor;
      ctx.fillRect(0, 0, 128, 128);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.flatTextureCache.set(assetKey, tex);

    if (shouldRenderRealAsset(entry) && typeof Image !== 'undefined') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (this.disposed) return;
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }
        tex.needsUpdate = true;
      };
      img.src = entry.path;
    }

    return tex;
  }

  dispose(): void {
    this.disposed = true;
    for (const pair of this.dieCutCache.values()) {
      pair.frontTexture.dispose();
      pair.borderTexture.dispose();
      pair.listeners.length = 0;
    }
    this.dieCutCache.clear();
    for (const tex of this.flatTextureCache.values()) {
      tex.dispose();
    }
    this.flatTextureCache.clear();
  }
}

export interface DieCutCardboardUserData {
  assetKey: string;
  frontMat: THREE.MeshStandardMaterial;
  borderMat: THREE.MeshStandardMaterial;
  backMat: THREE.MeshStandardMaterial;
}

/**
 * Creates a 2.5D die-cut papercraft plane with:
 * - Front artwork mesh
 * - Programmatic thick cream cardboard die-cut border
 * - Cardboard backing thickness layer casting real PCFSoftShadowMap shadows
 */
export function createDieCutCardboardMesh(
  assetKey: string,
  width: number,
  height: number,
  cache: PapercraftTextureCache,
  castShadow = true
): THREE.Group {
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(width, height);

  const frontMat = new THREE.MeshStandardMaterial({
    transparent: true,
    alphaTest: 0.3,
    roughness: 0.82,
    metalness: 0.02,
    side: THREE.FrontSide,
  });

  const borderMat = new THREE.MeshStandardMaterial({
    transparent: true,
    alphaTest: 0.3,
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.FrontSide,
  });

  const backMat = new THREE.MeshStandardMaterial({
    color: 0xe6d3b8,
    transparent: true,
    alphaTest: 0.3,
    roughness: 0.95,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const frontMesh = new THREE.Mesh(geo, frontMat);
  frontMesh.position.z = 0.024;
  frontMesh.castShadow = castShadow;
  frontMesh.receiveShadow = true;

  const borderMesh = new THREE.Mesh(geo, borderMat);
  borderMesh.position.z = 0.0;
  borderMesh.castShadow = castShadow;
  borderMesh.receiveShadow = true;

  const backMesh = new THREE.Mesh(geo, backMat);
  backMesh.position.z = -0.028;
  backMesh.castShadow = castShadow;

  group.add(backMesh, borderMesh, frontMesh);
  group.userData = {
    assetKey,
    frontMat,
    borderMat,
    backMat,
  } satisfies DieCutCardboardUserData;

  applyDieCutAsset(group, assetKey, cache);
  return group;
}

/**
 * Clean single-texture swap interface for any die-cut 2.5D standee or board item.
 */
export function applyDieCutAsset(
  group: THREE.Group,
  assetKey: string,
  cache: PapercraftTextureCache
): void {
  const data = group.userData as Partial<DieCutCardboardUserData>;
  if (!data.frontMat || !data.borderMat || !data.backMat) return;
  data.assetKey = assetKey;

  const pair = cache.getDieCutPair(assetKey, (loadedPair) => {
    if (data.assetKey !== assetKey) return;
    if (data.frontMat && data.borderMat && data.backMat) {
      data.frontMat.map = loadedPair.frontTexture;
      data.frontMat.needsUpdate = true;
      data.borderMat.map = loadedPair.borderTexture;
      data.borderMat.needsUpdate = true;
      data.backMat.alphaMap = loadedPair.borderTexture;
      data.backMat.needsUpdate = true;
    }
  });

  data.frontMat.map = pair.frontTexture;
  data.frontMat.needsUpdate = true;
  data.borderMat.map = pair.borderTexture;
  data.borderMat.needsUpdate = true;
  data.backMat.alphaMap = pair.borderTexture;
  data.backMat.needsUpdate = true;
}

export function createObstacleOverlayMesh(
  obstacle: CellObstacle,
  cellSize: number,
  cache: PapercraftTextureCache
): THREE.Object3D | null {
  if (obstacle === 'NONE') return null;

  const assetKey =
    obstacle === 'ICE'
      ? 'obstacle_ice'
      : obstacle === 'WEB'
        ? 'obstacle_web'
        : 'obstacle_rubble';
  const tex = cache.getFlatTexture(assetKey);
  const group = new THREE.Group();

  if (obstacle === 'ICE') {
    const iceBox = new THREE.Mesh(
      new THREE.BoxGeometry(cellSize * 0.86, 0.16, cellSize * 0.86),
      new THREE.MeshStandardMaterial({
        color: 0xd4ecf4,
        transparent: true,
        opacity: 0.58,
        roughness: 0.25,
        metalness: 0.08,
      })
    );
    iceBox.position.y = 0.09;
    iceBox.receiveShadow = true;
    group.add(iceBox);
  }

  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(cellSize * 0.78, cellSize * 0.78),
    new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.15,
      roughness: 0.75,
      depthWrite: false,
    })
  );
  badge.rotation.x = -Math.PI / 2;
  badge.position.y = obstacle === 'ICE' ? 0.18 : 0.08;
  group.add(badge);

  return group;
}

export function getTerrainTintColor(terrain: CellTerrain): number | null {
  switch (terrain) {
    case 'SPIRIT_VEIN':
      return 0xfff3c4;
    case 'SCORCHED':
      return 0xd97a4a;
    case 'TOXIC_MIST':
      return 0xc7a4e0;
    default:
      return null;
  }
}

export function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        m.dispose();
      }
    }
  });
}
