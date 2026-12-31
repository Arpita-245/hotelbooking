import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { useLocation } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type Lenis from 'lenis';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';

gsap.registerPlugin(ScrollTrigger);

interface ScrollContextValue {
  scrollTo: (target: number | string | HTMLElement, immediate?: boolean) => void;
  pause: () => void;
  resume: () => void;
  notifyRouteExitComplete: () => void;
  registerHashReady: () => void;
}

const ScrollContext = createContext<ScrollContextValue>({
  scrollTo: (target, immediate) => {
    if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior: immediate ? 'auto' : 'smooth' });
    } else {
      const el = typeof target === 'string' ? document.querySelector(target) : target;
      el?.scrollIntoView({ behavior: immediate ? 'auto' : 'smooth' });
    }
  },
  pause: () => {},
  resume: () => {},
  notifyRouteExitComplete: () => {},
  registerHashReady: () => {},
});

export function useSmoothScroll() {
  return useContext(ScrollContext);
}

export function SmoothScroll({ children }: { children: ReactNode }) {
  const { pathname, hash } = useLocation();
  const prefersReduced = usePrefersReducedMotion();

  const lenisRef = useRef<Lenis | null>(null);
  const pauseCountRef = useRef(0);
  const hashRef = useRef(hash);
  const timersRef = useRef<number[]>([]);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearScheduled = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    hashRef.current = hash;
  }, [hash]);

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  useEffect(() => {
    if (prefersReduced) {
      lenisRef.current = null;
      return;
    }

    let cancelled = false;
    let instance: Lenis | null = null;
    let onTick: ((time: number) => void) | null = null;
    const handleLenisScroll = () => {
      ScrollTrigger.update();
    };

    void import('lenis').then(({ default: LenisCtor }) => {
      if (cancelled) return;
      const lenis = new LenisCtor({
        lerp: 0.09,
        smoothWheel: true,
        wheelMultiplier: 1,
      });
      instance = lenis;
      lenisRef.current = lenis;

      if (pauseCountRef.current > 0) {
        lenis.stop();
      }

      lenis.on('scroll', handleLenisScroll);
      onTick = (time: number) => {
        lenis.raf(time * 1000);
      };
      gsap.ticker.add(onTick);
      gsap.ticker.lagSmoothing(0);
    });

    return () => {
      cancelled = true;
      if (onTick) {
        gsap.ticker.remove(onTick);
        gsap.ticker.lagSmoothing(500, 33);
      }
      if (instance) {
        instance.off('scroll', handleLenisScroll);
        instance.destroy();
      }
      lenisRef.current = null;
    };
  }, [prefersReduced]);

  // Refresh ScrollTrigger once fonts finish loading
  useEffect(() => {
    let active = true;
    document.fonts?.ready.then(() => {
      if (active) ScrollTrigger.refresh();
    });
    return () => {
      active = false;
    };
  }, []);

  // Single debounced ResizeObserver on persistent <main> (no churn across route changes)
  useEffect(() => {
    const main = document.getElementById('main-content');
    if (!main || typeof ResizeObserver === 'undefined') return;

    let lastWidth = main.clientWidth;
    let lastHeight = main.clientHeight;
    let debounceId: number | null = null;

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.round(entry.contentRect.width);
      const h = Math.round(entry.contentRect.height);
      if (Math.abs(w - lastWidth) < 2 && Math.abs(h - lastHeight) < 24) return;
      lastWidth = w;
      lastHeight = h;

      if (debounceId !== null) window.clearTimeout(debounceId);
      debounceId = window.setTimeout(() => {
        ScrollTrigger.refresh();
        debounceId = null;
      }, 220);
    });

    ro.observe(main);
    return () => {
      if (debounceId !== null) window.clearTimeout(debounceId);
      ro.disconnect();
    };
  }, []);

  useEffect(() => clearScheduled, [clearScheduled]);

  const pause = useCallback(() => {
    pauseCountRef.current += 1;
    lenisRef.current?.stop();
  }, []);

  const resume = useCallback(() => {
    pauseCountRef.current = Math.max(0, pauseCountRef.current - 1);
    if (pauseCountRef.current === 0) {
      lenisRef.current?.start();
    }
  }, []);

  const scrollTo = useCallback(
    (target: number | string | HTMLElement, immediate = false) => {
      const lenis = lenisRef.current;
      if (lenis) {
        lenis.scrollTo(target, {
          immediate: immediate || prefersReduced,
          offset: typeof target === 'number' ? 0 : -84,
        });
        return;
      }
      const behavior: ScrollBehavior = immediate || prefersReduced ? 'auto' : 'smooth';
      if (typeof target === 'number') {
        window.scrollTo({ top: target, behavior });
        return;
      }
      const el = typeof target === 'string' ? document.querySelector(target) : target;
      if (el) {
        const top = el.getBoundingClientRect().top + window.scrollY - 84;
        window.scrollTo({ top: Math.max(0, top), behavior });
      }
    },
    [prefersReduced],
  );

  const registerHashReady = useCallback(() => {
    if (!hashRef.current) return;
    clearScheduled();
    scheduleTimeout(() => {
      scrollTo(hashRef.current, false);
      ScrollTrigger.refresh();
    }, 100);
  }, [clearScheduled, scheduleTimeout, scrollTo]);

  const notifyRouteExitComplete = useCallback(() => {
    clearScheduled();
    if (hashRef.current) {
      scheduleTimeout(() => {
        ScrollTrigger.refresh();
        scrollTo(hashRef.current, false);
      }, 140);
      return;
    }
    scrollTo(0, true);
    scheduleTimeout(() => {
      ScrollTrigger.refresh();
    }, 120);
  }, [clearScheduled, scheduleTimeout, scrollTo]);

  // Same-pathname hash changes or direct initial hash entry
  useEffect(() => {
    if (!hash) return;
    clearScheduled();
    scheduleTimeout(() => {
      ScrollTrigger.refresh();
      scrollTo(hash, false);
    }, 200);
  }, [pathname, hash, clearScheduled, scheduleTimeout, scrollTo]);

  const value = useMemo(
    () => ({ scrollTo, pause, resume, notifyRouteExitComplete, registerHashReady }),
    [scrollTo, pause, resume, notifyRouteExitComplete, registerHashReady],
  );

  return <ScrollContext.Provider value={value}>{children}</ScrollContext.Provider>;
}
