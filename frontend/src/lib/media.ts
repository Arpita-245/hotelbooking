export interface PictureSources {
  webpSrc: string | null;
  fallbackSrc: string;
}

/**
 * Explicit manifest of local /images/* assets that have WebP companions.
 * Prevents emitting 404 <source type="image/webp"> tags for custom admin URLs.
 */
const WEBP_MANIFEST = new Set<string>([
  'hero-lobby',
  'hero-pool',
  'exp-terrace',
  'exp-dining',
  'room-single-quiet',
  'room-single-courtyard',
  'room-double-classic',
  'room-double-garden',
  'room-deluxe-terrace',
  'room-deluxe-panoramic',
  'room-suite-aurelia',
  'room-family-residence',
]);

export function getPictureSources(src: string): PictureSources {
  const clean = src.trim();
  const match = /^\/images\/([^/?#]+)\.(png|webp)$/i.exec(clean);
  if (!match) {
    return { webpSrc: null, fallbackSrc: clean };
  }
  const baseName = match[1] ?? '';
  const hasWebp = WEBP_MANIFEST.has(baseName);
  return {
    webpSrc: hasWebp ? `/images/${baseName}.webp` : null,
    fallbackSrc: `/images/${baseName}.png`,
  };
}
