import { Assets, Container, Graphics, Sprite, Text, TextStyle, Texture } from 'pixi.js';
import { getAssetEntry, shouldRenderRealAsset } from '../../data/assetsManifest';
import { CHARACTER_RIGS, COSMETIC_ITEMS } from '../../data/gacha';
import { PIXI_TEXT_DEFAULTS } from '../../data/uiTokens';
import type { AnchorTransform, CharacterLoadout, CosmeticItem, CosmeticSlot } from '../../types/cosmetics';
import type { ExpressionId } from '../../types/narrative';

const CANVAS_FONT_FAMILY = PIXI_TEXT_DEFAULTS.fontFamily;

const OUTLINE_COLOR = 0x4a3525;
const PAPER_COLOR = 0xf7efe2;
const WOOD_COLOR = 0xc89b6e;
const GOLD_COLOR = 0xf4b942;
const VERMILION_COLOR = 0xe85d4a;

const EXPRESSION_LABEL: Record<ExpressionId, string> = {
  deadpan: '• ᴥ •',
  sparkle: '★ ▽ ★',
  crying: 'T д T',
  rage_shake: '╬ 皿 ╬',
  blush_drunk: '/// ▽ ///',
  petrified: '□ _ □',
};

const SLOT_Z_INDEX: Record<CosmeticSlot | 'body_base' | 'expression', number> = {
  mount: 10,
  aura_back: 20,
  body_base: 30,
  outfit: 40,
  expression: 50,
  face_acc: 60,
  headgear: 70,
  held_prop: 80,
  pet_follower: 80,
};

export interface CharacterRigOptions {
  characterId: string;
  loadout?: CharacterLoadout;
  expression?: ExpressionId;
}

/**
 * 8-layer independent-body paperdoll container (256x256 logical space, pivot at 128, 224).
 * Z-Index layers:
 * 10 mount -> 20 aura_back -> 30 body_base -> 40 outfit (replacesBaseBody)
 * -> 50 expression -> 60 face_acc -> 70 headgear -> 80 held_prop / pet_follower
 */
export class CharacterRigContainer extends Container {
  public readonly characterId: string;
  private readonly layerContainers = new Map<string, Container>();
  private currentExpression: ExpressionId;
  private currentLoadout: CharacterLoadout;
  private bounceTime = 0;

  constructor(options: CharacterRigOptions) {
    super();
    this.characterId = options.characterId;
    this.currentExpression = options.expression ?? 'deadpan';
    this.currentLoadout = options.loadout ?? { characterId: options.characterId, equipped: {} };

    const rig = CHARACTER_RIGS[this.characterId] ?? CHARACTER_RIGS.bobo;
    this.pivot.set(rig.pivot.x, rig.pivot.y);
    this.sortableChildren = true;

    const layers: Array<CosmeticSlot | 'body_base' | 'expression'> = [
      'mount',
      'aura_back',
      'body_base',
      'outfit',
      'expression',
      'face_acc',
      'headgear',
      'held_prop',
      'pet_follower',
    ];

    for (const layer of layers) {
      const c = new Container();
      c.zIndex = SLOT_Z_INDEX[layer];
      c.label = layer;
      this.layerContainers.set(layer, c);
      this.addChild(c);
    }

    this.rebuildVisuals();
  }

  setExpression(expression: ExpressionId): void {
    if (this.currentExpression === expression) return;
    this.currentExpression = expression;
    this.renderExpressionLayer();
  }

  setLoadout(loadout: CharacterLoadout): void {
    this.currentLoadout = loadout;
    this.rebuildVisuals();
  }

  /**
   * Programmatic jelly squash-and-stretch idle/bounce animation.
   */
  updateBounce(deltaSeconds: number, active = false): void {
    this.bounceTime += deltaSeconds * (active ? 6.5 : 2.6);
    const amp = active ? 0.06 : 0.025;
    const wave = Math.sin(this.bounceTime);
    this.scale.set(1 + wave * amp, 1 - wave * amp);
  }

  private rebuildVisuals(): void {
    const outfitId = this.currentLoadout.equipped.outfit;
    const outfitItem = outfitId ? COSMETIC_ITEMS.find((i) => i.id === outfitId) : undefined;
    const replacesBaseBody = Boolean(outfitItem?.replacesBaseBody);

    this.renderBaseBodyLayer(!replacesBaseBody);
    this.renderSlotLayer('outfit', outfitItem);
    this.renderSlotLayer('mount', this.findItem('mount'));
    this.renderSlotLayer('aura_back', this.findItem('aura_back'));
    this.renderExpressionLayer();
    this.renderSlotLayer('face_acc', this.findItem('face_acc'));
    this.renderSlotLayer('headgear', this.findItem('headgear'));
    this.renderSlotLayer('held_prop', this.findItem('held_prop'));
    this.renderSlotLayer('pet_follower', this.findItem('pet_follower'));
  }

  private findItem(slot: CosmeticSlot): CosmeticItem | undefined {
    const itemId = this.currentLoadout.equipped[slot];
    return itemId ? COSMETIC_ITEMS.find((i) => i.id === itemId) : undefined;
  }

  private renderBaseBodyLayer(visible: boolean): void {
    const container = this.layerContainers.get('body_base');
    if (!container) return;
    container.removeChildren();
    container.visible = visible;
    if (!visible) return;

    const manifestKey = `char_${this.characterId}_base`;
    const entry = getAssetEntry(manifestKey);
    const rig = CHARACTER_RIGS[this.characterId] ?? CHARACTER_RIGS.bobo;

    if (shouldRenderRealAsset(entry) && rig.baseBodyAsset) {
      const assetPath = entry.path;
      const sprite = new Sprite(Texture.EMPTY);
      sprite.anchor.set(0.5, 0.5);
      sprite.position.set(128, 128);
      container.addChild(sprite);

      void Assets.load<Texture>(assetPath)
        .then((texture) => {
          if (container.destroyed || sprite.destroyed) return;
          sprite.texture = texture;
          sprite.width = 256;
          sprite.height = 256;
        })
        .catch(() => {
          // Keep non-blocking fallback if texture fails to load
        });
      return;
    }

    // Greybox silhouette differentiated per independent character rig
    const body = new Graphics();
    const fill = Number(entry.fallbackColor.replace('#', '0x')) || PAPER_COLOR;
    const isTall = this.characterId === 'dandan' || this.characterId === 'danny';
    const width = this.characterId === 'danny' ? 76 : isTall ? 60 : 68;
    const height = isTall ? 124 : 96;
    const topY = isTall ? 88 : 114;

    body.roundRect(128 - width / 2, topY, width, height, 26);
    body.fill(fill);
    body.stroke({ width: 3, color: OUTLINE_COLOR });

    // Head circle
    body.circle(128, topY - 12, 30);
    body.fill(PAPER_COLOR);
    body.stroke({ width: 3, color: OUTLINE_COLOR });

    const label = new Text({
      text: `${entry.fallbackEmoji} ${this.characterId}`,
      resolution: 3,
      style: new TextStyle({
        fontFamily: CANVAS_FONT_FAMILY,
        fontSize: 13,
        fontWeight: 'bold',
        fill: OUTLINE_COLOR,
      }),
    });
    label.anchor.set(0.5);
    label.position.set(128, topY + height * 0.55);

    container.addChild(body, label);
  }

  private renderExpressionLayer(): void {
    const container = this.layerContainers.get('expression');
    if (!container) return;
    container.removeChildren();

    const rig = CHARACTER_RIGS[this.characterId] ?? CHARACTER_RIGS.bobo;
    const anchor = rig.anchors.expression;
    this.applyAnchor(container, anchor);

    const exprText = new Text({
      text: EXPRESSION_LABEL[this.currentExpression],
      resolution: 3,
      style: new TextStyle({
        fontFamily: CANVAS_FONT_FAMILY,
        fontSize: 15,
        fontWeight: 'bold',
        fill: this.currentExpression === 'rage_shake' ? VERMILION_COLOR : OUTLINE_COLOR,
      }),
    });
    exprText.anchor.set(0.5);
    container.addChild(exprText);
  }

  private renderSlotLayer(slot: CosmeticSlot, item?: CosmeticItem): void {
    const container = this.layerContainers.get(slot);
    if (!container) return;
    container.removeChildren();
    if (!item) return;

    const rig = CHARACTER_RIGS[this.characterId] ?? CHARACTER_RIGS.bobo;
    const anchor = rig.anchors[slot];
    this.applyAnchor(container, anchor);

    const badge = new Graphics();
    const color =
      slot === 'aura_back'
        ? GOLD_COLOR
        : slot === 'mount'
          ? WOOD_COLOR
          : slot === 'outfit'
            ? VERMILION_COLOR
            : PAPER_COLOR;

    if (slot === 'outfit') {
      badge.roundRect(-34, -44, 68, 96, 22);
      badge.fill(color);
      badge.stroke({ width: 3, color: OUTLINE_COLOR });
    } else if (slot === 'aura_back') {
      badge.circle(0, 0, 48);
      badge.stroke({ width: 3, color: GOLD_COLOR });
    } else {
      badge.roundRect(-22, -12, 44, 24, 10);
      badge.fill(color);
      badge.stroke({ width: 2.5, color: OUTLINE_COLOR });
    }

    const txt = new Text({
      text: item.name.slice(0, 3),
      resolution: 3,
      style: new TextStyle({
        fontFamily: CANVAS_FONT_FAMILY,
        fontSize: 12,
        fontWeight: 'bold',
        fill: OUTLINE_COLOR,
      }),
    });
    txt.anchor.set(0.5);

    container.addChild(badge, txt);
  }

  private applyAnchor(container: Container, anchor: AnchorTransform): void {
    container.position.set(anchor.x, anchor.y);
    const s = anchor.scale ?? 1.0;
    container.scale.set(s, s);
    container.rotation = ((anchor.rotation ?? 0) * Math.PI) / 180;
  }
}
