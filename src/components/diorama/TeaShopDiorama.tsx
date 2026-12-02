import { useEffect, useRef, useState } from 'react';
import { Application, Container, Graphics, Text, TextStyle } from 'pixi.js';
import { getAssetEntry, shouldRenderRealAsset } from '../../data/assetsManifest';
import { DEFAULT_LOADOUTS } from '../../data/gacha';
import type { CharacterLoadout } from '../../types/cosmetics';
import type { ExpressionId } from '../../types/narrative';
import { CharacterRigContainer } from './CharacterRigContainer';

export interface TeaShopDioramaProps {
  activeCharacterId?: string;
  partnerCharacterId?: string;
  expression?: ExpressionId;
  shutterOpen?: boolean;
  loadouts?: Record<string, CharacterLoadout>;
  className?: string;
  onCharacterTap?: (characterId: string) => void;
}

const LOGICAL_WIDTH = 430;
const LOGICAL_HEIGHT = 176;

const OUTLINE = 0x4a3525;
const PAPER_BG = 0xf7efe2;
const WOOD_LIGHT = 0xc89b6e;
const WOOD_DARK = 0x8c5e35;
const VERMILION = 0xe85d4a;
const GOLD = 0xf4b942;

export function TeaShopDiorama({
  activeCharacterId = 'bobo',
  partnerCharacterId = 'ahong',
  expression = 'deadpan',
  shutterOpen = true,
  loadouts = DEFAULT_LOADOUTS,
  className = '',
  onCharacterTap,
}: TeaShopDioramaProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const rigMapRef = useRef<Map<string, CharacterRigContainer>>(new Map());
  const shutterRef = useRef<Container | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [bgImgError, setBgImgError] = useState(false);

  const streetMeta = getAssetEntry('diorama_street_bg');
  const useRealBg = shouldRenderRealAsset(streetMeta) && !bgImgError;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let destroyed = false;
    let app: Application | null = null;

    const initPixi = async () => {
      try {
        const instance = new Application();
        await instance.init({
          width: LOGICAL_WIDTH,
          height: LOGICAL_HEIGHT,
          ...(useRealBg ? { backgroundAlpha: 0 } : { backgroundColor: PAPER_BG }),
          antialias: true,
          resolution: Math.min(window.devicePixelRatio || 1, 2),
          autoDensity: true,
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
            style: new TextStyle({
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

        // 2. 2.5D Isometric wooden tea counter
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
          style: new TextStyle({
            fontSize: 11,
            fontWeight: 'bold',
            fill: OUTLINE,
          }),
        });
        counterLabel.anchor.set(0.5);
        counterLabel.position.set(215, 149);
        counterLayer.addChild(counter, counterLabel);
        stage.addChild(counterLayer);

        // 3. 8-Layer Paperdoll Character Rigs
        rigMapRef.current.clear();

        const partnerRig = new CharacterRigContainer({
          characterId: partnerCharacterId,
          loadout: loadouts[partnerCharacterId],
          expression: 'deadpan',
        });
        partnerRig.position.set(288, 134);
        partnerRig.scale.set(0.52);
        partnerRig.zIndex = 15;
        partnerRig.eventMode = 'static';
        partnerRig.cursor = 'pointer';
        partnerRig.on('pointerdown', () => onCharacterTap?.(partnerCharacterId));
        rigMapRef.current.set(partnerCharacterId, partnerRig);
        stage.addChild(partnerRig);

        const mainRig = new CharacterRigContainer({
          characterId: activeCharacterId,
          loadout: loadouts[activeCharacterId],
          expression,
        });
        mainRig.position.set(148, 146);
        mainRig.scale.set(0.58);
        mainRig.zIndex = 30;
        mainRig.eventMode = 'static';
        mainRig.cursor = 'pointer';
        mainRig.on('pointerdown', () => onCharacterTap?.(activeCharacterId));
        rigMapRef.current.set(activeCharacterId, mainRig);
        stage.addChild(mainRig);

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
        shutter.visible = !shutterOpen;
        shutterRef.current = shutter;
        stage.addChild(shutter);

        // 5. Jelly bounce ticker
        instance.ticker.add((ticker) => {
          const dt = ticker.deltaMS / 1000;
          const m = rigMapRef.current.get(activeCharacterId);
          const p = rigMapRef.current.get(partnerCharacterId);
          if (m) {
            m.updateBounce(dt, true);
            m.scale.set(m.scale.x * 0.58, m.scale.y * 0.58);
          }
          if (p) {
            p.updateBounce(dt, false);
            p.scale.set(p.scale.x * 0.52, p.scale.y * 0.52);
          }
        });
      } catch {
        if (!destroyed) {
          setFallbackMode(true);
        }
      }
    };

    void initPixi();

    return () => {
      destroyed = true;
      rigMapRef.current.clear();
      shutterRef.current = null;
      if (app) {
        app.destroy(true, { children: true });
      }
    };
  }, [activeCharacterId, partnerCharacterId, useRealBg]);

  useEffect(() => {
    const mainRig = rigMapRef.current.get(activeCharacterId);
    if (mainRig) {
      mainRig.setExpression(expression);
    }
  }, [activeCharacterId, expression]);

  useEffect(() => {
    for (const [id, rig] of rigMapRef.current.entries()) {
      if (loadouts[id]) {
        rig.setLoadout(loadouts[id]);
      }
    }
  }, [loadouts]);

  useEffect(() => {
    if (shutterRef.current) {
      shutterRef.current.visible = !shutterOpen;
    }
  }, [shutterOpen]);

  if (fallbackMode) {
    return (
      <div
        data-testid="tea-shop-diorama"
        className={`relative flex h-full w-full items-center justify-between overflow-hidden rounded-2xl border-2 border-[#4A3525] bg-[#F7EFE2] px-4 text-[#4A3525] ${className}`}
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
      <div ref={hostRef} className="relative z-10 h-full w-full" />
    </div>
  );
}
