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
  /** Optional refs exposed so Navbar's GSAP ScrollTrigger timeline can crossfade white/dark PNG layers directly */
  whiteLayerRef?: RefObject<HTMLImageElement>;
  darkLayerRef?: RefObject<HTMLImageElement>;
  /** Disable automatic GSAP opacity crossfade when controlled externally by parent timeline */
  managedCrossfade?: boolean;
  /** Subtle luxury mount entrance animation */
  animateEntrance?: boolean;
  /** Explicit responsive height class overriding default */
  sizeClassName?: string;
  className?: string;
}

const ASSETS = {
  full: {
    dark: '/images/brand/aurelia-logo-dark.png',
    white: '/images/brand/aurelia-logo-white.png',
    width: 1968,
    height: 489,
    alt: 'Aurelia Grand Hotel',
  },
  monogram: {
    dark: '/images/brand/aurelia-monogram-dark.png',
    white: '/images/brand/aurelia-monogram-white.png',
    width: 479,
    height: 472,
    alt: 'Aurelia Grand Hotel monogram',
  },
} as const;

/**
 * Renders ONLY the original Aurelia Grand Hotel transparent PNG assets with stacked
 * white & dark variants for silky, true-geometry GSAP opacity crossfades (zero CSS
 * mask hacks, zero custom SVG substitutes, zero rectangular container box).
 */
export function BrandLogo({
  tone = 'dark',
  variant = 'full',
  whiteLayerRef,
  darkLayerRef,
  managedCrossfade = false,
  animateEntrance = false,
  sizeClassName,
  className = '',
}: BrandLogoProps) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const internalWhiteRef = useRef<HTMLImageElement>(null);
  const internalDarkRef = useRef<HTMLImageElement>(null);
  const prefersReduced = usePrefersReducedMotion();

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

  // Smooth GSAP crossfade for standalone tone changes not driven by Navbar's timeline
  useEffect(() => {
    if (managedCrossfade) return;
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
  }, [tone, managedCrossfade, prefersReduced, wRef, dRef]);

  const defaultSize =
    variant === 'monogram' ? 'h-[32px] lg:h-[40px]' : 'h-[30px] sm:h-[34px] lg:h-[42px]';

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
          src={asset.dark}
          alt={tone === 'dark' ? asset.alt : ''}
          aria-hidden={tone === 'dark' ? undefined : true}
          width={asset.width}
          height={asset.height}
          decoding="async"
          draggable={false}
          className="absolute inset-0 h-full w-full object-contain"
          style={{ opacity: tone === 'dark' ? 1 : 0 }}
        />
        <img
          ref={wRef}
          src={asset.white}
          alt={tone === 'white' ? asset.alt : ''}
          aria-hidden={tone === 'white' ? undefined : true}
          width={asset.width}
          height={asset.height}
          decoding="async"
          draggable={false}
          className="absolute inset-0 h-full w-full object-contain"
          style={{ opacity: tone === 'white' ? 1 : 0 }}
        />
      </span>
    </span>
  );
}
