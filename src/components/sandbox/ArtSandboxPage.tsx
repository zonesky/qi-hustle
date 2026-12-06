import { useState } from 'react';
import artGateStatus from '../../../ART_GATE_STATUS.json';

type SandboxSkinId =
  | 'starter_boba_king'
  | 'starter_dark_alchemy'
  | 'starter_thunder_gambler'
  | 'starter_chill_mart';

const PAPERCRAFT_CUSTOMERS = [
  { id: 'bobo', name: '波波', src: '/assets/sandbox/papercraft_customers/cust_papercraft_1.webp' },
  { id: 'mimi', name: '米米', src: '/assets/sandbox/papercraft_customers/cust_papercraft_2.webp' },
  { id: 'sword', name: '高冷劍仙', src: '/assets/sandbox/papercraft_customers/cust_papercraft_3.webp' },
  { id: 'landlady', name: '包租婆', src: '/assets/sandbox/papercraft_customers/cust_papercraft_4.webp' },
  { id: 'dandan', name: '旦旦', src: '/assets/sandbox/papercraft_customers/cust_papercraft_5.webp' },
  { id: 'danny', name: '丹尼', src: '/assets/sandbox/papercraft_customers/cust_papercraft_6.webp' },
] as const;

const TEA_ITEMS_SANDBOX = [
  { level: 1, name: '粗茶葉', src: '/assets/sandbox/papercraft_tea_lv1.webp' },
  { level: 3, name: '靈珠仙奶', src: '/assets/sandbox/papercraft_tea_lv3.webp' },
  { level: 5, name: '渡劫特調', src: '/assets/sandbox/papercraft_tea_lv5.webp' },
] as const;

const ALLEY_ORDER_SAMPLES = [
  {
    id: 'mimi',
    name: '米米',
    src: '/assets/sandbox/papercraft_customers/cust_papercraft_2.webp',
    level: 3,
    demand: '靈珠仙奶',
    reward: 120,
    posClass: 'left-[69%] bottom-[42%] h-11 w-11',
  },
  {
    id: 'sword',
    name: '高冷劍仙',
    src: '/assets/sandbox/papercraft_customers/cust_papercraft_3.webp',
    level: 5,
    demand: '渡劫特調',
    reward: 240,
    posClass: 'left-[77%] bottom-[22%] h-12 w-12',
  },
  {
    id: 'dandan',
    name: '旦旦',
    src: '/assets/sandbox/papercraft_customers/cust_papercraft_5.webp',
    level: 4,
    demand: '桂花仙茶',
    reward: 180,
    posClass: 'left-[68%] bottom-[4%] h-14 w-14',
  },
] as const;

const BOARD_SKINS: Record<
  SandboxSkinId,
  {
    title: string;
    desc: string;
    rimStyle: Record<string, string>;
    wellBgClass: string;
    cellBgClass: string;
    specialCellIndices: number[];
  }
> = {
  starter_boba_king: {
    title: '巷口手搖霸主',
    desc: '原木竹角框＋紅燈籠茶葉',
    rimStyle: {
      background: 'linear-gradient(160deg, #D8A978 0%, #B87F49 52%, #8C5E35 100%)',
    },
    wellBgClass: 'bg-[#A67042]',
    cellBgClass: 'bg-gradient-to-br from-[#D9B68C] to-[#C19262] border-[#6E472B]/70',
    specialCellIndices: [],
  },
  starter_dark_alchemy: {
    title: '黑心煉丹地下室',
    desc: '玄石古銅框＋紫毒霧紙片',
    rimStyle: {
      background: 'linear-gradient(160deg, #6E655E 0%, #4E4742 55%, #3B3531 100%)',
    },
    wellBgClass: 'bg-[#3D3733]',
    cellBgClass: 'bg-gradient-to-br from-[#6B625C] to-[#524A45] border-[#4A3525]',
    specialCellIndices: [7, 21],
  },
  starter_thunder_gambler: {
    title: '雷劫賭徒小吃攤',
    desc: '焦木摺桌框＋朱紅符角金閃電',
    rimStyle: {
      background: 'linear-gradient(160deg, #8E5E38 0%, #633D22 55%, #4A2D18 100%)',
    },
    wellBgClass: 'bg-[#4E2F1A]',
    cellBgClass: 'bg-gradient-to-br from-[#9C6A41] to-[#7A4E2C] border-[#4A3525]',
    specialCellIndices: [14, 26],
  },
  starter_chill_mart: {
    title: '佛系摸魚便利店',
    desc: '薄荷奶白瓷磚＋角落靈貓',
    rimStyle: {
      backgroundImage:
        'repeating-conic-gradient(#A8D3AF 0% 25%, #EFE2CF 0% 50%)',
      backgroundSize: '18px 18px',
    },
    wellBgClass: 'bg-[#C4B89F]',
    cellBgClass: 'bg-gradient-to-br from-[#FBF4E8] to-[#EAE0CC] border-[#8C5E35]/45',
    specialCellIndices: [34],
  },
};

function PapercraftLanternCornerSvg({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 48 56"
      className={`h-11 w-10 drop-shadow-[0_3px_2px_rgba(74,53,37,0.55)] ${flip ? '-scale-x-100' : ''}`}
      aria-hidden="true"
    >
      <path d="M6 10 Q18 4 28 12" stroke="#4A3525" strokeWidth="2.5" fill="none" />
      <ellipse cx="14" cy="7" rx="6" ry="3.5" transform="rotate(-18 14 7)" fill="#96B86C" stroke="#4A3525" strokeWidth="1.6" />
      <ellipse cx="26" cy="9" rx="5.5" ry="3" transform="rotate(14 26 9)" fill="#A9C97E" stroke="#4A3525" strokeWidth="1.6" />
      <rect x="17" y="13" width="10" height="3.5" rx="1" fill="#F4B942" stroke="#4A3525" strokeWidth="1.5" />
      <ellipse cx="22" cy="28" rx="12" ry="13" fill="#E85D4A" stroke="#4A3525" strokeWidth="2" />
      <ellipse cx="22" cy="28" rx="6" ry="13" fill="#F27A66" stroke="#4A3525" strokeWidth="1.4" />
      <path d="M13 21 Q22 18 31 21" stroke="#FFF3C4" strokeWidth="1.2" fill="none" opacity="0.65" />
      <rect x="17" y="40" width="10" height="3.5" rx="1" fill="#F4B942" stroke="#4A3525" strokeWidth="1.5" />
      <path d="M22 44 L20 53 M22 44 L24 53" stroke="#E85D4A" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function PapercraftLeafCornerSvg({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 40 32"
      className={`h-7 w-9 drop-shadow-[0_2px_2px_rgba(74,53,37,0.5)] ${flip ? '-scale-x-100' : ''}`}
      aria-hidden="true"
    >
      <ellipse cx="12" cy="20" rx="8" ry="4.5" transform="rotate(-25 12 20)" fill="#96B86C" stroke="#4A3525" strokeWidth="1.8" />
      <ellipse cx="24" cy="22" rx="7" ry="4" transform="rotate(15 24 22)" fill="#7EA355" stroke="#4A3525" strokeWidth="1.8" />
      <ellipse cx="18" cy="12" rx="6.5" ry="3.8" transform="rotate(-60 18 12)" fill="#B4D489" stroke="#4A3525" strokeWidth="1.8" />
    </svg>
  );
}

function PapercraftBaguaCornerSvg({ rotate = 0 }: { rotate?: number }) {
  return (
    <svg
      viewBox="0 0 32 32"
      style={{ transform: `rotate(${rotate}deg)` }}
      className="h-7 w-7 drop-shadow-[0_2px_2px_rgba(74,53,37,0.6)]"
      aria-hidden="true"
    >
      <path d="M3 3 H27 L19 11 H11 V19 L3 27 Z" fill="#B5894C" stroke="#4A3525" strokeWidth="2" strokeLinejoin="round" />
      <path d="M6 6 H21 M6 6 V21" stroke="#F4B942" strokeWidth="1.4" opacity="0.7" />
    </svg>
  );
}

function PapercraftToxicCloudSvg() {
  return (
    <svg viewBox="0 0 48 40" className="h-5/6 w-5/6 drop-shadow-[0_2px_1px_rgba(74,53,37,0.55)]" aria-hidden="true">
      <path
        d="M10 30 C5 30 4 23 8 20 C8 14 14 11 19 13 C22 8 30 9 33 14 C38 14 42 19 40 24 C43 27 40 31 35 31 Z"
        fill="#7B4BA8"
        stroke="#4A3525"
        strokeWidth="2"
      />
      <path
        d="M14 27 C11 27 10 22 14 20 C15 16 21 15 24 17 C27 14 33 16 34 21 C37 22 36 27 32 27 Z"
        fill="#A46EDB"
        stroke="#4A3525"
        strokeWidth="1.6"
      />
    </svg>
  );
}

function PapercraftLightningSvg() {
  return (
    <svg viewBox="0 0 36 44" className="h-4/5 w-4/5 drop-shadow-[0_2px_1px_rgba(74,53,37,0.6)]" aria-hidden="true">
      <polygon
        points="21,3 7,23 17,23 13,41 29,19 19,19"
        fill="#F4B942"
        stroke="#4A3525"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <polyline points="19,6 11,20" stroke="#FFF3C4" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function PapercraftCatCornerSvg() {
  return (
    <svg viewBox="0 0 56 40" className="h-10 w-14 drop-shadow-[0_3px_2px_rgba(74,53,37,0.5)]" aria-hidden="true">
      <path d="M44 26 Q53 20 50 13" stroke="#4A3525" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M44 26 Q53 20 50 13" stroke="#E59856" strokeWidth="2" strokeLinecap="round" fill="none" />
      <ellipse cx="28" cy="27" rx="17" ry="10" fill="#FFF8EE" stroke="#4A3525" strokeWidth="2" />
      <path d="M24 18 Q31 18 35 23 Q28 24 24 18 Z" fill="#E59856" />
      <circle cx="15" cy="19" r="9.5" fill="#FFF8EE" stroke="#4A3525" strokeWidth="2" />
      <polygon points="8,13 10,4 16,11" fill="#E59856" stroke="#4A3525" strokeWidth="1.8" strokeLinejoin="round" />
      <polygon points="16,11 21,4 23,13" fill="#4A3525" stroke="#4A3525" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M11 19 Q13 21 15 19 M17 19 Q19 21 21 19" stroke="#4A3525" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <ellipse cx="15" cy="22" rx="1.5" ry="1" fill="#E85D4A" />
    </svg>
  );
}

// 6x6 sample board with 2 VOID corners (indices 0 and 35) to verify irregular cutout compatibility
const SAMPLE_CELL_ITEMS: Record<number, { src: string; level: number }> = {
  1: { src: '/assets/sandbox/papercraft_tea_lv1.webp', level: 1 },
  2: { src: '/assets/sandbox/papercraft_tea_lv1.webp', level: 1 },
  8: { src: '/assets/sandbox/papercraft_tea_lv3.webp', level: 3 },
  15: { src: '/assets/sandbox/papercraft_tea_lv5.webp', level: 5 },
  19: { src: '/assets/sandbox/papercraft_tea_lv3.webp', level: 3 },
  28: { src: '/assets/sandbox/papercraft_tea_lv1.webp', level: 1 },
  29: { src: '/assets/sandbox/papercraft_tea_lv5.webp', level: 5 },
};

export function ArtSandboxPage() {
  const [cutoutSurface, setCutoutSurface] = useState<'light' | 'dark'>('light');
  const [deliveredOrders, setDeliveredOrders] = useState<Record<string, boolean>>({});
  const [activeSkin, setActiveSkin] = useState<SandboxSkinId>('starter_boba_king');

  const toggleOrder = (id: string) => {
    setDeliveredOrders((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetOrders = () => setDeliveredOrders({});
  const skin = BOARD_SKINS[activeSkin];

  return (
    <main className="mx-auto min-h-[100dvh] w-full max-w-[430px] overflow-y-auto border-x-2 border-[#4A3525] bg-[#EFE2CF] p-4 text-[#4A3525]">
      <header className="flex items-center justify-between rounded-2xl border-2 border-[#4A3525] bg-[#C89B6E] px-4 py-3 text-[#FFF8EE]">
        <div>
          <p className="qh-type-tag tracking-wider text-[#4A3525] uppercase">
            v1.9 Papercraft · Art Sandbox
          </p>
          <h1 className="text-lg font-extrabold text-[#4A3525]">立體紙雕樣板與互動原型</h1>
        </div>
        <a
          href="/"
          className="inline-flex min-h-[36px] items-center justify-center rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] px-3 py-1.5 text-xs font-bold leading-none text-[#4A3525]"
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
          {artGateStatus.currentGate}
        </span>{' '}
        <span className="ml-1 opacity-80">
          batchUnlocked: {String(artGateStatus.batchUnlocked)}
        </span>
      </div>

      {/* 1. Papercraft customer cutouts (light/dark edge check) */}
      <section className="mt-4 rounded-2xl border-2 border-[#4A3525] bg-[#FFF8EE] p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold">1. 紙雕顧客立牌去背驗收（6 位）</h2>
          <button
            type="button"
            onClick={() => setCutoutSurface((prev) => (prev === 'light' ? 'dark' : 'light'))}
            className="qh-type-tag inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-lg border-2 border-[#4A3525] bg-[#F7EFE2] px-2.5 py-1 font-bold leading-none text-[#4A3525]"
          >
            {cutoutSurface === 'light' ? '切換深木底' : '切換宣紙底'}
          </button>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          {PAPERCRAFT_CUSTOMERS.map((cust) => (
            <div
              key={cust.id}
              className={`flex flex-col items-center rounded-xl border-2 border-[#4A3525] p-2 transition-colors ${
                cutoutSurface === 'light'
                  ? 'bg-[#F7EFE2] text-[#4A3525]'
                  : 'bg-[#8C5E35] text-[#FFF8EE]'
              }`}
            >
              <img src={cust.src} alt={cust.name} className="h-16 w-16 object-contain" />
              <span className="qh-type-tag mt-1 inline-flex items-center justify-center font-bold leading-none">
                {cust.name}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Real transparent tea cup cutouts at 48x48px */}
      <section className="mt-4 rounded-2xl border-2 border-[#4A3525] bg-[#FFF8EE] p-4">
        <h2 className="text-sm font-extrabold">2. 紙雕茶飲去背實測（48×48px 透明圖層）</h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {TEA_ITEMS_SANDBOX.map((item) => (
            <div
              key={item.level}
              className="flex flex-col items-center rounded-xl border-2 border-[#4A3525] bg-[#C89B6E] p-2.5"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-[#4A3525]/60 bg-[#E8D5BE] shadow-[inset_0_2px_4px_rgba(74,53,37,0.3)]">
                <img src={item.src} alt={item.name} className="h-12 w-12 object-contain" />
              </div>
              <span className="qh-type-tag mt-1.5 inline-flex items-center justify-center rounded-md border border-[#4A3525] bg-[#F7EFE2] px-2 py-0.5 font-bold leading-none tabular-nums">
                Lv.{item.level} {item.name}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Diorama patron ambiance (clear alley walkway, zero stool overlap) + tidy OrderCards */}
      <section className="mt-4 rounded-2xl border-2 border-[#4A3525] bg-[#FFF8EE] p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold">3. 盒庭來客演出 ＋ 整齊紙雕訂單卡</h2>
          <button
            type="button"
            onClick={resetOrders}
            className="qh-type-tag inline-flex min-h-[32px] cursor-pointer items-center justify-center rounded-lg border border-[#4A3525] bg-[#F7EFE2] px-2 py-1 font-bold leading-none text-[#4A3525]"
          >
            重置訂單
          </button>
        </div>

        {/* Pure ambiance diorama: customers placed on clear open alley paving (66%-80% X) */}
        <div className="relative mt-3 h-[132px] w-full overflow-hidden rounded-xl border-2 border-[#4A3525] bg-[#C89B6E]">
          <img
            src="/assets/sandbox/papercraft_alley_bg.jpg"
            alt="巷口靈茶舖盒庭"
            className="h-full w-full object-cover object-[50%_55%]"
          />
          {ALLEY_ORDER_SAMPLES.map((order) => {
            const isDelivered = Boolean(deliveredOrders[order.id]);
            return (
              <img
                key={order.id}
                src={order.src}
                alt={`${order.name} 來店光顧`}
                className={`absolute ${order.posClass} -translate-x-1/2 object-contain drop-shadow-[0_2px_2px_rgba(74,53,37,0.6)] transition-all duration-300 ${
                  isDelivered ? 'translate-y-2 scale-90 opacity-0' : 'opacity-100'
                }`}
              />
            );
          })}
        </div>

        {/* Structured tidy papercraft OrderCards */}
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {ALLEY_ORDER_SAMPLES.map((order) => {
            const isDelivered = Boolean(deliveredOrders[order.id]);
            return (
              <div
                key={order.id}
                className={`flex flex-col justify-between rounded-xl border-2 border-[#4A3525] p-2 transition-colors ${
                  isDelivered ? 'bg-[#E8F4DC]' : 'bg-[#F7EFE2]'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <img
                    src={order.src}
                    alt={order.name}
                    className="h-9 w-9 shrink-0 rounded-lg border border-[#4A3525] bg-[#FFF8EE] object-contain p-0.5"
                  />
                  <div className="min-w-0">
                    <p className="qh-type-tag truncate font-extrabold leading-tight">
                      {order.name}
                    </p>
                    <p className="qh-type-tag truncate text-[#8C5E35] leading-tight">
                      Lv.{order.level} {order.demand}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => toggleOrder(order.id)}
                  className={`qh-type-tag mt-2 inline-flex min-h-[32px] w-full cursor-pointer items-center justify-center gap-1 rounded-lg border-2 border-[#4A3525] px-1.5 py-1 font-extrabold leading-none tabular-nums transition-transform active:scale-95 ${
                    isDelivered
                      ? 'bg-[#A3C985] text-[#4A3525]'
                      : 'bg-[#E85D4A] text-[#FFF8EE]'
                  }`}
                >
                  <span>{isDelivered ? '已交單 ✓' : `交單 +${order.reward}`}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Interactive 6x6 beveled papercraft tray matching J/G craft */}
      <section className="mt-4 mb-6 rounded-2xl border-2 border-[#4A3525] bg-[#FFF8EE] p-4">
        <h2 className="text-sm font-extrabold">4. 實機主盤面 Skin 切換原型（對齊 J 紙雕木盒）</h2>
        <p className="qh-type-tag mt-0.5 text-[#8C5E35]">
          點擊流派切換立體紙雕木框、內凹卡紙格與四角紙雕掛件：
        </p>

        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          {(Object.keys(BOARD_SKINS) as SandboxSkinId[]).map((skinId) => {
            const item = BOARD_SKINS[skinId];
            const isActive = activeSkin === skinId;
            return (
              <button
                key={skinId}
                type="button"
                onClick={() => setActiveSkin(skinId)}
                className={`qh-type-tag inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-xl border-2 border-[#4A3525] px-2.5 py-1 text-center font-bold leading-none transition-colors ${
                  isActive ? 'bg-[#F4B942] text-[#4A3525]' : 'bg-[#F7EFE2] text-[#4A3525]'
                }`}
              >
                <span className="truncate">{item.title}</span>
              </button>
            );
          })}
        </div>

        {/* Beveled 3D papercraft tray container */}
        <div
          style={skin.rimStyle}
          className="relative mt-4 rounded-2xl border-2 border-[#4A3525] border-b-[6px] p-3 shadow-[inset_0_2px_0_rgba(255,248,238,0.45),0_8px_16px_rgba(74,53,37,0.32)] transition-all"
        >
          {/* Die-cut corner ornaments per skin */}
          {activeSkin === 'starter_boba_king' && (
            <>
              <div className="pointer-events-none absolute -top-2 -left-1 z-10">
                <PapercraftLanternCornerSvg />
              </div>
              <div className="pointer-events-none absolute -top-2 -right-1 z-10">
                <PapercraftLanternCornerSvg flip />
              </div>
              <div className="pointer-events-none absolute -bottom-1 left-0.5 z-10">
                <PapercraftLeafCornerSvg />
              </div>
              <div className="pointer-events-none absolute -bottom-1 right-0.5 z-10">
                <PapercraftLeafCornerSvg flip />
              </div>
            </>
          )}

          {activeSkin === 'starter_dark_alchemy' && (
            <>
              <div className="pointer-events-none absolute top-0.5 left-0.5 z-10">
                <PapercraftBaguaCornerSvg rotate={0} />
              </div>
              <div className="pointer-events-none absolute top-0.5 right-0.5 z-10">
                <PapercraftBaguaCornerSvg rotate={90} />
              </div>
              <div className="pointer-events-none absolute bottom-0.5 left-0.5 z-10">
                <PapercraftBaguaCornerSvg rotate={270} />
              </div>
              <div className="pointer-events-none absolute right-0.5 bottom-0.5 z-10">
                <PapercraftBaguaCornerSvg rotate={180} />
              </div>
            </>
          )}

          {activeSkin === 'starter_thunder_gambler' && (
            <>
              <span className="pointer-events-none absolute top-0 left-0 z-10 h-6 w-6 rounded-tl-xl border-r-2 border-b-2 border-[#4A3525] bg-[#E85D4A]" />
              <span className="pointer-events-none absolute top-0 right-0 z-10 h-6 w-6 rounded-tr-xl border-b-2 border-l-2 border-[#4A3525] bg-[#E85D4A]" />
              <span className="pointer-events-none absolute bottom-0 left-0 z-10 h-6 w-6 rounded-bl-xl border-t-2 border-r-2 border-[#4A3525] bg-[#E85D4A]" />
              <span className="pointer-events-none absolute right-0 bottom-0 z-10 h-6 w-6 rounded-br-xl border-t-2 border-l-2 border-[#4A3525] bg-[#E85D4A]" />
            </>
          )}

          {activeSkin === 'starter_chill_mart' && (
            <div className="pointer-events-none absolute -right-1 -bottom-2.5 z-10">
              <PapercraftCatCornerSvg />
            </div>
          )}

          {/* Recessed inner tray bed with subtle paper grain */}
          <div className={`rounded-xl border-2 border-[#4A3525] p-1.5 shadow-[inset_0_3px_6px_rgba(74,53,37,0.45)] ${skin.wellBgClass}`}>
            <div className="grid grid-cols-6 gap-1.5">
              {Array.from({ length: 36 }, (_, idx) => {
                const isVoid = idx === 0 || idx === 35;
                if (isVoid) {
                  return (
                    <div
                      key={idx}
                      className="aspect-square rounded-lg border-2 border-dashed border-[#4A3525]/35 bg-[#EFE2CF] shadow-[inset_0_2px_4px_rgba(74,53,37,0.18)]"
                      title="VOID 挖空地形"
                    />
                  );
                }
                const cellItem = SAMPLE_CELL_ITEMS[idx];
                const isSpecial = skin.specialCellIndices.includes(idx);
                return (
                  <div
                    key={idx}
                    className={`relative flex aspect-square items-center justify-center rounded-lg border shadow-[inset_2px_3px_5px_rgba(74,53,37,0.45),inset_-1px_-1px_0_rgba(255,248,238,0.28)] ${skin.cellBgClass}`}
                  >
                    {cellItem ? (
                      <img
                        src={cellItem.src}
                        alt={`Lv.${cellItem.level}`}
                        className="h-5/6 w-5/6 object-contain drop-shadow-[0_3px_2px_rgba(74,53,37,0.55)]"
                      />
                    ) : isSpecial && activeSkin === 'starter_dark_alchemy' ? (
                      <PapercraftToxicCloudSvg />
                    ) : isSpecial && activeSkin === 'starter_thunder_gambler' ? (
                      <PapercraftLightningSvg />
                    ) : isSpecial && activeSkin === 'starter_chill_mart' ? (
                      <span className="qh-type-tag font-bold text-[#4A3525]">自動</span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          <p className="qh-type-tag mt-2 text-center font-extrabold text-[#FFF8EE] drop-shadow-[0_1px_0_#4A3525]">
            {skin.title} · {skin.desc}
          </p>
        </div>

        <details className="mt-3 rounded-xl border border-[#4A3525] bg-[#F7EFE2] p-2">
          <summary className="qh-type-tag cursor-pointer font-bold">
            查看 3/4 紙雕概念參考圖（Wave 2 Frame G）
          </summary>
          <img
            src="/assets/sandbox/papercraft_board_skins.jpg"
            alt="四款盤面能力 Skin 紙雕概念圖"
            className="mt-2 w-full rounded-lg border border-[#4A3525] object-cover"
          />
        </details>
      </section>
    </main>
  );
}
