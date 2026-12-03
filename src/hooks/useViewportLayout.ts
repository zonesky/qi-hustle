import { useEffect, useState } from 'react';

export type CompactLevel = 0 | 1 | 2;

export interface ViewportLayout {
  width: number;
  height: number;
  isLandscape: boolean;
  compactLevel: CompactLevel;
}

function computeViewportLayout(width: number, height: number): ViewportLayout {
  const isLandscape = (width >= 720 && width > height) || width >= 1024;
  let compactLevel: CompactLevel = 0;
  if ((isLandscape && height < 560) || (!isLandscape && height < 640)) {
    compactLevel = 2;
  } else if ((isLandscape && height < 680) || (!isLandscape && height < 760)) {
    compactLevel = 1;
  }
  return {
    width,
    height,
    isLandscape,
    compactLevel,
  };
}

function readViewportSize(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: 390, height: 844 };
  }
  const vv = window.visualViewport;
  return {
    width: Math.round(vv?.width ?? window.innerWidth),
    height: Math.round(vv?.height ?? window.innerHeight),
  };
}

export function useViewportLayout(): ViewportLayout {
  const [layout, setLayout] = useState<ViewportLayout>(() => {
    const { width, height } = readViewportSize();
    return computeViewportLayout(width, height);
  });

  useEffect(() => {
    const update = () => {
      const { width, height } = readViewportSize();
      setLayout((prev) => {
        const next = computeViewportLayout(width, height);
        if (
          prev.width === next.width &&
          prev.height === next.height &&
          prev.isLandscape === next.isLandscape &&
          prev.compactLevel === next.compactLevel
        ) {
          return prev;
        }
        return next;
      });
    };

    update();
    window.addEventListener('resize', update);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', update);

    return () => {
      window.removeEventListener('resize', update);
      vv?.removeEventListener('resize', update);
    };
  }, []);

  return layout;
}
