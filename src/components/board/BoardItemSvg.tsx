interface BoardItemSvgProps {
  assetKey: string;
  className?: string;
}

export function BoardItemSvg({ assetKey, className = 'h-7 w-7 lg:h-10 lg:w-10' }: BoardItemSvgProps) {
  switch (assetKey) {
    case 'spawner_tea':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path d="M10 15H25V24C25 27.5 22 30 17.5 30C13 30 10 27.5 10 24V15Z" fill="#E85D4A" stroke="#4A3525" strokeWidth="2.2" />
          <path d="M25 17H28.5C30.2 17 31.5 18.3 31.5 20C31.5 21.7 30.2 23 28.5 23H25" stroke="#4A3525" strokeWidth="2.2" />
          <path d="M10 18L5 15" stroke="#4A3525" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="17.5" cy="15" rx="7.5" ry="2.6" fill="#C89B6E" stroke="#4A3525" strokeWidth="2" />
          <circle cx="17.5" cy="11.5" r="2" fill="#F4B942" stroke="#4A3525" strokeWidth="1.6" />
          <path d="M14 8C14 6 16 5 16 3.5M21 8C21 6 23 5 23 3.5" stroke="#8C5E35" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'spawner_alchemy':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <ellipse cx="18" cy="21" rx="10" ry="8.5" fill="#8C5E35" stroke="#4A3525" strokeWidth="2.2" />
          <ellipse cx="18" cy="14" rx="8" ry="2.8" fill="#F4B942" stroke="#4A3525" strokeWidth="2" />
          <path d="M12 29L10 33M24 29L26 33" stroke="#4A3525" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M15 24C15 20 18 18 18 18C18 18 21 20 21 24C21 26 19.5 27 18 27C16.5 27 15 26 15 24Z" fill="#E85D4A" stroke="#4A3525" strokeWidth="1.5" />
          <path d="M18 10C18 8 20 6 18 4" stroke="#E85D4A" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'item_tea_1':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path d="M9 26C9 15 18 9 27 9C27 19 20 27 9 26Z" fill="#77B966" stroke="#4A3525" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M9 26C14 21 19 16 24 12" stroke="#4A3525" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'item_tea_2':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path d="M8 15H26V23C26 27 22.5 30 17 30C11.5 30 8 27 8 23V15Z" fill="#FFF8EE" stroke="#4A3525" strokeWidth="2.2" />
          <ellipse cx="17" cy="15" rx="9" ry="2.5" fill="#A9D68D" stroke="#4A3525" strokeWidth="2" />
          <path d="M26 18H28.5C30 18 31 19 31 20.5C31 22 30 23 28.5 23H26" stroke="#4A3525" strokeWidth="2" />
          <path d="M14 10C14 8 16 7 15 5M20 10C20 8 22 7 21 5" stroke="#8C5E35" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'item_tea_3':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path d="M10 12H26L24 30H12L10 12Z" fill="#F7A072" stroke="#4A3525" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M8 12H28" stroke="#4A3525" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M18 12L21 5" stroke="#E85D4A" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="15" cy="25" r="2" fill="#4A3525" />
          <circle cx="20" cy="26" r="2" fill="#4A3525" />
          <circle cx="21" cy="21" r="1.8" fill="#4A3525" />
        </svg>
      );

    case 'item_tea_4':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path d="M10 13H26L23.5 30H12.5L10 13Z" fill="#F4B942" stroke="#4A3525" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M9 13C9 9 27 9 27 13" fill="#FFF8EE" stroke="#4A3525" strokeWidth="2" />
          <path d="M18 9L22 4" stroke="#E85D4A" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="14" y="18" width="4" height="4" rx="1" fill="#A8D8EA" stroke="#4A3525" strokeWidth="1.4" />
          <rect x="19" y="21" width="4" height="4" rx="1" fill="#A8D8EA" stroke="#4A3525" strokeWidth="1.4" />
        </svg>
      );

    case 'item_tea_5':
    case 'item_tea_6':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path d="M10 13H26L23.5 30H12.5L10 13Z" fill={assetKey === 'item_tea_6' ? '#E85D4A' : '#F4B942'} stroke="#4A3525" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M11 10L14 6L18 9L22 6L25 10Z" fill="#F4B942" stroke="#4A3525" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="15" cy="24" r="2" fill="#FFF8EE" stroke="#4A3525" strokeWidth="1.2" />
          <circle cx="21" cy="24" r="2" fill="#FFF8EE" stroke="#4A3525" strokeWidth="1.2" />
        </svg>
      );

    case 'item_alchemy_1':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path d="M18 28V14" stroke="#4A3525" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M18 18C12 17 10 12 13 10C16 11 18 14 18 18Z" fill="#8CD790" stroke="#4A3525" strokeWidth="2" />
          <path d="M18 15C24 14 26 9 23 7C20 8 18 11 18 15Z" fill="#63B86C" stroke="#4A3525" strokeWidth="2" />
          <path d="M13 28H23" stroke="#4A3525" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'item_alchemy_2':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path d="M15 7H21V13L27 25C27.8 27.2 26.2 29.5 23.8 29.5H12.2C9.8 29.5 8.2 27.2 9 25L15 13V7Z" fill="#A8D8EA" stroke="#4A3525" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M13 7H23" stroke="#4A3525" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M11.5 23H24.5" stroke="#4A3525" strokeWidth="1.6" />
        </svg>
      );

    case 'item_alchemy_3':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <circle cx="18" cy="19" r="9.5" fill="#F4B942" stroke="#4A3525" strokeWidth="2.2" />
          <path d="M13 15C14.5 13 17 12.5 19 13" stroke="#FFF8EE" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="23" cy="23" r="1.8" fill="#E85D4A" />
        </svg>
      );

    case 'item_alchemy_4':
    case 'item_alchemy_5':
    case 'item_alchemy_6':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <circle cx="18" cy="18" r="9.5" fill={assetKey === 'item_alchemy_4' ? '#C3B1E1' : '#F4B942'} stroke="#4A3525" strokeWidth="2.2" />
          <path d="M18 11L20 16L25 18L20 20L18 25L16 20L11 18L16 16Z" fill="#FFF8EE" stroke="#4A3525" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );

    default:
      // 黑暗料理 / 未知
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path d="M14 8H22V14L27 25C27.5 27.5 25.8 29.5 23.2 29.5H12.8C10.2 29.5 8.5 27.5 9 25L14 14V8Z" fill="#C7A4E0" stroke="#4A3525" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="16" cy="22" r="1.8" fill="#4A3525" />
          <circle cx="21" cy="24" r="1.5" fill="#4A3525" />
          <path d="M15 5L19 7L17 10" stroke="#E85D4A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function VoidDecorSvg({
  propAssetId,
  className = 'h-6 w-6 lg:h-8 lg:w-8',
}: {
  propAssetId: string;
  className?: string;
}) {
  if (propAssetId === 'void_crack_tr') {
    return (
      <svg className={className} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <line x1="16" y1="2" x2="16" y2="6" stroke="#4A3525" strokeWidth="2" />
        <ellipse cx="16" cy="16" rx="8" ry="9" fill="#E85D4A" stroke="#4A3525" strokeWidth="2" />
        <rect x="13" y="6" width="6" height="2.5" rx="1" fill="#F4B942" stroke="#4A3525" strokeWidth="1.4" />
        <rect x="13" y="23.5" width="6" height="2.5" rx="1" fill="#F4B942" stroke="#4A3525" strokeWidth="1.4" />
      </svg>
    );
  }
  if (propAssetId === 'void_stool_bl') {
    return (
      <svg className={className} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="7" y="10" width="18" height="4.5" rx="2" fill="#C89B6E" stroke="#4A3525" strokeWidth="2" />
        <line x1="11" y1="14.5" x2="9" y2="26" stroke="#4A3525" strokeWidth="2" strokeLinecap="round" />
        <line x1="21" y1="14.5" x2="23" y2="26" stroke="#4A3525" strokeWidth="2" strokeLinecap="round" />
        <line x1="10" y1="21" x2="22" y2="21" stroke="#4A3525" strokeWidth="1.8" />
      </svg>
    );
  }
  if (propAssetId === 'void_abacus_br') {
    return (
      <svg className={className} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="5" y="7" width="22" height="18" rx="3" fill="#FFF3C4" stroke="#4A3525" strokeWidth="2" />
        <line x1="7" y1="13" x2="25" y2="13" stroke="#4A3525" strokeWidth="1.8" />
        <line x1="7" y1="19" x2="25" y2="19" stroke="#4A3525" strokeWidth="1.8" />
        <circle cx="11" cy="13" r="2.2" fill="#E85D4A" stroke="#4A3525" strokeWidth="1.2" />
        <circle cx="19" cy="13" r="2.2" fill="#F4B942" stroke="#4A3525" strokeWidth="1.2" />
        <circle cx="14" cy="19" r="2.2" fill="#A8D8EA" stroke="#4A3525" strokeWidth="1.2" />
        <circle cx="21" cy="19" r="2.2" fill="#E85D4A" stroke="#4A3525" strokeWidth="1.2" />
      </svg>
    );
  }
  // default: void_crack_tl potted plant
  return (
    <svg className={className} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M10 18H22L20 27H12L10 18Z" fill="#C89B6E" stroke="#4A3525" strokeWidth="2" strokeLinejoin="round" />
      <path d="M16 18V9" stroke="#4A3525" strokeWidth="2" />
      <path d="M16 13C12 10 9 12 10 15C12 16 15 15 16 13Z" fill="#63B86C" stroke="#4A3525" strokeWidth="1.8" />
      <path d="M16 11C20 8 23 10 22 13C20 14 17 13 16 11Z" fill="#8CD790" stroke="#4A3525" strokeWidth="1.8" />
    </svg>
  );
}
