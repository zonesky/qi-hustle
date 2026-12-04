import { Container, Graphics, Text, TextStyle } from 'pixi.js';
import { PIXI_TEXT_DEFAULTS } from '../../data/uiTokens';

export type StreetEventType = 'thief' | 'flyer';

const CANVAS_FONT_FAMILY = PIXI_TEXT_DEFAULTS.fontFamily;

export const DIORAMA_COLORS = {
  outline: 0x4a3525,
  paperBg: 0xf7efe2,
  cream: 0xfff3c4,
  woodLight: 0xc89b6e,
  woodMid: 0xb07d4f,
  woodDark: 0x8c5e35,
  vermilion: 0xe85d4a,
  gold: 0xf4b942,
  bamboo: 0x7ca982,
  bambooDark: 0x4f7a56,
  thiefCoat: 0x6b5b7b,
  flyerShirt: 0xf4b942,
} as const;

function clampLevel(level: number | undefined): number {
  if (!Number.isFinite(level)) return 0;
  return Math.max(0, Math.min(3, Math.floor(level as number)));
}

function destroyChildren(container: Container): void {
  const removed = container.removeChildren();
  for (const child of removed) {
    child.destroy({ children: true });
  }
}

/**
 * Rebuild PixiJS v8 vector renovation accents based on `shopRenovations` levels.
 * All strokes use `#4A3525` (never pure black).
 */
export function renderRenovationLayer(
  layer: Container,
  shopRenovations: Record<string, number> = {},
): void {
  destroyChildren(layer);

  const lanternsLv = clampLevel(shopRenovations.reno_lanterns);
  const counterLv = clampLevel(shopRenovations.reno_counter);
  const catShrineLv = clampLevel(shopRenovations.reno_cat_shrine);
  const bambooLv = clampLevel(shopRenovations.reno_bamboo_curtain);

  if (bambooLv > 0) {
    layer.addChild(buildBambooCurtain(bambooLv));
  }
  if (lanternsLv > 0) {
    layer.addChild(buildLanterns(lanternsLv));
  }
  if (counterLv > 0) {
    layer.addChild(buildCounterUpgrades(counterLv));
  }
  if (catShrineLv > 0) {
    layer.addChild(buildCatShrine(catShrineLv));
  }
}

function buildLanterns(level: number): Container {
  const group = new Container();
  group.label = 'reno_lanterns';

  const positions =
    level === 1
      ? [{ x: 356, y: 34 }]
      : level === 2
        ? [
            { x: 332, y: 32 },
            { x: 374, y: 38 },
          ]
        : [
            { x: 184, y: 26 },
            { x: 332, y: 32 },
            { x: 374, y: 38 },
          ];

  const g = new Graphics();

  for (const pos of positions) {
    if (level >= 2) {
      g.circle(pos.x, pos.y + 4, 19);
      g.fill({ color: DIORAMA_COLORS.gold, alpha: 0.24 });
    }

    // Hanging cord
    g.moveTo(pos.x, 0);
    g.lineTo(pos.x, pos.y - 12);
    g.stroke({ width: 2, color: DIORAMA_COLORS.outline });

    // Lantern body
    g.ellipse(pos.x, pos.y, 11, 13);
    g.fill(level >= 3 ? DIORAMA_COLORS.vermilion : DIORAMA_COLORS.gold);
    g.stroke({ width: 2.2, color: DIORAMA_COLORS.outline });

    // Gold caps
    g.roundRect(pos.x - 5, pos.y - 14, 10, 4, 1.5);
    g.fill(DIORAMA_COLORS.gold);
    g.stroke({ width: 1.5, color: DIORAMA_COLORS.outline });

    g.roundRect(pos.x - 5, pos.y + 10, 10, 4, 1.5);
    g.fill(DIORAMA_COLORS.gold);
    g.stroke({ width: 1.5, color: DIORAMA_COLORS.outline });

    // Tassel at level 3
    if (level >= 3) {
      g.moveTo(pos.x, pos.y + 14);
      g.lineTo(pos.x, pos.y + 22);
      g.stroke({ width: 2, color: DIORAMA_COLORS.gold });
    }
  }

  group.addChild(g);
  return group;
}

function buildCounterUpgrades(level: number): Container {
  const group = new Container();
  group.label = 'reno_counter';

  const g = new Graphics();

  // Hinoki wood trim & gold corner brackets on the counter (x: 96..334, y: 122..164)
  g.roundRect(96, 120, 238, 12, 6);
  g.fill(level >= 2 ? DIORAMA_COLORS.woodLight : DIORAMA_COLORS.woodMid);
  g.stroke({ width: 2.5, color: DIORAMA_COLORS.outline });

  if (level >= 2) {
    // Gold inlay strip
    g.roundRect(110, 124, 210, 4, 2);
    g.fill(DIORAMA_COLORS.gold);
  }

  // Shaker cups & tea jars on counter
  const cupCount = level;
  for (let i = 0; i < cupCount; i++) {
    const cx = 122 + i * 24;
    const cy = 113;
    g.roundRect(cx - 6, cy - 8, 12, 15, 3);
    g.fill(i === 1 ? DIORAMA_COLORS.gold : DIORAMA_COLORS.paperBg);
    g.stroke({ width: 2, color: DIORAMA_COLORS.outline });

    // Lid
    g.roundRect(cx - 7, cy - 11, 14, 4, 2);
    g.fill(DIORAMA_COLORS.vermilion);
    g.stroke({ width: 1.6, color: DIORAMA_COLORS.outline });
  }

  group.addChild(g);
  return group;
}

function buildCatShrine(level: number): Container {
  const group = new Container();
  group.label = 'reno_cat_shrine';

  const baseX = 374;
  const baseY = 144;
  const g = new Graphics();

  // Wooden pedestal
  g.roundRect(baseX - 24, baseY - 4, 48, 20, 5);
  g.fill(DIORAMA_COLORS.woodLight);
  g.stroke({ width: 2.5, color: DIORAMA_COLORS.outline });

  // Mini shrine roof at level >= 2
  if (level >= 2) {
    g.moveTo(baseX - 26, baseY - 26);
    g.lineTo(baseX, baseY - 40);
    g.lineTo(baseX + 26, baseY - 26);
    g.closePath();
    g.fill(DIORAMA_COLORS.vermilion);
    g.stroke({ width: 2.2, color: DIORAMA_COLORS.outline });
  }

  // Orange lucky cat body
  g.roundRect(baseX - 11, baseY - 24, 22, 20, 8);
  g.fill(DIORAMA_COLORS.gold);
  g.stroke({ width: 2, color: DIORAMA_COLORS.outline });

  // Cat ears
  g.moveTo(baseX - 9, baseY - 22);
  g.lineTo(baseX - 11, baseY - 30);
  g.lineTo(baseX - 3, baseY - 24);
  g.closePath();
  g.fill(DIORAMA_COLORS.gold);
  g.stroke({ width: 1.8, color: DIORAMA_COLORS.outline });

  g.moveTo(baseX + 9, baseY - 22);
  g.lineTo(baseX + 11, baseY - 30);
  g.lineTo(baseX + 3, baseY - 24);
  g.closePath();
  g.fill(DIORAMA_COLORS.gold);
  g.stroke({ width: 1.8, color: DIORAMA_COLORS.outline });

  // Gold aura & coin at level 3
  if (level >= 3) {
    g.circle(baseX, baseY - 14, 17);
    g.stroke({ width: 2, color: DIORAMA_COLORS.gold, alpha: 0.7 });
  }

  const label = new Text({
    text: level >= 3 ? '🐱✨' : '🐱',
    resolution: 3,
    style: new TextStyle({
      fontFamily: CANVAS_FONT_FAMILY,
      fontSize: 12,
      fontWeight: 'bold',
      fill: DIORAMA_COLORS.outline,
    }),
  });
  label.anchor.set(0.5);
  label.position.set(baseX, baseY + 6);

  group.addChild(g, label);
  return group;
}

function buildBambooCurtain(level: number): Container {
  const group = new Container();
  group.label = 'reno_bamboo_curtain';

  const g = new Graphics();
  const startX = 22;
  const slatCount = 3 + level * 2;
  const slatWidth = 10;
  const slatGap = 3;
  const totalW = slatCount * (slatWidth + slatGap) - slatGap;

  // Top bamboo rod
  g.roundRect(startX - 4, 52, totalW + 8, 7, 3.5);
  g.fill(DIORAMA_COLORS.woodDark);
  g.stroke({ width: 2, color: DIORAMA_COLORS.outline });

  for (let i = 0; i < slatCount; i++) {
    const sx = startX + i * (slatWidth + slatGap);
    const height = 28 + (i % 2) * 5 + level * 2;
    g.roundRect(sx, 58, slatWidth, height, 3);
    g.fill(i % 2 === 0 ? DIORAMA_COLORS.bamboo : DIORAMA_COLORS.bambooDark);
    g.stroke({ width: 1.8, color: DIORAMA_COLORS.outline });
  }

  // Vermilion talisman seal at level >= 2
  if (level >= 2) {
    const sealX = startX + totalW / 2 - 7;
    g.roundRect(sealX, 62, 14, 20, 2);
    g.fill(level >= 3 ? DIORAMA_COLORS.gold : DIORAMA_COLORS.vermilion);
    g.stroke({ width: 1.8, color: DIORAMA_COLORS.outline });
  }

  group.addChild(g);
  return group;
}

/**
 * Create an interactive clickable Street Event PixiJS container (`thief` or `flyer`).
 * Uses >= 48x48 logical hit bounds and `#4A3525` stroke.
 */
export function createStreetEventNode(
  type: StreetEventType,
  onTap: (type: StreetEventType) => void,
): Container {
  const container = new Container();
  container.label = `street_event_${type}`;
  container.eventMode = 'static';
  container.cursor = 'pointer';

  const isThief = type === 'thief';
  const g = new Graphics();

  // Invisible generous touch hit-pad (>= 52x56)
  g.roundRect(-26, -34, 52, 58, 12);
  g.fill({ color: DIORAMA_COLORS.paperBg, alpha: 0.01 });

  // Ground shadow
  g.ellipse(0, 18, 18, 6);
  g.fill({ color: DIORAMA_COLORS.outline, alpha: 0.22 });

  // Paper-cutout character body
  g.roundRect(-14, -12, 28, 28, 10);
  g.fill(isThief ? DIORAMA_COLORS.thiefCoat : DIORAMA_COLORS.flyerShirt);
  g.stroke({ width: 2.5, color: DIORAMA_COLORS.outline });

  // Head
  g.circle(0, -20, 11);
  g.fill(DIORAMA_COLORS.paperBg);
  g.stroke({ width: 2.5, color: DIORAMA_COLORS.outline });

  // Alert / action badge
  g.roundRect(-26, -42, 52, 18, 9);
  g.fill(isThief ? DIORAMA_COLORS.vermilion : DIORAMA_COLORS.cream);
  g.stroke({ width: 2, color: DIORAMA_COLORS.outline });

  const badgeText = new Text({
    text: isThief ? '⚠️ 偷茶賊' : '📜 傳單',
    resolution: 3,
    style: new TextStyle({
      fontFamily: CANVAS_FONT_FAMILY,
      fontSize: 12,
      fontWeight: 'bold',
      fill: isThief ? DIORAMA_COLORS.paperBg : DIORAMA_COLORS.outline,
    }),
  });
  badgeText.anchor.set(0.5);
  badgeText.position.set(0, -33);

  const faceText = new Text({
    text: isThief ? 'Ò_Ó' : '^▽^',
    resolution: 3,
    style: new TextStyle({
      fontFamily: CANVAS_FONT_FAMILY,
      fontSize: 12,
      fontWeight: 'bold',
      fill: DIORAMA_COLORS.outline,
    }),
  });
  faceText.anchor.set(0.5);
  faceText.position.set(0, -20);

  container.addChild(g, badgeText, faceText);
  container.on('pointerdown', () => onTap(type));

  return container;
}
