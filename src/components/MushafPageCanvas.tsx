import React, { useEffect, useRef, useState } from 'react';

export interface MushafPageCanvasProps {
  pageNum: number;
  paperColor: string;
  inkColor: string;
  isDarkPaper?: boolean;
  className?: string;
  onLoaded?: (pageNum: number) => void;
}

// Module-level LRU cache of decoded Madinah Mushaf PNGs for 0ms instant page flips
const MAX_CACHE_SIZE = 24;
const decodedImageCache = new Map<number, HTMLImageElement>();

const getCandidateUrls = (page: number): string[] => {
  const padded = String(page).padStart(3, '0');
  return [
    `https://android.quran.com/data/width_1260/page${padded}.png`,
    `https://cdn.jsdelivr.net/gh/GovarJabbar/Quran-PNG@master/${padded}.png`,
    `https://raw.githubusercontent.com/GovarJabbar/Quran-PNG/master/${padded}.png`,
  ];
};

const loadPageImage = (page: number): Promise<HTMLImageElement> => {
  const cached = decodedImageCache.get(page);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return Promise.resolve(cached);
  }

  return new Promise((resolve, reject) => {
    const urls = getCandidateUrls(page);
    let idx = 0;

    const tryNext = () => {
      if (idx >= urls.length) {
        reject(new Error(`Failed to load Mushaf page ${page}`));
        return;
      }
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (img.naturalWidth > 0) {
          if (decodedImageCache.size >= MAX_CACHE_SIZE) {
            const firstKey = decodedImageCache.keys().next().value;
            if (firstKey !== undefined) {
              decodedImageCache.delete(firstKey);
            }
          }
          decodedImageCache.set(page, img);
          resolve(img);
        } else {
          idx += 1;
          tryNext();
        }
      };
      img.onerror = () => {
        idx += 1;
        tryNext();
      };
      img.src = urls[idx];
    };

    tryNext();
  });
};

export const preloadMushafPage = (page: number) => {
  if (page < 1 || page > 604) return;
  if (decodedImageCache.has(page)) return;
  loadPageImage(page).catch(() => {});
};

/**
 * Pixel-exact opaque HTML5 Canvas compositor for Madinah Mushaf pages.
 * Bakes BOTH the exact calligraphy ink color (via source-in) AND the exact
 * opaque paper tone (via destination-over) directly into canvas pixels.
 * Immune to browser Force-Dark, Dark Reader, CSS filter GPU limits, and mix-blend-mode bugs.
 */
export const MushafPageCanvas: React.FC<MushafPageCanvasProps> = ({
  pageNum,
  paperColor,
  inkColor,
  isDarkPaper = false,
  className = '',
  onLoaded,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setHasError(false);

    const paint = (img: HTMLImageElement) => {
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;

      // Cap working canvas dimensions well below 4096px for crisp rendering & fast mobile GPU upload
      const maxW = 1260;
      const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));

      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.clearRect(0, 0, w, h);

      // Step 1: Draw the authentic Madinah calligraphy transparent alpha mask
      ctx.globalCompositeOperation = 'source-over';
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);

      // Step 2: Recolor every calligraphy pixel with exact target ink color (perfect anti-aliasing preserved)
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = inkColor;
      ctx.fillRect(0, 0, w, h);

      // Step 3: Bake a 100% opaque paper backdrop directly into the pixels behind the calligraphy
      ctx.globalCompositeOperation = 'destination-over';
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      if (isDarkPaper) {
        grad.addColorStop(0, paperColor);
        grad.addColorStop(0.5, paperColor);
        grad.addColorStop(1, '#0B1914');
      } else {
        grad.addColorStop(0, paperColor);
        grad.addColorStop(1, paperColor);
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.restore();
      onLoaded?.(pageNum);
    };

    const cached = decodedImageCache.get(pageNum);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      paint(cached);
      return;
    }

    loadPageImage(pageNum)
      .then((img) => paint(img))
      .catch(() => {
        if (!cancelled) setHasError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [pageNum, paperColor, inkColor, isDarkPaper, onLoaded]);

  if (hasError) {
    return (
      <div
        className={`w-full aspect-[1260/2038] rounded-md flex flex-col items-center justify-center gap-2 p-6 text-center ${className}`}
        style={{ backgroundColor: paperColor, color: inkColor }}
      >
        <span className="font-amiri text-base font-bold">
          تعذر تحميل صفحة المصحف رقم {pageNum}
        </span>
        <span className="text-xs opacity-75">
          يرجى التحقق من اتصال الإنترنت ثم إعادة المحاولة
        </span>
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={1260}
      height={2038}
      role="img"
      aria-label={`مصحف المدينة النبوية - الصفحة ${pageNum}`}
      className={`block w-full h-auto max-h-[760px] object-contain rounded-md pointer-events-none select-none ${className}`}
      style={{
        backgroundColor: paperColor,
        aspectRatio: '1260 / 2038',
      }}
    />
  );
};
