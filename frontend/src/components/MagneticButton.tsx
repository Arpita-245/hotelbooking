import { useEffect, useRef, type ReactNode } from 'react';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';

interface MagneticButtonProps {
  children: ReactNode;
  className?: string;
  strength?: number;
}

/**
 * Pointer-follow magnetic wrapper driven by requestAnimationFrame + direct DOM transform.
 * Zero React re-renders per mousemove; inert on touch devices and reduced motion.
 */
export function MagneticButton({
  children,
  className = '',
  strength = 0.22,
}: MagneticButtonProps) {
  const ref = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const prefersReduced = usePrefersReducedMotion();

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const applyOffset = (x: number, y: number, settling: boolean) => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      el.style.transition = settling
        ? 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)'
        : 'transform 0.14s ease-out';
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      rafRef.current = null;
    });
  };

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReduced || window.matchMedia('(pointer: coarse)').matches) {
      return;
    }
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relX = e.clientX - (rect.left + rect.width / 2);
    const relY = e.clientY - (rect.top + rect.height / 2);
    const x = Math.max(-7, Math.min(7, relX * strength));
    const y = Math.max(-5, Math.min(5, relY * strength));
    applyOffset(x, y, false);
  };

  const handleLeave = () => {
    applyOffset(0, 0, true);
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`inline-flex ${className}`}
    >
      {children}
    </div>
  );
}
