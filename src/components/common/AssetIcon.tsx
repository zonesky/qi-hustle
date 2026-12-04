import { useState, type ReactNode } from 'react';
import { getAssetEntry, shouldRenderRealAsset } from '../../data/assetsManifest';

interface AssetIconProps {
  assetKey: string;
  alt?: string;
  className?: string;
  fallback?: ReactNode;
}

function DefaultCraftSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className ?? 'h-4 w-4'}`}
    >
      <circle cx="12" cy="12" r="9" fill="#FFF3C4" stroke="#4A3525" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="4" fill="#F4B942" stroke="#4A3525" strokeWidth="1.6" />
    </svg>
  );
}

export function AssetIcon({
  assetKey,
  alt = '',
  className = 'inline-block h-4 w-4 object-contain',
  fallback,
}: AssetIconProps) {
  const [failed, setFailed] = useState(false);
  const entry = getAssetEntry(assetKey);

  if (shouldRenderRealAsset(entry) && !failed) {
    return (
      <img
        src={entry.path}
        alt={alt}
        draggable={false}
        onError={() => setFailed(true)}
        className={`pointer-events-none select-none ${className}`}
      />
    );
  }

  return <>{fallback ?? <DefaultCraftSvg className={className} />}</>;
}
