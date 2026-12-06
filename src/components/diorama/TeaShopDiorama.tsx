import { useCallback, useEffect, useRef, useState } from 'react';
import { Application, Container, Graphics, Text, TextStyle } from 'pixi.js';
import { useGameStore } from '../../store/useGameStore';
import { getAssetEntry, shouldRenderRealAsset } from '../../data/assetsManifest';
import { DEFAULT_LOADOUTS } from '../../data/gacha';
import { PIXI_TEXT_DEFAULTS } from '../../data/uiTokens';
import type { CharacterLoadout } from '../../types/cosmetics';
import type { ExpressionId } from '../../types/narrative';
import { CharacterRigContainer } from './CharacterRigContainer';
import {
  createStreetEventNode,
  renderRenovationLayer,
  type StreetEventType,
} from './dioramaLayers';

export interface TeaShopDioramaProps {
  activeCharacterId?: string;
  partnerCharacterId?: string;
  expression?: ExpressionId;
  shutterOpen?: boolean;
  loadouts?: Record<string, CharacterLoadout>;
  characterLoadouts?: Partial<Record<string, CharacterLoadout>>;
  shopRenovations?: Record<string, number>;
  streetEventsDisabled?: boolean;
  className?: string;
  onCharacterTap?: (characterId: string) => void;
  onStreetEventTap?: (type: StreetEventType) => void;
}

const CANVAS_FONT_FAMILY = PIXI_TEXT_DEFAULTS.fontFamily;

const LOGICAL_WIDTH = 430;
const LOGICAL_HEIGHT = 176;

const OUTLINE = 0x4a3525;
const PAPER_BG = 0xf7efe2;
const WOOD_LIGHT = 0xc89b6e;
const WOOD_DARK = 0x8c5e35;
const VERMILION = 0xe85d4a;
const GOLD = 0xf4b942;

function getStandeeKeyForCustomer(customerId: string | undefined, customerName: string): string {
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

const ALLEY_STANDEE_SLOTS = [
  { left: '64%', bottom: '4%',  heightClass: 'h-[62%]', zIndex: 16 }, // 隊伍第 1 位：腳踩櫃檯旁石板地
  { left: '76%', bottom: '11%', heightClass: 'h-[59%]', zIndex: 15 }, // 隊伍第 2 位：沿石板路向後排隊
  { left: '88%', bottom: '18%', heightClass: 'h-[56%]', zIndex: 14 }, // 隊伍第 3 位：隊尾遠景
] as const;

export function TeaShopDiorama({
  activeCharacterId = 'bobo',
  partnerCharacterId = 'ahong',
  expression = 'deadpan',
  shutterOpen = true,
  loadouts = DEFAULT_LOADOUTS,
  characterLoadouts,
  shopRenovations = {},
  streetEventsDisabled = false,
  className = '',
  onCharacterTap,
  onStreetEventTap,
}: TeaShopDioramaProps) {
  const effectiveLoadouts = characterLoadouts ?? loadouts;

  const hostRef = useRef<HTMLDivElement | null>(null);
  const rigMapRef = useRef<Map<string, CharacterRigContainer>>(new Map());
  const shutterRef = useRef<Container | null>(null);
  const renovationLayerRef = useRef<Container | null>(null);
  const streetEventLayerRef = useRef<Container | null>(null);
  const activeEventNodeRef = useRef<Container | null>(null);
  const activeEventBaseYRef = useRef(150);
  const activeEventTimeRef = useRef(0);
  const eventToggleRef = useRef(false);

  const initialSpawnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const spawnIntervalRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const despawnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reducedMotionRef = useRef(false);
  const shutterOpenRef = useRef(shutterOpen);
  const streetEventsDisabledRef = useRef(streetEventsDisabled);
  const shopRenovationsRef = useRef(shopRenovations);
  const effectiveLoadoutsRef = useRef(effectiveLoadouts);
  const onCharacterTapRef = useRef(onCharacterTap);
  const onStreetEventTapRef = useRef(onStreetEventTap);

  shutterOpenRef.current = shutterOpen;
  streetEventsDisabledRef.current = streetEventsDisabled;
  shopRenovationsRef.current = shopRenovations;
  effectiveLoadoutsRef.current = effectiveLoadouts;
  onCharacterTapRef.current = onCharacterTap;
  onStreetEventTapRef.current = onStreetEventTap;

  const [fallbackMode, setFallbackMode] = useState(false);
  const [bgImgError, setBgImgError] = useState(false);

  const streetMeta = getAssetEntry('diorama_street_bg');
  const counterFgMeta = getAssetEntry('diorama_counter_fg');
  const useRealBg = shouldRenderRealAsset(streetMeta) && !bgImgError;
  const boboStandee = getAssetEntry('standee_bobo');
  const orders = useGameStore((s) => s.orders);
  const visitingStandees = orders
    .filter((o) => !o.fulfilled)
    .slice(0, 3)
    .map((order, idx) => ({
      orderId: order.id,
      customerName: order.customerName,
      asset: getAssetEntry(getStandeeKeyForCustomer(order.customerId, order.customerName)),
      slot: ALLEY_STANDEE_SLOTS[idx],
    }));

  const despawnStreetEvent = useCallback(() => {
    if (despawnTimerRef.current) {
      clearTimeout(despawnTimerRef.current);
      despawnTimerRef.current = null;
    }
    const node = activeEventNodeRef.current;
    if (node) {
      node.removeFromParent();
      node.destroy({ children: true });
      activeEventNodeRef.current = null;
    }
  }, []);

  const spawnStreetEvent = useCallback(() => {
    const layer = streetEventLayerRef.current;
    if (!layer || activeEventNodeRef.current || !shutterOpenRef.current || streetEventsDisabledRef.current) return;

    eventToggleRef.current = !eventToggleRef.current;
    const type: StreetEventType = eventToggleRef.current ? 'thief' : 'flyer';
    const x = type === 'thief' ? 58 : 224;
    const y = type === 'thief' ? 148 : 152;

    const node = createStreetEventNode(type, (tappedType) => {
      onStreetEventTapRef.current?.(tappedType);
      despawnStreetEvent();
    });
    node.position.set(x, y);

    activeEventBaseYRef.current = y;
    activeEventTimeRef.current = 0;
    activeEventNodeRef.current = node;
    layer.addChild(node);

    despawnTimerRef.current = setTimeout(() => {
      despawnStreetEvent();
    }, 9000);
  }, [despawnStreetEvent]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
    };
    mq.addEventListener('change', onChange);
    return () => {
      mq.removeEventListener('change', onChange);
    };
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let destroyed = false;
    let app: Application | null = null;

    const initPixi = async () => {
      try {
        const containerW = host.clientWidth || LOGICAL_WIDTH;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const renderResolution = Math.max(
          3,
          Math.min(4, (containerW / LOGICAL_WIDTH) * dpr * 1.5),
        );

        const instance = new Application();
        await instance.init({
          width: LOGICAL_WIDTH,
          height: LOGICAL_HEIGHT,
          ...(useRealBg ? { backgroundAlpha: 0 } : { backgroundColor: PAPER_BG }),
          antialias: true,
          roundPixels: true,
          resolution: renderResolution,
          autoDensity: false,
        });

        if (destroyed) {
          instance.destroy(true, { children: true });
          return;
        }

        app = instance;
        host.innerHTML = '';
        const canvas = instance.canvas;
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.display = 'block';
        host.appendChild(canvas);

        const stage = instance.stage;
        stage.sortableChildren = true;

        // 1. Isometric street backdrop & floor tiles (shown only when real backdrop is unavailable)
        const counterMeta = getAssetEntry('diorama_counter');

        if (!useRealBg) {
          const bgLayer = new Container();
          bgLayer.zIndex = 1;
          const sky = new Graphics();
          sky.rect(0, 0, LOGICAL_WIDTH, 112);
          sky.fill(Number(streetMeta.fallbackColor.replace('#', '0x')) || PAPER_BG);

          // Isometric street floor
          const floor = new Graphics();
          floor.rect(0, 112, LOGICAL_WIDTH, 64);
          floor.fill(0xe8d5bc);
          floor.moveTo(0, 112);
          floor.lineTo(LOGICAL_WIDTH, 112);
          floor.stroke({ width: 2.5, color: OUTLINE });

          // Isometric tile seams
          for (let x = -40; x < LOGICAL_WIDTH + 40; x += 56) {
            floor.moveTo(x, 112);
            floor.lineTo(x + 36, 176);
            floor.stroke({ width: 1.5, color: WOOD_DARK, alpha: 0.35 });
          }

          // Shop awning & hanging lantern
          const shopFrame = new Graphics();
          shopFrame.roundRect(14, 14, 154, 34, 10);
          shopFrame.fill(VERMILION);
          shopFrame.stroke({ width: 2.5, color: OUTLINE });

          const signText = new Text({
            text: `${streetMeta.fallbackEmoji} 巷口靈茶舖`,
            resolution: 3,
            style: new TextStyle({
              fontFamily: CANVAS_FONT_FAMILY,
              fontSize: 14,
              fontWeight: 'bold',
              fill: PAPER_BG,
            }),
          });
          signText.position.set(26, 22);

          const lantern = new Graphics();
          lantern.circle(384, 38, 16);
          lantern.fill(GOLD);
          lantern.stroke({ width: 2.5, color: OUTLINE });

          bgLayer.addChild(sky, floor, shopFrame, signText, lantern);
          stage.addChild(bgLayer);
        }

        // 2. 2.5D Isometric wooden tea counter (greybox fallback only)
        if (!useRealBg) {
          const counterLayer = new Container();
          counterLayer.zIndex = 20;
          const counter = new Graphics();
          counter.roundRect(96, 122, 238, 42, 10);
          counter.fill(Number(counterMeta.fallbackColor.replace('#', '0x')) || WOOD_LIGHT);
          counter.stroke({ width: 3, color: OUTLINE });
          counter.roundRect(102, 126, 226, 10, 5);
          counter.fill(0xdcb48a);

          const counterLabel = new Text({
            text: `${counterMeta.fallbackEmoji} 靈茶櫃檯`,
            resolution: 3,
            style: new TextStyle({
              fontFamily: CANVAS_FONT_FAMILY,
              fontSize: 13,
              fontWeight: 'bold',
              fill: OUTLINE,
            }),
          });
          counterLabel.anchor.set(0.5);
          counterLabel.position.set(215, 149);
          counterLayer.addChild(counter, counterLabel);
          stage.addChild(counterLayer);
        }

        // 2.5 Renovation visual layer
        const renovationLayer = new Container();
        renovationLayer.zIndex = 22;
        renovationLayer.label = 'renovation_layer';
        renderRenovationLayer(renovationLayer, shopRenovationsRef.current);
        renovationLayerRef.current = renovationLayer;
        stage.addChild(renovationLayer);

        // 3. 8-Layer Paperdoll Character Rigs (greybox fallback only)
        rigMapRef.current.clear();
        if (!useRealBg) {
          const partnerRig = new CharacterRigContainer({
            characterId: partnerCharacterId,
            loadout:
              effectiveLoadoutsRef.current[partnerCharacterId] ??
              DEFAULT_LOADOUTS[partnerCharacterId],
            expression: 'deadpan',
          });
          partnerRig.position.set(288, 134);
          partnerRig.scale.set(0.52);
          partnerRig.zIndex = 15;
          partnerRig.eventMode = 'static';
          partnerRig.cursor = 'pointer';
          partnerRig.on('pointerdown', () => onCharacterTapRef.current?.(partnerCharacterId));
          rigMapRef.current.set(partnerCharacterId, partnerRig);
          stage.addChild(partnerRig);

          const mainRig = new CharacterRigContainer({
            characterId: activeCharacterId,
            loadout:
              effectiveLoadoutsRef.current[activeCharacterId] ??
              DEFAULT_LOADOUTS[activeCharacterId],
            expression,
          });
          mainRig.position.set(148, 146);
          mainRig.scale.set(0.58);
          mainRig.zIndex = 30;
          mainRig.eventMode = 'static';
          mainRig.cursor = 'pointer';
          mainRig.on('pointerdown', () => onCharacterTapRef.current?.(activeCharacterId));
          rigMapRef.current.set(activeCharacterId, mainRig);
          stage.addChild(mainRig);
        }

        // 3.5 Interactive Street Events layer (thief & flyer)
        const streetEventLayer = new Container();
        streetEventLayer.zIndex = 45;
        streetEventLayer.label = 'street_event_layer';
        streetEventLayerRef.current = streetEventLayer;
        stage.addChild(streetEventLayer);

        // 4. Rolling shutter overlay for Stage 1 login
        const shutter = new Container();
        shutter.zIndex = 90;
        const shutterBody = new Graphics();
        shutterBody.rect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT * 0.62);
        shutterBody.fill(0xcab69d);
        shutterBody.stroke({ width: 3, color: OUTLINE });
        for (let y = 18; y < LOGICAL_HEIGHT * 0.6; y += 18) {
          shutterBody.moveTo(0, y);
          shutterBody.lineTo(LOGICAL_WIDTH, y);
          shutterBody.stroke({ width: 2, color: WOOD_DARK, alpha: 0.45 });
        }
        shutter.addChild(shutterBody);
        shutter.visible = !shutterOpenRef.current;
        shutterRef.current = shutter;
        stage.addChild(shutter);

        // 5. Jelly bounce & street event float ticker (respects prefers-reduced-motion)
        instance.ticker.add((ticker) => {
          const dt = ticker.deltaMS / 1000;
          const m = rigMapRef.current.get(activeCharacterId);
          const p = rigMapRef.current.get(partnerCharacterId);
          if (reducedMotionRef.current) {
            if (m) m.scale.set(0.58, 0.58);
            if (p) p.scale.set(0.52, 0.52);
            if (activeEventNodeRef.current) {
              activeEventNodeRef.current.y = activeEventBaseYRef.current;
            }
            return;
          }

          if (m) {
            m.updateBounce(dt, true);
            m.scale.set(m.scale.x * 0.58, m.scale.y * 0.58);
          }
          if (p) {
            p.updateBounce(dt, false);
            p.scale.set(p.scale.x * 0.52, p.scale.y * 0.52);
          }
          if (activeEventNodeRef.current) {
            activeEventTimeRef.current += dt;
            activeEventNodeRef.current.y =
              activeEventBaseYRef.current + Math.sin(activeEventTimeRef.current * 4.2) * 3.5;
          }
        });

        const scheduleNextSpawn = () => {
          const delayMs = 35000 + Math.floor(Math.random() * 10001);
          spawnIntervalRef.current = setTimeout(() => {
            if (destroyed) return;
            spawnStreetEvent();
            scheduleNextSpawn();
          }, delayMs);
        };

        initialSpawnTimerRef.current = setTimeout(() => {
          if (destroyed) return;
          spawnStreetEvent();
          scheduleNextSpawn();
        }, 20000);
      } catch {
        if (!destroyed) {
          setFallbackMode(true);
        }
      }
    };

    void initPixi();

    return () => {
      destroyed = true;
      if (initialSpawnTimerRef.current) {
        clearTimeout(initialSpawnTimerRef.current);
        initialSpawnTimerRef.current = null;
      }
      if (spawnIntervalRef.current) {
        clearTimeout(spawnIntervalRef.current);
        spawnIntervalRef.current = null;
      }
      despawnStreetEvent();
      rigMapRef.current.clear();
      renovationLayerRef.current = null;
      streetEventLayerRef.current = null;
      shutterRef.current = null;
      if (app) {
        app.destroy(true, { children: true });
      }
    };
  }, [activeCharacterId, partnerCharacterId, useRealBg, spawnStreetEvent, despawnStreetEvent]);

  useEffect(() => {
    const mainRig = rigMapRef.current.get(activeCharacterId);
    if (mainRig) {
      mainRig.setExpression(expression);
    }
  }, [activeCharacterId, expression]);

  useEffect(() => {
    for (const [id, rig] of rigMapRef.current.entries()) {
      const nextLoadout = effectiveLoadouts[id] ?? DEFAULT_LOADOUTS[id];
      if (nextLoadout) {
        rig.setLoadout(nextLoadout);
      }
    }
  }, [effectiveLoadouts]);

  useEffect(() => {
    if (renovationLayerRef.current) {
      renderRenovationLayer(renovationLayerRef.current, shopRenovations);
    }
  }, [shopRenovations]);

  useEffect(() => {
    if (shutterRef.current) {
      shutterRef.current.visible = !shutterOpen;
    }
    if (!shutterOpen || streetEventsDisabled) {
      despawnStreetEvent();
    }
  }, [shutterOpen, streetEventsDisabled, despawnStreetEvent]);

  if (fallbackMode) {
    return (
      <div
        data-testid="tea-shop-diorama"
        className={`relative flex h-full w-full items-center justify-between overflow-hidden bg-[#F7EFE2] px-4 text-[#4A3525] ${className}`}
      >
        {useRealBg && (
          <img
            src={streetMeta.path}
            alt="巷口靈茶舖立體紙雕佈景"
            onError={() => setBgImgError(true)}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
          />
        )}
        <div className="relative z-10 rounded-lg border-2 border-[#4A3525] bg-[#E85D4A] px-2.5 py-1 text-xs font-bold text-[#F7EFE2]">
          🏮 巷口靈茶舖
        </div>
        <div className="relative z-10 rounded-xl border-2 border-[#4A3525] bg-[#C89B6E] px-4 py-2 text-xs font-bold">
          🍡 {activeCharacterId} · {expression}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="tea-shop-diorama"
      className={`relative h-full w-full overflow-hidden bg-[#F7EFE2] ${className}`}
    >
      {useRealBg && (
        <img
          src={streetMeta.path}
          alt="巷口靈茶舖立體紙雕佈景"
          onError={() => setBgImgError(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
      )}

      {/* 頂部小紙燈籠與「現萃靈茶舖」小牌匾（僅灰盒佔位模式顯示） */}
      {!useRealBg && (
        <div className="pointer-events-none absolute top-1 right-3 left-3 z-20 hidden items-start justify-between lg:flex">
          <svg width="20" height="26" viewBox="0 0 26 34" fill="none" aria-hidden="true">
            <line x1="13" y1="0" x2="13" y2="5" stroke="#4A3525" strokeWidth="2" />
            <ellipse cx="13" cy="17" rx="10" ry="11" fill="#E85D4A" stroke="#4A3525" strokeWidth="2" />
            <rect x="9" y="5" width="8" height="3" rx="1" fill="#F4B942" stroke="#4A3525" strokeWidth="1.5" />
            <rect x="9" y="26" width="8" height="3" rx="1" fill="#F4B942" stroke="#4A3525" strokeWidth="1.5" />
          </svg>
          <span className="qh-sticker-shadow-sm qh-tag -rotate-1 rounded border-2 border-[#4A3525] bg-[#FFF3C4] qh-type-tag text-[#4A3525]">
            現萃靈茶舖
          </span>
          <svg width="20" height="26" viewBox="0 0 26 34" fill="none" aria-hidden="true">
            <line x1="13" y1="0" x2="13" y2="5" stroke="#4A3525" strokeWidth="2" />
            <ellipse cx="13" cy="17" rx="10" ry="11" fill="#E85D4A" stroke="#4A3525" strokeWidth="2" />
            <rect x="9" y="5" width="8" height="3" rx="1" fill="#F4B942" stroke="#4A3525" strokeWidth="1.5" />
            <rect x="9" y="26" width="8" height="3" rx="1" fill="#F4B942" stroke="#4A3525" strokeWidth="1.5" />
          </svg>
        </div>
      )}

      {/* PixiJS v8 互動畫布（灰盒佔位／改裝件／街頭事件／鐵捲門） */}
      <div ref={hostRef} className="relative z-10 h-full w-full" />

      {/* v1.9 Papercraft 來客紙雕立牌演出層（波波站於櫃檯內側，前景櫃檯遮擋下半身） */}
      {useRealBg && shouldRenderRealAsset(boboStandee) && (
        <img
          src={boboStandee.path}
          alt="波波立牌"
          draggable={false}
          onClick={
            onCharacterTap ? () => onCharacterTapRef.current?.(activeCharacterId) : undefined
          }
          style={{ left: '39%', bottom: '29%', zIndex: 11 }}
          className={`absolute h-[65%] w-auto -translate-x-1/2 object-contain drop-shadow-[0_2px_2px_rgba(74,53,37,0.35)] ${
            onCharacterTap ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
          }`}
        />
      )}
      {useRealBg && shouldRenderRealAsset(counterFgMeta) && (
        <img
          src={counterFgMeta.path}
          alt=""
          aria-hidden="true"
          draggable={false}
          style={{ zIndex: 12 }}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
      )}
      {useRealBg &&
        visitingStandees.map(({ orderId, customerName, asset, slot }) =>
          shouldRenderRealAsset(asset) ? (
            <img
              key={orderId}
              src={asset.path}
              alt={customerName}
              draggable={false}
              style={{ left: slot.left, bottom: slot.bottom, zIndex: slot.zIndex }}
              className={`pointer-events-none absolute ${slot.heightClass} w-auto -translate-x-1/2 object-contain drop-shadow-[0_2px_2px_rgba(74,53,37,0.35)]`}
            />
          ) : null
        )}

      {/* 底部木櫃台沿 ＋ 波波／阿宏立體紙牌名牌（僅灰盒佔位模式顯示） */}
      {!useRealBg && (
        <>
          <div className="pointer-events-none absolute inset-x-0 bottom-3.5 z-20 flex items-center justify-between px-4 lg:bottom-4 lg:px-6">
            <span className="qh-tag qh-type-tag rounded-full border-2 border-[#4A3525] bg-[#FFF3C4] text-[#4A3525]">
              波波 Bobo
            </span>
            <span className="qh-tag qh-type-tag rounded-full border-2 border-[#4A3525] bg-[#FFF8EE] text-[#4A3525]">
              阿宏 Ahong
            </span>
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex h-3 items-center justify-center border-t-2 border-[#4A3525] bg-[#C89B6E] lg:h-3.5">
            <span className="h-1 w-20 rounded-full bg-[#8C5E35]/45" />
          </div>
        </>
      )}
    </div>
  );
}
