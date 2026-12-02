import { useGameStore } from '../../store/useGameStore';
import { CHARACTERS_BY_ID, getAssetEntry } from '../../data';
import { audioManager } from '../../audio/audioManager';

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
      className="fixed inset-0 z-30 flex flex-col items-center justify-end bg-[#4A3525]/45 p-4 lg:p-8"
    >
      <div className="mb-3 w-full max-w-[430px] rounded-2xl border-2 border-[#4A3525] bg-[#FFF8EE] p-4 shadow-[0_6px_0_#4A3525] lg:max-w-3xl lg:p-6">
        <div className="flex items-center justify-between border-b border-[#C89B6E]/50 pb-2 lg:pb-3">
          <div className="flex items-center gap-2 lg:gap-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#4A3525] text-lg lg:h-12 lg:w-12 lg:text-2xl"
              style={{ backgroundColor: charAsset.fallbackColor }}
            >
              {charAsset.fallbackEmoji}
            </span>
            <div>
              <p className="text-sm font-black text-[#4A3525] lg:text-lg">
                {speaker?.name ?? line.speakerId}
              </p>
              <p className="text-[11px] font-semibold text-[#8C5E35] lg:text-sm">
                {activeEpisode.title}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 lg:gap-2">
            <span className="rounded-lg border border-[#4A3525] bg-[#F5E6D3] px-2 py-0.5 text-sm lg:px-2.5 lg:py-1 lg:text-base">
              {exprAsset.fallbackEmoji} {bubbleEmoji}
            </span>
            <button
              type="button"
              onClick={handleSkip}
              className="rounded-lg border border-[#4A3525] bg-[#F7EFE2] px-2 py-1 text-xs font-bold text-[#8C5E35] lg:px-3 lg:py-1.5 lg:text-sm"
            >
              跳過
            </button>
          </div>
        </div>

        <p className="mt-3 min-h-[3.25rem] text-base leading-relaxed font-bold text-[#4A3525] lg:mt-4 lg:text-xl">
          {line.text}
        </p>

        <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-[#8C5E35] lg:mt-3 lg:text-sm">
          <span>
            {lineIndex + 1} / {activeEpisode.lines.length}
          </span>
          <span>點擊繼續 ▶</span>
        </div>
      </div>
    </div>
  );
}
