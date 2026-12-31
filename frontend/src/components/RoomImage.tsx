import { useEffect, useState } from 'react';
import { BedDouble } from 'lucide-react';

interface RoomImageProps {
  src: string;
  alt: string;
  className?: string;
  aspectClassName?: string;
  eager?: boolean;
}

/**
 * Displays a local hotel image with a warm stone shimmer while loading
 * and a refined architectural fallback frame if the asset is not yet available.
 */
export function RoomImage({
  src,
  alt,
  className = '',
  aspectClassName = 'aspect-[16/10]',
  eager = false,
}: RoomImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [src]);

  return (
    <div className={`relative overflow-hidden bg-stone-200 ${aspectClassName}`}>
      {!loaded && !failed && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-gradient-to-br from-stone-200 via-stone-100 to-stone-200"
        />
      )}

      {failed ? (
        <div
          role="img"
          aria-label={alt}
          className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-stone-200 via-[#EAE4DA] to-stone-300 px-6 text-center text-stone-600"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-brass/40 bg-alabaster/70">
            <BedDouble className="h-5 w-5 text-brass-text" strokeWidth={1.5} />
          </div>
          <span className="font-serif text-sm tracking-wide text-espresso/80">
            Aurelia Grand
          </span>
          <span className="mt-1 text-[11px] uppercase tracking-[0.18em] text-mutedstone">
            Photography Preparing
          </span>
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding={eager ? 'sync' : 'async'}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover transition-opacity duration-500 ${
            loaded ? 'opacity-100' : 'opacity-0'
          } ${className}`}
        />
      )}
    </div>
  );
}
