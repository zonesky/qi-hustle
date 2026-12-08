import * as THREE from 'three';
import { ITEMS_BY_ID, SPAWNERS_BY_ID, STARTERS_BY_ID, getTuning } from '../../data';
import { canMergeItems } from '../../engine';
import type { BoardCell, BoardSkinId, CustomerOrder, GridCoord, StarterId } from '../../types/board';
import {
  BOARD_SKIN_3D_THEMES,
  PapercraftTextureCache,
  applyDieCutAsset,
  createDieCutCardboardMesh,
  createObstacleOverlayMesh,
  disposeObjectTree,
  getTerrainTintColor,
} from './papercraftMeshFactory';

export interface SceneSyncPayload {
  board: BoardCell[][];
  rows: number;
  cols: number;
  starterId: StarterId;
  orders: CustomerOrder[];
  inspectedTarget: { row: number; col: number } | null;
  hintPair: GridCoord[] | null;
  groupSelectionCoords: GridCoord[];
  groupClusterCoords: GridCoord[];
}

export interface SceneCallbacks {
  onTapCell: (row: number, col: number) => void;
  onStartDrag: (row: number, col: number) => void;
  onDrop: (fromRow: number, fromCol: number, toRow: number, toCol: number) => void;
  onEndDrag: () => void;
  onOverlayProjections?: (
    projections: Map<string, { x: number; y: number }>
  ) => void;
}

interface CellVisualNode {
  row: number;
  col: number;
  worldX: number;
  worldZ: number;
  slotGroup: THREE.Group;
  hitboxMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  itemGroup: THREE.Group | null;
  itemKey: string | null;
  obstacleObj: THREE.Object3D | null;
  obstacleKey: string;
  terrainKey: string;
  popStartMs: number;
}

interface StandeeNode {
  id: string;
  assetKey: string;
  group: THREE.Group;
  baseX: number;
  baseZ: number;
  phaseOffset: number;
}

const CELL_SIZE = 1.0;
const CELL_GAP = 0.09;
const CELL_STEP = CELL_SIZE + CELL_GAP;
const BOARD_OFFSET_Z = 0.55;

function getStandeeKeyForCustomer(
  customerId: string | undefined,
  customerName: string
): string {
  if (customerId === 'cust_mimi') return 'standee_mimi';
  if (customerId === 'cust_sword_immortal') return 'standee_sword';
  if (customerId === 'cust_landlady') return 'standee_landlady';
  if (customerId === 'cust_dandan') return 'standee_dandan';
  if (customerId === 'cust_danny') return 'standee_danny';
  if (customerName.includes('小師妹') || customerName.includes('米米')) return 'standee_mimi';
  if (customerName.includes('龜') || customerName.includes('包租婆')) return 'standee_landlady';
  if (customerName.includes('旦旦')) return 'standee_dandan';
  if (customerName.includes('丹尼')) return 'standee_danny';
  if (customerName.includes('劍')) return 'standee_sword';
  return 'standee_danny';
}

function getAssetKeyForBoardEntity(itemId: string): string {
  const spawner = SPAWNERS_BY_ID[itemId];
  if (spawner) return spawner.assetKey;
  const item = ITEMS_BY_ID[itemId];
  if (item) return item.assetKey;
  return itemId;
}

export class ThreeSceneController {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textureCache = new PapercraftTextureCache();

  private trayGroup = new THREE.Group();
  private cellsGroup = new THREE.Group();
  private standeesGroup = new THREE.Group();
  private backdropGroup = new THREE.Group();

  private cellNodes = new Map<string, CellVisualNode>();
  private hitboxMeshes: THREE.Mesh[] = [];
  private standeeNodes: StandeeNode[] = [];
  private dragProxyGroup: THREE.Group | null = null;

  private currentBoard: BoardCell[][] = [];
  private currentRows = 0;
  private currentCols = 0;
  private currentSkinId: BoardSkinId | null = null;
  private currentVoidSignature = '';
  private currentOrdersKey = '';
  private currentInspected: { row: number; col: number } | null = null;
  private currentHintKeys = new Set<string>();
  private currentGroupSelKeys = new Set<string>();
  private currentGroupClusterKeys = new Set<string>();

  private raycaster = new THREE.Raycaster();
  private dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.45);
  private pointerNdc = new THREE.Vector2();

  private pointerDown = false;
  private pointerId: number | null = null;
  private downClientX = 0;
  private downClientY = 0;
  private downCell: { row: number; col: number } | null = null;
  private isDragging = false;
  private dragItemId: string | null = null;
  private hoveredCell: { row: number; col: number } | null = null;

  private rafId = 0;
  private resizeObserver: ResizeObserver | null = null;
  private reducedMotion = false;
  private disposed = false;
  private lastProjectionKey = '';

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    if (typeof window !== 'undefined' && window.matchMedia) {
      this.reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;
    }

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    const gl = this.renderer.getContext();
    if (!gl) {
      this.renderer.dispose();
      throw new Error('WebGL context unavailable');
    }

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xf5e6d3, 15, 30);

    this.camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 60);

    this.setupLighting();
    this.setupBackdrop();
    this.scene.add(this.backdropGroup, this.standeesGroup, this.trayGroup, this.cellsGroup);

    this.bindEvents();
    this.updateCameraFraming();
    this.startLoop();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0xfff8ee, 0xc89b6e, 1.1);
    hemi.position.set(0, 12, 0);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff3d6, 1.35);
    keyLight.position.set(4.5, 11.5, 6.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 26;
    const d = 7.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0006;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffe6bd, 0.35);
    rimLight.position.set(-5, 6, -4);
    this.scene.add(rimLight);
  }

  private setupBackdrop(): void {
    const deskTex = this.textureCache.getFlatTexture('ui_paper_desk_tile', '#EFE2CF');
    deskTex.wrapS = THREE.RepeatWrapping;
    deskTex.wrapT = THREE.RepeatWrapping;
    deskTex.repeat.set(4, 4);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 32),
      new THREE.MeshStandardMaterial({
        map: deskTex,
        color: 0xf7efe2,
        roughness: 0.95,
        metalness: 0.0,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.18;
    ground.receiveShadow = true;
    this.backdropGroup.add(ground);

    const bgTex = this.textureCache.getFlatTexture('diorama_street_bg', '#F5E6D3');
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(14.5, 5.95),
      new THREE.MeshStandardMaterial({
        map: bgTex,
        roughness: 0.9,
        metalness: 0.0,
      })
    );
    wall.position.set(0, 2.75, -5.2);
    wall.receiveShadow = true;
    this.backdropGroup.add(wall);
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerCancel);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.handleResize();
      });
      this.resizeObserver.observe(this.container);
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.updateCameraFraming();
    this.emitOverlayProjections(true);
  }

  private updateCameraFraming(): void {
    const rows = Math.max(4, this.currentRows || 6);
    const cols = Math.max(4, this.currentCols || 6);
    const boardW = cols * CELL_STEP + 0.65;
    const boardD = rows * CELL_STEP + 0.65;

    const aspect = Math.max(0.35, this.camera.aspect || 1);
    const isPortrait = aspect < 0.95;

    // Low-FOV miniature perspective camera (~30°):
    // Mobile portrait uses steeper pitch (~52°) so upper rows stay large & draggable.
    // Desktop uses ~43° tilt-shift angle framing both standees & board cleanly.
    const pitchDeg = isPortrait ? 52 : 43;
    const pitchRad = THREE.MathUtils.degToRad(pitchDeg);
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

    const neededHalfW = boardW * 0.56;
    const distForWidth = neededHalfW / Math.tan(hFovRad / 2);
    const neededHalfH = (boardD * 0.55 + (isPortrait ? 1.55 : 1.75)) * Math.sin(pitchRad);
    const distForHeight = neededHalfH / Math.tan(vFovRad / 2);
    const dist = Math.max(distForWidth, distForHeight, 9.5);

    const lookZ = isPortrait ? -0.15 : -0.35;
    const camY = Math.sin(pitchRad) * dist;
    const camZ = lookZ + Math.cos(pitchRad) * dist;

    this.camera.position.set(0, camY, camZ);
    this.camera.lookAt(0, 0.15, lookZ);
    this.camera.updateMatrixWorld();
  }

  syncState(payload: SceneSyncPayload): void {
    if (this.disposed) return;

    const starter = STARTERS_BY_ID[payload.starterId];
    const skinId: BoardSkinId = starter?.boardSkinId ?? 'skin_boba_king';
    const voidCoords: string[] = [];
    for (let r = 0; r < payload.rows; r++) {
      for (let c = 0; c < payload.cols; c++) {
        if (payload.board[r]?.[c]?.terrain === 'VOID') {
          voidCoords.push(`${r},${c}`);
        }
      }
    }
    const voidSignature = voidCoords.join('|');

    const layoutChanged =
      this.currentRows !== payload.rows ||
      this.currentCols !== payload.cols ||
      this.currentSkinId !== skinId ||
      this.currentVoidSignature !== voidSignature;

    this.currentBoard = payload.board;
    this.currentRows = payload.rows;
    this.currentCols = payload.cols;
    this.currentInspected = payload.inspectedTarget;

    this.currentHintKeys = new Set(
      (payload.hintPair ?? []).map((c) => `${c.row},${c.col}`)
    );
    this.currentGroupSelKeys = new Set(
      payload.groupSelectionCoords.map((c) => `${c.row},${c.col}`)
    );
    this.currentGroupClusterKeys = new Set(
      payload.groupClusterCoords.map((c) => `${c.row},${c.col}`)
    );

    if (layoutChanged) {
      this.currentSkinId = skinId;
      this.currentVoidSignature = voidSignature;
      this.rebuildTrayAndCells(payload.board, payload.rows, payload.cols, skinId);
      this.updateCameraFraming();
    }

    this.syncCellsContent(payload.board);
    this.syncStandees(payload.orders, payload.rows);
    this.updateHighlights();
    this.emitOverlayProjections(true);
  }

  private rebuildTrayAndCells(
    board: BoardCell[][],
    rows: number,
    cols: number,
    skinId: BoardSkinId
  ): void {
    disposeObjectTree(this.trayGroup);
    this.trayGroup.clear();
    disposeObjectTree(this.cellsGroup);
    this.cellsGroup.clear();
    this.cellNodes.clear();
    this.hitboxMeshes = [];

    const theme = BOARD_SKIN_3D_THEMES[skinId] ?? BOARD_SKIN_3D_THEMES.skin_boba_king;
    const trayW = cols * CELL_STEP + 0.44;
    const trayD = rows * CELL_STEP + 0.44;

    // Beveled papercraft wood/cardboard tray base
    const outerLip = new THREE.Mesh(
      new THREE.BoxGeometry(trayW + 0.24, 0.24, trayD + 0.24),
      new THREE.MeshStandardMaterial({
        color: theme.lipColor,
        roughness: 0.85,
        metalness: 0.02,
      })
    );
    outerLip.position.set(0, -0.06, BOARD_OFFSET_Z);
    outerLip.castShadow = true;
    outerLip.receiveShadow = true;

    const innerMat = new THREE.Mesh(
      new THREE.BoxGeometry(trayW, 0.22, trayD),
      new THREE.MeshStandardMaterial({
        color: theme.trayColor,
        roughness: 0.82,
        metalness: 0.02,
      })
    );
    innerMat.position.set(0, -0.02, BOARD_OFFSET_Z);
    innerMat.receiveShadow = true;

    this.trayGroup.add(outerLip, innerMat);

    // Corner rivets / papercraft accents
    const rivetGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.06, 12);
    const rivetMat = new THREE.MeshStandardMaterial({
      color: theme.accentColor,
      roughness: 0.55,
      metalness: 0.15,
    });
    const rx = trayW / 2 - 0.06;
    const rz = trayD / 2 - 0.06;
    for (const [cx, cz] of [
      [-rx, -rz],
      [rx, -rz],
      [-rx, rz],
      [rx, rz],
    ]) {
      const rivet = new THREE.Mesh(rivetGeo, rivetMat);
      rivet.position.set(cx, 0.11, BOARD_OFFSET_Z + cz);
      rivet.castShadow = true;
      this.trayGroup.add(rivet);
    }

    const startX = -((cols - 1) * CELL_STEP) / 2;
    const startZ = -((rows - 1) * CELL_STEP) / 2 + BOARD_OFFSET_Z;
    const cellTex = this.textureCache.getFlatTexture(theme.cellAssetKey);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = board[r]?.[c];
        if (!cell || cell.terrain === 'VOID') {
          // Omit VOID cells cleanly
          continue;
        }

        const worldX = startX + c * CELL_STEP;
        const worldZ = startZ + r * CELL_STEP;
        const slotGroup = new THREE.Group();
        slotGroup.position.set(worldX, 0.09, worldZ);

        // Recessed cell tile
        const slotMesh = new THREE.Mesh(
          new THREE.BoxGeometry(CELL_SIZE, 0.05, CELL_SIZE),
          new THREE.MeshStandardMaterial({
            map: cellTex,
            color: theme.cellColor,
            roughness: 0.88,
            metalness: 0.0,
          })
        );
        slotMesh.receiveShadow = true;
        slotGroup.add(slotMesh);

        // Highlight ring
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xf4b942,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ringMesh = new THREE.Mesh(
          new THREE.RingGeometry(CELL_SIZE * 0.42, CELL_SIZE * 0.5, 24),
          ringMat
        );
        ringMesh.rotation.x = -Math.PI / 2;
        ringMesh.position.y = 0.036;
        slotGroup.add(ringMesh);

        // Invisible Raycaster hitbox
        const hitboxMesh = new THREE.Mesh(
          new THREE.BoxGeometry(CELL_SIZE * 1.04, 0.4, CELL_SIZE * 1.04),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitboxMesh.position.y = 0.18;
        hitboxMesh.userData = { row: r, col: c };
        slotGroup.add(hitboxMesh);
        this.hitboxMeshes.push(hitboxMesh);

        this.cellsGroup.add(slotGroup);
        this.cellNodes.set(`${r},${c}`, {
          row: r,
          col: c,
          worldX,
          worldZ,
          slotGroup,
          hitboxMesh,
          ringMesh,
          ringMat,
          itemGroup: null,
          itemKey: null,
          obstacleObj: null,
          obstacleKey: 'NONE',
          terrainKey: 'NORMAL',
          popStartMs: 0,
        });
      }
    }
  }

  private syncCellsContent(board: BoardCell[][]): void {
    const now = performance.now();

    for (const node of this.cellNodes.values()) {
      const cell = board[node.row]?.[node.col];
      if (!cell || cell.terrain === 'VOID') continue;

      // Sync terrain tint on slot mesh
      const terrainKey = `${cell.terrain}:${cell.spiritInfused ? '1' : '0'}`;
      if (node.terrainKey !== terrainKey) {
        node.terrainKey = terrainKey;
        const slotMesh = node.slotGroup.children[0] as THREE.Mesh | undefined;
        if (slotMesh && slotMesh.material instanceof THREE.MeshStandardMaterial) {
          const tint = getTerrainTintColor(cell.terrain);
          const theme =
            BOARD_SKIN_3D_THEMES[this.currentSkinId ?? 'skin_boba_king'];
          slotMesh.material.color.setHex(
            tint ?? (cell.spiritInfused ? 0xfff3c4 : theme.cellColor)
          );
          slotMesh.material.emissive.setHex(
            cell.spiritInfused || cell.terrain === 'SPIRIT_VEIN' ? 0x4a3508 : 0x000000
          );
          slotMesh.material.emissiveIntensity =
            cell.spiritInfused || cell.terrain === 'SPIRIT_VEIN' ? 0.22 : 0;
        }
      }

      // Sync obstacle
      if (node.obstacleKey !== cell.obstacle) {
        if (node.obstacleObj) {
          node.slotGroup.remove(node.obstacleObj);
          disposeObjectTree(node.obstacleObj);
          node.obstacleObj = null;
        }
        node.obstacleKey = cell.obstacle;
        if (cell.obstacle !== 'NONE') {
          const obs = createObstacleOverlayMesh(
            cell.obstacle,
            CELL_SIZE,
            this.textureCache
          );
          if (obs) {
            node.slotGroup.add(obs);
            node.obstacleObj = obs;
          }
        }
      }

      // Sync item / spawner
      const nextItemKey = cell.itemId;
      if (node.itemKey !== nextItemKey) {
        const hadItemBefore = node.itemKey !== null;
        node.itemKey = nextItemKey;

        if (!nextItemKey) {
          if (node.itemGroup) {
            node.slotGroup.remove(node.itemGroup);
            disposeObjectTree(node.itemGroup);
            node.itemGroup = null;
          }
        } else {
          const assetKey = getAssetKeyForBoardEntity(nextItemKey);
          if (!node.itemGroup) {
            const meshGroup = createDieCutCardboardMesh(
              assetKey,
              CELL_SIZE * 0.88,
              CELL_SIZE * 0.88,
              this.textureCache,
              true
            );
            meshGroup.position.set(0, 0.36, 0.04);
            meshGroup.rotation.x = -0.45;
            node.slotGroup.add(meshGroup);
            node.itemGroup = meshGroup;
          } else {
            applyDieCutAsset(node.itemGroup, assetKey, this.textureCache);
          }

          if (!this.reducedMotion && (hadItemBefore || now > 400)) {
            node.popStartMs = now;
          }
        }
      }

      // Hide source item while dragging it with proxy
      if (node.itemGroup) {
        const isBeingDragged =
          this.isDragging &&
          this.downCell?.row === node.row &&
          this.downCell?.col === node.col;
        node.itemGroup.visible = !isBeingDragged;
      }
    }
  }

  private syncStandees(orders: CustomerOrder[], rows: number): void {
    const activeOrders = orders.filter((o) => !o.fulfilled).slice(0, 3);
    const nextKey = `${rows}|${activeOrders
      .map((o) => `${o.id}:${getStandeeKeyForCustomer(o.customerId, o.customerName)}`)
      .join('|')}`;

    if (nextKey === this.currentOrdersKey && this.standeeNodes.length > 0) {
      return;
    }
    this.currentOrdersKey = nextKey;

    disposeObjectTree(this.standeesGroup);
    this.standeesGroup.clear();
    this.standeeNodes = [];

    const boardBackZ = BOARD_OFFSET_Z - (rows * CELL_STEP) / 2 - 1.25;

    // 1. Bobo standee (left-center behind counter)
    const boboMesh = createDieCutCardboardMesh(
      'standee_bobo',
      1.65,
      2.15,
      this.textureCache,
      true
    );
    const boboX = -2.05;
    const boboZ = boardBackZ - 0.15;
    boboMesh.position.set(boboX, 0.92, boboZ);
    this.standeesGroup.add(boboMesh);
    this.standeeNodes.push({
      id: 'bobo',
      assetKey: 'standee_bobo',
      group: boboMesh,
      baseX: boboX,
      baseZ: boboZ,
      phaseOffset: 0,
    });

    // 2. Up to 3 active order customer standees
    const slots = [
      { x: 0.35, z: boardBackZ - 0.05 },
      { x: 1.75, z: boardBackZ - 0.45 },
      { x: 3.05, z: boardBackZ - 0.85 },
    ];

    activeOrders.forEach((order, idx) => {
      const slot = slots[idx];
      if (!slot) return;
      const assetKey = getStandeeKeyForCustomer(order.customerId, order.customerName);
      const custMesh = createDieCutCardboardMesh(
        assetKey,
        1.55,
        2.05,
        this.textureCache,
        true
      );
      custMesh.position.set(slot.x, 0.88, slot.z);
      this.standeesGroup.add(custMesh);
      this.standeeNodes.push({
        id: order.id,
        assetKey,
        group: custMesh,
        baseX: slot.x,
        baseZ: slot.z,
        phaseOffset: (idx + 1) * 1.4,
      });
    });
  }

  private updateHighlights(): void {
    for (const [key, node] of this.cellNodes.entries()) {
      const isInspected =
        this.currentInspected?.row === node.row &&
        this.currentInspected?.col === node.col;
      const isHovered =
        this.isDragging &&
        this.hoveredCell?.row === node.row &&
        this.hoveredCell?.col === node.col;
      const isGroupSel = this.currentGroupSelKeys.has(key);
      const isGroupCluster = this.currentGroupClusterKeys.has(key);
      const isHint = this.currentHintKeys.has(key);

      let canMergeHover = false;
      if (isHovered && this.dragItemId && this.downCell) {
        const targetCell = this.currentBoard[node.row]?.[node.col];
        if (
          targetCell &&
          targetCell.itemId &&
          (node.row !== this.downCell.row || node.col !== this.downCell.col)
        ) {
          canMergeHover = canMergeItems(this.dragItemId, targetCell.itemId).canMerge;
        }
      }

      if (isHovered) {
        node.ringMat.color.setHex(canMergeHover ? 0x2f6b3d : 0xf4b942);
        node.ringMat.opacity = 0.92;
      } else if (isGroupSel) {
        node.ringMat.color.setHex(0x2f6b3d);
        node.ringMat.opacity = 0.9;
      } else if (isInspected) {
        node.ringMat.color.setHex(0xf4b942);
        node.ringMat.opacity = 0.85;
      } else if (isGroupCluster || isHint) {
        node.ringMat.color.setHex(0xe85d4a);
        node.ringMat.opacity = 0.65;
      } else {
        node.ringMat.opacity = 0;
      }
    }
  }

  private updateRayFromEvent(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
  }

  private pickCellFromPointer(e: PointerEvent): { row: number; col: number } | null {
    this.updateRayFromEvent(e);
    const hits = this.raycaster.intersectObjects(this.hitboxMeshes, false);
    if (hits.length === 0) return null;
    const data = hits[0]?.object.userData as { row?: number; col?: number } | undefined;
    if (typeof data?.row === 'number' && typeof data?.col === 'number') {
      return { row: data.row, col: data.col };
    }
    return null;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.disposed || e.button > 0) return;
    const picked = this.pickCellFromPointer(e);
    if (!picked) return;

    this.pointerDown = true;
    this.pointerId = e.pointerId;
    this.downClientX = e.clientX;
    this.downClientY = e.clientY;
    this.downCell = picked;
    this.isDragging = false;
    this.hoveredCell = picked;

    const cell = this.currentBoard[picked.row]?.[picked.col];
    this.dragItemId =
      cell && cell.itemId && cell.obstacle === 'NONE' && !cell.isLocked
        ? cell.itemId
        : null;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.disposed || !this.pointerDown || e.pointerId !== this.pointerId) return;
    if (!this.downCell) return;

    const dx = e.clientX - this.downClientX;
    const dy = e.clientY - this.downClientY;
    const dist = Math.hypot(dx, dy);
    const { dragThresholdPx } = getTuning();

    if (!this.isDragging && this.dragItemId && dist >= dragThresholdPx) {
      this.isDragging = true;
      this.callbacks.onStartDrag(this.downCell.row, this.downCell.col);
      this.createDragProxy(this.dragItemId);
      const srcNode = this.cellNodes.get(`${this.downCell.row},${this.downCell.col}`);
      if (srcNode?.itemGroup) srcNode.itemGroup.visible = false;
    }

    if (this.isDragging && this.dragProxyGroup) {
      this.updateRayFromEvent(e);
      const hitPoint = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.dragPlane, hitPoint)) {
        this.dragProxyGroup.position.set(hitPoint.x, 0.55, hitPoint.z);
      }
      this.hoveredCell = this.pickCellFromPointer(e);
      this.updateHighlights();
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.disposed || !this.pointerDown || e.pointerId !== this.pointerId) return;

    const wasDragging = this.isDragging;
    const fromCell = this.downCell;

    this.pointerDown = false;
    this.pointerId = null;
    this.isDragging = false;
    this.dragItemId = null;
    this.hoveredCell = null;
    this.destroyDragProxy();

    if (fromCell) {
      const srcNode = this.cellNodes.get(`${fromCell.row},${fromCell.col}`);
      if (srcNode?.itemGroup) srcNode.itemGroup.visible = true;
    }

    if (wasDragging && fromCell) {
      const target = this.pickCellFromPointer(e);
      if (target && (target.row !== fromCell.row || target.col !== fromCell.col)) {
        this.callbacks.onDrop(fromCell.row, fromCell.col, target.row, target.col);
      } else {
        this.callbacks.onEndDrag();
      }
    } else if (fromCell) {
      this.callbacks.onTapCell(fromCell.row, fromCell.col);
    }

    this.downCell = null;
    this.updateHighlights();
  };

  private handlePointerCancel = (e: PointerEvent): void => {
    if (this.disposed || !this.pointerDown || e.pointerId !== this.pointerId) return;

    const wasDragging = this.isDragging;
    const fromCell = this.downCell;

    this.pointerDown = false;
    this.pointerId = null;
    this.isDragging = false;
    this.dragItemId = null;
    this.hoveredCell = null;
    this.destroyDragProxy();

    if (fromCell) {
      const srcNode = this.cellNodes.get(`${fromCell.row},${fromCell.col}`);
      if (srcNode?.itemGroup) srcNode.itemGroup.visible = true;
    }

    if (wasDragging) {
      this.callbacks.onEndDrag();
    }

    this.downCell = null;
    this.updateHighlights();
  };

  private createDragProxy(itemId: string): void {
    this.destroyDragProxy();
    const assetKey = getAssetKeyForBoardEntity(itemId);
    const proxy = createDieCutCardboardMesh(
      assetKey,
      CELL_SIZE * 0.96,
      CELL_SIZE * 0.96,
      this.textureCache,
      true
    );
    proxy.rotation.x = -0.35;
    this.scene.add(proxy);
    this.dragProxyGroup = proxy;
  }

  private destroyDragProxy(): void {
    if (!this.dragProxyGroup) return;
    this.scene.remove(this.dragProxyGroup);
    disposeObjectTree(this.dragProxyGroup);
    this.dragProxyGroup = null;
  }

  private emitOverlayProjections(force = false): void {
    if (!this.callbacks.onOverlayProjections) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width <= 0 || height <= 0) return;

    const projMap = new Map<string, { x: number; y: number }>();
    const vec = new THREE.Vector3();
    let sig = `${width}x${height}:`;

    for (const [key, node] of this.cellNodes.entries()) {
      vec.set(node.worldX, 0.35, node.worldZ);
      vec.project(this.camera);
      const x = Math.round(((vec.x + 1) / 2) * width);
      const y = Math.round(((-vec.y + 1) / 2) * height);
      projMap.set(key, { x, y });
      sig += `${key}=${x},${y};`;
    }

    if (force || sig !== this.lastProjectionKey) {
      this.lastProjectionKey = sig;
      this.callbacks.onOverlayProjections(projMap);
    }
  }

  private startLoop(): void {
    const tick = (nowMs: number) => {
      if (this.disposed) return;
      this.rafId = window.requestAnimationFrame(tick);

      if (!this.reducedMotion) {
        const t = nowMs * 0.0022;
        // 1. 2.5D standee squash-and-stretch breathing + gentle wobble
        for (const s of this.standeeNodes) {
          const wave = Math.sin(t + s.phaseOffset);
          const wobble = Math.sin(t * 0.72 + s.phaseOffset);
          s.group.scale.set(1 - wave * 0.015, 1 + wave * 0.025, 1);
          s.group.rotation.z = wobble * 0.028;
        }

        // 2. Board item bouncy squash-and-stretch merge/spawn pop animations
        for (const node of this.cellNodes.values()) {
          if (node.itemGroup && node.popStartMs > 0) {
            const elapsed = nowMs - node.popStartMs;
            if (elapsed < 340) {
              const p = elapsed / 340;
              const bounce = Math.sin(p * Math.PI) * 0.24 * (1 - p * 0.4);
              node.itemGroup.scale.set(1 + bounce * 0.85, 1 + bounce * 1.1, 1);
            } else {
              node.itemGroup.scale.set(1, 1, 1);
              node.popStartMs = 0;
            }
          }
        }
      }

      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    window.cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerCancel);

    this.destroyDragProxy();
    disposeObjectTree(this.scene);
    this.scene.clear();
    this.cellNodes.clear();
    this.hitboxMeshes = [];
    this.standeeNodes = [];
    this.textureCache.dispose();

    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
