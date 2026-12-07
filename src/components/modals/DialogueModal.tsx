import { useEffect, useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { CHARACTERS_BY_ID, getAssetEntry, shouldRenderRealAsset } from '../../data';
import { audioManager } from '../../audio/audioManager';
import { AssetIcon } from '../common/AssetIcon';

const BUBBLE_ICONS: Record<string, string> = {
  none: '',
  exclamation: '❗',
  sweat: '💦',
  heart: '💖',
  money: '💰',
  anger: '💢',
  music: '🎵',
};

export function DialogueModal() {
  const phase = useGameStore((s) => s.phase);
  const activeEpisode = useGameStore((s) => s.activeEpisode);
  const lineIndex = useGameStore((s) => s.dialogueLineIndex);
  const advanceDialogue = useGameStore((s) => s.advanceDialogue);
  const skipDialogue = useGameStore((s) => s.skipDialogue);
  const [failedAssets, setFailedAssets] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (phase !== 'DIALOGUE_LOCK' || !activeEpisode) return;
    const currentLine = activeEpisode.lines[lineIndex];
    if (!currentLine) return;

    if (currentLine.speakerId === 'danny' && currentLine.expression === 'sparkle') {
      audioManager.playSfx('sfx_char_meow');
    } else if (currentLine.expression === 'petrified') {
      audioManager.playSfx('sfx_char_petrify');
    } else if (
      currentLine.expression === 'crying' ||
      currentLine.expression === 'rage_shake'
    ) {
      audioManager.playSfx('sfx_char_gasp');
    } else if (
      currentLine.expression === 'sparkle' ||
      currentLine.expression === 'blush_drunk'
    ) {
      audioManager.playSfx('sfx_char_pop');
    }
  }, [phase, activeEpisode, lineIndex]);

  if (phase !== 'DIALOGUE_LOCK' || !activeEpisode) return null;

  const line = activeEpisode.lines[lineIndex];
  if (!line) return null;

  const speaker = CHARACTERS_BY_ID[line.speakerId];
  const charAsset = getAssetEntry(`char_${line.speakerId}_base`);
  const exprAsset = getAssetEntry(`expr_${line.expression}`);
  const bubbleEmoji = BUBBLE_ICONS[line.bubble] ?? '';

  const handleAdvance = () => {
    audioManager.playSfx('sfx_ui_click');
    advanceDialogue();
  };

  const handleSkip = (e: React.MouseEvent) => {
    e.stopPropagation();
    audioManager.playSfx('sfx_ui_click');
    skipDialogue();
  };

  return (
    <div
      onClick={handleAdvance}
      className="fixed inset-0 z-30 flex flex-col items-center justify-end bg-[#4A3525]/45 p-3 lg:p-8"
    >
      <article
        role="dialog"
        aria-label="劇情對話"
        className="qh-wood-plank relative mb-2 flex w-full max-w-[430px] cursor-pointer flex-col gap-2 rounded-2xl border-3 border-[#4A3525] p-2.5 shadow-[0_8px_0_#4A3525] select-none lg:mb-3 lg:max-w-3xl lg:p-3.5"
      >
        <span
          aria-hidden="true"
          className="qh-washi-tape pointer-events-none absolute -top-2.5 left-8 h-3 w-12 -rotate-3 rounded-sm"
        />

        <div className="qh-craft-paper flex flex-col gap-2 rounded-xl border-2 border-[#4A3525] p-3.5 lg:gap-3 lg:p-5">
          <header className="flex items-center justify-between gap-2 border-b-2 border-[#C89B6E]/55 pb-2 lg:pb-3">
            <div className="flex min-w-0 items-center gap-2 lg:gap-3">
              <span
                className="qh-sticker-shadow-sm flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#4A3525] text-lg lg:h-14 lg:w-14 lg:text-2xl"
                style={{ backgroundColor: charAsset.fallbackColor }}
              >
                {shouldRenderRealAsset(charAsset) && !failedAssets[charAsset.key] ? (
                  <img
                    src={charAsset.path}
                    alt={speaker?.name ?? line.speakerId}
                    onError={() =>
                      setFailedAssets((prev) => ({ ...prev, [charAsset.key]: true }))
                    }
                    className="h-full w-full object-contain p-0.5"
                  />
                ) : (
                  charAsset.fallbackEmoji
                )}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-black text-[#4A3525] lg:text-lg">
                  {speaker?.name ?? line.speakerId}
                </p>
                <p className="truncate text-xs font-bold text-[#8C5E35] lg:text-sm">
                  {activeEpisode.title}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#4A3525] bg-[#FFF3C4] px-2.5 py-1 text-sm shadow-[0_1px_0_#4A3525] lg:px-3 lg:text-base">
                <AssetIcon
                  assetKey={exprAsset.key}
                  className="h-4 w-4 object-contain"
                  fallback={exprAsset.fallbackEmoji}
                />
                {line.bubble !== 'none' && (
                  <AssetIcon
                    assetKey={`bubble_${line.bubble}`}
                    className="h-4 w-4 object-contain"
                    fallback={bubbleEmoji}
                  />
                )}
              </span>
              <button
                type="button"
                onClick={handleSkip}
                className="qh-btn-3d qh-btn-wood min-h-11 cursor-pointer rounded-xl px-3 text-xs font-black lg:px-4 lg:text-sm"
              >
                跳過
              </button>
            </div>
          </header>

          <p className="min-h-[3.25rem] py-1 text-[15px] leading-relaxed font-bold text-[#4A3525] lg:text-xl">
            {line.text}
          </p>

          <footer className="flex items-center justify-between pt-1 text-xs font-bold text-[#8C5E35] lg:text-sm">
            <span className="font-mono tabular-nums">
              {lineIndex + 1} / {activeEpisode.lines.length}
            </span>
            <span className="rounded-full border border-[#4A3525]/35 bg-[#FFF3C4] px-2.5 py-0.5 text-[#4A3525]">
              點擊繼續 ▶
            </span>
          </footer>
        </div>
      </article>
    </div>
  );
}
