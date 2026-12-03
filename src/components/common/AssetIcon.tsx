import { useState, type ReactNode } from 'react';
import { getAssetEntry, shouldRenderRealAsset } from '../../data/assetsManifest';

interface AssetIconProps {
  assetKey: string;
  alt?: string;
  className?: string;
  fallback?: ReactNode;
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

  return <>{fallback ?? entry.fallbackEmoji}</>;
}
