import { forwardRef, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';

export type BrandLogoTone = 'white' | 'charcoal' | 'ivory';
export type BrandLogoVariant = 'full' | 'monogram';

interface BrandLogoProps {
  /** 'white' for dark hero, 'charcoal' for light surfaces/sticky header, 'ivory' for dark footer/folio */
  tone?: BrandLogoTone;
  /** 'full' uses the primary wordmark logo; 'monogram' uses the compact AG emblem */
  variant?: BrandLogoVariant;
  /** Slight height step-down when header is in compact scrolled capsule state */
  compact?: boolean;
  /** Disable GSAP mount entrance (e.g. inside mobile drawer or repeated lists) */
  animateEntrance?: boolean;
  /** When true, parent GSAP timeline owns `style.color` exclusively (zero inline React/CSS collision) */
  managedColor?: boolean;
  /** Optional explicit Tailwind sizing classes overriding defaults */
  sizeClassName?: string;
  className?: string;
}

const TONE_HEX: Record<BrandLogoTone, string> = {
  white: '#FFFFFF',
  charcoal: '#1C1917',
  ivory: '#F5F1EA',
};

const FULL_LOGO_SRC = '/images/brand/aurelia-logo.png';
const MONOGRAM_SRC = '/images/brand/aurelia-monogram.png';

/**
 * Renders the genuine Aurelia Grand Hotel transparent PNG logo or compact monogram
 * through a CSS alpha mask using `currentColor`. Hover transitions live on an outer
 * wrapper so GSAP entrance transforms on `maskRef` never fight CSS transitions.
 */
export const BrandLogo = forwardRef<HTMLSpanElement, BrandLogoProps>(function BrandLogo(
  {
    tone = 'charcoal',
    variant = 'full',
    compact = false,
    animateEntrance = false,
    managedColor = false,
    sizeClassName,
    className = '',
  },
  forwardedRef,
) {
  const maskRef = useRef<HTMLSpanElement>(null);
  const prefersReduced = usePrefersReducedMotion();

  useEffect(() => {
    if (!animateEntrance || prefersReduced) return;
    const target = maskRef.current;
    if (!target) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        target,
        { opacity: 0, y: 5, scale: 0.985 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.85,
          delay: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        },
      );
    }, target);

    return () => ctx.revert();
  }, [animateEntrance, prefersReduced]);

  const isMonogram = variant === 'monogram';
  const maskUrl = `url("${isMonogram ? MONOGRAM_SRC : FULL_LOGO_SRC}")`;
  const aspectRatio = isMonogram ? '479 / 472' : '1968 / 489';

  const defaultSize = isMonogram
    ? 'h-[32px] lg:h-[40px]'
    : compact
      ? 'h-[30px] lg:h-[38px]'
      : 'h-[32px] lg:h-[44px]';

  return (
    <span
      ref={forwardedRef}
      style={managedColor ? undefined : { color: TONE_HEX[tone] }}
      className={`group/logo inline-flex shrink-0 items-center select-none bg-transparent border-0 p-0 ${
        managedColor ? '' : 'transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
      } ${className}`}
    >
      <span className="inline-flex shrink-0 items-center transition-[transform,opacity] duration-300 ease-out group-hover/logo:scale-[1.025] group-hover/logo:opacity-80">
        <span
          ref={maskRef}
          role="img"
          aria-label={isMonogram ? 'Aurelia Grand monogram' : 'Aurelia Grand Hotel'}
          style={{
            aspectRatio,
            WebkitMaskImage: maskUrl,
            maskImage: maskUrl,
          }}
          className={`brand-mark shrink-0 ${
            isMonogram ? 'brand-mark-center' : ''
          } ${sizeClassName ?? defaultSize}`}
        />
      </span>
    </span>
  );
});
