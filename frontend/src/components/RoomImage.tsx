import { useEffect, useRef, useState } from 'react';
import { BedDouble } from 'lucide-react';
import { getPictureSources } from '../lib/media';

interface RoomImageProps {
  src: string;
  alt: string;
  className?: string;
  aspectClassName?: string;
  eager?: boolean;
  highPriority?: boolean;
}

/**
 * Renders local assets with manifest-backed WebP <picture> negotiation,
 * automatic PNG fallback if WebP is unavailable, warm limestone shimmer,
 * explicit aspect ratio for zero CLS, and React 18 warning-free fetchpriority.
 */
export function RoomImage({
  src,
  alt,
  className = '',
  aspectClassName = 'aspect-[16/10]',
  eager = false,
  highPriority = false,
}: RoomImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [disableWebp, setDisableWebp] = useState(false);
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setDisableWebp(false);
    setFailed(false);
    const img = imgRef.current;
    setLoaded(Boolean(img && img.complete && img.naturalWidth > 0));
  }, [src]);

  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    if (highPriority) {
      img.setAttribute('fetchpriority', 'high');
    } else {
      img.removeAttribute('fetchpriority');
    }
  }, [highPriority, disableWebp, src]);

  const { webpSrc, fallbackSrc } = getPictureSources(src);
  const useWebp = Boolean(webpSrc) && !disableWebp;

  const handleError = () => {
    if (useWebp) {
      setLoaded(false);
      setDisableWebp(true);
    } else {
      setFailed(true);
    }
  };

  return (
    <div className={`relative overflow-hidden bg-sand/70 ${aspectClassName}`}>
      {!loaded && !failed && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-gradient-to-br from-sand via-porcelain to-sand"
        />
      )}

      {failed ? (
        <div
          role="img"
          aria-label={alt}
          className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-sand via-porcelain to-[#DED7C9] px-6 text-center text-ocean"
        >
          <div className="mb-3 flex h-11 w-11 items-center justify-center border border-bronze/50 bg-chalk/80">
            <BedDouble className="h-4 w-4 text-ocean" strokeWidth={1.4} />
          </div>
          <span className="font-serif text-base tracking-[0.06em] text-ocean">
            Aurelia Grand
          </span>
          <span className="mt-1 text-[10px] uppercase tracking-[0.22em] text-slateink">
            Photography Preparing
          </span>
        </div>
      ) : (
        <picture className="block h-full w-full">
          {useWebp && webpSrc && <source srcSet={webpSrc} type="image/webp" />}
          <img
            ref={imgRef}
            src={fallbackSrc}
            alt={alt}
            loading={eager || highPriority ? 'eager' : 'lazy'}
            decoding={eager || highPriority ? 'sync' : 'async'}
            onLoad={() => setLoaded(true)}
            onError={handleError}
            className={`h-full w-full object-cover transition-opacity duration-500 ${
              loaded ? 'opacity-100' : 'opacity-0'
            } ${className}`}
          />
        </picture>
      )}
    </div>
  );
}
