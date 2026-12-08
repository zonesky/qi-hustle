import { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import {
  JOKERS,
  applyTuningPreset,
  getTuning,
  resetTuning,
  setTuning,
  subscribeTuning,
  type TuningConfig,
} from '../../data';
import type { DebugJumpTargetId } from '../../types/debug';
import {
  DEBUG_JUMP_CATEGORY_LABELS,
  DEBUG_JUMP_CATEGORY_ORDER,
  DEBUG_JUMP_TARGETS,
  isDebugJumpTargetId,
} from './debugJumpRegistry';
import { installQiGameBridge } from './qiGameBridge';

export function DebugDrawer() {
  const [open, setOpen] = useState(false);
  const [tuningOpen, setTuningOpen] = useState(false);
  const [tuning, setTuningState] = useState<TuningConfig>(() => getTuning());
  const didInitialJump = useRef(false);

  useEffect(() => {
    const uninstall = installQiGameBridge();
    const unsub = subscribeTuning(setTuningState);
    return () => {
      unsub();
      uninstall();
    };
  }, []);

  const day = useGameStore((s) => s.day);
  const phase = useGameStore((s) => s.phase);
  const is3dMode = useGameStore((s) => s.is3dMode);
  const setIs3dMode = useGameStore((s) => s.setIs3dMode);
  const debugJumpDay = useGameStore((s) => s.debugJumpDay);
  const debugJumpSection = useGameStore((s) => s.debugJumpSection);
  const debugSpawnItem = useGameStore((s) => s.debugSpawnItem);
  const debugAddJoker = useGameStore((s) => s.debugAddJoker);
  const debugAddResources = useGameStore((s) => s.debugAddResources);
  const debugTriggerDialogue = useGameStore((s) => s.debugTriggerDialogue);
  const debugTriggerSoftlock = useGameStore((s) => s.debugTriggerSoftlock);
  const debugClearSave = useGameStore((s) => s.debugClearSave);

  useEffect(() => {
    if (didInitialJump.current || typeof window === 'undefined') return;
    const rawJump = new URLSearchParams(window.location.search).get('jump');
    if (!rawJump || !isDebugJumpTargetId(rawJump)) return;
    didInitialJump.current = true;
    const rafId = window.requestAnimationFrame(() => {
      debugJumpSection(rawJump);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [debugJumpSection]);

  const handleJumpSection = (targetId: DebugJumpTargetId) => {
    debugJumpSection(targetId);
    setOpen(false);
  };

  return (
    <div className="fixed right-2 bottom-2 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-full border-2 border-[#4A3525] bg-[#F4B942] px-3 py-1 text-xs font-black text-[#4A3525] shadow-md"
        >
          🛠️ Debug
        </button>
      ) : (
        <div className="max-h-[80dvh] w-[330px] max-w-[calc(100vw-1rem)] overflow-y-auto rounded-2xl border-2 border-[#4A3525] bg-[#FFF8EE] p-3.5 text-sm text-[#4A3525] shadow-xl sm:w-[380px] lg:w-[420px]">
          <div className="flex items-center justify-between border-b border-[#C89B6E] pb-2">
            <span className="text-sm font-black lg:text-base">
              開發者控制台 (Day {day} · {phase})
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded border border-[#4A3525] bg-[#F5E6D3] px-2.5 py-1 text-xs font-bold"
            >
              關閉
            </button>
          </div>

          <div className="mt-2.5 space-y-2.5">
            <div className="rounded-lg border border-[#C89B6E] bg-[#F7EFE2] p-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-black text-[#8C5E35] lg:text-sm">快速跳轉區段</p>
                <button
                  type="button"
                  onClick={() => {
                    setIs3dMode(!is3dMode);
                    setOpen(false);
                  }}
                  className={`rounded border border-[#4A3525] px-2.5 py-1 text-xs font-black ${
                    is3dMode
                      ? 'bg-[#2F6B3D] text-[#FFF8EE]'
                      : 'bg-[#FFF8EE] text-[#4A3525] hover:bg-[#F4B942]/45'
                  }`}
                >
                  {is3dMode ? '🧊 3D 模式：開' : '🧊 切換 3D 紙雕'}
                </button>
              </div>
              <div className="mt-1.5 space-y-1.5">
                {DEBUG_JUMP_CATEGORY_ORDER.map((category) => {
                  const targets = DEBUG_JUMP_TARGETS.filter((t) => t.category === category);
                  return (
                    <div key={category}>
                      <p className="text-xs font-bold text-[#8C5E35]">
                        {DEBUG_JUMP_CATEGORY_LABELS[category]}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {targets.map((target) => (
                          <button
                            key={target.id}
                            type="button"
                            title={target.description}
                            onClick={() => handleJumpSection(target.id)}
                            className="rounded border border-[#4A3525] bg-[#FFF8EE] px-2 py-1 text-xs font-bold text-[#4A3525] hover:bg-[#F4B942]/45"
                          >
                            {target.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-black text-[#8C5E35] lg:text-sm">跳轉天數</p>
              <div className="mt-1 grid grid-cols-7 gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => debugJumpDay(d)}
                    className="rounded border border-[#4A3525] bg-[#F7EFE2] py-1.5 text-xs font-black"
                  >
                    D{d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-black text-[#8C5E35] lg:text-sm">生成測試道具</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {['tea_1', 'tea_3', 'tea_5', 'alchemy_1', 'alchemy_3', 'dark_scalp_tea'].map(
                  (id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => debugSpawnItem(id)}
                      className="rounded border border-[#4A3525] bg-[#D8E8C8] px-2 py-1 text-xs font-bold"
                    >
                      +{id}
                    </button>
                  )
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-black text-[#8C5E35] lg:text-sm">加入測試 Joker</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {JOKERS.slice(0, 5).map((j) => (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => debugAddJoker(j.id)}
                    className="rounded border border-[#4A3525] bg-[#F4B942]/40 px-2 py-1 text-xs font-bold"
                  >
                    +{j.name.slice(0, 4)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => debugAddResources(100, 1000, 100)}
                className="rounded border border-[#4A3525] bg-[#F4B942] px-2 py-1.5 text-xs font-black"
              >
                +100步 / +1000金 / 滿Fever
              </button>
              <button
                type="button"
                onClick={() => debugTriggerDialogue('ep_day_01_intro')}
                className="rounded border border-[#4A3525] bg-[#F5E6D3] px-2 py-1.5 text-xs font-bold"
              >
                觸發 Day1 劇情
              </button>
              <button
                type="button"
                onClick={debugTriggerSoftlock}
                className="rounded border border-[#4A3525] bg-[#E85D4A] px-2 py-1.5 text-xs font-black text-[#FFF8EE]"
              >
                模擬死局
              </button>
              <button
                type="button"
                onClick={debugClearSave}
                className="rounded border border-[#4A3525] bg-[#8C5E35] px-2 py-1.5 text-xs font-black text-[#FFF8EE]"
              >
                清空存檔
              </button>
            </div>

            <div className="border-t border-[#C89B6E] pt-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setTuningOpen((v) => !v)}
                  className="text-xs font-black text-[#4A3525] lg:text-sm"
                >
                  {tuningOpen ? '▾' : '▸'} 手感熱調 (Tuning)
                </button>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyTuningPreset('default')}
                    className="rounded border border-[#4A3525] bg-[#F7EFE2] px-2 py-1 text-xs font-bold"
                  >
                    預設
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTuningPreset('snappy')}
                    className="rounded border border-[#4A3525] bg-[#D8E8C8] px-2 py-1 text-xs font-bold"
                  >
                    爽快加速
                  </button>
                  <button
                    type="button"
                    onClick={() => resetTuning()}
                    className="rounded border border-[#4A3525] bg-[#F5E6D3] px-2 py-1 text-xs font-bold"
                  >
                    重設
                  </button>
                </div>
              </div>

              {tuningOpen && (
                <div className="mt-2 space-y-2 rounded-lg border border-[#C89B6E] bg-[#F7EFE2] p-2.5 text-xs">
                  <label className="flex items-center justify-between gap-2">
                    <span>拖曳門檻 ({tuning.dragThresholdPx}px)</span>
                    <input
                      type="range"
                      min={4}
                      max={20}
                      step={1}
                      value={tuning.dragThresholdPx}
                      onChange={(e) => setTuning({ dragThresholdPx: Number(e.target.value) })}
                      className="w-24 accent-[#E85D4A]"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2">
                    <span>Joker跳分 ({tuning.jokerHighlightStepMs}ms)</span>
                    <input
                      type="range"
                      min={60}
                      max={300}
                      step={10}
                      value={tuning.jokerHighlightStepMs}
                      onChange={(e) => setTuning({ jokerHighlightStepMs: Number(e.target.value) })}
                      className="w-24 accent-[#E85D4A]"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2">
                    <span>閒置提示 ({tuning.idleHintDelayMs}ms)</span>
                    <input
                      type="range"
                      min={1500}
                      max={10000}
                      step={500}
                      value={tuning.idleHintDelayMs}
                      onChange={(e) => setTuning({ idleHintDelayMs: Number(e.target.value) })}
                      className="w-24 accent-[#E85D4A]"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2">
                    <span>音效升調 ({tuning.sfxMaxPlaybackRate.toFixed(2)}x)</span>
                    <input
                      type="range"
                      min={1.0}
                      max={2.0}
                      step={0.05}
                      value={tuning.sfxMaxPlaybackRate}
                      onChange={(e) => setTuning({ sfxMaxPlaybackRate: Number(e.target.value) })}
                      className="w-24 accent-[#E85D4A]"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
