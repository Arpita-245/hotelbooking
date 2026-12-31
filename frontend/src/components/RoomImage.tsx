import { useEffect, useState } from 'react';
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
 * Renders local assets with automatic WebP <picture> negotiation,
 * warm limestone shimmer while loading, explicit aspect ratio for zero CLS,
 * and a refined coastal fallback frame if photography is unavailable.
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
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [src]);

  const { webpSrc, fallbackSrc } = getPictureSources(src);
  const priorityProps = highPriority
    ? ({ fetchpriority: 'high' } as Record<string, string>)
    : {};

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
          {webpSrc && <source srcSet={webpSrc} type="image/webp" />}
          <img
            src={fallbackSrc}
            alt={alt}
            loading={eager || highPriority ? 'eager' : 'lazy'}
            decoding={eager || highPriority ? 'sync' : 'async'}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            {...priorityProps}
            className={`h-full w-full object-cover transition-opacity duration-500 ${
              loaded ? 'opacity-100' : 'opacity-0'
            } ${className}`}
          />
        </picture>
      )}
    </div>
  );
}
