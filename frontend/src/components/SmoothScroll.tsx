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
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

interface ScrollContextValue {
  scrollTo: (target: number | string | HTMLElement, immediate?: boolean) => void;
  notifyRouteExitComplete: () => void;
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
  notifyRouteExitComplete: () => {},
});

export function useSmoothScroll() {
  return useContext(ScrollContext);
}

export function SmoothScroll({ children }: { children: ReactNode }) {
  const { pathname, hash } = useLocation();
  const lenisRef = useRef<Lenis | null>(null);
  const hashRef = useRef(hash);

  useEffect(() => {
    hashRef.current = hash;
  }, [hash]);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      lenisRef.current = null;
      return;
    }

    const lenis = new Lenis({
      lerp: 0.09,
      smoothWheel: true,
      wheelMultiplier: 1,
    });
    lenisRef.current = lenis;

    const handleLenisScroll = () => {
      ScrollTrigger.update();
    };
    lenis.on('scroll', handleLenisScroll);

    const onTick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(onTick);
      lenis.off('scroll', handleLenisScroll);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  const scrollTo = useCallback((target: number | string | HTMLElement, immediate = false) => {
    const lenis = lenisRef.current;
    if (lenis) {
      lenis.scrollTo(target, { immediate, offset: typeof target === 'number' ? 0 : -84 });
      return;
    }
    if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior: immediate ? 'auto' : 'smooth' });
      return;
    }
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 84;
      window.scrollTo({ top: Math.max(0, top), behavior: immediate ? 'auto' : 'smooth' });
    }
  }, []);

  // Invoked by AnimatePresence onExitComplete so exiting routes never snap mid-fade.
  const notifyRouteExitComplete = useCallback(() => {
    if (hashRef.current) {
      window.setTimeout(() => {
        scrollTo(hashRef.current, false);
        ScrollTrigger.refresh();
      }, 120);
      return;
    }
    scrollTo(0, true);
    window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 120);
  }, [scrollTo]);

  // Handle initial page load with a hash or same-pathname hash changes
  useEffect(() => {
    if (!hash) return;
    const timer = window.setTimeout(() => {
      scrollTo(hash, false);
      ScrollTrigger.refresh();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [pathname, hash, scrollTo]);

  const value = useMemo(
    () => ({ scrollTo, notifyRouteExitComplete }),
    [scrollTo, notifyRouteExitComplete],
  );

  return <ScrollContext.Provider value={value}>{children}</ScrollContext.Provider>;
}
