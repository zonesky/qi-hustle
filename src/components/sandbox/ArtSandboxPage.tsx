import { useState } from 'react';
import artGateStatus from '../../../ART_GATE_STATUS.json';
import { getAssetEntry } from '../../data/assetsManifest';

type Gate1Expression = 'deadpan' | 'crying';

const TEA_PREVIEW_ITEMS = [
  { key: 'item_tea_1', level: 1, name: '粗茶葉', sandboxSrc: '/assets/sandbox/tea_gate1_1.webp' },
  { key: 'item_tea_3', level: 3, name: '靈珠仙奶', sandboxSrc: '/assets/sandbox/tea_gate1_2.webp' },
  { key: 'item_tea_5', level: 5, name: '渡劫特調', sandboxSrc: '/assets/sandbox/tea_gate1_3.webp' },
] as const;

function BoboGate1Svg({ expression }: { expression: Gate1Expression }) {
  return (
    <svg
      viewBox="0 0 256 256"
      className="h-44 w-44"
      role="img"
      aria-label={`波波 Gate 1 素體 (${expression})`}
    >
      {/* Aura shadow */}
      <ellipse cx="128" cy="224" rx="54" ry="12" fill="#C89B6E" opacity="0.45" />

      {/* Sprout headgear accent */}
      <path
        d="M128 52 C128 36, 114 28, 104 34 C112 44, 122 46, 128 52 Z"
        fill="#A3C985"
        stroke="#4A3525"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M128 52 C128 34, 144 26, 154 34 C146 44, 134 46, 128 52 Z"
        fill="#BFE0A8"
        stroke="#4A3525"
        strokeWidth="4"
        strokeLinejoin="round"
      />

      {/* Chubby mochi body */}
      <path
        d="M84 148 C82 118, 174 118, 172 148 L178 202 C178 218, 78 218, 78 202 Z"
        fill="#FFE5EC"
        stroke="#4A3525"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      {/* Green tea shop apron */}
      <path
        d="M96 154 L160 154 L164 206 C144 214, 112 214, 92 206 Z"
        fill="#BFE0A8"
        stroke="#4A3525"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />

      {/* Head */}
      <ellipse
        cx="128"
        cy="104"
        rx="48"
        ry="42"
        fill="#FFF8EE"
        stroke="#4A3525"
        strokeWidth="4"
      />
      {/* Rosy cheeks */}
      <ellipse cx="96" cy="112" rx="8" ry="5" fill="#F4A29E" opacity="0.7" />
      <ellipse cx="160" cy="112" rx="8" ry="5" fill="#F4A29E" opacity="0.7" />

      {/* Expression SVG overlay */}
      {expression === 'deadpan' ? (
        <g>
          <circle cx="108" cy="100" r="4.5" fill="#4A3525" />
          <circle cx="148" cy="100" r="4.5" fill="#4A3525" />
          <path
            d="M120 112 Q128 117 136 112"
            fill="none"
            stroke="#4A3525"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </g>
      ) : (
        <g>
          {/* Crying wobbly eyes & huge teardrops */}
          <path
            d="M98 96 L114 102 L98 106"
            fill="none"
            stroke="#4A3525"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M158 96 L142 102 L158 106"
            fill="none"
            stroke="#4A3525"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M104 108 C96 122, 112 132, 108 116 Z"
            fill="#7CC6FE"
            stroke="#4A3525"
            strokeWidth="2.5"
          />
          <path
            d="M152 108 C144 122, 160 132, 156 116 Z"
            fill="#7CC6FE"
            stroke="#4A3525"
            strokeWidth="2.5"
          />
          <path
            d="M116 118 Q122 112 128 118 Q134 124 140 118"
            fill="none"
            stroke="#4A3525"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  );
}

function TeaLevelIcon48({ level }: { level: 1 | 3 | 5 }) {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" role="img" aria-label={`Tea Lv.${level}`}>
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="10"
        fill="#F7EFE2"
        stroke="#4A3525"
        strokeWidth="2.5"
      />
      {level === 1 && (
        <g>
          <path
            d="M14 28 C14 18, 28 12, 34 16 C34 26, 24 34, 14 28 Z"
            fill="#A3C985"
            stroke="#4A3525"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M16 27 L30 18" stroke="#4A3525" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {level === 3 && (
        <g>
          <path
            d="M15 16 L33 16 L30 38 L18 38 Z"
            fill="#F3D299"
            stroke="#4A3525"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <line x1="27" y1="8" x2="24" y2="20" stroke="#E85D4A" strokeWidth="3" strokeLinecap="round" />
          <circle cx="21" cy="33" r="2.2" fill="#4A3525" />
          <circle cx="27" cy="33" r="2.2" fill="#4A3525" />
          <circle cx="24" cy="29" r="2.2" fill="#4A3525" />
        </g>
      )}
      {level === 5 && (
        <g>
          <circle cx="24" cy="25" r="14" fill="#F4B942" opacity="0.35" />
          <path
            d="M13 17 L35 17 L31 39 L17 39 Z"
            fill="#F7A072"
            stroke="#4A3525"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M13 17 C16 11, 32 11, 35 17 Z"
            fill="#FFF8EE"
            stroke="#4A3525"
            strokeWidth="2.5"
          />
          <path d="M24 7 L26 12 L31 12 L27 15 L28 20 L24 17 L20 20 L21 15 L17 12 L22 12 Z" fill="#F4B942" stroke="#4A3525" strokeWidth="1.5" />
        </g>
      )}
    </svg>
  );
}

export function ArtSandboxPage() {
  const [expression, setExpression] = useState<Gate1Expression>('deadpan');

  return (
    <main className="mx-auto min-h-[100dvh] w-full max-w-[430px] overflow-y-auto border-x-2 border-[#4A3525] bg-[#F7EFE2] p-4 text-[#4A3525]">
      <header className="flex items-center justify-between rounded-2xl border-2 border-[#4A3525] bg-[#C89B6E] px-4 py-3 text-[#F7EFE2]">
        <div>
          <p className="text-[11px] font-bold tracking-wider uppercase">Gate 1 · Art Sandbox</p>
          <h1 className="text-lg font-extrabold text-[#4A3525]">美術風格簽核樣板間</h1>
        </div>
        <a
          href="/"
          className="rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] px-3 py-1.5 text-xs font-bold text-[#4A3525]"
        >
          返回遊戲
        </a>
      </header>

      <div className="mt-3 rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] px-3 py-2 text-xs">
        <span className="font-bold">ART_GATE_STATUS:</span>{' '}
        <span
          className={`rounded px-1.5 py-0.5 font-bold ${
            artGateStatus.batchUnlocked
              ? 'bg-[#A3C985] text-[#4A3525]'
              : 'bg-[#E85D4A] text-[#F7EFE2]'
          }`}
        >
          batchUnlocked: {String(artGateStatus.batchUnlocked)}
        </span>{' '}
        · 全局描邊鎖定 <code className="font-bold">#4A3525</code>（零純黑）
      </div>

      {/* 1. Bobo base body + 2 expression SVGs */}
      <section className="mt-4 rounded-2xl border-2 border-[#4A3525] bg-[#FFF8EE] p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold">1. 波波獨立素體 ＋ 2 表情 SVG</h2>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setExpression('deadpan')}
              className={`rounded-lg border-2 border-[#4A3525] px-2.5 py-1 text-xs font-bold ${
                expression === 'deadpan' ? 'bg-[#F4B942]' : 'bg-[#F7EFE2]'
              }`}
            >
              deadpan
            </button>
            <button
              type="button"
              onClick={() => setExpression('crying')}
              className={`rounded-lg border-2 border-[#4A3525] px-2.5 py-1 text-xs font-bold ${
                expression === 'crying' ? 'bg-[#7CC6FE]' : 'bg-[#F7EFE2]'
              }`}
            >
              crying
            </button>
          </div>
        </div>
        <div className="mt-3 flex flex-col items-center gap-3 rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] p-3">
          <div className="flex w-full items-center justify-around gap-2">
            <div className="flex flex-col items-center">
              <img
                src="/assets/sandbox/bobo_base_1.webp"
                alt="波波 Gate 1 AI 素體樣板"
                className="h-36 w-36 object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <span className="mt-1 text-[10px] font-bold text-[#8C5E35]">
                AI 素體樣板（#FF00FF 去背）
              </span>
            </div>
            <div className="flex flex-col items-center">
              <BoboGate1Svg expression={expression} />
              <span className="mt-1 text-[10px] font-bold text-[#8C5E35]">
                SVG 表情對照（{expression}）
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Tea Lv.1/3/5 48x48px icons */}
      <section className="mt-4 rounded-2xl border-2 border-[#4A3525] bg-[#FFF8EE] p-4">
        <h2 className="text-sm font-extrabold">2. 茶飲 Lv.1 / Lv.3 / Lv.5（48×48px 實機辨識度）</h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {TEA_PREVIEW_ITEMS.map((item) => {
            const manifest = getAssetEntry(item.key);
            return (
              <div
                key={item.key}
                className="flex flex-col items-center rounded-xl border-2 border-[#4A3525] bg-[#C89B6E]/35 p-2.5"
              >
                <div className="relative flex h-12 w-12 items-center justify-center rounded-lg border-2 border-[#4A3525] bg-[#F7EFE2]">
                  <TeaLevelIcon48 level={item.level} />
                  <img
                    src={item.sandboxSrc}
                    alt={`Tea Lv.${item.level}`}
                    className="absolute inset-0 h-12 w-12 rounded-lg object-contain"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                </div>
                <span className="mt-1.5 text-xs font-bold">
                  Lv.{item.level} {item.name}
                </span>
                <span className="text-[10px] opacity-80">{manifest.fallbackEmoji} 48px</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Basic UI set */}
      <section className="mt-4 rounded-2xl border-2 border-[#4A3525] bg-[#FFF8EE] p-4">
        <h2 className="text-sm font-extrabold">3. 基礎 UI 元件組（宣紙氣泡 / 原木按鈕）</h2>
        <div className="mt-3 rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] p-3">
          <p className="text-xs font-bold text-[#E85D4A]">波波：</p>
          <p className="mt-1 text-sm font-semibold">
            「店長！門口飛劍又被貼紅單了，快搖兩杯靈珠仙奶壓壓驚！」
          </p>
        </div>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            className="flex-1 rounded-xl border-2 border-[#4A3525] bg-[#F4B942] py-2 text-xs font-extrabold"
          >
            交付訂單 ＋150 靈石
          </button>
          <button
            type="button"
            className="rounded-xl border-2 border-[#4A3525] bg-[#E85D4A] px-3 py-2 text-xs font-extrabold text-[#F7EFE2]"
          >
            紅單警告
          </button>
        </div>
      </section>

      {/* 4. Local street tile */}
      <section className="mt-4 mb-6 rounded-2xl border-2 border-[#4A3525] bg-[#FFF8EE] p-4">
        <h2 className="text-sm font-extrabold">4. 局部街景磚（45° 等角透視樣本）</h2>
        <div className="mt-3 flex justify-center rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] p-3">
          <svg width="220" height="110" viewBox="0 0 220 110" role="img" aria-label="局部等角街景磚">
            <polygon
              points="110,12 200,52 110,92 20,52"
              fill="#C89B6E"
              stroke="#4A3525"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <polygon
              points="20,52 110,92 110,104 20,64"
              fill="#8C5E35"
              stroke="#4A3525"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <polygon
              points="200,52 110,92 110,104 200,64"
              fill="#A87448"
              stroke="#4A3525"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            {/* Red plastic stool accent */}
            <ellipse cx="110" cy="48" rx="16" ry="8" fill="#E85D4A" stroke="#4A3525" strokeWidth="2.5" />
            <path d="M96 50 L98 66 M124 50 L122 66 M110 55 L110 68" stroke="#4A3525" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </div>
      </section>
    </main>
  );
}
