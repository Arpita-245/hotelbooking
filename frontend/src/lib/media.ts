export interface PictureSources {
  webpSrc: string | null;
  fallbackSrc: string;
}

/**
 * Derives a WebP companion source for local /images/*.png or /images/*.webp assets
 * while preserving the PNG fallback for full browser compatibility.
 */
export function getPictureSources(src: string): PictureSources {
  const clean = src.trim();
  if (/^\/images\/[^?]+\.png$/i.test(clean)) {
    return {
      webpSrc: clean.replace(/\.png$/i, '.webp'),
      fallbackSrc: clean,
    };
  }
  if (/^\/images\/[^?]+\.webp$/i.test(clean)) {
    return {
      webpSrc: clean,
      fallbackSrc: clean.replace(/\.webp$/i, '.png'),
    };
  }
  return {
    webpSrc: null,
    fallbackSrc: clean,
  };
}
