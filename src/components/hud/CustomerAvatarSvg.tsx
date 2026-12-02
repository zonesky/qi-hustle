import { useState } from 'react';
import { getAssetEntry, shouldRenderRealAsset } from '../../data/assetsManifest';

interface CustomerAvatarSvgProps {
  customerName: string;
  size?: number;
}

function getCustomerAssetKey(customerName: string): string {
  if (customerName.includes('小師妹') || customerName.includes('米米')) return 'cust_mimi';
  if (customerName.includes('劍')) return 'cust_sword_immortal';
  if (customerName.includes('龜') || customerName.includes('包租婆')) return 'cust_landlady';
  if (customerName.includes('旦旦')) return 'cust_dandan';
  if (customerName.includes('丹尼')) return 'cust_danny';
  if (customerName.includes('外送')) return 'cust_delivery';
  return 'cust_outer_disciple';
}

export function CustomerAvatarSvg({ customerName, size = 38 }: CustomerAvatarSvgProps) {
  const [imgError, setImgError] = useState(false);
  const asset = getAssetEntry(getCustomerAssetKey(customerName));
  if (shouldRenderRealAsset(asset) && !imgError) {
    return (
      <img
        src={asset.path}
        alt={customerName}
        width={size}
        height={size}
        onError={() => setImgError(true)}
        className="h-full w-full object-contain"
      />
    );
  }

  if (customerName.includes('小師妹') || customerName.includes('米米')) {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-label={customerName}>
        <circle cx="10" cy="11" r="5" fill="#4A3525" />
        <circle cx="30" cy="11" r="5" fill="#4A3525" />
        <circle cx="10" cy="11" r="2" fill="#E85D4A" />
        <circle cx="30" cy="11" r="2" fill="#E85D4A" />
        <path d="M9 38C9 31 14 27 20 27C26 27 31 31 31 38Z" fill="#8CD790" stroke="#4A3525" strokeWidth="2" />
        <circle cx="20" cy="18" r="10.5" fill="#FFE0C2" stroke="#4A3525" strokeWidth="2" />
        <path d="M10 16C11 10 15 7.5 20 7.5C25 7.5 29 10 30 16C27 13.5 24 13 20 13C16 13 13 13.5 10 16Z" fill="#4A3525" />
        <circle cx="16.5" cy="19" r="1.5" fill="#4A3525" />
        <circle cx="23.5" cy="19" r="1.5" fill="#4A3525" />
        <ellipse cx="13.5" cy="21.5" rx="2" ry="1.2" fill="#F7A072" opacity="0.8" />
        <ellipse cx="26.5" cy="21.5" rx="2" ry="1.2" fill="#F7A072" opacity="0.8" />
        <path d="M18 22.5Q20 24.5 22 22.5" stroke="#4A3525" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (customerName.includes('劍')) {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-label={customerName}>
        <path d="M29 6L34 11L28 17" stroke="#4A3525" strokeWidth="2" strokeLinecap="round" />
        <rect x="29" y="5" width="6" height="3" rx="1" transform="rotate(45 29 5)" fill="#F4B942" stroke="#4A3525" strokeWidth="1.4" />
        <circle cx="20" cy="7" r="4" fill="#4A3525" />
        <path d="M8 38C8 30 13 26 20 26C27 26 32 30 32 38Z" fill="#A8D8EA" stroke="#4A3525" strokeWidth="2" />
        <circle cx="20" cy="18" r="10.5" fill="#F5CFA8" stroke="#4A3525" strokeWidth="2" />
        <path d="M10 15C11 10 15 8 20 8C25 8 29 10 30 15H10Z" fill="#4A3525" />
        <path d="M14 16.5H18M22 16.5H26" stroke="#4A3525" strokeWidth="2" strokeLinecap="round" />
        <circle cx="16" cy="19" r="1.4" fill="#4A3525" />
        <circle cx="24" cy="19" r="1.4" fill="#4A3525" />
        <path d="M14 23C15.5 27 24.5 27 26 23" stroke="#4A3525" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (customerName.includes('丹房') || customerName.includes('學徒') || customerName.includes('煉丹')) {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-label={customerName}>
        <path d="M25 8C28 5 32 6 31 9C29 11 26 10 25 8Z" fill="#8CD790" stroke="#4A3525" strokeWidth="1.5" />
        <path d="M9 38C9 31 14 27 20 27C26 27 31 31 31 38Z" fill="#F7A072" stroke="#4A3525" strokeWidth="2" />
        <rect x="15" y="30" width="10" height="8" rx="1.5" fill="#FFF3C4" stroke="#4A3525" strokeWidth="1.5" />
        <circle cx="20" cy="18" r="10.5" fill="#FFE0C2" stroke="#4A3525" strokeWidth="2" />
        <path d="M10 16C11 10 15 8 20 8C25 8 29 10 30 16C27 14 23 13.5 20 13.5C17 13.5 13 14 10 16Z" fill="#8C5E35" />
        <circle cx="16" cy="19" r="3.2" fill="#FFF8EE" stroke="#4A3525" strokeWidth="1.6" />
        <circle cx="24" cy="19" r="3.2" fill="#FFF8EE" stroke="#4A3525" strokeWidth="1.6" />
        <line x1="19.2" y1="19" x2="20.8" y2="19" stroke="#4A3525" strokeWidth="1.6" />
        <circle cx="16" cy="19" r="1.1" fill="#4A3525" />
        <circle cx="24" cy="19" r="1.1" fill="#4A3525" />
        <path d="M18.5 24Q20 25.5 21.5 24" stroke="#4A3525" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (customerName.includes('包租婆') || customerName.includes('靈龜')) {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-label={customerName}>
        <circle cx="20" cy="7" r="4.5" fill="#8C5E35" stroke="#4A3525" strokeWidth="1.6" />
        <line x1="13" y1="7" x2="27" y2="7" stroke="#F4B942" strokeWidth="2" strokeLinecap="round" />
        <path d="M8 38C8 30 13 26 20 26C27 26 32 30 32 38Z" fill="#E85D4A" stroke="#4A3525" strokeWidth="2" />
        <circle cx="20" cy="18" r="10.5" fill="#FFE0C2" stroke="#4A3525" strokeWidth="2" />
        <path d="M10 16C11 10 15 8 20 8C25 8 29 10 30 16H10Z" fill="#4A3525" />
        <path d="M13.5 16L17.5 17.5M26.5 16L22.5 17.5" stroke="#4A3525" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="16" cy="19.5" r="1.5" fill="#4A3525" />
        <circle cx="24" cy="19.5" r="1.5" fill="#4A3525" />
        <path d="M17 24H23" stroke="#4A3525" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (customerName.includes('外送') || customerName.includes('飛劍')) {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-label={customerName}>
        <path d="M9 38C9 31 14 27 20 27C26 27 31 31 31 38Z" fill="#F4B942" stroke="#4A3525" strokeWidth="2" />
        <circle cx="20" cy="18" r="10.5" fill="#FFE0C2" stroke="#4A3525" strokeWidth="2" />
        <path d="M10 15C11 9.5 15 7.5 20 7.5C25 7.5 29 9.5 30 15Z" fill="#4A3525" />
        <rect x="10" y="13" width="20" height="4" rx="2" fill="#E85D4A" stroke="#4A3525" strokeWidth="1.5" />
        <circle cx="16" cy="19.5" r="1.5" fill="#4A3525" />
        <circle cx="24" cy="19.5" r="1.5" fill="#4A3525" />
        <path d="M17.5 23Q20 25 22.5 23" stroke="#4A3525" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (customerName.includes('旦旦') || customerName.includes('金主')) {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-label={customerName}>
        <path d="M9 38C9 31 14 27 20 27C26 27 31 31 31 38Z" fill="#FFF3C4" stroke="#4A3525" strokeWidth="2" />
        <circle cx="20" cy="18" r="10.5" fill="#FFE0C2" stroke="#4A3525" strokeWidth="2" />
        <path d="M10 16C11 10 15 7.5 20 7.5C25 7.5 29 10 30 16C26 13.5 14 13.5 10 16Z" fill="#4A3525" />
        <circle cx="26" cy="11" r="3" fill="#F4B942" stroke="#4A3525" strokeWidth="1.5" />
        <circle cx="16" cy="19" r="1.5" fill="#4A3525" />
        <circle cx="24" cy="19" r="1.5" fill="#4A3525" />
        <path d="M17.5 23Q20 25 22.5 23" stroke="#4A3525" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  // 預設街坊客人 / 丹尼
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-label={customerName}>
      <path d="M12 12L10 6L16 9" fill="#C89B6E" stroke="#4A3525" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M28 12L30 6L24 9" fill="#C89B6E" stroke="#4A3525" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9 38C9 31 14 27 20 27C26 27 31 31 31 38Z" fill="#BDE0FE" stroke="#4A3525" strokeWidth="2" />
      <circle cx="20" cy="18.5" r="10.5" fill="#FFE0C2" stroke="#4A3525" strokeWidth="2" />
      <path d="M10 16C11 11 15 8.5 20 8.5C25 8.5 29 11 30 16C26 14 14 14 10 16Z" fill="#8C5E35" />
      <circle cx="16" cy="19.5" r="1.5" fill="#4A3525" />
      <circle cx="24" cy="19.5" r="1.5" fill="#4A3525" />
      <path d="M18 23.5Q20 25.5 22 23.5" stroke="#4A3525" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
