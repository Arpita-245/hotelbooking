import { useEffect, useRef, type RefObject } from 'react';
import gsap from 'gsap';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';

export type BrandLogoTone = 'white' | 'dark';
export type BrandLogoVariant = 'full' | 'monogram';

interface BrandLogoProps {
  /** 'white' for dark hero/footer/folio; 'dark' for light header & light surfaces */
  tone?: BrandLogoTone;
  /** 'full' renders the original AG + Aurelia Grand Hotel wordmark; 'monogram' renders the original AG emblem */
  variant?: BrandLogoVariant;
  /** Optional refs exposed so Navbar's GSAP ScrollTrigger timeline can crossfade white/dark layers directly */
  whiteLayerRef?: RefObject<HTMLImageElement>;
  darkLayerRef?: RefObject<HTMLImageElement>;
  /** Disable automatic GSAP opacity crossfade when controlled externally by parent timeline */
  managedCrossfade?: boolean;
  /** Subtle luxury mount entrance animation */
  animateEntrance?: boolean;
  /** Loading hint for offscreen logos such as Footer */
  loading?: 'eager' | 'lazy';
  /** Explicit responsive height class overriding default */
  sizeClassName?: string;
  className?: string;
}

const ASSETS = {
  full: {
    darkPng: '/images/brand/aurelia-logo-dark.png',
    darkWebp: '/images/brand/aurelia-logo-dark.webp',
    whitePng: '/images/brand/aurelia-logo-white.png',
    whiteWebp: '/images/brand/aurelia-logo-white.webp',
    width: 600,
    height: 149,
    alt: 'Aurelia Grand Hotel',
  },
  monogram: {
    darkPng: '/images/brand/aurelia-monogram-dark.png',
    darkWebp: '/images/brand/aurelia-monogram-dark.webp',
    whitePng: '/images/brand/aurelia-monogram-white.png',
    whiteWebp: '/images/brand/aurelia-monogram-white.webp',
    width: 144,
    height: 142,
    alt: 'Aurelia Grand Hotel monogram',
  },
} as const;

/**
 * Renders the original Aurelia Grand Hotel transparent brand assets (right-sized @3x
 * WebP with PNG fallback). Uses dual stacked layers ONLY when managedCrossfade or
 * external layer refs are supplied (e.g. Navbar scroll transition); static placements
 * render a single <picture> layer to cut decode & download cost in half.
 */
export function BrandLogo({
  tone = 'dark',
  variant = 'full',
  whiteLayerRef,
  darkLayerRef,
  managedCrossfade = false,
  animateEntrance = false,
  loading = 'eager',
  sizeClassName,
  className = '',
}: BrandLogoProps) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const internalWhiteRef = useRef<HTMLImageElement>(null);
  const internalDarkRef = useRef<HTMLImageElement>(null);
  const prefersReduced = usePrefersReducedMotion();

  const isDualLayer = managedCrossfade || Boolean(whiteLayerRef) || Boolean(darkLayerRef);
  const wRef = whiteLayerRef ?? internalWhiteRef;
  const dRef = darkLayerRef ?? internalDarkRef;

  const asset = ASSETS[variant];

  useEffect(() => {
    if (!animateEntrance || prefersReduced) return;
    const target = wrapRef.current;
    if (!target) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        target,
        { opacity: 0, y: 5, scale: 0.985 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.8,
          delay: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        },
      );
    }, target);

    return () => ctx.revert();
  }, [animateEntrance, prefersReduced]);

  useEffect(() => {
    if (!isDualLayer || managedCrossfade) return;
    const whiteEl = wRef.current;
    const darkEl = dRef.current;
    if (!whiteEl || !darkEl) return;

    const duration = prefersReduced ? 0 : 0.35;
    gsap.to(whiteEl, {
      opacity: tone === 'white' ? 1 : 0,
      duration,
      ease: 'power3.out',
      overwrite: 'auto',
    });
    gsap.to(darkEl, {
      opacity: tone === 'dark' ? 1 : 0,
      duration,
      ease: 'power3.out',
      overwrite: 'auto',
    });
    return () => {
      gsap.killTweensOf([whiteEl, darkEl]);
    };
  }, [isDualLayer, tone, managedCrossfade, prefersReduced, wRef, dRef]);

  const defaultSize =
    variant === 'monogram' ? 'h-[32px] lg:h-[40px]' : 'h-[30px] sm:h-[34px] lg:h-[42px]';

  if (!isDualLayer) {
    const webpSrc = tone === 'white' ? asset.whiteWebp : asset.darkWebp;
    const pngSrc = tone === 'white' ? asset.whitePng : asset.darkPng;

    return (
      <span
        ref={wrapRef}
        className={`group/logo relative inline-flex shrink-0 items-center select-none bg-transparent border-0 p-0 ${className}`}
      >
        <span
          className={`relative block shrink-0 transition-[transform,opacity] duration-300 ease-out group-hover/logo:scale-[1.025] group-hover/logo:opacity-85 ${
            sizeClassName ?? defaultSize
          }`}
          style={{ aspectRatio: `${asset.width} / ${asset.height}` }}
        >
          <picture className="block h-full w-full">
            <source srcSet={webpSrc} type="image/webp" />
            <img
              src={pngSrc}
              alt={asset.alt}
              width={asset.width}
              height={asset.height}
              loading={loading}
              decoding="async"
              draggable={false}
              className="h-full w-full object-contain"
            />
          </picture>
        </span>
      </span>
    );
  }

  return (
    <span
      ref={wrapRef}
      className={`group/logo relative inline-flex shrink-0 items-center select-none bg-transparent border-0 p-0 ${className}`}
    >
      <span
        className={`relative block shrink-0 transition-[transform,opacity] duration-300 ease-out group-hover/logo:scale-[1.025] group-hover/logo:opacity-85 ${
          sizeClassName ?? defaultSize
        }`}
        style={{ aspectRatio: `${asset.width} / ${asset.height}` }}
      >
        <img
          ref={dRef}
          src={asset.darkWebp}
          alt={tone === 'dark' ? asset.alt : ''}
          aria-hidden={tone === 'dark' ? undefined : true}
          width={asset.width}
          height={asset.height}
          loading={loading}
          decoding="async"
          draggable={false}
          className="absolute inset-0 h-full w-full object-contain"
          style={{ opacity: tone === 'dark' ? 1 : 0 }}
        />
        <img
          ref={wRef}
          src={asset.whiteWebp}
          alt={tone === 'white' ? asset.alt : ''}
          aria-hidden={tone === 'white' ? undefined : true}
          width={asset.width}
          height={asset.height}
          loading={loading}
          decoding="async"
          draggable={false}
          className="absolute inset-0 h-full w-full object-contain"
          style={{ opacity: tone === 'white' ? 1 : 0 }}
        />
      </span>
    </span>
  );
}
